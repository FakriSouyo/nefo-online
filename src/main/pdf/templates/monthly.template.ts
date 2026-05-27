/**
 * `monthly.template.ts` — render the **Monthly** PDF report
 * (task 7.2; design §PDF Report Layouts; Req 17.2, 17.5, 17.8).
 *
 * Body sections (per design):
 *
 *   - Totals (orders, total/cash/qris income, total expenses, net
 *     profit) — same numbers Bookkeeping_Service computed.
 *   - Weekly breakdown (4–5 rows depending on calendar layout).
 *   - Daily sales chart (rendered as a text bar across every day in
 *     the period — same `#` / `.` style used by the Daily report's
 *     hourly bar so the renderer keeps a single visual vocabulary).
 *   - Top 10 menu items.
 *   - Expenses by category.
 *
 * Empty-dataset behaviour (Req 17.8): every total renders as `0`,
 * the weekly breakdown still shows its row(s) (each `0`), the daily
 * sales chart falls back to `-- No data --` when every day's bucket
 * is zero, and the two breakdown tables fall back to
 * `-- No data --` when their source list is empty.
 */
import type { MoneyString } from '@shared/domain/money';
import type { IsoDate } from '@shared/domain/types';
import type { BookkeepingAggregates } from '@shared/ipc/contracts';

import type { PdfBuilder } from '../pdf.service';

import { drawReportHeader, type ReportHeaderInput } from './_header';
import {
  NO_DATA_PLACEHOLDER,
  centsToMoney,
  formatIsoDate,
  formatMoney,
} from './_format';

/* ------------------------------------------------------------------ */
/* Public input shape                                                  */
/* ------------------------------------------------------------------ */

/** One row in the per-week breakdown of a Monthly report. */
export interface MonthlyWeeklyRow {
  /** ISO-week label (e.g. `Week 1`, `Week 2`, ...). */
  readonly label: string;
  /** Calendar start date of the week. */
  readonly weekStart: IsoDate;
  /** Calendar end date of the week (inclusive). */
  readonly weekEnd: IsoDate;
  /** Number of PAID Orders in the week. */
  readonly orderCount: number;
  /** Sum of `final_price` across PAID Orders in the week. */
  readonly income: MoneyString;
  /** Sum of expenses across the week. */
  readonly expenses: MoneyString;
}

/** Per-day point on the Daily sales chart. */
export interface MonthlyDailyPoint {
  /** Calendar day in `YYYY-MM-DD`. */
  readonly date: IsoDate;
  /** Integer-cent total of PAID Orders that day. */
  readonly cents: number;
}

/** Extras the Monthly template needs on top of the bookkeeping payload. */
export interface MonthlyReportExtras {
  readonly orderCount: number;
  readonly weeklyBreakdown: readonly MonthlyWeeklyRow[];
  /**
   * One entry per local calendar day in the period (28–31 entries).
   * Days with no PAID Orders carry `cents: 0` so the bar can render
   * a contiguous calendar (Req 17.8).
   */
  readonly dailySales: readonly MonthlyDailyPoint[];
}

/** Full input accepted by `renderMonthlyReport`. */
export interface MonthlyReportInput {
  readonly header: ReportHeaderInput;
  readonly aggregates: BookkeepingAggregates;
  readonly extras: MonthlyReportExtras;
}

/* ------------------------------------------------------------------ */
/* Layout constants                                                    */
/* ------------------------------------------------------------------ */

const SECTION_GAP = 12;
const HEADING_SIZE = 11;
const BAR_FILL_CHAR = '#';
const BAR_EMPTY_CHAR = '.';
const BAR_TOTAL_CELLS = 30;
const DAY_LABEL_WIDTH = 13;

/* ------------------------------------------------------------------ */
/* Section renderers                                                   */
/* ------------------------------------------------------------------ */

function drawSectionHeading(builder: PdfBuilder, text: string): void {
  builder.moveDown(SECTION_GAP);
  builder.drawText(text, {
    font: builder.fonts.bold,
    size: HEADING_SIZE,
  });
  builder.drawHorizontalRule(0.5);
}

function drawTotalsSection(
  builder: PdfBuilder,
  input: MonthlyReportInput,
): void {
  drawSectionHeading(builder, 'Totals');

  const t = input.aggregates.totals;
  const rows: Array<[string, string]> = [
    ['Orders', String(input.extras.orderCount)],
    ['Total income', formatMoney(t.totalIncome)],
    ['Cash income', formatMoney(t.cashIncome)],
    ['QRIS income', formatMoney(t.qrisIncome)],
    ['Total expenses', formatMoney(t.totalExpenses)],
    ['Net profit', formatMoney(t.netProfit)],
  ];
  for (const [label, value] of rows) {
    builder.drawKeyValueRow(label, value);
  }
}

function drawWeeklyBreakdownSection(
  builder: PdfBuilder,
  rows: readonly MonthlyWeeklyRow[],
): void {
  drawSectionHeading(builder, 'Weekly breakdown');

  if (rows.length === 0) {
    builder.drawText(NO_DATA_PLACEHOLDER);
    return;
  }

  builder.drawTable(
    [
      { width: 0.4, header: 'Week', align: 'left' },
      { width: 0.15, header: 'Orders', align: 'right' },
      { width: 0.225, header: 'Income', align: 'right' },
      { width: 0.225, header: 'Expenses', align: 'right' },
    ],
    rows.map((r) => [
      `${r.label} (${formatIsoDate(r.weekStart)} - ${formatIsoDate(r.weekEnd)})`,
      String(r.orderCount),
      formatMoney(r.income),
      formatMoney(r.expenses),
    ]),
  );
}

/**
 * Daily sales chart. Each row is `DD MMM | bar  total`. The bar is a
 * 30-cell ASCII visualisation of the day's share of the peak day so
 * the visual budget is identical to the Daily template's hourly bar.
 */
function drawDailySalesChartSection(
  builder: PdfBuilder,
  points: readonly MonthlyDailyPoint[],
): void {
  drawSectionHeading(builder, 'Daily sales chart');

  const peak = points.reduce(
    (m, p) => (p.cents > m ? p.cents : m),
    0,
  );
  if (peak === 0 || points.length === 0) {
    builder.drawText(NO_DATA_PLACEHOLDER);
    return;
  }

  for (const p of points) {
    const fillRatio = p.cents / peak;
    const fillCells = Math.round(fillRatio * BAR_TOTAL_CELLS);
    const bar =
      BAR_FILL_CHAR.repeat(fillCells) +
      BAR_EMPTY_CHAR.repeat(BAR_TOTAL_CELLS - fillCells);
    const label = formatIsoDate(p.date).padEnd(DAY_LABEL_WIDTH);
    const total = formatMoney(centsToMoney(p.cents));
    builder.drawText(`${label}${bar}  ${total}`, {
      font: builder.fonts.mono,
      size: 9,
    });
  }
}

/**
 * Top 10 menu items by revenue. The `byMenu` list returned by
 * `Bookkeeping_Service.aggregate` is already sorted descending by
 * total, so we just slice off the first 10 rows.
 */
function drawTopMenuSection(
  builder: PdfBuilder,
  aggregates: BookkeepingAggregates,
): void {
  drawSectionHeading(builder, 'Top 10 menu items');

  if (aggregates.byMenu.length === 0) {
    builder.drawText(NO_DATA_PLACEHOLDER);
    return;
  }

  const top10 = aggregates.byMenu.slice(0, 10);
  builder.drawTable(
    [
      { width: 0.6, header: 'Menu', align: 'left' },
      { width: 0.15, header: 'Qty', align: 'right' },
      { width: 0.25, header: 'Total', align: 'right' },
    ],
    top10.map((b) => [b.menuName, String(b.quantity), formatMoney(b.total)]),
  );
}

function drawExpensesByCategorySection(
  builder: PdfBuilder,
  aggregates: BookkeepingAggregates,
): void {
  drawSectionHeading(builder, 'Expenses by category');

  if (aggregates.byCategory.length === 0) {
    builder.drawText(NO_DATA_PLACEHOLDER);
    return;
  }

  builder.drawTable(
    [
      { width: 0.6, header: 'Category', align: 'left' },
      { width: 0.4, header: 'Total', align: 'right' },
    ],
    aggregates.byCategory.map((b) => [b.category, formatMoney(b.total)]),
  );
}

/* ------------------------------------------------------------------ */
/* Public renderer                                                     */
/* ------------------------------------------------------------------ */

export function renderMonthlyReport(
  builder: PdfBuilder,
  input: MonthlyReportInput,
): void {
  drawReportHeader(builder, input.header);
  drawTotalsSection(builder, input);
  drawWeeklyBreakdownSection(builder, input.extras.weeklyBreakdown);
  drawDailySalesChartSection(builder, input.extras.dailySales);
  drawTopMenuSection(builder, input.aggregates);
  drawExpensesByCategorySection(builder, input.aggregates);
}
