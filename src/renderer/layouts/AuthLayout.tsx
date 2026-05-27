/**
 * AuthLayout — minimal centered layout for the Login and Initial Setup
 * screens.
 *
 * Used by `/login` (Req 3) and `/setup` (Req 2). The unauthenticated screens
 * deliberately omit the sidebar/topbar shell so users can not navigate to
 * other pages before establishing a session.
 *
 * @see design.md §Renderer Architecture / Routing
 */
import { Outlet } from 'react-router-dom';

export function AuthLayout(): JSX.Element {
  return (
    <div className="flex min-h-screen w-screen items-center justify-center bg-base-200 text-base-content">
      <div className="w-full max-w-sm rounded-lg bg-base-100 p-6 shadow-md">
        <div className="mb-4 text-center text-xl font-semibold text-primary">
          NEFO POS
        </div>
        <Outlet />
      </div>
    </div>
  );
}
