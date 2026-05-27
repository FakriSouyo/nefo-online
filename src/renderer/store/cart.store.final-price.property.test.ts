// Feature: nefo-pos, Property 1: Cart Final_Price formula
/**
 * Property test for the cart Final_Price formula
 * (design §Correctness Properties — Property 1).
 *
 * Property statement (design.md):
 *
 *   For any cart with entries `e[1..n]` (each with a frozen
 *   `unit_price` and `quantity`) and any non-negative discount
 *   `d <= subtotal`, the cart's `finalPrice` SHALL equal
 *   `sum(e[i].unit_price * e[i].quantity) - d`.
 *
 * Validates: Requirements 8.2, 8.3
 *
 * Test strategy
 * --------------------------------------------------------------------
 *   1. Generate a cart with `n` entries (1..8). Each entry has a
 *      unique `menuItemId`, an arbitrary `menuName`, an arbitrary
 *      `unitPrice` drawn from `moneyStringArb` (which exercises the
 *      `0` and `999_999_999.99` boundaries explicitly), and a
 *      `quantity` in `[1, 999]` (Req 7.11). The "frozen unit_price"
 *      precondition of Property 1 is satisfied by construction:
 *      every entry carries its own `unitPrice` field that we read
 *      directly into the store via `setState`, so the value is
 *      never re-derived from a (mutable) MenuItem source.
 *   2. Compute the subtotal in integer cents off the generated
 *      entries. This is the same algorithm `cart.store.ts`
 *      implements; mirroring it here gives us an independent
 *      reference for the expected value, so a regression in the
 *      store's own reducer surfaces as a comparison failure rather
 *      than as the test computing the same wrong number.
 *   3. Sample a discount in `[0, subtotal]` cents (the universally
 *      quantified `d` in the property statement) and convert it
 *      back to a `MoneyString` matching the format `parseMoneyString`
 *      accepts. Sampling is biased toward the boundaries `0` and
 *      `subtotal` so the property exercises both ends of the closed
 *      interval on every iteration.
 *   4. Inject the entries and the discount directly into the live
 *      Zustand store via `setState`. We bypass `add()` because the
 *      `add` API is "+1 to existing or push new" — driving it from
 *      a precomputed entry list would require a sequence of `inc`
 *      calls per entry, which obscures the property under test
 *      (Property 1 is about the **formula**, not about the
 *      mutation surface that happens to produce a state). The
 *      separate Property 4 test already pins the mutation surface.
 *   5. Read `subtotal()` and `finalPrice()` and compare them, in
 *      integer cents, to the reference values:
 *        - `expectedSubtotalCents = sum(unitPriceCents * quantity)`
 *        - `expectedFinalCents    = expectedSubtotalCents - dCents`
 *      Both store outputs must match the reference exactly. Cents
 *      precision is the same precision the application IPC layer
 *      enforces, and cent-aligned equality is the only comparison
 *      that survives MoneyString normalisation (e.g. `"3.50"` vs
 *      `"3.5"`).
 *
 * Iteration count: `numRuns: 200`, comfortably above the minimum
 * 100 required by the design (`vitest.workspace.ts` — `property`
 * project, design §Testing Strategy). The store is purely
 * synchronous in-memory math so 200 iterations finish in well under
 * a second on commodity hardware.
 *
 * Generator notes (input space)
 * --------------------------------------------------------------------
 *   - `unitPriceArb` reuses `moneyStringArb` from `src/test/arbs.ts`,
 *     which always emits the `0` and `MAX_MONEY_STRING` boundaries.
 *     The boundary `0` is meaningful because it pins the "free item"
 *     branch (entries present, subtotal still 0), and the boundary
 *     `MAX_MONEY_STRING` combined with quantity 999 lands at
 *     ~9.99e11 cents per entry — well within `Number.MAX_SAFE_INTEGER`
 *     (~9.0e15) for up to 8 such entries, so the integer-cents
 *     math the store uses cannot overflow under this generator.
 *   - `quantityArb` emits `1` and `999` as constants alongside a
 *     uniform sample so every iteration exercises the bounds of
 *     Req 7.11 directly rather than relying on shrinking.
 *   - Entry ids are generated unique-per-cart via `fc.uniqueArray`
 *     so the cart never has two entries with the same `menuItemId`
 *     (the "one entry per menu item" invariant of the cart contract;
 *     mirrored in Property 4's I7 invariant).
 *   - The discount is generated *given* the subtotal of the
 *     generated entries (chained via `fc.chain`) so the
 *     `0 <= d <= subtotal` precondition of Property 1 is satisfied
 *     by construction. We bias the sample toward the boundaries
 *     `0` and `subtotal` (each weight 1) and include a "half" point
 *     to keep the interior exercised.
 */
import fc from 'fast-check';
import { afterEach, beforeEach, describe, it } from 'vitest';

import { MONEY_ZERO, type CartEntry, type MoneyString } from '../../shared';
import { moneyStringArb } from '../../test/arbs';

import { useCartStore } from './cart.store';

/* ------------------------------------------------------------------ */
/* Cents helpers (mirror cart.store.ts)                                */
/* ------------------------------------------------------------------ */

/**
 * Parse a `MoneyString` (already validated upstream) into integer
 * cents. Mirrors the `moneyToCents` helper inside `cart.store.ts` so
 * the reference computation here is independent of the store under
 * test — a regression in either side surfaces as a mismatch.
 */
function moneyToCents(value: string): number {
  const [intPart = '0', fracPart = ''] = value.split('.');
  const fracPadded = (fracPart + '00').slice(0, 2);
  return Number(intPart) * 100 + Number(fracPadded);
}

/**
 * Render a non-negative cents amount back to a `MoneyString` matching
 * the format `parseMoneyString` accepts. `"0"` for zero, `"X.YY"` for
 * fractional, `"X"` for whole non-zero amounts. Mirrors `centsToMoney`
 * in `cart.store.ts` so the discounts we feed `setDiscount` would (in
 * a non-test code path) round-trip through the same canonical form.
 */
function centsToMoney(cents: number): MoneyString {
  if (cents <= 0) return MONEY_ZERO;
  const whole = Math.floor(cents / 100);
  const frac = cents % 100;
  if (frac === 0) return String(whole) as MoneyString;
  return `${whole}.${frac.toString().padStart(2, '0')}` as MoneyString;
}

/* ------------------------------------------------------------------ */
/* Arbitraries                                                         */
/* ------------------------------------------------------------------ */

/**
 * Quantity arbitrary covering the Req 7.11 bounds explicitly. `1` is
 * the floor a live cart entry must satisfy (Property 4 I1) and `999`
 * is the ceiling. Sampling the interior keeps the generic case
 * exercised without ignoring the boundaries.
 */
const quantityArb: fc.Arbitrary<number> = fc.oneof(
  { weight: 1, arbitrary: fc.constant(1) },
  { weight: 1, arbitrary: fc.constant(999) },
  { weight: 6, arbitrary: fc.integer({ min: 1, max: 999 }) },
);

/** Single CartEntry arbitrary (id is filled by the cart-level generator). */
const entryBodyArb: fc.Arbitrary<Omit<CartEntry, 'menuItemId'>> = fc.record({
  menuName: fc
    .string({ minLength: 1, maxLength: 80 })
    .filter((s) => s.trim().length >= 1),
  unitPrice: moneyStringArb,
  quantity: quantityArb,
});

/**
 * Cart arbitrary: between 1 and 8 entries with unique `menuItemId`
 * values. We bound the upper end at 8 so shrinking stays fast; the
 * formula is linear in `n`, so any regression at small `n` would
 * also surface at larger `n` and there's no value in driving deeper
 * here.
 */
const cartEntriesArb: fc.Arbitrary<CartEntry[]> = fc
  .uniqueArray(
    fc.tuple(
      // menuItemId — opaque non-empty string; uniqueness on the tuple
      // is computed by the first element so two entries can share a
      // menuName/unitPrice/quantity but not an id.
      fc.stringMatching(/^m_[a-z0-9]{4,12}$/),
      entryBodyArb,
    ),
    {
      minLength: 1,
      maxLength: 8,
      selector: ([id]) => id,
    },
  )
  .map((rows) =>
    rows.map(([menuItemId, body]) => ({
      menuItemId,
      ...body,
    })),
  );

/**
 * Cart-and-discount arbitrary. Chains off the entries arbitrary so
 * the discount range can be derived from the cart's subtotal,
 * satisfying Property 1's `d <= subtotal` precondition by
 * construction. We sample three points explicitly — `0`, half of
 * subtotal, and subtotal itself — so every iteration exercises both
 * ends of the closed interval, then mix in a uniform sample for the
 * interior coverage.
 */
const cartWithDiscountArb: fc.Arbitrary<{
  entries: CartEntry[];
  discountCents: number;
  subtotalCents: number;
}> = cartEntriesArb.chain((entries) => {
  const subtotalCents = entries.reduce(
    (acc, e) => acc + moneyToCents(e.unitPrice) * e.quantity,
    0,
  );
  // When subtotal is 0 (every entry has unitPrice "0") the only
  // valid discount is 0, so collapse the discount arbitrary to a
  // constant rather than asking fc.integer for an empty range.
  const discountArb: fc.Arbitrary<number> =
    subtotalCents === 0
      ? fc.constant(0)
      : fc.oneof(
          { weight: 1, arbitrary: fc.constant(0) },
          { weight: 1, arbitrary: fc.constant(subtotalCents) },
          { weight: 1, arbitrary: fc.constant(Math.floor(subtotalCents / 2)) },
          {
            weight: 5,
            arbitrary: fc.integer({ min: 0, max: subtotalCents }),
          },
        );
  return discountArb.map((discountCents) => ({
    entries,
    discountCents,
    subtotalCents,
  }));
});

/* ------------------------------------------------------------------ */
/* Lifecycle                                                           */
/* ------------------------------------------------------------------ */

beforeEach(() => {
  // Match Property 1's "any cart" precondition by starting from the
  // canonical empty state. Each fast-check iteration installs its
  // own state inside the property body, so this guards against a
  // crash in a previous suite leaking entries into this one.
  useCartStore.setState({ entries: [], discount: MONEY_ZERO });
});

afterEach(() => {
  useCartStore.setState({ entries: [], discount: MONEY_ZERO });
});

/* ------------------------------------------------------------------ */
/* Property 1                                                          */
/* ------------------------------------------------------------------ */

describe('Property 1: Cart Final_Price formula', () => {
  it(
    'finalPrice equals sum(unitPrice * quantity) - discount for any cart with discount in [0, subtotal]',
    () => {
      fc.assert(
        fc.property(cartWithDiscountArb, ({ entries, discountCents, subtotalCents }) => {
          // Install the cart state directly — bypassing `add()` keeps
          // the property focused on the formula rather than on the
          // mutation surface (Property 4 covers the mutation surface).
          useCartStore.setState({
            entries,
            discount: centsToMoney(discountCents),
          });

          const store = useCartStore.getState();

          // Reference: subtotal must equal sum(unitPrice * quantity).
          // Pin the subtotal first so a counter-example to the
          // formula identifies which side disagreed (subtotal vs
          // discount subtraction).
          const actualSubtotalCents = moneyToCents(store.subtotal());
          if (actualSubtotalCents !== subtotalCents) return false;

          // Reference: finalPrice must equal subtotal - discount.
          // Property 1's precondition guarantees discount <= subtotal,
          // so this difference is non-negative without a clamp; the
          // store's defensive `max(..., 0)` is exercised by Property 2
          // (and by the unit test for the dec-after-setDiscount case).
          const expectedFinalCents = subtotalCents - discountCents;
          const actualFinalCents = moneyToCents(store.finalPrice());
          return actualFinalCents === expectedFinalCents;
        }),
        { numRuns: 200 },
      );
    },
  );
});
