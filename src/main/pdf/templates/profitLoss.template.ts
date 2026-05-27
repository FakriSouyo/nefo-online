/**
 * `profitLoss.template.ts` — render the **Profit_Loss** PDF report
 * (task 7.2; design §PDF Report Layouts; Req 17.2, 17.5, 17.8).
 *
 * Body sections (per design):
 *
 *   - Income side (cash, qris, total).
 *   - Expenses by category.
 *   - Net profit.
 *   - Comparison to previous period (delta in IDR and %).
 *
 * Numeric totals come from `Bookkeeping_Service.aggregate(period)`
 * for the current period and a second invocation for the matching
 * previous period — Req 17.5. The Report_Generator owns the second
 * invocation; this template just receives the two payloads and
 * computes the deltas in integer cents.
 *
 * Empty-dataset behaviour (Req 17.8):
 *   - Income side renders `0` for every row when the period is empty.
 *   - The "Expenses by category" section falls back to `-- No data --`
 *     when `byCategory` is empty.
 *   - The comparison section renders `n/a` for the percentage delta
 *     when the previous period was zero (division-by-zero guard).
 *     The IDR delta still renders meaningfully (just equals the
 *     current period).
 */
import type { BookkeepingAggregates } from '@shared/ipc/contracts';

import type { PdfBuilder } from '../pdf.service';

import { drawReportHeader, type ReportHeaderInput } from './_header';
import {
  NO_DATA_PLACEHOLDER,
  centsToSignedMoney,
  formatMoney,
  formatPercentDelta,
  moneyToCents,
} from './_format';

/* ------------------------------------------------------------------ */
/* Public input shape                                                  */
/* ------------------------------------------------------------------ */

/**
 * The Profit_Loss template needs a second `BookkeepingAggregates`
 * for the matching previous period. The Report_Generator computes
 * "matching previous" using the same width as the requested period
 * (e.g. for `Today`, the previous day; for `This Month`, the
 * preceding calendar month). When the previous period has no data,
 * the Report_Generator still calls `aggregate(...)` for it — the
 * service returns canonical zeros (Req 15.6, 16.6) so the template
 * never has to handle a `null` extras value.
 */
export interface ProfitLossReportExtras {
  /** Matching previous-period aggregates, used for the delta column. */
  readonly previousAggregates: BookkeepingAggregates;
}

/** Full input accepted by `renderProfitLossReport`. */
export interface ProfitLossReportInput {
  readonly header: ReportHeaderInput;
  readonly aggregates: BookkeepingAggregates;
  readonly extras: ProfitLossReportExtras;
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

/** Income side: cash, qris, total (Req 15.1, 15.2, 15.3, 15.4). */
function drawIncomeSection(
  builder: PdfBuilder,
  aggregates: BookkeepingAggregates,
): void {
  drawSectionHeading(builder, 'Income');

  const t = aggregates.totals;
  builder.drawKeyValueRow('Cash income', formatMoney(t.cashIncome));
  builder.drawKeyValueRow('QRIS income', formatMoney(t.qrisIncome));
  builder.drawKeyValueRow('Total income', formatMoney(t.totalIncome), {
    font: builder.fonts.bold,
  });
}

/** Expenses by category — same shape as the Daily template. */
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

  builder.moveDown(4);
  builder.drawKeyValueRow(
    'Total expenses',
    formatMoney(aggregates.totals.totalExpenses),
    { font: builder.fonts.bold },
  );
}

/** Net profit (Req 16.5). Reuses the bookkeeping value verbatim. */
function drawNetProfitSection(
  builder: PdfBuilder,
  aggregates: BookkeepingAggregates,
): void {
  drawSectionHeading(builder, 'Net profit');
  builder.drawKeyValueRow(
    'Net profit',
    formatMoney(aggregates.totals.netProfit),
    { font: builder.fonts.bold },
  );
}

/**
 * Comparison vs previous period. Renders a 4-column table with one
 * row per top-level metric (income, expenses, net profit). Delta
 * columns are computed in integer cents so they never inherit
 * IEEE-754 drift from a string-to-number round-trip.
 */
function drawComparisonSection(
  builder: PdfBuilder,
  current: BookkeepingAggregates,
  previous: BookkeepingAggregates,
): void {
  drawSectionHeading(builder, 'Comparison to previous period');

  const rows: Array<[
    label: string,
    currentCents: number,
    previousCents: number,
  ]> = [
    [
      'Total income',
      moneyToCents(current.totals.totalIncome),
      moneyToCents(previous.totals.totalIncome),
    ],
    [
      'Total expenses',
      moneyToCents(current.totals.totalExpenses),
      moneyToCents(previous.totals.totalExpenses),
    ],
    [
      'Net profit',
      moneyToCents(current.totals.netProfit),
      moneyToCents(previous.totals.netProfit),
    ],
  ];

  builder.drawTable(
    [
      { width: 0.34, header: 'Metric', align: 'left' },
      { width: 0.22, header: 'Current', align: 'right' },
      { width: 0.22, header: 'Previous', align: 'right' },
      { width: 0.22, header: 'Delta', align: 'right' },
    ],
    rows.map(([label, curCents, prevCents]) => {
      const deltaCents = curCents - prevCents;
      const deltaIdr = centsToSignedMoney(deltaCents);
      const deltaPct = formatPercentDelta(curCents, prevCents);
      return [
        label,
        formatMoney(centsToSignedMoneyOrZero(curCents)),
        formatMoney(centsToSignedMoneyOrZero(prevCents)),
        `${formatMoney(deltaIdr)} (${deltaPct})`,
      ];
    }),
  );
}

/**
 * Render integer cents as a money string for the comparison columns.
 * The "Current" / "Previous" columns are conceptually non-negative
 * (income / expenses / clamped-net-profit) but we route through the
 * signed helper so a defensive caller passing a negative value still
 * produces a readable string instead of silently rendering `0`.
 */
function centsToSignedMoneyOrZero(cents: number): string {
  if (cents === 0) return '0';
  return centsToSignedMoney(cents);
}

/* ------------------------------------------------------------------ */
/* Public renderer                                                     */
/* ------------------------------------------------------------------ */

export function renderProfitLossReport(
  builder: PdfBuilder,
  input: ProfitLossReportInput,
): void {
  drawReportHeader(builder, input.header);
  drawIncomeSection(builder, input.aggregates);
  drawExpensesByCategorySection(builder, input.aggregates);
  drawNetProfitSection(builder, input.aggregates);
  drawComparisonSection(
    builder,
    input.aggregates,
    input.extras.previousAggregates,
  );
}
