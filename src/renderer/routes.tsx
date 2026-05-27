/**
 * Renderer route table.
 *
 * Mirrors the route table from design §Renderer Architecture / Routing,
 * with the production-time switch from `createBrowserRouter` to
 * `createHashRouter`: Electron loads the renderer over the `file://`
 * scheme in production builds, and BrowserRouter requires server-side
 * routing support that does not exist there. Using HashRouter keeps the
 * routing model identical (same `<RouterProvider />`, same loaders) while
 * letting `index.html` resolve regardless of the URL path the renderer
 * navigates to.
 *
 * The authenticated child routes are generated from the single
 * `NAV_ITEMS` table (design §Layout Shell) so navigation visibility and
 * route-level access control share one source of truth (Req 4.1, 4.2).
 * Any change to a NAV_ITEM's `roles` field automatically updates both
 * the sidebar and the loader attached to that route.
 *
 * @see design.md §Renderer Architecture / Routing, §Layout Shell
 * @see Requirements 1.5, 1.8, 1.9, 4.1, 4.2
 */
import {
  Navigate,
  createHashRouter,
  type RouteObject,
} from 'react-router-dom';

import { AppLayout } from './layouts/AppLayout';
import { AuthLayout } from './layouts/AuthLayout';
import { ErrorLayout } from './layouts/ErrorLayout';

import { BootingScreen } from './components/BootingScreen';
import { DbErrorScreen } from './components/DbErrorScreen';

import { LoginPage } from './features/auth/LoginPage';
import { InitialSetupPage } from './features/setup/InitialSetupPage';
import { NAV_ITEMS, isOwnerOnlyPath } from './nav';
import { requireNoOwner, requireOwner, requireSession } from './guards';

/* ------------------------------------------------------------------ */
/* NAV_ITEMS → child route generation                                 */
/* ------------------------------------------------------------------ */

/**
 * Project each NAV_ITEM into a child route. Routes whose NAV_ITEM is
 * Owner-only get `requireOwner` attached; everyone else inherits only
 * the parent `requireSession` loader from `AppLayout`. This is the
 * "single source of truth" wiring — adding `STAFF` to a NAV_ITEM's
 * roles automatically drops the per-route Owner check, and removing
 * `STAFF` automatically attaches it.
 */
const navChildRoutes: RouteObject[] = NAV_ITEMS.map((item) => ({
  path: item.path,
  element: item.element,
  ...(isOwnerOnlyPath(item.path) ? { loader: requireOwner } : {}),
}));

/* ------------------------------------------------------------------ */
/* Route table                                                        */
/* ------------------------------------------------------------------ */

const routes: RouteObject[] = [
  // System screens (no session, no DB dependency).
  {
    element: <ErrorLayout />,
    children: [
      { path: '/booting', element: <BootingScreen /> },
      { path: '/db-error', element: <DbErrorScreen /> },
    ],
  },

  // Unauthenticated screens (Req 2, Req 3).
  {
    element: <AuthLayout />,
    children: [
      { path: '/setup', element: <InitialSetupPage />, loader: requireNoOwner },
      { path: '/login', element: <LoginPage /> },
    ],
  },

  // Authenticated app shell. `requireSession` enforces login on every
  // child route and also enforces Req 4.2 (Staff hitting an Owner-only
  // path is redirected to `/pos`). Per-feature `requireOwner` adds an
  // extra layer of defense for Owner-only NAV_ITEMS.
  {
    element: <AppLayout />,
    loader: requireSession,
    children: [
      { index: true, element: <Navigate to="/pos" replace /> },
      ...navChildRoutes,
    ],
  },

  // Catch-all: any unknown path redirects to /pos (Req 4.2).
  { path: '*', element: <Navigate to="/pos" replace /> },
];

/**
 * Hash-based router instance. HashRouter is required because Electron
 * serves the renderer over `file://` in production, and BrowserRouter
 * cannot recover from a deep-link hit on a static-file server.
 */
export const router = createHashRouter(routes);
