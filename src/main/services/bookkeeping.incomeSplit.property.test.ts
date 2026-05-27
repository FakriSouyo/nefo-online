// Feature: nefo-pos, Property 14: Income split invariant
/**
 * Property test for the bookkeeping income split invariant
 * (design §Correctness Properties — Property 14).
 *
 * Property statement (design.md §Property 14):
 *
 *   *For any* dataset of Orders and any period `[start, end]`,
 *   `cash_income(period) + qris_income(period) = total_income(period)`.
 *
 * Validates: Requirements 15.4
 *
 * Test strategy
 * --------------------------------------------------------------------
 * The income split invariant is owned by `BookkeepingService.aggregate`
 * (`bookkeeping.service.ts`) which fans out three parallel
 * `db.order.aggregate({ _sum: { final_price } })` calls — one
 * unrestricted by `payment_method`, one filtered to `CASH`, one
 * filtered to `QRIS` — and projects the three sums into
 * `totals.totalIncome`, `totals.cashIncome`, `totals.qrisIncome`.
 *
 * Property 14 quantifies over *any* dataset of Orders and *any*
 * period. To exercise the universal claim cheaply, we drive the
 * service against a fixture-style PrismaClient stub that mirrors
 * the production database for the queries `aggregate` issues:
 *
 *   - `prisma.order.aggregate({ where, _sum: { final_price } })`
 *     filters the in-memory Order rows by `status`,
 *     `payment_method` (when set), and the inclusive
 *     `created_at` window, then sums `final_price` in integer cents
 *     and returns the canonical Decimal-`toString()` shape Prisma
 *     emits (`null` when the filter selects no rows).
 *   - `prisma.expense.aggregate` and `prisma.expense.groupBy` always
 *     return the empty-state shape — Property 14 is about income
 *     only, so seeding expenses adds no information.
 *   - `prisma.orderItem.findMany` returns `[]` for the same reason.
 *
 * The property is then: across the dataset and the chosen period,
 * `cashIncome + qrisIncome == totalIncome` (in integer cents).
 *
 * For each iteration:
 *
 *   1. Generate a dataset of `OrderRow`s varying every field the
 *      property quantifies over: `status` across the full
 *      `OrderStatus` enum (so cancelled / refunded rows are part
 *      of the input space — Req 15.5 demands they be excluded
 *      from every income aggregate, which preserves the split
 *      invariant by symmetric exclusion), `payment_method` across
 *      `CASH` / `QRIS`, `final_price` across the legal money range
 *      (including the 0 and `MAX_MONEY` boundaries), and
 *      `created_at` across a range of calendar days.
 *   2. Generate a `PeriodInput` ranging over all four `PeriodKind`s.
 *      For `CUSTOM` we draw a `from <= to` pair so the service
 *      never throws `ValidationError`. For `TODAY` / `THIS_WEEK` /
 *      `THIS_MONTH` we pin the clock to a deterministic instant
 *      so the boundaries are reproducible.
 *   3. Call `svc.aggregate({ period })` and assert
 *      `cashIncomeCents + qrisIncomeCents === totalIncomeCents`.
 *
 * Iteration count: `numRuns: 100`, the minimum the design's testing
 * strategy requires (`vitest.workspace.ts` — `property` project,
 * design §Testing Strategy → "Minimum iterations per property:
 * 100"). Each iteration runs entirely in memory; runtime stays well
 * below the 30s project budget.
 *
 * Why we don't compute a "ground-truth" cents total in the test:
 * --------------------------------------------------------------------
 *   Property 15 (income totals correctness, task 6.11) is the
 *   contract that says total / cash / qris each equal the sum of
 *   `final_price` over PAID Orders in the period filtered by method.
 *   Property 14's claim is narrower: regardless of *what* the three
 *   numbers are, they SHALL satisfy `cash + qris = total`. We assert
 *   exactly that, so a counter-example here points at the split
 *   invariant breaking (e.g. `total` summing rows the per-method
 *   sums excluded), not at the per-method math itself.
 *
 * Generator notes (input space)
 * --------------------------------------------------------------------
 *
 *   - Dataset size is drawn from `[0, 12]`. The lower bound covers
 *     the empty-state case (Req 15.6 — total / cash / qris all
 *     zero satisfies the invariant trivially). The upper bound
 *     keeps shrinking time bounded.
 *   - `status` is drawn from the full `OrderStatus` enum so the
 *     generator exercises rows the service must exclude. The
 *     invariant must still hold because the same exclusion applies
 *     to every per-method bucket.
 *   - `payment_method` is drawn from `{CASH, QRIS}`; v1 has no
 *     other values (`enums.ts`).
 *   - `final_price` is drawn from `moneyStringArb` so it covers
 *     `0`, `MAX_MONEY_STRING`, and a dense interior. Internal
 *     consistency of `subtotal` / `discount` is irrelevant for the
 *     income split invariant — the service only reads
 *     `final_price`.
 *   - `created_at` is drawn from a fixed window (2025-01-01 ..
 *     2025-12-31) so it sometimes falls inside / sometimes outside
 *     the chosen period, exercising both branches of the
 *     `created_at: { gte, lte }` filter.
 */
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import {
  ORDER_STATUS_VALUES,
  OrderStatus,
  PAYMENT_METHOD_VALUES,
  PaymentMethod,
  PeriodKind,
} from '@shared/domain/enums';
import type { MoneyString } from '@shared/domain/money';
import type { PeriodInput } from '@shared/ipc/contracts';

import { moneyStringArb } from '../../test/arbs';

import { BookkeepingService } from './bookkeeping.service';

/* ------------------------------------------------------------------ */
/* Fixture row shape                                                   */
/* ------------------------------------------------------------------ */

/**
 * Mirrors the shape `bookkeeping.service.ts` reads via
 * `prisma.order.aggregate`. We only carry the columns the service's
 * filter and `_sum` reference; the rest are immaterial to Property
 * 14.
 */
interface OrderRow {
  status: OrderStatus;
  payment_method: PaymentMethod;
  final_price: MoneyString;
  created_at: Date;
}

/* ------------------------------------------------------------------ */
/* Money helpers                                                       */
/* ------------------------------------------------------------------ */

/**
 * Convert a canonical money string (`"X"` or `"X.YY"`) to integer
 * cents. Mirrors `decimalToCents` in `bookkeeping.service.ts` so the
 * fixture sums match what the service computes from the same source
 * rows.
 */
function moneyToCents(value: string): number {
  const v = value.trim();
  const negative = v.startsWith('-');
  const body = negative ? v.slice(1) : v;
  const [intPart = '0', fracPart = ''] = body.split('.');
  const fracPadded = (fracPart + '00').slice(0, 2);
  const cents = Number(intPart) * 100 + Number(fracPadded);
  return negative ? -cents : cents;
}

/**
 * Render integer cents back to a canonical decimal string the
 * Prisma `Decimal` runtime would emit via `.toString()`. Used by
 * the fixture's `_sum.final_price` projection so the service's
 * `decimalToCents` round-trip lands on the same number.
 */
function centsToDecimalString(cents: number): string {
  if (cents === 0) return '0';
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  const body =
    frac === 0 ? String(whole) : `${whole}.${frac.toString().padStart(2, '0')}`;
  return negative ? `-${body}` : body;
}

/* ------------------------------------------------------------------ */
/* PrismaClient fixture                                                */
/* ------------------------------------------------------------------ */

interface AggregateArgs {
  where?: {
    status?: OrderStatus;
    payment_method?: PaymentMethod;
    created_at?: { gte?: Date; lte?: Date };
  };
  _sum?: { final_price?: boolean; amount?: boolean };
}

interface FixtureClient {
  order: {
    aggregate: ReturnType<typeof vi.fn>;
  };
  expense: {
    aggregate: ReturnType<typeof vi.fn>;
    groupBy: ReturnType<typeof vi.fn>;
  };
  orderItem: {
    findMany: ReturnType<typeof vi.fn>;
  };
}

/**
 * Build an in-memory PrismaClient stand-in for the queries
 * `BookkeepingService.aggregate` issues.
 *
 * `order.aggregate` honours the where-clause shape the service
 * builds: `status`, `payment_method`, and `created_at: { gte, lte }`
 * (inclusive). The expense and orderItem methods always return
 * empty-state because Property 14 is about the income split only —
 * expenses do not influence `totalIncome`, `cashIncome`, or
 * `qrisIncome`, and `byMenu` does not influence the totals
 * Property 14 references.
 *
 * The aggregate emits the same `_sum.final_price = null` shape
 * Prisma returns when the filter selects zero rows (matching the
 * production code path in `bookkeeping.service.ts`).
 */
function makeClient(orders: ReadonlyArray<OrderRow>): FixtureClient {
  const aggregate = vi.fn(async (args: AggregateArgs) => {
    const where = args.where ?? {};
    const filtered = orders.filter((row) => {
      if (where.status !== undefined && row.status !== where.status) {
        return false;
      }
      if (
        where.payment_method !== undefined &&
        row.payment_method !== where.payment_method
      ) {
        return false;
      }
      if (where.created_at?.gte) {
        if (row.created_at.getTime() < where.created_at.gte.getTime()) {
          return false;
        }
      }
      if (where.created_at?.lte) {
        if (row.created_at.getTime() > where.created_at.lte.getTime()) {
          return false;
        }
      }
      return true;
    });

    if (filtered.length === 0) {
      return { _sum: { final_price: null } };
    }

    const totalCents = filtered.reduce(
      (acc, row) => acc + moneyToCents(row.final_price),
      0,
    );
    return {
      _sum: {
        final_price: { toString: () => centsToDecimalString(totalCents) },
      },
    };
  });

  return {
    order: { aggregate },
    expense: {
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

/**
 * Date window the dataset rows live in. Wide enough that any
 * generated period (today/week/month/custom) sometimes overlaps and
 * sometimes does not, exercising both branches of the
 * `created_at: { gte, lte }` filter.
 */
const DATASET_MIN = new Date('2025-01-01T00:00:00Z');
const DATASET_MAX = new Date('2025-12-31T23:59:59Z');

const orderStatusArb: fc.Arbitrary<OrderStatus> = fc.constantFrom(
  ...ORDER_STATUS_VALUES,
);

const paymentMethodArb: fc.Arbitrary<PaymentMethod> = fc.constantFrom(
  ...PAYMENT_METHOD_VALUES,
);

const createdAtArb: fc.Arbitrary<Date> = fc.date({
  min: DATASET_MIN,
  max: DATASET_MAX,
  noInvalidDate: true,
});

const orderRowArb: fc.Arbitrary<OrderRow> = fc.record({
  status: orderStatusArb,
  payment_method: paymentMethodArb,
  final_price: moneyStringArb,
  created_at: createdAtArb,
});

/**
 * Dataset of 0..12 diverse Order rows. The lower bound of 0
 * exercises Req 15.6 (zero PAID orders ⇒ zero income, which
 * trivially satisfies `cash + qris = total`). Upper bound keeps
 * shrinking time bounded.
 */
const datasetArb: fc.Arbitrary<OrderRow[]> = fc.array(orderRowArb, {
  minLength: 0,
  maxLength: 12,
});

/**
 * `IsoDate` arbitrary inside a window slightly wider than the
 * dataset's so the resulting custom period sometimes covers the
 * whole dataset, sometimes lands outside it, and sometimes carves
 * out a strict subset.
 */
const isoDateArb: fc.Arbitrary<string> = fc
  .date({
    min: new Date('2024-12-01T00:00:00Z'),
    max: new Date('2026-01-31T23:59:59Z'),
    noInvalidDate: true,
  })
  .map((d) => {
    const y = d.getUTCFullYear().toString().padStart(4, '0');
    const m = (d.getUTCMonth() + 1).toString().padStart(2, '0');
    const day = d.getUTCDate().toString().padStart(2, '0');
    return `${y}-${m}-${day}`;
  });

/**
 * `PeriodInput` arbitrary covering all four `PeriodKind`s. For
 * `CUSTOM` we order `from <= to` so the service does not throw
 * `ValidationError("period", "Invalid date range")` (Property 14
 * is conditioned on a well-formed period).
 */
const periodArb: fc.Arbitrary<PeriodInput> = fc.oneof(
  fc.constant({ kind: PeriodKind.TODAY } as const),
  fc.constant({ kind: PeriodKind.THIS_WEEK } as const),
  fc.constant({ kind: PeriodKind.THIS_MONTH } as const),
  fc.tuple(isoDateArb, isoDateArb).map(([a, b]) => {
    const [from, to] = a <= b ? [a, b] : [b, a];
    return { kind: PeriodKind.CUSTOM, from, to } as const;
  }),
);

/* ------------------------------------------------------------------ */
/* Property                                                            */
/* ------------------------------------------------------------------ */

/**
 * Deterministic clock for the relative period kinds. 2025-06-15
 * 12:00:00 local time falls inside the dataset window so
 * `TODAY` / `THIS_WEEK` / `THIS_MONTH` all exercise non-empty
 * filter selections on at least some iterations.
 */
const NOW = new Date(2025, 5, 15, 12, 0, 0, 0);

describe('Property 14: Income split invariant', () => {
  it(
    'cashIncome + qrisIncome === totalIncome for any dataset and any period',
    async () => {
      await fc.assert(
        fc.asyncProperty(
          datasetArb,
          periodArb,
          async (dataset, period) => {
            const client = makeClient(dataset);
            const svc = new BookkeepingService(
              client as never,
              () => NOW,
            );

            const { totals } = await svc.aggregate({ period });

            const cashCents = moneyToCents(totals.cashIncome);
            const qrisCents = moneyToCents(totals.qrisIncome);
            const totalCents = moneyToCents(totals.totalIncome);

            expect(cashCents + qrisCents).toBe(totalCents);
          },
        ),
        { numRuns: 100 },
      );
    },
    30_000,
  );
});
