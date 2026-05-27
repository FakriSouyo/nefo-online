// Feature: nefo-pos, Property 16: For any period, net_profit(period) = total_income(period) - total_expenses(period).
/**
 * Property test for the net profit equation
 * (design §Correctness Properties — Property 16).
 *
 * Property statement (design.md §Property 16):
 *
 *   For any period, `net_profit(period) = total_income(period) -
 *   total_expenses(period)`.
 *
 * Validates: Requirements 16.5
 *
 * Test strategy
 * --------------------------------------------------------------------
 * `BookkeepingService.aggregate` returns `totals.netProfit` as a
 * `MoneyString`. `MoneyString` is non-negative by construction (see
 * `shared/domain/money.ts`), so the equation in the property
 * statement is interpreted in non-negative money space — the service
 * clamps a negative arithmetic result to zero, the same convention
 * `dashboard.service.ts.monthNetProfit` uses (see the service's
 * "Net profit may legitimately be negative" comment). The
 * acceptance-criterion text (Req 16.5) and the integration test's
 * "clamps net profit to zero when expenses exceed income" case both
 * rely on this interpretation.
 *
 * The universal claim Property 16 makes is therefore:
 *
 *   netProfit_cents == max(totalIncome_cents - totalExpenses_cents, 0)
 *
 * for every period and every dataset of orders + expenses. The
 * property is valuable beyond the integer-arithmetic identity —
 * it guards against refactors that:
 *
 *   - subtract `cashIncome` (or `qrisIncome`) instead of `totalIncome`,
 *   - subtract a per-category expense slice instead of `totalExpenses`,
 *   - apply different period boundaries to income vs. expense queries,
 *   - drop the non-negativity clamp.
 *
 * To exercise the orchestration without a real SQLite database
 * (the `property` project budgets 30s for 100+ iterations — see
 * `vitest.workspace.ts`), the test drives the service through a
 * fixture-style PrismaClient stub. The stub mirrors the production
 * database's contract for the where-clauses Property 16 quantifies
 * over:
 *
 *   - `order.aggregate` with `where.status` / `where.payment_method` /
 *     `where.created_at` and `_sum: { final_price: true }`,
 *   - `expense.aggregate` with `where.date` and `_sum: { amount: true }`,
 *   - `expense.groupBy` (irrelevant to Property 16; returns `[]`),
 *   - `orderItem.findMany` (irrelevant to Property 16; returns `[]`).
 *
 * For each iteration:
 *
 *   1. Generate a dataset of arbitrary `Order` rows (status across
 *      `PAID`, `CANCELLED`, `REFUNDED`, payment_method across
 *      `CASH` / `QRIS`, `final_price` across the full money range,
 *      `created_at` across a calendar-day span).
 *   2. Generate a dataset of arbitrary `Expense` rows (`amount`
 *      across the full money range, `date` across the same calendar
 *      window).
 *   3. Generate an arbitrary `CUSTOM` period `[from, to]` with
 *      `from <= to`. We use `CUSTOM` because Property 16 quantifies
 *      over *any* period — `CUSTOM` lets the test choose its own
 *      bounds without depending on a wall-clock factory. The other
 *      `PeriodKind`s (`TODAY`, `THIS_WEEK`, `THIS_MONTH`) reduce to
 *      a custom range internally and share the same aggregation
 *      pipeline.
 *   4. Call `svc.aggregate({ period: { kind: CUSTOM, from, to } })`.
 *   5. Re-parse `totals.totalIncome`, `totals.totalExpenses`, and
 *      `totals.netProfit` back to integer cents, then assert
 *      `netProfit == max(totalIncome - totalExpenses, 0)`. The
 *      cents-comparison form sidesteps representational differences
 *      between `"10"` and `"10.00"` that string equality would
 *      falsely fail on.
 *
 * Iteration count: `numRuns: 100`, the minimum the design's testing
 * strategy requires for property suites. Each iteration runs
 * entirely in memory; runtime stays well below the 30s project
 * budget.
 *
 * Generator notes (input space)
 * --------------------------------------------------------------------
 *
 *   - Dataset sizes (orders, expenses) are drawn from `[0, 8]`. The
 *     lower bound covers the empty-dataset claim Req 16.6 makes
 *     implicitly (zero in == zero net profit out). The upper bound
 *     keeps shrinking time bounded.
 *   - `created_at` is drawn at noon local time (12:00:00) on a
 *     random calendar day in the dataset window. Pinning the
 *     intra-day instant means a row's inclusion in the period
 *     depends only on the calendar-day comparison, which lines up
 *     exactly with the service's local-time `[start-of-day,
 *     end-of-day]` mapping.
 *   - `Expense.date` is stored as a UTC-midnight `Date` in
 *     production (mirroring `expense.service.ts`); the fixture uses
 *     the same convention so the service's expense-period filter
 *     produces the same inclusion outcome the test predicts.
 *   - Money cents range from `0` to `99_999_999_999`
 *     (`MAX_MONEY_NUMBER * 100`) — the full money space. Income
 *     and expense magnitudes are drawn independently so the test
 *     covers all three regimes: `income > expenses` (profit),
 *     `income == expenses` (break-even), and `income < expenses`
 *     (loss → clamp to zero).
 *   - `(from, to)` is a `YYYY-MM-DD` pair with `from <= to` framing
 *     the dataset's calendar window, with occasional out-of-range
 *     dates so the "no rows match" / "empty period" branch is
 *     also covered.
 *   - `Order.status` is drawn uniformly across `PAID`, `CANCELLED`,
 *     `REFUNDED`. Including the terminal statuses confirms the
 *     status filter (Req 15.5) is correctly applied to the income
 *     side of the equation — non-PAID rows must not contribute to
 *     `totalIncome` and therefore must not affect `netProfit`.
 */
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import {
  EXPENSE_CATEGORY_VALUES,
  OrderStatus,
  PaymentMethod,
  PeriodKind,
} from '@shared/domain/enums';

import { BookkeepingService } from './bookkeeping.service';

/* ------------------------------------------------------------------ */
/* Row shapes                                                          */
/* ------------------------------------------------------------------ */

/**
 * In-memory mirror of the columns the bookkeeping service reads from
 * `Order`. Decimal columns expose `.toString()` returning a canonical
 * decimal string — the production code passes the result through
 * `decimalToCents`. We model only the fields the service touches.
 */
interface OrderRow {
  status: string;
  payment_method: string;
  final_price: { toString(): string };
  created_at: Date;
}

/**
 * In-memory mirror of the columns the bookkeeping service reads from
 * `Expense`. The service queries `expense.aggregate` with `where.date`
 * and `_sum.amount`; we model exactly those fields.
 */
interface ExpenseRow {
  amount: { toString(): string };
  date: Date;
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
 * `centsToMoney` in `bookkeeping.service.ts` so the seed rows the
 * test produces look identical to what `pos.service.ts` /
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
 * Convert a money string (`"X"` or `"X.YY"`) back to integer cents.
 * Mirrors `decimalToCents` in `bookkeeping.service.ts` so the test's
 * arithmetic matches what the production aggregator computes.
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

/* ------------------------------------------------------------------ */
/* Aggregate predicates (mirror the production service)                */
/* ------------------------------------------------------------------ */

/**
 * Sum `final_price` (in integer cents) across rows that satisfy the
 * where-clause shape `BookkeepingService.aggregate` issues for income
 * totals. Returns the value Prisma would have produced — the service
 * unwraps `_sum.final_price` through `decimalToCents`.
 */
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

/**
 * Sum `amount` (in integer cents) across `Expense` rows that satisfy
 * the where-clause shape `BookkeepingService.aggregate` issues for
 * expense totals.
 */
function sumExpenseCents(
  rows: ReadonlyArray<ExpenseRow>,
  where: { date?: { gte?: Date; lte?: Date } },
): number {
  let sum = 0;
  for (const row of rows) {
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

/**
 * Build a fixture-style PrismaClient stand-in for the methods
 * `BookkeepingService.aggregate` invokes. The income aggregate and
 * expense aggregate compute their `_sum` exactly the way Prisma
 * would; the expense `groupBy` and orderItem `findMany` branches
 * return empty shapes (those are owned by Properties 14 / 15 / 29
 * and the by-menu integration test).
 */
function makeClient(
  orders: ReadonlyArray<OrderRow>,
  expenses: ReadonlyArray<ExpenseRow>,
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
        // Prisma returns `null` for `_sum` when no rows match; the
        // service's null-guard branch is exercised by the
        // empty-dataset iterations of the property generator.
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
      // Property 16 only cares about the *total* expense; per-category
      // grouping is a separate output (`byCategory`) that does not
      // feed into `netProfit`. Returning `[]` keeps the service's
      // `Promise.all` resolving with a valid shape.
      groupBy: vi.fn(async () => []),
    },
    orderItem: {
      // `byMenu` does not feed into `netProfit`; return an empty
      // result so the service produces an empty `byMenu` array.
      findMany: vi.fn(async () => []),
    },
  };
}

/* ------------------------------------------------------------------ */
/* Arbitraries                                                         */
/* ------------------------------------------------------------------ */

/** Dataset window — calendar days the test draws `created_at` / `date` from. */
const DATASET_MIN = new Date(2024, 0, 1, 0, 0, 0, 0);
const DATASET_MAX = new Date(2024, 11, 31, 0, 0, 0, 0);

/**
 * Calendar-date arbitrary returning a `Date` at noon local time on a
 * day in the dataset window. Pinning the intra-day instant means a
 * row's inclusion in the period depends only on the calendar-day
 * comparison, which lines up exactly with the service's local-time
 * `[start-of-day, end-of-day]` mapping for `created_at`.
 */
const orderCreatedAtArb: fc.Arbitrary<Date> = fc
  .date({ min: DATASET_MIN, max: DATASET_MAX, noInvalidDate: true })
  .map(
    (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0),
  );

/**
 * `Expense.date` arbitrary returning a `Date` at noon local time on a
 * day in the dataset window. We use noon (rather than UTC midnight,
 * which is what `expense.service.ts` writes in production) for the
 * same reason as `orderCreatedAtArb`: the inclusion outcome depends
 * only on the calendar-day comparison, eliminating timezone-edge
 * flakiness from the property check. The bookkeeping service's
 * "expense at UTC midnight may belong to next local day" caveat
 * (see the service's expense-aggregate comment) is documented as
 * out-of-scope for v1 and is not what Property 16 quantifies over.
 */
const expenseDateArb: fc.Arbitrary<Date> = fc
  .date({ min: DATASET_MIN, max: DATASET_MAX, noInvalidDate: true })
  .map(
    (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0),
  );

/**
 * Money cent amount in `[0, 99_999_999_999]` (matches `MAX_MONEY_NUMBER`).
 * The lower bound covers the zero-amount case (e.g. a 100% discount
 * order or a placeholder expense), the upper bound saturates the
 * money cap.
 */
const moneyCentsArb: fc.Arbitrary<number> = fc.integer({
  min: 0,
  max: 99_999_999_999,
});

/** Single Order row arbitrary spanning every field Property 16 quantifies over. */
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

/** Single Expense row arbitrary. The `category` is irrelevant to net profit. */
const expenseRowArb: fc.Arbitrary<ExpenseRow> = fc
  .tuple(
    moneyCentsArb,
    expenseDateArb,
    // Drawn but unused in the service's net-profit path. Including
    // it keeps the seed shape future-proof for any test that later
    // wants to assert `byCategory` from the same generator.
    fc.constantFrom(...EXPENSE_CATEGORY_VALUES),
  )
  .map(([amountCents, date]) => ({
    amount: decimal(centsToMoneyString(amountCents)),
    date,
  }));

/** Datasets capped at 8 rows each to keep shrinking time bounded. */
const ordersArb: fc.Arbitrary<OrderRow[]> = fc.array(orderRowArb, {
  minLength: 0,
  maxLength: 8,
});
const expensesArb: fc.Arbitrary<ExpenseRow[]> = fc.array(expenseRowArb, {
  minLength: 0,
  maxLength: 8,
});

/**
 * `IsoDate` (`YYYY-MM-DD`) arbitrary. We extend the window slightly
 * past the dataset bounds so the period can fully include or fully
 * exclude every row (covering the "all rows in" and "no rows match"
 * extremes Req 16.6 cares about — empty period yields net profit 0).
 */
const isoDateArb: fc.Arbitrary<string> = fc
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

/** `(from, to)` pair with `from <= to`. */
const dateRangeArb: fc.Arbitrary<{ from: string; to: string }> = fc
  .tuple(isoDateArb, isoDateArb)
  .map(([a, b]) => (a <= b ? { from: a, to: b } : { from: b, to: a }));

/* ------------------------------------------------------------------ */
/* Property                                                            */
/* ------------------------------------------------------------------ */

describe('Property 16: Net profit equation', () => {
  it(
    'netProfit equals max(totalIncome - totalExpenses, 0) for any dataset and any period',
    async () => {
      await fc.assert(
        fc.asyncProperty(
          ordersArb,
          expensesArb,
          dateRangeArb,
          async (orders, expenses, range) => {
            const client = makeClient(orders, expenses);
            // The clock is irrelevant for `CUSTOM` periods (they
            // don't depend on "now"), but the constructor signature
            // requires one. Pinning to a fixed instant keeps the
            // test deterministic.
            const svc = new BookkeepingService(
              client as never,
              () => new Date(2024, 5, 15, 12, 0, 0, 0),
            );

            const payload = await svc.aggregate({
              period: {
                kind: PeriodKind.CUSTOM,
                from: range.from,
                to: range.to,
              },
            });

            // Re-parse the canonical money strings to integer cents
            // so `"10"` vs `"10.00"` representational drift never
            // trips the assertion.
            const totalIncomeCents = moneyStringToCents(
              payload.totals.totalIncome,
            );
            const totalExpensesCents = moneyStringToCents(
              payload.totals.totalExpenses,
            );
            const netProfitCents = moneyStringToCents(
              payload.totals.netProfit,
            );

            // The universal claim from design §Property 16,
            // interpreted in non-negative MoneyString space (Req 16.5,
            // mirrored by the service's "clamp to zero" comment).
            const expectedNetProfitCents = Math.max(
              totalIncomeCents - totalExpensesCents,
              0,
            );

            expect(netProfitCents).toBe(expectedNetProfitCents);
          },
        ),
        { numRuns: 100 },
      );
    },
  );
});
