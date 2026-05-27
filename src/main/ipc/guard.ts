/**
 * Role guard and the static role matrix.
 *
 * `ROLE_MATRIX` assigns one of the four role tags to every channel in
 * `ALLOWED_CHANNELS`. The values are taken from the table in design
 * §IPC Channel Contracts:
 *   - `OWNER`           — Owner sessions only (Req 4.3, 4.5, 4.6, 4.7,
 *                         5.x, 14.8, 17.6, 19.6, 20.6, 30.6).
 *   - `STAFF`           — Staff sessions only. v1 has no purely-Staff
 *                         channels; reserved for future use.
 *   - `ANY`             — Any authenticated session, Owner or Staff
 *                         (POS, sales list/detail, settings.get, etc.).
 *                         The service is responsible for any further
 *                         scoping (Req 4.4, 4.8).
 *   - `OWNER_OR_SETUP`  — Reachable both by an Owner session and by an
 *                         anonymous session during the Initial_Setup_Flow,
 *                         used only for `setup.createOwner` (Req 2.1).
 *                         The service rejects the call once an Owner row
 *                         already exists.
 *
 * `requireRole` reads the active session from a passed-in `SessionInfo`
 * (or `null` for anonymous) and throws `PermissionError` when the
 * session does not satisfy the role tag. Calling code is the IPC router
 * — the matrix lives in this module so test code can import it without
 * pulling in Electron.
 *
 * @see design.md §Security → "Allow-list Enforcement on Main Side"
 */
import { ALLOWED_CHANNELS, type IpcChannel } from '@shared/ipc/channels';
import type { SessionInfo } from '@shared/domain/types';
import { Role } from '@shared/domain/enums';

import { PermissionError } from './errors';

/** Tag union recognised by `requireRole`. */
export type RoleTag = 'OWNER' | 'STAFF' | 'ANY' | 'OWNER_OR_SETUP';

/**
 * Maps every allow-listed channel to the role required to invoke it.
 * Keys MUST match `ALLOWED_CHANNELS` exactly — the compile-time
 * assertion at the bottom of this module catches drift.
 */
export const ROLE_MATRIX: Readonly<Record<IpcChannel, RoleTag>> = {
  // Initial setup --------------------------------------------------------
  // Reachable during setup (no session) and by an Owner; the service
  // additionally rejects when an Owner already exists (Req 2.1, 2.7).
  'setup.createOwner': 'OWNER_OR_SETUP',

  // Authentication and session ------------------------------------------
  // Login/logout/getSession must be reachable from any state (including
  // no active session) so the renderer can boot into /login.
  'auth.login': 'ANY',
  'auth.logout': 'ANY',
  'auth.getSession': 'ANY',

  // Menu items ----------------------------------------------------------
  // CRUD writes are Owner-only (Req 4.6); list is shared because the
  // POS grid needs it for Staff sessions (Req 6.11).
  'menu.create': 'OWNER',
  'menu.update': 'OWNER',
  'menu.delete': 'OWNER',
  'menu.list': 'ANY',

  // Menu categories -----------------------------------------------------
  'category.create': 'OWNER',
  'category.update': 'OWNER',
  'category.delete': 'OWNER',
  'category.list': 'ANY',

  // POS order creation --------------------------------------------------
  // `order.create` is Owner-only in v1 because Cash/QRIS handlers are
  // the only supported persistence paths (design §Order Creation and
  // Payment Flow). Cash + QRIS confirmations are reachable from any
  // session — the cashier can be Owner or Staff.
  'order.create': 'OWNER',
  'payment.confirmCash': 'ANY',
  'payment.confirmQris': 'ANY',

  // PDF reports — Owner-only (Req 17.6).
  'report.generatePdf': 'OWNER',

  // Printers -------------------------------------------------------------
  // Listing/test are Owner-only (Printer Settings page); reprint and
  // auto-print fire from any cashier session (Req 21.1, 22.1).
  'printer.list': 'OWNER',
  'printer.test': 'OWNER',
  'printer.printReceipt': 'ANY',

  // Expenses — Owner-only (Req 14.8).
  'expense.create': 'OWNER',
  'expense.update': 'OWNER',
  'expense.delete': 'OWNER',
  'expense.list': 'OWNER',

  // Shifts ---------------------------------------------------------------
  // Owner manages shifts; Staff calls `shift.list` with `scope: 'mine'`
  // (Req 18.7, 18.8). The service enforces scope.
  'shift.create': 'OWNER',
  'shift.update': 'OWNER',
  'shift.delete': 'OWNER',
  'shift.list': 'ANY',

  // Cafe events ---------------------------------------------------------
  // Writes Owner-only; list is read by every authenticated session
  // (Req 19.5, 19.6).
  'event.create': 'OWNER',
  'event.update': 'OWNER',
  'event.delete': 'OWNER',
  'event.list': 'ANY',

  // Staff management — Owner-only (Req 5).
  'staff.create': 'OWNER',
  'staff.update': 'OWNER',
  'staff.resetPassword': 'OWNER',
  'staff.deactivate': 'OWNER',
  'staff.delete': 'OWNER',
  'staff.list': 'OWNER',

  // App settings --------------------------------------------------------
  // `settings.get` is `ANY` so Audio_Service can read
  // `enable_interaction_sounds` for Staff sessions (Req 4.8). The
  // service filters returned keys based on role.
  'settings.get': 'ANY',
  'settings.update': 'OWNER',

  // Dashboard / bookkeeping — Owner-only (Req 16, 20.6).
  'dashboard.get': 'OWNER',
  'bookkeeping.get': 'OWNER',

  // Sales history -------------------------------------------------------
  // List/detail are reachable from any cashier session and the service
  // applies staff scoping (Req 4.4); cancel/refund are Owner-only
  // (Req 4.5, 12.6, 12.7).
  'sales.list': 'ANY',
  'sales.detail': 'ANY',
  'sales.cancel': 'OWNER',
  'sales.refund': 'OWNER',

  // Backup / restore — Owner-only (Req 30.6).
  'database.backup': 'OWNER',
  'database.restore': 'OWNER',
};

/**
 * Throws `PermissionError` when `session` does not satisfy the role tag
 * required for the channel. Returns `void` on success so callers can use
 * the function as an assertion.
 *
 * Semantics:
 *   - `ANY`             → any value, including `null` (no session), is
 *                         accepted. Service-level RBAC takes over.
 *   - `OWNER`           → session must exist and have role `OWNER`.
 *   - `STAFF`           → session must exist and have role `STAFF`.
 *   - `OWNER_OR_SETUP`  → either no session (Initial_Setup_Flow) or an
 *                         Owner session is accepted. The service then
 *                         rejects calls when an Owner row already exists.
 */
export function requireRole(
  session: SessionInfo | null,
  required: RoleTag,
): void {
  switch (required) {
    case 'ANY':
      return;
    case 'OWNER':
      if (session?.role === Role.OWNER) return;
      break;
    case 'STAFF':
      if (session?.role === Role.STAFF) return;
      break;
    case 'OWNER_OR_SETUP':
      if (session === null) return;
      if (session.role === Role.OWNER) return;
      break;
    default: {
      // Exhaustiveness check — if a new RoleTag value is added without
      // updating this switch, TypeScript will flag the assignment.
      const _exhaustive: never = required;
      throw new PermissionError(
        `Unknown role tag in role matrix: ${String(_exhaustive)}`,
      );
    }
  }
  throw new PermissionError();
}

/**
 * Compile-time guard: every channel in `ALLOWED_CHANNELS` MUST appear
 * as a key in `ROLE_MATRIX`. If a channel is added to `channels.ts` but
 * not here, this assertion fails to compile.
 */
type _AssertMatrixCovers =
  (typeof ALLOWED_CHANNELS)[number] extends keyof typeof ROLE_MATRIX
    ? true
    : never;
export const __ASSERT_ROLE_MATRIX_COMPLETE: _AssertMatrixCovers = true;
