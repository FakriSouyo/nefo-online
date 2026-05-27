/**
 * DbErrorScreen — database initialization failure surface.
 *
 * Per Req 1.6 / 1.7, when the Database_Service fails to open, create, or
 * migrate the SQLite database, the app MUST show an error screen with a
 * reason and Retry / Quit controls, and MUST block access to all other
 * pages until one of those controls is invoked.
 *
 * Main process routing (task 1.8) sends the renderer to `/db-error?reason=...`
 * and exposes the bootstrap-only handshake on `window.nefo.app.dbError.*`
 * (channels declared in `BOOTSTRAP_CHANNELS` and exposed by the preload
 * outside the regular allow-list, since they must work even when the
 * database is unavailable).
 *
 * @see design.md §Startup Sequence, §Renderer-side IPC consumption
 * @see Requirements 1.6, 1.7
 */
import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

export function DbErrorScreen(): JSX.Element {
  const [params] = useSearchParams();
  const [busy, setBusy] = useState(false);
  const reason =
    params.get('reason') ?? 'The local database could not be initialized.';

  const onRetry = useCallback(async () => {
    setBusy(true);
    try {
      await window.nefo.app.dbError.retry();
    } finally {
      // Main process re-routes the renderer on success; on failure we stay
      // on this screen with the busy state cleared so the user can try
      // again or quit.
      setBusy(false);
    }
  }, []);

  const onQuit = useCallback(async () => {
    setBusy(true);
    try {
      await window.nefo.app.dbError.quit();
    } finally {
      setBusy(false);
    }
  }, []);

  return (
    <div role="alert" aria-live="assertive">
      <div className="mb-2 text-3xl" aria-hidden="true">
        ⚠️
      </div>
      <h1 className="text-lg font-semibold text-error">
        Database error
      </h1>
      <p className="mt-2 whitespace-pre-line text-sm opacity-80">{reason}</p>
      <div className="mt-6 flex justify-center gap-3">
        <button
          type="button"
          className="btn btn-primary"
          onClick={onRetry}
          disabled={busy}
        >
          {busy ? 'Working…' : 'Retry'}
        </button>
        <button
          type="button"
          className="btn btn-outline"
          onClick={onQuit}
          disabled={busy}
        >
          Quit
        </button>
      </div>
    </div>
  );
}
