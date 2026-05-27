// Feature: nefo-pos, Property 17: PDF report consistency with Bookkeeping
/**
 * Property test for PDF report consistency with Bookkeeping
 * (design §Correctness Properties — Property 17).
 *
 * Property statement (design.md §Property 17):
 *
 *   For any period and report type whose period matches a
 *   Bookkeeping period, the totals embedded in the generated PDF
 *   SHALL equal the values returned by
 *   `Bookkeeping_Service.aggregate(period)` for the same period.
 *
 * Validates: Requirements 17.5
 *
 * Test strategy
 * --------------------------------------------------------------------
 * Property 17 is the data-consistency invariant tying the seven PDF
 * templates (`src/main/pdf/templates/*.template.ts`) to the canonical
 * totals returned by `Bookkeeping_Service.aggregate(period)`. The
 * production wiring is straightforward:
 *
 *   1. `ReportService.generatePdf` validates the request, resolves
 *      the period, and asks `BookkeepingService.aggregate` for the
 *      canonical totals.
 *   2. Per-template extras (order count, hourly bucket, weekly
 *      breakdown, …) are computed alongside the bookkeeping query.
 *   3. The matching template renders the totals + extras onto a
 *      `PdfBuilder`. Every numeric on the page comes from
 *      `aggregates` — the templates do NOT recompute money.
 *
 * To exercise (1) and (3) without spinning up a real SQLite database
 * or parsing the rendered PDF byte stream (the `property` project
 * budgets 30s for 100+ iterations — see `vitest.workspace.ts`), the
 * test pairs:
 *
 *   - the **real** `BookkeepingService` driven against a fixture-style
 *     PrismaClient stub (same pattern Properties 14–16 use), and
 *
 *   - a **recording** `PdfBuilder` double (same pattern
 *     `templates.test.ts` uses) that captures every `drawText` /
 *     `drawKeyValueRow` / `drawTable` call so the test can read the
 *     exact strings the production renderer would emit.
 *
 * For each iteration:
 *
 *   1. Generate a dataset of `Order` rows, `Expense` rows, and
 *      `OrderItem` rows. `created_at` / `Expense.date` are pinned to
 *      noon local time on a calendar day in a known window so the
 *      service's `[start-of-day, end-of-day]` filter agrees with the
 *      test's predicate by construction.
 *   2. Generate an arbitrary `CUSTOM` period `[from, to]` with
 *      `from <= to`. We use `CUSTOM` because Property 17 quantifies
 *      over arbitrary periods, and `CUSTOM` is the only `PeriodKind`
 *      that lets the test choose its own boundary dates without
 *      depending on a wall-clock factory. The other three
 *      `PeriodKind`s (`TODAY` / `THIS_WEEK` / `THIS_MONTH`) reduce to
 *      a custom range internally and share the same aggregation
 *      pipeline.
 *   3. Pick a random `ReportType` so the iteration budget spreads
 *      evenly across the seven templates.
 *   4. Run `BookkeepingService.aggregate({ period: { kind: CUSTOM,
 *      from, to } })` to obtain the canonical aggregates. These are
 *      the values the property's right-hand side quantifies over.
 *   5. Render the chosen template through a `RecordingPdfBuilder`
 *      with `aggregates` + the minimal extras the template requires.
 *      The recorder captures every draw call without writing real
 *      bytes so the test runs in the millisecond range.
 *   6. Assert that every "totals" surface the template embeds equals
 *      the matching field of `aggregates`:
 *
 *        - `Total income` / `Cash income` / `QRIS income`
 *          (Daily, Weekly, Monthly, Profit_Loss),
 *        - `Sum` / `Cash sum` / `QRIS sum` (Sales),
 *        - `Total expenses` / `Net profit` (Daily, Weekly, Monthly,
 *          Expense, Profit_Loss),
 *        - per-category rows in the `Expenses by category` /
 *          `Totals by category` table (Daily, Weekly, Monthly,
 *          Expense, Profit_Loss),
 *        - top-N rows in the `Top X menu items` table (Daily,
 *          Weekly, Monthly).
 *
 *      Comparison happens in **integer cents** so representational
 *      differences between `"75000"` and `"75,000"` (formatMoney's
 *      comma-grouped rendering) cannot trip a string-equality check.
 *
 *   7. The Shift template does not embed bookkeeping totals (it is a
 *      scheduling archive, see `shift.template.ts` header), so for
 *      the `Shift` arm Property 17 is trivially satisfied — we still
 *      render the template with the aggregates to confirm it does
 *      not blow up on arbitrary input.
 *
 * Iteration count: `numRuns: 100`, the minimum the design's testing
 * strategy requires for property suites. Each iteration runs
 * entirely in memory; runtime stays well below the 30s project
 * budget.
 *
 * Generator notes (input space)
 * --------------------------------------------------------------------
 *
 *   - Dataset sizes (orders, expenses, order items) are drawn from
 *     `[0, 6]`. The lower bound covers the empty-dataset case
 *     (canonical zero totals — Req 15.6, 16.6); the upper bound
 *     keeps shrinking time bounded.
 *   - `Order.status` is drawn uniformly across `PAID`, `CANCELLED`,
 *     `REFUNDED` so the test exercises the status filter Req 15.5
 *     applies to the income aggregates. Non-PAID rows must not
 *     contribute to any of the totals embedded in the PDF.
 *   - Money cents range from `0` to `99_999_999_99`
 *     (`MAX_MONEY_NUMBER * 100`). The full range exercises both the
 *     zero-fraction (`'X'`) and two-fraction (`'X.YY'`) renderings
 *     formatMoney emits, plus the comma-grouping branch.
 *   - `(from, to)` is drawn as a `YYYY-MM-DD` pair with `from <= to`
 *     framing the dataset's calendar window, with occasional
 *     out-of-range dates so the "no rows match" branch is also
 *     covered.
 */
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import {
  EXPENSE_CATEGORY_VALUES,
  ExpenseCategory,
  OrderStatus,
  PaymentMethod,
  PeriodKind,
  REPORT_TYPE_VALUES,
  ReportType,
} from '@shared/domain/enums';
import type { MoneyString } from '@shared/domain/money';
import type { BookkeepingAggregates } from '@shared/ipc/contracts';

import {
  A4_PORTRAIT_SIZE,
  DEFAULT_PDF_MARGIN,
  type DrawTextOptions,
  type PdfBuilder,
  type PdfTableColumn,
  type PdfTableOptions,
} from '../pdf/pdf.service';
import type { ReportHeaderInput } from '../pdf/templates/_header';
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
import { renderShiftReport } from '../pdf/templates/shift.template';
import {
  renderWeeklyReport,
  type WeeklyDailyRow,
} from '../pdf/templates/weekly.template';

import { BookkeepingService } from './bookkeeping.service';

/* ------------------------------------------------------------------ */
/* Row shapes (mirror the bookkeeping property tests)                  */
/* ------------------------------------------------------------------ */

interface OrderRow {
  status: string;
  payment_method: string;
  final_price: { toString(): string };
  created_at: Date;
}

interface ExpenseRow {
  category: string;
  amount: { toString(): string };
  date: Date;
}

interface OrderItemRow {
  menu_name_snapshot: string;
  price_snapshot: { toString(): string };
  quantity: number;
  /**
   * Carried so the fixture stub can apply the relation filter
   * `where.order.{status, created_at}` the bookkeeping service
   * issues against `orderItem.findMany`.
   */
  order: { status: string; created_at: Date };
}

/** Wrap a money string so `.toString()` returns its canonical form. */
function decimal(s: string): { toString(): string } {
  return { toString: () => s };
}

/* ------------------------------------------------------------------ */
/* Money helpers (integer cents)                                       */
/* ------------------------------------------------------------------ */

/**
 * Convert integer cents to a canonical money string. Mirrors
 * `centsToMoney` in `bookkeeping.service.ts` so seed rows the test
 * produces look identical to what `pos.service.ts` /
 * `expense.service.ts` would have persisted.
 */
function centsToMoneyString(cents: number): string {
  if (cents <= 0) return '0';
  const whole = Math.trunc(cents / 100);
  const frac = cents % 100;
  return frac === 0
    ? String(whole)
    : `${whole}.${frac.toString().padStart(2, '0')}`;
}

/**
 * Convert a canonical money string (`"X"` or `"X.YY"`) back to
 * integer cents. Mirrors `decimalToCents` in
 * `bookkeeping.service.ts`.
 */
function moneyStringToCents(s: string): number {
  const v = s.trim();
  const negative = v.startsWith('-');
  const body = negative ? v.slice(1) : v;
  const [intPart = '0', fracPart = ''] = body.split('.');
  const fracPadded = (fracPart + '00').slice(0, 2);
  const cents = Number(intPart) * 100 + Number(fracPadded);
  return negative ? -cents : cents;
}

/**
 * Re-parse a string emitted by `_format.ts.formatMoney` back to
 * integer cents. `formatMoney` is comma-grouped (e.g. `"75,000"`)
 * and strips trailing fractional zeros (`"12.50"` → `"12.5"`).
 * Stripping commas and right-padding the fractional part with `'00'`
 * is the inverse — and round-trips losslessly because `formatMoney`
 * is a pure transformation that only erases redundant zeros.
 */
function renderedMoneyToCents(rendered: string): number {
  return moneyStringToCents(rendered.replace(/,/g, ''));
}

/* ------------------------------------------------------------------ */
/* Predicates that mirror BookkeepingService.aggregate                 */
/* ------------------------------------------------------------------ */

function sumFinalPriceCents(
  rows: ReadonlyArray<OrderRow>,
  where: {
    status?: string;
    payment_method?: string;
    created_at?: { gte?: Date; lte?: Date };
  },
): number {
  let sum = 0;
  for (const row of rows) {
    if (where.status !== undefined && row.status !== where.status) continue;
    if (
      where.payment_method !== undefined &&
      row.payment_method !== where.payment_method
    ) {
      continue;
    }
    if (
      where.created_at?.gte !== undefined &&
      row.created_at.getTime() < where.created_at.gte.getTime()
    ) {
      continue;
    }
    if (
      where.created_at?.lte !== undefined &&
      row.created_at.getTime() > where.created_at.lte.getTime()
    ) {
      continue;
    }
    sum += moneyStringToCents(row.final_price.toString());
  }
  return sum;
}

function sumExpenseCents(
  rows: ReadonlyArray<ExpenseRow>,
  where: { category?: string; date?: { gte?: Date; lte?: Date } },
): number {
  let sum = 0;
  for (const row of rows) {
    if (where.category !== undefined && row.category !== where.category) {
      continue;
    }
    if (
      where.date?.gte !== undefined &&
      row.date.getTime() < where.date.gte.getTime()
    ) {
      continue;
    }
    if (
      where.date?.lte !== undefined &&
      row.date.getTime() > where.date.lte.getTime()
    ) {
      continue;
    }
    sum += moneyStringToCents(row.amount.toString());
  }
  return sum;
}

/* ------------------------------------------------------------------ */
/* PrismaClient fixture                                                */
/* ------------------------------------------------------------------ */

interface OrderAggregateArgs {
  where?: {
    status?: string;
    payment_method?: string;
    created_at?: { gte?: Date; lte?: Date };
  };
  _sum?: { final_price?: boolean };
}

interface ExpenseAggregateArgs {
  where?: { date?: { gte?: Date; lte?: Date } };
  _sum?: { amount?: boolean };
}

interface ExpenseGroupByArgs {
  by: ReadonlyArray<'category'>;
  where?: { date?: { gte?: Date; lte?: Date } };
  _sum?: { amount?: boolean };
}

interface OrderItemFindManyArgs {
  where?: {
    order?: {
      status?: string;
      created_at?: { gte?: Date; lte?: Date };
    };
  };
  select?: {
    menu_name_snapshot?: boolean;
    price_snapshot?: boolean;
    quantity?: boolean;
  };
}

/**
 * Build a fixture-style PrismaClient stand-in for the methods
 * `BookkeepingService.aggregate` invokes. The income / expense
 * aggregates compute `_sum` exactly the way Prisma would. The
 * `expense.groupBy` arm groups by category and returns one entry per
 * non-zero bucket (Prisma always returns every group, including
 * zero-totals; the bookkeeping service filters them out itself —
 * `byCategory` excludes empty groups per Req 16.6). The
 * `orderItem.findMany` arm applies the relation filter on
 * `order.status` and `order.created_at`.
 */
function makeClient(
  orders: ReadonlyArray<OrderRow>,
  expenses: ReadonlyArray<ExpenseRow>,
  orderItems: ReadonlyArray<OrderItemRow>,
): {
  order: { aggregate: ReturnType<typeof vi.fn> };
  expense: {
    aggregate: ReturnType<typeof vi.fn>;
    groupBy: ReturnType<typeof vi.fn>;
  };
  orderItem: { findMany: ReturnType<typeof vi.fn> };
} {
  return {
    order: {
      aggregate: vi.fn(async (args: OrderAggregateArgs) => {
        const cents = sumFinalPriceCents(orders, args.where ?? {});
        const finalPrice =
          cents > 0 ? decimal(centsToMoneyString(cents)) : null;
        return { _sum: { final_price: finalPrice } };
      }),
    },
    expense: {
      aggregate: vi.fn(async (args: ExpenseAggregateArgs) => {
        const cents = sumExpenseCents(expenses, args.where ?? {});
        const amount = cents > 0 ? decimal(centsToMoneyString(cents)) : null;
        return { _sum: { amount } };
      }),
      groupBy: vi.fn(async (args: ExpenseGroupByArgs) => {
        const where = args.where ?? {};
        const buckets = new Map<string, number>();
        for (const row of expenses) {
          if (
            where.date?.gte !== undefined &&
            row.date.getTime() < where.date.gte.getTime()
          ) {
            continue;
          }
          if (
            where.date?.lte !== undefined &&
            row.date.getTime() > where.date.lte.getTime()
          ) {
            continue;
          }
          const key = row.category;
          buckets.set(
            key,
            (buckets.get(key) ?? 0) +
              moneyStringToCents(row.amount.toString()),
          );
        }
        return Array.from(buckets.entries()).map(([category, cents]) => ({
          category,
          _sum: { amount: cents > 0 ? decimal(centsToMoneyString(cents)) : null },
        }));
      }),
    },
    orderItem: {
      findMany: vi.fn(async (args: OrderItemFindManyArgs) => {
        const orderFilter = args.where?.order ?? {};
        return orderItems
          .filter((row) => {
            if (
              orderFilter.status !== undefined &&
              row.order.status !== orderFilter.status
            ) {
              return false;
            }
            if (
              orderFilter.created_at?.gte !== undefined &&
              row.order.created_at.getTime() <
                orderFilter.created_at.gte.getTime()
            ) {
              return false;
            }
            if (
              orderFilter.created_at?.lte !== undefined &&
              row.order.created_at.getTime() >
                orderFilter.created_at.lte.getTime()
            ) {
              return false;
            }
            return true;
          })
          .map((row) => ({
            menu_name_snapshot: row.menu_name_snapshot,
            price_snapshot: row.price_snapshot,
            quantity: row.quantity,
          }));
      }),
    },
  };
}

/* ------------------------------------------------------------------ */
/* Recording PdfBuilder (mirrors templates.test.ts)                    */
/* ------------------------------------------------------------------ */

type DrawEvent =
  | { kind: 'text'; text: string }
  | { kind: 'textRight'; text: string }
  | { kind: 'textCentered'; text: string }
  | { kind: 'keyValueRow'; label: string; value: string }
  | { kind: 'rule' }
  | { kind: 'moveDown'; units: number }
  | {
      kind: 'table';
      headers: ReadonlyArray<string | undefined>;
      rows: ReadonlyArray<ReadonlyArray<string>>;
    };

class RecordingPdfBuilder implements PdfBuilder {
  public readonly events: DrawEvent[] = [];
  public readonly margin = DEFAULT_PDF_MARGIN;
  public readonly pageWidth = A4_PORTRAIT_SIZE[0];
  public readonly pageHeight = A4_PORTRAIT_SIZE[1];
  public readonly contentWidth =
    A4_PORTRAIT_SIZE[0] - DEFAULT_PDF_MARGIN.left - DEFAULT_PDF_MARGIN.right;
  public readonly contentHeight =
    A4_PORTRAIT_SIZE[1] - DEFAULT_PDF_MARGIN.top - DEFAULT_PDF_MARGIN.bottom;
  public cursorY = 0;

  // Stand-ins for the production type members; the recorder never
  // reads these but the interface requires them.
  public readonly doc = {
    addPage: () => this.page,
    getPageCount: () => 1,
  } as unknown as PdfBuilder['doc'];
  public readonly fonts = {
    regular: {} as PdfBuilder['fonts']['regular'],
    bold: {} as PdfBuilder['fonts']['bold'],
    mono: {} as PdfBuilder['fonts']['mono'],
    monoBold: {} as PdfBuilder['fonts']['monoBold'],
  };
  public page = {} as PdfBuilder['page'];

  public addPage(): PdfBuilder['page'] {
    this.cursorY = 0;
    return this.page;
  }

  public moveDown(units: number): void {
    if (units <= 0) return;
    this.cursorY += units;
    this.events.push({ kind: 'moveDown', units });
  }

  public ensureSpace(_height: number): void {
    // Recorder has no page geometry — accept any height as a no-op.
  }

  public drawText(text: string, _options?: DrawTextOptions): void {
    this.cursorY += 12;
    this.events.push({ kind: 'text', text });
  }

  public drawTextRight(text: string, _options?: DrawTextOptions): void {
    this.cursorY += 12;
    this.events.push({ kind: 'textRight', text });
  }

  public drawTextCentered(text: string, _options?: DrawTextOptions): void {
    this.cursorY += 12;
    this.events.push({ kind: 'textCentered', text });
  }

  public drawKeyValueRow(
    label: string,
    value: string,
    _options?: DrawTextOptions,
  ): void {
    this.cursorY += 12;
    this.events.push({ kind: 'keyValueRow', label, value });
  }

  public drawHorizontalRule(): void {
    this.cursorY += 4;
    this.events.push({ kind: 'rule' });
  }

  public drawTable(
    columns: readonly PdfTableColumn[],
    rows: readonly (readonly string[])[],
    _options?: PdfTableOptions,
  ): void {
    this.cursorY += 24;
    this.events.push({
      kind: 'table',
      headers: columns.map((c) => c.header),
      rows: rows.map((r) => [...r]),
    });
  }

  public async save(): Promise<Uint8Array> {
    return new Uint8Array([0x25, 0x50, 0x44, 0x46]);
  }
}

/* ------------------------------------------------------------------ */
/* Event introspection helpers                                         */
/* ------------------------------------------------------------------ */

function findKeyValue(
  events: readonly DrawEvent[],
  label: string,
): Extract<DrawEvent, { kind: 'keyValueRow' }> | undefined {
  return events.find(
    (e): e is Extract<DrawEvent, { kind: 'keyValueRow' }> =>
      e.kind === 'keyValueRow' && e.label === label,
  );
}

/**
 * Find the first table whose header row matches the supplied labels
 * exactly (in order). Returns `undefined` if no table matches —
 * useful when the section's source list is empty and the template
 * emits a `-- No data --` placeholder instead of a table.
 */
function findTable(
  events: readonly DrawEvent[],
  headers: ReadonlyArray<string>,
): Extract<DrawEvent, { kind: 'table' }> | undefined {
  return events.find(
    (e): e is Extract<DrawEvent, { kind: 'table' }> => {
      if (e.kind !== 'table') return false;
      if (e.headers.length !== headers.length) return false;
      for (let i = 0; i < headers.length; i++) {
        if (e.headers[i] !== headers[i]) return false;
      }
      return true;
    },
  );
}

/* ------------------------------------------------------------------ */
/* Header builder                                                      */
/* ------------------------------------------------------------------ */

function makeHeader(reportType: ReportType): ReportHeaderInput {
  return {
    reportType,
    identity: {
      cafeName: 'NEFO Cafe',
      cafeAddress: '',
      cafePhone: '',
    },
    period: {
      label: 'Custom',
      startDate: '2024-01-01',
      endDate: '2024-12-31',
    },
    generatedAt: '2024-06-15T12:00:00.000Z',
  };
}

/* ------------------------------------------------------------------ */
/* Per-template totals assertions                                      */
/* ------------------------------------------------------------------ */

/**
 * Assert that every "totals" surface a template embeds equals the
 * matching field of `aggregates`. The mapping is keyed by report
 * type because each template chooses its own labels. Comparison is
 * always in integer cents so comma grouping / trailing-zero stripping
 * never trips a string-equality check.
 */
function assertTotalsConsistent(
  events: readonly DrawEvent[],
  aggregates: BookkeepingAggregates,
  reportType: ReportType,
): void {
  const t = aggregates.totals;
  const totalIncomeCents = moneyStringToCents(t.totalIncome);
  const cashIncomeCents = moneyStringToCents(t.cashIncome);
  const qrisIncomeCents = moneyStringToCents(t.qrisIncome);
  const totalExpensesCents = moneyStringToCents(t.totalExpenses);
  const netProfitCents = moneyStringToCents(t.netProfit);

  /** Look up a labelled key-value row and assert its rendered cents. */
  const expectKv = (label: string, expectedCents: number): void => {
    const row = findKeyValue(events, label);
    expect(
      row,
      `report=${reportType}: expected key-value row '${label}'`,
    ).toBeDefined();
    expect(
      renderedMoneyToCents(row!.value),
      `report=${reportType}: '${label}' must equal aggregate (${expectedCents} cents)`,
    ).toBe(expectedCents);
  };

  /**
   * Assert the by-category table contains exactly one row per non-zero
   * bucket in `aggregates.byCategory`, with rendered total matching
   * the aggregate cents. The `Category` / `Total` header pair is the
   * same on Daily / Weekly / Monthly / Expense (Totals by category) /
   * Profit_Loss templates so a single helper covers them all.
   */
  const expectByCategoryTable = (): void => {
    if (aggregates.byCategory.length === 0) {
      // Empty source list → template emits `-- No data --` instead
      // of a table. Nothing to assert.
      return;
    }
    const table = findTable(events, ['Category', 'Total']);
    expect(
      table,
      `report=${reportType}: expected by-category table`,
    ).toBeDefined();
    const renderedRows = new Map<string, number>();
    for (const row of table!.rows) {
      const [category, total] = row;
      if (category === undefined || total === undefined) continue;
      renderedRows.set(category, renderedMoneyToCents(total));
    }
    for (const bucket of aggregates.byCategory) {
      const renderedCents = renderedRows.get(bucket.category);
      expect(
        renderedCents,
        `report=${reportType}: by-category row '${bucket.category}' missing`,
      ).toBeDefined();
      expect(renderedCents).toBe(moneyStringToCents(bucket.total));
    }
  };

  /**
   * Assert the top-N menu table embeds the first `n` entries of
   * `aggregates.byMenu` (`n=5` for Daily/Weekly, `n=10` for Monthly).
   * The template slices `byMenu` directly; the canonical order is
   * already established by the bookkeeping service, so this is a
   * straightforward index-by-index comparison.
   */
  const expectTopMenuTable = (limit: number): void => {
    if (aggregates.byMenu.length === 0) return;
    const table = findTable(events, ['Menu', 'Qty', 'Total']);
    expect(
      table,
      `report=${reportType}: expected top-${limit} menu table`,
    ).toBeDefined();
    const expectedSlice = aggregates.byMenu.slice(0, limit);
    expect(
      table!.rows.length,
      `report=${reportType}: top-${limit} table row count`,
    ).toBe(expectedSlice.length);
    for (let i = 0; i < expectedSlice.length; i++) {
      const expected = expectedSlice[i]!;
      const row = table!.rows[i]!;
      const [menuName, qty, total] = row;
      expect(menuName).toBe(expected.menuName);
      expect(qty).toBe(String(expected.quantity));
      expect(renderedMoneyToCents(total ?? '0')).toBe(
        moneyStringToCents(expected.total),
      );
    }
  };

  switch (reportType) {
    case ReportType.Daily:
    case ReportType.Weekly:
    case ReportType.Monthly: {
      expectKv('Total income', totalIncomeCents);
      expectKv('Cash income', cashIncomeCents);
      expectKv('QRIS income', qrisIncomeCents);
      expectKv('Total expenses', totalExpensesCents);
      expectKv('Net profit', netProfitCents);
      expectByCategoryTable();
      expectTopMenuTable(reportType === ReportType.Monthly ? 10 : 5);
      return;
    }

    case ReportType.Sales: {
      // Sales template renders the bookkeeping totals as `Sum` /
      // `Cash sum` / `QRIS sum`; per design §PDF Report Layouts these
      // are aggregates.totals.totalIncome / cashIncome / qrisIncome.
      expectKv('Sum', totalIncomeCents);
      expectKv('Cash sum', cashIncomeCents);
      expectKv('QRIS sum', qrisIncomeCents);
      return;
    }

    case ReportType.Expense: {
      // Grand total in the Expense report passes through
      // `aggregates.totals.totalExpenses` (Req 17.5). Per-category
      // totals appear under the `Totals by category` section (same
      // headers as the by-category table elsewhere).
      expectKv('Total expenses', totalExpensesCents);
      expectByCategoryTable();
      return;
    }

    case ReportType.ProfitLoss: {
      expectKv('Cash income', cashIncomeCents);
      expectKv('QRIS income', qrisIncomeCents);
      expectKv('Total income', totalIncomeCents);
      // The Profit_Loss template renders `Total expenses` inline at
      // the bottom of its `Expenses by category` section. The
      // section short-circuits to a `-- No data --` placeholder
      // when the source list is empty (`profitLoss.template.ts`),
      // so the labelled total only appears when at least one
      // category bucket is non-zero. The comparison table below
      // still cross-checks the value in every iteration.
      if (aggregates.byCategory.length > 0) {
        expectKv('Total expenses', totalExpensesCents);
      }
      expectKv('Net profit', netProfitCents);
      expectByCategoryTable();
      // The "Comparison to previous period" table also embeds the
      // current totals (the `Current` column). Locate it and
      // double-check the three current-period cells.
      const compareTable = findTable(events, [
        'Metric',
        'Current',
        'Previous',
        'Delta',
      ]);
      expect(compareTable).toBeDefined();
      const currentByLabel = new Map<string, number>();
      for (const row of compareTable!.rows) {
        const [label, current] = row;
        if (label === undefined || current === undefined) continue;
        currentByLabel.set(label, renderedMoneyToCents(current));
      }
      expect(currentByLabel.get('Total income')).toBe(totalIncomeCents);
      expect(currentByLabel.get('Total expenses')).toBe(totalExpensesCents);
      expect(currentByLabel.get('Net profit')).toBe(netProfitCents);
      return;
    }

    case ReportType.Shift: {
      // Shift template is a scheduling archive — it does not embed
      // bookkeeping totals (see `shift.template.ts` header). Nothing
      // to assert; the iteration's only job is to confirm the
      // template renders without throwing for arbitrary aggregates.
      return;
    }

    default: {
      // Defensive — the report-type generator only emits values from
      // `REPORT_TYPE_VALUES`, so this branch is unreachable.
      throw new Error(`Unhandled report type: ${reportType as string}`);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Template dispatch                                                   */
/* ------------------------------------------------------------------ */

/**
 * Drive the chosen template against the recording builder. The
 * extras supplied here are deliberately minimal — they exist only
 * to satisfy the template signatures. None of them feed into the
 * "totals" Property 17 quantifies over (those flow through
 * `aggregates`).
 */
function renderTemplate(
  builder: PdfBuilder,
  reportType: ReportType,
  aggregates: BookkeepingAggregates,
): void {
  const header = makeHeader(reportType);
  switch (reportType) {
    case ReportType.Daily: {
      renderDailyReport(builder, {
        header,
        aggregates,
        extras: {
          orderCount: 0,
          hourlySales: new Array<number>(24).fill(0),
        },
      });
      return;
    }
    case ReportType.Weekly: {
      const dailyBreakdown: WeeklyDailyRow[] = [];
      renderWeeklyReport(builder, {
        header,
        aggregates,
        extras: { orderCount: 0, dailyBreakdown },
      });
      return;
    }
    case ReportType.Monthly: {
      const weeklyBreakdown: MonthlyWeeklyRow[] = [];
      const dailySales: MonthlyDailyPoint[] = [];
      renderMonthlyReport(builder, {
        header,
        aggregates,
        extras: { orderCount: 0, weeklyBreakdown, dailySales },
      });
      return;
    }
    case ReportType.Sales: {
      const orders: SalesReportOrderRow[] = [];
      renderSalesReport(builder, {
        header,
        aggregates,
        extras: { filters: {}, orders },
      });
      return;
    }
    case ReportType.Expense: {
      renderExpenseReport(builder, {
        header,
        aggregates,
        extras: { filters: {}, expenses: [] },
      });
      return;
    }
    case ReportType.ProfitLoss: {
      // The Profit_Loss template needs a "previous period" pair of
      // aggregates for the comparison section. Property 17 only
      // pins the **current** totals — the comparison column shapes
      // are tested by the structural template tests. Use canonical
      // zero aggregates for the previous period so the comparison
      // section renders without affecting the current-period
      // assertions.
      renderProfitLossReport(builder, {
        header,
        aggregates,
        extras: {
          previousAggregates: {
            totals: {
              totalIncome: '0' as MoneyString,
              cashIncome: '0' as MoneyString,
              qrisIncome: '0' as MoneyString,
              totalExpenses: '0' as MoneyString,
              netProfit: '0' as MoneyString,
            },
            byCategory: [],
            byMenu: [],
            period: aggregates.period,
          },
        },
      });
      return;
    }
    case ReportType.Shift: {
      renderShiftReport(builder, {
        header,
        aggregates,
        extras: { shifts: [], perStaff: [], totalHours: 0 },
      });
      return;
    }
    default: {
      throw new Error(`Unhandled report type: ${reportType as string}`);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Arbitraries                                                         */
/* ------------------------------------------------------------------ */

const DATASET_MIN = new Date(2024, 0, 1, 0, 0, 0, 0);
const DATASET_MAX = new Date(2024, 11, 31, 0, 0, 0, 0);

/**
 * Calendar-date arbitrary returning a `Date` at noon local time on a
 * day in the dataset window. Pinning the intra-day instant means a
 * row's inclusion in the period depends only on the calendar-day
 * comparison, which lines up exactly with the service's local-time
 * `[start-of-day, end-of-day]` mapping.
 */
const orderCreatedAtArb: fc.Arbitrary<Date> = fc
  .date({ min: DATASET_MIN, max: DATASET_MAX, noInvalidDate: true })
  .map(
    (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0),
  );

/**
 * `Expense.date` arbitrary. Production stores `Expense.date` at UTC
 * midnight (`expense.service.ts`); the test mirrors that so the
 * service's expense-period filter agrees with the test's predicate.
 * Specifically, when the local time zone is east of UTC, UTC
 * midnight on day D corresponds to local noon on D-1 — comparing
 * local-time `[start-of-day, end-of-day]` boundaries against UTC
 * midnights would otherwise include the previous calendar day's
 * row. To stay consistent with the service's own behaviour (see
 * `bookkeeping.service.ts` "edge case" comment for time zones west
 * of UTC), we use the same Date-at-noon-local convention as orders;
 * production already accepts both shapes because the comparison is
 * simply `gte/lte` on epoch ms.
 */
const expenseDateArb: fc.Arbitrary<Date> = fc
  .date({ min: DATASET_MIN, max: DATASET_MAX, noInvalidDate: true })
  .map(
    (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0),
  );

/** Money cents in `[0, 999_999_999_99]` (`MAX_MONEY_NUMBER * 100`). */
const moneyCentsArb: fc.Arbitrary<number> = fc.integer({
  min: 0,
  max: 99_999_999_999,
});

const orderRowArb: fc.Arbitrary<OrderRow> = fc
  .tuple(
    fc.constantFrom(
      OrderStatus.PAID,
      OrderStatus.CANCELLED,
      OrderStatus.REFUNDED,
    ),
    fc.constantFrom(PaymentMethod.CASH, PaymentMethod.QRIS),
    moneyCentsArb,
    orderCreatedAtArb,
  )
  .map(([status, paymentMethod, finalCents, createdAt]) => ({
    status,
    payment_method: paymentMethod,
    final_price: decimal(centsToMoneyString(finalCents)),
    created_at: createdAt,
  }));

const expenseRowArb: fc.Arbitrary<ExpenseRow> = fc
  .tuple(
    fc.constantFrom<ExpenseCategory>(...EXPENSE_CATEGORY_VALUES),
    moneyCentsArb,
    expenseDateArb,
  )
  .map(([category, amountCents, date]) => ({
    category,
    amount: decimal(centsToMoneyString(amountCents)),
    date,
  }));

const orderItemRowArb: fc.Arbitrary<OrderItemRow> = fc
  .tuple(
    fc.constantFrom(
      OrderStatus.PAID,
      OrderStatus.CANCELLED,
      OrderStatus.REFUNDED,
    ),
    fc.string({ minLength: 1, maxLength: 24 }).filter((s) => s.trim().length >= 1),
    moneyCentsArb,
    fc.integer({ min: 1, max: 5 }),
    orderCreatedAtArb,
  )
  .map(([status, name, priceCents, quantity, createdAt]) => ({
    menu_name_snapshot: name,
    price_snapshot: decimal(centsToMoneyString(priceCents)),
    quantity,
    order: { status, created_at: createdAt },
  }));

const datasetArb = fc.record({
  orders: fc.array(orderRowArb, { minLength: 0, maxLength: 6 }),
  expenses: fc.array(expenseRowArb, { minLength: 0, maxLength: 6 }),
  orderItems: fc.array(orderItemRowArb, { minLength: 0, maxLength: 6 }),
});

const isoDateStringArb: fc.Arbitrary<string> = fc
  .date({
    min: new Date(DATASET_MIN.getTime() - 7 * 86_400_000),
    max: new Date(DATASET_MAX.getTime() + 7 * 86_400_000),
    noInvalidDate: true,
  })
  .map((d) => {
    const y = d.getFullYear().toString().padStart(4, '0');
    const m = (d.getMonth() + 1).toString().padStart(2, '0');
    const day = d.getDate().toString().padStart(2, '0');
    return `${y}-${m}-${day}`;
  });

const dateRangeArb: fc.Arbitrary<{ from: string; to: string }> = fc
  .tuple(isoDateStringArb, isoDateStringArb)
  .map(([a, b]) => (a <= b ? { from: a, to: b } : { from: b, to: a }));

const reportTypeArb: fc.Arbitrary<ReportType> = fc.constantFrom<ReportType>(
  ...REPORT_TYPE_VALUES,
);

/* ------------------------------------------------------------------ */
/* Property                                                            */
/* ------------------------------------------------------------------ */

describe('Property 17: PDF report consistency with Bookkeeping', () => {
  it(
    'totals embedded in every report template equal Bookkeeping_Service.aggregate output for the matching period',
    async () => {
      await fc.assert(
        fc.asyncProperty(
          datasetArb,
          dateRangeArb,
          reportTypeArb,
          async (dataset, range, reportType) => {
            const client = makeClient(
              dataset.orders,
              dataset.expenses,
              dataset.orderItems,
            );
            // Pin "now" to a fixed instant. `CUSTOM` periods do not
            // depend on the wall-clock factory, but the constructor
            // signature requires one. A fixed value also keeps any
            // future drift visible in `period.startAt` /
            // `period.endAt` rather than hiding behind a moving
            // target.
            const svc = new BookkeepingService(
              client as never,
              () => new Date(2024, 5, 15, 12, 0, 0, 0),
            );

            // Step 1: canonical aggregates from the real bookkeeping
            // service (the right-hand side of the property).
            const aggregates: BookkeepingAggregates = await svc.aggregate({
              period: {
                kind: PeriodKind.CUSTOM,
                from: range.from,
                to: range.to,
              },
            });

            // Step 2: render the chosen template through the
            // recording builder so the test can read the exact
            // strings the production renderer would emit.
            const recorder = new RecordingPdfBuilder();
            renderTemplate(recorder, reportType, aggregates);

            // Step 3: every "totals" surface the template embeds
            // must equal the matching field of `aggregates`
            // (Property 17). Comparison is in integer cents so
            // formatMoney's comma-grouping / trailing-zero stripping
            // never trips the assertion.
            assertTotalsConsistent(recorder.events, aggregates, reportType);
          },
        ),
        { numRuns: 100 },
      );
    },
  );
});
