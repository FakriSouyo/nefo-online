/**
 * Shared domain types used across IPC and within the renderer.
 *
 * These follow the shapes from design §Domain Types. `Decimal` columns are
 * carried as strings across the IPC boundary (`MoneyString` in particular)
 * to keep cart math exact and to match the `unit_price` "frozen at add-time"
 * invariant from Req 7.1 / 8.1.
 */
import type {
  ExpenseCategory,
  OrderStatus,
  PaymentMethod,
  ReceiptPaperSize,
  Role,
} from './enums';
import type { MoneyString } from './money';

/** ISO-8601 timestamp (`new Date().toISOString()`), carried as string. */
export type IsoDateTime = string;

/** Calendar date in `YYYY-MM-DD` (no time component). Used by Shifts/Events. */
export type IsoDate = string;

/** Local "HH:mm" time string used for shift start/end. */
export type HhMm = string;

/**
 * The active session as visible to the renderer. Persisted in-memory only
 * (Req 3.6) so this is just a value object — no token or expiry.
 */
export interface SessionInfo {
  userId: string;
  username: string;
  role: Role;
}

/**
 * A single line item in the renderer-side cart. `unitPrice` and `menuName`
 * are captured at add-time (Req 7.1, 8.1) and remain immutable thereafter.
 */
export interface CartEntry {
  /** MenuItem id this line was created from. */
  menuItemId: string;
  /** MenuItem name copied at add-time, used for display and the receipt. */
  menuName: string;
  /** MenuItem price as a money string, frozen at add-time. */
  unitPrice: MoneyString;
  /** 1..999 (Req 7.11). */
  quantity: number;
  /** Item-level note; up to 200 characters (Req 7.7). Empty string == none. */
  note?: string;
}

/**
 * The full cart payload sent across IPC at checkout. `subtotal` and
 * `finalPrice` are derived but included so the main process can re-validate
 * cart math before persisting (design §Order Creation and Payment Flow).
 */
export interface CartSnapshot {
  entries: CartEntry[];
  /** Discount as money string. Default `"0"` when no discount is set. */
  discount: MoneyString;
  /** Sum of `entry.quantity * entry.unitPrice` over all entries. */
  subtotal: MoneyString;
  /** `max(subtotal - discount, 0)` (Req 8.4). */
  finalPrice: MoneyString;
}

/** Persisted Order row, projected for the renderer. */
export interface Order {
  id: string;
  orderNumber: string;
  cashierId: string;
  status: OrderStatus;
  subtotal: MoneyString;
  discount: MoneyString;
  finalPrice: MoneyString;
  paymentMethod: PaymentMethod;
  createdAt: IsoDateTime;
  cancelledBy: string | null;
  cancelledAt: IsoDateTime | null;
  refundedBy: string | null;
  refundedAt: IsoDateTime | null;
}

/** Persisted OrderItem row, projected for the renderer. */
export interface OrderItem {
  id: string;
  orderId: string;
  menuItemId: string;
  /** Frozen at sale time (Req 9.2). */
  menuNameSnapshot: string;
  /** Frozen at sale time (Req 9.2). */
  priceSnapshot: MoneyString;
  quantity: number;
  note: string | null;
}

/** Persisted Payment row, projected for the renderer. */
export interface Payment {
  id: string;
  orderId: string;
  method: PaymentMethod;
  cashReceived: MoneyString | null;
  changeAmount: MoneyString | null;
  qrisReferenceNote: string | null;
  confirmedBy: string;
  confirmedAt: IsoDateTime;
}

/** Lightweight Order row used by the Sales History list. */
export interface OrderListItem {
  id: string;
  orderNumber: string;
  cashierId: string;
  cashierUsername: string;
  status: OrderStatus;
  finalPrice: MoneyString;
  paymentMethod: PaymentMethod;
  createdAt: IsoDateTime;
}

/** MenuCategory row (Req 6). */
export interface MenuCategory {
  id: string;
  name: string;
  sortOrder: number;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

/** MenuItem row (Req 6). `imagePath` is relative to the appData directory. */
export interface MenuItem {
  id: string;
  name: string;
  price: MoneyString;
  categoryId: string;
  imagePath: string | null;
  active: boolean;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

/**
 * Public projection of a User. Password hash is NEVER included so this is
 * safe to return to the renderer (Req 3.7).
 */
export interface PublicUser {
  id: string;
  username: string;
  displayName: string | null;
  role: Role;
  active: boolean;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

/** Expense row (Req 14). */
export interface Expense {
  id: string;
  category: ExpenseCategory;
  amount: MoneyString;
  date: IsoDate;
  note: string | null;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

/** Shift row (Req 18). */
export interface Shift {
  id: string;
  userId: string;
  date: IsoDate;
  startTime: HhMm;
  endTime: HhMm;
  note: string | null;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

/** CafeEvent row (Req 19). */
export interface CafeEvent {
  id: string;
  title: string;
  date: IsoDate;
  description: string | null;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

/**
 * AppSettings row (singleton, Req 23). Mirrors the Prisma model in
 * `prisma/schema.prisma`. `qrisImagePath` is relative to the appData
 * directory; the renderer never receives a raw path it could resolve
 * outside the appData root (path-traversal guard, Req 23.6).
 */
export interface AppSettings {
  cafeName: string;
  cafeAddress: string;
  cafePhone: string;
  qrisImagePath: string | null;
  defaultPrinterName: string | null;
  receiptPaperSize: ReceiptPaperSize;
  autoPrintAfterPayment: boolean;
  receiptCopyCount: number;
  enableInteractionSounds: boolean;
  updatedAt: IsoDateTime;
}
