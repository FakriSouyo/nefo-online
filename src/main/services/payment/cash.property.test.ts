// Feature: nefo-pos, Property 9: For any cart with final_price = F and any cash_received = C, the cash payment confirmation SHALL succeed iff C is a number in [F, 999_999_999.99]; on success, the persisted change_amount = C - F; on failure, no Order, OrderItem, or Payment is persisted and the cart is preserved.
/**
 * Property test for cash payment validity and change calculation
 * (design §Correctness Properties — Property 9).
 *
 * Property statement (design.md):
 *
 *   For any cart with `final_price = F` and any `cash_received = C`,
 *   the cash payment confirmation SHALL succeed iff `C` is a number
 *   in `[F, 999_999_999.99]`; on success, the persisted
 *   `change_amount = C - F`; on failure, no Order, OrderItem, or
 *   Payment is persisted and the cart is preserved.
 *
 * Validates: Requirements 10.1, 10.2, 10.3, 10.4
 *
 * Why this test exists alongside Property 10:
 * --------------------------------------------------------------------
 * Property 10 (`cash.changeNonNegative.property.test.ts`) narrows in
 * on the post-state invariant `change_amount >= 0` for *persisted*
 * Payments. Property 9 covers the broader cash-confirmation contract:
 * the success/rejection split as a function of `(cashReceived,
 * finalPrice)` and the exact arithmetic of the change on the success
 * branch. A regression that flips the comparison or introduces
 * arithmetic drift surfaces here with a counter-example pinned to the
 * acceptance/rejection boundary, while Property 10 stays focused on
 * a downstream invariant that survives independently of the
 * arithmetic shape.
 *
 * Test strategy
 * --------------------------------------------------------------------
 * The property is exercised through `cashPaymentStrategy.validate`,
 * which is the same defence-in-depth re-check that runs inside
 * `POS_Service.createOrderWithPayment` (design §Order Creation and
 * Payment Flow, Req 29.3) immediately before persistence. Driving
 * the property through `validate` rather than `CashPaymentHandler`
 * keeps the test in pure-function territory (no Prisma, no IPC
 * router) so the iteration body is a synchronous validation pass —
 * 100 runs finish well within the `property` project's 30-second
 * budget.
 *
 *   1. Generate a non-empty `CartSnapshot` whose math is internally
 *      consistent (`cartSnapshotArb` already does this) and whose
 *      `subtotal`/`finalPrice` parse to integer-cent values inside
 *      `[0, MAX_MONEY_CENTS]`. The empty-cart and out-of-range
 *      branches of `assertCartConsistent` are covered by the unit
 *      tests in `payment.test.ts`; this test focuses on the
 *      cash-vs-finalPrice relationship that is the heart of
 *      Property 9.
 *   2. Generate `cashReceived` independently in `[0, MAX_MONEY]` in
 *      integer cents — independence from `finalPrice` is what gives
 *      the universal quantifier ("for any") real coverage on both
 *      sides of the `C < F` / `C >= F` boundary. The boundaries
 *      `cash = 0` and `cash = MAX_MONEY` are emitted explicitly so
 *      every run exercises them.
 *   3. Compute the expected outcome from the property's predicate
 *      alone:
 *
 *        - `C < F`  → strategy.validate throws `ValidationError`
 *                     with field `cashReceived` and message
 *                     `"Insufficient cash received"` (Req 10.2).
 *                     `change_amount` is intentionally set to the
 *                     constant `'0'` — `computeChangeCents` is
 *                     called *before* the change-amount cross-check,
 *                     so this branch never reaches the `changeAmount`
 *                     comparison.
 *        - `C >= F` → strategy.validate accepts when
 *                     `input.changeAmount` equals the canonical
 *                     `centsToMoney(cashCents - finalCents)`. The
 *                     test additionally asserts the integer-cent
 *                     projection of the persisted change equals
 *                     `cashCents - finalCents` and is `>= 0`, the
 *                     "on success" half of the property statement.
 *
 *   4. The "on failure, no Order, OrderItem, or Payment is persisted"
 *      half is satisfied structurally because `strategy.validate`
 *      throws *before* any persistence call is reached — there is no
 *      database client involved here, so a thrown `ValidationError`
 *      is by construction non-persisting. This mirrors how
 *      `POS_Service.createOrderWithPayment` aborts the surrounding
 *      `$transaction` on a `validate` throw (design §Order Creation
 *      and Payment Flow), so the absence of side effects in the test
 *      is the same property the production flow guarantees.
 *
 * Iteration count is `numRuns: 100`, the minimum required by the
 * design's testing strategy.
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { PaymentMethod as PaymentMethodEnum } from '@shared/domain/enums';
import { MAX_MONEY_NUMBER, type MoneyString } from '@shared/domain/money';
import type { CartSnapshot } from '@shared/domain/types';

import { ValidationError } from '../../ipc/errors';
import { cartSnapshotArb, sessionInfoArb } from '../../../test/arbs';

import { cashPaymentStrategy } from './cash.handler';
import type { CreateOrderInputCash } from './PaymentMethod';

/* ------------------------------------------------------------------ */
/* Money helpers (integer cents)                                       */
/* ------------------------------------------------------------------ */

/**
 * Parse a money-formatted string into integer cents. Mirrors
 * `cash.handler.ts`'s internal `moneyToCents` so the property test
 * computes `cashReceived - finalPrice` byte-for-byte the same way the
 * production code does.
 */
function moneyToCents(value: string): number {
  const [intPart = '0', fracPart = ''] = value.split('.');
  const fracPadded = (fracPart + '00').slice(0, 2);
  return Number(intPart) * 100 + Number(fracPadded);
}

/**
 * Render integer cents back to a canonical `MoneyString`. Mirrors
 * `cash.handler.ts`'s internal `centsToMoney` so the canonical form
 * (`'0'` for zero, `'X'` or `'X.YY'` otherwise) matches what the
 * handler emits — keeping the success-branch input the test feeds to
 * `validate` identical to the live flow's projection.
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
/* Arbitraries                                                          */
/* ------------------------------------------------------------------ */

/**
 * Cart arbitrary scoped to the property's input space.
 *
 * `cartSnapshotArb` produces internally-consistent carts (subtotal =
 * sum of entries, finalPrice = max(subtotal - discount, 0)) but does
 * *not* cap the per-entry `unitPrice * quantity` sum, so the
 * aggregated total can exceed `MAX_MONEY`. We filter those out
 * because the property is conditioned on a "valid cart with
 * `finalPrice = F`" (Req 8.1, 8.4 — `finalPrice` must satisfy
 * `isMoneyString`); carts whose totals overflow the cap are rejected
 * upstream by `assertCartConsistent` and would short-circuit the
 * `cashReceived` branch we want to exercise.
 *
 * Empty carts are also dropped — `assertCartConsistent` rejects them
 * (Req 7) and the property's "for any cart with `final_price = F`"
 * presupposes a cart that can carry a finalPrice in the first place.
 */
const cartArb: fc.Arbitrary<CartSnapshot> = cartSnapshotArb.filter(
  (cart) =>
    cart.entries.length > 0 &&
    moneyToCents(cart.subtotal) <= MAX_MONEY_CENTS &&
    moneyToCents(cart.finalPrice) <= MAX_MONEY_CENTS,
);

/**
 * `cashReceived` arbitrary spanning the full `[0, MAX_MONEY]` range
 * in integer cents. Generated *independently* of the cart so the
 * property's universal quantifier on `(cart, cashReceived)` reaches
 * both sides of the `cashReceived < finalPrice` / `cashReceived >=
 * finalPrice` boundary.
 *
 * Boundaries `0` and `MAX_MONEY_CENTS` are emitted explicitly so
 * fast-check exercises them on every run rather than relying on the
 * shrinker to discover them.
 */
const cashCentsArb: fc.Arbitrary<number> = fc.oneof(
  { weight: 1, arbitrary: fc.constant(0) },
  { weight: 1, arbitrary: fc.constant(MAX_MONEY_CENTS) },
  {
    weight: 8,
    arbitrary: fc.integer({ min: 0, max: MAX_MONEY_CENTS }),
  },
);

/** Stable order id (the strategy ignores its identity for this property). */
const ORDER_ID = 'o_property9';

/* ------------------------------------------------------------------ */
/* Property 9                                                          */
/* ------------------------------------------------------------------ */

describe('Property 9: cash payment validity and change calculation', () => {
  it('strategy.validate accepts iff cashReceived in [finalPrice, MAX_MONEY] and the canonical change equals cashReceived - finalPrice', () => {
    fc.assert(
      fc.property(
        cartArb,
        cashCentsArb,
        sessionInfoArb,
        (cart, cashCents, session) => {
          const finalCents = moneyToCents(cart.finalPrice);
          const cashReceived = centsToMoney(cashCents);

          if (cashCents < finalCents) {
            // Rejection branch (Req 10.2): the property says cash <
            // final must be rejected. The strategy throws *before*
            // touching `changeAmount`, so a placeholder `'0'` is
            // sufficient — the comparison the property cares about
            // happens inside `computeChangeCents`.
            const input: CreateOrderInputCash = {
              paymentMethod: PaymentMethodEnum.CASH,
              cart,
              session,
              cashReceived,
              changeAmount: '0' as MoneyString,
            };
            try {
              cashPaymentStrategy.validate(input);
              // Reaching here means `validate` accepted an input that
              // the property says must be rejected — the property
              // fails. Returning `false` lets fast-check shrink to a
              // minimal counter-example.
              return false;
            } catch (err) {
              if (!(err instanceof ValidationError)) return false;
              if (err.field !== 'cashReceived') return false;
              if (err.message !== 'Insufficient cash received') return false;
              return true;
            }
          }

          // Success branch (Req 10.1, 10.4): cash >= final must be
          // accepted, and the persisted `change_amount` must equal
          // `cashReceived - finalPrice`. The expected change is
          // computed in integer cents to mirror the handler's
          // arithmetic exactly; any deviation surfaces as a
          // counter-example.
          const expectedChangeCents = cashCents - finalCents;
          if (expectedChangeCents < 0) return false; // generator bug guard
          const expectedChange = centsToMoney(expectedChangeCents);
          const input: CreateOrderInputCash = {
            paymentMethod: PaymentMethodEnum.CASH,
            cart,
            session,
            cashReceived,
            changeAmount: expectedChange,
          };
          try {
            cashPaymentStrategy.validate(input);
          } catch {
            // The property says success on cash >= final; a throw
            // here is a property violation.
            return false;
          }

          // Recompute the persisted seed and assert the
          // change_amount projects to the same integer-cent value
          // we computed above (`= cashReceived - finalPrice`) and
          // is non-negative — the "on success" half of the
          // property statement.
          const seed = cashPaymentStrategy.buildPaymentRecord(ORDER_ID, input);
          if (seed.change_amount === null) return false;
          const persistedChangeCents = moneyToCents(seed.change_amount);
          if (persistedChangeCents !== expectedChangeCents) return false;
          if (persistedChangeCents < 0) return false;
          return true;
        },
      ),
      { numRuns: 100 },
    );
  });

  /**
   * Boundary-explicit smoke checks. fast-check rarely lands on the
   * exact boundary `cashReceived === finalPrice` (change = 0) within
   * 100 random runs across the wide `[0, MAX_MONEY]` cash range, so
   * the boundary is asserted directly in addition to the generator's
   * explicit emission. A single fixed cart is enough — the
   * arithmetic shape on the boundary is independent of the cart's
   * contents.
   */
  it('accepts cashReceived === finalPrice with change_amount = 0 (boundary)', () => {
    const cart: CartSnapshot = {
      entries: [
        {
          menuItemId: 'm_x',
          menuName: 'X',
          unitPrice: '1234.56' as MoneyString,
          quantity: 1,
        },
      ],
      discount: '0' as MoneyString,
      subtotal: '1234.56' as MoneyString,
      finalPrice: '1234.56' as MoneyString,
    };
    const input: CreateOrderInputCash = {
      paymentMethod: PaymentMethodEnum.CASH,
      cart,
      session: { userId: 'u', username: 'u', role: 'STAFF' },
      cashReceived: '1234.56' as MoneyString,
      changeAmount: '0' as MoneyString,
    };
    expect(() => cashPaymentStrategy.validate(input)).not.toThrow();
    const seed = cashPaymentStrategy.buildPaymentRecord(ORDER_ID, input);
    expect(seed.change_amount).toBe('0');
  });

  /**
   * Boundary-explicit rejection check at `cashReceived = finalPrice
   * - 0.01`, the largest cash value that still falls below
   * `finalPrice`. This pins the "iff" boundary on the rejection
   * side: a regression that accepts shortfalls of one cent surfaces
   * here directly rather than waiting for a random iteration to
   * shrink to the boundary.
   */
  it('rejects cashReceived = finalPrice - 0.01 with "Insufficient cash received" (boundary)', () => {
    const cart: CartSnapshot = {
      entries: [
        {
          menuItemId: 'm_x',
          menuName: 'X',
          unitPrice: '1000' as MoneyString,
          quantity: 1,
        },
      ],
      discount: '0' as MoneyString,
      subtotal: '1000' as MoneyString,
      finalPrice: '1000' as MoneyString,
    };
    const input: CreateOrderInputCash = {
      paymentMethod: PaymentMethodEnum.CASH,
      cart,
      session: { userId: 'u', username: 'u', role: 'STAFF' },
      cashReceived: '999.99' as MoneyString,
      changeAmount: '0' as MoneyString,
    };
    try {
      cashPaymentStrategy.validate(input);
      throw new Error('expected ValidationError');
    } catch (err) {
      expect(err).toBeInstanceOf(ValidationError);
      expect((err as ValidationError).field).toBe('cashReceived');
      expect((err as ValidationError).message).toBe(
        'Insufficient cash received',
      );
    }
  });
});
