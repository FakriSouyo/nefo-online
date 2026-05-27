/**
 * CashModal — cash payment confirmation surface (Req 10.1, 10.2,
 * 10.5).
 *
 * Surface:
 *   - Read-only "Final price" line showing the amount to charge.
 *   - `cashReceived` decimal input bound to local state. The input
 *     accepts any string the user types; the parsed value is the one
 *     that drives validation and the live change line.
 *   - Live change preview computed in cents from
 *     `cashReceived - finalPrice`. Renders `—` while the input is
 *     blank or invalid, so the cashier never sees a stale or
 *     misleading number.
 *   - Inline validation errors (Req 10.2, 10.3, 27.6, 27.7):
 *       · "Invalid cash amount" — non-numeric, > 999,999,999.99,
 *         or > 2 fractional digits.
 *       · "Insufficient cash received" — amount < final price.
 *   - "Confirm" button disabled while validation fails or while the
 *     IPC call is in flight. On success the parent receives an
 *     `OrderConfirmation` and resets the cart.
 *
 * Validation runs locally **and** in the main process. Local checks
 * exist purely to give the cashier immediate feedback (Req 27.6) and
 * keep the IPC quiet on obvious typos; the authoritative validation
 * lives in `Cash_Payment_Handler.confirm` (Req 10.1, 10.2, 10.3) and
 * surfaces back over the IPC envelope as `VALIDATION` errors that
 * we render with `ipcError`.
 *
 * Sensory UI (Req 24.2, 24.5):
 *   - `playOpen` on mount and `playClose` on every dismissal path
 *     (Cancel button, Esc, backdrop click) match the modal's daisyUI
 *     entrance/exit animation.
 *   - `playConfirm` fires synchronously the moment the cashier
 *     submits the form — before the IPC roundtrip — so the audible
 *     "this action was registered" cue lands immediately. The visual
 *     equivalent is the button transitioning into its `submitting`
 *     spinner state on the same render, both within Req 24.5's
 *     100ms budget.
 *   - `playError` fires inside the IPC catch branch alongside the
 *     inline / `ipcError` alert, so a rejected `payment.confirmCash`
 *     is announced both visually and audibly. The `playSuccess`
 *     chime is owned by the parent (`PosPage.handlePaymentSuccess`)
 *     so the cash and QRIS modals share one success path.
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';

import {
  IpcCallError,
  invokeIpc,
} from '../../hooks/useIpc';
import { useAppSound, useModalSounds } from '../../hooks/useAppSound';
import type {
  CartSnapshot,
  OrderConfirmation,
} from '@shared';

import {
  centsToMoney,
  formatCents,
  validateCashInput,
} from './payment.helpers';

/* ------------------------------------------------------------------ */
/* Props                                                              */
/* ------------------------------------------------------------------ */

interface CashModalProps {
  /** Snapshot of the active cart to forward to the IPC handler. */
  cart: CartSnapshot;
  /** Pre-formatted final price for the display line (`Rp ...`). */
  finalPriceDisplay: string;
  /** Invoked when the IPC call returns `{ ok: true }`. */
  onSuccess: (confirmation: OrderConfirmation) => void;
  /** Invoked when the cashier cancels — cart is preserved. */
  onCancel: () => void;
}

/* ------------------------------------------------------------------ */
/* Component                                                          */
/* ------------------------------------------------------------------ */

export function CashModal({
  cart,
  finalPriceDisplay,
  onSuccess,
  onCancel,
}: CashModalProps): JSX.Element {
  const titleId = useId();
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const inputRef = useRef<HTMLInputElement>(null);

  const [cashReceived, setCashReceived] = useState('');
  /** `null` = no validation error to render yet. */
  const [validationError, setValidationError] = useState<string | null>(null);
  /** Server-side error (e.g. VALIDATION from the IPC handler). */
  const [ipcError, setIpcError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { closeWithSound } = useModalSounds();
  const { playConfirm, playError } = useAppSound();

  // Single helper so Cancel / Esc / backdrop all play the close
  // chime alongside the unmount animation. We refuse to close mid-
  // submit: cancelling a partial IPC call would leave the user
  // uncertain about whether the order went through, even though the
  // handler is atomic.
  function tryClose(): void {
    if (submitting) return;
    closeWithSound(onCancel);
  }

  // Focus the cash input on mount so the cashier can start typing
  // immediately. The cashier just clicked "Cash" on the previous
  // modal, so this is the next obvious action.
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Close on Esc unless we're mid-submit (cancelling a partial IPC
  // call would leave the user uncertain about whether the order went
  // through, even though the handler is atomic).
  useEffect(() => {
    function handleKey(event: KeyboardEvent): void {
      if (event.key === 'Escape' && !submitting) tryClose();
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
    // `tryClose` reads `submitting` and the modal-sound helper, so
    // re-binding when `submitting` flips keeps the closure fresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onCancel, submitting]);

  // Recompute parsed cents and change on every keystroke so the
  // change line reflects the input live (Req 10.4 modelled in the UI;
  // the persisted change_amount is computed in the main process).
  const validation = useMemo(
    () => validateCashInput(cashReceived, cart.finalPrice),
    [cashReceived, cart.finalPrice],
  );
  const isInputInvalid = validation.kind === 'invalid';
  const isInsufficient = validation.kind === 'insufficient';
  const changeCents =
    validation.kind === 'ok' ? validation.changeCents : null;

  // Submit is allowed iff the input parses, is >= finalPrice, and we
  // are not already mid-submit.
  const canSubmit = !submitting && validation.kind === 'ok';

  function onChangeInput(value: string): void {
    setCashReceived(value);
    // Live-clear inline errors per Req 27.7. The next render will
    // recompute validity from the new value and surface any remaining
    // error on submit.
    if (validationError !== null) setValidationError(null);
    if (ipcError !== null) setIpcError(null);
  }

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    if (submitting) return;

    // Run the local checks once more so a paste-then-Enter path can't
    // skip past the disabled state.
    if (validation.kind === 'invalid' || validation.kind === 'blank') {
      setValidationError('Invalid cash amount');
      // Local validation failure is a "transaction fails" branch
      // (Req 24.2 error event) from the cashier's POV — the form
      // refused to submit. Pair the inline alert with `playError`.
      playError();
      return;
    }
    if (validation.kind === 'insufficient') {
      setValidationError('Insufficient cash received');
      playError();
      return;
    }

    setValidationError(null);
    setIpcError(null);
    setSubmitting(true);
    // Fire `playConfirm` synchronously alongside the spinner state
    // change (Req 24.2 "cash payment confirmed", Req 24.5 visual
    // feedback within 100ms). The IPC roundtrip can take longer than
    // 150ms; queueing the chime here, before the await, guarantees
    // the audible cue is timed to the cashier's tap rather than to
    // the round-trip resolution.
    playConfirm();
    try {
      const cashReceivedMoney = centsToMoney(validation.cents);
      const result = await invokeIpc(
        'payment.confirmCash',
        { cart, cashReceived: cashReceivedMoney },
        { swallow: true },
      );
      onSuccess(result);
    } catch (err) {
      // The IPC promise rejected — the transaction failed. Play the
      // error chime alongside the inline alert and the toast that
      // `useIpc` would otherwise have shown (we passed
      // `swallow: true`, so the toast was suppressed in favour of
      // these inline branches).
      playError();
      if (err instanceof IpcCallError) {
        // Map known fields from the cash handler to the input where
        // appropriate; everything else surfaces as a generic submit
        // error on the modal.
        if (err.field === 'cashReceived') {
          setValidationError(err.message);
        } else {
          setIpcError(err.message);
        }
      } else {
        setIpcError(
          err instanceof Error ? err.message : 'Failed to confirm payment',
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog className="modal modal-open" aria-labelledby={titleId}>
      <div className="modal-box max-w-md">
        <form
          className="flex flex-col gap-3"
          onSubmit={handleSubmit}
          noValidate
        >
          <h2 id={titleId} className="text-lg font-semibold">
            Cash payment
          </h2>

          <dl className="flex flex-col gap-1 rounded-lg bg-base-200 p-3 text-sm">
            <div className="flex items-center justify-between">
              <dt className="opacity-70">Final price</dt>
              <dd className="font-semibold text-primary">
                {finalPriceDisplay}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="opacity-70">Change</dt>
              <dd
                className="font-medium"
                aria-live="polite"
                data-testid="cash-change"
              >
                {changeCents === null ? '—' : formatCents(changeCents)}
              </dd>
            </div>
          </dl>

          <div className="form-control">
            <label className="label" htmlFor={inputId}>
              <span className="label-text">Cash received</span>
            </label>
            <input
              id={inputId}
              ref={inputRef}
              className={
                validationError !== null
                  ? 'input input-bordered input-error'
                  : 'input input-bordered'
              }
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="e.g. 50000"
              value={cashReceived}
              onChange={(e) => onChangeInput(e.target.value)}
              aria-invalid={validationError !== null}
              aria-describedby={
                validationError !== null ? errorId : undefined
              }
              disabled={submitting}
            />
            {validationError !== null ? (
              <span
                id={errorId}
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                {validationError}
              </span>
            ) : isInputInvalid ? (
              <span
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                Invalid cash amount
              </span>
            ) : isInsufficient ? (
              <span
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                Insufficient cash received
              </span>
            ) : null}
          </div>

          {ipcError !== null && (
            <div role="alert" className="alert alert-error">
              <span>{ipcError}</span>
            </div>
          )}

          <div className="modal-action">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={tryClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!canSubmit}
            >
              {submitting ? (
                <>
                  <span
                    className="loading loading-spinner loading-xs"
                    aria-hidden="true"
                  />
                  Confirming…
                </>
              ) : (
                'Confirm cash'
              )}
            </button>
          </div>
        </form>
      </div>

      <button
        type="button"
        aria-label="Cancel"
        className="modal-backdrop"
        onClick={tryClose}
      >
        close
      </button>
    </dialog>
  );
}
