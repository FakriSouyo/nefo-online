/**
 * ErrorLayout — minimal centered layout for system error screens.
 *
 * Used by `/booting` (Req 1.5) and `/db-error` (Req 1.6, 1.7). Both screens
 * intentionally avoid any IPC dependency since the database may be
 * unavailable and the session is unestablished.
 *
 * @see design.md §Renderer Architecture
 */
import { Outlet } from 'react-router-dom';

export function ErrorLayout(): JSX.Element {
  return (
    <div className="flex min-h-screen w-screen items-center justify-center bg-base-200 text-base-content">
      <div className="w-full max-w-md p-6 text-center">
        <Outlet />
      </div>
    </div>
  );
}
