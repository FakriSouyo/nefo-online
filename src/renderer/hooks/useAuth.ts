/**
 * `useAuth` — renderer-side facade for authentication state and flows.
 *
 * Exposes the session-shaped surface called out in design §Hooks:
 *
 *   - `session`  — the active `SessionInfo` (or `null` when logged out).
 *   - `login`    — wraps `auth.login`, persists the returned session.
 *   - `logout`   — wraps `auth.logout`, clears the cart and navigates to
 *                  `/login` (Req 3.8).
 *   - `isOwner`  — `session?.role === OWNER`.
 *   - `isStaff`  — `session?.role === STAFF`.
 *
 * Why a single hook instead of separate selectors:
 *   The Login form, Initial Setup form, the topbar logout action, and the
 *   Sidebar role filter (task 2.7) all need the same combination of
 *   "current session + login/logout commands". Keeping them in one hook
 *   means each call site looks identical and the wiring rules — clear the
 *   cart on logout (Req 3.8), call `swallow: true` so the form can render
 *   the error inline — live in exactly one place.
 *
 * `login` and `logout` propagate errors as `IpcCallError` from `useIpc`
 * (`{ swallow: true }` is set so the toast host stays quiet — the auth
 * pages render the error inline next to the form). Logout always
 * clears local state even when the IPC call fails: a stale local
 * session pointing at a logged-out user would be more harmful than
 * dropping a confirmation toast.
 *
 * @see design.md §Hooks
 * @see Requirements 3.1, 3.6, 3.8, 4.1, 4.2
 */
import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

import { Role, type SessionInfo } from '@shared';

import { invokeIpc } from './useIpc';
import { useCartStore } from '../store/cart.store';
import { useSessionStore } from '../store/session.store';

export interface UseAuthValue {
  /** Active session, or `null` when logged out. */
  session: SessionInfo | null;
  /** `true` when the active session has role `OWNER`. */
  isOwner: boolean;
  /** `true` when the active session has role `STAFF`. */
  isStaff: boolean;
  /**
   * Log in with the given credentials.
   *
   * Throws `IpcCallError` on a non-OK envelope so the calling form can
   * render the error inline (Req 27.6, 27.7). On success the returned
   * session is stored in `useSessionStore` and also returned for callers
   * that want to react synchronously.
   */
  login: (username: string, password: string) => Promise<SessionInfo>;
  /**
   * Log out the active session.
   *
   * Calls `auth.logout`, clears the cart store (Req 3.8), drops the
   * local session, and navigates to `/login`. Local cleanup runs even
   * when the IPC call rejects so the renderer never holds a stale
   * session.
   */
  logout: () => Promise<void>;
}

export function useAuth(): UseAuthValue {
  const session = useSessionStore((s) => s.session);
  const setSession = useSessionStore((s) => s.setSession);
  const clearSession = useSessionStore((s) => s.clearSession);
  const clearCart = useCartStore((s) => s.clear);
  const navigate = useNavigate();

  const login = useCallback(
    async (username: string, password: string): Promise<SessionInfo> => {
      const { session: newSession } = await invokeIpc(
        'auth.login',
        { username, password },
        { swallow: true },
      );
      setSession(newSession);
      return newSession;
    },
    [setSession],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await invokeIpc('auth.logout', {}, { swallow: true });
    } finally {
      // Local cleanup runs unconditionally so the renderer can never end
      // up with a session pointing at a logged-out user (Req 3.8).
      clearSession();
      clearCart();
      navigate('/login', { replace: true });
    }
  }, [clearSession, clearCart, navigate]);

  return {
    session,
    isOwner: session?.role === Role.OWNER,
    isStaff: session?.role === Role.STAFF,
    login,
    logout,
  };
}
