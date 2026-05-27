/**
 * `Cash_Payment_Handler` — IPC entry-point for `payment.confirmCash`
 * (Req 10, design §Order Creation and Payment Flow).
 *
 * Two surfaces are exported:
 *
 *   - `CashPaymentHandler` — the handler class. `registerServices()`
 *     constructs one against the live `POS_Service` and binds its
 *     `confirm` method to the `payment.confirmCash` channel.
 *   - `cashPaymentStrategy` — the `PaymentMethod` strategy that
 *     `POS_Service.createOrderWithPayment` resolves through the
 *     registry to validate the input again and produce the seed for
 *     `prisma.payment.create` (Req 31.1, 29.3).
 *
 * The handler:
 *
 *   1. Re-validates `cashReceived` against the money rules (finite,
 *      `[0, 999_999_999.99]`, ≤ 2 fractional digits — Req 10.1, 10.3).
 *   2. Re-validates the cart math from the renderer-supplied
 *      `CartSnapshot` (subtotal/finalPrice match a recomputation —
 *      Req 8.4, 9.3) so a tampered renderer cannot force a bad total.
 *   3. Asserts `cashReceived >= finalPrice` (Req 10.1) and computes
 *      `changeAmount = cashReceived - finalPrice` (Req 10.4).
 *   4. Delegates to `POS_Service.createOrderWithPayment` with the
 *      pre-computed `changeAmount` so persistence happens inside one
 *      transaction (Req 9.6, 10.6).
 *
 * On any validation failure the handler throws `ValidationError`;
 * the surrounding IPC envelope renders that as `{ ok: false, code:
 * 'VALIDATION', field }` and the renderer's cart is preserved
 * (Req 10.2, 10.3).
 *
 * Money math is performed in **integer cents** so the handler never
 * sees IEEE-754 drift; the same approach the renderer cart uses
 * (`src/renderer/store/cart.store.ts`).
 *
 * @see ./PaymentMethod.ts
 * @see ./registry.ts
 * @see Requirements 10.1, 10.3, 10.4, 10.7, 31.1
 */
import { PaymentMethod as PaymentMethodEnum } from '@shared/domain/enums';
import {
  isMoneyString,
  MONEY_ZERO,
  type MoneyString,
} from '@shared/domain/money';
import type {
  CartEntry,
  CartSnapshot,
  SessionInfo,
} from '@shared/domain/types';
import type { OrderConfirmation } from '@shared/ipc/contracts';

import { ValidationError } from '../../ipc/errors';

import type {
  CreateOrderInputCash,
  PaymentMethod,
  PaymentRecordSeed,
  PosService,
} from './PaymentMethod';

/* ------------------------------------------------------------------ */
/* Money helpers (integer cents)                                       */
/* ------------------------------------------------------------------ */

/**
 * Parse a `MoneyString` into integer cents. Caller is responsible for
 * ensuring the input passed `isMoneyString` first; this helper does
 * not re-validate.
 */
function moneyToCents(value: string): number {
  const [intPart = '0', fracPart = ''] = value.split('.');
  const fracPadded = (fracPart + '00').slice(0, 2);
  return Number(intPart) * 100 + Number(fracPadded);
}

/**
 * Render integer cents back to a canonical `MoneyString`. Emits `'0'`
 * for zero and `'X.YY'` otherwise so the result satisfies
 * `isMoneyString`.
 */
function centsToMoney(cents: number): MoneyString {
  if (cents <= 0) return MONEY_ZERO;
  const whole = Math.floor(cents / 100);
  const frac = cents % 100;
  if (frac === 0) return String(whole) as MoneyString;
  return `${whole}.${frac.toString().padStart(2, '0')}` as MoneyString;
}

/** Sum every `entry.quantity * entry.unitPrice` in cents. */
function computeSubtotalCents(entries: ReadonlyArray<CartEntry>): number {
  let acc = 0;
  for (const entry of entries) {
    acc += moneyToCents(entry.unitPrice) * entry.quantity;
  }
  return acc;
}

/* ------------------------------------------------------------------ */
/* Cart consistency check (defence in depth)                            */
/* ------------------------------------------------------------------ */

/**
 * Re-validate that the renderer-supplied `CartSnapshot` is internally
 * consistent (Req 9.3, 8.2, 8.4). Throws `ValidationError` on a
 * mismatch so the renderer cannot force a different total than the
 * one its own cart computed.
 *
 * Checks:
 *
 *   - Each `entry.unitPrice` is a valid `MoneyString`.
 *   - Each `entry.quantity` is in `[1, 999]` (Req 7.11).
 *   - `discount`, `subtotal`, and `finalPrice` are valid
 *     `MoneyString` values.
 *   - Recomputed subtotal matches `cart.subtotal`.
 *   - `0 <= discount <= subtotal` (Req 7.8–7.10).
 *   - `finalPrice = max(subtotal - discount, 0)` (Req 8.3, 8.4).
 */
export function assertCartConsistent(cart: CartSnapshot): void {
  if (!Array.isArray(cart.entries)) {
    throw new ValidationError('cart', 'Cart entries must be an array');
  }
  if (cart.entries.length === 0) {
    throw new ValidationError('cart', 'Cart is empty');
  }
  for (const entry of cart.entries) {
    if (!isMoneyString(entry.unitPrice)) {
      throw new ValidationError(
        'cart',
        'Cart entry has an invalid unit price',
      );
    }
    if (
      !Number.isInteger(entry.quantity) ||
      entry.quantity < 1 ||
      entry.quantity > 999
    ) {
      throw new ValidationError(
        'cart',
        'Cart entry quantity must be an integer in [1, 999]',
      );
    }
  }
  if (!isMoneyString(cart.discount)) {
    throw new ValidationError('cart', 'Cart discount is invalid');
  }
  if (!isMoneyString(cart.subtotal)) {
    throw new ValidationError('cart', 'Cart subtotal is invalid');
  }
  if (!isMoneyString(cart.finalPrice)) {
    throw new ValidationError('cart', 'Cart final price is invalid');
  }
  const subtotalCents = computeSubtotalCents(cart.entries);
  if (subtotalCents !== moneyToCents(cart.subtotal)) {
    throw new ValidationError('cart', 'Cart subtotal does not match entries');
  }
  const discountCents = moneyToCents(cart.discount);
  if (discountCents > subtotalCents) {
    throw new ValidationError(
      'discount',
      'Discount cannot exceed subtotal',
    );
  }
  const expectedFinalCents = Math.max(subtotalCents - discountCents, 0);
  if (expectedFinalCents !== moneyToCents(cart.finalPrice)) {
    throw new ValidationError(
      'cart',
      'Cart final price does not match subtotal minus discount',
    );
  }
}

/* ------------------------------------------------------------------ */
/* Cash-specific validation                                             */
/* ------------------------------------------------------------------ */

/**
 * Validate `cashReceived` against the money rules (Req 10.1, 10.3).
 *
 * The IPC schema (placeholder in Phase 1, real schema in 4.8) already
 * validates the string at the boundary, but Req 29.3 requires the
 * service to repeat the check defensively. We use `isMoneyString`
 * which folds the format match and the `<= 999_999_999.99` cap into
 * a single predicate.
 */
function validateCashReceivedFormat(value: unknown): MoneyString {
  if (typeof value !== 'string') {
    throw new ValidationError('cashReceived', 'Invalid cash amount');
  }
  if (!isMoneyString(value)) {
    throw new ValidationError('cashReceived', 'Invalid cash amount');
  }
  return value;
}

/**
 * Compute change as integer cents and assert the
 * `cashReceived >= finalPrice` invariant (Req 10.1, 10.4, 10.7).
 *
 * Throws `ValidationError('cashReceived', 'Insufficient cash
 * received')` on shortfall — the message wording matches Req 10.2 so
 * the renderer can render it inline next to the input.
 *
 * `changeAmount` is bounded above by `999_999_999.99` because both
 * `cashReceived` and `finalPrice` are within `[0, MAX_MONEY]` and
 * `change = cash - final`, so any positive result also fits.
 */
function computeChangeCents(
  cashReceived: MoneyString,
  finalPrice: MoneyString,
): number {
  const cashCents = moneyToCents(cashReceived);
  const finalCents = moneyToCents(finalPrice);
  if (cashCents < finalCents) {
    throw new ValidationError(
      'cashReceived',
      'Insufficient cash received',
    );
  }
  const change = cashCents - finalCents;
  return change;
}

/* ------------------------------------------------------------------ */
/* PaymentMethod strategy                                               */
/* ------------------------------------------------------------------ */

/**
 * Cash strategy used by `POS_Service.createOrderWithPayment` to
 * re-validate the input inside the transaction and produce the seed
 * for `prisma.payment.create` (Req 31.1).
 */
export const cashPaymentStrategy: PaymentMethod<CreateOrderInputCash> = {
  id: PaymentMethodEnum.CASH,
  displayName: 'Cash',

  /**
   * Defence-in-depth re-check executed inside POS_Service. Mirrors
   * `CashPaymentHandler.confirm` exactly so the persisted order is
   * never out of sync with the values passed across IPC.
   */
  validate(input: CreateOrderInputCash): void {
    assertCartConsistent(input.cart);
    const cashReceived = validateCashReceivedFormat(input.cashReceived);
    const expectedChange = computeChangeCents(
      cashReceived,
      input.cart.finalPrice,
    );
    if (!isMoneyString(input.changeAmount)) {
      throw new ValidationError(
        'changeAmount',
        'Change amount is invalid',
      );
    }
    if (moneyToCents(input.changeAmount) !== expectedChange) {
      throw new ValidationError(
        'changeAmount',
        'Change amount does not match cash received minus final price',
      );
    }
  },

  /**
   * Project the validated input into a `PaymentRecordSeed`. Called
   * by POS_Service immediately after `validate`. `confirmed_at` is
   * filled by the database `@default(now())`.
   */
  buildPaymentRecord(
    orderId: string,
    input: CreateOrderInputCash,
  ): PaymentRecordSeed {
    return {
      order_id: orderId,
      method: PaymentMethodEnum.CASH,
      cash_received: input.cashReceived,
      change_amount: input.changeAmount,
      qris_reference_note: null,
      confirmed_by: input.session.userId,
    };
  },
};

/* ------------------------------------------------------------------ */
/* IPC handler                                                          */
/* ------------------------------------------------------------------ */

/**
 * Handler bound to the `payment.confirmCash` IPC channel.
 *
 * `confirm` is the renderer's single entry-point for cash
 * confirmation. It performs handler-side validation (the
 * `cashReceived` format and the cart math), computes change, then
 * delegates to `POS_Service.createOrderWithPayment` for transactional
 * persistence (design §Order Creation and Payment Flow).
 *
 * Construction takes the `POS_Service` (placeholder in this phase,
 * real implementation in task 4.8) so the handler is testable in
 * isolation by injecting a stub. An optional `onSuccess(orderId)`
 * hook fires after the order commits and is used by the auto-print
 * pipeline (Req 22.1, 22.3); failures inside the hook are absorbed
 * by the hook itself so the persisted Order / Payment are never
 * altered (Req 22.5).
 */
export class CashPaymentHandler {
  public constructor(
    private readonly pos: PosService,
    private readonly onSuccess?: (orderId: string) => Promise<void> | void,
  ) {}

  /**
   * Confirm a cash payment for the supplied cart and create the
   * Order, OrderItems, and Payment in a single transaction.
   *
   * @throws ValidationError when the cart math, the cash format, or
   *   the cash-vs-final-price relationship is invalid.
   * @returns The persisted Order, OrderItems, and Payment.
   */
  public async confirm(
    payload: { cart: CartSnapshot; cashReceived: MoneyString },
    session: SessionInfo,
  ): Promise<OrderConfirmation> {
    assertCartConsistent(payload.cart);
    const cashReceived = validateCashReceivedFormat(payload.cashReceived);
    const changeCents = computeChangeCents(
      cashReceived,
      payload.cart.finalPrice,
    );

    const result = await this.pos.createOrderWithPayment({
      paymentMethod: PaymentMethodEnum.CASH,
      cart: payload.cart,
      session,
      cashReceived,
      changeAmount: centsToMoney(changeCents),
    });

    // Fire the auto-print hook AFTER the transaction commits
    // (Req 22.1). The hook reads `app_settings.auto_print_after_payment`
    // and, when enabled, dispatches `printer.printReceipt` with the
    // configured copy count. The hook owns its own error handling
    // so a print failure never alters the just-persisted Order /
    // Payment (Req 22.5).
    if (this.onSuccess) {
      try {
        await this.onSuccess(result.order.id);
      } catch (err) {
        // Defensive: a misbehaving hook MUST NOT fail the IPC
        // response — the order has already committed.
        // eslint-disable-next-line no-console
        console.error('[payment] cash success hook threw:', err);
      }
    }
    return result;
  }
}
