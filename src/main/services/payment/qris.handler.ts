/**
 * `QRIS_Payment_Handler` — IPC entry-point for `payment.confirmQris`
 * (Req 11, design §Order Creation and Payment Flow).
 *
 * Two surfaces are exported:
 *
 *   - `QrisPaymentHandler` — handler class. `registerServices()`
 *     constructs one against the live `POS_Service` and binds its
 *     `confirm` method to the `payment.confirmQris` channel.
 *   - `qrisPaymentStrategy` — the `PaymentMethod` strategy resolved by
 *     `POS_Service.createOrderWithPayment` to re-validate the input
 *     inside the transaction and produce the seed for
 *     `prisma.payment.create` (Req 31.1, 29.3).
 *
 * The handler:
 *
 *   1. Re-validates the renderer-supplied `CartSnapshot` for internal
 *      consistency (`assertCartConsistent`, shared with the cash
 *      handler) — Req 8.4, 9.3.
 *   2. Normalises and bounds the optional `qrisReferenceNote`:
 *      - Empty / whitespace-only collapses to `null` ("treats empty
 *        string as no note", Req 11.3).
 *      - Otherwise the trimmed value must be ≤ 200 characters
 *        (Req 11.4).
 *   3. Delegates to `POS_Service.createOrderWithPayment` so the
 *      Order, OrderItems, and Payment persist in a single
 *      transaction (Req 9.6, 11.5).
 *
 * Req 11.2 (QRIS image readability) is enforced before this handler
 * runs — the renderer hides the confirm control when
 * `app_settings.qris_image_path` is missing or unreadable. Req 11.6
 * (no external verification call) is naturally satisfied because
 * this handler performs no I/O outside of the supplied `POS_Service`.
 *
 * @see ./PaymentMethod.ts
 * @see ./registry.ts
 * @see ./cash.handler.ts (shares `assertCartConsistent`)
 * @see Requirements 11.3, 11.4, 31.1
 */
import { PaymentMethod as PaymentMethodEnum } from '@shared/domain/enums';
import type { CartSnapshot, SessionInfo } from '@shared/domain/types';
import type { OrderConfirmation } from '@shared/ipc/contracts';

import { ValidationError } from '../../ipc/errors';

import { assertCartConsistent } from './cash.handler';
import type {
  CreateOrderInputQris,
  PaymentMethod,
  PaymentRecordSeed,
  PosService,
} from './PaymentMethod';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

/** Maximum length of a `qris_reference_note` (Req 11.4). */
export const QRIS_REFERENCE_NOTE_MAX_LENGTH = 200;

/* ------------------------------------------------------------------ */
/* Note normalisation + validation                                      */
/* ------------------------------------------------------------------ */

/**
 * Normalise the optional reference note (Req 11.3, 11.4):
 *
 *   - `undefined` / `null`     → `null`
 *   - empty / whitespace-only  → `null` ("treats empty string as no
 *                                note", Req 11.3)
 *   - non-string               → `ValidationError`
 *   - longer than 200 chars    → `ValidationError` with the message
 *                                from Req 11.4
 *   - otherwise                → trimmed value
 *
 * The trim happens before the length check so the renderer surfaces
 * a single, deterministic inline error regardless of incidental
 * whitespace (Req 27.6, 27.7).
 */
export function normalizeQrisReferenceNote(input: unknown): string | null {
  if (input === undefined || input === null) return null;
  if (typeof input !== 'string') {
    throw new ValidationError(
      'qrisReferenceNote',
      'Reference note must be at most 200 characters',
    );
  }
  // Req 11.4 measures the raw character count, but in practice the
  // renderer always submits a trimmed value. Check the raw length
  // against the cap so a 201-character note (or any value padded
  // with spaces past 200) is rejected even before trimming.
  if (input.length > QRIS_REFERENCE_NOTE_MAX_LENGTH) {
    throw new ValidationError(
      'qrisReferenceNote',
      'Reference note must be at most 200 characters',
    );
  }
  const trimmed = input.trim();
  if (trimmed.length === 0) return null;
  return trimmed;
}

/* ------------------------------------------------------------------ */
/* PaymentMethod strategy                                               */
/* ------------------------------------------------------------------ */

/**
 * QRIS strategy used by `POS_Service.createOrderWithPayment` to
 * re-validate the input inside the transaction and produce the seed
 * for `prisma.payment.create` (Req 31.1).
 */
export const qrisPaymentStrategy: PaymentMethod<CreateOrderInputQris> = {
  id: PaymentMethodEnum.QRIS,
  displayName: 'QRIS',

  /**
   * Defence-in-depth re-check executed inside POS_Service. Mirrors
   * `QrisPaymentHandler.confirm` exactly so the persisted order is
   * never out of sync with the values passed across IPC.
   */
  validate(input: CreateOrderInputQris): void {
    assertCartConsistent(input.cart);
    if (input.qrisReferenceNote !== null) {
      if (typeof input.qrisReferenceNote !== 'string') {
        throw new ValidationError(
          'qrisReferenceNote',
          'Reference note must be at most 200 characters',
        );
      }
      if (input.qrisReferenceNote.length > QRIS_REFERENCE_NOTE_MAX_LENGTH) {
        throw new ValidationError(
          'qrisReferenceNote',
          'Reference note must be at most 200 characters',
        );
      }
      // The handler normalises empty / whitespace-only to `null`;
      // anything reaching this branch should have non-zero trimmed
      // length so a strategy-side check stays consistent.
      if (input.qrisReferenceNote.trim().length === 0) {
        throw new ValidationError(
          'qrisReferenceNote',
          'Reference note must not be whitespace-only',
        );
      }
    }
  },

  /**
   * Project the validated input into a `PaymentRecordSeed`. Called
   * by POS_Service immediately after `validate`. `confirmed_at` is
   * filled by the database `@default(now())`.
   */
  buildPaymentRecord(
    orderId: string,
    input: CreateOrderInputQris,
  ): PaymentRecordSeed {
    return {
      order_id: orderId,
      method: PaymentMethodEnum.QRIS,
      cash_received: null,
      change_amount: null,
      qris_reference_note: input.qrisReferenceNote,
      confirmed_by: input.session.userId,
    };
  },
};

/* ------------------------------------------------------------------ */
/* IPC handler                                                          */
/* ------------------------------------------------------------------ */

/**
 * Handler bound to the `payment.confirmQris` IPC channel.
 *
 * `confirm` is the renderer's single entry-point for QRIS
 * confirmation. It performs handler-side validation (cart math and
 * note bound), normalises the note, then delegates to
 * `POS_Service.createOrderWithPayment` for transactional persistence
 * (design §Order Creation and Payment Flow).
 *
 * Construction takes the `POS_Service` (placeholder in this phase,
 * real implementation in task 4.8) so the handler is testable in
 * isolation by injecting a stub. An optional `onSuccess(orderId)`
 * hook fires after the order commits and is used by the auto-print
 * pipeline (Req 22.1, 22.3); failures inside the hook are absorbed
 * by the hook itself so the persisted Order / Payment are never
 * altered (Req 22.5).
 */
export class QrisPaymentHandler {
  public constructor(
    private readonly pos: PosService,
    private readonly onSuccess?: (orderId: string) => Promise<void> | void,
  ) {}

  /**
   * Confirm a QRIS payment for the supplied cart and create the
   * Order, OrderItems, and Payment in a single transaction.
   *
   * @throws ValidationError when the cart math is inconsistent or
   *   the reference note exceeds 200 characters.
   * @returns The persisted Order, OrderItems, and Payment.
   */
  public async confirm(
    payload: { cart: CartSnapshot; qrisReferenceNote?: string },
    session: SessionInfo,
  ): Promise<OrderConfirmation> {
    assertCartConsistent(payload.cart);
    const note = normalizeQrisReferenceNote(payload.qrisReferenceNote);

    const result = await this.pos.createOrderWithPayment({
      paymentMethod: PaymentMethodEnum.QRIS,
      cart: payload.cart,
      session,
      qrisReferenceNote: note,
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
        console.error('[payment] qris success hook threw:', err);
      }
    }
    return result;
  }
}
