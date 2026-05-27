// Feature: nefo-pos, Property 4: Cart command sequence invariants
/**
 * Property test for cart command sequence invariants
 * (design §Correctness Properties — Property 4).
 *
 * Property statement (design.md):
 *
 *   For any sequence of cart commands (add, increment, decrement,
 *   remove, setNote, setDiscount), starting from an empty cart, the
 *   resulting cart SHALL satisfy: every entry has
 *   `1 <= quantity <= 999`, every note has length `<= 200`, the
 *   discount is `0 <= discount <= subtotal`, and the recomputed
 *   subtotal/finalPrice match the post-state derivations.
 *
 * Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9,
 * 7.10, 7.11, 8.5
 *
 * Properties exercised after every command in the sequence:
 *
 *   I1. (Req 7.11)  every entry has `1 <= quantity <= 999`
 *   I2. (Req 7.7)   every entry note (when set) has `length <= 200`
 *   I3. (Req 7.8/9) `discount >= 0`
 *   I4. (Req 8.2)   `subtotal >= 0`
 *   I5. (Req 8.4)   `finalPrice >= 0`
 *   I6. (Req 8.3/4) `finalPrice = max(subtotal - discount, 0)`
 *   I7. (Req 7.1/2) every `menuItemId` appears in at most one entry
 *
 * The "0 <= discount <= subtotal" clause from the property statement is
 * relaxed to "discount >= 0" in the post-state because Req 7.10's bound
 * is enforced **at the moment of setDiscount**, while subsequent
 * `dec`/`remove` operations can legitimately shrink `subtotal` below an
 * already-set `discount`. The cart guards against the resulting
 * underflow with the defensive `max(..., 0)` in `finalPrice` (Req 8.4),
 * which I5 + I6 together pin down exactly. This matches the cart
 * store's documented behaviour and the unit test that drives the
 * "remove after setDiscount" scenario.
 *
 * Test strategy:
 * --------------------------------------------------------------------
 *   1. Generate a fixed pool of menu items the commands draw from.
 *      Five items is enough variety for `add` to both create new
 *      entries and bump existing ones, while keeping the state space
 *      small enough that `inc`/`dec`/`remove`/`setNote` have a high
 *      probability of landing on an existing entry rather than no-op.
 *   2. Generate a command arbitrary tagged with the operation kind
 *      and any operands (target item, note string, discount string).
 *      `add` weights highest so sequences naturally build a non-trivial
 *      cart before exercising the other commands.
 *   3. Apply commands one at a time, swallowing
 *      `CartValidationError` (the property is about the **post-state**;
 *      rejection is allowed and simply means the cart was preserved).
 *      After every step — including rejections — re-check every
 *      invariant. If any invariant fails, return false so fast-check
 *      shrinks to the smallest counter-example.
 *   4. Reset the store between iterations via `setState` so each run
 *      starts from an empty cart (matches the property statement's
 *      "starting from an empty cart" precondition).
 *
 * Iteration count is `numRuns: 200`, comfortably above the minimum 100
 * required by the testing strategy. Each iteration runs ~20 commands
 * against a synchronous in-memory store with no IO, so even at 200
 * runs the suite finishes in well under a second.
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

import {
  CART_MAX_NOTE_LENGTH,
  CART_MAX_QUANTITY,
  CartValidationError,
  useCartStore,
} from './cart.store';

/* ------------------------------------------------------------------ */
/* Menu pool                                                           */
/* ------------------------------------------------------------------ */

/**
 * Render a cents amount as a `MoneyString` with two fractional digits
 * when fractional, no decimal otherwise. Mirrors `centsToMoney` in the
 * cart store so generated prices match the canonical form the store
 * itself produces.
 */
function centsToMoney(cents: number): MoneyString {
  if (cents <= 0) return MONEY_ZERO;
  const whole = Math.floor(cents / 100);
  const frac = cents % 100;
  if (frac === 0) return String(whole) as MoneyString;
  return `${whole}.${frac.toString().padStart(2, '0')}` as MoneyString;
}

/**
 * Five-item menu pool. The price spread spans:
 *
 *   - `0` (free items — exercises the "subtotal stays at 0 even with
 *     entries present" branch and pins the `MONEY_ZERO` short-circuit
 *     in `centsToMoney`)
 *   - small fractional prices (`0.10`) — exposes IEEE-754 drift if any
 *     accidentally creeps into the math
 *   - the application maximum — combined with `inc` past 1, cumulates
 *     to subtotals deep in the cents range without overflowing
 *     JavaScript's safe-integer bound (the cart caps quantity at 999
 *     and the price at 999_999_999.99, so the upper bound is
 *     ~1e15 cents, two orders of magnitude below MAX_SAFE_INTEGER).
 *
 * The pool is `as const` so TypeScript infers a tuple of literals; the
 * arbitrary below picks an index into it rather than building a fresh
 * `MenuItem` per command (cheaper to shrink, easier to read in
 * counter-examples).
 */
const MENU_POOL: ReadonlyArray<Pick<MenuItem, 'id' | 'name' | 'price'>> = [
  { id: 'm1', name: 'Espresso', price: '25000' as MoneyString },
  { id: 'm2', name: 'Latte', price: '30000.50' as MoneyString },
  { id: 'm3', name: 'Croissant', price: '0.10' as MoneyString },
  { id: 'm4', name: 'Free Sample', price: MONEY_ZERO },
  // Boundary item: combined with quantity 999 this lands at
  // 999 * 999_999_999.99 ≈ 9.99e11, well within safe integer range.
  { id: 'm5', name: 'Premium Whole Bean', price: centsToMoney(Math.round(MAX_MONEY_NUMBER * 100)) },
];

const MENU_INDEX_ARB = fc.integer({ min: 0, max: MENU_POOL.length - 1 });

/* ------------------------------------------------------------------ */
/* Command arbitrary                                                   */
/* ------------------------------------------------------------------ */

type Command =
  | { kind: 'add'; itemIndex: number }
  | { kind: 'inc'; itemIndex: number }
  | { kind: 'dec'; itemIndex: number }
  | { kind: 'remove'; itemIndex: number }
  | { kind: 'setNote'; itemIndex: number; note: string }
  | { kind: 'setDiscount'; raw: string }
  | { kind: 'clear' };

/**
 * Note arbitrary covering boundary length cases. Fast-check rarely
 * lands on `length === 200` or `length === 201` randomly, so we emit
 * those explicitly alongside the random body. Including length 201
 * ensures the property exercises the rejection path (Req 7.7) on every
 * run.
 */
const noteArb: fc.Arbitrary<string> = fc.oneof(
  { weight: 1, arbitrary: fc.constant('') },
  { weight: 1, arbitrary: fc.constant('x'.repeat(CART_MAX_NOTE_LENGTH)) },
  { weight: 1, arbitrary: fc.constant('x'.repeat(CART_MAX_NOTE_LENGTH + 1)) },
  { weight: 6, arbitrary: fc.string({ minLength: 0, maxLength: 220 }) },
);

/**
 * Discount arbitrary covering:
 *
 *   - canonical zero (`"0"`)
 *   - small fractional (`"0.50"`)
 *   - mid-range integer (drives the `discount > subtotal` rejection
 *     path on most carts)
 *   - the application maximum (`MAX_MONEY_STRING`)
 *   - explicitly malformed strings (Req 7.9 rejection path)
 *   - explicitly negative strings (Req 7.9 rejection path)
 *
 * The malformed branch is not redundant with the validator's own
 * coverage: it ensures the property holds when a setDiscount throws,
 * proving the rejection truly preserves state (no half-applied
 * mutation slips through).
 */
const discountArb: fc.Arbitrary<string> = fc.oneof(
  { weight: 1, arbitrary: fc.constant('0') },
  { weight: 1, arbitrary: fc.constant('0.50') },
  { weight: 2, arbitrary: fc.integer({ min: 0, max: 100_000 }).map((n) => String(n)) },
  { weight: 1, arbitrary: fc.constant('999999999.99') },
  { weight: 1, arbitrary: fc.constant('-1') },
  { weight: 1, arbitrary: fc.constant('not-a-number') },
);

/**
 * Command arbitrary. `add` is weighted highest so sequences naturally
 * accumulate entries before the other commands fire, raising the
 * probability that `inc`/`dec`/`remove`/`setNote` land on a real entry
 * (a no-op against a non-existent entry is allowed but doesn't
 * exercise the interesting branches).
 */
const commandArb: fc.Arbitrary<Command> = fc.oneof(
  { weight: 6, arbitrary: MENU_INDEX_ARB.map((itemIndex) => ({ kind: 'add' as const, itemIndex })) },
  { weight: 3, arbitrary: MENU_INDEX_ARB.map((itemIndex) => ({ kind: 'inc' as const, itemIndex })) },
  { weight: 3, arbitrary: MENU_INDEX_ARB.map((itemIndex) => ({ kind: 'dec' as const, itemIndex })) },
  { weight: 1, arbitrary: MENU_INDEX_ARB.map((itemIndex) => ({ kind: 'remove' as const, itemIndex })) },
  {
    weight: 2,
    arbitrary: fc.tuple(MENU_INDEX_ARB, noteArb).map(([itemIndex, note]) => ({
      kind: 'setNote' as const,
      itemIndex,
      note,
    })),
  },
  { weight: 2, arbitrary: discountArb.map((raw) => ({ kind: 'setDiscount' as const, raw })) },
  { weight: 1, arbitrary: fc.constant({ kind: 'clear' as const }) },
);

const commandSequenceArb: fc.Arbitrary<Command[]> = fc.array(commandArb, {
  minLength: 0,
  maxLength: 30,
});

/* ------------------------------------------------------------------ */
/* Invariant checker                                                   */
/* ------------------------------------------------------------------ */

/** Parse a `MoneyString` into integer cents (mirrors cart.store). */
function moneyToCents(value: string): number {
  const [intPart = '0', fracPart = ''] = value.split('.');
  const fracPadded = (fracPart + '00').slice(0, 2);
  return Number(intPart) * 100 + Number(fracPadded);
}

/**
 * Re-check every invariant against the cart's current state. Returns
 * `null` on success; on failure returns a string explaining which
 * invariant tripped and what the offending values were so the
 * fast-check counter-example log is self-describing.
 *
 * We fail closed: any invariant violation surfaces as a return value
 * the property predicate can convert to `false`. We deliberately do
 * NOT use `expect` here because fast-check's shrinker works best with
 * the predicate returning `false` — `expect` would throw and short
 * the shrink path.
 */
function checkInvariants(): string | null {
  const state = useCartStore.getState();
  const { entries, discount } = state;

  // I7: each menuItemId appears at most once. The cart contract is
  // "one entry per menu item" (Req 7.1, 7.2) — a duplicated id would
  // mean `add`/`inc` accidentally split an entry instead of bumping
  // the existing one.
  const ids = new Set<string>();
  for (const e of entries) {
    if (ids.has(e.menuItemId)) {
      return `I7: duplicate menuItemId ${JSON.stringify(e.menuItemId)} in entries`;
    }
    ids.add(e.menuItemId);
  }

  // I1: 1 <= quantity <= 999 on every entry.
  for (const e of entries) {
    if (!Number.isInteger(e.quantity)) {
      return `I1: non-integer quantity ${e.quantity} on ${e.menuItemId}`;
    }
    if (e.quantity < 1) {
      return `I1: quantity ${e.quantity} < 1 on ${e.menuItemId}`;
    }
    if (e.quantity > CART_MAX_QUANTITY) {
      return `I1: quantity ${e.quantity} > ${CART_MAX_QUANTITY} on ${e.menuItemId}`;
    }
  }

  // I2: every set note has length <= 200. An entry without a note has
  // `note === undefined`; that's the "no note" sentinel and is fine.
  for (const e of entries) {
    if (e.note !== undefined && e.note.length > CART_MAX_NOTE_LENGTH) {
      return `I2: note length ${e.note.length} > ${CART_MAX_NOTE_LENGTH} on ${e.menuItemId}`;
    }
  }

  // I3: discount >= 0. setDiscount rejects negatives (Req 7.9), so the
  // post-state discount can never be negative regardless of any
  // dec/remove that followed.
  const discountCents = moneyToCents(discount);
  if (discountCents < 0) {
    return `I3: discount ${discount} < 0`;
  }
  // The discount string itself must compare >= "0" (defence in depth
  // against a regression that bypasses moneyToCents).
  if (compareMoney(discount, MONEY_ZERO) < 0) {
    return `I3: discount string ${JSON.stringify(discount)} compares < 0`;
  }

  // I4: subtotal >= 0. Computed by the store; we mirror its math here
  // so a regression in the store's reducer surfaces against an
  // independent reference rather than against itself.
  const subtotal = state.subtotal();
  const subtotalCents = entries.reduce(
    (acc, e) => acc + moneyToCents(e.unitPrice) * e.quantity,
    0,
  );
  if (subtotalCents < 0) {
    return `I4: reference subtotalCents ${subtotalCents} < 0`;
  }
  if (moneyToCents(subtotal) !== subtotalCents) {
    return `I4: store.subtotal()=${subtotal} (${moneyToCents(
      subtotal,
    )}c) disagrees with reference ${subtotalCents}c`;
  }

  // I5 + I6: finalPrice >= 0 and finalPrice = max(subtotal - discount,
  // 0). One reference computation pins both clauses simultaneously.
  const finalPrice = state.finalPrice();
  const expectedFinalCents = Math.max(subtotalCents - discountCents, 0);
  const finalCents = moneyToCents(finalPrice);
  if (finalCents < 0) {
    return `I5: finalPrice ${finalPrice} < 0`;
  }
  if (finalCents !== expectedFinalCents) {
    return `I6: finalPrice=${finalPrice} (${finalCents}c) != max(subtotal - discount, 0)=${expectedFinalCents}c (subtotal=${subtotalCents}c, discount=${discountCents}c)`;
  }

  return null;
}

/* ------------------------------------------------------------------ */
/* Command dispatcher                                                  */
/* ------------------------------------------------------------------ */

/**
 * Apply one command to the live cart. Validation errors are caught
 * because the property is about the **post-state**, not the success
 * of the command — a rejected setDiscount, an over-quota inc, an
 * over-length setNote are all legitimate rule-driven rejections and
 * the cart is required to preserve state across them.
 *
 * Any non-`CartValidationError` error is rethrown so a regression that
 * crashes the store (TypeError, etc.) is visible in the test log
 * rather than silently swallowed.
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
      case 'setNote':
        store.setNote(MENU_POOL[cmd.itemIndex]!.id, cmd.note);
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
    // Rule-driven rejection — the post-state must still satisfy every
    // invariant, which the caller will verify on the next pass.
  }
}

/* ------------------------------------------------------------------ */
/* Lifecycle                                                           */
/* ------------------------------------------------------------------ */

beforeEach(() => {
  // Reset to "empty cart" to match the property's precondition.
  useCartStore.setState({ entries: [], discount: MONEY_ZERO });
});

afterEach(() => {
  useCartStore.setState({ entries: [], discount: MONEY_ZERO });
});

/* ------------------------------------------------------------------ */
/* Property 4                                                          */
/* ------------------------------------------------------------------ */

describe('Property 4: Cart command sequence invariants', () => {
  it(
    'every prefix of an arbitrary cart command sequence preserves the quantity, note, discount, subtotal, and finalPrice invariants',
    () => {
      fc.assert(
        fc.property(commandSequenceArb, (commands) => {
          // Reset inside the predicate too — `beforeEach` only fires
          // once per test, but each fast-check iteration runs the
          // whole sequence and needs its own empty cart to match the
          // property's "starting from an empty cart" precondition.
          useCartStore.setState({ entries: [], discount: MONEY_ZERO });

          // Empty starting state must satisfy every invariant — this
          // pins the base case before the inductive step below.
          let violation = checkInvariants();
          if (violation !== null) {
            return false;
          }

          for (const cmd of commands) {
            applyCommand(cmd);
            violation = checkInvariants();
            if (violation !== null) {
              return false;
            }
          }
          return true;
        }),
        { numRuns: 200 },
      );
    },
  );
});
