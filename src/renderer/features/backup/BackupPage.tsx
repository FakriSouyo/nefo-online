/**
 * BackupPage — Owner-only Backup / Restore surface (Req 30.1-30.6).
 *
 * Mounted at `/backup` by `nav.tsx`. Owner-only on every layer:
 *
 *   - `nav.tsx` lists the path in `OWNER_ONLY` so Staff cannot see the
 *     entry; the route loader attaches `requireOwner`.
 *   - `ROLE_MATRIX` in `src/main/ipc/guard.ts` rejects the IPC channels
 *     for any non-Owner session (Req 30.6) — the renderer never has to
 *     repeat the role check.
 *
 * Surface (Req 30.1, 30.3):
 *
 *   - **Backup card** with a typed `targetDir` input ("Backup target
 *     folder") and a "Back up now" button. On success the resulting
 *     file path comes back from `Database_Service.backup` and is
 *     surfaced inline so the Owner can confirm where the snapshot
 *     landed. The file name follows the canonical
 *     `nefo-YYYYMMDD-HHMMSS.db` shape (Property 32).
 *
 *   - **Restore card** with a typed `srcPath` input ("Backup file to
 *     restore") and a "Restore database…" button. Tapping the button
 *     opens a destructive-replace confirmation modal explaining that
 *     the active database will be replaced and a safety copy taken.
 *     Only after the Owner explicitly confirms is `database.restore`
 *     dispatched.
 *
 *   - **Post-restore restart prompt** (Req 30.3): once the IPC call
 *     resolves with `{ requiresRestart: true, safetyCopyPath }`, the
 *     Restore card switches into a steady "restart required" state
 *     that names the safety copy and instructs the Owner to restart
 *     NEFO POS before continuing. The renderer cannot end the Electron
 *     process from here (no `app.quit` channel is exposed) so we leave
 *     the actual restart to the Owner — repeating the restart prompt
 *     until the application is reloaded keeps the page honest.
 *
 * Why typed paths instead of a native dialog:
 *   The preload bridge does not expose `dialog.showOpenDialog` or any
 *   equivalent file picker on `window.nefo` — the IPC allow-list in
 *   `src/shared/ipc/channels.ts` is fixed at 45 channels and adding a
 *   new one is out of scope for task 10.5. The same pattern is used by
 *   `ReportsPage` for its PDF save path: the Owner types an absolute
 *   path, the service revalidates with `fs.statSync` (Req 30.2,
 *   30.5), and authoritative errors come back over the IPC envelope.
 *
 * Sensory UI (Req 24.2, 24.5):
 *   - `playOpen` / `playClose` bookend the destructive-replace modal
 *     to match the daisyUI `modal-open` animation.
 *   - `playSuccess` fires on a successful backup so the Owner gets the
 *     same audible "this finished" cue as a checkout.
 *   - `playError` fires when either IPC call comes back non-OK.
 *
 * @see design.md §Service Catalogue (Database_Service), §Routing
 * @see Requirements 30.1, 30.2, 30.3, 30.4, 30.5, 30.6
 */
import { useEffect, useId, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';

import { IpcCallError, invokeIpc } from '../../hooks/useIpc';
import { useAppSound, useModalSounds } from '../../hooks/useAppSound';
import {
  validateSrcPath,
  validateTargetDir,
} from './backup.validation';

/* ------------------------------------------------------------------ */
/* Backup card                                                         */
/* ------------------------------------------------------------------ */

function BackupCard(): JSX.Element {
  const targetDirId = useId();
  const targetDirErrorId = `${targetDirId}-error`;

  const [targetDir, setTargetDir] = useState('');
  const [showTargetDirError, setShowTargetDirError] = useState(false);
  const [resultPath, setResultPath] = useState<string | null>(null);
  const targetDirRef = useRef<HTMLInputElement>(null);
  const { playSuccess, playError } = useAppSound();

  const targetDirError = validateTargetDir(targetDir);

  const backupMutation = useMutation({
    mutationFn: (dir: string) =>
      invokeIpc('database.backup', { targetDir: dir }, { swallow: true }),
    onSuccess: (data) => {
      setResultPath(data.filePath);
      playSuccess();
    },
    onError: () => {
      playError();
    },
  });

  function handleBackup(): void {
    if (backupMutation.isPending) return;
    if (targetDirError !== undefined) {
      setShowTargetDirError(true);
      targetDirRef.current?.focus();
      return;
    }
    setResultPath(null);
    backupMutation.reset();
    backupMutation.mutate(targetDir.trim());
  }

  const submitError =
    backupMutation.error instanceof IpcCallError
      ? backupMutation.error.message
      : backupMutation.error instanceof Error
        ? backupMutation.error.message
        : null;

  return (
    <section className="space-y-4 rounded-lg border border-base-300 bg-base-100 p-5 shadow-sm">
      <header>
        <h2 className="text-xl font-semibold text-base-content">
          Back up database
        </h2>
        <p className="text-sm opacity-70">
          Copies the active SQLite database to the chosen folder. The new
          file is named <code>nefo-YYYYMMDD-HHMMSS.db</code> using the local
          time at the moment of the backup.
        </p>
      </header>

      <label className="form-control max-w-2xl">
        <div className="label">
          <span className="label-text font-medium">Backup target folder</span>
          <span className="label-text-alt opacity-60">
            Absolute path to an existing, writable directory
          </span>
        </div>
        <input
          ref={targetDirRef}
          id={targetDirId}
          className={
            showTargetDirError && targetDirError !== undefined
              ? 'input input-bordered input-error'
              : 'input input-bordered'
          }
          type="text"
          placeholder="/Users/owner/NEFO-Backups"
          value={targetDir}
          aria-invalid={showTargetDirError && targetDirError !== undefined}
          aria-describedby={
            showTargetDirError && targetDirError !== undefined
              ? targetDirErrorId
              : undefined
          }
          onChange={(event) => {
            setTargetDir(event.target.value);
            if (showTargetDirError) setShowTargetDirError(false);
            if (resultPath !== null) setResultPath(null);
            if (backupMutation.error) backupMutation.reset();
          }}
          disabled={backupMutation.isPending}
        />
        {showTargetDirError && targetDirError !== undefined ? (
          <div className="label" role="alert" aria-live="polite">
            <span
              id={targetDirErrorId}
              className="label-text-alt text-error"
            >
              {targetDirError}
            </span>
          </div>
        ) : null}
      </label>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          className="btn btn-primary"
          type="button"
          onClick={handleBackup}
          disabled={backupMutation.isPending}
        >
          {backupMutation.isPending ? (
            <>
              <span
                className="loading loading-spinner loading-xs"
                aria-hidden="true"
              />
              Backing up…
            </>
          ) : (
            'Back up now'
          )}
        </button>
        {backupMutation.isSuccess && resultPath !== null ? (
          <div role="status" className="alert alert-success text-sm">
            <span>
              Backup written to <code>{resultPath}</code>.
            </span>
          </div>
        ) : null}
        {submitError !== null ? (
          <div role="alert" className="alert alert-error text-sm">
            <span>{submitError}</span>
          </div>
        ) : null}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Restore confirmation modal                                          */
/* ------------------------------------------------------------------ */

interface RestoreConfirmModalProps {
  srcPath: string;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

function RestoreConfirmModal({
  srcPath,
  pending,
  onConfirm,
  onCancel,
}: RestoreConfirmModalProps): JSX.Element {
  const titleId = useId();
  const descriptionId = useId();
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const { closeWithSound } = useModalSounds();

  // Default focus to Cancel so the destructive action is never the
  // implicit Enter target — matches the destructive-confirmation
  // pattern in `SalesHistoryPage` and is friendlier to keyboard users.
  useEffect(() => {
    cancelButtonRef.current?.focus();
  }, []);

  // Close on Esc; identical to the `PaymentMethodModal` binding.
  useEffect(() => {
    function handleKey(event: KeyboardEvent): void {
      if (event.key === 'Escape' && !pending) {
        closeWithSound(onCancel);
      }
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [closeWithSound, onCancel, pending]);

  return (
    <dialog
      className="modal modal-open"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
    >
      <div className="modal-box max-w-lg">
        <h2 id={titleId} className="text-lg font-semibold">
          Replace active database?
        </h2>
        <div id={descriptionId} className="mt-2 space-y-2 text-sm">
          <p>
            Restoring will replace the active database with the contents of
            this file:
          </p>
          <p className="break-all rounded-md bg-base-200 p-2 font-mono text-xs">
            {srcPath}
          </p>
          <p>
            Before the swap, NEFO POS takes a safety copy of the current
            database next to it (named{' '}
            <code>nefo-pre-restore-YYYYMMDD-HHMMSS.db</code>). If migrations
            fail after the restore, the safety copy is rolled back
            automatically. This action cannot be undone from inside the
            app.
          </p>
        </div>

        <div className="modal-action">
          <button
            ref={cancelButtonRef}
            type="button"
            className="btn btn-ghost"
            onClick={() => closeWithSound(onCancel)}
            disabled={pending}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-error"
            onClick={onConfirm}
            disabled={pending}
          >
            {pending ? (
              <>
                <span
                  className="loading loading-spinner loading-xs"
                  aria-hidden="true"
                />
                Restoring…
              </>
            ) : (
              'Replace database'
            )}
          </button>
        </div>
      </div>

      <button
        type="button"
        aria-label="Cancel"
        className="modal-backdrop"
        onClick={() => {
          if (!pending) closeWithSound(onCancel);
        }}
      >
        close
      </button>
    </dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Restore card                                                        */
/* ------------------------------------------------------------------ */

interface RestoreSuccessState {
  safetyCopyPath: string;
}

function RestoreCard(): JSX.Element {
  const srcPathId = useId();
  const srcPathErrorId = `${srcPathId}-error`;

  const [srcPath, setSrcPath] = useState('');
  const [showSrcPathError, setShowSrcPathError] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [success, setSuccess] = useState<RestoreSuccessState | null>(null);
  const srcPathRef = useRef<HTMLInputElement>(null);
  const { playError } = useAppSound();

  const srcPathError = validateSrcPath(srcPath);

  const restoreMutation = useMutation({
    mutationFn: (path: string) =>
      invokeIpc('database.restore', { srcPath: path }, { swallow: true }),
    onSuccess: (data) => {
      setSuccess({ safetyCopyPath: data.safetyCopyPath });
      setConfirmOpen(false);
    },
    onError: () => {
      // Keep the confirmation modal closed so the inline error is the
      // only thing the user sees — they can re-enter the flow when
      // ready by tapping the button again.
      setConfirmOpen(false);
      playError();
    },
  });

  function handleOpenConfirm(): void {
    if (success !== null || restoreMutation.isPending) return;
    if (srcPathError !== undefined) {
      setShowSrcPathError(true);
      srcPathRef.current?.focus();
      return;
    }
    restoreMutation.reset();
    setConfirmOpen(true);
  }

  function handleConfirmRestore(): void {
    if (restoreMutation.isPending) return;
    restoreMutation.mutate(srcPath.trim());
  }

  function handleCancelConfirm(): void {
    if (restoreMutation.isPending) return;
    setConfirmOpen(false);
  }

  const submitError =
    restoreMutation.error instanceof IpcCallError
      ? restoreMutation.error.message
      : restoreMutation.error instanceof Error
        ? restoreMutation.error.message
        : null;

  // Once a restore succeeds we lock the form into a steady "restart
  // required" state. The Owner has to restart NEFO POS before any
  // service is exercised against the new bytes (Req 30.3); rendering
  // the prompt in-place keeps the message visible until they do.
  if (success !== null) {
    return (
      <section className="space-y-4 rounded-lg border border-success/40 bg-base-100 p-5 shadow-sm">
        <header>
          <h2 className="text-xl font-semibold text-success">
            Restore complete — please restart NEFO POS
          </h2>
        </header>
        <div role="status" className="space-y-2 text-sm">
          <p>
            The active database has been replaced. NEFO POS must be
            restarted before continuing — service calls will fail until
            the application is reloaded.
          </p>
          <p>
            A safety copy of the previous database was preserved at:
          </p>
          <p className="break-all rounded-md bg-base-200 p-2 font-mono text-xs">
            {success.safetyCopyPath}
          </p>
          <p>
            If anything looks wrong after the restart, copy that file
            back over the active database to undo the restore.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4 rounded-lg border border-base-300 bg-base-100 p-5 shadow-sm">
      <header>
        <h2 className="text-xl font-semibold text-base-content">
          Restore database
        </h2>
        <p className="text-sm opacity-70">
          Replace the active database with a previous backup file.
          Restoring takes a safety copy first; if migrations fail
          afterwards, the safety copy is rolled back automatically.
        </p>
      </header>

      <label className="form-control max-w-2xl">
        <div className="label">
          <span className="label-text font-medium">Backup file to restore</span>
          <span className="label-text-alt opacity-60">
            Absolute path to a <code>.db</code> backup file
          </span>
        </div>
        <input
          ref={srcPathRef}
          id={srcPathId}
          className={
            showSrcPathError && srcPathError !== undefined
              ? 'input input-bordered input-error'
              : 'input input-bordered'
          }
          type="text"
          placeholder="/Users/owner/NEFO-Backups/nefo-20240615-143045.db"
          value={srcPath}
          aria-invalid={showSrcPathError && srcPathError !== undefined}
          aria-describedby={
            showSrcPathError && srcPathError !== undefined
              ? srcPathErrorId
              : undefined
          }
          onChange={(event) => {
            setSrcPath(event.target.value);
            if (showSrcPathError) setShowSrcPathError(false);
            if (restoreMutation.error) restoreMutation.reset();
          }}
          disabled={restoreMutation.isPending}
        />
        {showSrcPathError && srcPathError !== undefined ? (
          <div className="label" role="alert" aria-live="polite">
            <span id={srcPathErrorId} className="label-text-alt text-error">
              {srcPathError}
            </span>
          </div>
        ) : null}
      </label>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          className="btn btn-error"
          type="button"
          onClick={handleOpenConfirm}
          disabled={restoreMutation.isPending}
        >
          {restoreMutation.isPending ? (
            <>
              <span
                className="loading loading-spinner loading-xs"
                aria-hidden="true"
              />
              Restoring…
            </>
          ) : (
            'Restore database…'
          )}
        </button>
        {submitError !== null ? (
          <div role="alert" className="alert alert-error text-sm">
            <span>{submitError}</span>
          </div>
        ) : null}
      </div>

      {confirmOpen ? (
        <RestoreConfirmModal
          srcPath={srcPath.trim()}
          pending={restoreMutation.isPending}
          onConfirm={handleConfirmRestore}
          onCancel={handleCancelConfirm}
        />
      ) : null}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function BackupPage(): JSX.Element {
  return (
    <section className="space-y-5">
      <header>
        <h1 className="text-2xl font-semibold text-base-content">
          Backup &amp; Restore
        </h1>
        <p className="text-sm opacity-70">
          Owner-only. Snapshot the active database to a folder of your
          choice, or restore a previous snapshot. Restore is destructive
          — a safety copy is taken before the swap.
        </p>
      </header>

      <BackupCard />
      <RestoreCard />
    </section>
  );
}
