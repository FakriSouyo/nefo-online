/**
 * `PaymentMethod` — strategy interface for v1 payment methods (Req 31.1).
 *
 * Both `Cash_Payment_Handler` and `QRIS_Payment_Handler` register a
 * concrete `PaymentMethod` in the registry (`registry.ts`). When
 * `POS_Service.createOrderWithPayment` runs (task 4.8), it resolves
 * the strategy by `paymentMethod` id and calls
 *
 *   1. `validate(input)`           — re-validates the strategy's
 *                                    required fields inside the
 *                                    transaction (Req 29.3, 29.4).
 *   2. `buildPaymentRecord(...)`   — produces the seed for
 *                                    `prisma.payment.create`.
 *
 * Adding a future payment method (e.g. a payment gateway) requires
 * implementing this interface and registering the implementation —
 * `POS_Service` itself is not modified (Req 31.1).
 *
 * The `confirm()` IPC entry-point methods used by `payment.confirmCash`
 * and `payment.confirmQris` are owned by the corresponding handler
 * classes (`cash.handler.ts`, `qris.handler.ts`); they do the
 * handler-specific work (computing change for cash, normalising the
 * note for qris) and then call `POS_Service.createOrderWithPayment`,
 * which resolves the same strategy through the registry to apply the
 * defence-in-depth validate / record-build steps inside the
 * transaction.
 *
 * @see design.md §Service Catalogue, §PaymentMethod Interface (Req 31.1)
 * @see design.md §Order Creation and Payment Flow
 * @see Requirements 10.1, 10.3, 10.4, 11.3, 11.4, 31.1
 */
import type { PaymentMethod as PaymentMethodId } from '@shared/domain/enums';
import type { MoneyString } from '@shared/domain/money';
import type { CartSnapshot, SessionInfo } from '@shared/domain/types';
import type { OrderConfirmation } from '@shared/ipc/contracts';

/* ------------------------------------------------------------------ */
/* Order-creation input                                                 */
/* ------------------------------------------------------------------ */

/**
 * Input passed to `POS_Service.createOrderWithPayment` by
 * `Cash_Payment_Handler.confirm` (design §Order Creation and Payment
 * Flow). The handler computes `changeAmount` before calling so the
 * arithmetic happens once and the `$transaction` simply persists the
 * pre-computed values.
 */
export interface CreateOrderInputCash {
  paymentMethod: 'CASH';
  cart: CartSnapshot;
  session: SessionInfo;
  /** Within `[finalPrice, 999_999_999.99]` (Req 10.1, 10.2). */
  cashReceived: MoneyString;
  /** Pre-computed `cashReceived - finalPrice` (Req 10.4, 10.7). */
  changeAmount: MoneyString;
}

/**
 * Input passed to `POS_Service.createOrderWithPayment` by
 * `QRIS_Payment_Handler.confirm`. The note is normalised by the
 * handler — empty / whitespace-only collapses to `null` (Req 11.3).
 * No external verification call is made (Req 11.6).
 */
export interface CreateOrderInputQris {
  paymentMethod: 'QRIS';
  cart: CartSnapshot;
  session: SessionInfo;
  /**
   * Optional reference note up to 200 characters (Req 11.3, 11.4).
   * `null` means "no note" — both an omitted field and an empty
   * string are normalised to `null` before reaching this point.
   */
  qrisReferenceNote: string | null;
}

/** Discriminated union covering every v1 payment method. */
export type CreateOrderInput = CreateOrderInputCash | CreateOrderInputQris;

/* ------------------------------------------------------------------ */
/* Persisted record seed                                                */
/* ------------------------------------------------------------------ */

/**
 * Structural shape used to seed `prisma.payment.create({ data: ... })`.
 *
 * Kept structural (rather than typed via `Prisma.PaymentCreateInput`)
 * so the strategy interface does not depend on `@prisma/client`. The
 * field names mirror the `payments` table columns in
 * `prisma/schema.prisma`. `confirmed_at` is left for the database
 * default (`@default(now())`) so the timestamp is consistent with the
 * surrounding `$transaction`'s clock.
 */
export interface PaymentRecordSeed {
  order_id: string;
  /** `'CASH'` or `'QRIS'` (matches `PaymentMethod` enum). */
  method: PaymentMethodId;
  /** Decimal as string for `CASH`, `null` for `QRIS`. */
  cash_received: string | null;
  /** Decimal as string for `CASH`, `null` for `QRIS`. */
  change_amount: string | null;
  /** Trimmed note for `QRIS` when set, otherwise `null`. */
  qris_reference_note: string | null;
  /** Active session user id (Req 11.3). */
  confirmed_by: string;
}

/* ------------------------------------------------------------------ */
/* Strategy interface                                                   */
/* ------------------------------------------------------------------ */

/**
 * Strategy interface implemented by every payment method registered
 * with the `PaymentMethodRegistry`. The interface is parameterised by
 * the concrete `CreateOrderInput` variant so each implementation can
 * narrow `input` to its own payload shape without unsafe casts.
 *
 * Implementations MUST:
 *
 *   - Treat `validate` as pure — no I/O, no side effects — so it can
 *     be invoked twice (handler entry-point + inside the
 *     `$transaction`) for defence-in-depth (Req 29.3).
 *   - Return a `PaymentRecordSeed` from `buildPaymentRecord` whose
 *     `method` matches `id`. POS_Service will pass the result
 *     verbatim to `prisma.payment.create`.
 */
export interface PaymentMethod<
  TInput extends CreateOrderInput = CreateOrderInput,
> {
  /** Stable identifier matching `PaymentMethod` enum / DB column. */
  readonly id: TInput['paymentMethod'];
  /** Human-readable name surfaced in receipts and admin tools. */
  readonly displayName: string;

  /**
   * Re-validate the input against the strategy's invariants. MUST
   * throw `ValidationError` (or another `AppError` subclass) on a
   * rule violation; MUST NOT have side effects. Called twice per
   * order: first by the handler before calling POS_Service, then
   * again inside the `$transaction` (Req 29.3).
   */
  validate(input: TInput): void;

  /**
   * Build the data seed for `prisma.payment.create`. The method
   * receives the freshly-allocated `orderId` so the foreign key is
   * already known. Implementations rely on `validate` having been
   * called immediately beforehand — they MAY assume the input is
   * well-formed, but SHOULD treat their work as a pure projection.
   */
  buildPaymentRecord(orderId: string, input: TInput): PaymentRecordSeed;
}

/* ------------------------------------------------------------------ */
/* POS_Service interface (placeholder for task 4.8)                     */
/* ------------------------------------------------------------------ */

/**
 * Minimal `POS_Service` surface that the payment handlers depend on.
 *
 * The full implementation lands in task 4.8; declaring the shape here
 * lets the handlers be implemented and unit-tested today against an
 * injected stub. Adding behaviour to `POS_Service` later does not
 * touch the handlers — they only see this interface (Req 31.1).
 *
 * `createOrderWithPayment` is the **single transactional entry
 * point** for Order + OrderItem + Payment persistence (Req 9.6,
 * 10.6, 11.5; design §Order Creation and Payment Flow). On
 * validation failure inside the transaction it MUST throw an
 * `AppError` so the renderer's cart is preserved by the
 * surrounding handler.
 */
export interface PosService {
  createOrderWithPayment(input: CreateOrderInput): Promise<OrderConfirmation>;
}
