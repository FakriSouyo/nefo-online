// Feature: nefo-pos, Property 31: Filter AND-semantics
/**
 * Property test for `sales.list` filter AND-semantics
 * (design §Correctness Properties — Property 31).
 *
 * Property statement (design.md §Property 31):
 *
 *   *For any* sales-list filter F = {from, to, paymentMethod, cashierId,
 *   search} and *any* dataset of Orders, the set of rows returned by
 *   `sales.list(F)` equals the set of rows the reference AND-conjunction
 *   predicate selects from the dataset:
 *
 *     sales.list(F) ≡ { o ∈ dataset
 *                       | (F.from   ⇒ o.created_at >= startOfDay(F.from))
 *                       ∧ (F.to     ⇒ o.created_at <= endOfDay(F.to))
 *                       ∧ (F.method ⇒ o.payment_method === F.method)
 *                       ∧ (F.cashId ⇒ o.cashier_id    === F.cashId)
 *                       ∧ (F.search ⇒ o.order_number CI-includes F.search) }
 *
 * Validates: Requirements 12.2, 12.3
 *
 * Test strategy
 * --------------------------------------------------------------------
 * The AND-semantics property spans `Sales_History_Service.list` and the
 * Prisma where-clause it builds. Property 31 quantifies over *any*
 * dataset and *any* well-formed filter combination, so the test must
 * exercise an arbitrary input space cheaply. Following the same
 * fixture-style pattern as `bookkeeping.incomeSplit.property.test.ts`,
 * we drive the service against an in-memory `PrismaClient` stub that
 * mirrors the production database for the queries `list` issues:
 *
 *   - `prisma.order.findMany({ where, orderBy, include })` filters the
 *     in-memory Order rows by `created_at: { gte, lte }` (inclusive),
 *     `payment_method` (when set), and `cashier_id` (when set), and
 *     applies the `(created_at DESC, order_number ASC)` ordering. The
 *     stub also honours `include: { cashier: { select: { username } } }`
 *     so the service's `mapOrderListItem` projection succeeds.
 *
 * The `search` filter is applied **post-fetch** by the service in JS
 * (case-insensitive substring on `order_number`; SQLite via Prisma
 * does not expose `mode: 'insensitive'` for string filters), so the
 * stub does not implement it. The reference predicate below mirrors
 * the same "trim and bail on empty" rule the service uses for `search`
 * (Req 12.3).
 *
 * Each iteration:
 *
 *   1. Generate a diverse dataset of `OrderRow` values varying every
 *      field Property 31 quantifies over: `created_at` across a range
 *      of calendar days, `payment_method` across CASH/QRIS,
 *      `cashier_id` across a small pool, and `order_number` across
 *      `YYYYMMDD-NNNN` shapes plus deliberately-overlapping shorter
 *      fragments so the search filter has meaningful selectivity.
 *   2. Generate a filter `F` where each of {date range, paymentMethod,
 *      cashierId, search} is independently either omitted (`undefined`)
 *      or supplied. Biasing toward "supplied" exercises the
 *      multi-filter conjunction case where AND semantics actually
 *      matter; the all-omitted branch is still reachable.
 *   3. Compute the reference set of Order ids by applying the same
 *      AND-conjunction predicate to the in-memory dataset.
 *   4. Call `svc.list(F, ownerSession)` and assert the set of returned
 *      ids equals the reference set (set equality — both ⊆ directions).
 *
 * Set equality (rather than implication-only) is the key strengthening
 * over a "soundness-only" property test: it also catches the case
 * where the service drops rows that should have matched, e.g. a typo
 * that swaps `gte`/`lte`, or a `payment_method` filter that's silently
 * dropped from the where-clause.
 *
 * The session is always an Owner because Property 31 is about filter
 * semantics, not staff scoping. The `cashier_id = session.userId`
 * override for Staff sessions is owned by Property 19 and tested
 * separately.
 *
 * Iteration count: `numRuns: 100`, the minimum required by the design
 * (`vitest.workspace.ts` — `property` project, design §Testing
 * Strategy → "Minimum iterations per property: 100"). Each iteration
 * runs entirely in memory; runtime stays well below the 30s project
 * budget.
 *
 * Generator notes (input space)
 * --------------------------------------------------------------------
 *
 *   - Dataset size is drawn from `[1, 12]`. The lower bound keeps the
 *     property meaningful (a single-row dataset still exercises the
 *     filter), and the upper bound keeps shrinking time bounded.
 *   - `cashier_id` values are drawn from a small fixed pool of 4 ids
 *     so the filter has a non-trivial chance of matching multiple
 *     rows. A larger pool would push iterations toward "filter matches
 *     at most one row", reducing coverage of the AND-conjunction.
 *   - Order ids are generated unique per iteration so the set
 *     equality assertion can compare by id without ambiguity.
 *   - `created_at` rows are clamped to local-noon so the inclusive
 *     `[startOfDay, endOfDay]` boundary mapping in the service
 *     trivially covers the row whenever its calendar day falls inside
 *     `[from, to]`. This avoids a flaky boundary regime in which a
 *     row at 23:59:59.500 and a `to` mapped to 23:59:59.999 would
 *     diverge under timezone DST shifts.
 *   - `order_number` values are drawn from a mix of canonical
 *     `YYYYMMDD-NNNN` strings and deliberately-overlapping shorter
 *     fragments so the case-insensitive substring filter has a
 *     non-trivial selectivity.
 *   - The `search` filter is generated to often match a substring of
 *     at least one row's `order_number` (using a constant pool of
 *     stems like `"2024"`, `"-00"`) plus a random arm that exercises
 *     the empty-result branch.
 *   - `from` / `to` are drawn as `YYYY-MM-DD` strings inside a window
 *     slightly wider than the dataset range so the filter sometimes
 *     covers the whole dataset, sometimes lands outside it, and
 *     sometimes carves out a strict subset.
 */
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import {
  PAYMENT_METHOD_VALUES,
  PaymentMethod,
  Role,
} from '@shared/domain/enums';
import type { SessionInfo } from '@shared/domain/types';

import { SalesHistoryService } from './sales.service';

/* ------------------------------------------------------------------ */
/* Shared session                                                      */
/* ------------------------------------------------------------------ */

/**
 * Owner session — Property 31 is about filter AND-semantics, not
 * staff scoping (Property 19). An Owner caller's `cashierId` filter
 * is passed through verbatim so the test exercises the where-clause
 * the service builds, not the staff override.
 */
const ownerSession: SessionInfo = {
  userId: 'u_owner_property',
  username: 'owner',
  role: Role.OWNER,
};

/* ------------------------------------------------------------------ */
/* Row shape                                                           */
/* ------------------------------------------------------------------ */

/**
 * Mirrors the shape `sales.service.ts` reads via
 * `prisma.order.findMany`. Decimal columns expose `toString()` so the
 * service's `parseMoneyString(row.X.toString())` projection succeeds
 * (mirroring the production schema — see `OrderRow` in the service).
 */
interface OrderRow {
  id: string;
  order_number: string;
  cashier_id: string;
  status: string;
  subtotal: { toString(): string };
  discount: { toString(): string };
  final_price: { toString(): string };
  payment_method: string;
  created_at: Date;
  cancelled_by: string | null;
  cancelled_at: Date | null;
  refunded_by: string | null;
  refunded_at: Date | null;
  cashier: { username: string };
}

/* ------------------------------------------------------------------ */
/* PrismaClient fixture                                                */
/* ------------------------------------------------------------------ */

interface FindManyArgs {
  where?: {
    cashier_id?: string;
    payment_method?: string;
    created_at?: { gte?: Date; lte?: Date };
  };
  orderBy?: unknown;
  include?: { cashier?: unknown };
}

interface FixtureClient {
  order: {
    findMany: ReturnType<typeof vi.fn>;
  };
}

/**
 * Build an in-memory PrismaClient stand-in for the single query
 * `SalesHistoryService.list` issues.
 *
 * The stub honours the where-clause shape the service builds:
 *
 *   - `created_at.gte` / `.lte` : inclusive Date boundaries
 *   - `payment_method`          : exact equality
 *   - `cashier_id`              : exact equality
 *
 * It sorts by `(created_at DESC, order_number ASC)` to match the
 * production ordering (Property 30) so the service's projection
 * receives the same shape the real database would produce. The
 * service's case-insensitive `search` post-filter runs over this
 * projection in JS — Property 31 covers that branch through the
 * reference predicate, not the stub.
 */
function makeClient(orders: ReadonlyArray<OrderRow>): FixtureClient {
  const findMany = vi.fn(async (args: FindManyArgs) => {
    let result = orders.slice();
    const where = args.where ?? {};

    if (where.created_at?.gte) {
      const gte = where.created_at.gte.getTime();
      result = result.filter((o) => o.created_at.getTime() >= gte);
    }
    if (where.created_at?.lte) {
      const lte = where.created_at.lte.getTime();
      result = result.filter((o) => o.created_at.getTime() <= lte);
    }
    if (where.payment_method !== undefined) {
      result = result.filter(
        (o) => o.payment_method === where.payment_method,
      );
    }
    if (where.cashier_id !== undefined) {
      result = result.filter((o) => o.cashier_id === where.cashier_id);
    }

    result.sort((a, b) => {
      const dt = b.created_at.getTime() - a.created_at.getTime();
      if (dt !== 0) return dt;
      return a.order_number.localeCompare(b.order_number);
    });

    return result;
  });

  return { order: { findMany } };
}

/* ------------------------------------------------------------------ */
/* Boundary helpers                                                    */
/* ------------------------------------------------------------------ */

/**
 * Convert an `IsoDate` (`YYYY-MM-DD`) to the local-time start-of-day
 * instant the service uses for the inclusive `from` boundary
 * (`localStartOfDay` in `sales.service.ts`).
 */
function localStartOfDayMs(iso: string): number {
  const parts = iso.split('-');
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  return new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
}

/**
 * Convert an `IsoDate` (`YYYY-MM-DD`) to the local-time end-of-day
 * instant the service uses for the inclusive `to` boundary
 * (`localEndOfDay` in `sales.service.ts`).
 */
function localEndOfDayMs(iso: string): number {
  const parts = iso.split('-');
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  return new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
}

/* ------------------------------------------------------------------ */
/* Reference AND-conjunction predicate                                 */
/* ------------------------------------------------------------------ */

interface Filter {
  from?: string;
  to?: string;
  paymentMethod?: PaymentMethod;
  cashierId?: string;
  search?: string;
}

/**
 * Returns `true` iff `row` satisfies every supplied component of the
 * filter. This is the AND-conjunction Property 31 quantifies over —
 * the reference predicate the service's result set must equal.
 *
 * Mirrors the rules the service applies:
 *   - `from` / `to` map to local-time inclusive day boundaries.
 *   - `paymentMethod` and `cashierId` are exact equality.
 *   - `search` is case-insensitive substring on `order_number`;
 *     whitespace-only / empty input is treated as "no filter"
 *     (Req 12.3).
 */
function rowSatisfiesFilter(row: OrderRow, filter: Filter): boolean {
  const createdAtMs = row.created_at.getTime();
  if (filter.from !== undefined) {
    if (createdAtMs < localStartOfDayMs(filter.from)) return false;
  }
  if (filter.to !== undefined) {
    if (createdAtMs > localEndOfDayMs(filter.to)) return false;
  }
  if (filter.paymentMethod !== undefined) {
    if (row.payment_method !== filter.paymentMethod) return false;
  }
  if (filter.cashierId !== undefined) {
    if (row.cashier_id !== filter.cashierId) return false;
  }
  if (filter.search !== undefined) {
    const trimmed = filter.search.trim();
    if (trimmed.length > 0) {
      if (!row.order_number.toLowerCase().includes(trimmed.toLowerCase())) {
        return false;
      }
    }
  }
  return true;
}

/* ------------------------------------------------------------------ */
/* Arbitraries                                                         */
/* ------------------------------------------------------------------ */

/**
 * Cashier id pool. Small enough that the `cashierId` filter often
 * matches multiple rows and rarely matches none, which keeps the
 * filter exercise non-trivial.
 */
const CASHIER_POOL = ['u_a', 'u_b', 'u_c', 'u_d'] as const;

/** Calendar window the dataset rows live in. */
const DATASET_MIN = new Date('2024-01-01T00:00:00Z');
const DATASET_MAX = new Date('2024-12-31T00:00:00Z');

const cashierIdArb: fc.Arbitrary<string> = fc.constantFrom(...CASHIER_POOL);

const paymentMethodArb: fc.Arbitrary<PaymentMethod> = fc.constantFrom(
  ...PAYMENT_METHOD_VALUES,
);

/**
 * Calendar-date arbitrary inside the dataset window. Returns a `Date`
 * pinned at noon local time so the inclusive
 * `[startOfDay, endOfDay]` boundary mapping in the service trivially
 * covers it whenever its calendar day falls inside `[from, to]`.
 */
const datasetDateArb: fc.Arbitrary<Date> = fc
  .date({ min: DATASET_MIN, max: DATASET_MAX, noInvalidDate: true })
  .map(
    (d) =>
      new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0),
  );

/**
 * `order_number` arbitrary mixing canonical `YYYYMMDD-NNNN` shapes
 * with deliberately-overlapping shorter fragments. The overlap pool
 * (`2024`, `01`, `-00`) means the search filter has a meaningful
 * chance of selecting multiple rows.
 */
const orderNumberArb: fc.Arbitrary<string> = fc.oneof(
  fc
    .tuple(
      fc.constantFrom('2024', '2025'),
      fc.constantFrom('01', '06', '12'),
      fc.constantFrom('15', '20', '28'),
      fc.integer({ min: 0, max: 9999 }),
    )
    .map(
      ([y, m, d, n]) => `${y}${m}${d}-${n.toString().padStart(4, '0')}`,
    ),
  // Mixed-case variant exercises case-insensitive substring matching.
  fc
    .tuple(
      fc.constantFrom('A', 'a', 'X', 'x'),
      fc.integer({ min: 0, max: 9999 }),
    )
    .map(([p, n]) => `${p}${n.toString().padStart(4, '0')}`),
);

/** A single synthetic Order row with diverse fields. */
const orderRowArb = (uniqueId: string): fc.Arbitrary<OrderRow> =>
  fc
    .tuple(
      orderNumberArb,
      cashierIdArb,
      paymentMethodArb,
      datasetDateArb,
    )
    .map(([orderNumber, cashierId, paymentMethod, createdAt]) => ({
      id: uniqueId,
      order_number: orderNumber,
      cashier_id: cashierId,
      status: 'PAID',
      subtotal: { toString: () => '0' },
      discount: { toString: () => '0' },
      final_price: { toString: () => '0' },
      payment_method: paymentMethod,
      created_at: createdAt,
      cancelled_by: null,
      cancelled_at: null,
      refunded_by: null,
      refunded_at: null,
      cashier: { username: `user-${cashierId}` },
    }));

/**
 * Dataset of 1..12 diverse Order rows, each with a unique `id` so the
 * set-equality assertion can compare by id without ambiguity.
 */
const datasetArb: fc.Arbitrary<OrderRow[]> = fc
  .integer({ min: 1, max: 12 })
  .chain((n) =>
    fc.tuple(
      ...Array.from({ length: n }, (_v, i) =>
        orderRowArb(`o_${i.toString().padStart(2, '0')}`),
      ),
    ),
  );

/**
 * `IsoDate` arbitrary inside a window slightly wider than the
 * dataset's so the resulting filter sometimes covers the whole
 * dataset, sometimes lands outside it, and sometimes carves out a
 * strict subset.
 */
const isoDateArb: fc.Arbitrary<string> = fc
  .date({
    min: new Date(DATASET_MIN.getTime() - 86_400_000), // 1 day before
    max: new Date(DATASET_MAX.getTime() + 86_400_000), // 1 day after
    noInvalidDate: true,
  })
  .map((d) => {
    const y = d.getFullYear().toString().padStart(4, '0');
    const m = (d.getMonth() + 1).toString().padStart(2, '0');
    const day = d.getDate().toString().padStart(2, '0');
    return `${y}-${m}-${day}`;
  });

/**
 * `(from, to)` pair where `from <= to`. Property 31 is conditioned on
 * a well-formed filter; the inverse case (`from > to`) is the domain
 * of Req 12.10's `ValidationError("Invalid date range")` and is
 * tested separately.
 */
const dateRangeArb: fc.Arbitrary<{ from: string; to: string }> = fc
  .tuple(isoDateArb, isoDateArb)
  .map(([a, b]) => (a <= b ? { from: a, to: b } : { from: b, to: a }));

/**
 * Search-needle arbitrary. Mixes a fixed pool of substrings that
 * overlap with `orderNumberArb` with random short strings so the
 * filter has a non-trivial chance of selecting (or selecting nothing,
 * which exercises the empty-result branch).
 */
const searchArb: fc.Arbitrary<string> = fc.oneof(
  fc.constantFrom('2024', '-00', '0001', 'A', 'x', '12', '   '),
  fc.string({ minLength: 1, maxLength: 6 }).filter((s) => s.length > 0),
);

/**
 * Filter `F` — each component is independently either omitted
 * (`undefined`) or supplied. Property 31 quantifies over *any*
 * combination, including the all-omitted case (which collapses to
 * "every row in the dataset").
 */
const filterArb: fc.Arbitrary<Filter> = fc
  .record({
    range: fc.option(dateRangeArb, { nil: undefined }),
    paymentMethod: fc.option(paymentMethodArb, { nil: undefined }),
    cashierId: fc.option(cashierIdArb, { nil: undefined }),
    search: fc.option(searchArb, { nil: undefined }),
  })
  .map(({ range, paymentMethod, cashierId, search }) => {
    const f: Filter = {};
    if (range !== undefined) {
      f.from = range.from;
      f.to = range.to;
    }
    if (paymentMethod !== undefined) f.paymentMethod = paymentMethod;
    if (cashierId !== undefined) f.cashierId = cashierId;
    if (search !== undefined) f.search = search;
    return f;
  });

/* ------------------------------------------------------------------ */
/* Property                                                            */
/* ------------------------------------------------------------------ */

describe('Property 31: Filter AND-semantics', () => {
  it(
    'sales.list(F) equals the AND-conjunction reference filter for any dataset and any F',
    async () => {
      await fc.assert(
        fc.asyncProperty(
          datasetArb,
          filterArb,
          async (dataset, filter) => {
            const client = makeClient(dataset);
            const svc = new SalesHistoryService(client as never);

            const { orders } = await svc.list(filter, ownerSession);

            const referenceIds = new Set(
              dataset
                .filter((row) => rowSatisfiesFilter(row, filter))
                .map((row) => row.id),
            );
            const actualIds = new Set(orders.map((o) => o.id));

            expect(actualIds).toEqual(referenceIds);
          },
        ),
        { numRuns: 100 },
      );
    },
    30_000,
  );
});
