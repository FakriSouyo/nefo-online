// Feature: nefo-pos, Property 19: Staff sales scoping
/**
 * Property test for `sales.list` staff scoping invariant
 * (design §Correctness Properties — Property 19).
 *
 * Property statement (design.md §Property 19):
 *
 *   *For any* dataset of Orders and any session with role `STAFF`,
 *   `sales.list` SHALL return only Orders whose `cashier_id` equals
 *   `session.userId`.
 *
 * Validates: Requirements 4.4
 *
 * Test strategy
 * --------------------------------------------------------------------
 * The staff-scoping invariant is owned by `SalesHistoryService.list`
 * (`sales.service.ts`), which inspects `session.role` and forces
 * `where.cashier_id = session.userId` for `STAFF` callers regardless
 * of any caller-supplied `cashierId` filter. Owner callers reach the
 * underlying query with whatever `cashierId` they supplied (or none),
 * so the filter remains under caller control.
 *
 * Property 19 quantifies over *any* dataset of Orders and *any*
 * `STAFF` session. To exercise the orchestration cheaply (the
 * property project budgets 30s for 100 iterations), we drive the
 * service against a fixture-style PrismaClient stub that mirrors the
 * production database for the queries `list` issues:
 *
 *   - `prisma.order.findMany({ where, orderBy, include: { cashier } })`
 *     filters the in-memory rows by the same predicates the service
 *     constructs (`cashier_id` equality, `payment_method`, inclusive
 *     `created_at` window) and returns rows shaped like Prisma's
 *     projection — Decimal columns expose `toString()` and the
 *     `cashier` relation carries the `username` the service projects
 *     into `OrderListItem.cashierUsername`.
 *
 * The property is then a *conjunction* of two universal claims:
 *
 *   1. STAFF leg (the headline of Property 19): for any dataset and
 *      any `STAFF` user `X`, `list({...}, staffSession{X})` returns
 *      only orders where `cashier_id === X`. The dataset spans
 *      multiple cashier ids so the leg is non-trivial; the filter
 *      payload is arbitrary so we also exercise the override path
 *      (a STAFF caller asking for someone else's `cashierId` is
 *      still scoped to their own id).
 *   2. OWNER leg (the contrast that pins down "scoping applies *only*
 *      to STAFF"): for the same dataset and an OWNER session with
 *      no `cashierId` filter, `list({})` returns the full unscoped
 *      set (mod the universal filter predicates the service applies
 *      to both roles — none of which are exercised here, so the
 *      result is exactly the dataset projection). With a supplied
 *      `cashierId`, the OWNER leg returns exactly the rows whose
 *      `cashier_id` matches that value, demonstrating that Owner
 *      callers are *not* narrowed beyond their own request.
 *
 * For each iteration:
 *
 *   1. Generate a dataset of `OrderRow`s varying `cashier_id` across
 *      a small fixed pool, and `created_at` / `payment_method` /
 *      `order_number` across realistic ranges.
 *   2. Pick a staff `userId` `X` from the pool so the STAFF leg
 *      sometimes selects multiple rows, sometimes none, sometimes
 *      all (when every dataset row happens to share `X`).
 *   3. Run the STAFF leg: assert every returned order has
 *      `cashierId === X`.
 *   4. Run the OWNER-unscoped leg: assert the returned id set equals
 *      the dataset id set.
 *   5. Run the OWNER-scoped leg with a randomly-chosen pool member
 *      `Y` (which may or may not equal `X`): assert the returned id
 *      set equals `{ row.id : dataset row where cashier_id === Y }`.
 *
 * Iteration count: `numRuns: 100`, the minimum the design's testing
 * strategy requires (`vitest.workspace.ts` — `property` project,
 * design §Testing Strategy → "Minimum iterations per property:
 * 100"). Each iteration runs entirely in memory; runtime stays well
 * below the 30s project budget.
 *
 * Generator notes (input space)
 * --------------------------------------------------------------------
 *
 *   - The cashier pool has 4 ids so the STAFF leg has a non-trivial
 *     chance of matching multiple rows and a non-trivial chance of
 *     matching none. A larger pool would push too many iterations
 *     into the "STAFF caller sees zero rows" regime, which is the
 *     trivial case for this property.
 *   - Dataset size is drawn from `[1, 12]`. The lower bound keeps
 *     each iteration meaningful (a single-row dataset still
 *     exercises the scoping check); the upper bound keeps shrinking
 *     bounded.
 *   - We deliberately also generate a `cashierId` field in the input
 *     filter for the STAFF leg, drawn from a *different* pool member
 *     than `X` whenever possible. This exercises the "override"
 *     branch in the service: a STAFF caller asking for someone
 *     else's `cashierId` is still scoped to their own id (Req 4.4
 *     — the service owns the override, not the caller).
 *   - All Orders are PAID with zero monetary columns; Property 19 is
 *     about scoping, not money / status, so trivial values keep the
 *     fixture compact while still covering the scoping branches.
 */
import fc from 'fast-check';
import { describe, it, vi } from 'vitest';

import { PaymentMethod, Role } from '@shared/domain/enums';
import type { OrderListItem, SessionInfo } from '@shared/domain/types';

import { SalesHistoryService } from './sales.service';

/* ------------------------------------------------------------------ */
/* Row shape                                                           */
/* ------------------------------------------------------------------ */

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

/**
 * In-memory PrismaClient stub for `prisma.order.findMany`. Honours
 * exactly the where-clause shape `SalesHistoryService.list`
 * constructs:
 *
 *   - `cashier_id`              : exact equality (the predicate
 *                                  Property 19 hinges on)
 *   - `payment_method`          : exact equality
 *   - `created_at.gte` / `.lte` : inclusive Date boundaries
 *
 * Sorts by `(created_at DESC, order_number ASC)` to match the
 * service's `orderBy`, so the projection step receives the same
 * shape the production database would produce. Property 19 is about
 * scoping (which rows are visible) rather than ordering (Property
 * 30), so the test treats the result as an unordered set when
 * comparing.
 */
function makeFindMany(orders: ReadonlyArray<OrderRow>) {
  return vi.fn(async (args: FindManyArgs) => {
    let result = orders.slice();
    const where = args.where ?? {};

    if (where.cashier_id !== undefined) {
      result = result.filter((o) => o.cashier_id === where.cashier_id);
    }
    if (where.payment_method !== undefined) {
      result = result.filter((o) => o.payment_method === where.payment_method);
    }
    if (where.created_at?.gte) {
      const gte = where.created_at.gte.getTime();
      result = result.filter((o) => o.created_at.getTime() >= gte);
    }
    if (where.created_at?.lte) {
      const lte = where.created_at.lte.getTime();
      result = result.filter((o) => o.created_at.getTime() <= lte);
    }

    result.sort((a, b) => {
      const dt = b.created_at.getTime() - a.created_at.getTime();
      if (dt !== 0) return dt;
      return a.order_number.localeCompare(b.order_number);
    });

    return result;
  });
}

interface FixtureClient {
  order: { findMany: ReturnType<typeof makeFindMany> };
}

function makeClient(orders: ReadonlyArray<OrderRow>): FixtureClient {
  return { order: { findMany: makeFindMany(orders) } };
}

/* ------------------------------------------------------------------ */
/* Arbitraries                                                         */
/* ------------------------------------------------------------------ */

/**
 * Cashier id pool. Small enough that the STAFF caller's `userId`
 * has a non-trivial chance of matching multiple dataset rows, and
 * large enough that the OWNER-scoped leg sometimes selects a
 * non-empty proper subset.
 */
const CASHIER_POOL = ['u_alpha', 'u_bravo', 'u_charlie', 'u_delta'] as const;
type CashierId = (typeof CASHIER_POOL)[number];

const cashierIdArb: fc.Arbitrary<CashierId> = fc.constantFrom(...CASHIER_POOL);

const paymentMethodArb: fc.Arbitrary<PaymentMethod> = fc.constantFrom(
  PaymentMethod.CASH,
  PaymentMethod.QRIS,
);

/**
 * `created_at` arbitrary inside a fixed window. Calendar-day spread
 * is wide enough that any inclusive `[from, to]` filter would carve
 * out a non-trivial subset, but Property 19 doesn't supply such a
 * filter — it just needs distinct timestamps so the ordering branch
 * runs.
 */
const createdAtArb: fc.Arbitrary<Date> = fc.date({
  min: new Date('2024-01-01T00:00:00Z'),
  max: new Date('2024-12-31T23:59:59Z'),
  noInvalidDate: true,
});

/**
 * `order_number` arbitrary — canonical `YYYYMMDD-NNNN` shapes the
 * `pos.service.ts` allocator emits. Property 19 doesn't read this
 * column, but the service projection does, so the value has to be a
 * non-empty string.
 */
const orderNumberArb: fc.Arbitrary<string> = fc
  .tuple(
    fc.constantFrom('2024'),
    fc.constantFrom('01', '06', '12'),
    fc.constantFrom('15', '20', '28'),
    fc.integer({ min: 0, max: 9999 }),
  )
  .map(([y, m, d, n]) => `${y}${m}${d}-${n.toString().padStart(4, '0')}`);

const orderRowArb: fc.Arbitrary<OrderRow> = fc
  .tuple(
    fc.stringMatching(/^o_[a-z0-9]{6,12}$/),
    orderNumberArb,
    cashierIdArb,
    paymentMethodArb,
    createdAtArb,
  )
  .map(([id, orderNumber, cashierId, paymentMethod, createdAt]) => ({
    id,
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
 * Dataset of 1..12 diverse Order rows. Property 19's claim is
 * universal so it must hold for every size in this range, including
 * the singleton case (a single-row dataset still exercises the
 * scoping override).
 */
const datasetArb: fc.Arbitrary<OrderRow[]> = fc.array(orderRowArb, {
  minLength: 1,
  maxLength: 12,
});

/* ------------------------------------------------------------------ */
/* Sessions                                                            */
/* ------------------------------------------------------------------ */

function staffSession(userId: CashierId): SessionInfo {
  return {
    userId,
    username: `staff-${userId}`,
    role: Role.STAFF,
  };
}

const ownerSession: SessionInfo = {
  userId: 'u_owner',
  username: 'owner',
  role: Role.OWNER,
};

/* ------------------------------------------------------------------ */
/* Property                                                            */
/* ------------------------------------------------------------------ */

describe('Property 19: Staff sales scoping', () => {
  it(
    'STAFF callers see only their own orders; OWNER callers see the unscoped set',
    async () => {
      await fc.assert(
        fc.asyncProperty(
          datasetArb,
          cashierIdArb,
          // Caller-supplied `cashierId` filter for the STAFF leg —
          // the service must override this for STAFF sessions.
          fc.option(cashierIdArb, { nil: undefined }),
          // OWNER-scoped leg: a pool member to scope by, exercising
          // the "Owner callers retain control of the filter" branch.
          cashierIdArb,
          async (
            dataset,
            staffUserId,
            staffSuppliedCashierId,
            ownerScopedCashierId,
          ) => {
            const client = makeClient(dataset);
            const svc = new SalesHistoryService(client as never);

            /* ------------------------------------------------------ */
            /* STAFF leg                                               */
            /* ------------------------------------------------------ */
            // The caller-supplied `cashierId` is irrelevant for STAFF
            // — the service pins the predicate to `session.userId`
            // (Req 4.4). We pass it in deliberately to exercise the
            // override branch.
            const staffResult = await svc.list(
              staffSuppliedCashierId !== undefined
                ? { cashierId: staffSuppliedCashierId }
                : {},
              staffSession(staffUserId),
            );

            for (const row of staffResult.orders satisfies OrderListItem[]) {
              if (row.cashierId !== staffUserId) {
                return false;
              }
            }

            // The STAFF set must equal exactly the subset of the
            // dataset whose `cashier_id` matches the staff caller's
            // userId. (`only` in Property 19 is a two-sided
            // claim — no missing rows, no extra rows.)
            const expectedStaffIds = new Set(
              dataset
                .filter((d) => d.cashier_id === staffUserId)
                .map((d) => d.id),
            );
            const actualStaffIds = new Set(staffResult.orders.map((o) => o.id));
            if (expectedStaffIds.size !== actualStaffIds.size) return false;
            for (const id of expectedStaffIds) {
              if (!actualStaffIds.has(id)) return false;
            }

            /* ------------------------------------------------------ */
            /* OWNER leg — unscoped                                    */
            /* ------------------------------------------------------ */
            const ownerUnscopedResult = await svc.list({}, ownerSession);
            const expectedAllIds = new Set(dataset.map((d) => d.id));
            const actualOwnerIds = new Set(
              ownerUnscopedResult.orders.map((o) => o.id),
            );
            if (expectedAllIds.size !== actualOwnerIds.size) return false;
            for (const id of expectedAllIds) {
              if (!actualOwnerIds.has(id)) return false;
            }

            /* ------------------------------------------------------ */
            /* OWNER leg — caller-scoped                               */
            /* ------------------------------------------------------ */
            // Owners retain control of `cashierId`: the result is
            // exactly the rows the caller asked for, not a service-
            // imposed scope.
            const ownerScopedResult = await svc.list(
              { cashierId: ownerScopedCashierId },
              ownerSession,
            );
            const expectedScopedIds = new Set(
              dataset
                .filter((d) => d.cashier_id === ownerScopedCashierId)
                .map((d) => d.id),
            );
            const actualScopedIds = new Set(
              ownerScopedResult.orders.map((o) => o.id),
            );
            if (expectedScopedIds.size !== actualScopedIds.size) return false;
            for (const id of expectedScopedIds) {
              if (!actualScopedIds.has(id)) return false;
            }

            return true;
          },
        ),
        { numRuns: 100 },
      );
    },
    30_000,
  );
});
