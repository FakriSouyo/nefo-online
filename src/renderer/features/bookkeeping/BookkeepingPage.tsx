/**
 * BookkeepingPage — Owner-only income, expenses, and net-profit view
 * for the period aggregation exposed by `bookkeeping.get`
 * (Req 16.1, 16.3, 16.4).
 *
 * Mounted at `/bookkeeping` by `nav.tsx`. Owner-only on every IPC
 * channel — `ROLE_MATRIX` in `src/main/ipc/guard.ts` enforces that at
 * the boundary, and the route loader also marks the path as
 * `requireOwner`.
 *
 * Surface:
 *   - Period selector defaulting to `Today` (Req 16.1) with the four
 *     filters from Req 16.2: `Today`, `This Week`, `This Month`,
 *     `Custom Range`.
 *   - Custom-range pickers with inline validation (Req 16.3, 16.4):
 *     both bounds are required, each must be a real `YYYY-MM-DD`
 *     calendar day, and the start must be on or before the end. The
 *     query is paused while the range is invalid so the renderer does
 *     not flash an error while the user is still typing.
 *   - Five totals cards: total income, cash income, QRIS income, total
 *     expenses, net profit (Req 16.1, 16.5).
 *   - Two breakdown tables: expenses grouped by `ExpenseCategory` and
 *     sales grouped by `menu_name_snapshot` (Req 16.1).
 *
 * Empty state (Req 27.5 / 16.6):
 *   When the period contains zero PAID Orders and zero expenses, the
 *   service returns 0 totals and empty breakdowns. The page still
 *   renders the totals strip (all zero) and shows a "No …" message in
 *   each breakdown table.
 *
 * @see design.md §Service Catalogue (Bookkeeping_Service)
 * @see Requirements 16.1, 16.2, 16.3, 16.4, 16.5, 16.6
 */
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';

import {
  PeriodKind,
  type BookkeepingAggregates,
  type ExpenseCategory,
  type MoneyString,
  type PeriodInput,
} from '@shared';

import { invokeIpc } from '../../hooks/useIpc';
import { EXPENSE_CATEGORY_LABELS } from '../expenses/expenses.validation';
import {
  buildPeriod,
  todayIsoDate,
  validateCustomRange,
  type PeriodChoice,
} from './bookkeeping.validation';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

const PERIOD_OPTIONS: ReadonlyArray<{ label: string; value: PeriodChoice }> = [
  { label: 'Today', value: PeriodKind.TODAY },
  { label: 'This Week', value: PeriodKind.THIS_WEEK },
  { label: 'This Month', value: PeriodKind.THIS_MONTH },
  { label: 'Custom Range', value: PeriodKind.CUSTOM },
];

/** Stable query-key prefix so we can invalidate every variant at once. */
const BOOKKEEPING_KEY = 'bookkeeping.get' as const;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/**
 * Render a money string as `Rp 1.234.567,89` for display only. Mirrors
 * the `formatMoney` helper used elsewhere so the renderer presents
 * money consistently across pages.
 */
function formatMoney(value: MoneyString): string {
  const [intPart, fracPart = ''] = value.split('.');
  const grouped = (intPart ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return fracPart.length > 0 ? `Rp ${grouped},${fracPart}` : `Rp ${grouped}`;
}

/** Render an ISO timestamp in the user's locale. */
function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function categoryLabel(category: ExpenseCategory): string {
  return EXPENSE_CATEGORY_LABELS[category] ?? category;
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function BookkeepingPage(): JSX.Element {
  const today = useMemo(() => todayIsoDate(), []);
  const [periodChoice, setPeriodChoice] = useState<PeriodChoice>(
    PeriodKind.TODAY,
  );
  const [fromDate, setFromDate] = useState<string>(today);
  const [toDate, setToDate] = useState<string>(today);

  const customRangeError =
    periodChoice === PeriodKind.CUSTOM
      ? validateCustomRange(fromDate, toDate)
      : undefined;

  const period = useMemo(
    () => buildPeriod(periodChoice, fromDate, toDate),
    [fromDate, periodChoice, toDate],
  );

  const query = useQuery({
    queryKey: [BOOKKEEPING_KEY, period],
    queryFn: () =>
      invokeIpc('bookkeeping.get', { period: period as PeriodInput }),
    enabled: period !== null,
  });

  return (
    <section className="space-y-5">
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-base-content">
            Bookkeeping
          </h1>
          <p className="text-sm opacity-70">
            Income, expenses, and net profit by period.
          </p>
        </div>
        <div className="flex flex-col gap-2 md:items-end">
          <div className="join" role="tablist" aria-label="Period selector">
            {PERIOD_OPTIONS.map((option) => {
              const selected = periodChoice === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={`btn join-item btn-sm ${
                    selected ? 'btn-primary' : 'btn-outline'
                  }`}
                  onClick={() => setPeriodChoice(option.value)}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          {periodChoice === PeriodKind.CUSTOM ? (
            <div className="flex flex-wrap items-end gap-2">
              <label className="form-control w-40">
                <span className="label-text">From</span>
                <input
                  className="input input-bordered input-sm"
                  type="date"
                  value={fromDate}
                  onChange={(event) => setFromDate(event.target.value)}
                />
              </label>
              <label className="form-control w-40">
                <span className="label-text">To</span>
                <input
                  className="input input-bordered input-sm"
                  type="date"
                  value={toDate}
                  onChange={(event) => setToDate(event.target.value)}
                />
              </label>
            </div>
          ) : null}
        </div>
      </header>

      {customRangeError !== undefined ? (
        <div className="alert alert-warning text-sm" role="alert">
          {customRangeError}
        </div>
      ) : null}

      {query.isLoading ? <LoadingState /> : null}
      {query.isError ? (
        <ErrorState onRetry={() => void query.refetch()} />
      ) : null}
      {query.data ? <BookkeepingContent data={query.data} /> : null}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Subcomponents                                                       */
/* ------------------------------------------------------------------ */

function LoadingState(): JSX.Element {
  return (
    <div className="flex min-h-48 items-center justify-center rounded-lg border border-base-300 bg-base-100">
      <span
        className="loading loading-spinner loading-lg text-primary"
        aria-label="Loading"
      />
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }): JSX.Element {
  return (
    <div
      className="alert alert-error flex items-center justify-between gap-3"
      role="alert"
    >
      <span>Failed to load bookkeeping data.</span>
      <button className="btn btn-sm" type="button" onClick={onRetry}>
        Retry
      </button>
    </div>
  );
}

function BookkeepingContent({
  data,
}: {
  data: BookkeepingAggregates;
}): JSX.Element {
  const totals = data.totals;
  return (
    <div className="space-y-5">
      <div className="text-xs uppercase tracking-wide opacity-60">
        {formatDateTime(data.period.startAt)} —{' '}
        {formatDateTime(data.period.endAt)}
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <Metric label="Total income" value={formatMoney(totals.totalIncome)} />
        <Metric label="Cash income" value={formatMoney(totals.cashIncome)} />
        <Metric label="QRIS income" value={formatMoney(totals.qrisIncome)} />
        <Metric label="Expenses" value={formatMoney(totals.totalExpenses)} />
        <Metric
          label="Net profit"
          value={formatMoney(totals.netProfit)}
          accent
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <BucketTable
          title="Expenses by Category"
          emptyText="No expenses in this period."
          rows={data.byCategory.map((row) => ({
            key: row.category,
            label: categoryLabel(row.category),
            detail: '',
            amount: formatMoney(row.total),
          }))}
        />
        <BucketTable
          title="Sales by Menu"
          emptyText="No paid sales in this period."
          rows={data.byMenu.map((row) => ({
            key: row.menuName,
            label: row.menuName,
            detail: `${row.quantity} sold`,
            amount: formatMoney(row.total),
          }))}
        />
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}): JSX.Element {
  return (
    <div
      className={`rounded-lg border p-4 shadow-sm ${
        accent
          ? 'border-primary/40 bg-primary/5'
          : 'border-base-300 bg-base-100'
      }`}
    >
      <div className="text-xs font-medium uppercase tracking-wide opacity-60">
        {label}
      </div>
      <div
        className={`mt-2 text-xl font-semibold ${
          accent ? 'text-primary' : 'text-base-content'
        }`}
      >
        {value}
      </div>
    </div>
  );
}

interface BucketRow {
  key: string;
  label: string;
  detail: string;
  amount: string;
}

function BucketTable({
  title,
  emptyText,
  rows,
}: {
  title: string;
  emptyText: string;
  rows: BucketRow[];
}): JSX.Element {
  return (
    <div className="rounded-lg border border-base-300 bg-base-100 shadow-sm">
      <div className="border-b border-base-300 px-4 py-3 font-semibold">
        {title}
      </div>
      {rows.length === 0 ? (
        <div className="px-4 py-8 text-sm opacity-70">{emptyText}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <tbody>
              {rows.map((row) => (
                <tr key={row.key}>
                  <td>
                    <div className="font-medium">{row.label}</div>
                    {row.detail.length > 0 ? (
                      <div className="text-xs opacity-60">{row.detail}</div>
                    ) : null}
                  </td>
                  <td className="text-right font-semibold">{row.amount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
