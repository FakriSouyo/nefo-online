// Feature: nefo-pos, Property 10: For any persisted Payment with method = CASH, change_amount >= 0.
/**
 * Property test for cash payment `change_amount` non-negativity
 * (design §Correctness Properties — Property 10).
 *
 * Property statement (design.md):
 *
 *   For any persisted Payment with `method = CASH`,
 *   `change_amount >= 0`.
 *
 * Validates: Requirements 10.7
 *
 * Why this test exists alongside Property 9:
 * --------------------------------------------------------------------
 * Property 9 (`cash.changeCalc.property.test.ts`, task 4.12) checks the
 * full cash-confirmation contract: success exactly when
 * `cashReceived in [finalPrice, MAX_MONEY]`, the persisted
 * `change_amount = cashReceived - finalPrice`, and on failure no
 * Order/OrderItem/Payment is persisted. Property 10 narrows the lens
 * onto the post-state invariant `change_amount >= 0` — a single fact
 * that downstream readers (receipt printing, bookkeeping, sales
 * history) rely on, and that survives even if Property 9's exact
 * arithmetic is later relaxed (e.g. rounding modes change).
 *
 * Pinning Property 10 in isolation means a regression that lets a
 * negative `change_amount` slip into the persisted seed surfaces with
 * a single-purpose counter-example rather than buried under one of
 * Property 9's broader assertions, and the iteration budget here can
 * concentrate on the boundary `cashReceived = finalPrice` (which
 * yields `change = 0`, the smallest non-negative value the predicate
 * accepts) without diluting Property 9's coverage of the rejection
 * surface.
 *
 * Test strategy:
 * --------------------------------------------------------------------
 *   1. Generate a non-empty `CartSnapshot` whose math is internally
 *      consistent (subtotal = sum of entries, finalPrice = max(subtotal
 *      - discount, 0)). `cartSnapshotArb` already does this; we filter
 *      out the empty-entries case because `assertCartConsistent`
 *      rejects it (Req 7) — that branch is covered by Property 9 and
 *      is not the property under test here.
 *   2. Generate `cashReceived` in `[finalPrice, MAX_MONEY]` so the
 *      `cashReceived >= finalPrice` precondition (Req 10.1) holds.
 *      Boundaries `cashReceived = finalPrice` (change = 0) and
 *      `cashReceived = MAX_MONEY` are emitted explicitly so every run
 *      exercises them.
 *   3. Compute the canonical `changeAmount` from `cashReceived` and
 *      `finalPrice` via integer-cent arithmetic — this mirrors what
 *      `CashPaymentHandler.confirm` produces before delegating to
 *      `POS_Service.createOrderWithPayment`, so the input fed to
 *      `cashPaymentStrategy.buildPaymentRecord` is a faithful image
 *      of the live flow.
 *   4. Call `cashPaymentStrategy.validate` first (defence-in-depth
 *      mirrors what `POS_Service` does inside the transaction), then
 *      `cashPaymentStrategy.buildPaymentRecord`. The predicate fails
 *      iff `validate` throws on a generated-valid input (would
 *      indicate a generator bug) or the resulting `change_amount`
 *      parses to a negative cents value.
 *   5. Parse `seed.change_amount` through `parseMoneyString` (so the
 *      value's format is verified at the same time as the magnitude)
 *      and assert the integer-cents projection is `>= 0`.
 *
 * Iteration count is `numRuns: 100`, matching the design's testing
 * strategy minimum. Each iteration is a synchronous pass through
 * `validate` + `buildPaymentRecord` (no I/O), so the suite finishes
 * well within the `property` project's 30-second budget.
 */
import fc from 'fast-check';
import { describe, it } from 'vitest';

import { PaymentMethod as PaymentMethodEnum } from '@shared/domain/enums';
import {
  MAX_MONEY_NUMBER,
  parseMoneyString,
  type MoneyString,
} from '@shared/domain/money';
import type { CartSnapshot } from '@shared/domain/types';

import { cartSnapshotArb, sessionInfoArb } from '../../../test/arbs';

import { cashPaymentStrategy } from './cash.handler';
import type { CreateOrderInputCash } from './PaymentMethod';

/* ------------------------------------------------------------------ */
/* Money helpers (integer cents)                                       */
/* ------------------------------------------------------------------ */

/**
 * Parse a money-formatted string into integer cents. Mirrors
 * `cash.handler.ts`'s internal `moneyToCents` so the property test
 * computes `cashReceived - finalPrice` the same way the production
 * code does. Caller is responsible for ensuring the input is a valid
 * money string; this helper does not re-validate.
 */
function moneyToCents(value: string): number {
  const [intPart = '0', fracPart = ''] = value.split('.');
  const fracPadded = (fracPart + '00').slice(0, 2);
  return Number(intPart) * 100 + Number(fracPadded);
}

/**
 * Render integer cents back to a canonical `MoneyString`. Mirrors
 * `cash.handler.ts`'s internal `centsToMoney` so the canonical form
 * (`"0"` for zero, `"X"` or `"X.YY"` otherwise) matches what the
 * handler emits — keeping the test's input image identical to the
 * live one.
 */
function centsToMoney(cents: number): MoneyString {
  if (cents <= 0) return '0' as MoneyString;
  const whole = Math.floor(cents / 100);
  const frac = cents % 100;
  if (frac === 0) return String(whole) as MoneyString;
  return `${whole}.${frac.toString().padStart(2, '0')}` as MoneyString;
}

/** Application money cap, in integer cents. */
const MAX_MONEY_CENTS = Math.round(MAX_MONEY_NUMBER * 100);

/* ------------------------------------------------------------------ */
/* Input arbitrary                                                     */
/* ------------------------------------------------------------------ */

/**
 * Arbitrary `CreateOrderInputCash` whose cart is internally
 * consistent (Req 8.4, 9.3) and whose `cashReceived` satisfies
 * `cashReceived in [finalPrice, MAX_MONEY]` (Req 10.1).
 *
 * Filters applied to `cartSnapshotArb`:
 *
 *   - drop empty carts — `assertCartConsistent` rejects them (Req 7);
 *     that rejection branch is the rejection surface covered by
 *     Property 9 and is not the post-state invariant under test here.
 *   - drop carts whose `subtotal` or `finalPrice` exceeds `MAX_MONEY` —
 *     `cartSnapshotArb` does not cap the per-entry `unitPrice * qty`
 *     sum (it accepts an entry priced at `MAX_MONEY` with quantity
 *     999), so the aggregated value can sit above the application
 *     cap. `assertCartConsistent`'s `isMoneyString` predicate rejects
 *     those, and we need a legal upper bound for the `cashReceived`
 *     range below.
 *
 * The boundary cases `cashReceived = finalPrice` (change = 0) and
 * `cashReceived = MAX_MONEY` (change at its maximum) are emitted
 * explicitly so each run exercises both.
 */
const validInputArb: fc.Arbitrary<CreateOrderInputCash> = cartSnapshotArb
  .filter(
    (cart) =>
      cart.entries.length > 0 &&
      moneyToCents(cart.subtotal) <= MAX_MONEY_CENTS &&
      moneyToCents(cart.finalPrice) <= MAX_MONEY_CENTS,
  )
  .chain((cart: CartSnapshot) => {
    const finalCents = moneyToCents(cart.finalPrice);
    // `cashReceived` can range up to MAX_MONEY. When `finalCents`
    // already equals MAX_MONEY, the only legal cash value is
    // `finalCents` itself; `fc.integer({ min, max })` handles that
    // degenerate range correctly when min === max.
    const upperCents = MAX_MONEY_CENTS;
    const cashCentsArb = fc.oneof(
      // Boundary: cash exactly equals finalPrice → change = 0, the
      // smallest non-negative value the predicate accepts.
      { weight: 1, arbitrary: fc.constant(finalCents) },
      // Boundary: cash at the application cap → change is at its
      // maximum, exercising the upper end of the value space.
      { weight: 1, arbitrary: fc.constant(upperCents) },
      // Mid-range: any cash value in `[finalCents, MAX_MONEY_CENTS]`.
      {
        weight: 8,
        arbitrary: fc.integer({ min: finalCents, max: upperCents }),
      },
    );
    return fc
      .tuple(fc.constant(cart), cashCentsArb, sessionInfoArb)
      .map(([c, cashCents, session]): CreateOrderInputCash => {
        const cashReceived = centsToMoney(cashCents);
        const changeAmount = centsToMoney(cashCents - finalCents);
        return {
          paymentMethod: PaymentMethodEnum.CASH,
          cart: c,
          session,
          cashReceived,
          changeAmount,
        };
      });
  });

/** Stable order id (the strategy ignores its identity for this property). */
const ORDER_ID = 'o_property10';

/* ------------------------------------------------------------------ */
/* Property 10                                                         */
/* ------------------------------------------------------------------ */

describe('Property 10: change_amount non-negativity for persisted CASH Payments', () => {
  it('every PaymentRecordSeed produced from a valid (cart, cashReceived >= finalPrice) pair has change_amount >= 0', () => {
    fc.assert(
      fc.property(validInputArb, (input) => {
        // Defence-in-depth: `validate` is called inside the
        // `$transaction` immediately before `buildPaymentRecord`
        // (design §Order Creation and Payment Flow). The generator is
        // constructed to satisfy every invariant `validate` checks,
        // so a throw here means the generator drifted from the
        // contract — fail loudly rather than silently skipping.
        cashPaymentStrategy.validate(input);

        const seed = cashPaymentStrategy.buildPaymentRecord(ORDER_ID, input);

        // The CASH strategy always populates `change_amount` (Req 10.5).
        if (seed.change_amount === null) return false;

        // Parse through the brand so format and range are verified at
        // the same time as the magnitude. `parseMoneyString` throws on
        // a malformed value, which would surface as a fast-check
        // failure rather than a swallowed `false`.
        const parsed = parseMoneyString(seed.change_amount);
        return moneyToCents(parsed) >= 0;
      }),
      { numRuns: 100 },
    );
  });
});
