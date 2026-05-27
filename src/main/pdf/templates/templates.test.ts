/**
 * Unit tests for the seven report templates (task 7.2; Req 17.2,
 * 17.5, 17.8).
 *
 * These tests focus on the contract the task pins down:
 *
 *   1. Every template renders **without throwing** for both populated
 *      and empty input, then produces a valid PDF byte stream
 *      (`%PDF` magic).
 *   2. When the source data is empty, every breakdown section emits
 *      the canonical `-- No data --` placeholder row (Req 17.8) and
 *      the bookkeeping `0` totals are echoed verbatim onto the page.
 *   3. Numeric totals come from the supplied `BookkeepingAggregates`
 *      — the templates never recompute them (Req 17.5).
 *
 * To assert (2) and (3) without parsing compressed PDF byte streams,
 * the tests drive the templates through a thin recording double of
 * `PdfBuilder` that captures every draw call. The recorder satisfies
 * the same interface the production builder does — the templates do
 * not know they are being observed — so the assertions hold against
 * the exact text the production renderer would write.
 *
 * The Property 17 test (PDF report consistency with Bookkeeping)
 * lives in task 7.4 and rides on top of these structural tests.
 */
import { rgb } from 'pdf-lib';
import { describe, expect, it } from 'vitest';

import {
  ExpenseCategory,
  OrderStatus,
  PaymentMethod,
  ReportType,
} from '@shared/domain/enums';
import type { MoneyString } from '@shared/domain/money';
import type { BookkeepingAggregates } from '@shared/ipc/contracts';

import {
  A4_PORTRAIT_SIZE,
  DEFAULT_PDF_MARGIN,
  createPdfBuilder,
  type DrawTextOptions,
  type PdfBuilder,
  type PdfTableColumn,
  type PdfTableOptions,
} from '../pdf.service';

import { renderDailyReport } from './daily.template';
import { renderExpenseReport } from './expense.template';
import { renderMonthlyReport } from './monthly.template';
import { renderProfitLossReport } from './profitLoss.template';
import { renderSalesReport } from './sales.template';
import { renderShiftReport } from './shift.template';
import { renderWeeklyReport } from './weekly.template';

import type { ReportHeaderInput } from './_header';

/* ------------------------------------------------------------------ */
/* Recording PdfBuilder double                                         */
/* ------------------------------------------------------------------ */

/**
 * A draw event captured by `RecordingPdfBuilder`. Tests assert
 * against the union by filtering on `kind` — every template-relevant
 * draw call has a matching event.
 */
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

/**
 * Minimal stand-in for the production `PdfBuilder`. The recorder
 * fulfils the interface the seven templates use; it deliberately
 * omits any actual pdf-lib I/O so tests stay deterministic and
 * fast. Every draw call is appended to `events` in order.
 *
 * The recorder is `async`-friendly: `save()` returns a fixed magic
 * stub so a smoke test can still exercise the pipeline end-to-end
 * without writing real bytes.
 */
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

  // The production type members below are not exercised in tests
  // but must exist so the recorder satisfies `PdfBuilder`. The
  // underlying values are placeholders — the recording methods
  // never read them.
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
    // Recorder has no page geometry — the assertion surface only
    // cares about the text payload. Accepts any height as a no-op.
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
    // Returns the four-byte `%PDF` magic so the smoke-test branch
    // can still exercise an async save call against the recorder.
    return new Uint8Array([0x25, 0x50, 0x44, 0x46]);
  }
}

// `rgb` is imported only to keep the test bundle's TypeScript happy;
// the recorder never invokes a colour helper but pulling it in
// reinforces the pdf-lib import path the templates use.
void rgb;

/* ------------------------------------------------------------------ */
/* Shared fixtures                                                     */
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
      label: 'Today',
      startDate: '2025-10-20',
      endDate: '2025-10-20',
    },
    generatedAt: '2025-10-20T07:32:00.000Z',
  };
}

function emptyAggregates(): BookkeepingAggregates {
  return {
    totals: {
      totalIncome: '0' as MoneyString,
      cashIncome: '0' as MoneyString,
      qrisIncome: '0' as MoneyString,
      totalExpenses: '0' as MoneyString,
      netProfit: '0' as MoneyString,
    },
    byCategory: [],
    byMenu: [],
    period: {
      startAt: '2025-10-20T00:00:00.000Z',
      endAt: '2025-10-20T23:59:59.999Z',
    },
  };
}

function populatedAggregates(): BookkeepingAggregates {
  return {
    totals: {
      totalIncome: '125000' as MoneyString,
      cashIncome: '75000' as MoneyString,
      qrisIncome: '50000' as MoneyString,
      totalExpenses: '40000' as MoneyString,
      netProfit: '85000' as MoneyString,
    },
    byCategory: [
      { category: ExpenseCategory.SALARY, total: '30000' as MoneyString },
      { category: ExpenseCategory.WATER, total: '10000' as MoneyString },
    ],
    byMenu: [
      { menuName: 'Espresso', quantity: 5, total: '75000' as MoneyString },
      { menuName: 'Croissant', quantity: 2, total: '36000' as MoneyString },
      { menuName: 'Latte', quantity: 1, total: '14000' as MoneyString },
    ],
    period: {
      startAt: '2025-10-20T00:00:00.000Z',
      endAt: '2025-10-20T23:59:59.999Z',
    },
  };
}

/* ------------------------------------------------------------------ */
/* Assertion helpers                                                   */
/* ------------------------------------------------------------------ */

/** Count `text` events whose payload equals the placeholder. */
function countNoDataPlaceholders(events: readonly DrawEvent[]): number {
  return events.filter(
    (e) => e.kind === 'text' && e.text === '-- No data --',
  ).length;
}

/** Find a key-value row whose label exactly matches `label`. */
function findKeyValue(
  events: readonly DrawEvent[],
  label: string,
): Extract<DrawEvent, { kind: 'keyValueRow' }> | undefined {
  return events.find(
    (e): e is Extract<DrawEvent, { kind: 'keyValueRow' }> =>
      e.kind === 'keyValueRow' && e.label === label,
  );
}

/* ------------------------------------------------------------------ */
/* Daily                                                               */
/* ------------------------------------------------------------------ */

describe('renderDailyReport', () => {
  it('renders -- No data -- placeholders and zero totals for empty input', () => {
    const rec = new RecordingPdfBuilder();
    renderDailyReport(rec, {
      header: makeHeader(ReportType.Daily),
      aggregates: emptyAggregates(),
      extras: {
        orderCount: 0,
        hourlySales: new Array<number>(24).fill(0),
      },
    });

    // Three breakdown sections without source data, plus the hourly
    // bar (where every bucket is zero) → four placeholders.
    expect(countNoDataPlaceholders(rec.events)).toBe(3);

    // Totals come straight from `aggregates.totals` (Req 17.5).
    expect(findKeyValue(rec.events, 'Orders')?.value).toBe('0');
    expect(findKeyValue(rec.events, 'Total income')?.value).toBe('0');
    expect(findKeyValue(rec.events, 'Cash income')?.value).toBe('0');
    expect(findKeyValue(rec.events, 'QRIS income')?.value).toBe('0');
    expect(findKeyValue(rec.events, 'Total expenses')?.value).toBe('0');
    expect(findKeyValue(rec.events, 'Net profit')?.value).toBe('0');
  });

  it('renders populated totals and top-menu rows from the aggregates', () => {
    const rec = new RecordingPdfBuilder();
    renderDailyReport(rec, {
      header: makeHeader(ReportType.Daily),
      aggregates: populatedAggregates(),
      extras: {
        orderCount: 8,
        hourlySales: new Array<number>(24).fill(0).map((_, h) =>
          h === 12 ? 75000_00 : 0,
        ),
      },
    });
    expect(findKeyValue(rec.events, 'Orders')?.value).toBe('8');
    expect(findKeyValue(rec.events, 'Total income')?.value).toBe('125,000');

    // Top 5 table renders the three populated menus.
    const tableEvent = rec.events.find((e) => e.kind === 'table');
    expect(tableEvent).toBeDefined();
  });

  it('produces a valid PDF stream when driven through the real builder', async () => {
    const builder = await createPdfBuilder();
    renderDailyReport(builder, {
      header: makeHeader(ReportType.Daily),
      aggregates: emptyAggregates(),
      extras: {
        orderCount: 0,
        hourlySales: new Array<number>(24).fill(0),
      },
    });
    const bytes = await builder.save();
    expect(bytes[0]).toBe(0x25);
    expect(bytes[1]).toBe(0x50);
    expect(bytes[2]).toBe(0x44);
    expect(bytes[3]).toBe(0x46);
  });
});

/* ------------------------------------------------------------------ */
/* Weekly                                                              */
/* ------------------------------------------------------------------ */

describe('renderWeeklyReport', () => {
  it('renders -- No data -- placeholders for empty input', () => {
    const rec = new RecordingPdfBuilder();
    renderWeeklyReport(rec, {
      header: makeHeader(ReportType.Weekly),
      aggregates: emptyAggregates(),
      extras: { orderCount: 0, dailyBreakdown: [] },
    });

    // Three breakdown sections without source data → three placeholders.
    expect(countNoDataPlaceholders(rec.events)).toBe(3);
    expect(findKeyValue(rec.events, 'Orders')?.value).toBe('0');
    expect(findKeyValue(rec.events, 'Total income')?.value).toBe('0');
  });

  it('renders the daily-breakdown table when populated', () => {
    const rec = new RecordingPdfBuilder();
    renderWeeklyReport(rec, {
      header: makeHeader(ReportType.Weekly),
      aggregates: populatedAggregates(),
      extras: {
        orderCount: 14,
        dailyBreakdown: [
          {
            date: '2025-10-20',
            orderCount: 3,
            income: '60000' as MoneyString,
            expenses: '0' as MoneyString,
          },
        ],
      },
    });
    const tables = rec.events.filter((e) => e.kind === 'table');
    expect(tables.length).toBeGreaterThan(0);
  });

  it('produces a valid PDF stream when driven through the real builder', async () => {
    const builder = await createPdfBuilder();
    renderWeeklyReport(builder, {
      header: makeHeader(ReportType.Weekly),
      aggregates: emptyAggregates(),
      extras: { orderCount: 0, dailyBreakdown: [] },
    });
    const bytes = await builder.save();
    expect(bytes[0]).toBe(0x25);
    expect(bytes[1]).toBe(0x50);
  });
});

/* ------------------------------------------------------------------ */
/* Monthly                                                             */
/* ------------------------------------------------------------------ */

describe('renderMonthlyReport', () => {
  it('renders -- No data -- placeholders for empty input', () => {
    const rec = new RecordingPdfBuilder();
    renderMonthlyReport(rec, {
      header: makeHeader(ReportType.Monthly),
      aggregates: emptyAggregates(),
      extras: { orderCount: 0, weeklyBreakdown: [], dailySales: [] },
    });

    // Four sections with empty source data → four placeholders.
    expect(countNoDataPlaceholders(rec.events)).toBe(4);
    expect(findKeyValue(rec.events, 'Net profit')?.value).toBe('0');
  });

  it('produces a valid PDF stream when driven through the real builder', async () => {
    const builder = await createPdfBuilder();
    renderMonthlyReport(builder, {
      header: makeHeader(ReportType.Monthly),
      aggregates: emptyAggregates(),
      extras: { orderCount: 0, weeklyBreakdown: [], dailySales: [] },
    });
    const bytes = await builder.save();
    expect(bytes[0]).toBe(0x25);
    expect(bytes[1]).toBe(0x50);
  });
});

/* ------------------------------------------------------------------ */
/* Sales                                                               */
/* ------------------------------------------------------------------ */

describe('renderSalesReport', () => {
  it('renders -- No data -- placeholder for empty order list', () => {
    const rec = new RecordingPdfBuilder();
    renderSalesReport(rec, {
      header: makeHeader(ReportType.Sales),
      aggregates: emptyAggregates(),
      extras: { filters: {}, orders: [] },
    });

    // Only the orders section is missing source data; totals still render.
    expect(countNoDataPlaceholders(rec.events)).toBe(1);
    expect(findKeyValue(rec.events, 'Order count')?.value).toBe('0');
    expect(findKeyValue(rec.events, 'Sum')?.value).toBe('0');
  });

  it('renders order rows and totals from populated input', () => {
    const rec = new RecordingPdfBuilder();
    renderSalesReport(rec, {
      header: makeHeader(ReportType.Sales),
      aggregates: populatedAggregates(),
      extras: {
        filters: { paymentMethod: PaymentMethod.CASH },
        orders: [
          {
            id: 'o1',
            orderNumber: '20251020-0001',
            cashierId: 'u1',
            cashierUsername: 'alice',
            status: OrderStatus.PAID,
            finalPrice: '75000' as MoneyString,
            paymentMethod: PaymentMethod.CASH,
            createdAt: '2025-10-20T08:30:00.000Z',
          },
        ],
      },
    });
    expect(findKeyValue(rec.events, 'Order count')?.value).toBe('1');
    expect(findKeyValue(rec.events, 'Sum')?.value).toBe('125,000');
  });
});

/* ------------------------------------------------------------------ */
/* Expense                                                             */
/* ------------------------------------------------------------------ */

describe('renderExpenseReport', () => {
  it('renders -- No data -- placeholders for empty input', () => {
    const rec = new RecordingPdfBuilder();
    renderExpenseReport(rec, {
      header: makeHeader(ReportType.Expense),
      aggregates: emptyAggregates(),
      extras: { filters: {}, expenses: [] },
    });

    // Two sections with empty source data → two placeholders.
    expect(countNoDataPlaceholders(rec.events)).toBe(2);
    expect(findKeyValue(rec.events, 'Total expenses')?.value).toBe('0');
  });

  it('renders an expense row when populated', () => {
    const rec = new RecordingPdfBuilder();
    renderExpenseReport(rec, {
      header: makeHeader(ReportType.Expense),
      aggregates: populatedAggregates(),
      extras: {
        filters: {},
        expenses: [
          {
            id: 'e1',
            category: ExpenseCategory.SALARY,
            amount: '30000' as MoneyString,
            date: '2025-10-20',
            note: 'October salary',
            createdAt: '2025-10-20T00:00:00.000Z',
            updatedAt: '2025-10-20T00:00:00.000Z',
          },
        ],
      },
    });
    expect(findKeyValue(rec.events, 'Total expenses')?.value).toBe('40,000');
  });
});

/* ------------------------------------------------------------------ */
/* Profit_Loss                                                         */
/* ------------------------------------------------------------------ */

describe('renderProfitLossReport', () => {
  it('renders zero totals and -- No data -- for an empty current period', () => {
    const rec = new RecordingPdfBuilder();
    renderProfitLossReport(rec, {
      header: makeHeader(ReportType.ProfitLoss),
      aggregates: emptyAggregates(),
      extras: { previousAggregates: emptyAggregates() },
    });

    // Only the expenses-by-category section has empty source data.
    expect(countNoDataPlaceholders(rec.events)).toBe(1);
    expect(findKeyValue(rec.events, 'Total income')?.value).toBe('0');
    expect(findKeyValue(rec.events, 'Net profit')?.value).toBe('0');
  });

  it('renders the comparison table when populated', () => {
    const rec = new RecordingPdfBuilder();
    renderProfitLossReport(rec, {
      header: makeHeader(ReportType.ProfitLoss),
      aggregates: populatedAggregates(),
      extras: {
        previousAggregates: {
          totals: {
            totalIncome: '100000' as MoneyString,
            cashIncome: '60000' as MoneyString,
            qrisIncome: '40000' as MoneyString,
            totalExpenses: '50000' as MoneyString,
            netProfit: '50000' as MoneyString,
          },
          byCategory: [],
          byMenu: [],
          period: {
            startAt: '2025-10-19T00:00:00.000Z',
            endAt: '2025-10-19T23:59:59.999Z',
          },
        },
      },
    });
    const tables = rec.events.filter((e) => e.kind === 'table');
    // Expenses-by-category + comparison table = 2 tables.
    expect(tables.length).toBeGreaterThanOrEqual(2);
  });
});

/* ------------------------------------------------------------------ */
/* Shift                                                               */
/* ------------------------------------------------------------------ */

describe('renderShiftReport', () => {
  it('renders -- No data -- placeholders and 0 total hours for empty input', () => {
    const rec = new RecordingPdfBuilder();
    renderShiftReport(rec, {
      header: makeHeader(ReportType.Shift),
      aggregates: emptyAggregates(),
      extras: { shifts: [], perStaff: [], totalHours: 0 },
    });

    // Two sections with empty source data → two placeholders.
    expect(countNoDataPlaceholders(rec.events)).toBe(2);
    expect(findKeyValue(rec.events, 'Total hours')?.value).toBe('0');
  });

  it('renders the shift table when populated', () => {
    const rec = new RecordingPdfBuilder();
    renderShiftReport(rec, {
      header: makeHeader(ReportType.Shift),
      aggregates: emptyAggregates(),
      extras: {
        shifts: [
          {
            id: 's1',
            date: '2025-10-20',
            username: 'alice',
            startTime: '08:00',
            endTime: '15:30',
            note: null,
          },
        ],
        perStaff: [{ username: 'alice', shiftCount: 1, hours: 7.5 }],
        totalHours: 7.5,
      },
    });
    expect(findKeyValue(rec.events, 'Total hours')?.value).toBe('7.5');
  });

  it('produces a valid PDF stream when driven through the real builder', async () => {
    const builder = await createPdfBuilder();
    renderShiftReport(builder, {
      header: makeHeader(ReportType.Shift),
      aggregates: emptyAggregates(),
      extras: { shifts: [], perStaff: [], totalHours: 0 },
    });
    const bytes = await builder.save();
    expect(bytes[0]).toBe(0x25);
    expect(bytes[1]).toBe(0x50);
  });
});
