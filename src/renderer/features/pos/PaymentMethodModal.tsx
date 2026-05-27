/**
 * PaymentMethodModal — payment-method picker shown when the cashier
 * taps "Checkout" with a non-empty cart (Req 7.12). The user picks
 * between Cash (Req 10) and QRIS (Req 11); both selections forward to
 * the matching modal in the parent. Cancel returns to the POS page
 * with the cart preserved.
 *
 * Why a separate component:
 *   - The cash and QRIS surfaces have very different shapes
 *     (numeric input + change calc vs image + reference note), so
 *     bundling them into one modal would give us a wide else-branch.
 *   - The selector is also the natural keyboard-focus entry point —
 *     focusing the first method button on mount keeps the flow
 *     keyboard-friendly without leaking that concern into the cash
 *     or QRIS modals.
 *
 * The selector itself does not call any IPC — it is purely a UI
 * router between the parent's three states (`closed | cash | qris`).
 *
 * Sensory UI (Req 24.2, 24.5):
 *   - Plays `playOpen` on mount and `playClose` on cancel/select so
 *     the cashier hears the modal entrance / exit alongside the
 *     daisyUI `modal-open` animation. The visual transition runs
 *     synchronously regardless of Sound_Setting.
 *   - The actual `playConfirm` for the payment lives on the Cash /
 *     QRIS modal submit handlers (Req 24.2 "cash or QRIS payment
 *     confirmed") — picking a method is just a UI route, not a
 *     payment confirmation.
 */
import { useEffect, useId, useRef } from 'react';

import { useModalSounds } from '../../hooks/useAppSound';

export type PaymentMethodChoice = 'cash' | 'qris';

interface PaymentMethodModalProps {
  /** Final price to charge, formatted as a money string for display. */
  finalPriceDisplay: string;
  /** Number of cart items, used in the summary line. */
  itemCount: number;
  /** Invoked with the chosen method when the cashier picks one. */
  onSelect: (method: PaymentMethodChoice) => void;
  /** Invoked when the cashier cancels (Esc or Cancel button). */
  onCancel: () => void;
}

export function PaymentMethodModal({
  finalPriceDisplay,
  itemCount,
  onSelect,
  onCancel,
}: PaymentMethodModalProps): JSX.Element {
  const titleId = useId();
  const cashButtonRef = useRef<HTMLButtonElement>(null);
  const { closeWithSound } = useModalSounds();

  // Move focus to the Cash button on mount so the cashier can confirm
  // the most common payment method by pressing Enter immediately.
  useEffect(() => {
    cashButtonRef.current?.focus();
  }, []);

  // Selecting a payment method dismisses this modal and opens the
  // next one. Treat the dismissal as a close event so the audible
  // transition matches the visual modal swap.
  function selectWithSound(method: PaymentMethodChoice): void {
    closeWithSound(() => onSelect(method));
  }

  // Close on Esc — daisyUI's `<dialog>` ships native Esc support, but
  // we render with `modal-open` (no native dialog open state) so we
  // bind it ourselves.
  useEffect(() => {
    function handleKey(event: KeyboardEvent): void {
      if (event.key === 'Escape') closeWithSound(onCancel);
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [closeWithSound, onCancel]);

  return (
    <dialog className="modal modal-open" aria-labelledby={titleId}>
      <div className="modal-box max-w-md">
        <h2 id={titleId} className="text-lg font-semibold">
          Choose payment method
        </h2>
        <p className="mt-1 text-sm opacity-70">
          {itemCount} {itemCount === 1 ? 'item' : 'items'} · Total{' '}
          <span className="font-medium text-base-content">
            {finalPriceDisplay}
          </span>
        </p>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            ref={cashButtonRef}
            type="button"
            className="btn btn-primary h-20 flex-col gap-1 text-base"
            onClick={() => selectWithSound('cash')}
            aria-label="Pay with cash"
          >
            <span className="text-2xl" aria-hidden="true">
              💵
            </span>
            <span>Cash</span>
          </button>
          <button
            type="button"
            className="btn btn-primary btn-outline h-20 flex-col gap-1 text-base"
            onClick={() => selectWithSound('qris')}
            aria-label="Pay with QRIS"
          >
            <span className="text-2xl" aria-hidden="true">
              📱
            </span>
            <span>QRIS</span>
          </button>
        </div>

        <div className="modal-action">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => closeWithSound(onCancel)}
          >
            Cancel
          </button>
        </div>
      </div>

      {/* Backdrop click closes the modal. `<dialog>` renders its
          backdrop via `::backdrop`, but with `modal-open` (i.e. not
          using the native `showModal()` API) we add a clickable area
          here so the cashier can dismiss with a tap outside the box. */}
      <button
        type="button"
        aria-label="Cancel"
        className="modal-backdrop"
        onClick={() => closeWithSound(onCancel)}
      >
        close
      </button>
    </dialog>
  );
}
