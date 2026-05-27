// Feature: nefo-pos, Property 2: For any valid cart state, finalPrice >= 0.
/**
 * Property test for cart Final_Price non-negativity
 * (design §Correctness Properties — Property 2).
 *
 * Property statement (design.md):
 *
 *   For any valid cart state, `finalPrice >= 0`.
 *
 * Validates: Requirements 8.4
 *
 * Why this test exists alongside Property 4:
 * --------------------------------------------------------------------
 * Property 4 (`cart.store.property.test.ts`) verifies seven invariants
 * across arbitrary command sequences, of which `finalPrice >= 0` is
 * one. This file pins down Property 2 in isolation so:
 *
 *   1. A regression that breaks **only** non-negativity surfaces with
 *      a clear, single-purpose counter-example rather than buried
 *      under one of Property 4's six other invariant labels.
 *   2. The test concentrates its iterations on **states most likely to
 *      go negative** — specifically, states where the subtotal can
 *      legitimately shrink below an already-set discount (Req 8.4's
 *      defensive `max(subtotal - discount, 0)` clamp). Property 4's
 *      generator is uniform across the command surface; this one
 *      biases toward "set a discount, then dec/remove entries" so the
 *      `max` clamp is exercised on most runs instead of relying on
 *      shrinking to find that branch.
 *
 * The test uses fast-check with `numRuns: 200`, comfortably above the
 * 100-iteration minimum required by the testing strategy. Each
 * iteration runs ≤30 commands against an in-memory store, so the
 * suite finishes well under the property-project timeout.
 *
 * Test strategy:
 * --------------------------------------------------------------------
 *   1. A small menu pool with mixed prices (including `0` and the
 *      application maximum) drives both the "subtotal stays at 0"
 *      branch and the boundary branch where `subtotal - discount`
 *      lands at very large cents values.
 *   2. The command arbitrary biases toward `setDiscount` followed by
 *      `dec`/`remove`: that's the path where `subtotal` can shrink
 *      below `discount` and the `max(..., 0)` clamp determines the
 *      outcome. Pure `add`/`inc` sequences (which trivially keep
 *      `finalPrice >= 0`) get less weight.
 *   3. After every command — including ones that throw
 *      `CartValidationError` — re-read `finalPrice()` and assert it
 *      is `>= "0"` via `compareMoney`. Validation rejections preserve
 *      state, so a rejection still has to satisfy the invariant.
 *   4. Reset the store to an empty cart between iterations so each
 *      run starts from the precondition implied by "valid cart state"
 *      (the cart is constructed only via the documented commands).
 *
 * The predicate returns `false` rather than throwing so fast-check
 * can shrink to the smallest counter-example. Non-`CartValidationError`
 * exceptions are rethrown so a regression that crashes the store
 * (TypeError, etc.) is visible in the test log.
 */
import fc from 'fast-check';
import { afterEach, beforeEach, describe, it } from 'vitest';

import {
  MAX_MONEY_NUMBER,
  MONEY_ZERO,
  compareMoney,
  type MenuItem,
  type MoneyString,
} from '../../shared';

import { CartValidationError, useCartStore } from './cart.store';

/* ------------------------------------------------------------------ */
/* Menu pool                                                           */
/* ------------------------------------------------------------------ */

/**
 * Render a non-negative cents amount as a `MoneyString`. Mirrors the
 * cart store's internal `centsToMoney` so generated prices match the
 * canonical form (`"0"` for zero, `"X"` or `"X.YY"` otherwise) — i.e.
 * the same representation `parseMoneyString` accepts.
 */
function centsToMoney(cents: number): MoneyString {
  if (cents <= 0) return MONEY_ZERO;
  const whole = Math.floor(cents / 100);
  const frac = cents % 100;
  if (frac === 0) return String(whole) as MoneyString;
  return `${whole}.${frac.toString().padStart(2, '0')}` as MoneyString;
}

/**
 * Five-item menu pool spanning the relevant price boundaries:
 *
 *   - `MONEY_ZERO`             — pins the "subtotal stays at 0 even
 *                                with entries present" branch
 *   - small fractional (`0.01`) — finest cent granularity, exposes
 *                                drift if any creeps into the math
 *   - mid-range integer prices — typical real-world case
 *   - the application maximum  — combined with quantity 999, drives
 *                                subtotals deep into the cents range
 *                                without overflowing safe-integer
 *                                bounds (≈9.99e11 cents max)
 */
const MENU_POOL: ReadonlyArray<Pick<MenuItem, 'id' | 'name' | 'price'>> = [
  { id: 'm1', name: 'Free Sample', price: MONEY_ZERO },
  { id: 'm2', name: 'Penny Snack', price: '0.01' as MoneyString },
  { id: 'm3', name: 'Espresso', price: '25000' as MoneyString },
  { id: 'm4', name: 'Latte', price: '30000.50' as MoneyString },
  // Boundary: max-priced item. Quantity capped at 999 by the store, so
  // 999 * 999_999_999.99 ≈ 9.99e11 cents — comfortably safe-integer.
  {
    id: 'm5',
    name: 'Premium Whole Bean',
    price: centsToMoney(Math.round(MAX_MONEY_NUMBER * 100)),
  },
];

const MENU_INDEX_ARB = fc.integer({ min: 0, max: MENU_POOL.length - 1 });

/* ------------------------------------------------------------------ */
/* Command arbitrary                                                   */
/* ------------------------------------------------------------------ */

/**
 * Commands the test exercises. Mirrors the public surface of the
 * cart store; `setNote` is intentionally omitted because notes have no
 * effect on `subtotal` or `finalPrice`, so including them would
 * dilute the iteration budget without exercising new branches.
 */
type Command =
  | { kind: 'add'; itemIndex: number }
  | { kind: 'inc'; itemIndex: number }
  | { kind: 'dec'; itemIndex: number }
  | { kind: 'remove'; itemIndex: number }
  | { kind: 'setDiscount'; raw: string }
  | { kind: 'clear' };

/**
 * Discount arbitrary biased toward values likely to put `discount`
 * close to or equal to `subtotal`:
 *
 *   - `"0"` and the application maximum cover the boundary cases
 *   - mid-range integers stress the typical "discount applied"
 *     scenario (and trigger the `discount > subtotal` rejection on
 *     small carts, exercising the rule-driven rejection path)
 *   - explicit `"-1"` and `"not-a-number"` exercise the validation
 *     rejection branch — the store must preserve state, and the
 *     invariant must still hold
 */
const discountArb: fc.Arbitrary<string> = fc.oneof(
  { weight: 1, arbitrary: fc.constant('0') },
  { weight: 1, arbitrary: fc.constant('999999999.99') },
  {
    weight: 4,
    arbitrary: fc.integer({ min: 0, max: 100_000 }).map((n) => String(n)),
  },
  { weight: 1, arbitrary: fc.constant('-1') },
  { weight: 1, arbitrary: fc.constant('not-a-number') },
);

/**
 * Command arbitrary. The weighting biases toward sequences that
 * stress the `max(subtotal - discount, 0)` defensive clamp:
 *
 *   - `add` is high so non-trivial carts build up early
 *   - `setDiscount` is intentionally elevated so most carts spend
 *     part of their lifetime with a non-zero discount
 *   - `dec` and `remove` are elevated so once a discount is set,
 *     subsequent shrinkage drives `subtotal < discount` — the only
 *     state where the defensive `max` actually does work
 *
 * Without this bias, fast-check often spends iterations on
 * `add`-heavy sequences where `subtotal >= discount` is trivially
 * true and the non-negativity property is vacuously satisfied.
 */
const commandArb: fc.Arbitrary<Command> = fc.oneof(
  {
    weight: 5,
    arbitrary: MENU_INDEX_ARB.map((itemIndex) => ({
      kind: 'add' as const,
      itemIndex,
    })),
  },
  {
    weight: 2,
    arbitrary: MENU_INDEX_ARB.map((itemIndex) => ({
      kind: 'inc' as const,
      itemIndex,
    })),
  },
  {
    weight: 4,
    arbitrary: MENU_INDEX_ARB.map((itemIndex) => ({
      kind: 'dec' as const,
      itemIndex,
    })),
  },
  {
    weight: 3,
    arbitrary: MENU_INDEX_ARB.map((itemIndex) => ({
      kind: 'remove' as const,
      itemIndex,
    })),
  },
  {
    weight: 4,
    arbitrary: discountArb.map((raw) => ({
      kind: 'setDiscount' as const,
      raw,
    })),
  },
  { weight: 1, arbitrary: fc.constant({ kind: 'clear' as const }) },
);

const commandSequenceArb: fc.Arbitrary<Command[]> = fc.array(commandArb, {
  minLength: 0,
  maxLength: 30,
});

/* ------------------------------------------------------------------ */
/* Command dispatcher                                                  */
/* ------------------------------------------------------------------ */

/**
 * Apply one command to the live cart. `CartValidationError` is caught
 * because the property is about the **post-state**: a rule-driven
 * rejection (over-quota inc, malformed/excessive discount) preserves
 * state, and the invariant must still hold against that preserved
 * state. Any other error is rethrown so a regression that crashes
 * the store surfaces in the test log rather than getting swallowed.
 */
function applyCommand(cmd: Command): void {
  const store = useCartStore.getState();
  try {
    switch (cmd.kind) {
      case 'add':
        store.add(MENU_POOL[cmd.itemIndex]!);
        break;
      case 'inc':
        store.inc(MENU_POOL[cmd.itemIndex]!.id);
        break;
      case 'dec':
        store.dec(MENU_POOL[cmd.itemIndex]!.id);
        break;
      case 'remove':
        store.remove(MENU_POOL[cmd.itemIndex]!.id);
        break;
      case 'setDiscount':
        store.setDiscount(cmd.raw);
        break;
      case 'clear':
        store.clear();
        break;
    }
  } catch (err) {
    if (!(err instanceof CartValidationError)) {
      throw err;
    }
  }
}

/* ------------------------------------------------------------------ */
/* Lifecycle                                                           */
/* ------------------------------------------------------------------ */

beforeEach(() => {
  // Empty cart matches the precondition implied by "valid cart state":
  // the cart is built only via the documented commands, starting from
  // the documented initial state.
  useCartStore.setState({ entries: [], discount: MONEY_ZERO });
});

afterEach(() => {
  useCartStore.setState({ entries: [], discount: MONEY_ZERO });
});

/* ------------------------------------------------------------------ */
/* Property 2                                                          */
/* ------------------------------------------------------------------ */

describe('Property 2: Cart Final_Price non-negativity', () => {
  it('finalPrice is >= 0 in every reachable cart state, including states where setDiscount is followed by dec/remove that shrinks subtotal below discount', () => {
    fc.assert(
      fc.property(commandSequenceArb, (commands) => {
        // Reset inside the predicate: `beforeEach` only fires once per
        // test, but each fast-check iteration runs the whole sequence
        // and needs its own empty cart to match the property's
        // implicit precondition ("any valid cart state" — i.e. one
        // built from an empty cart via the documented commands).
        useCartStore.setState({ entries: [], discount: MONEY_ZERO });

        // Base case: the empty cart's `finalPrice` is `"0"`, which
        // satisfies the invariant. We assert it explicitly so a
        // regression in the empty-cart short-circuit fails this test
        // even when the command sequence is empty.
        if (compareMoney(useCartStore.getState().finalPrice(), MONEY_ZERO) < 0) {
          return false;
        }

        for (const cmd of commands) {
          applyCommand(cmd);
          // `compareMoney` is defined for both canonical (`"0"`) and
          // non-canonical (`"0.00"`) zero forms, so this comparison
          // handles either output of `centsToMoney`.
          const finalPrice = useCartStore.getState().finalPrice();
          if (compareMoney(finalPrice, MONEY_ZERO) < 0) {
            return false;
          }
        }
        return true;
      }),
      { numRuns: 200 },
    );
  });
});
