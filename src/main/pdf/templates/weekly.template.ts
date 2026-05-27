/**
 * `weekly.template.ts` — render the **Weekly** PDF report
 * (task 7.2; design §PDF Report Layouts; Req 17.2, 17.5, 17.8).
 *
 * Body sections (per design):
 *
 *   - Totals (orders, total/cash/qris income, total expenses, net
 *     profit) — same numbers Bookkeeping_Service computed.
 *   - Daily breakdown across the 7 calendar days that make up the
 *     period (one row per day).
 *   - Top 5 menu items.
 *   - Expenses by category.
 *
 * Empty-dataset behaviour (Req 17.8): every total renders as `0`,
 * the daily breakdown still shows 7 rows (each `0`) so the calendar
 * shape remains visible, and the two breakdown tables fall back to
 * `-- No data --` when their source list is empty.
 */
import type { ExpenseCategory } from '@shared/domain/enums';
import type { MoneyString } from '@shared/domain/money';
import type { IsoDate } from '@shared/domain/types';
import type { BookkeepingAggregates } from '@shared/ipc/contracts';

import type { PdfBuilder } from '../pdf.service';

import { drawReportHeader, type ReportHeaderInput } from './_header';
import {
  NO_DATA_PLACEHOLDER,
  formatIsoDate,
  formatMoney,
} from './_format';

/* ------------------------------------------------------------------ */
/* Public input shape                                                  */
/* ------------------------------------------------------------------ */

/**
 * One row in the per-day breakdown. The Report_Generator computes
 * the row by re-querying PAID Orders bucketed by local calendar
 * day; the math (`income = sum(final_price)`) is identical to
 * Bookkeeping_Service's per-period total, so cross-checking the row
 * sum against `aggregates.totals.totalIncome` is a useful smoke
 * test (and is exactly what Property 17 does).
 */
export interface WeeklyDailyRow {
  /** Calendar day in `YYYY-MM-DD`. */
  readonly date: IsoDate;
  /** Count of PAID Orders on that day. */
  readonly orderCount: number;
  /** Sum of `final_price` for those Orders. */
  readonly income: MoneyString;
  /** Total expenses on that day. */
  readonly expenses: MoneyString;
}

/**
 * Extras the Weekly template needs on top of the bookkeeping payload.
 * `dailyBreakdown` is always exactly 7 rows even when the underlying
 * dataset is empty — the Report_Generator pre-fills missing days.
 */
export interface WeeklyReportExtras {
  readonly orderCount: number;
  readonly dailyBreakdown: readonly WeeklyDailyRow[];
}

/** Full input accepted by `renderWeeklyReport`. */
export interface WeeklyReportInput {
  readonly header: ReportHeaderInput;
  readonly aggregates: BookkeepingAggregates;
  readonly extras: WeeklyReportExtras;
}

/* ------------------------------------------------------------------ */
/* Layout constants                                                    */
/* ------------------------------------------------------------------ */

const SECTION_GAP = 12;
const HEADING_SIZE = 11;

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
  input: WeeklyReportInput,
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

/**
 * Render the 7-row daily breakdown. The Report_Generator zero-fills
 * any missing day (Req 17.8) so this section always has 7 rows; if
 * by some accident it does not, the empty placeholder still renders
 * to keep the file valid.
 */
function drawDailyBreakdownSection(
  builder: PdfBuilder,
  rows: readonly WeeklyDailyRow[],
): void {
  drawSectionHeading(builder, 'Daily breakdown');

  if (rows.length === 0) {
    builder.drawText(NO_DATA_PLACEHOLDER);
    return;
  }

  builder.drawTable(
    [
      { width: 0.35, header: 'Date', align: 'left' },
      { width: 0.15, header: 'Orders', align: 'right' },
      { width: 0.25, header: 'Income', align: 'right' },
      { width: 0.25, header: 'Expenses', align: 'right' },
    ],
    rows.map((r) => [
      formatIsoDate(r.date),
      String(r.orderCount),
      formatMoney(r.income),
      formatMoney(r.expenses),
    ]),
  );
}

function drawTopMenuSection(
  builder: PdfBuilder,
  aggregates: BookkeepingAggregates,
): void {
  drawSectionHeading(builder, 'Top 5 menu items');

  if (aggregates.byMenu.length === 0) {
    builder.drawText(NO_DATA_PLACEHOLDER);
    return;
  }

  const top5 = aggregates.byMenu.slice(0, 5);
  builder.drawTable(
    [
      { width: 0.6, header: 'Menu', align: 'left' },
      { width: 0.15, header: 'Qty', align: 'right' },
      { width: 0.25, header: 'Total', align: 'right' },
    ],
    top5.map((b) => [b.menuName, String(b.quantity), formatMoney(b.total)]),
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

  const rows: Array<readonly [ExpenseCategory, MoneyString]> = aggregates
    .byCategory.map((b) => [b.category, b.total] as const);

  builder.drawTable(
    [
      { width: 0.6, header: 'Category', align: 'left' },
      { width: 0.4, header: 'Total', align: 'right' },
    ],
    rows.map(([category, total]) => [category, formatMoney(total)]),
  );
}

/* ------------------------------------------------------------------ */
/* Public renderer                                                     */
/* ------------------------------------------------------------------ */

export function renderWeeklyReport(
  builder: PdfBuilder,
  input: WeeklyReportInput,
): void {
  drawReportHeader(builder, input.header);
  drawTotalsSection(builder, input);
  drawDailyBreakdownSection(builder, input.extras.dailyBreakdown);
  drawTopMenuSection(builder, input.aggregates);
  drawExpensesByCategorySection(builder, input.aggregates);
}
