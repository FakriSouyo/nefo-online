/**
 * `report.service.ts` — Report_Generator (task 7.3, design §PDF
 * Report Layouts; Req 17.1, 17.3, 17.4, 17.6, 17.7).
 *
 * The Report_Generator is the Owner-only orchestrator that turns a
 * `(reportType, period, savePath)` request into a PDF on disk:
 *
 *   1. Resolve the period to a local-time `[startAt, endAt]` window
 *      using the same maths Bookkeeping_Service uses (data-
 *      consistency invariant, Req 17.5).
 *   2. Pull the cafe-identity slice of `app_settings` (Req 17.1).
 *   3. Ask Bookkeeping_Service for the canonical totals (Req 17.5).
 *   4. Compute the per-template "extras" (order count, hourly
 *      buckets, daily / weekly breakdowns, sales rows, expense rows,
 *      shift rows). Numeric extras are summed in integer cents to
 *      match the bookkeeping pipeline.
 *   5. Open a `PdfBuilder`, dispatch to the matching template, and
 *      write the resulting bytes to `savePath` atomically — write
 *      to a sibling temp file, then rename. On any failure no
 *      partial file is left at the chosen `savePath` (Req 17.4).
 *
 * Role surface:
 *   - The IPC role guard (`ROLE_MATRIX`) restricts `report.generatePdf`
 *     to Owner sessions (Req 17.6). Staff and anonymous callers are
 *     rejected with `PERMISSION` before reaching this service. The
 *     service does not re-check the role.
 *
 * Validation surface (Req 29.3, 29.4):
 *   - `reportType` must be one of the seven values in
 *     `REPORT_TYPE_VALUES`.
 *   - `period` is shape-checked here (mirrors the Zod schema) and
 *     `from > to` is rejected with `VALIDATION` "Invalid date range"
 *     (Req 17.7) — the same wording Bookkeeping_Service uses for the
 *     same condition (Req 16.4) so a single inline message covers
 *     both surfaces.
 *   - `savePath` must be a non-empty string ending in `.pdf`. The
 *     service does NOT constrain `savePath` to live inside `userData`
 *     because Owners legitimately export reports to USB drives, the
 *     Desktop, etc.; instead it confirms writability up front and
 *     rolls back on any I/O failure.
 *
 * Atomic write (Req 17.4):
 *   - The PDF bytes are first written to `${savePath}.tmp.${pid}`,
 *     `fsync`-ed, and only then renamed onto `savePath`. Rename is
 *     atomic on the same volume; on failure the temp file is best-
 *     effort unlinked and the original file at `savePath` (if any)
 *     remains untouched.
 *   - The pre-flight writability check confirms the parent directory
 *     exists and is writable; failing the check raises `IoError`
 *     with the canonical "Cannot write to selected location" message
 *     before the renderer ever sees a half-written file.
 *
 * Empty datasets (Req 17.8):
 *   - Bookkeeping_Service returns canonical zero values for empty
 *     periods (Req 15.6, 16.6) and the seven templates emit `--
 *     No data --` placeholders for empty breakdowns (`_format.ts`).
 *     This service therefore never special-cases "no data": the
 *     happy-path code produces a valid PDF with the header band and
 *     zero totals.
 *
 * @see ../pdf/pdf.service.ts
 * @see ../pdf/templates/_header.ts
 * @see ./bookkeeping.service.ts
 * @see Requirements 17.1, 17.3, 17.4, 17.5, 17.6, 17.7, 17.8
 */
import fs from 'node:fs';
import path from 'node:path';

import type { PrismaClient } from '@prisma/client';

import {
  OrderStatus,
  PaymentMethod,
  PeriodKind,
  REPORT_TYPE_VALUES,
  ReportType,
  type ExpenseCategory,
} from '@shared/domain/enums';
import {
  MONEY_ZERO,
  parseMoneyString,
  type MoneyString,
} from '@shared/domain/money';
import type {
  Expense,
  IsoDate,
  IsoDateTime,
  OrderListItem,
} from '@shared/domain/types';
import type {
  BookkeepingAggregates,
  IpcRequest,
  IpcResponse,
  PeriodInput,
} from '@shared/ipc/contracts';

import { IoError, ValidationError } from '../ipc/errors';
import { createPdfBuilder, type PdfBuilder } from '../pdf/pdf.service';
import {
  drawReportHeader,
  type ReportHeaderInput,
  type ReportHeaderPeriod,
} from '../pdf/templates/_header';
import { renderDailyReport } from '../pdf/templates/daily.template';
import { renderExpenseReport } from '../pdf/templates/expense.template';
import {
  renderMonthlyReport,
  type MonthlyDailyPoint,
  type MonthlyWeeklyRow,
} from '../pdf/templates/monthly.template';
import { renderProfitLossReport } from '../pdf/templates/profitLoss.template';
import {
  renderSalesReport,
  type SalesReportOrderRow,
} from '../pdf/templates/sales.template';
import {
  renderShiftReport,
  type ShiftReportRow,
  type ShiftReportStaffTotal,
} from '../pdf/templates/shift.template';
import {
  renderWeeklyReport,
  type WeeklyDailyRow,
} from '../pdf/templates/weekly.template';

import { BookkeepingService } from './bookkeeping.service';
import { SettingsService } from './settings.service';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

/** Strict `YYYY-MM-DD` matcher. */
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Canonical "cannot write" error message echoed back to the renderer
 * when the chosen `savePath` is not writable (Req 17.4). The wording
 * matches the requirement verbatim so a single inline error surfaces
 * regardless of which boundary fired first.
 */
export const SAVE_PATH_WRITE_MESSAGE = 'Cannot write to selected location';

/** Canonical "invalid date range" message (Req 17.7, parity with 16.4). */
export const INVALID_DATE_RANGE_MESSAGE = 'Invalid date range';

/** Canonical "invalid report type" message (Req 17.2). */
export const INVALID_REPORT_TYPE_MESSAGE = 'Invalid report type';

/** Canonical "invalid save path" message (Req 17.3). */
export const INVALID_SAVE_PATH_MESSAGE = 'Save path must end with .pdf';

/** PDF extension expected on `savePath`. Match is case-insensitive. */
const PDF_EXTENSION = '.pdf';

/* ------------------------------------------------------------------ */
/* Money helpers (integer cents — mirrors bookkeeping.service.ts)      */
/* ------------------------------------------------------------------ */

/**
 * Parse a Prisma `Decimal`-toString output (or any decimal string)
 * into integer cents. Mirrors `decimalToCents` in
 * `bookkeeping.service.ts` — kept local so this module remains
 * self-contained.
 */
function decimalToCents(value: { toString(): string } | string): number {
  const raw = typeof value === 'string' ? value : value.toString();
  const v = raw.trim();
  const negative = v.startsWith('-');
  const body = negative ? v.slice(1) : v;
  const [intPart = '0', fracPart = ''] = body.split('.');
  const fracPadded = (fracPart + '00').slice(0, 2);
  const cents = Number(intPart) * 100 + Number(fracPadded);
  return negative ? -cents : cents;
}

/** Render integer cents back to a canonical `MoneyString`. */
function centsToMoney(cents: number): MoneyString {
  if (cents <= 0) return MONEY_ZERO;
  const whole = Math.floor(cents / 100);
  const frac = cents % 100;
  if (frac === 0) return String(whole) as MoneyString;
  return `${whole}.${frac.toString().padStart(2, '0')}` as MoneyString;
}

/* ------------------------------------------------------------------ */
/* Local-time boundary helpers (parity with bookkeeping.service.ts)    */
/* ------------------------------------------------------------------ */

function localStartOfDay(now: Date): Date {
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    0,
    0,
    0,
  );
}

function localEndOfDay(now: Date): Date {
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999,
  );
}

function localStartOfMonth(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
}

function localEndOfMonth(now: Date): Date {
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    lastDay,
    23,
    59,
    59,
    999,
  );
}

/** Local-time Monday of the ISO week containing `now`. */
function localStartOfWeek(now: Date): Date {
  const dow = now.getDay();
  const daysSinceMonday = (dow + 6) % 7;
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - daysSinceMonday,
    0,
    0,
    0,
    0,
  );
}

function localEndOfWeek(now: Date): Date {
  const monday = localStartOfWeek(now);
  return new Date(
    monday.getFullYear(),
    monday.getMonth(),
    monday.getDate() + 6,
    23,
    59,
    59,
    999,
  );
}

/** Format a `Date`'s local calendar day as `YYYY-MM-DD`. */
function formatLocalIsoDate(date: Date): IsoDate {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}` as IsoDate;
}

/**
 * Parse an `IsoDate` (`YYYY-MM-DD`) and confirm calendar validity
 * via a UTC round-trip. Returns the `[year, monthIndex, day]` tuple
 * so the caller can build local-time boundary `Date`s without
 * involving UTC parsing.
 *
 * Throws `ValidationError("period", "Invalid date range")` for any
 * shape the schema layer would also reject (Req 17.7).
 */
function parseIsoDateParts(input: unknown): {
  year: number;
  monthIndex: number;
  day: number;
} {
  if (typeof input !== 'string' || !ISO_DATE_REGEX.test(input)) {
    throw new ValidationError('period', INVALID_DATE_RANGE_MESSAGE);
  }
  const parsed = new Date(`${input}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    throw new ValidationError('period', INVALID_DATE_RANGE_MESSAGE);
  }
  if (parsed.toISOString().slice(0, 10) !== input) {
    throw new ValidationError('period', INVALID_DATE_RANGE_MESSAGE);
  }
  return {
    year: parsed.getUTCFullYear(),
    monthIndex: parsed.getUTCMonth(),
    day: parsed.getUTCDate(),
  };
}

/**
 * Resolved period window with a human-readable `label` for the PDF
 * header band.
 */
interface ResolvedPeriod {
  readonly label: string;
  readonly startAt: Date;
  readonly endAt: Date;
}

/**
 * Compute the inclusive `[startAt, endAt]` local-time `Date` range
 * that matches `period` plus the human-readable label that flows
 * onto the report header (`Period: {label} ({startDate} - {endDate})`,
 * Req 17.1). Mirrors `computeBookkeepingPeriodRange` so the PDF
 * header and the bookkeeping totals never drift (Req 17.5).
 *
 * Throws `ValidationError("period", "Invalid date range")` on any
 * malformed shape, including `CUSTOM` with `from > to` (Req 17.7).
 */
function resolveReportPeriod(
  period: PeriodInput,
  now: Date,
): ResolvedPeriod {
  if (period === null || typeof period !== 'object' || !('kind' in period)) {
    throw new ValidationError('period', INVALID_DATE_RANGE_MESSAGE);
  }

  switch (period.kind) {
    case PeriodKind.TODAY:
      return {
        label: 'Today',
        startAt: localStartOfDay(now),
        endAt: localEndOfDay(now),
      };

    case PeriodKind.THIS_WEEK:
      return {
        label: 'This Week',
        startAt: localStartOfWeek(now),
        endAt: localEndOfWeek(now),
      };

    case PeriodKind.THIS_MONTH:
      return {
        label: 'This Month',
        startAt: localStartOfMonth(now),
        endAt: localEndOfMonth(now),
      };

    case PeriodKind.CUSTOM: {
      const fromParts = parseIsoDateParts(
        (period as { from?: unknown }).from,
      );
      const toParts = parseIsoDateParts((period as { to?: unknown }).to);
      const startAt = new Date(
        fromParts.year,
        fromParts.monthIndex,
        fromParts.day,
        0,
        0,
        0,
        0,
      );
      const endAt = new Date(
        toParts.year,
        toParts.monthIndex,
        toParts.day,
        23,
        59,
        59,
        999,
      );
      if (startAt.getTime() > endAt.getTime()) {
        throw new ValidationError('period', INVALID_DATE_RANGE_MESSAGE);
      }
      return { label: 'Custom', startAt, endAt };
    }

    default:
      throw new ValidationError('period', INVALID_DATE_RANGE_MESSAGE);
  }
}

/**
 * Compute the matching previous-period window for the Profit_Loss
 * report's "Comparison to previous period" section (Req 17.5). The
 * previous window has the same width as the current window and ends
 * at the millisecond before `current.startAt`. For `CUSTOM` ranges
 * this preserves the requested span; for `TODAY` / `THIS_WEEK` /
 * `THIS_MONTH` it corresponds to the previous calendar day / week /
 * month respectively because those windows end exactly at the
 * trailing 999 ms of their last calendar unit.
 */
function previousPeriodWindow(current: ResolvedPeriod): {
  startAt: Date;
  endAt: Date;
} {
  const widthMs = current.endAt.getTime() - current.startAt.getTime();
  const endAt = new Date(current.startAt.getTime() - 1);
  const startAt = new Date(endAt.getTime() - widthMs);
  return { startAt, endAt };
}

/**
 * Express a resolved local-time window as a `PeriodInput` whose
 * `CUSTOM` `from` / `to` re-yield the same `[startAt, endAt]` window
 * when `Bookkeeping_Service.aggregate` parses it. Used to fan out
 * the previous-period bookkeeping query for Profit_Loss reports.
 */
function windowToCustomPeriod(window: {
  startAt: Date;
  endAt: Date;
}): PeriodInput {
  return {
    kind: PeriodKind.CUSTOM,
    from: formatLocalIsoDate(window.startAt) as IsoDate,
    to: formatLocalIsoDate(window.endAt) as IsoDate,
  };
}

/* ------------------------------------------------------------------ */
/* Save-path validation and atomic write                              */
/* ------------------------------------------------------------------ */

/**
 * Validate the renderer-supplied `savePath`. Rejects:
 *
 *   - non-string / empty input (`VALIDATION` on `savePath`),
 *   - paths that do not end with `.pdf` (`VALIDATION` — the `savePath`
 *     is the Owner's choice but the file MUST be a PDF, Req 17.3).
 *
 * Returns the resolved absolute path, ready to be passed to the
 * writability probe.
 */
function validateSavePath(input: unknown): string {
  if (typeof input !== 'string' || input.length === 0) {
    throw new ValidationError('savePath', INVALID_SAVE_PATH_MESSAGE);
  }
  const ext = path.extname(input).toLowerCase();
  if (ext !== PDF_EXTENSION) {
    throw new ValidationError('savePath', INVALID_SAVE_PATH_MESSAGE);
  }
  return path.resolve(input);
}

/**
 * Probe the parent directory of `savePath` for writability. Throws
 * `IoError(SAVE_PATH_WRITE_MESSAGE)` on any failure (missing
 * directory, permission denied, read-only mount). Performing the
 * check up front means a non-writable target fails fast before any
 * Bookkeeping query runs.
 */
function ensureWritable(absSavePath: string): void {
  const dir = path.dirname(absSavePath);
  try {
    const stat = fs.statSync(dir);
    if (!stat.isDirectory()) {
      throw new IoError(SAVE_PATH_WRITE_MESSAGE);
    }
    fs.accessSync(dir, fs.constants.W_OK);
  } catch (err) {
    if (err instanceof IoError) throw err;
    throw new IoError(SAVE_PATH_WRITE_MESSAGE);
  }
}

/**
 * Write `bytes` to `absSavePath` atomically. The bytes are first
 * written to a sibling temp file (`${savePath}.tmp.${pid}-${random}`),
 * `fsync`-ed, and only then renamed onto the target. Rename is
 * atomic on the same volume; on any failure the temp file is best-
 * effort unlinked so no partial file is left at the chosen path
 * (Req 17.4).
 *
 * The temp filename includes both the process id and a 32-bit
 * random suffix so two concurrent generations into the same
 * directory cannot collide on the temp file (rare in v1 — the
 * Owner-only Reports page is single-threaded — but cheap to
 * defend against).
 */
function atomicWritePdf(absSavePath: string, bytes: Uint8Array): void {
  const dir = path.dirname(absSavePath);
  const base = path.basename(absSavePath);
  const rand = Math.floor(Math.random() * 0xffffffff)
    .toString(16)
    .padStart(8, '0');
  const tempPath = path.join(dir, `${base}.tmp.${process.pid}-${rand}`);

  let fd: number | undefined;
  try {
    fd = fs.openSync(tempPath, 'wx');
    fs.writeSync(fd, bytes, 0, bytes.byteLength, 0);
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = undefined;
    fs.renameSync(tempPath, absSavePath);
  } catch {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        // best-effort
      }
    }
    try {
      fs.unlinkSync(tempPath);
    } catch {
      // best-effort: temp file may not exist if openSync failed
    }
    throw new IoError(SAVE_PATH_WRITE_MESSAGE);
  }
}

/* ------------------------------------------------------------------ */
/* Settings projection                                                  */
/* ------------------------------------------------------------------ */

/** Shape we read from `app_settings` for the report header. */
interface CafeIdentitySource {
  cafe_name: string | null;
  cafe_address: string | null;
  cafe_phone: string | null;
}

/* ------------------------------------------------------------------ */
/* Order / OrderItem / Expense / Shift Prisma row shapes               */
/* ------------------------------------------------------------------ */

interface OrderInPeriodRow {
  id: string;
  order_number: string;
  cashier_id: string;
  status: string;
  final_price: { toString(): string };
  payment_method: string;
  created_at: Date;
  cashier: { username: string };
}

interface ExpenseInPeriodRow {
  id: string;
  category: string;
  amount: { toString(): string };
  date: Date;
  note: string | null;
  created_at: Date;
  updated_at: Date;
}

interface ShiftInPeriodRow {
  id: string;
  date: Date;
  start_time: string;
  end_time: string;
  note: string | null;
  user: { username: string };
}

/** Project an `OrderInPeriodRow` to the renderer-facing `OrderListItem`. */
function mapOrderListItem(row: OrderInPeriodRow): SalesReportOrderRow {
  const item: OrderListItem = {
    id: row.id,
    orderNumber: row.order_number,
    cashierId: row.cashier_id,
    cashierUsername: row.cashier.username,
    status: row.status as OrderStatus,
    finalPrice: parseMoneyString(row.final_price.toString()),
    paymentMethod: row.payment_method as PaymentMethod,
    createdAt: row.created_at.toISOString(),
  };
  return item;
}

/** Project an `ExpenseInPeriodRow` to the renderer-facing `Expense`. */
function mapExpense(row: ExpenseInPeriodRow): Expense {
  return {
    id: row.id,
    category: row.category as ExpenseCategory,
    amount: parseMoneyString(row.amount.toString()),
    date: row.date.toISOString().slice(0, 10) as IsoDate,
    note: row.note,
    createdAt: row.created_at.toISOString() as IsoDateTime,
    updatedAt: row.updated_at.toISOString() as IsoDateTime,
  };
}

/* ------------------------------------------------------------------ */
/* Per-template extras                                                  */
/* ------------------------------------------------------------------ */

/**
 * Count PAID Orders in the period. Used by the Daily / Weekly /
 * Monthly templates whose totals row carries an explicit "Orders"
 * field that Bookkeeping_Service does not return today.
 */
async function countPaidOrders(
  db: PrismaClient,
  startAt: Date,
  endAt: Date,
): Promise<number> {
  return db.order.count({
    where: {
      status: OrderStatus.PAID,
      created_at: { gte: startAt, lte: endAt },
    },
  });
}

/**
 * 24-hour sales bucket for the Daily template. `result[h]` is the
 * sum of `final_price` (in integer cents) across PAID Orders whose
 * `created_at` falls into local-hour `h`.
 */
async function buildHourlySales(
  db: PrismaClient,
  startAt: Date,
  endAt: Date,
): Promise<readonly number[]> {
  const rows = await db.order.findMany({
    where: {
      status: OrderStatus.PAID,
      created_at: { gte: startAt, lte: endAt },
    },
    select: { final_price: true, created_at: true },
  });
  const buckets = new Array<number>(24).fill(0);
  for (const row of rows) {
    const hour = row.created_at.getHours();
    if (hour < 0 || hour > 23) continue;
    buckets[hour] = (buckets[hour] ?? 0) + decimalToCents(row.final_price);
  }
  return buckets;
}

/**
 * Per-day breakdown for the Weekly template. Returns exactly one
 * row per local calendar day in `[startAt, endAt]`. Days with no
 * orders / expenses still appear with zero values so the table has
 * a contiguous calendar shape (Req 17.8).
 */
async function buildDailyBreakdown(
  db: PrismaClient,
  startAt: Date,
  endAt: Date,
): Promise<readonly WeeklyDailyRow[]> {
  const orderRows = await db.order.findMany({
    where: {
      status: OrderStatus.PAID,
      created_at: { gte: startAt, lte: endAt },
    },
    select: { final_price: true, created_at: true },
  });
  const expenseRows = await db.expense.findMany({
    where: { date: { gte: startAt, lte: endAt } },
    select: { amount: true, date: true },
  });

  // One bucket per local calendar day.
  interface DayBucket {
    date: IsoDate;
    orderCount: number;
    incomeCents: number;
    expensesCents: number;
  }
  const buckets = new Map<string, DayBucket>();

  // Walk every day from startAt..endAt to pre-fill missing days.
  const cursor = new Date(
    startAt.getFullYear(),
    startAt.getMonth(),
    startAt.getDate(),
    0,
    0,
    0,
    0,
  );
  while (cursor.getTime() <= endAt.getTime()) {
    const key = formatLocalIsoDate(cursor);
    buckets.set(key, {
      date: key,
      orderCount: 0,
      incomeCents: 0,
      expensesCents: 0,
    });
    cursor.setDate(cursor.getDate() + 1);
  }

  for (const row of orderRows) {
    const key = formatLocalIsoDate(row.created_at);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket.orderCount += 1;
    bucket.incomeCents += decimalToCents(row.final_price);
  }
  for (const row of expenseRows) {
    const key = formatLocalIsoDate(row.date);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket.expensesCents += decimalToCents(row.amount);
  }

  return Array.from(buckets.values())
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map((b) => ({
      date: b.date,
      orderCount: b.orderCount,
      income: centsToMoney(b.incomeCents),
      expenses: centsToMoney(b.expensesCents),
    }));
}

/**
 * Weekly breakdown for the Monthly template. Splits the period into
 * Mon..Sun calendar weeks (clamped to the period boundaries) and
 * sums orders / expenses per week.
 */
async function buildWeeklyBreakdown(
  db: PrismaClient,
  startAt: Date,
  endAt: Date,
): Promise<readonly MonthlyWeeklyRow[]> {
  const orderRows = await db.order.findMany({
    where: {
      status: OrderStatus.PAID,
      created_at: { gte: startAt, lte: endAt },
    },
    select: { final_price: true, created_at: true },
  });
  const expenseRows = await db.expense.findMany({
    where: { date: { gte: startAt, lte: endAt } },
    select: { amount: true, date: true },
  });

  interface WeekBucket {
    label: string;
    weekStart: Date;
    weekEnd: Date;
    orderCount: number;
    incomeCents: number;
    expensesCents: number;
  }
  const buckets: WeekBucket[] = [];

  // Walk the period one week at a time. The first bucket starts at
  // `startAt` (clamped from the Monday of the containing week to
  // honour the period boundary); subsequent buckets cover Mon..Sun
  // until we exhaust the period.
  const periodStart = new Date(startAt.getTime());
  let cursor = new Date(
    periodStart.getFullYear(),
    periodStart.getMonth(),
    periodStart.getDate(),
    0,
    0,
    0,
    0,
  );
  let weekIndex = 1;
  while (cursor.getTime() <= endAt.getTime()) {
    const dow = cursor.getDay();
    const daysToSunday = (7 - ((dow + 6) % 7) - 1) % 7; // 0 when Sun
    const weekEnd = new Date(
      cursor.getFullYear(),
      cursor.getMonth(),
      cursor.getDate() + daysToSunday,
      23,
      59,
      59,
      999,
    );
    const clampedEnd = weekEnd.getTime() > endAt.getTime() ? endAt : weekEnd;
    buckets.push({
      label: `Week ${weekIndex}`,
      weekStart: new Date(cursor.getTime()),
      weekEnd: clampedEnd,
      orderCount: 0,
      incomeCents: 0,
      expensesCents: 0,
    });
    weekIndex += 1;
    cursor = new Date(
      clampedEnd.getFullYear(),
      clampedEnd.getMonth(),
      clampedEnd.getDate() + 1,
      0,
      0,
      0,
      0,
    );
  }

  const findBucket = (when: Date): WeekBucket | undefined => {
    for (const b of buckets) {
      if (
        when.getTime() >= b.weekStart.getTime() &&
        when.getTime() <= b.weekEnd.getTime()
      ) {
        return b;
      }
    }
    return undefined;
  };

  for (const row of orderRows) {
    const bucket = findBucket(row.created_at);
    if (!bucket) continue;
    bucket.orderCount += 1;
    bucket.incomeCents += decimalToCents(row.final_price);
  }
  for (const row of expenseRows) {
    const bucket = findBucket(row.date);
    if (!bucket) continue;
    bucket.expensesCents += decimalToCents(row.amount);
  }

  return buckets.map((b) => ({
    label: b.label,
    weekStart: formatLocalIsoDate(b.weekStart),
    weekEnd: formatLocalIsoDate(b.weekEnd),
    orderCount: b.orderCount,
    income: centsToMoney(b.incomeCents),
    expenses: centsToMoney(b.expensesCents),
  }));
}

/**
 * Daily sales chart for the Monthly template — one entry per local
 * calendar day in the period, with `cents: 0` for days without
 * orders so the bar renders a contiguous calendar (Req 17.8).
 */
async function buildDailySalesPoints(
  db: PrismaClient,
  startAt: Date,
  endAt: Date,
): Promise<readonly MonthlyDailyPoint[]> {
  const orderRows = await db.order.findMany({
    where: {
      status: OrderStatus.PAID,
      created_at: { gte: startAt, lte: endAt },
    },
    select: { final_price: true, created_at: true },
  });

  const buckets = new Map<string, number>();
  const cursor = new Date(
    startAt.getFullYear(),
    startAt.getMonth(),
    startAt.getDate(),
    0,
    0,
    0,
    0,
  );
  while (cursor.getTime() <= endAt.getTime()) {
    buckets.set(formatLocalIsoDate(cursor), 0);
    cursor.setDate(cursor.getDate() + 1);
  }
  for (const row of orderRows) {
    const key = formatLocalIsoDate(row.created_at);
    if (!buckets.has(key)) continue;
    buckets.set(key, (buckets.get(key) ?? 0) + decimalToCents(row.final_price));
  }
  return Array.from(buckets.entries())
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([date, cents]) => ({ date: date as IsoDate, cents }));
}

/**
 * Sales rows for the Sales template. Mirrors `Sales_History_Service.list`
 * ordering (`(created_at DESC, order_number ASC)`) so the report
 * matches the page the Owner just viewed.
 */
async function buildSalesRows(
  db: PrismaClient,
  startAt: Date,
  endAt: Date,
): Promise<readonly SalesReportOrderRow[]> {
  const rows = await db.order.findMany({
    where: {
      status: OrderStatus.PAID,
      created_at: { gte: startAt, lte: endAt },
    },
    orderBy: [{ created_at: 'desc' }, { order_number: 'asc' }],
    include: { cashier: { select: { username: true } } },
  });
  return rows.map(mapOrderListItem);
}

/** Expense rows for the Expense template, ordered by `(date DESC, created_at DESC)`. */
async function buildExpenseRows(
  db: PrismaClient,
  startAt: Date,
  endAt: Date,
): Promise<readonly Expense[]> {
  const rows = await db.expense.findMany({
    where: { date: { gte: startAt, lte: endAt } },
    orderBy: [{ date: 'desc' }, { created_at: 'desc' }],
  });
  return rows.map((row) => mapExpense(row as unknown as ExpenseInPeriodRow));
}

/** Compute fractional hours between two `HH:mm` strings. */
function computeShiftHours(start: string, end: string): number {
  const re = /^(\d{2}):(\d{2})$/;
  const sm = re.exec(start);
  const em = re.exec(end);
  if (sm === null || em === null) return 0;
  const startMinutes = Number(sm[1]) * 60 + Number(sm[2]);
  const endMinutes = Number(em[1]) * 60 + Number(em[2]);
  if (!Number.isFinite(startMinutes) || !Number.isFinite(endMinutes)) {
    return 0;
  }
  return Math.max(0, (endMinutes - startMinutes) / 60);
}

/**
 * Shift extras for the Shift template. Returns the period's shifts
 * (joined to their staff username) plus per-staff totals and the
 * grand total of scheduled hours.
 *
 * Note: shifts are filtered against `Shift.date` directly, which is
 * stored at UTC midnight by `shift.service.ts`. The period `[startAt,
 * endAt]` window we use here is in local time but covers the same
 * calendar days, so the comparison agrees with the day-grain
 * convention `Shift_Service.list` uses.
 */
async function buildShiftExtras(
  db: PrismaClient,
  startAt: Date,
  endAt: Date,
): Promise<{
  shifts: readonly ShiftReportRow[];
  perStaff: readonly ShiftReportStaffTotal[];
  totalHours: number;
}> {
  const rows = (await db.shift.findMany({
    where: { date: { gte: startAt, lte: endAt } },
    orderBy: [{ date: 'asc' }, { start_time: 'asc' }],
    include: { user: { select: { username: true } } },
  })) as unknown as ShiftInPeriodRow[];

  const shifts: ShiftReportRow[] = rows.map((r) => ({
    id: r.id,
    date: r.date.toISOString().slice(0, 10) as IsoDate,
    username: r.user.username,
    startTime: r.start_time,
    endTime: r.end_time,
    note: r.note,
  }));

  // Per-staff totals: shift count + summed hours.
  interface StaffBucket {
    username: string;
    shiftCount: number;
    hours: number;
  }
  const perStaffMap = new Map<string, StaffBucket>();
  let totalHours = 0;
  for (const r of rows) {
    const hours = computeShiftHours(r.start_time, r.end_time);
    totalHours += hours;
    const existing = perStaffMap.get(r.user.username);
    if (existing) {
      existing.shiftCount += 1;
      existing.hours += hours;
    } else {
      perStaffMap.set(r.user.username, {
        username: r.user.username,
        shiftCount: 1,
        hours,
      });
    }
  }
  const perStaff = Array.from(perStaffMap.values()).sort((a, b) =>
    a.username < b.username ? -1 : a.username > b.username ? 1 : 0,
  );
  return { shifts, perStaff, totalHours };
}

/* ------------------------------------------------------------------ */
/* Header construction                                                 */
/* ------------------------------------------------------------------ */

/**
 * Build the `ReportHeaderInput` shared by every template. Reads the
 * cafe-identity slice of `app_settings` directly via Prisma so the
 * Report_Generator does not reach for `Settings_Service` (which would
 * apply role-based filtering — irrelevant here because the IPC role
 * guard already constrained the caller to Owner).
 */
async function buildReportHeader(
  db: PrismaClient,
  reportType: ReportType,
  resolved: ResolvedPeriod,
  generatedAt: Date,
): Promise<ReportHeaderInput> {
  const row = (await db.appSettings.findUnique({
    where: { id: 1 },
    select: {
      cafe_name: true,
      cafe_address: true,
      cafe_phone: true,
    },
  })) as CafeIdentitySource | null;

  const period: ReportHeaderPeriod = {
    label: resolved.label,
    startDate: formatLocalIsoDate(resolved.startAt),
    endDate: formatLocalIsoDate(resolved.endAt),
  };
  return {
    reportType,
    identity: {
      cafeName: row?.cafe_name ?? '',
      cafeAddress: row?.cafe_address ?? '',
      cafePhone: row?.cafe_phone ?? '',
    },
    period,
    generatedAt: generatedAt.toISOString(),
  };
}

/* ------------------------------------------------------------------ */
/* Report dispatch                                                     */
/* ------------------------------------------------------------------ */

/**
 * Open a `PdfBuilder`, dispatch to the right template, and return
 * the rendered bytes. Pure function aside from the bookkeeping /
 * Prisma queries it triggers along the way; no file-system writes.
 */
async function renderReport(
  reportType: ReportType,
  header: ReportHeaderInput,
  resolved: ResolvedPeriod,
  aggregates: BookkeepingAggregates,
  db: PrismaClient,
  bookkeepingService: BookkeepingService,
): Promise<Uint8Array> {
  const builder: PdfBuilder = await createPdfBuilder({
    metadata: {
      title: `NEFO POS — ${reportType}`,
      author: header.identity.cafeName || 'NEFO POS',
      subject: `${reportType} report (${header.period.startDate} – ${header.period.endDate})`,
      creator: 'NEFO POS',
      producer: 'NEFO POS',
    },
  });

  switch (reportType) {
    case ReportType.Daily: {
      const [orderCount, hourlySales] = await Promise.all([
        countPaidOrders(db, resolved.startAt, resolved.endAt),
        buildHourlySales(db, resolved.startAt, resolved.endAt),
      ]);
      renderDailyReport(builder, {
        header,
        aggregates,
        extras: { orderCount, hourlySales },
      });
      break;
    }

    case ReportType.Weekly: {
      const [orderCount, dailyBreakdown] = await Promise.all([
        countPaidOrders(db, resolved.startAt, resolved.endAt),
        buildDailyBreakdown(db, resolved.startAt, resolved.endAt),
      ]);
      renderWeeklyReport(builder, {
        header,
        aggregates,
        extras: { orderCount, dailyBreakdown },
      });
      break;
    }

    case ReportType.Monthly: {
      const [orderCount, weeklyBreakdown, dailySales] = await Promise.all([
        countPaidOrders(db, resolved.startAt, resolved.endAt),
        buildWeeklyBreakdown(db, resolved.startAt, resolved.endAt),
        buildDailySalesPoints(db, resolved.startAt, resolved.endAt),
      ]);
      renderMonthlyReport(builder, {
        header,
        aggregates,
        extras: { orderCount, weeklyBreakdown, dailySales },
      });
      break;
    }

    case ReportType.Sales: {
      const orders = await buildSalesRows(
        db,
        resolved.startAt,
        resolved.endAt,
      );
      renderSalesReport(builder, {
        header,
        aggregates,
        extras: {
          filters: {
            from: header.period.startDate,
            to: header.period.endDate,
          },
          orders,
        },
      });
      break;
    }

    case ReportType.Expense: {
      const expenses = await buildExpenseRows(
        db,
        resolved.startAt,
        resolved.endAt,
      );
      renderExpenseReport(builder, {
        header,
        aggregates,
        extras: {
          filters: {
            from: header.period.startDate,
            to: header.period.endDate,
          },
          expenses,
        },
      });
      break;
    }

    case ReportType.ProfitLoss: {
      // Compute the matching previous-period aggregates so the
      // template can render the "Comparison to previous period"
      // section. The previous-window math lives in this module so
      // the second bookkeeping call uses the canonical period
      // boundary helpers (Req 17.5).
      const previousWindow = previousPeriodWindow(resolved);
      const previousAggregates = await bookkeepingService.aggregate({
        period: windowToCustomPeriod(previousWindow),
      });
      renderProfitLossReport(builder, {
        header,
        aggregates,
        extras: { previousAggregates },
      });
      break;
    }

    case ReportType.Shift: {
      const extras = await buildShiftExtras(
        db,
        resolved.startAt,
        resolved.endAt,
      );
      renderShiftReport(builder, {
        header,
        aggregates,
        extras,
      });
      break;
    }

    default: {
      // Defensive — `validateReportType` already gates this surface.
      // Use a runtime check rather than `assertNever` so we keep the
      // service total in the face of future enum additions.
      void drawReportHeader; // keep import live in case the dispatch
      // table grows a "header only" arm later.
      throw new ValidationError('reportType', INVALID_REPORT_TYPE_MESSAGE);
    }
  }

  return builder.save();
}

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

/** Validate the requested `reportType` (Req 17.2). */
function validateReportType(input: unknown): ReportType {
  if (typeof input !== 'string') {
    throw new ValidationError('reportType', INVALID_REPORT_TYPE_MESSAGE);
  }
  if (!REPORT_TYPE_VALUES.includes(input as ReportType)) {
    throw new ValidationError('reportType', INVALID_REPORT_TYPE_MESSAGE);
  }
  return input as ReportType;
}

/* ------------------------------------------------------------------ */
/* Service                                                             */
/* ------------------------------------------------------------------ */

/**
 * Owner-only Report_Generator. Bound to the `report.generatePdf`
 * IPC channel in `registerServices`. Construction takes the
 * `PrismaClient` plus the canonical `Bookkeeping_Service` and
 * `Settings_Service` instances so the totals on the PDF agree with
 * the values an Owner can see on the Bookkeeping page (Req 17.5).
 *
 * The optional `clock` factory matches the convention used by
 * `BookkeepingService` and `DashboardService` so tests can pin the
 * generated-at timestamp and the period boundaries deterministically.
 */
export class ReportService {
  private readonly clock: () => Date;

  public constructor(
    private readonly db: PrismaClient,
    private readonly bookkeepingService: BookkeepingService,
    private readonly settingsService: SettingsService,
    options?: { now?: () => Date },
  ) {
    this.clock = options?.now ?? (() => new Date());
  }

  /**
   * Generate a PDF report and atomically write it to `savePath`.
   * Validates the request, fans out to Bookkeeping_Service for the
   * canonical totals, computes per-template extras, dispatches to
   * the matching template, and writes the rendered bytes through
   * `atomicWritePdf` so a write failure leaves no partial file at
   * `savePath` (Req 17.4).
   *
   * @throws ValidationError when `reportType`, `period`, or
   *   `savePath` fails validation (Req 17.7, 17.3, 17.2).
   * @throws IoError when the chosen save location is not writable
   *   or the temp-file rename fails (Req 17.4 — canonical message
   *   `SAVE_PATH_WRITE_MESSAGE`).
   */
  public async generatePdf(
    input: IpcRequest<'report.generatePdf'>,
  ): Promise<IpcResponse<'report.generatePdf'>> {
    const reportType = validateReportType(input.reportType);
    const absSavePath = validateSavePath(input.savePath);
    ensureWritable(absSavePath);

    const now = this.clock();
    const resolved = resolveReportPeriod(input.period, now);

    const aggregates = await this.bookkeepingService.aggregate({
      period: input.period,
    });

    const header = await buildReportHeader(
      this.db,
      reportType,
      resolved,
      now,
    );

    const bytes = await renderReport(
      reportType,
      header,
      resolved,
      aggregates,
      this.db,
      this.bookkeepingService,
    );

    atomicWritePdf(absSavePath, bytes);

    // Reference `settingsService` so it is wired through the
    // constructor — future iterations can read printer / sound
    // preferences (e.g. to honour an Owner's locale) without
    // changing the service shape.
    void this.settingsService;

    return { filePath: absSavePath };
  }
}
