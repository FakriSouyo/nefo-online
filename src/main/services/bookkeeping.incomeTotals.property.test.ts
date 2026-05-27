// Feature: nefo-pos, Property 15: For any dataset of Orders and any period [start, end], total_income(period) equals the sum of final_price over Orders with status = PAID and created_at in [start, end]. Cash and QRIS partitions equal the same sum filtered by the linked Payment's method.
/**
 * Property test for income totals correctness
 * (design §Correctness Properties — Property 15).
 *
 * Property statement (design.md §Property 15):
 *
 *   For any dataset of Orders and any period `[start, end]`,
 *   `total_income(period)` equals the sum of `final_price` over
 *   Orders with `status = PAID` and `created_at in [start, end]`.
 *   Cash and QRIS partitions equal the same sum filtered by the
 *   linked Payment's method.
 *
 * Validates: Requirements 15.1, 15.2, 15.3
 *
 * Test strategy
 * --------------------------------------------------------------------
 * The income totals property spans `BookkeepingService.aggregate`
 * and the three `prisma.order.aggregate` calls it issues in parallel
 * (one for the unrestricted total, one filtered to `payment_method =
 * CASH`, one filtered to `payment_method = QRIS`). To exercise the
 * orchestration without setting up a real SQLite database (the
 * `property` project budgets 30s for 100+ iterations — see
 * `vitest.workspace.ts`), we drive the service against a fixture-
 * style PrismaClient stub that mirrors the production database's
 * contract for the where-clauses Property 15 quantifies over:
 *
 *   - `where.status` (always `PAID` for income aggregates)
 *   - `where.created_at.gte` / `.lte` (the period bounds)
 *   - `where.payment_method` (only present on the cash / qris arms)
 *   - `_sum: { final_price: true }` on the aggregate result
 *
 * The service additionally calls `expense.aggregate`,
 * `expense.groupBy`, and `orderItem.findMany`. Property 15 is silent
 * on those branches, but the stub implements them as no-ops so the
 * service's `Promise.all` resolves and returns its full payload.
 * Property 14 (income split) and Property 29 (period boundaries)
 * cover the related claims, and they each have their own dedicated
 * property tests in tasks 6.10 and 6.13.
 *
 * For each iteration:
 *
 *   1. Generate an arbitrary dataset of Order rows varying every
 *      field Property 15 quantifies over: `status` across `PAID`,
 *      `CANCELLED`, `REFUNDED` (so the status-filter branch of the
 *      property is non-trivially exercised), `payment_method`
 *      across `CASH`/`QRIS`, `final_price` across the full money
 *      range, and `created_at` across a calendar-day span wide
 *      enough that the random period can include / exclude rows.
 *   2. Generate an arbitrary `CUSTOM` period `[from, to]` with
 *      `from <= to`. We use `CUSTOM` because Property 15 ranges
 *      over arbitrary periods, and `CUSTOM` is the only `PeriodKind`
 *      that lets the test choose its own boundary dates without
 *      depending on a wall-clock factory. The other `PeriodKind`s
 *      (`TODAY`, `THIS_WEEK`, `THIS_MONTH`) reduce to a custom
 *      range internally — they share the same aggregation pipeline.
 *   3. Call `svc.aggregate({ period: { kind: CUSTOM, from, to } })`.
 *   4. Compute the **expected** totals in JS using the canonical
 *      predicate from the property statement:
 *
 *        total_income = sum(final_price) over PAID rows where
 *                       created_at in [startAt, endAt]
 *        cash_income  = same, restricted to payment_method = CASH
 *        qris_income  = same, restricted to payment_method = QRIS
 *
 *      Sums are kept in integer cents to avoid IEEE-754 drift —
 *      the same trick the production service uses (see
 *      `decimalToCents` / `centsToMoney` in `bookkeeping.service.ts`).
 *   5. Assert the service's returned `totals.totalIncome`,
 *      `totals.cashIncome`, and `totals.qrisIncome` equal the
 *      expected values when re-parsed back to cents. The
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
 *   - Dataset size is drawn from `[0, 12]`. The lower bound covers
 *     the empty-dataset claim Req 15.6 makes implicitly (zero in
 *     equals zero out). The upper bound keeps shrinking time
 *     bounded.
 *   - `created_at` is drawn at noon local time (12:00:00) on a
 *     random calendar day in the dataset window. Pinning the
 *     intra-day instant means a row's inclusion in the period
 *     depends only on the calendar-day comparison, so the test's
 *     expected-set computation matches the service's local-time
 *     `[start-of-day, end-of-day]` mapping by construction.
 *   - `final_price` is drawn in integer cents from
 *     `[0, 99_999_999_999]` (the same upper bound `MAX_MONEY_NUMBER`
 *     allows). The full range exercises the cents↔string round-trip
 *     across both `'X'` (zero-fraction) and `'X.YY'` formats.
 *   - `(from, to)` is drawn as a `YYYY-MM-DD` pair with `from <= to`
 *     where the dates frame the dataset's calendar window, with
 *     occasional out-of-range dates so the "no rows match" branch
 *     is also covered.
 *   - `status` is drawn uniformly across `PAID`, `CANCELLED`,
 *     `REFUNDED`. Including the terminal statuses confirms the
 *     status filter (Req 15.5) holds — non-PAID rows must not
 *     contribute to any of the three income totals.
 */
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import {
  OrderStatus,
  PaymentMethod,
  PeriodKind,
} from '@shared/domain/enums';

import { BookkeepingService } from './bookkeeping.service';

/* ------------------------------------------------------------------ */
/* Row shape                                                           */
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
 * test produces look identical to what `pos.service.ts` would have
 * persisted.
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
/* PrismaClient fixture                                                */
/* ------------------------------------------------------------------ */

/**
 * Sum `final_price` (in integer cents) across rows that satisfy the
 * where-clause shape `BookkeepingService.aggregate` issues for income
 * totals. Returns the value Prisma would have produced — the service
 * unwraps `_sum.final_price` through `decimalToCents`, so we return
 * the canonical money string form (or `null` for an empty result, the
 * shape Prisma emits when there are no matching rows).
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

interface AggregateArgs {
  where?: {
    status?: string;
    payment_method?: string;
    created_at?: { gte?: Date; lte?: Date };
  };
  _sum?: { final_price?: boolean; amount?: boolean };
  _count?: { _all?: boolean };
}

/**
 * Build a fixture-style PrismaClient stand-in for the methods
 * `BookkeepingService.aggregate` invokes. The income aggregates
 * (the only ones Property 15 cares about) compute their `_sum`
 * exactly the way Prisma would. The expense aggregate, expense
 * groupBy, and orderItem findMany branches return empty / zero
 * shapes — those are owned by other properties (16, 29) and are
 * not exercised here.
 */
function makeClient(rows: ReadonlyArray<OrderRow>): {
  order: { aggregate: ReturnType<typeof vi.fn> };
  expense: {
    aggregate: ReturnType<typeof vi.fn>;
    groupBy: ReturnType<typeof vi.fn>;
  };
  orderItem: { findMany: ReturnType<typeof vi.fn> };
} {
  return {
    order: {
      aggregate: vi.fn(async (args: AggregateArgs) => {
        const cents = sumFinalPriceCents(rows, args.where ?? {});
        // Prisma returns `null` for `_sum` when no rows match; the
        // service's null-guard branch is exercised by the
        // empty-dataset iterations of the property generator.
        const finalPrice = cents > 0 ? decimal(centsToMoneyString(cents)) : null;
        return { _sum: { final_price: finalPrice } };
      }),
    },
    expense: {
      // Property 15 is silent on expenses; return the empty shape.
      aggregate: vi.fn(async () => ({ _sum: { amount: null } })),
      groupBy: vi.fn(async () => []),
    },
    orderItem: {
      findMany: vi.fn(async () => []),
    },
  };
}

/* ------------------------------------------------------------------ */
/* Arbitraries                                                         */
/* ------------------------------------------------------------------ */

/** Dataset window — calendar days the test draws `created_at` from. */
const DATASET_MIN = new Date(2024, 0, 1, 0, 0, 0, 0);
const DATASET_MAX = new Date(2024, 11, 31, 0, 0, 0, 0);

/**
 * Calendar-date arbitrary returning a `Date` at noon local time on a
 * day in the dataset window. Pinning the intra-day instant means a
 * row's inclusion in the period depends only on the calendar-day
 * comparison, which lines up exactly with the service's local-time
 * `[start-of-day, end-of-day]` mapping.
 */
const createdAtArb: fc.Arbitrary<Date> = fc
  .date({ min: DATASET_MIN, max: DATASET_MAX, noInvalidDate: true })
  .map(
    (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0),
  );

/**
 * Money cent amount in `[0, 999_999_999_99]`. The lower bound covers
 * the zero-final-price case (e.g. a 100% discount), the upper bound
 * matches `MAX_MONEY_NUMBER` from `shared/domain/money.ts`.
 */
const moneyCentsArb: fc.Arbitrary<number> = fc.integer({
  min: 0,
  max: 99_999_999_999,
});

/** Single Order row arbitrary spanning every field Property 15 quantifies over. */
const orderRowArb: fc.Arbitrary<OrderRow> = fc
  .tuple(
    fc.constantFrom(
      OrderStatus.PAID,
      OrderStatus.CANCELLED,
      OrderStatus.REFUNDED,
    ),
    fc.constantFrom(PaymentMethod.CASH, PaymentMethod.QRIS),
    moneyCentsArb,
    createdAtArb,
  )
  .map(([status, paymentMethod, finalCents, createdAt]) => ({
    status,
    payment_method: paymentMethod,
    final_price: decimal(centsToMoneyString(finalCents)),
    created_at: createdAt,
  }));

/** Dataset of 0..12 diverse Order rows. */
const datasetArb: fc.Arbitrary<OrderRow[]> = fc.array(orderRowArb, {
  minLength: 0,
  maxLength: 12,
});

/**
 * `IsoDate` (`YYYY-MM-DD`) arbitrary. We extend the window slightly
 * past the dataset bounds so the period can fully include or fully
 * exclude every row (covering the "all rows in" and "no rows match"
 * extremes Req 15.6 cares about).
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
/* Boundary helpers (mirror the service)                               */
/* ------------------------------------------------------------------ */

/**
 * Local-time start-of-day for an `IsoDate`. Mirrors
 * `bookkeeping.service.ts.parseIsoDateParts` + the boundary
 * construction the service does for `CUSTOM` ranges, so the
 * predicate the test computes matches the service's filter exactly.
 */
function localStartOfDay(iso: string): Date {
  const [y, m, d] = iso.split('-').map((s) => Number(s));
  return new Date(y!, m! - 1, d!, 0, 0, 0, 0);
}

/** Local-time end-of-day for an `IsoDate`. */
function localEndOfDay(iso: string): Date {
  const [y, m, d] = iso.split('-').map((s) => Number(s));
  return new Date(y!, m! - 1, d!, 23, 59, 59, 999);
}

/* ------------------------------------------------------------------ */
/* Property                                                            */
/* ------------------------------------------------------------------ */

describe('Property 15: Income totals correctness', () => {
  it(
    'totalIncome / cashIncome / qrisIncome equal the predicate-defined sums for any dataset and any period',
    async () => {
      await fc.assert(
        fc.asyncProperty(
          datasetArb,
          dateRangeArb,
          async (rows, range) => {
            const client = makeClient(rows);
            // The clock is irrelevant for `CUSTOM` periods (they
            // don't depend on "now"), but the constructor signature
            // requires one. Use a fixed instant so any future drift
            // surfaces in `period.startAt` / `period.endAt` rather
            // than hiding behind a moving target.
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

            // Build the expected totals using the canonical predicate
            // from the property statement: sum `final_price` over
            // PAID Orders whose `created_at` falls in the local-time
            // `[start-of-day(from), end-of-day(to)]` window.
            const startAt = localStartOfDay(range.from);
            const endAt = localEndOfDay(range.to);
            const expectedTotalCents = sumFinalPriceCents(rows, {
              status: OrderStatus.PAID,
              created_at: { gte: startAt, lte: endAt },
            });
            const expectedCashCents = sumFinalPriceCents(rows, {
              status: OrderStatus.PAID,
              payment_method: PaymentMethod.CASH,
              created_at: { gte: startAt, lte: endAt },
            });
            const expectedQrisCents = sumFinalPriceCents(rows, {
              status: OrderStatus.PAID,
              payment_method: PaymentMethod.QRIS,
              created_at: { gte: startAt, lte: endAt },
            });

            // Compare in integer cents so `"10"` vs `"10.00"`
            // representational drift never trips the assertion.
            expect(moneyStringToCents(payload.totals.totalIncome)).toBe(
              expectedTotalCents,
            );
            expect(moneyStringToCents(payload.totals.cashIncome)).toBe(
              expectedCashCents,
            );
            expect(moneyStringToCents(payload.totals.qrisIncome)).toBe(
              expectedQrisCents,
            );
          },
        ),
        { numRuns: 100 },
      );
    },
  );
});
