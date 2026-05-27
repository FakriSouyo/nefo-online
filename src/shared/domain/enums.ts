/**
 * Domain enums shared by Main_Process and Renderer_Process.
 *
 * These mirror the Prisma enums in `prisma/schema.prisma` (design §Data Models)
 * but live in `src/shared` so the renderer can reference them without importing
 * Prisma. Keeping them as `as const` objects + union types lets us use them
 * both as values (for switch statements, Zod enum() arguments) and as types.
 */

/** User role. Drives RBAC at the IPC router layer (Req 4). */
export const Role = {
  OWNER: 'OWNER',
  STAFF: 'STAFF',
} as const;
export type Role = (typeof Role)[keyof typeof Role];

/**
 * Order status. The status machine permits only `PAID -> CANCELLED` and
 * `PAID -> REFUNDED` (Req 13.2). New orders are persisted as `PAID`
 * (Req 13.1).
 */
export const OrderStatus = {
  PAID: 'PAID',
  CANCELLED: 'CANCELLED',
  REFUNDED: 'REFUNDED',
} as const;
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

/** Payment method. v1 supports CASH and manual QRIS only (Req 10, 11). */
export const PaymentMethod = {
  CASH: 'CASH',
  QRIS: 'QRIS',
} as const;
export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod];

/** Expense category enum from the glossary in requirements.md. */
export const ExpenseCategory = {
  SALARY: 'SALARY',
  INGREDIENTS: 'INGREDIENTS',
  MAINTENANCE: 'MAINTENANCE',
  ELECTRICITY: 'ELECTRICITY',
  WATER: 'WATER',
  RENT: 'RENT',
  EVENT: 'EVENT',
  OTHER: 'OTHER',
} as const;
export type ExpenseCategory =
  (typeof ExpenseCategory)[keyof typeof ExpenseCategory];

/** Tuple form for use with `z.enum(...)` and exhaustiveness checks. */
export const ROLE_VALUES = [Role.OWNER, Role.STAFF] as const;
export const ORDER_STATUS_VALUES = [
  OrderStatus.PAID,
  OrderStatus.CANCELLED,
  OrderStatus.REFUNDED,
] as const;
export const PAYMENT_METHOD_VALUES = [
  PaymentMethod.CASH,
  PaymentMethod.QRIS,
] as const;
export const EXPENSE_CATEGORY_VALUES = [
  ExpenseCategory.SALARY,
  ExpenseCategory.INGREDIENTS,
  ExpenseCategory.MAINTENANCE,
  ExpenseCategory.ELECTRICITY,
  ExpenseCategory.WATER,
  ExpenseCategory.RENT,
  ExpenseCategory.EVENT,
  ExpenseCategory.OTHER,
] as const;

/**
 * Receipt paper size. Stored in `app_settings.receipt_paper_size` and used
 * by the receipt formatter to pick a 32-char or 48-char layout
 * (design §Receipt Format Spec, Req 22.6).
 */
export const ReceiptPaperSize = {
  MM_58: '58mm',
  MM_80: '80mm',
} as const;
export type ReceiptPaperSize =
  (typeof ReceiptPaperSize)[keyof typeof ReceiptPaperSize];
export const RECEIPT_PAPER_SIZE_VALUES = [
  ReceiptPaperSize.MM_58,
  ReceiptPaperSize.MM_80,
] as const;

/**
 * Report types supported by the Report_Generator (Req 17.2).
 * The exact spelling matches the requirement (`Profit_Loss`, not
 * `ProfitLoss`) so it can flow into PDF headers verbatim.
 */
export const ReportType = {
  Daily: 'Daily',
  Weekly: 'Weekly',
  Monthly: 'Monthly',
  Sales: 'Sales',
  Expense: 'Expense',
  ProfitLoss: 'Profit_Loss',
  Shift: 'Shift',
} as const;
export type ReportType = (typeof ReportType)[keyof typeof ReportType];
export const REPORT_TYPE_VALUES = [
  ReportType.Daily,
  ReportType.Weekly,
  ReportType.Monthly,
  ReportType.Sales,
  ReportType.Expense,
  ReportType.ProfitLoss,
  ReportType.Shift,
] as const;

/**
 * Bookkeeping period kinds (Req 16.2). `CUSTOM` requires `from`/`to` ISO
 * dates; the others are derived from the local-time clock at request time.
 */
export const PeriodKind = {
  TODAY: 'today',
  THIS_WEEK: 'this_week',
  THIS_MONTH: 'this_month',
  CUSTOM: 'custom',
} as const;
export type PeriodKind = (typeof PeriodKind)[keyof typeof PeriodKind];
export const PERIOD_KIND_VALUES = [
  PeriodKind.TODAY,
  PeriodKind.THIS_WEEK,
  PeriodKind.THIS_MONTH,
  PeriodKind.CUSTOM,
] as const;
