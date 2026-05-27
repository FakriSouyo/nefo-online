// Feature: nefo-pos, Property 30: Sales-list ordering invariant
/**
 * Property test for `sales.list` ordering invariant
 * (design §Correctness Properties — Property 30).
 *
 * Property statement (design.md §Property 30):
 *
 *   *For any* dataset of Orders, `sales.list` returns Orders ordered
 *   by `(created_at DESC, order_number ASC)`.
 *
 * Validates: Requirements 12.1
 *
 * Test strategy
 * --------------------------------------------------------------------
 * The ordering invariant is owned by `SalesHistoryService.list`
 * (`sales.service.ts`), which builds the Prisma query
 *
 *   findMany({
 *     where,
 *     orderBy: [{ created_at: 'desc' }, { order_number: 'asc' }],
 *     include: { cashier: { select: { username: true } } },
 *   })
 *
 * and projects each row through `mapOrderListItem` without re-sorting.
 * The renderer therefore receives the rows in the order Prisma
 * returned them — and Prisma's `orderBy` is the contract Property 30
 * pins.
 *
 * To exercise the universal claim cheaply (the property project
 * budgets 30s for 100 iterations), we drive the service against a
 * fixture-style PrismaClient stub whose `order.findMany`:
 *
 *   1. Receives the same `orderBy` the service builds.
 *   2. Sorts the in-memory dataset according to **whatever orderBy
 *      the service supplied**, *not* a hard-coded `(created_at DESC,
 *      order_number ASC)`. This is critical: if the service passes
 *      the wrong fields or wrong directions, the stub will sort
 *      accordingly and the property assertion will detect the
 *      drift. If the service forgets to pass `orderBy` entirely, the
 *      stub leaves insertion order and the property fails for any
 *      dataset whose insertion order does not happen to match
 *      `(created_at DESC, order_number ASC)`.
 *   3. Honours the simple `where` clauses the search-free `list`
 *      call may still produce (none in this test, since we pass an
 *      empty filter).
 *
 * Each generator iteration:
 *
 *   1. Generates a dataset of `OrderRow`s in *arbitrary* insertion
 *      order. The dataset deliberately includes duplicates on
 *      `created_at` (drawn from a small pool of fixed instants) so
 *      the tie-breaker `(order_number ASC)` actually fires on most
 *      iterations. Without forced collisions the test would only
 *      exercise the primary key and silently miss a broken
 *      tie-breaker.
 *   2. Calls `svc.list({}, ownerSession)` with no filters. Owner so
 *      the staff-scoping override (Property 19) is not engaged —
 *      Property 30 is about the *ordering* the service requests, not
 *      the row-set the service narrows to.
 *   3. Asserts the returned `OrderListItem[]` `L` satisfies, for
 *      every adjacent pair `(L[i], L[i+1])`:
 *
 *        a. `L[i].createdAt >= L[i+1].createdAt`     (DESC primary)
 *        b. when timestamps are equal:
 *           `L[i].orderNumber <= L[i+1].orderNumber` (ASC tie-break)
 *
 *      Adjacency is sufficient because both relations are total
 *      orders; transitivity covers all `i < j` pairs without an
 *      `O(n^2)` scan.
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
 *   - Dataset size is drawn from `[0, 12]`. The lower bound covers
 *     the empty-list case (which trivially satisfies the ordering
 *     predicate). The upper bound keeps shrinking time bounded.
 *   - `created_at` values are drawn from a small pool of 4 fixed
 *     instants. With `n` rows in `[2, 12]` and 4 timestamp slots,
 *     duplicates are highly likely (pigeonhole), forcing the
 *     tie-breaker into play on the bulk of iterations.
 *   - `order_number` values are drawn from a generator producing the
 *     canonical `YYYYMMDD-NNNN` shape so the lexicographic ASC
 *     comparison the service relies on (string sort over fixed-width
 *     numeric components) is well-defined. Uniqueness is enforced
 *     via `fc.uniqueArray` on the Order id pool — see `orderRowArb`.
 *   - The stub starts the dataset in *insertion order* (the order
 *     fast-check generated, which has no relation to the target
 *     ordering). The service must request and project the correct
 *     ordering for the property to hold.
 */
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import { PaymentMethod, Role } from '@shared/domain/enums';
import type { SessionInfo } from '@shared/domain/types';

import { SalesHistoryService } from './sales.service';

/* ------------------------------------------------------------------ */
/* Shared session                                                      */
/* ------------------------------------------------------------------ */

/**
 * Owner session — Property 30 is about the ordering the service
 * requests, not staff scoping (Property 19), so the caller is an
 * Owner whose `cashier_id` filter remains untouched.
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
 * Mirrors the row shape `prisma.order.findMany` returns when the
 * service includes `{ cashier: { select: { username: true } } }`
 * (see `OrderRow` in `sales.service.ts`).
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
  where?: Record<string, unknown>;
  orderBy?: ReadonlyArray<Record<string, 'asc' | 'desc'>>;
  include?: { cashier?: unknown };
}

/**
 * In-memory PrismaClient stub for `prisma.order.findMany`. Sorts the
 * dataset using **whatever `orderBy` the service supplied** so the
 * property assertion validates the service's request directly:
 *
 *   - Right orderBy → result sorted as Property 30 demands → assert
 *     passes.
 *   - Wrong field / direction → stub sorts the wrong way → assert
 *     fails with a counter-example showing the drift.
 *   - No orderBy → stub leaves insertion order → assert fails for
 *     any dataset whose insertion order is not already
 *     `(created_at DESC, order_number ASC)`.
 *
 * The supported `orderBy` field universe is the one the service
 * actually uses (`created_at`, `order_number`); other fields are
 * compared with the natural `<`/`>` operators which is enough to
 * surface drift if a future revision references them.
 */
function makeFindMany(orders: ReadonlyArray<OrderRow>) {
  return vi.fn(async (args: FindManyArgs) => {
    const result = orders.slice();
    const orderBy = args.orderBy;
    if (Array.isArray(orderBy) && orderBy.length > 0) {
      result.sort((a, b) => {
        for (const clause of orderBy) {
          const entries = Object.entries(clause);
          if (entries.length === 0) continue;
          const [field, dir] = entries[0]!;
          const av = (a as unknown as Record<string, unknown>)[field];
          const bv = (b as unknown as Record<string, unknown>)[field];
          let cmp = 0;
          if (av instanceof Date && bv instanceof Date) {
            cmp = av.getTime() - bv.getTime();
          } else if (typeof av === 'string' && typeof bv === 'string') {
            cmp = av < bv ? -1 : av > bv ? 1 : 0;
          } else if (typeof av === 'number' && typeof bv === 'number') {
            cmp = av - bv;
          } else {
            // Fallback for any future column: compare via string form.
            const as = String(av);
            const bs = String(bv);
            cmp = as < bs ? -1 : as > bs ? 1 : 0;
          }
          if (cmp !== 0) return dir === 'desc' ? -cmp : cmp;
        }
        return 0;
      });
    }
    return result;
  });
}

interface FixtureClient {
  order: {
    findMany: ReturnType<typeof makeFindMany>;
  };
}

function makeClient(orders: ReadonlyArray<OrderRow>): FixtureClient {
  return { order: { findMany: makeFindMany(orders) } };
}

/* ------------------------------------------------------------------ */
/* Arbitraries                                                         */
/* ------------------------------------------------------------------ */

/**
 * Small pool of timestamps so `n` generated rows produce duplicates
 * on `created_at` with high probability — forcing the tie-breaker
 * `(order_number ASC)` into play.
 *
 * Picked across a few minutes within one calendar day; the absolute
 * values do not matter, only the controlled collision rate does.
 */
const TIMESTAMP_POOL: readonly Date[] = [
  new Date('2024-06-15T08:00:00Z'),
  new Date('2024-06-15T09:30:00Z'),
  new Date('2024-06-15T12:15:00Z'),
  new Date('2024-06-15T17:45:00Z'),
];

const createdAtArb: fc.Arbitrary<Date> = fc.constantFrom(...TIMESTAMP_POOL);

/**
 * Canonical `YYYYMMDD-NNNN` `order_number` arbitrary. The service
 * relies on lexicographic ASC over fixed-width numeric components, so
 * the generator emits exactly that shape across a wide enough range
 * to produce diverse comparisons (and occasional ties when paired
 * with the timestamp pool above).
 */
const orderNumberArb: fc.Arbitrary<string> = fc
  .tuple(
    fc.constantFrom('20240601', '20240615', '20240701', '20241015'),
    fc.integer({ min: 0, max: 9999 }),
  )
  .map(([day, n]) => `${day}-${n.toString().padStart(4, '0')}`);

/**
 * A single synthetic Order row. `id` and `order_number` are forced
 * unique-per-dataset via `fc.uniqueArray` below so the in-memory
 * stub's row identity matches the production database's primary-key
 * uniqueness guarantee (Property 8).
 */
const rawOrderRowArb: fc.Arbitrary<OrderRow> = fc
  .tuple(
    fc.stringMatching(/^o_[a-z0-9]{6,12}$/),
    orderNumberArb,
    createdAtArb,
  )
  .map(([id, orderNumber, createdAt]) => ({
    id,
    order_number: orderNumber,
    cashier_id: 'u_cashier',
    status: 'PAID',
    subtotal: { toString: () => '0' },
    discount: { toString: () => '0' },
    final_price: { toString: () => '0' },
    payment_method: PaymentMethod.CASH,
    created_at: createdAt,
    cancelled_by: null,
    cancelled_at: null,
    refunded_by: null,
    refunded_at: null,
    cashier: { username: 'cashier' },
  }));

/**
 * Dataset of 0..12 Order rows with unique `(id, order_number)`. The
 * insertion order is whatever fast-check generated — deliberately
 * unrelated to `(created_at DESC, order_number ASC)` so the service
 * must do the sorting work for the property to hold.
 */
const datasetArb: fc.Arbitrary<OrderRow[]> = fc.uniqueArray(rawOrderRowArb, {
  minLength: 0,
  maxLength: 12,
  selector: (row) => row.order_number,
});

/* ------------------------------------------------------------------ */
/* Property                                                            */
/* ------------------------------------------------------------------ */

describe('Property 30: Sales-list ordering invariant', () => {
  it(
    'sales.list returns orders sorted by (created_at DESC, order_number ASC) regardless of insertion order',
    async () => {
      await fc.assert(
        fc.asyncProperty(datasetArb, async (dataset) => {
          const client = makeClient(dataset);
          const svc = new SalesHistoryService(client as never);

          const { orders } = await svc.list({}, ownerSession);

          // Adjacency check is sufficient because both relations are
          // total orders; transitivity covers every `i < j` pair.
          for (let i = 0; i + 1 < orders.length; i += 1) {
            const left = orders[i]!;
            const right = orders[i + 1]!;
            const leftMs = new Date(left.createdAt).getTime();
            const rightMs = new Date(right.createdAt).getTime();

            // Primary: created_at DESC.
            if (leftMs < rightMs) {
              return false;
            }

            // Tie-break: when timestamps are equal, order_number ASC.
            if (leftMs === rightMs) {
              if (left.orderNumber > right.orderNumber) {
                return false;
              }
            }
          }
          return true;
        }),
        { numRuns: 100 },
      );
    },
    30_000,
  );

  it(
    'sales.list includes the (created_at DESC, order_number ASC) orderBy in its findMany call',
    async () => {
      // Lightweight regression check that the service's call shape
      // matches Property 30's contract on a single representative
      // dataset. Property assertion above covers the universal claim;
      // this confirms the call shape is built explicitly so a future
      // refactor that drops the orderBy fails fast.
      const dataset: OrderRow[] = [
        {
          id: 'o_seed_1',
          order_number: '20240615-0002',
          cashier_id: 'u_cashier',
          status: 'PAID',
          subtotal: { toString: () => '0' },
          discount: { toString: () => '0' },
          final_price: { toString: () => '0' },
          payment_method: PaymentMethod.CASH,
          created_at: new Date('2024-06-15T08:00:00Z'),
          cancelled_by: null,
          cancelled_at: null,
          refunded_by: null,
          refunded_at: null,
          cashier: { username: 'cashier' },
        },
      ];
      const client = makeClient(dataset);
      const svc = new SalesHistoryService(client as never);

      await svc.list({}, ownerSession);

      expect(client.order.findMany).toHaveBeenCalledTimes(1);
      const call = client.order.findMany.mock.calls[0]![0] as FindManyArgs;
      expect(call.orderBy).toEqual([
        { created_at: 'desc' },
        { order_number: 'asc' },
      ]);
    },
  );
});
