/**
 * Bookkeeping_Service — Owner-only period aggregation
 * (Req 15, 16; design §Service Catalogue).
 *
 * Method surface mirrors the IPC channel in design §IPC Channel
 * Contracts:
 *
 *   - `aggregate({ period })` → `bookkeeping.get` (Owner-only)
 *
 * Role surface (Req 16, 4.7):
 *   - `bookkeeping.get` is `OWNER` in `ROLE_MATRIX`. Staff sessions
 *     are rejected at the IPC boundary with `PERMISSION` and never
 *     reach this service. The service therefore performs no role
 *     check.
 *
 * Aggregates (Req 15, 16.1):
 *   - `totals.totalIncome` = sum of `final_price` across `PAID`
 *     Orders whose `created_at ∈ [startAt, endAt]` (Req 15.1).
 *   - `totals.cashIncome` and `totals.qrisIncome` are the same sum
 *     restricted by `payment_method` (Req 15.2, 15.3). Their sum is
 *     equal to `totalIncome` for every period (Req 15.4 — invariant).
 *   - `totals.totalExpenses` = sum of `Expense.amount` whose `date ∈
 *     [periodStartDay, periodEndDay]` in local time, computed in
 *     integer cents (Req 16.1).
 *   - `totals.netProfit` = `totalIncome - totalExpenses`, clamped to
 *     zero on the negative side because the contract types it as a
 *     `MoneyString` (Req 16.5). The sign is preserved as `'0'` for
 *     "loss" periods rather than producing a negative string the
 *     renderer would have to special-case.
 *   - `byCategory` returns one bucket per `ExpenseCategory` whose
 *     total is non-zero in the period — categories with zero
 *     expenses are *omitted* from the array (Req 16.6).
 *   - `byMenu` returns one bucket per distinct `menu_name_snapshot`
 *     for items belonging to `PAID` Orders in the period; for each
 *     bucket, `quantity` is the summed `quantity` and `total` is
 *     `sum(price_snapshot * quantity)` rendered as `MoneyString`.
 *
 * Status filter (Req 15.5, 13.x):
 *   - Every Order-derived aggregate (income / by-menu) excludes
 *     `CANCELLED` and `REFUNDED` Orders. We achieve that by
 *     filtering on `status = PAID` because v1's status enum only
 *     has those three values (`shared/domain/enums.ts`).
 *
 * Period boundaries (Req 16.2, 16.3, Property 29):
 *   - `Today` → 00:00:00.000 to 23:59:59.999 of the local calendar
 *     day containing "now".
 *   - `This Week` → 00:00:00.000 of the most recent Monday to
 *     23:59:59.999 of the following Sunday (local).
 *   - `This Month` → 00:00:00.000 of the 1st of the current month
 *     to 23:59:59.999 of the last day of the same month (local).
 *   - `Custom Range` → 00:00:00.000 of `from` to 23:59:59.999 of
 *     `to`, both inclusive in local time. `from > to` is rejected
 *     with `VALIDATION` "Invalid date range" (Req 16.4).
 *
 * Why we accept a clock factory:
 * --------------------------------------------------------------------
 *   The local-time boundaries depend on "now". Tests pin `now` to a
 *   deterministic instant by supplying a custom factory; production
 *   uses `() => new Date()`. Same convention as `DashboardService`.
 *
 * Why we sum money in integer cents:
 * --------------------------------------------------------------------
 *   Prisma `Decimal` columns expose `toString()` returning a
 *   canonical decimal string. Routing through integer-cent arithmetic
 *   sidesteps IEEE-754 drift across many rows; the result is rendered
 *   back to a canonical `MoneyString` (`'0'` for zero, otherwise
 *   `'X'` or `'X.YY'`). Mirrors `centsToMoney` in
 *   `payment/cash.handler.ts` and `dashboard.service.ts`.
 *
 * @see design.md §Service Catalogue, §IPC Channel Contracts,
 *      §Property 29
 * @see Requirements 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 16.1, 16.2,
 *      16.3, 16.4, 16.5, 16.6
 */
import type { PrismaClient } from '@prisma/client';

import {
  ExpenseCategory,
  OrderStatus,
  PaymentMethod,
  PeriodKind,
} from '@shared/domain/enums';
import { MONEY_ZERO, type MoneyString } from '@shared/domain/money';
import type { PeriodInput } from '@shared/ipc/contracts';
import type { IpcRequest, IpcResponse } from '@shared/ipc/contracts';

import { ValidationError } from '../ipc/errors';

/* ------------------------------------------------------------------ */
/* Money helpers (integer cents)                                       */
/* ------------------------------------------------------------------ */

/**
 * Parse a Prisma `Decimal`-toString output into integer cents. The
 * input is the canonical decimal string emitted by SQLite's
 * `Decimal` runtime — e.g. `'10'`, `'10.5'`, `'10.50'`. We accept
 * any of those forms because they all compare equal arithmetically.
 *
 * Mirrors `decimalToCents` in `dashboard.service.ts`. We keep a
 * local copy rather than sharing a helper module so each service
 * file remains self-contained and discoverable.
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

/**
 * Render integer cents back to a canonical `MoneyString`. Emits
 * `'0'` for zero / negative and `'X.YY'` otherwise so the result
 * satisfies `isMoneyString`. Matches `centsToMoney` in
 * `payment/cash.handler.ts` and `dashboard.service.ts`.
 */
function centsToMoney(cents: number): MoneyString {
  if (cents <= 0) return MONEY_ZERO;
  const whole = Math.floor(cents / 100);
  const frac = cents % 100;
  if (frac === 0) return String(whole) as MoneyString;
  return `${whole}.${frac.toString().padStart(2, '0')}` as MoneyString;
}

/* ------------------------------------------------------------------ */
/* Local-time boundary helpers                                         */
/* ------------------------------------------------------------------ */

/** Strict `YYYY-MM-DD` matcher. Round-trip parse confirms calendar validity. */
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** Local-time start of the day containing `now` (00:00:00.000). */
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

/** Local-time end of the day containing `now` (23:59:59.999). */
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

/** Local-time first-day midnight of the calendar month containing `now`. */
function localStartOfMonth(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
}

/** Local-time end of the last day of the calendar month containing `now`. */
function localEndOfMonth(now: Date): Date {
  // Day 0 of the next month is the last day of this month.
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

/**
 * Local-time Monday of the ISO week containing `now`. JS `getDay()`
 * returns 0 for Sunday … 6 for Saturday, so we shift to Monday=0.
 */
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

/** Local-time Sunday end-of-day for the week containing `now`. */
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

/**
 * Parse an `IsoDate` (`YYYY-MM-DD`) and confirm calendar validity by
 * round-tripping through `toISOString().slice(0, 10)`. Returns the
 * `[year, monthIndex, day]` tuple so the caller can build the
 * boundary `Date`s in local time without involving UTC parsing.
 */
function parseIsoDateParts(
  input: unknown,
): { year: number; monthIndex: number; day: number } {
  if (typeof input !== 'string' || !ISO_DATE_REGEX.test(input)) {
    throw new ValidationError('period', 'Invalid date range');
  }
  const parsed = new Date(`${input}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    throw new ValidationError('period', 'Invalid date range');
  }
  if (parsed.toISOString().slice(0, 10) !== input) {
    throw new ValidationError('period', 'Invalid date range');
  }
  return {
    year: parsed.getUTCFullYear(),
    monthIndex: parsed.getUTCMonth(),
    day: parsed.getUTCDate(),
  };
}

/* ------------------------------------------------------------------ */
/* Period boundaries                                                   */
/* ------------------------------------------------------------------ */

/**
 * Compute the inclusive `[startAt, endAt]` local-time `Date` range
 * that matches `period` (Property 29). The returned range is suitable
 * for direct use as a Prisma `{ created_at: { gte, lte } }` filter
 * because Prisma converts JS `Date` values to UTC internally — the
 * comparison is between the two UTC epochs, which is identical to
 * comparing the original local-time instants.
 *
 * Throws `ValidationError("period", "Invalid date range")` for:
 *   - missing / non-object `period`,
 *   - unknown `kind`,
 *   - malformed / calendar-invalid `from` / `to` in `CUSTOM`,
 *   - `CUSTOM` with `from > to` (Req 16.4).
 */
function computeBookkeepingPeriodRange(
  period: PeriodInput,
  now: Date,
): { startAt: Date; endAt: Date } {
  if (period === null || typeof period !== 'object' || !('kind' in period)) {
    throw new ValidationError('period', 'Invalid date range');
  }

  switch (period.kind) {
    case PeriodKind.TODAY: {
      return { startAt: localStartOfDay(now), endAt: localEndOfDay(now) };
    }

    case PeriodKind.THIS_WEEK: {
      return { startAt: localStartOfWeek(now), endAt: localEndOfWeek(now) };
    }

    case PeriodKind.THIS_MONTH: {
      return { startAt: localStartOfMonth(now), endAt: localEndOfMonth(now) };
    }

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
        throw new ValidationError('period', 'Invalid date range');
      }
      return { startAt, endAt };
    }

    default: {
      // Unknown kind. The Zod schema (wired separately) is the
      // authoritative gate; this branch keeps the service total.
      throw new ValidationError('period', 'Invalid date range');
    }
  }
}

/* ------------------------------------------------------------------ */
/* Service                                                             */
/* ------------------------------------------------------------------ */

/**
 * Owner-only bookkeeping aggregator. Bound to the `bookkeeping.get`
 * IPC channel in `registerServices`. The constructor takes an
 * optional `clock` factory so tests can pin "now" to a deterministic
 * instant without monkey-patching `Date` (same convention as
 * `DashboardService`).
 */
export class BookkeepingService {
  public constructor(
    private readonly db: PrismaClient,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  /**
   * Compute the full bookkeeping payload for `period`. Issues a
   * small number of targeted Prisma queries (aggregates + group-bys
   * + a single `findMany` for `byMenu`) and returns canonical zero
   * values when the period contains no data (Req 15.6, 16.6).
   *
   * @throws ValidationError when `period.kind` is unknown or
   *   `CUSTOM` carries an invalid range (Req 16.4).
   */
  public async aggregate(
    input: IpcRequest<'bookkeeping.get'>,
  ): Promise<IpcResponse<'bookkeeping.get'>> {
    const now = this.clock();
    const { startAt, endAt } = computeBookkeepingPeriodRange(
      input.period,
      now,
    );

    /* ---- Run independent queries in parallel ---- */
    const [
      totalIncomeAggregate,
      cashIncomeAggregate,
      qrisIncomeAggregate,
      totalExpensesAggregate,
      expenseGroups,
      byMenuRows,
    ] = await Promise.all([
      // Total income across PAID Orders in the period (Req 15.1).
      this.db.order.aggregate({
        where: {
          status: OrderStatus.PAID,
          created_at: { gte: startAt, lte: endAt },
        },
        _sum: { final_price: true },
      }),

      // Cash income — same Orders restricted by payment_method
      // (Req 15.2). We filter on `Order.payment_method` rather than
      // joining `Payment` because v1 always writes both columns from
      // the same transaction (`pos.service.ts`); the two values are
      // never out of sync, and the aggregate is faster without a
      // join.
      this.db.order.aggregate({
        where: {
          status: OrderStatus.PAID,
          payment_method: PaymentMethod.CASH,
          created_at: { gte: startAt, lte: endAt },
        },
        _sum: { final_price: true },
      }),

      // QRIS income (Req 15.3).
      this.db.order.aggregate({
        where: {
          status: OrderStatus.PAID,
          payment_method: PaymentMethod.QRIS,
          created_at: { gte: startAt, lte: endAt },
        },
        _sum: { final_price: true },
      }),

      // Total expenses for the period. `Expense.date` is stored as a
      // UTC-midnight `Date`, but we filter against the same local-time
      // `[startAt, endAt]` window because every UTC midnight that
      // belongs to a local calendar day in the period falls inside
      // that local window. (Edge case: time zones west of UTC may
      // see a UTC-midnight `Date` that belongs to the *next* local
      // calendar day; for v1 we treat that as out-of-period to keep
      // a single comparison surface, matching the behaviour of
      // `dashboard.service.ts` for "this month" expenses.)
      this.db.expense.aggregate({
        where: { date: { gte: startAt, lte: endAt } },
        _sum: { amount: true },
      }),

      // Expenses grouped by category (Req 16.1). Categories with zero
      // expenses are absent from this array — Req 16.6 explicitly
      // says empty groupings are an empty list.
      this.db.expense.groupBy({
        by: ['category'],
        where: { date: { gte: startAt, lte: endAt } },
        _sum: { amount: true },
      }),

      // Per-menu sales for the period. We need both `quantity` and
      // `price_snapshot * quantity` totals; Prisma's `groupBy` cannot
      // express the multiplied sum directly, so we fetch the rows
      // and aggregate in JS. The relation filter restricts to PAID
      // Orders in the period (Req 15.5, 16.1). Each row carries the
      // snapshotted name + price (Property 6 — immutable post-sale)
      // so renamed / deleted MenuItems still aggregate by their
      // historical name.
      this.db.orderItem.findMany({
        where: {
          order: {
            status: OrderStatus.PAID,
            created_at: { gte: startAt, lte: endAt },
          },
        },
        select: {
          menu_name_snapshot: true,
          price_snapshot: true,
          quantity: true,
        },
      }),
    ]);

    /* ---- Money totals in integer cents ---- */
    const totalIncomeCents =
      totalIncomeAggregate._sum.final_price === null ||
      totalIncomeAggregate._sum.final_price === undefined
        ? 0
        : decimalToCents(
            totalIncomeAggregate._sum.final_price as unknown as {
              toString(): string;
            },
          );
    const cashIncomeCents =
      cashIncomeAggregate._sum.final_price === null ||
      cashIncomeAggregate._sum.final_price === undefined
        ? 0
        : decimalToCents(
            cashIncomeAggregate._sum.final_price as unknown as {
              toString(): string;
            },
          );
    const qrisIncomeCents =
      qrisIncomeAggregate._sum.final_price === null ||
      qrisIncomeAggregate._sum.final_price === undefined
        ? 0
        : decimalToCents(
            qrisIncomeAggregate._sum.final_price as unknown as {
              toString(): string;
            },
          );
    const totalExpensesCents =
      totalExpensesAggregate._sum.amount === null ||
      totalExpensesAggregate._sum.amount === undefined
        ? 0
        : decimalToCents(
            totalExpensesAggregate._sum.amount as unknown as {
              toString(): string;
            },
          );

    // Net profit may legitimately be negative (more expenses than
    // income). The contract types it as a `MoneyString` which is
    // non-negative — clamp to zero on the negative side. Same
    // convention as `dashboard.service.ts.monthNetProfit`.
    const netProfitCents = Math.max(totalIncomeCents - totalExpensesCents, 0);

    /* ---- Expenses by category (only non-zero buckets) ---- */
    const byCategory: Array<{
      category: ExpenseCategory;
      total: MoneyString;
    }> = [];
    for (const row of expenseGroups) {
      // `groupBy({ by: ['category'] })` returns the column as
      // `string` because it is modelled as a `String` column
      // (`prisma/schema.prisma`). Writers (Req 14.4) constrain the
      // value space to `EXPENSE_CATEGORY_VALUES`, so the cast is
      // safe.
      const category = row.category as ExpenseCategory;
      const cents =
        row._sum.amount === null || row._sum.amount === undefined
          ? 0
          : decimalToCents(
              row._sum.amount as unknown as { toString(): string },
            );
      if (cents > 0) {
        byCategory.push({ category, total: centsToMoney(cents) });
      }
    }

    /* ---- Per-menu sales (quantity + total) ---- */
    // Aggregate in JS because we need `sum(price_snapshot * quantity)`
    // which is not expressible in a single Prisma `groupBy`. The
    // bucket key is the snapshot name (Property 6) so renamed /
    // deleted MenuItems still aggregate by their historical name.
    interface MenuBucket {
      menuName: string;
      quantity: number;
      totalCents: number;
    }
    const byMenuMap = new Map<string, MenuBucket>();
    for (const row of byMenuRows) {
      const key = row.menu_name_snapshot;
      const priceCents = decimalToCents(
        row.price_snapshot as unknown as { toString(): string },
      );
      const lineCents = priceCents * row.quantity;
      const existing = byMenuMap.get(key);
      if (existing) {
        existing.quantity += row.quantity;
        existing.totalCents += lineCents;
      } else {
        byMenuMap.set(key, {
          menuName: key,
          quantity: row.quantity,
          totalCents: lineCents,
        });
      }
    }
    // Stable order: descending by total, then ascending by name so
    // the renderer's table is deterministic across runs (matches the
    // dashboard top-menu ordering convention).
    const byMenu = Array.from(byMenuMap.values())
      .sort((a, b) => {
        if (b.totalCents !== a.totalCents) return b.totalCents - a.totalCents;
        return a.menuName < b.menuName ? -1 : a.menuName > b.menuName ? 1 : 0;
      })
      .map((b) => ({
        menuName: b.menuName,
        quantity: b.quantity,
        total: centsToMoney(b.totalCents),
      }));

    /* ---- Assemble payload ---- */
    return {
      totals: {
        totalIncome: centsToMoney(totalIncomeCents),
        cashIncome: centsToMoney(cashIncomeCents),
        qrisIncome: centsToMoney(qrisIncomeCents),
        totalExpenses: centsToMoney(totalExpensesCents),
        netProfit: centsToMoney(netProfitCents),
      },
      byCategory,
      byMenu,
      period: {
        startAt: startAt.toISOString(),
        endAt: endAt.toISOString(),
      },
    };
  }
}
