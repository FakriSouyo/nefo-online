/**
 * Per-channel request and response payload types.
 *
 * Each entry in `IpcContract` matches a channel in `ALLOWED_CHANNELS` and
 * mirrors the table in design §IPC Channel Contracts. Response payloads
 * reflect the `data` shape inside the `IpcResult<T>` envelope from
 * `src/shared/result.ts` — the envelope itself is added by the IPC router.
 *
 * Money values cross the bridge as `MoneyString` (decimal string).
 * Date-time values cross as `IsoDateTime` (ISO-8601 string). Calendar dates
 * (Shifts, Events, Expenses) cross as `IsoDate` (`YYYY-MM-DD`).
 *
 * Task 1.3 only defines the *type* surface. The Zod schemas that validate
 * each payload at runtime live in `src/main/ipc/schemas.ts` (task 1.6).
 */
import type {
  ExpenseCategory,
  PaymentMethod,
  PeriodKind,
  ReceiptPaperSize,
  ReportType,
} from '../domain/enums';
import type { MoneyString } from '../domain/money';
import type {
  AppSettings,
  CafeEvent,
  CartSnapshot,
  Expense,
  HhMm,
  IsoDate,
  IsoDateTime,
  MenuCategory,
  MenuItem,
  Order,
  OrderItem,
  OrderListItem,
  Payment,
  PublicUser,
  SessionInfo,
  Shift,
} from '../domain/types';
import type { ALLOWED_CHANNELS } from './channels';

/* ------------------------------------------------------------------ */
/* Shared sub-shapes                                                  */
/* ------------------------------------------------------------------ */

/**
 * Concrete period descriptor sent to the bookkeeping/dashboard/report
 * handlers. `from`/`to` are required only when `kind === 'custom'`
 * (design §Bookkeeping period boundaries, Req 16.2, 16.3).
 */
export type PeriodInput =
  | { kind: typeof PeriodKind.TODAY }
  | { kind: typeof PeriodKind.THIS_WEEK }
  | { kind: typeof PeriodKind.THIS_MONTH }
  | { kind: typeof PeriodKind.CUSTOM; from: IsoDate; to: IsoDate };

/** Subset of `AppSettings` keys the renderer is allowed to query. */
export type SettingsKey = keyof AppSettings;

/** Filters applied to the Sales History list view (Req 12.2, 12.3). */
export interface SalesListFilters {
  from?: IsoDate;
  to?: IsoDate;
  paymentMethod?: PaymentMethod;
  cashierId?: string;
  search?: string;
}

/** Patch shapes for update endpoints. Use `Partial` so callers can omit fields. */
/**
 * Patch shape for `menu.update`. Image management uses the same upload
 * model as `settings.update` (Req 6.9, 23.6 — design §Path-Traversal
 * Protection):
 *
 *   - `imagePath: null`            → clear the image association.
 *   - `imageBytes` + `imageMimeType` → upload a new image; Menu_Service
 *                                   writes it inside `userData/images/menu`
 *                                   via `pathGuard` and persists the
 *                                   relative path. Any prior `imagePath`
 *                                   is replaced.
 *   - both omitted                 → leave the image untouched.
 *
 * Renderers cannot set `imagePath` to an arbitrary string because the
 * file path must always live inside `userData`; the only legal way to
 * change it is to upload bytes. Setting it to `null` (the only allowed
 * non-uploading value) clears the association without uploading.
 */
export type MenuItemPatch = Partial<{
  name: string;
  price: MoneyString;
  categoryId: string;
  imagePath: null;
  imageBytes: Uint8Array;
  imageMimeType: 'image/jpeg' | 'image/png';
  active: boolean;
}>;

export type MenuCategoryPatch = Partial<{
  name: string;
  sortOrder: number;
}>;

export type ExpensePatch = Partial<{
  category: ExpenseCategory;
  amount: MoneyString;
  date: IsoDate;
  note: string | null;
}>;

export type ShiftPatch = Partial<{
  userId: string;
  date: IsoDate;
  startTime: HhMm;
  endTime: HhMm;
  note: string | null;
}>;

export type EventPatch = Partial<{
  title: string;
  date: IsoDate;
  description: string | null;
}>;

export type StaffPatch = Partial<{
  username: string;
  displayName: string | null;
}>;

/**
 * Patch for `settings.update`. The QRIS image is uploaded as raw bytes
 * (`Uint8Array`) alongside the patch so the main process can write the file
 * inside `userData` and only persist the relative path (Req 23.6).
 */
export type AppSettingsPatch = Partial<{
  cafeName: string;
  cafeAddress: string;
  cafePhone: string;
  defaultPrinterName: string | null;
  receiptPaperSize: ReceiptPaperSize;
  autoPrintAfterPayment: boolean;
  receiptCopyCount: number;
  enableInteractionSounds: boolean;
}>;

/** Bookkeeping aggregates returned by `bookkeeping.get` (Req 15, 16). */
export interface BookkeepingAggregates {
  totals: {
    totalIncome: MoneyString;
    cashIncome: MoneyString;
    qrisIncome: MoneyString;
    totalExpenses: MoneyString;
    netProfit: MoneyString;
  };
  byCategory: Array<{ category: ExpenseCategory; total: MoneyString }>;
  byMenu: Array<{ menuName: string; quantity: number; total: MoneyString }>;
  period: { startAt: IsoDateTime; endAt: IsoDateTime };
}

/** Dashboard payload returned by `dashboard.get` (Req 20). */
export interface DashboardPayload {
  metrics: {
    todayTotalSales: MoneyString;
    todayTransactionCount: number;
    monthIncome: MoneyString;
    monthExpenses: MoneyString;
    monthNetProfit: MoneyString;
    /** `null` when no PAID order exists for today (Req 20.5). */
    todayBestSeller: { menuName: string; quantitySold: number } | null;
    activeStaffCount: number;
    upcomingEvents: CafeEvent[];
  };
  charts: {
    dailySales: Array<{ date: IsoDate; total: MoneyString }>;
    weeklySales: Array<{ weekStart: IsoDate; total: MoneyString }>;
    monthlySales: Array<{ month: IsoDate; total: MoneyString }>;
    topMenuItems: Array<{ menuName: string; quantity: number }>;
    expensesByCategory: Array<{
      category: ExpenseCategory;
      total: MoneyString;
    }>;
  };
}

/** Compound payload returned by `payment.confirmCash` / `payment.confirmQris`. */
export interface OrderConfirmation {
  order: Order;
  orderItems: OrderItem[];
  payment: Payment;
}

/* ------------------------------------------------------------------ */
/* Per-channel request/response map                                   */
/* ------------------------------------------------------------------ */

/**
 * Authoritative map of channel name -> { request, response } payload types.
 * Keys here must match `ALLOWED_CHANNELS` exactly. The compile-time check at
 * the bottom of this file enforces that.
 */
export interface IpcContract {
  /* Initial setup ------------------------------------------------------ */
  'setup.createOwner': {
    request: { username: string; password: string };
    response: { user: SessionInfo };
  };

  /* Auth --------------------------------------------------------------- */
  'auth.login': {
    request: { username: string; password: string };
    response: { session: SessionInfo };
  };
  'auth.logout': {
    request: Record<string, never>;
    response: Record<string, never>;
  };
  'auth.getSession': {
    request: Record<string, never>;
    response: { session: SessionInfo | null };
  };

  /* Menu items --------------------------------------------------------- */
  'menu.create': {
    request: {
      name: string;
      price: MoneyString;
      categoryId: string;
      /**
       * Optional image upload bytes. When provided, Menu_Service
       * writes the image inside `userData/images/menu` via `pathGuard`
       * and persists the relative path on the new MenuItem
       * (Req 6.9, 23.6).
       */
      imageBytes?: Uint8Array;
      imageMimeType?: 'image/jpeg' | 'image/png';
    };
    response: { menu: MenuItem };
  };
  'menu.update': {
    request: { id: string; patch: MenuItemPatch };
    response: { menu: MenuItem };
  };
  'menu.delete': {
    request: { id: string; mode: 'deactivate' | 'hardDelete' };
    response: { id: string };
  };
  'menu.list': {
    request: {
      categoryId?: string;
      search?: string;
      includeInactive?: boolean;
    };
    response: { menus: MenuItem[] };
  };

  /* Menu categories ---------------------------------------------------- */
  'category.create': {
    request: { name: string; sortOrder?: number };
    response: { category: MenuCategory };
  };
  'category.update': {
    request: { id: string; patch: MenuCategoryPatch };
    response: { category: MenuCategory };
  };
  'category.delete': {
    request: { id: string };
    response: { id: string };
  };
  'category.list': {
    request: Record<string, never>;
    response: { categories: MenuCategory[] };
  };

  /* POS order ---------------------------------------------------------- */
  'order.create': {
    request: { cart: CartSnapshot; payment: PaymentInput };
    response: OrderConfirmation;
  };
  'payment.confirmCash': {
    request: { cart: CartSnapshot; cashReceived: MoneyString };
    response: OrderConfirmation;
  };
  'payment.confirmQris': {
    request: { cart: CartSnapshot; qrisReferenceNote?: string };
    response: OrderConfirmation;
  };

  /* Reports ------------------------------------------------------------ */
  'report.generatePdf': {
    request: {
      reportType: ReportType;
      period: PeriodInput;
      savePath: string;
    };
    response: { filePath: string };
  };

  /* Printers ----------------------------------------------------------- */
  'printer.list': {
    request: Record<string, never>;
    response: { printers: Array<{ name: string; isDefault: boolean }> };
  };
  'printer.test': {
    request: Record<string, never>;
    response: Record<string, never>;
  };
  'printer.printReceipt': {
    request: { orderId: string; copies?: number };
    response: Record<string, never>;
  };

  /* Expenses ----------------------------------------------------------- */
  'expense.create': {
    request: {
      category: ExpenseCategory;
      amount: MoneyString;
      date: IsoDate;
      note?: string | null;
    };
    response: { expense: Expense };
  };
  'expense.update': {
    request: { id: string; patch: ExpensePatch };
    response: { expense: Expense };
  };
  'expense.delete': {
    request: { id: string };
    response: { id: string };
  };
  'expense.list': {
    request: { from?: IsoDate; to?: IsoDate; category?: ExpenseCategory };
    response: { expenses: Expense[] };
  };

  /* Shifts ------------------------------------------------------------- */
  'shift.create': {
    request: {
      userId: string;
      date: IsoDate;
      startTime: HhMm;
      endTime: HhMm;
      note?: string | null;
    };
    response: { shift: Shift };
  };
  'shift.update': {
    request: { id: string; patch: ShiftPatch };
    response: { shift: Shift };
  };
  'shift.delete': {
    request: { id: string };
    response: { id: string };
  };
  'shift.list': {
    request: { scope: 'mine' | 'all'; period: PeriodInput };
    response: { shifts: Shift[] };
  };

  /* Cafe events -------------------------------------------------------- */
  'event.create': {
    request: { title: string; date: IsoDate; description?: string | null };
    response: { event: CafeEvent };
  };
  'event.update': {
    request: { id: string; patch: EventPatch };
    response: { event: CafeEvent };
  };
  'event.delete': {
    request: { id: string };
    response: { id: string };
  };
  'event.list': {
    request: Record<string, never>;
    response: { events: CafeEvent[] };
  };

  /* Staff -------------------------------------------------------------- */
  'staff.create': {
    request: { username: string; password: string; displayName?: string };
    response: { user: PublicUser };
  };
  'staff.update': {
    request: { id: string; patch: StaffPatch };
    response: { user: PublicUser };
  };
  'staff.resetPassword': {
    request: { id: string; password: string };
    response: Record<string, never>;
  };
  'staff.deactivate': {
    request: { id: string };
    response: Record<string, never>;
  };
  'staff.delete': {
    request: { id: string };
    response: Record<string, never>;
  };
  'staff.list': {
    request: Record<string, never>;
    response: { users: PublicUser[] };
  };

  /* Settings ----------------------------------------------------------- */
  'settings.get': {
    request: { keys?: SettingsKey[] };
    response: { settings: Partial<AppSettings> };
  };
  'settings.update': {
    request: { patch: AppSettingsPatch; qrisImageBytes?: Uint8Array };
    response: { settings: AppSettings };
  };

  /* Dashboard / bookkeeping ------------------------------------------- */
  'dashboard.get': {
    request: Record<string, never>;
    response: DashboardPayload;
  };
  'bookkeeping.get': {
    request: { period: PeriodInput };
    response: BookkeepingAggregates;
  };

  /* Sales history ----------------------------------------------------- */
  'sales.list': {
    request: SalesListFilters;
    response: { orders: OrderListItem[] };
  };
  'sales.detail': {
    request: { id: string };
    response: { order: Order; items: OrderItem[]; payment: Payment | null };
  };
  'sales.cancel': {
    request: { id: string };
    response: { order: Order };
  };
  'sales.refund': {
    request: { id: string };
    response: { order: Order };
  };

  /* Backup / restore -------------------------------------------------- */
  'database.backup': {
    request: { targetDir: string };
    response: { filePath: string };
  };
  'database.restore': {
    request: { srcPath: string };
    response: { requiresRestart: true; safetyCopyPath: string };
  };
}

/**
 * Payment input shape for the future-only `order.create` channel. v1 always
 * routes through `payment.confirmCash` / `payment.confirmQris`, so this is
 * a tagged union of the same payloads keyed by `method`. When the
 * Cash/QRIS handlers are implemented in phase 4, they reuse the same
 * fields and reject any extra unknown keys with `VALIDATION` (Req 29.2).
 */
export type PaymentInput =
  | { method: typeof PaymentMethod.CASH; cashReceived: MoneyString }
  | { method: typeof PaymentMethod.QRIS; qrisReferenceNote?: string };

/* ------------------------------------------------------------------ */
/* Helpers and compile-time invariants                                */
/* ------------------------------------------------------------------ */

/** Request payload type for a given channel. */
export type IpcRequest<C extends keyof IpcContract> = IpcContract[C]['request'];

/** Response payload type (the `data` member of `IpcResult<T>`) for a channel. */
export type IpcResponse<C extends keyof IpcContract> =
  IpcContract[C]['response'];

/**
 * Compile-time guard: `keyof IpcContract` must equal the union of channel
 * names in `ALLOWED_CHANNELS`. If a channel is added to one place but not
 * the other, this assertion fails to compile.
 */
type _AssertChannelParity = ((typeof ALLOWED_CHANNELS)[number] extends keyof IpcContract
  ? true
  : never) &
  (keyof IpcContract extends (typeof ALLOWED_CHANNELS)[number] ? true : never);
// Reference the alias so it isn't tree-shaken by `noUnusedLocals`.
export const __ASSERT_CHANNEL_PARITY: _AssertChannelParity = true;
