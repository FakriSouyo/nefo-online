/**
 * `expense.template.ts` — render the **Expense** PDF report
 * (task 7.2; design §PDF Report Layouts; Req 17.2, 17.5, 17.8).
 *
 * Body sections (per design):
 *
 *   - Filter summary.
 *   - Expense list (date, category, amount, note).
 *   - Totals by category.
 *   - Grand total.
 *
 * Numeric totals come from `Bookkeeping_Service.aggregate(period)`
 * via the bookkeeping payload — Req 17.5. The grand total equals
 * `aggregates.totals.totalExpenses` and the per-category breakdown
 * is `aggregates.byCategory`. The expense list itself is the source
 * the bookkeeping aggregator originally summed, so the cross-check
 * `sum(rows.amount) === totalExpenses` is a useful smoke test (and
 * is exactly what Property 17 asserts).
 *
 * Empty-dataset behaviour (Req 17.8): the expense list shows a
 * single `-- No data --` row; "Totals by category" likewise; the
 * grand total renders as `0` because it passes through the
 * bookkeeping totals.
 */
import { ExpenseCategory } from '@shared/domain/enums';
import type { Expense, IsoDate } from '@shared/domain/types';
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

/** Filters echoed in the body (mirrors `expense.list` parameters). */
export interface ExpenseReportFilters {
  readonly from?: IsoDate;
  readonly to?: IsoDate;
  readonly category?: ExpenseCategory;
}

/** Extras the Expense template needs on top of the bookkeeping payload. */
export interface ExpenseReportExtras {
  readonly filters: ExpenseReportFilters;
  readonly expenses: readonly Expense[];
}

/** Full input accepted by `renderExpenseReport`. */
export interface ExpenseReportInput {
  readonly header: ReportHeaderInput;
  readonly aggregates: BookkeepingAggregates;
  readonly extras: ExpenseReportExtras;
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

function drawFilterSummary(
  builder: PdfBuilder,
  filters: ExpenseReportFilters,
): void {
  drawSectionHeading(builder, 'Filters');

  const renderDate = (date: IsoDate | undefined): string =>
    date === undefined || date.length === 0 ? '(any)' : formatIsoDate(date);
  const renderCategory = (c: ExpenseCategory | undefined): string =>
    c === undefined ? '(any)' : c;

  builder.drawKeyValueRow('From', renderDate(filters.from));
  builder.drawKeyValueRow('To', renderDate(filters.to));
  builder.drawKeyValueRow('Category', renderCategory(filters.category));
}

/**
 * Body table: one row per expense. Notes are wrapped onto multiple
 * sub-rows by `drawTable` when they exceed the column width, so a
 * long note never overflows the page.
 */
function drawExpensesSection(
  builder: PdfBuilder,
  expenses: readonly Expense[],
): void {
  drawSectionHeading(builder, 'Expenses');

  if (expenses.length === 0) {
    builder.drawText(NO_DATA_PLACEHOLDER);
    return;
  }

  builder.drawTable(
    [
      { width: 0.18, header: 'Date', align: 'left' },
      { width: 0.22, header: 'Category', align: 'left' },
      { width: 0.2, header: 'Amount', align: 'right' },
      { width: 0.4, header: 'Note', align: 'left' },
    ],
    expenses.map((e) => [
      formatIsoDate(e.date),
      e.category,
      formatMoney(e.amount),
      e.note ?? '',
    ]),
  );
}

/**
 * Totals by category block. The bookkeeping aggregator omits
 * categories with a zero total, so an empty `byCategory` array
 * always means "no expenses" — the placeholder branch is the only
 * case in which the section has no rows.
 */
function drawTotalsByCategorySection(
  builder: PdfBuilder,
  aggregates: BookkeepingAggregates,
): void {
  drawSectionHeading(builder, 'Totals by category');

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

/** Grand total (passes through `aggregates.totals.totalExpenses`). */
function drawGrandTotalSection(
  builder: PdfBuilder,
  aggregates: BookkeepingAggregates,
): void {
  drawSectionHeading(builder, 'Grand total');
  builder.drawKeyValueRow(
    'Total expenses',
    formatMoney(aggregates.totals.totalExpenses),
    { font: builder.fonts.bold },
  );
}

/* ------------------------------------------------------------------ */
/* Public renderer                                                     */
/* ------------------------------------------------------------------ */

export function renderExpenseReport(
  builder: PdfBuilder,
  input: ExpenseReportInput,
): void {
  drawReportHeader(builder, input.header);
  drawFilterSummary(builder, input.extras.filters);
  drawExpensesSection(builder, input.extras.expenses);
  drawTotalsByCategorySection(builder, input.aggregates);
  drawGrandTotalSection(builder, input.aggregates);
}
