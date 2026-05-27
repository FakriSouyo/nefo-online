/**
 * Session Zustand store.
 *
 * Holds the active local session as projected to the renderer
 * (`SessionInfo` from `@shared`). The session is established by
 * `auth.login` and cleared by `auth.logout` or app exit (Req 3.6, 3.8).
 *
 * Why Zustand: the session is pure client state — there is exactly one
 * active session at a time and no remote source of truth is involved
 * during normal operation. (TanStack Query is reserved for IPC-cached
 * server state per design §State Management.)
 *
 * Usage:
 *   const session = useSessionStore((s) => s.session);
 *   const setSession = useSessionStore((s) => s.setSession);
 *
 * Selectors here are intentionally trivial; richer derivations
 * (`isOwner`, `isStaff`) live in the `useAuth` hook (task 2.6).
 */
import { create } from 'zustand';

import { Role, type SessionInfo } from '@shared';

export interface SessionState {
  /** Active session, or `null` when logged out / before login. */
  session: SessionInfo | null;
  /** Replaces the active session. Pass `null` to clear. */
  setSession: (session: SessionInfo | null) => void;
  /** Convenience clearer used by logout flows. */
  clearSession: () => void;
}

export const useSessionStore = create<SessionState>((set) => ({
  session: null,
  setSession: (session) => set({ session }),
  clearSession: () => set({ session: null }),
}));

/** Selector helpers — kept here so call sites stay terse. */
export const selectSession = (s: SessionState): SessionInfo | null => s.session;
export const selectIsOwner = (s: SessionState): boolean =>
  s.session?.role === Role.OWNER;
export const selectIsStaff = (s: SessionState): boolean =>
  s.session?.role === Role.STAFF;
