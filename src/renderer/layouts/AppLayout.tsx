/**
 * AppLayout — sidebar + topbar shell for authenticated routes.
 *
 * Hosts the role-aware `Sidebar` (Req 4.1, 4.2) and the routed `Outlet`.
 * The sidebar reads from the same `NAV_ITEMS` table consulted by the
 * route loaders, so navigation visibility and access control share a
 * single source of truth (design §Layout Shell).
 *
 * The topbar is currently a thin frame — it gains the user menu, sound
 * toggle, and logout in later phases (the sound toggle in task 9.4 and
 * logout wiring in task 2.6's `useAuth`).
 *
 * @see design.md §Layout Shell
 * @see Requirements 4.1, 4.2
 */
import { Outlet } from 'react-router-dom';

import { Sidebar } from '../components/Sidebar';

export function AppLayout(): JSX.Element {
  return (
    <div className="flex h-screen w-screen bg-base-200 text-base-content">
      <aside
        className="flex w-56 shrink-0 flex-col border-r border-base-300 bg-base-100"
        aria-label="Primary navigation"
      >
        <div className="px-4 py-5 text-lg font-semibold text-primary">
          NEFO POS
        </div>
        <Sidebar />
      </aside>
      <div className="flex flex-1 flex-col">
        <header
          className="flex h-14 shrink-0 items-center justify-between border-b border-base-300 bg-base-100 px-6"
          aria-label="Application header"
        >
          <div className="text-sm font-medium opacity-70">NEFO Cafe</div>
          {/* Sound toggle, user menu, and logout arrive in later phases. */}
        </header>
        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
