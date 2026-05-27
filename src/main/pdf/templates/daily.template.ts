/**
 * `daily.template.ts` — render the **Daily** PDF report
 * (task 7.2; design §PDF Report Layouts; Req 17.2, 17.5, 17.8).
 *
 * Body sections (per design):
 *
 *   - Totals: orders, total income, cash income, qris income,
 *             total expenses, net profit.
 *   - Top 5 menu items by total revenue (name, qty, total).
 *   - Expenses by category.
 *   - Hourly sales bar (text-rendered).
 *
 * Inputs:
 *
 *   - `header`   — already-resolved `ReportHeaderInput` so the
 *                  Report_Generator can stamp it once and pass the
 *                  same object to whichever template it dispatches.
 *   - `aggregates` — `BookkeepingAggregates` returned by
 *                    `Bookkeeping_Service.aggregate(period)`. Every
 *                    numeric on the page comes from this object —
 *                    Property 17 (PDF report consistency with
 *                    Bookkeeping) hangs off this single source of
 *                    truth (Req 17.5).
 *   - `extras.orderCount`  — count of PAID Orders in the period; the
 *                  Bookkeeping aggregator does not return it today,
 *                  so the Report_Generator counts it once (with the
 *                  same period filter Bookkeeping uses) and forwards
 *                  it here. Defaults to `0` for empty datasets.
 *   - `extras.hourlySales` — 24-element array, one entry per local
 *                  hour `[0..23]`, with the integer-cent total of
 *                  PAID Orders that fell into that hour. Empty hours
 *                  carry `0` so the bar always has 24 rows.
 *
 * Empty-dataset behaviour (Req 17.8):
 *
 *   - Numeric totals already render as `0` because `aggregates` is
 *     authoritative for them.
 *   - Each breakdown table shows a single `-- No data --` row when
 *     its source array is empty. The Hourly sales bar renders the
 *     placeholder when every cent in `hourlySales` is zero.
 *
 * The function is pure: it draws onto `builder` and returns. No
 * I/O, no clock reads. The Report_Generator (task 7.3) opens the
 * builder, calls `drawReportHeader`, then dispatches to the matching
 * template, then writes the resulting bytes to `savePath`.
 */
import type { BookkeepingAggregates } from '@shared/ipc/contracts';

import type { PdfBuilder } from '../pdf.service';

import { drawReportHeader, type ReportHeaderInput } from './_header';
import {
  NO_DATA_PLACEHOLDER,
  centsToMoney,
  formatMoney,
} from './_format';

/* ------------------------------------------------------------------ */
/* Public input shape                                                  */
/* ------------------------------------------------------------------ */

/**
 * Extra context the Daily template needs on top of
 * `BookkeepingAggregates`. The Report_Generator (task 7.3) computes
 * these alongside the bookkeeping query so this template stays
 * pure-function.
 */
export interface DailyReportExtras {
  /** Count of PAID Orders in the period. */
  readonly orderCount: number;
  /**
   * 24 integer-cent buckets, one per local hour `[0..23]`. The
   * Report_Generator zero-fills hours with no sales so the bar can
   * render a fixed 24-row layout.
   */
  readonly hourlySales: readonly number[];
}

/** Full input accepted by `renderDailyReport`. */
export interface DailyReportInput {
  readonly header: ReportHeaderInput;
  readonly aggregates: BookkeepingAggregates;
  readonly extras: DailyReportExtras;
}

/* ------------------------------------------------------------------ */
/* Layout constants                                                    */
/* ------------------------------------------------------------------ */

/** Vertical breathing room between body sections. */
const SECTION_GAP = 12;

/** Section heading font size (slightly larger than body text). */
const HEADING_SIZE = 11;

/** Width of the Hourly sales bar's hour label column (chars). */
const HOUR_LABEL_WIDTH = 5;

/** Fixed character cell for the bar visual. */
const BAR_FILL_CHAR = '#';
const BAR_EMPTY_CHAR = '.';
const BAR_TOTAL_CELLS = 30;

/* ------------------------------------------------------------------ */
/* Section renderers                                                   */
/* ------------------------------------------------------------------ */

/**
 * Bold, left-aligned section heading followed by a thin rule.
 * Centralised here so all four sections render with identical
 * spacing — keeps the template visually consistent.
 */
function drawSectionHeading(builder: PdfBuilder, text: string): void {
  builder.moveDown(SECTION_GAP);
  builder.drawText(text, {
    font: builder.fonts.bold,
    size: HEADING_SIZE,
  });
  builder.drawHorizontalRule(0.5);
}

/**
 * Totals block: six labelled key-value rows. Numbers come straight
 * from `aggregates.totals`; the order count comes from `extras`.
 */
function drawTotalsSection(
  builder: PdfBuilder,
  input: DailyReportInput,
): void {
  drawSectionHeading(builder, 'Totals');

  const { orderCount } = input.extras;
  const t = input.aggregates.totals;
  const rows: Array<[label: string, value: string]> = [
    ['Orders', String(orderCount)],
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
 * Top 5 menu items by revenue (`byMenu` is already ordered descending
 * by total in `Bookkeeping_Service.aggregate`). Renders the empty
 * placeholder when the source list is empty (Req 17.8).
 */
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

/** Expenses by category — same shape as `byMenu` but for expenses. */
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

/**
 * Hourly sales bar. Each hour renders as `HH | bar  total` where the
 * bar is a 30-cell ASCII visualisation of the hour's share of the
 * peak hour. The total stays in money form so a reader can cross-
 * reference it against the bookkeeping totals.
 */
function drawHourlySalesSection(
  builder: PdfBuilder,
  hourlySales: readonly number[],
): void {
  drawSectionHeading(builder, 'Hourly sales');

  // Pad / truncate to exactly 24 entries so the bar layout is
  // deterministic regardless of what the Report_Generator passed.
  const buckets: number[] = [];
  for (let h = 0; h < 24; h++) {
    buckets.push(hourlySales[h] ?? 0);
  }

  const peak = buckets.reduce((m, c) => (c > m ? c : m), 0);
  if (peak === 0) {
    builder.drawText(NO_DATA_PLACEHOLDER);
    return;
  }

  // Use the monospaced font so every row's bar lines up vertically.
  for (let h = 0; h < 24; h++) {
    const cents = buckets[h] ?? 0;
    const fillRatio = cents / peak;
    const fillCells = Math.round(fillRatio * BAR_TOTAL_CELLS);
    const bar =
      BAR_FILL_CHAR.repeat(fillCells) +
      BAR_EMPTY_CHAR.repeat(BAR_TOTAL_CELLS - fillCells);
    const hourLabel = `${String(h).padStart(2, '0')}h`.padEnd(HOUR_LABEL_WIDTH);
    const totalLabel = formatMoney(centsToMoney(cents));
    builder.drawText(`${hourLabel}${bar}  ${totalLabel}`, {
      font: builder.fonts.mono,
      size: 9,
    });
  }
}

/* ------------------------------------------------------------------ */
/* Public renderer                                                     */
/* ------------------------------------------------------------------ */

/**
 * Render the Daily report onto `builder`. Renders the header band
 * first, then dispatches to the four section renderers. Pagination
 * is handled by the builder's `ensureSpace` mechanism.
 */
export function renderDailyReport(
  builder: PdfBuilder,
  input: DailyReportInput,
): void {
  drawReportHeader(builder, input.header);
  drawTotalsSection(builder, input);
  drawTopMenuSection(builder, input.aggregates);
  drawExpensesByCategorySection(builder, input.aggregates);
  drawHourlySalesSection(builder, input.extras.hourlySales);
}
