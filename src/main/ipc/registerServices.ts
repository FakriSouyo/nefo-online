/**
 * Service-to-channel binding for the Main process.
 *
 * `registerIpcRouter()` (router.ts) wires `ipcMain.handle` for every
 * allow-listed channel; `registerServices()` here is the second half:
 * it constructs each service against the live PrismaClient and binds
 * the service's methods to the channels they own (design §Service
 * Catalogue, §IPC Channel Contracts).
 *
 * Bindings land here, rather than in `main/index.ts`, so the wiring
 * is testable in isolation and so adding a service in a future phase
 * does not edit the bootstrap file. Each phase appends its bindings
 * to this file.
 *
 * Phase coverage (incremental):
 *   - Phase 2 — `setup.createOwner`, `auth.login`, `auth.logout`,
 *               `auth.getSession`, `staff.*`
 *   - Phase 3 — `category.*`, `menu.*`
 *   - Phase 6 — `expense.*`, `sales.*`
 *   - Phase 8 — `shift.*`, `event.*`, `dashboard.get`
 *
 * The order in which `bindHandler` is called does not matter for
 * correctness: `bindHandler` is idempotent, and the router resolves
 * bindings at request time (see `dispatch` in `router.ts`).
 *
 * Side effect: `registerServices` also installs the session provider on
 * the router so each `dispatch` call reads the live in-memory session
 * (Req 3.6). Without this wire-up the router defaults to "no session"
 * and every Owner-only channel returns `PERMISSION` even after a
 * successful login.
 */
import type { PrismaClient } from '@prisma/client';

import { AuthService } from '../services/auth.service';
import { BookkeepingService } from '../services/bookkeeping.service';
import { CategoryService } from '../services/category.service';
import { DashboardService } from '../services/dashboard.service';
import type { DatabaseService } from '../services/database.service';
import { EventService } from '../services/event.service';
import { ExpenseService } from '../services/expense.service';
import { MenuService } from '../services/menu.service';
import { CashPaymentHandler } from '../services/payment/cash.handler';
import { QrisPaymentHandler } from '../services/payment/qris.handler';
import {
  paymentMethodRegistry,
  registerBuiltInHandlers,
} from '../services/payment/registry';
import { PosServiceImpl } from '../services/pos.service';
import { PrinterServiceImpl } from '../services/printer/printer.service';
import {
  printerBackendRegistry,
  registerBuiltInBackends,
} from '../services/printer/registry';
import { ReportService } from '../services/report.service';
import { SalesHistoryService } from '../services/sales.service';
import { SettingsService } from '../services/settings.service';
import { ShiftService } from '../services/shift.service';
import { StaffService } from '../services/staff.service';
import { getSession } from '../security/session';

import { bindHandler, setSessionProvider } from './router';
import { PermissionError } from './errors';

/**
 * Wire every implemented service to its IPC channels. Safe to call
 * multiple times — `bindHandler` replaces existing bindings, so a
 * test can swap the live client for a fixture client by calling
 * `registerServices(testClient)` after the standard wiring.
 *
 * The optional `databaseService` argument enables backup / restore
 * (Req 30) channels. When omitted (e.g. unit tests that only need the
 * other service surfaces) those channels remain bound to a
 * `PermissionError`-throwing stub so a misconfigured environment
 * fails closed instead of leaking access.
 */
export function registerServices(
  db: PrismaClient,
  databaseService?: DatabaseService,
): void {
  // Wire the live in-memory session into the router. Doing this here
  // (rather than in `main/index.ts`) keeps the bootstrap file free of
  // module imports it does not otherwise need, and makes it trivial for
  // tests to install a fixture provider by calling
  // `setSessionProvider(...)` after `registerServices`.
  setSessionProvider(getSession);

  // Register the built-in payment-method strategies (CASH + QRIS) on
  // the process-wide registry (Req 31.1). `POS_Service` (task 4.8)
  // resolves a strategy from this registry inside the order
  // transaction; the v1 handlers (`cash.handler`, `qris.handler`)
  // also register themselves so a future payment gateway can be
  // added without touching `POS_Service`.
  registerBuiltInHandlers(paymentMethodRegistry);

  // Register the built-in printer backends (escpos / electron-pos-
  // printer / webcontents) on the process-wide registry (Req 31.3).
  // `Printer_Service` resolves the active backend by reading
  // `app_settings.printer_backend` and dispatching through the
  // registry — switching backends is a settings change, no service
  // edit (design §PrinterBackend Interface).
  registerBuiltInBackends(printerBackendRegistry);

  const authService = new AuthService(db);
  const bookkeepingService = new BookkeepingService(db);
  const categoryService = new CategoryService(db);
  const dashboardService = new DashboardService(db);
  const eventService = new EventService(db);
  const expenseService = new ExpenseService(db);
  const menuService = new MenuService(db);
  const salesHistoryService = new SalesHistoryService(db);
  const settingsService = new SettingsService(db);
  const shiftService = new ShiftService(db);
  const staffService = new StaffService(db);
  const reportService = new ReportService(
    db,
    bookkeepingService,
    settingsService,
  );

  // POS service is constructed against the live `paymentMethodRegistry`
  // (already populated by `registerBuiltInHandlers` above) so it can
  // resolve a strategy by `paymentMethod` id inside the order
  // transaction. The Cash and QRIS handlers wrap the same POS service
  // — there is exactly one transactional persistence path for orders
  // (design §Order Creation and Payment Flow, Req 9.6, 10.6, 11.5).
  const posService = new PosServiceImpl(db, paymentMethodRegistry);
  const printerService = new PrinterServiceImpl(db, printerBackendRegistry);
  // Auto-print hook (Req 22.1, 22.3): the payment handlers fire
  // `printerService.autoPrintIfEnabled(orderId)` after the order
  // commits. Failures inside the hook never alter the persisted
  // Order or Payment (Req 22.5) — the renderer's Sales History
  // reprint flow remains the explicit recovery path.
  const onPaymentSuccess = (orderId: string): Promise<void> =>
    printerService.autoPrintIfEnabled(orderId);
  const cashHandler = new CashPaymentHandler(posService, onPaymentSuccess);
  const qrisHandler = new QrisPaymentHandler(posService, onPaymentSuccess);

  // setup.createOwner — `OWNER_OR_SETUP` role tag (anonymous + Owner).
  // The service additionally rejects when an Owner already exists
  // (Req 2.1, 2.7).
  bindHandler('setup.createOwner', (payload) =>
    authService.createInitialOwner(payload),
  );

  // auth.* — login/logout/getSession reachable from any state, including
  // anonymous (Req 3.x). The service performs all credential checks.
  bindHandler('auth.login', (payload) => authService.login(payload));
  bindHandler('auth.logout', (payload) => authService.logout(payload));
  bindHandler('auth.getSession', (payload) =>
    authService.getSession(payload),
  );

  // category.* (Owner-only writes; list is ANY — RBAC is enforced
  // by `ROLE_MATRIX` in `guard.ts`, not here).
  bindHandler('category.create', (payload) =>
    categoryService.create(payload),
  );
  bindHandler('category.update', (payload) =>
    categoryService.update(payload),
  );
  bindHandler('category.delete', (payload) =>
    categoryService.delete(payload),
  );
  bindHandler('category.list', () => categoryService.list());

  // menu.* (Owner-only writes; list is ANY because the POS grid needs
  // it for Staff sessions — Req 6.11. RBAC is enforced by `ROLE_MATRIX`
  // in `guard.ts`).
  bindHandler('menu.create', (payload) => menuService.createMenu(payload));
  bindHandler('menu.update', (payload) => menuService.updateMenu(payload));
  bindHandler('menu.delete', (payload) =>
    menuService.deleteOrDeactivate(payload),
  );
  bindHandler('menu.list', (payload) => menuService.listMenus(payload));

  // staff.* — Owner-only Staff CRUD (Req 5). RBAC is enforced by
  // `ROLE_MATRIX` in `guard.ts`.
  bindHandler('staff.create', (payload) => staffService.createStaff(payload));
  bindHandler('staff.update', (payload) => staffService.updateStaff(payload));
  bindHandler('staff.resetPassword', (payload) =>
    staffService.resetPassword(payload),
  );
  bindHandler('staff.deactivate', (payload) =>
    staffService.deactivate(payload),
  );
  bindHandler('staff.delete', (payload) => staffService.delete(payload));
  bindHandler('staff.list', (payload) => staffService.list(payload));

  // event.* — Owner-only writes; list is ANY (Req 19.5, 19.6). RBAC is
  // enforced by `ROLE_MATRIX` in `guard.ts`.
  bindHandler('event.create', (payload) => eventService.create(payload));
  bindHandler('event.update', (payload) => eventService.update(payload));
  bindHandler('event.delete', (payload) => eventService.delete(payload));
  bindHandler('event.list', (payload) => eventService.list(payload));

  // expense.* — Owner-only on every channel (Req 14.8). RBAC is
  // enforced by `ROLE_MATRIX` in `guard.ts`; the service performs no
  // additional role check.
  bindHandler('expense.create', (payload) => expenseService.create(payload));
  bindHandler('expense.update', (payload) => expenseService.update(payload));
  bindHandler('expense.delete', (payload) => expenseService.delete(payload));
  bindHandler('expense.list', (payload) => expenseService.list(payload));

  // shift.* — Owner-only writes; list is ANY with service-level
  // scope enforcement (Req 18.7, 18.8). The list handler reads the
  // active session from the router so it can resolve `scope: 'mine'`
  // to the caller's userId and reject Staff requesting `scope: 'all'`.
  bindHandler('shift.create', (payload) => shiftService.create(payload));
  bindHandler('shift.update', (payload) => shiftService.update(payload));
  bindHandler('shift.delete', (payload) => shiftService.delete(payload));
  bindHandler('shift.list', (payload, session) =>
    shiftService.list(payload, session),
  );

  // settings.* — read is authenticated and role-filtered; update is Owner-only.
  bindHandler('settings.get', (payload, session) =>
    settingsService.get(payload, session),
  );
  bindHandler('settings.update', (payload) =>
    settingsService.update(payload),
  );

  // dashboard.get — Owner-only metrics + chart data (Req 20.1, 20.6).
  // The role guard in `ROLE_MATRIX` rejects Staff sessions before
  // reaching the handler; the service does not re-check the role.
  bindHandler('dashboard.get', (payload) => dashboardService.get(payload));

  // bookkeeping.get — Owner-only period aggregation (Req 15, 16).
  // RBAC is enforced by `ROLE_MATRIX` in `guard.ts`; the service
  // performs no role check. The Zod schema (`bookkeeping.get`) is the
  // authoritative gate for `period.kind` and `from <= to` (Req 16.4).
  bindHandler('bookkeeping.get', (payload) =>
    bookkeepingService.aggregate(payload),
  );

  // report.generatePdf — Owner-only PDF rendering using the
  // canonical bookkeeping totals (Req 17.1, 17.5, 17.6). RBAC is
  // enforced by `ROLE_MATRIX` in `guard.ts`; the service performs
  // no role check. The Zod schema (`report.generatePdf`) is the
  // authoritative gate for `reportType`, `period.kind`,
  // `from <= to`, and the `.pdf` extension (Req 17.3, 17.7).
  bindHandler('report.generatePdf', (payload) =>
    reportService.generatePdf(payload),
  );

  // sales.* — list/detail are reachable from any authenticated
  // session (`ANY`); the service auto-scopes Staff callers to their
  // own `cashier_id` (Req 4.4, Property 19) and surfaces out-of-scope
  // ids as `NOT_FOUND` so the existence of other cashiers' orders is
  // not leaked. cancel/refund are Owner-only at the IPC boundary
  // (`ROLE_MATRIX`); the service additionally requires a non-null
  // session to stamp the `cancelled_by/at` and `refunded_by/at`
  // audit fields (Req 12.6, 12.7).
  bindHandler('sales.list', (payload, session) =>
    salesHistoryService.list(payload, session),
  );
  bindHandler('sales.detail', (payload, session) =>
    salesHistoryService.detail(payload, session),
  );
  bindHandler('sales.cancel', (payload, session) =>
    salesHistoryService.cancel(payload, session),
  );
  bindHandler('sales.refund', (payload, session) =>
    salesHistoryService.refund(payload, session),
  );

  // payment.confirmCash / payment.confirmQris — both reachable from any
  // authenticated session (the cashier may be Owner or Staff). The
  // handler reads the active session from the router so it can stamp
  // `confirmed_by` and `cashier_id` on the persisted Payment / Order
  // (Req 9.1, 10.5, 11.3). Anonymous callers reach this point only if
  // the role guard is bypassed in tests; the handler then throws
  // `PermissionError` because `session` is `null`.
  bindHandler('payment.confirmCash', (payload, session) => {
    if (!session) {
      throw new PermissionError();
    }
    return cashHandler.confirm(payload, session);
  });
  bindHandler('payment.confirmQris', (payload, session) => {
    if (!session) {
      throw new PermissionError();
    }
    return qrisHandler.confirm(payload, session);
  });

  // order.create — reserved for a future payment method that delegates
  // persistence (design §Order Creation and Payment Flow). v1 routes
  // every order confirmation through `payment.confirmCash` /
  // `payment.confirmQris`, so direct calls to this channel are rejected
  // with `PERMISSION` so the renderer can surface a generic "not
  // available" error rather than silently ignoring the request.
  bindHandler('order.create', () => {
    throw new PermissionError(
      'order.create is not available in v1; use payment.confirmCash or payment.confirmQris',
    );
  });

  // printer.* — `printer.list` and `printer.test` are Owner-only at
  // the IPC boundary (`ROLE_MATRIX`); `printer.printReceipt` is
  // reachable from any cashier session because the auto-print hook
  // and Sales History reprint both fire during an active POS or
  // history flow (Req 21.1, 21.8, 22.1, 22.4). Each call resolves
  // settings + backend internally so a Settings change applies on
  // the next request without restart (Req 23.7).
  bindHandler('printer.list', (payload) => printerService.list(payload));
  bindHandler('printer.test', (payload) => printerService.test(payload));
  bindHandler('printer.printReceipt', (payload) =>
    printerService.printReceipt(payload),
  );

  // database.* — Owner-only backup / restore (Req 30.6). RBAC is
  // enforced by `ROLE_MATRIX` in `guard.ts`; the service performs no
  // additional role check. Both handlers reach into the live
  // `DatabaseService` instance owned by `main/index.ts` so the
  // backup write (Req 30.1) and the safety-copy + migration rollback
  // (Req 30.3, 30.4) operate on the same SQLite file the rest of the
  // application is using.
  //
  // When `databaseService` is omitted (unit-test environments that
  // do not own a live `DatabaseService`) the handlers return
  // `PERMISSION` so a misconfigured wiring fails closed rather than
  // letting the renderer believe the operation succeeded.
  bindHandler('database.backup', async (payload) => {
    if (!databaseService) {
      throw new PermissionError(
        'database.backup is not available in this environment',
      );
    }
    return databaseService.backup(payload.targetDir);
  });
  bindHandler('database.restore', async (payload) => {
    if (!databaseService) {
      throw new PermissionError(
        'database.restore is not available in this environment',
      );
    }
    return databaseService.restore(payload.srcPath);
  });
}
