/**
 * QrisModal — manual QRIS payment confirmation surface (Req 11.1,
 * 11.2, 11.3, 11.7).
 *
 * Surface (when `app_settings.qris_image_path` is configured):
 *   - The cafe's QRIS image and the numeric Final_Price on the same
 *     screen (Req 11.1).
 *   - An optional `qris_reference_note` input capped at 200 characters
 *     (Req 11.4); empty / whitespace-only inputs are normalised to "no
 *     note" by the handler (Req 11.3).
 *   - "Confirm QRIS paid" button that dispatches `payment.confirmQris`.
 *     Until the cashier taps confirm, no Order / Order_Item / Payment
 *     is persisted and no receipt is printed (Req 11.7).
 *
 * Fallback (when `qris_image_path` is missing or unreadable, Req 11.2):
 *   - Replaces the image with a "QRIS image not configured" message.
 *   - Suppresses the Confirm button entirely so the cashier cannot
 *     accidentally record a QRIS payment without showing the customer
 *     a QR code first.
 *
 * Image loading note: in v1 the renderer cannot resolve a `userData`
 * relative path to a viewable URL on its own — the Settings_Service
 * file-loading helper lands in task 9.1. Until then, when the path
 * field returns a non-empty string from `settings.get`, we render a
 * "configured" placeholder card with the path text. The "missing or
 * unreadable" branch from Req 11.2 still applies (path is `null` or
 * empty), so the confirmation gate is correct; the only thing missing
 * is the actual visual rendering of the QR image, which is fixed once
 * the helper exists.
 *
 * Sensory UI (Req 24.2, 24.5):
 *   - `playOpen` on mount and `playClose` on every dismissal path
 *     so the audible modal transition tracks the visual modal-open
 *     animation.
 *   - `playConfirm` fires synchronously inside `handleConfirm`
 *     before the IPC call awaits, matching Req 24.2's "cash or QRIS
 *     payment confirmed" trigger and meeting Req 24.5's 100ms
 *     visual-feedback budget (the button switches to the
 *     "Confirming…" spinner on the same render).
 *   - `playError` fires on the IPC catch branch alongside the
 *     `noteError`/`ipcError` alerts. The `playSuccess` chime is
 *     centralised in the parent `PosPage.handlePaymentSuccess`
 *     handler so cash and QRIS share one source of truth.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';

import { IpcCallError, invokeIpc } from '../../hooks/useIpc';
import { useAppSound, useModalSounds } from '../../hooks/useAppSound';
import type {
  CartSnapshot,
  OrderConfirmation,
} from '@shared';

import {
  QRIS_REFERENCE_NOTE_MAX_LENGTH,
  isQrisImageConfigured,
  validateQrisReferenceNote,
} from './payment.helpers';

/* ------------------------------------------------------------------ */
/* Constants                                                          */
/* ------------------------------------------------------------------ */

/** TanStack Query key for the QRIS-image-path read. */
const QRIS_SETTINGS_QUERY_KEY = ['settings.qrisImagePath'] as const;

/* ------------------------------------------------------------------ */
/* Props                                                              */
/* ------------------------------------------------------------------ */

interface QrisModalProps {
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

export function QrisModal({
  cart,
  finalPriceDisplay,
  onSuccess,
  onCancel,
}: QrisModalProps): JSX.Element {
  const titleId = useId();
  const noteId = useId();
  const noteErrorId = `${noteId}-error`;
  const confirmRef = useRef<HTMLButtonElement>(null);

  const [referenceNote, setReferenceNote] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [ipcError, setIpcError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { closeWithSound } = useModalSounds();
  const { playConfirm, playError } = useAppSound();

  // Single helper so Cancel / Esc / backdrop all play the close
  // chime alongside the unmount animation.
  function tryClose(): void {
    if (submitting) return;
    closeWithSound(onCancel);
  }

  // Read the QRIS image path from `app_settings`. The query is in
  // flight while the modal mounts; we render a "loading" panel until
  // it resolves so the cashier never sees a flash of "not configured"
  // before the real value arrives.
  const settingsQuery = useQuery({
    queryKey: QRIS_SETTINGS_QUERY_KEY,
    queryFn: () =>
      invokeIpc(
        'settings.get',
        { keys: ['qrisImagePath'] },
        { swallow: true },
      ),
  });

  const qrisImagePath = settingsQuery.data?.settings.qrisImagePath ?? null;
  const isConfigured = isQrisImageConfigured(qrisImagePath);

  // Move focus to Confirm once the config has loaded and the modal is
  // ready to accept the action — keeps the flow keyboard-friendly.
  useEffect(() => {
    if (isConfigured && !submitting) confirmRef.current?.focus();
  }, [isConfigured, submitting]);

  // Close on Esc unless we're mid-submit.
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

  function onNoteChange(value: string): void {
    setReferenceNote(value);
    if (noteError !== null) setNoteError(null);
    if (ipcError !== null) setIpcError(null);
  }

  async function handleConfirm(): Promise<void> {
    if (submitting) return;

    // Mirror the service-side cap so the cashier sees the error
    // immediately rather than after a roundtrip.
    const noteCheck = validateQrisReferenceNote(referenceNote);
    if (noteCheck !== null) {
      setNoteError(noteCheck);
      // Local validation rejection is a "transaction fails" branch
      // from the cashier's POV (Req 24.2 error event) — pair the
      // inline alert with `playError`.
      playError();
      return;
    }

    setNoteError(null);
    setIpcError(null);
    setSubmitting(true);
    // Fire `playConfirm` synchronously alongside the spinner state
    // change (Req 24.2 "QRIS payment confirmed", Req 24.5 visual
    // feedback within 100ms). Queueing the chime here, before the
    // await, ties the audible cue to the cashier's tap rather than
    // the IPC roundtrip.
    playConfirm();
    try {
      // Empty / whitespace-only notes are treated as "no note" by
      // the handler (Req 11.3), so we simply omit the field rather
      // than send an empty string.
      const trimmed = referenceNote.trim();
      const payload =
        trimmed.length > 0
          ? { cart, qrisReferenceNote: trimmed }
          : { cart };
      const result = await invokeIpc('payment.confirmQris', payload, {
        swallow: true,
      });
      onSuccess(result);
    } catch (err) {
      // The IPC promise rejected — the transaction failed. Pair the
      // visible alert with the error chime (Req 24.2, 24.5).
      playError();
      if (err instanceof IpcCallError) {
        if (err.field === 'qrisReferenceNote') {
          setNoteError(err.message);
        } else {
          setIpcError(err.message);
        }
      } else {
        setIpcError(
          err instanceof Error
            ? err.message
            : 'Failed to confirm QRIS payment',
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  const noteRemaining = QRIS_REFERENCE_NOTE_MAX_LENGTH - referenceNote.length;

  return (
    <dialog className="modal modal-open" aria-labelledby={titleId}>
      <div className="modal-box max-w-md">
        <h2 id={titleId} className="text-lg font-semibold">
          QRIS payment
        </h2>

        <p className="mt-1 text-sm opacity-70">
          Total to charge:{' '}
          <span className="font-semibold text-primary">
            {finalPriceDisplay}
          </span>
        </p>

        {/* QRIS image area --------------------------------------- */}
        <div className="mt-4">
          {settingsQuery.isLoading ? (
            <div
              role="status"
              aria-busy="true"
              className="flex h-48 items-center justify-center rounded-lg border border-dashed border-base-300 bg-base-200 text-sm opacity-70"
            >
              Loading QRIS image…
            </div>
          ) : settingsQuery.isError ? (
            <div role="alert" className="alert alert-error">
              <span>
                {settingsQuery.error instanceof Error
                  ? settingsQuery.error.message
                  : 'Failed to load QRIS settings'}
              </span>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => void settingsQuery.refetch()}
              >
                Retry
              </button>
            </div>
          ) : isConfigured ? (
            <QrisImagePanel imagePath={qrisImagePath as string} />
          ) : (
            <div
              role="status"
              className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-base-300 bg-base-200 px-4 py-8 text-center"
            >
              <p className="text-base font-medium">
                QRIS image not configured
              </p>
              <p className="text-sm opacity-70">
                Ask the owner to upload a QRIS image in App Settings
                before accepting QRIS payments.
              </p>
            </div>
          )}
        </div>

        {/* Reference note --------------------------------------- */}
        {isConfigured && (
          <div className="form-control mt-3">
            <label className="label py-1" htmlFor={noteId}>
              <span className="label-text text-sm">
                Reference note{' '}
                <span className="opacity-60">
                  (optional, up to {QRIS_REFERENCE_NOTE_MAX_LENGTH}{' '}
                  characters)
                </span>
              </span>
            </label>
            <input
              id={noteId}
              type="text"
              className={
                noteError !== null
                  ? 'input input-bordered input-error'
                  : 'input input-bordered'
              }
              value={referenceNote}
              maxLength={QRIS_REFERENCE_NOTE_MAX_LENGTH}
              onChange={(e) => onNoteChange(e.target.value)}
              aria-invalid={noteError !== null}
              aria-describedby={noteError !== null ? noteErrorId : undefined}
              disabled={submitting}
              placeholder="e.g. last 4 digits of transfer ref"
            />
            {noteError !== null ? (
              <span
                id={noteErrorId}
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                {noteError}
              </span>
            ) : (
              <span className="label-text-alt mt-1 opacity-60">
                {noteRemaining} characters remaining
              </span>
            )}
          </div>
        )}

        {ipcError !== null && (
          <div role="alert" className="alert alert-error mt-3">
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
          {/* Req 11.2: when the QRIS image is missing or unreadable
              we don't even render the confirm control, so the
              cashier physically cannot record a QRIS payment until
              the image is configured. */}
          {isConfigured && (
            <button
              ref={confirmRef}
              type="button"
              className="btn btn-primary"
              onClick={() => {
                void handleConfirm();
              }}
              disabled={submitting}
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
                'Confirm QRIS paid'
              )}
            </button>
          )}
        </div>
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

/* ------------------------------------------------------------------ */
/* Image panel                                                        */
/* ------------------------------------------------------------------ */

interface QrisImagePanelProps {
  imagePath: string;
}

/**
 * Render the configured QRIS image. In v1 the renderer cannot turn a
 * `userData`-relative path into a `<img src=...>` URL on its own — the
 * Settings_Service helper that exposes a `qris://` protocol handler or
 * a base64 data URL lands with the rest of Settings_Service in task
 * 9.1. Until then, we render a "configured" placeholder card so the
 * cashier knows the image is on file and the rest of the flow
 * (Req 11.3, 11.7) works end-to-end.
 *
 * When task 9.1 lands and exposes a way to read the bytes (e.g.
 * `settings.get` returning `qrisImageDataUrl` or a custom protocol),
 * swap the placeholder for an actual `<img>` tag here without
 * touching the surrounding flow.
 */
function QrisImagePanel({ imagePath }: QrisImagePanelProps): JSX.Element {
  return (
    <div
      className="flex flex-col items-center gap-2 rounded-lg border border-base-300 bg-base-100 p-4 text-center"
      role="img"
      aria-label={`QRIS image at ${imagePath}`}
    >
      <div
        aria-hidden="true"
        className="grid h-40 w-40 place-items-center rounded-md bg-base-200 text-4xl"
      >
        🔳
      </div>
      <p className="text-xs opacity-60">QRIS image: {imagePath}</p>
      <p className="text-xs opacity-60">
        Show this to the customer and tap “Confirm QRIS paid” after the
        transfer is received.
      </p>
    </div>
  );
}
