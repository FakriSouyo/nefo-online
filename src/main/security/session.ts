/**
 * In-memory session store used by `Auth_Service` and the IPC router
 * (design §Security → "In-memory session", Req 3.6).
 *
 * The store is intentionally a single mutable slot. v1 ships as a
 * single-window desktop app, so there is exactly one active session at
 * any time and persisting it across process restarts is not a
 * requirement (Req 3.6: "the session SHALL remain active until the user
 * logs out or the application process exits").
 *
 * The router wires the `get` accessor through `setSessionProvider` so
 * each request reads the live session at dispatch time without a service
 * having to thread it through manually. `Auth_Service` mutates the slot
 * via `set` (on `login`) and `clear` (on `logout`).
 */
import type { SessionInfo } from '@shared/domain/types';

/**
 * The currently active session, or `null` when no user is logged in.
 * Module-level state is intentional: there is one session per running
 * Electron process.
 */
let current: SessionInfo | null = null;

/**
 * Returns the active session, or `null` when no user is logged in. Used
 * by the IPC router via `setSessionProvider(getSession)` and by tests.
 */
export function getSession(): SessionInfo | null {
  return current;
}

/**
 * Replace the active session. Called from `Auth_Service.login` after
 * password verification succeeds (Req 3.6).
 */
export function setSession(session: SessionInfo): void {
  current = session;
}

/**
 * Clear the active session. Called from `Auth_Service.logout` (Req 3.8).
 * Idempotent — calling `clearSession` when no session exists is a no-op.
 */
export function clearSession(): void {
  current = null;
}
