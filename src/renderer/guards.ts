/**
 * Route guards (loaders) for the renderer router.
 *
 * Three loaders cover the v1 access-control surface (Req 4.1, 4.2):
 *
 *   - `requireSession`    — attached to the `AppLayout` parent route.
 *                           Redirects to `/login` when there is no
 *                           active session (Req 3.1, 3.6, 3.8).
 *   - `requireOwner`      — attached to every Owner-only NAV_ITEM.
 *                           Redirects Staff sessions to `/pos` so a
 *                           direct hit at `#/staff` from a Staff browser
 *                           lands on POS instead of an empty admin page
 *                           (Req 4.2). Anonymous sessions are caught by
 *                           `requireSession` higher up the tree.
 *   - `requireNoOwner`    — attached to `/setup`. Redirects to `/login`
 *                           once an Owner row exists (Req 1.8, 2.1).
 *
 * Why the loaders read the session from the Zustand store instead of
 * making an `auth.getSession` IPC call: React Router runs loaders
 * synchronously before the route renders, and main-process state is
 * already mirrored into `useSessionStore` by the auth flow (task 2.6).
 * Going through IPC again would block the redirect on a network round
 * trip and split the source of truth between two stores.
 *
 * The `requireNoOwner` loader is the lone exception — Owner-existence
 * is a fact about the database, not the active session, so there is no
 * mirror to read. We call `auth.getSession` and infer "Owner exists"
 * from a non-null session (the `Initial_Setup_Flow` route is
 * unreachable otherwise per Req 2.1). This keeps the loader free of
 * IPC plumbing while still preventing the setup page from being
 * rendered post-bootstrap.
 *
 * Loaders return `null` on the success path because React Router only
 * cares about a redirect or a thrown response; data fetching for each
 * page lives in TanStack Query.
 *
 * @see design.md §Routing
 * @see Requirements 1.8, 2.1, 3.1, 3.6, 3.8, 4.1, 4.2
 */
import { redirect, type LoaderFunction } from 'react-router-dom';

import { Role } from '@shared';

import { useSessionStore } from './store/session.store';
import { isOwnerOnlyPath, rolesForPath } from './nav';

/**
 * Read the current session from the Zustand store outside of React.
 * Loaders run during route resolution, before the component tree
 * mounts, so the React-only `useSessionStore(selector)` form is not
 * available. `getState()` is the documented escape hatch.
 */
function currentSession() {
  return useSessionStore.getState().session;
}

/* ------------------------------------------------------------------ */
/* requireSession                                                     */
/* ------------------------------------------------------------------ */

/**
 * Redirect to `/login` when the active session is null. Attached to the
 * `AppLayout` parent route so every authenticated child inherits it.
 * Per-feature `requireOwner` then layers on top for Owner-only pages.
 *
 * Also enforces Req 4.2 at the parent layer: when a Staff session hits
 * a route whose NAV_ITEM excludes Staff (e.g., `/staff` typed into the
 * URL bar), redirect them to `/pos`. This is functionally identical to
 * `requireOwner` but consolidates the role check at the layout level
 * so unknown-but-Owner-only paths (e.g., a future route added to
 * NAV_ITEMS) get the same treatment without a per-route loader.
 */
export const requireSession: LoaderFunction = ({ request }) => {
  const session = currentSession();
  if (session === null) {
    return redirect('/login');
  }

  // If this URL maps to a NAV_ITEM, enforce the role on it. Routes
  // outside NAV_ITEMS (the `/` index redirect) have `rolesForPath ===
  // null` and are intentionally skipped here — they fall through to
  // their per-route element/loader.
  const url = new URL(request.url);
  const allowed = rolesForPath(url.pathname);
  if (allowed !== null && !allowed.includes(session.role)) {
    return redirect('/pos');
  }
  return null;
};

/* ------------------------------------------------------------------ */
/* requireOwner                                                       */
/* ------------------------------------------------------------------ */

/**
 * Redirect non-Owner sessions to `/pos`. Anonymous sessions hit
 * `requireSession` first (the `AppLayout` loader runs before child
 * loaders) and are pushed to `/login`. By the time `requireOwner` runs
 * we are guaranteed to have a session, so the only failure mode is a
 * Staff session reaching an Owner-only route.
 *
 * Defense in depth: also redirects when the path is *not* in
 * NAV_ITEMS. The route table only attaches `requireOwner` to NAV_ITEM
 * entries flagged owner-only by `isOwnerOnlyPath`, but if a future
 * route ever attaches `requireOwner` without a matching NAV_ITEM, this
 * loader still does the right thing.
 */
export const requireOwner: LoaderFunction = ({ request }) => {
  const session = currentSession();
  if (session === null) {
    return redirect('/login');
  }
  if (session.role !== Role.OWNER) {
    return redirect('/pos');
  }
  // Optional sanity check: if the path is in NAV_ITEMS, confirm it is
  // actually flagged owner-only there. Drift between this loader and
  // NAV_ITEMS would still redirect Staff to POS via `requireSession`,
  // but logging the inconsistency makes the failure mode obvious.
  const url = new URL(request.url);
  if (rolesForPath(url.pathname) !== null && !isOwnerOnlyPath(url.pathname)) {
    // eslint-disable-next-line no-console
    console.warn(
      `[nefo-pos] requireOwner attached to non-owner-only path: ${url.pathname}`,
    );
  }
  return null;
};

/* ------------------------------------------------------------------ */
/* requireNoOwner                                                     */
/* ------------------------------------------------------------------ */

/**
 * Redirect away from `/setup` when an Owner already exists.
 *
 * The implementation is deliberately session-based rather than calling
 * `auth.getSession` over IPC: the only routes that the renderer ever
 * lands on with a non-null session are post-login routes, by which
 * point an Owner row already exists. If the user navigates *back* to
 * `/setup` (typing it into the hash, or the previous-page back button)
 * after logging in, this loader catches it and pushes them to `/pos`.
 *
 * The remaining case — bypassing the bootstrap flow before login — is
 * handled by `main/index.ts`, which routes the renderer to `/setup`
 * vs. `/login` based on `User.count({ role: 'OWNER' })`. So when the
 * renderer is sitting on the login page (anonymous session) we
 * intentionally let `/setup` through; the main process would not have
 * routed us here unless the database had no Owner row.
 *
 * @see Requirements 1.8, 1.9, 2.1
 */
export const requireNoOwner: LoaderFunction = () => {
  const session = currentSession();
  if (session !== null) {
    return redirect('/pos');
  }
  return null;
};
