/**
 * Dashboard_Service — Owner-only metrics + chart data (Req 19.4, 20;
 * design §Service Catalogue, §IPC Channel Contracts).
 *
 * Method surface mirrors the IPC channel in design §IPC Channel
 * Contracts:
 *
 *   - `get({})` → `dashboard.get` (Owner-only)
 *
 * Role surface (Req 20.6):
 *   - `dashboard.get` is `OWNER` in `ROLE_MATRIX`. Staff sessions are
 *     rejected at the IPC boundary with `PERMISSION` and never reach
 *     this service. The service therefore performs no role check.
 *
 * Aggregates (Req 20.1):
 *   - Today's total sales, transaction count, best-selling menu by
 *     `menu_name_snapshot`, the count of `STAFF` users with `active =
 *     true`, this month's income / expenses / net profit, and the
 *     next five upcoming `CafeEvent`s ordered by
 *     `(date ASC, created_at ASC)`.
 *
 * Charts (Req 20.3):
 *   - Daily sales over the 30 days ending today.
 *   - Weekly sales over the 12 weeks ending in the current week
 *     (Mon..Sun in local time, Property 29 boundaries).
 *   - Monthly sales over the 12 months ending in the current month.
 *   - Top five menu items by total quantity sold for the current
 *     month, grouped by `menu_name_snapshot`.
 *   - Total expenses grouped by `ExpenseCategory` for the current
 *     month.
 *
 * Status filter (Req 20.4):
 *   - Every Order-derived aggregate (today / month / charts /
 *     best-seller / top menu items) excludes Orders whose `status`
 *     is `CANCELLED` or `REFUNDED`. We achieve that by filtering on
 *     `status = PAID` because v1's status enum only has those three
 *     values (`shared/domain/enums.ts`).
 *
 * Best-seller null case (Req 20.5):
 *   - When no `PAID` Order exists for today, `todayBestSeller` is
 *     `null`. The Prisma `groupBy` returns an empty array in that
 *     case which we map to `null` directly.
 *
 * Upcoming events (Req 19.4):
 *   - Returns every `CafeEvent` with `date >= start-of-today (local)`,
 *     ordered by `(date ASC, created_at ASC)`, limited to 5. The
 *     local-time start-of-today is converted to UTC midnight for
 *     comparison because `CafeEvent.date` is stored as a UTC midnight
 *     `Date` (see `event.service.ts`).
 *
 * Time boundaries (Req 20.2):
 *   - "Today" is the local-time period from 00:00:00.000 to
 *     23:59:59.999 of the current calendar day.
 *   - "This month" is the local-time period from 00:00:00.000 of
 *     the first day to 23:59:59.999 of the last day of the current
 *     calendar month.
 *   - The 30-day daily window starts at local 00:00:00.000 of
 *     `today - 29 days` (29 prior days + today = 30 buckets).
 *   - The 12-week weekly window's earliest bucket is the Monday
 *     11 weeks before the current week's Monday (12 buckets).
 *   - The 12-month monthly window's earliest bucket is the first
 *     day of the month 11 months before the current month
 *     (12 buckets).
 *
 * Money handling:
 *   - Prisma `Decimal` columns are summed in integer cents to avoid
 *     IEEE-754 drift, then rendered back to a canonical
 *     `MoneyString` (`'0'` for zero, otherwise `'X'` or `'X.YY'`).
 *     Mirrors the helpers in `payment/cash.handler.ts` and
 *     `pos.service.ts`.
 *
 * Why this code does the bucketing in JS instead of SQL:
 * --------------------------------------------------------------------
 * SQLite (via Prisma) does not let us `groupBy` a derived
 * local-time calendar key cleanly because the database stores
 * timestamps in UTC and the bucket boundaries are local-time. We
 * therefore load the relevant `Order.created_at` / `final_price`
 * pairs once for the widest window (the 12-month chart), and bucket
 * them in JS for the 30-day, 12-week, and 12-month charts. The
 * `Order` table has an index on `created_at` so the load is a
 * range scan.
 *
 * @see design.md §Service Catalogue, §IPC Channel Contracts
 * @see Requirements 19.4, 20.1, 20.2, 20.3, 20.4, 20.5, 20.6
 */
import type { PrismaClient } from '@prisma/client';

import {
  EXPENSE_CATEGORY_VALUES,
  ExpenseCategory,
  OrderStatus,
  Role,
} from '@shared/domain/enums';
import {
  MONEY_ZERO,
  type MoneyString,
} from '@shared/domain/money';
import type { CafeEvent } from '@shared/domain/types';
import type { IpcResponse, IpcRequest } from '@shared/ipc/contracts';

/* ------------------------------------------------------------------ */
/* Money helpers (integer cents)                                       */
/* ------------------------------------------------------------------ */

/**
 * Parse a Prisma `Decimal`-toString output into integer cents. The
 * input is the canonical decimal string emitted by SQLite's
 * `Decimal` runtime — e.g. `'10'`, `'10.5'`, `'10.50'`. We accept
 * any of those forms because they all compare equal arithmetically.
 */
function decimalToCents(value: { toString(): string } | string): number {
  const raw = typeof value === 'string' ? value : value.toString();
  // Strip any trailing whitespace; Decimal.toString() does not emit
  // whitespace, but defensive parsing is cheap.
  const v = raw.trim();
  // Allow an optional leading minus only because expense / discount
  // math could produce a negative intermediate; the value range is
  // enforced upstream by `isMoneyString`.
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
 * `payment/cash.handler.ts`.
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

/**
 * Format a `Date` (read with local-time accessors) as `YYYY-MM-DD`
 * in the local time zone. Used to:
 *   - bucket orders by local calendar day for the 30-day chart;
 *   - emit a stable `IsoDate` key for the day / week / month chart
 *     points.
 */
function formatLocalIsoDate(d: Date): string {
  const y = d.getFullYear().toString().padStart(4, '0');
  const m = (d.getMonth() + 1).toString().padStart(2, '0');
  const day = d.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${day}`;
}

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

/** Local-time end of the calendar month containing `now`. */
function localEndOfMonth(now: Date): Date {
  // Day 0 of next month is the last day of this month.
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

/**
 * Convert the local calendar date of `d` (`YYYY-MM-DD` in local
 * time) into a UTC-midnight `Date`. Used to compare against
 * `CafeEvent.date`, which is persisted at UTC midnight by
 * `event.service.ts`.
 */
function toUtcMidnight(d: Date): Date {
  return new Date(
    Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0),
  );
}

/* ------------------------------------------------------------------ */
/* CafeEvent projection                                                */
/* ------------------------------------------------------------------ */

/** Shape returned by `prisma.cafeEvent.findMany`. */
interface CafeEventRow {
  id: string;
  title: string;
  date: Date;
  description: string | null;
  created_at: Date;
  updated_at: Date;
}

/**
 * Project a Prisma `CafeEvent` row to the renderer-facing shape.
 * Mirrors `mapEvent` in `event.service.ts` so the upcoming-events
 * panel and the Events page receive byte-identical projections.
 */
function mapEvent(row: CafeEventRow): CafeEvent {
  return {
    id: row.id,
    title: row.title,
    date: row.date.toISOString().slice(0, 10),
    description: row.description,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

/* ------------------------------------------------------------------ */
/* Service                                                             */
/* ------------------------------------------------------------------ */

/**
 * Owner-only dashboard aggregator. Bound to the `dashboard.get` IPC
 * channel in `registerServices`. The constructor takes an optional
 * `clock` factory so tests can pin "now" to a deterministic instant
 * without monkey-patching `Date`.
 */
export class DashboardService {
  public constructor(
    private readonly db: PrismaClient,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  /**
   * Build the full Dashboard payload. Issues a small number of
   * targeted Prisma queries (counts, sums, group-bys) plus one
   * range scan over `Order` rows in the 12-month window for the
   * day / week / month sales charts. Empty-result paths return
   * canonical zero values so the renderer's chart components can
   * render an axis without special-casing missing data.
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public async get(
    _input: IpcRequest<'dashboard.get'>,
  ): Promise<IpcResponse<'dashboard.get'>> {
    const now = this.clock();

    /* ---- Local-time boundaries ---- */
    const todayStart = localStartOfDay(now);
    const todayEnd = localEndOfDay(now);
    const monthStart = localStartOfMonth(now);
    const monthEnd = localEndOfMonth(now);

    // 30-day window: 29 prior days + today = 30 buckets.
    const dailyChartStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 29,
      0,
      0,
      0,
      0,
    );

    // 12-week window: this week's Monday minus 11 weeks.
    const currentWeekMonday = localStartOfWeek(now);
    const weeklyChartStart = new Date(
      currentWeekMonday.getFullYear(),
      currentWeekMonday.getMonth(),
      currentWeekMonday.getDate() - 7 * 11,
      0,
      0,
      0,
      0,
    );

    // 12-month window: first of (current month - 11).
    const monthlyChartStart = new Date(
      now.getFullYear(),
      now.getMonth() - 11,
      1,
      0,
      0,
      0,
      0,
    );

    // Earliest start across all order-derived windows (always the
    // 12-month start because it reaches furthest back). We use this
    // bound for the single range scan that powers the daily, weekly,
    // and monthly charts.
    const ordersScanStart = monthlyChartStart;

    /* ---- Run independent queries in parallel ---- */
    const [
      todayAggregate,
      todayBestSellerRows,
      monthIncomeAggregate,
      monthExpensesAggregate,
      activeStaffCount,
      upcomingEventRows,
      ordersInScanWindow,
      topMenuRows,
      monthExpenseGroups,
    ] = await Promise.all([
      // Today total sales + transaction count (Req 20.1, 20.2, 20.4).
      this.db.order.aggregate({
        where: {
          status: OrderStatus.PAID,
          created_at: { gte: todayStart, lte: todayEnd },
        },
        _sum: { final_price: true },
        _count: { _all: true },
      }),

      // Today best-seller (Req 20.1, 20.5). Empty result → null.
      this.db.orderItem.groupBy({
        by: ['menu_name_snapshot'],
        where: {
          order: {
            status: OrderStatus.PAID,
            created_at: { gte: todayStart, lte: todayEnd },
          },
        },
        _sum: { quantity: true },
        orderBy: [
          { _sum: { quantity: 'desc' } },
          { menu_name_snapshot: 'asc' },
        ],
        take: 1,
      }),

      // This month income (Req 20.1, 20.2, 20.4).
      this.db.order.aggregate({
        where: {
          status: OrderStatus.PAID,
          created_at: { gte: monthStart, lte: monthEnd },
        },
        _sum: { final_price: true },
      }),

      // This month expenses (Req 20.1).
      this.db.expense.aggregate({
        where: { date: { gte: monthStart, lte: monthEnd } },
        _sum: { amount: true },
      }),

      // Active staff count (Req 20.1).
      this.db.user.count({
        where: { role: Role.STAFF, active: true },
      }),

      // Upcoming events (Req 19.4, 20.1). `CafeEvent.date` is stored
      // at UTC midnight, so we compare against today's UTC-midnight
      // calendar equivalent so the event whose date *is* today is
      // included.
      this.db.cafeEvent.findMany({
        where: { date: { gte: toUtcMidnight(todayStart) } },
        orderBy: [{ date: 'asc' }, { created_at: 'asc' }],
        take: 5,
      }),

      // Orders in the widest sales-chart scan window (12-month
      // start..today end). Buckets are computed in JS below.
      this.db.order.findMany({
        where: {
          status: OrderStatus.PAID,
          created_at: { gte: ordersScanStart, lte: todayEnd },
        },
        select: { created_at: true, final_price: true },
      }),

      // Top 5 menu items by total quantity for the current month
      // (Req 20.3, 20.4). Grouped by `menu_name_snapshot` so renamed
      // / deleted MenuItems still aggregate correctly (Req 9.5).
      this.db.orderItem.groupBy({
        by: ['menu_name_snapshot'],
        where: {
          order: {
            status: OrderStatus.PAID,
            created_at: { gte: monthStart, lte: monthEnd },
          },
        },
        _sum: { quantity: true },
        orderBy: [
          { _sum: { quantity: 'desc' } },
          { menu_name_snapshot: 'asc' },
        ],
        take: 5,
      }),

      // Expenses grouped by category for the current month
      // (Req 20.3).
      this.db.expense.groupBy({
        by: ['category'],
        where: { date: { gte: monthStart, lte: monthEnd } },
        _sum: { amount: true },
      }),
    ]);

    /* ---- Today metrics ---- */
    const todayTotalSalesCents =
      todayAggregate._sum.final_price === null ||
      todayAggregate._sum.final_price === undefined
        ? 0
        : decimalToCents(todayAggregate._sum.final_price as unknown as {
            toString(): string;
          });
    const todayTransactionCount = todayAggregate._count._all;

    let todayBestSeller: { menuName: string; quantitySold: number } | null =
      null;
    const bestSellerRow = todayBestSellerRows[0];
    if (
      bestSellerRow &&
      bestSellerRow._sum.quantity !== null &&
      bestSellerRow._sum.quantity !== undefined &&
      bestSellerRow._sum.quantity > 0
    ) {
      todayBestSeller = {
        menuName: bestSellerRow.menu_name_snapshot,
        quantitySold: bestSellerRow._sum.quantity,
      };
    }

    /* ---- Month metrics ---- */
    const monthIncomeCents =
      monthIncomeAggregate._sum.final_price === null ||
      monthIncomeAggregate._sum.final_price === undefined
        ? 0
        : decimalToCents(monthIncomeAggregate._sum.final_price as unknown as {
            toString(): string;
          });
    const monthExpensesCents =
      monthExpensesAggregate._sum.amount === null ||
      monthExpensesAggregate._sum.amount === undefined
        ? 0
        : decimalToCents(monthExpensesAggregate._sum.amount as unknown as {
            toString(): string;
          });
    // Net profit may legitimately be negative (more expenses than
    // income). The contract types it as `MoneyString` which is
    // non-negative — clamp to zero on the negative side. The
    // bookkeeping channel exposes the signed value when it lands in
    // phase 6; the dashboard's monthly net profit follows the same
    // convention as the displayed metric.
    const monthNetProfitCents = Math.max(
      monthIncomeCents - monthExpensesCents,
      0,
    );

    /* ---- Charts: daily / weekly / monthly sales ---- */
    const dailyBucketCents = new Map<string, number>();
    const weeklyBucketCents = new Map<string, number>();
    const monthlyBucketCents = new Map<string, number>();

    for (const row of ordersInScanWindow) {
      const created = row.created_at;
      const cents = decimalToCents(
        row.final_price as unknown as { toString(): string },
      );

      // Daily bucket: only count rows in the 30-day window.
      if (
        created.getTime() >= dailyChartStart.getTime() &&
        created.getTime() <= todayEnd.getTime()
      ) {
        const key = formatLocalIsoDate(created);
        dailyBucketCents.set(key, (dailyBucketCents.get(key) ?? 0) + cents);
      }

      // Weekly bucket: only count rows in the 12-week window.
      if (
        created.getTime() >= weeklyChartStart.getTime() &&
        created.getTime() <= todayEnd.getTime()
      ) {
        const monday = localStartOfWeek(created);
        const key = formatLocalIsoDate(monday);
        weeklyBucketCents.set(key, (weeklyBucketCents.get(key) ?? 0) + cents);
      }

      // Monthly bucket: every row in the scan window contributes.
      const monthKey = `${created
        .getFullYear()
        .toString()
        .padStart(4, '0')}-${(created.getMonth() + 1)
        .toString()
        .padStart(2, '0')}-01`;
      monthlyBucketCents.set(
        monthKey,
        (monthlyBucketCents.get(monthKey) ?? 0) + cents,
      );
    }

    // Emit one bucket per calendar position so the renderer always
    // sees a continuous axis (zero-filled where no orders exist).
    const dailySales: Array<{ date: string; total: MoneyString }> = [];
    for (let i = 0; i < 30; i += 1) {
      const d = new Date(
        dailyChartStart.getFullYear(),
        dailyChartStart.getMonth(),
        dailyChartStart.getDate() + i,
        0,
        0,
        0,
        0,
      );
      const key = formatLocalIsoDate(d);
      const cents = dailyBucketCents.get(key) ?? 0;
      dailySales.push({ date: key, total: centsToMoney(cents) });
    }

    const weeklySales: Array<{ weekStart: string; total: MoneyString }> = [];
    for (let i = 0; i < 12; i += 1) {
      const d = new Date(
        weeklyChartStart.getFullYear(),
        weeklyChartStart.getMonth(),
        weeklyChartStart.getDate() + 7 * i,
        0,
        0,
        0,
        0,
      );
      const key = formatLocalIsoDate(d);
      const cents = weeklyBucketCents.get(key) ?? 0;
      weeklySales.push({ weekStart: key, total: centsToMoney(cents) });
    }

    const monthlySales: Array<{ month: string; total: MoneyString }> = [];
    for (let i = 0; i < 12; i += 1) {
      const d = new Date(
        monthlyChartStart.getFullYear(),
        monthlyChartStart.getMonth() + i,
        1,
        0,
        0,
        0,
        0,
      );
      const key = `${d.getFullYear().toString().padStart(4, '0')}-${(
        d.getMonth() + 1
      )
        .toString()
        .padStart(2, '0')}-01`;
      const cents = monthlyBucketCents.get(key) ?? 0;
      monthlySales.push({ month: key, total: centsToMoney(cents) });
    }

    /* ---- Charts: top menu items + expenses by category ---- */
    const topMenuItems = topMenuRows
      .filter(
        (r) => r._sum.quantity !== null && (r._sum.quantity ?? 0) > 0,
      )
      .map((r) => ({
        menuName: r.menu_name_snapshot,
        quantity: r._sum.quantity ?? 0,
      }));

    // Surface every `ExpenseCategory` (with zero when no expenses
    // exist for it) so the renderer's bar chart can lay out the
    // axis predictably. Categories with rows come from the Prisma
    // group-by; missing categories are filled with `'0'`.
    const expensesByCategoryMap = new Map<ExpenseCategory, number>();
    for (const row of monthExpenseGroups) {
      // Prisma groupBy `by: ['category']` returns the column as
      // `string` because we modelled it as a `String` column
      // (`prisma/schema.prisma`). The value space is constrained
      // to `EXPENSE_CATEGORY_VALUES` by the writer (Req 14.4).
      const category = row.category as ExpenseCategory;
      const cents =
        row._sum.amount === null || row._sum.amount === undefined
          ? 0
          : decimalToCents(row._sum.amount as unknown as {
              toString(): string;
            });
      expensesByCategoryMap.set(category, cents);
    }
    const expensesByCategory = EXPENSE_CATEGORY_VALUES.map((category) => ({
      category,
      total: centsToMoney(expensesByCategoryMap.get(category) ?? 0),
    }));

    /* ---- Assemble payload ---- */
    return {
      metrics: {
        todayTotalSales: centsToMoney(todayTotalSalesCents),
        todayTransactionCount,
        monthIncome: centsToMoney(monthIncomeCents),
        monthExpenses: centsToMoney(monthExpensesCents),
        monthNetProfit: centsToMoney(monthNetProfitCents),
        todayBestSeller,
        activeStaffCount,
        upcomingEvents: upcomingEventRows.map(mapEvent),
      },
      charts: {
        dailySales,
        weeklySales,
        monthlySales,
        topMenuItems,
        expensesByCategory,
      },
    };
  }
}
