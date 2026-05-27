/**
 * IPC channel allow-list.
 *
 * `ALLOWED_CHANNELS` is the exact, ordered list of channels exposed by the
 * preload bridge to `window.nefo.*` (Req 28.2). Channels not in this tuple
 * are rejected with `UNKNOWN_CHANNEL` at both the preload (Req 28.3) and
 * the main-process router. Property 20 (`IPC channel allow-list`) drives a
 * fast-check test against this list.
 *
 * The list is taken verbatim from requirements.md §Requirement 28.2 and
 * matches the table in design.md §IPC Channel Contracts. Order in this
 * tuple is documentation-only — `IpcChannel` is a string union.
 *
 * `BOOTSTRAP_CHANNELS` covers the database-error handshake (`app.dbError.*`)
 * called out in design §Renderer-side IPC consumption and task 1.8. Those
 * channels exist outside the standard service layer because they must work
 * even when the database failed to initialise; they are exposed under a
 * separate `window.nefo.app.*` namespace and never participate in role
 * checks. They are NOT part of the allow-list verified by Property 20.
 */

export const ALLOWED_CHANNELS = [
  // Initial setup (Req 2)
  'setup.createOwner',

  // Authentication and session (Req 3)
  'auth.login',
  'auth.logout',
  'auth.getSession',

  // Menu items (Req 6)
  'menu.create',
  'menu.update',
  'menu.delete',
  'menu.list',

  // Menu categories (Req 6)
  'category.create',
  'category.update',
  'category.delete',
  'category.list',

  // POS order creation (Req 9). v1 keeps `order.create` reserved for a
  // future payment method that delegates persistence; in v1 it returns a
  // `PERMISSION` error (design §Order Creation and Payment Flow).
  'order.create',

  // Payment confirmation (Req 10, 11)
  'payment.confirmCash',
  'payment.confirmQris',

  // PDF reports (Req 17)
  'report.generatePdf',

  // Printers and receipt printing (Req 21, 22)
  'printer.list',
  'printer.test',
  'printer.printReceipt',

  // Expenses (Req 14)
  'expense.create',
  'expense.update',
  'expense.delete',
  'expense.list',

  // Shifts (Req 18)
  'shift.create',
  'shift.update',
  'shift.delete',
  'shift.list',

  // Cafe events (Req 19)
  'event.create',
  'event.update',
  'event.delete',
  'event.list',

  // Staff management (Req 5). `staff.delete` extends the design's
  // IPC table because Req 5.8 / 5.9 require permanent-deletion
  // semantics that `staff.deactivate` alone cannot express.
  'staff.create',
  'staff.update',
  'staff.resetPassword',
  'staff.deactivate',
  'staff.delete',
  'staff.list',

  // App settings (Req 23). `settings.get` is `ANY` so the renderer can read
  // the sound setting on staff sessions (Req 4.8) — the service filters
  // returned keys based on role.
  'settings.get',
  'settings.update',

  // Dashboard (Req 20) and bookkeeping (Req 16) — both Owner-only.
  'dashboard.get',
  'bookkeeping.get',

  // Sales history (Req 12). `cancel` and `refund` are Owner-only;
  // `list`/`detail` apply staff scoping inside the service (Req 4.4).
  'sales.list',
  'sales.detail',
  'sales.cancel',
  'sales.refund',

  // Backup / restore (Req 30). Both Owner-only.
  'database.backup',
  'database.restore',
] as const;

/** Union of every channel name in the allow-list. */
export type IpcChannel = (typeof ALLOWED_CHANNELS)[number];

/**
 * Set form for O(1) membership checks. Built from `ALLOWED_CHANNELS` so it
 * cannot drift from the tuple. Used by both the preload guard and the main
 * process router.
 */
export const ALLOWED_CHANNELS_SET: ReadonlySet<string> = new Set(
  ALLOWED_CHANNELS,
);

/** Returns true when `name` is one of the allow-listed channels. */
export function isAllowedChannel(name: string): name is IpcChannel {
  return ALLOWED_CHANNELS_SET.has(name);
}

/**
 * Bootstrap-only channels for the database error screen (Req 1.6, 1.7,
 * task 1.8). These are exposed under a different preload surface
 * (`window.nefo.app.dbError.*`) and are NOT covered by Property 20.
 */
export const BOOTSTRAP_CHANNELS = [
  'app.dbError.retry',
  'app.dbError.quit',
] as const;
export type BootstrapChannel = (typeof BOOTSTRAP_CHANNELS)[number];
