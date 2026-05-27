/**
 * DashboardPage — Owner-only metrics + chart overview (Req 19.4,
 * 20.1, 20.3, 27.5).
 *
 * Mounted at `/dashboard` by `nav.tsx` and protected by
 * `requireOwner`. The IPC `ROLE_MATRIX` rejects Staff sessions
 * before reaching `dashboard.get` (Req 20.6), and the route loader
 * also redirects Staff to `/pos`. The page therefore assumes an
 * Owner session.
 *
 * Data flow:
 *   - Single IPC call to `dashboard.get` returns a `DashboardPayload`
 *     containing `metrics` (today + month figures, best-seller,
 *     active staff count, next 5 upcoming events) and `charts`
 *     (30-day, 12-week, 12-month sales, top 5 menu items, expenses
 *     by category).
 *   - The renderer does not recompute any totals; everything comes
 *     from the service so the dashboard cannot drift from the
 *     bookkeeping/reports surfaces.
 *
 * Empty states:
 *   - "No upcoming events" (Req 27.5) renders inside the events
 *     panel when `metrics.upcomingEvents` is empty.
 *   - The best-seller card renders a "—" placeholder when
 *     `metrics.todayBestSeller` is `null` (Req 20.5).
 *   - Each chart renders a "No data" placeholder when every bucket
 *     is zero so the panels do not look broken.
 *
 * Charts:
 *   No charting library is required for this task — the bars and
 *   lines below are simple SVG/Tailwind primitives. They are
 *   readable, accessible (axis labels are real text), and avoid
 *   pulling in another dependency. A future task can swap in a
 *   richer chart component without changing the data shape.
 *
 * @see design.md §Service Catalogue (Dashboard_Service)
 * @see Requirements 19.4, 20.1, 20.2, 20.3, 20.4, 20.5, 27.5
 */
import { useQuery } from '@tanstack/react-query';

import {
  EXPENSE_CATEGORY_VALUES,
  type CafeEvent,
  type DashboardPayload,
  type ExpenseCategory,
  type MoneyString,
} from '@shared';

import { invokeIpc } from '../../hooks/useIpc';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

/** Stable query key for the dashboard payload. */
const DASHBOARD_KEY = ['dashboard.get'] as const;

/** Human-friendly labels for each `ExpenseCategory` (mirrors ExpensesPage). */
const EXPENSE_CATEGORY_LABELS: Readonly<Record<ExpenseCategory, string>> = {
  SALARY: 'Salary',
  INGREDIENTS: 'Ingredients',
  MAINTENANCE: 'Maintenance',
  ELECTRICITY: 'Electricity',
  WATER: 'Water',
  RENT: 'Rent',
  EVENT: 'Event',
  OTHER: 'Other',
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/**
 * Render a money string as `Rp 1.234.567,89` for display only.
 * Mirrors the `formatMoney` helper used by other pages so the
 * renderer presents money consistently.
 */
function formatMoney(value: MoneyString): string {
  const [intPart, fracPart = ''] = value.split('.');
  const grouped = (intPart ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return fracPart.length > 0 ? `Rp ${grouped},${fracPart}` : `Rp ${grouped}`;
}

/**
 * Parse a `MoneyString` to a number for chart sizing. Money strings
 * cap at 999,999,999.99 — well within the safe-integer range — so a
 * `Number(...)` cast is precise enough for proportional bar
 * heights. We never round-trip the result back into a `MoneyString`.
 */
function moneyToNumber(value: MoneyString): number {
  return Number(value);
}

/** Format `YYYY-MM-DD` as `MMM D` (`2025-05-10` → `May 10`). */
function formatShortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map((s) => Number(s));
  if (
    Number.isNaN(y as number) ||
    Number.isNaN(m as number) ||
    Number.isNaN(d as number)
  ) {
    return iso;
  }
  // `Date(y, m-1, d)` constructs a local-time date so the formatter
  // does not shift the day across the UTC boundary.
  const date = new Date(y as number, (m as number) - 1, d as number);
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** Format `YYYY-MM-DD` (first of month) as `MMM YYYY`. */
function formatShortMonth(iso: string): string {
  const [y, m] = iso.split('-').map((s) => Number(s));
  if (Number.isNaN(y as number) || Number.isNaN(m as number)) return iso;
  const date = new Date(y as number, (m as number) - 1, 1);
  return date.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function DashboardPage(): JSX.Element {
  const dashboardQuery = useQuery({
    queryKey: DASHBOARD_KEY,
    queryFn: () => invokeIpc('dashboard.get', {}),
  });

  if (dashboardQuery.isLoading) {
    return (
      <section
        className="rounded-lg bg-base-100 p-6 shadow-sm"
        aria-busy="true"
      >
        <h1 className="text-2xl font-semibold text-primary">Dashboard</h1>
        <p className="mt-2 text-sm opacity-70">Loading dashboard…</p>
      </section>
    );
  }

  if (dashboardQuery.isError || !dashboardQuery.data) {
    return (
      <section className="rounded-lg bg-base-100 p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-primary">Dashboard</h1>
        <div role="alert" className="alert alert-error mt-4">
          <span>
            {dashboardQuery.error instanceof Error
              ? dashboardQuery.error.message
              : 'Failed to load dashboard'}
          </span>
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => void dashboardQuery.refetch()}
          >
            Retry
          </button>
        </div>
      </section>
    );
  }

  const payload = dashboardQuery.data;

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-lg bg-base-100 p-6 shadow-sm">
        <header className="mb-4">
          <h1 className="text-2xl font-semibold text-primary">Dashboard</h1>
        </header>
        <MetricsGrid payload={payload} />
      </section>

      <section className="rounded-lg bg-base-100 p-6 shadow-sm">
        <h2 className="mb-3 text-lg font-semibold">Upcoming events</h2>
        <UpcomingEventsPanel events={payload.metrics.upcomingEvents} />
      </section>

      <section className="rounded-lg bg-base-100 p-6 shadow-sm">
        <h2 className="mb-3 text-lg font-semibold">Sales — last 30 days</h2>
        <SalesBarChart
          data={payload.charts.dailySales.map((d) => ({
            label: formatShortDate(d.date),
            value: moneyToNumber(d.total),
            display: formatMoney(d.total),
          }))}
        />
      </section>

      <section className="rounded-lg bg-base-100 p-6 shadow-sm">
        <h2 className="mb-3 text-lg font-semibold">Sales — last 12 weeks</h2>
        <SalesBarChart
          data={payload.charts.weeklySales.map((d) => ({
            label: `Wk ${formatShortDate(d.weekStart)}`,
            value: moneyToNumber(d.total),
            display: formatMoney(d.total),
          }))}
        />
      </section>

      <section className="rounded-lg bg-base-100 p-6 shadow-sm">
        <h2 className="mb-3 text-lg font-semibold">Sales — last 12 months</h2>
        <SalesBarChart
          data={payload.charts.monthlySales.map((d) => ({
            label: formatShortMonth(d.month),
            value: moneyToNumber(d.total),
            display: formatMoney(d.total),
          }))}
        />
      </section>

      <section className="rounded-lg bg-base-100 p-6 shadow-sm">
        <h2 className="mb-3 text-lg font-semibold">Top 5 menu items (this month)</h2>
        <TopMenuList items={payload.charts.topMenuItems} />
      </section>

      <section className="rounded-lg bg-base-100 p-6 shadow-sm">
        <h2 className="mb-3 text-lg font-semibold">Expenses by category (this month)</h2>
        <ExpensesByCategoryList items={payload.charts.expensesByCategory} />
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Metrics grid                                                        */
/* ------------------------------------------------------------------ */

function MetricsGrid({ payload }: { payload: DashboardPayload }): JSX.Element {
  const { metrics } = payload;
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
      <MetricCard
        label="Today's sales"
        value={formatMoney(metrics.todayTotalSales)}
      />
      <MetricCard
        label="Today's transactions"
        value={metrics.todayTransactionCount.toLocaleString()}
      />
      <MetricCard
        label="Today's best seller"
        value={
          metrics.todayBestSeller
            ? metrics.todayBestSeller.menuName
            : '—'
        }
        sublabel={
          metrics.todayBestSeller
            ? `${metrics.todayBestSeller.quantitySold.toLocaleString()} sold`
            : 'No paid orders yet'
        }
      />
      <MetricCard
        label="Active staff"
        value={metrics.activeStaffCount.toLocaleString()}
      />
      <MetricCard
        label="Income (this month)"
        value={formatMoney(metrics.monthIncome)}
      />
      <MetricCard
        label="Expenses (this month)"
        value={formatMoney(metrics.monthExpenses)}
      />
      <MetricCard
        label="Net profit (this month)"
        value={formatMoney(metrics.monthNetProfit)}
      />
    </div>
  );
}

function MetricCard({
  label,
  value,
  sublabel,
}: {
  label: string;
  value: string;
  sublabel?: string;
}): JSX.Element {
  return (
    <div className="rounded-lg border border-base-300 bg-base-200 px-4 py-3">
      <p className="text-xs uppercase tracking-wide opacity-70">{label}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
      {sublabel !== undefined && (
        <p className="mt-0.5 text-xs opacity-70">{sublabel}</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Upcoming events panel (Req 19.4, 27.5)                              */
/* ------------------------------------------------------------------ */

function UpcomingEventsPanel({
  events,
}: {
  events: CafeEvent[];
}): JSX.Element {
  if (events.length === 0) {
    return (
      <div
        className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-base-300 bg-base-200 px-6 py-8 text-center"
        role="status"
      >
        <p className="text-base font-medium">No upcoming events</p>
        <p className="text-sm opacity-70">
          Add an event so it appears on the dashboard.
        </p>
      </div>
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {events.map((event) => (
        <li
          key={event.id}
          className="flex flex-col rounded-md border border-base-300 bg-base-200 px-4 py-2"
        >
          <span className="text-sm opacity-70">{event.date}</span>
          <span className="font-medium">{event.title}</span>
          {event.description !== null && event.description.length > 0 && (
            <span className="mt-0.5 text-sm opacity-80">
              {event.description}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Sales bar chart (30-day / 12-week / 12-month)                       */
/* ------------------------------------------------------------------ */

interface SalesBarChartProps {
  data: Array<{ label: string; value: number; display: string }>;
}

function SalesBarChart({ data }: SalesBarChartProps): JSX.Element {
  const maxValue = data.reduce(
    (max, d) => (d.value > max ? d.value : max),
    0,
  );
  if (maxValue === 0) {
    return (
      <p className="text-sm opacity-70" role="status">
        No data for this period yet.
      </p>
    );
  }
  return (
    <div
      className="flex items-end gap-1 overflow-x-auto"
      role="img"
      aria-label="Sales bar chart"
    >
      {data.map((d, i) => {
        // Height in pixels — capped at ~120px so the chart fits
        // comfortably alongside other panels. Zero-value bars still
        // render a thin sliver so the axis is continuous.
        const height = Math.max(2, Math.round((d.value / maxValue) * 120));
        return (
          <div
            key={`${d.label}-${i}`}
            className="flex min-w-[28px] flex-col items-center gap-1"
            title={`${d.label}: ${d.display}`}
          >
            <div
              className="w-6 rounded-t bg-primary"
              style={{ height: `${height}px` }}
              aria-hidden="true"
            />
            <span className="text-[10px] opacity-70">{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Top menu items table                                                */
/* ------------------------------------------------------------------ */

function TopMenuList({
  items,
}: {
  items: Array<{ menuName: string; quantity: number }>;
}): JSX.Element {
  if (items.length === 0) {
    return (
      <p className="text-sm opacity-70" role="status">
        No paid orders for this month yet.
      </p>
    );
  }
  const maxQty = items.reduce(
    (max, i) => (i.quantity > max ? i.quantity : max),
    0,
  );
  return (
    <ul className="flex flex-col gap-2">
      {items.map((item, i) => {
        const widthPct =
          maxQty === 0 ? 0 : Math.round((item.quantity / maxQty) * 100);
        return (
          <li key={`${item.menuName}-${i}`} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium">{item.menuName}</span>
              <span className="opacity-70">
                {item.quantity.toLocaleString()} sold
              </span>
            </div>
            <div
              className="h-2 rounded bg-base-300"
              aria-hidden="true"
            >
              <div
                className="h-2 rounded bg-primary"
                style={{ width: `${widthPct}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Expenses by category list                                           */
/* ------------------------------------------------------------------ */

function ExpensesByCategoryList({
  items,
}: {
  items: Array<{ category: ExpenseCategory; total: MoneyString }>;
}): JSX.Element {
  // Service emits every category with zero-total when no expenses
  // exist for it, so the list is always 8 entries long. We still
  // surface a "No data" branch when every total is zero so the
  // panel does not look like a row of empty bars.
  const numericTotals = items.map((i) => moneyToNumber(i.total));
  const maxTotal = numericTotals.reduce(
    (max, v) => (v > max ? v : max),
    0,
  );

  if (maxTotal === 0) {
    return (
      <p className="text-sm opacity-70" role="status">
        No expenses for this month yet.
      </p>
    );
  }

  // Render in the canonical category order from `EXPENSE_CATEGORY_VALUES`
  // so the layout stays stable across renders even if the service
  // changes its emit order.
  const byCategory = new Map(items.map((i) => [i.category, i] as const));

  return (
    <ul className="flex flex-col gap-2">
      {EXPENSE_CATEGORY_VALUES.map((category) => {
        const item = byCategory.get(category);
        const total = item?.total ?? ('0' as MoneyString);
        const value = moneyToNumber(total);
        const widthPct = Math.round((value / maxTotal) * 100);
        return (
          <li key={category} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium">
                {EXPENSE_CATEGORY_LABELS[category]}
              </span>
              <span className="opacity-70 font-mono">
                {formatMoney(total)}
              </span>
            </div>
            <div className="h-2 rounded bg-base-300" aria-hidden="true">
              <div
                className="h-2 rounded bg-secondary"
                style={{ width: `${widthPct}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
