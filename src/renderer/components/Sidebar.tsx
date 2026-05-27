/**
 * Sidebar — role-aware primary navigation.
 *
 * Reads from the single `NAV_ITEMS` table (design §Layout Shell) so the
 * visible links and the route-loader role checks are guaranteed to stay
 * in sync. The render flow is:
 *
 *   1. Read the active session from the Zustand `session.store`.
 *   2. If there is no session, render nothing (the unauthenticated
 *      layouts do not include the sidebar; this branch is purely
 *      defensive in case the layout is reused later).
 *   3. Filter `NAV_ITEMS` to entries whose `roles` include the active
 *      session's role and emit one `<NavLink>` per surviving entry.
 *
 * Using `<NavLink>` from react-router-dom gives us the `isActive` flag
 * for free, so the active route is highlighted with daisyUI's `active`
 * class on the `<li>` (the recommended pattern for the `menu`
 * component).
 *
 * @see design.md §Layout Shell
 * @see Requirements 4.1, 4.2
 */
import { NavLink } from 'react-router-dom';

import { useSessionStore } from '../store/session.store';
import { visibleNavItems } from '../nav';

export function Sidebar(): JSX.Element | null {
  // Subscribe to the session store so the sidebar re-renders when the
  // user logs in or out (Req 3.1, 3.8).
  const session = useSessionStore((s) => s.session);

  // Defensive: with the current routing config the sidebar is only
  // ever mounted under `AppLayout`, which is gated by `requireSession`.
  // Returning null keeps the layout safe if it gets reused elsewhere.
  if (session === null) return null;

  const items = visibleNavItems(session.role);

  return (
    <nav
      className="flex-1 overflow-y-auto px-2 pb-4"
      aria-label="Primary navigation"
    >
      <ul className="menu menu-md w-full">
        {items.map((item) => (
          <li key={item.path}>
            <NavLink
              to={item.path}
              // daisyUI's `menu` highlights the active row when the
              // anchor itself has the `active` class (it ships an
              // `aria-current`-aware selector but the explicit class is
              // the canonical pattern).
              className={({ isActive }) => (isActive ? 'active' : '')}
            >
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
