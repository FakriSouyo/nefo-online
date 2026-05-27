/**
 * `sales.template.ts` — render the **Sales** PDF report
 * (task 7.2; design §PDF Report Layouts; Req 17.2, 17.5, 17.8).
 *
 * Body sections (per design):
 *
 *   - Filter summary (the actual filters applied to the listed
 *     orders).
 *   - Order list (one row per Order: order#, datetime, cashier,
 *     method, final price, status).
 *   - Totals (count, sum, by-method).
 *
 * Numeric totals come straight from `Bookkeeping_Service.aggregate`
 * via the bookkeeping payload — Req 17.5 says the totals on the
 * report MUST equal the bookkeeping aggregates for matching periods.
 * The Sales report's "by method" rows therefore reuse
 * `aggregates.totals.cashIncome` and `aggregates.totals.qrisIncome`.
 *
 * Empty-dataset behaviour (Req 17.8): the order list shows a single
 * `-- No data --` row when there are no Orders for the period; the
 * totals already render as `0` because they pass through the
 * bookkeeping aggregates.
 */
import { OrderStatus, PaymentMethod } from '@shared/domain/enums';
import type {
  IsoDate,
  IsoDateTime,
  OrderListItem,
} from '@shared/domain/types';
import type {
  BookkeepingAggregates,
  SalesListFilters,
} from '@shared/ipc/contracts';

import type { PdfBuilder } from '../pdf.service';

import { drawReportHeader, type ReportHeaderInput } from './_header';
import {
  NO_DATA_PLACEHOLDER,
  formatIsoDate,
  formatIsoDateTime,
  formatMoney,
} from './_format';

/* ------------------------------------------------------------------ */
/* Public input shape                                                  */
/* ------------------------------------------------------------------ */

/**
 * One order row enriched with the cashier's username so the body
 * table can render a human-readable name without forcing each row
 * to carry the full `User` projection. The Report_Generator
 * resolves the username once per cashier (`SalesHistoryService.list`
 * already returns it on the row) and forwards the data here.
 */
export type SalesReportOrderRow = OrderListItem;

/** Extras the Sales template needs on top of the bookkeeping payload. */
export interface SalesReportExtras {
  /** The filters used to narrow the order set (echoed in the body). */
  readonly filters: SalesListFilters;
  /** The actual orders to enumerate, ordered as the Sales History page would. */
  readonly orders: readonly SalesReportOrderRow[];
}

/** Full input accepted by `renderSalesReport`. */
export interface SalesReportInput {
  readonly header: ReportHeaderInput;
  readonly aggregates: BookkeepingAggregates;
  readonly extras: SalesReportExtras;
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

/**
 * Render the filter summary as a list of key-value rows. Filters
 * that were not supplied are rendered as `(any)` so the reader can
 * tell at a glance which axes were narrowed and which were left
 * open. Date filters render in the same `DD MMM YYYY` format the
 * header band uses.
 */
function drawFilterSummary(
  builder: PdfBuilder,
  filters: SalesListFilters,
): void {
  drawSectionHeading(builder, 'Filters');

  const renderDate = (date: IsoDate | undefined): string =>
    date === undefined || date.length === 0 ? '(any)' : formatIsoDate(date);
  const renderText = (s: string | undefined): string =>
    s === undefined || s.length === 0 ? '(any)' : s;

  builder.drawKeyValueRow('From', renderDate(filters.from));
  builder.drawKeyValueRow('To', renderDate(filters.to));
  builder.drawKeyValueRow('Payment method', renderText(filters.paymentMethod));
  builder.drawKeyValueRow('Cashier id', renderText(filters.cashierId));
  builder.drawKeyValueRow('Search', renderText(filters.search));
}

/**
 * Render the per-order body table. Pagination is delegated to the
 * builder's `drawTable` helper, which calls `ensureSpace` for each
 * row so long lists naturally span multiple pages.
 */
function drawOrdersSection(
  builder: PdfBuilder,
  orders: readonly SalesReportOrderRow[],
): void {
  drawSectionHeading(builder, 'Orders');

  if (orders.length === 0) {
    builder.drawText(NO_DATA_PLACEHOLDER);
    return;
  }

  builder.drawTable(
    [
      { width: 0.18, header: 'Order #', align: 'left' },
      { width: 0.22, header: 'Datetime', align: 'left' },
      { width: 0.18, header: 'Cashier', align: 'left' },
      { width: 0.1, header: 'Method', align: 'left' },
      { width: 0.18, header: 'Final', align: 'right' },
      { width: 0.14, header: 'Status', align: 'left' },
    ],
    orders.map((o) => [
      o.orderNumber,
      formatDateOrFallback(o.createdAt),
      o.cashierUsername,
      mapPaymentMethodLabel(o.paymentMethod),
      formatMoney(o.finalPrice),
      mapOrderStatusLabel(o.status),
    ]),
  );
}

/**
 * Totals block: count of orders + by-method incomes from the
 * bookkeeping aggregates (Req 17.5). The "Sum" row equals
 * `aggregates.totals.totalIncome` because the bookkeeping aggregator
 * defines income as `sum(final_price across PAID orders)`.
 *
 * The order count comes from the supplied `orders` list because the
 * filtered set on the Sales page is not always the same window
 * Bookkeeping_Service uses (e.g. when the user adds a `cashierId`
 * filter). When the report's period and filters match a bookkeeping
 * window — the only case Property 17 promises consistency for —
 * the two counts agree because `orders.length` and the implicit
 * bookkeeping order count are derived from the same predicate.
 */
function drawTotalsSection(
  builder: PdfBuilder,
  input: SalesReportInput,
): void {
  drawSectionHeading(builder, 'Totals');

  const t = input.aggregates.totals;
  const orders = input.extras.orders;

  const cashCount = orders.reduce(
    (n, o) => (o.paymentMethod === PaymentMethod.CASH ? n + 1 : n),
    0,
  );
  const qrisCount = orders.reduce(
    (n, o) => (o.paymentMethod === PaymentMethod.QRIS ? n + 1 : n),
    0,
  );

  const rows: Array<[string, string]> = [
    ['Order count', String(orders.length)],
    ['Sum', formatMoney(t.totalIncome)],
    ['Cash count', String(cashCount)],
    ['Cash sum', formatMoney(t.cashIncome)],
    ['QRIS count', String(qrisCount)],
    ['QRIS sum', formatMoney(t.qrisIncome)],
  ];
  for (const [label, value] of rows) {
    builder.drawKeyValueRow(label, value);
  }
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function formatDateOrFallback(iso: IsoDateTime): string {
  return formatIsoDateTime(iso);
}

function mapPaymentMethodLabel(method: PaymentMethod): string {
  switch (method) {
    case PaymentMethod.CASH:
      return 'CASH';
    case PaymentMethod.QRIS:
      return 'QRIS';
    default:
      // Defensive — unreachable at runtime because the Prisma column
      // is constrained to the enum, but keeps the switch total.
      return String(method);
  }
}

function mapOrderStatusLabel(status: OrderStatus): string {
  switch (status) {
    case OrderStatus.PAID:
      return 'PAID';
    case OrderStatus.CANCELLED:
      return 'CANCELLED';
    case OrderStatus.REFUNDED:
      return 'REFUNDED';
    default:
      return String(status);
  }
}

/* ------------------------------------------------------------------ */
/* Public renderer                                                     */
/* ------------------------------------------------------------------ */

export function renderSalesReport(
  builder: PdfBuilder,
  input: SalesReportInput,
): void {
  drawReportHeader(builder, input.header);
  drawFilterSummary(builder, input.extras.filters);
  drawOrdersSection(builder, input.extras.orders);
  drawTotalsSection(builder, input);
}
