// Feature: nefo-pos, Property 13: Cancel/refund audit fields and income exclusion
/**
 * Property test for cancel/refund audit fields and income exclusion
 * (design §Correctness Properties — Property 13).
 *
 * Property statement (design.md §Property 13):
 *
 *   For any PAID Order `o` and any terminal status
 *   `T in {CANCELLED, REFUNDED}`, after transitioning `o` to `T`:
 *     - `o.status = T`,
 *     - `o.{T}_by = session.userId` and `o.{T}_at = now`,
 *     - For any period containing `o.created_at`, the Bookkeeping
 *       totals SHALL exclude `o.final_price`.
 *
 * Validates: Requirements 12.6, 12.7, 15.5
 *
 * Test strategy
 * --------------------------------------------------------------------
 * This test is a service-level integration property: it drives the
 * actual `SalesHistoryService.{cancel,refund}` *and* the actual
 * `BookkeepingService.aggregate` against a shared, mutable
 * in-memory PrismaClient stand-in. By exercising both services
 * over the same persisted state, the income-exclusion clause of
 * Property 13 is verified end-to-end (rather than via a canonical
 * predicate function), which is what the task contract requires:
 * "a subsequent `bookkeeping.aggregate(period)` for the relevant
 * period excludes that order from income totals".
 *
 * Property 13 has two clauses:
 *
 *   (a) Audit triplet — after transition, the persisted Order has
 *       `status = T`, `{T}_by = session.userId`, and
 *       `{T}_at = now`. The opposite audit pair is left untouched
 *       (both `null` for a PAID source, since Req 12.8 / Property
 *       12 only ever permits transitions originating from `PAID`).
 *
 *   (b) Income exclusion — for any period `[start, end]` containing
 *       `o.created_at`, `BookkeepingService.aggregate` excludes
 *       `o.final_price` from `totals.totalIncome` and from whichever
 *       of `totals.cashIncome` / `totals.qrisIncome` matches the
 *       order's payment method. Concretely, for the same period,
 *       the post-transition `totalIncome` is exactly
 *       `pre_totalIncome - o.final_price`, and the per-method
 *       partition that matches `o.payment_method` drops by the
 *       same amount, while the other per-method partition is
 *       unchanged.
 *
 * For each iteration:
 *
 *   1. Generate a `PAID` target Order with internally consistent
 *      decimal columns (subtotal/discount/final_price), a
 *      `payment_method` in `{CASH, QRIS}`, and a `created_at` in a
 *      fixed dataset window.
 *   2. Generate 0..6 *noise* orders with arbitrary status (across
 *      the full `OrderStatus` enum), arbitrary `payment_method`,
 *      and arbitrary `created_at` in the same window. Noise orders
 *      do not change between the pre- and post-transition reads,
 *      so their contribution to every aggregate is identical and
 *      cancels out of the delta — letting the assertion isolate
 *      the target's effect.
 *   3. Generate a `CUSTOM` period whose `[from, to]` brackets the
 *      target's local calendar day. This guarantees the period
 *      contains `target.created_at` (the precondition Property 13
 *      quantifies over) and exercises the
 *      `created_at: { gte, lte }` filter in `BookkeepingService`.
 *   4. Generate an Owner session and a target terminal status `T`
 *      drawn uniformly from `{CANCELLED, REFUNDED}`. Generate a
 *      deterministic clock instant; the service is constructed
 *      with `{ now: () => stampedAt }` so the audit timestamps are
 *      checkable against an exact value.
 *   5. Run `bookkeeping.aggregate({ period })` *before* the
 *      transition and capture the totals.
 *   6. Invoke `cancel` (when `T = CANCELLED`) or `refund` (when
 *      `T = REFUNDED`) and assert clause (a) on both the returned
 *      projection and the persisted row.
 *   7. Run `bookkeeping.aggregate({ period })` *after* the
 *      transition and assert clause (b):
 *        - `totalIncomeAfter = totalIncomeBefore - target.final_price`
 *        - the per-method partition matching `target.payment_method`
 *          drops by `target.final_price`, the other is unchanged.
 *
 * Iteration count: `numRuns: 100`, the minimum the design's testing
 * strategy requires (`vitest.workspace.ts` — `property` project,
 * design §Testing Strategy). Each iteration runs entirely in
 * memory; runtime stays well below the 30s project budget.
 *
 * Why we drive `BookkeepingService.aggregate` directly (not a
 * canonical predicate):
 * --------------------------------------------------------------------
 *   The existing `sales.auditFields.property.test.ts` validates the
 *   same Property 13 statement against a canonical predicate
 *   (`income(orders) = sum(final_price | status = PAID)`). That is
 *   the universal contract. This task asks for the *integration*
 *   form — verify that the production aggregator actually applies
 *   the contract by reading from the same persisted state. So this
 *   file complements the existing one by closing the loop with a
 *   real `BookkeepingService` call, catching regressions where
 *   `bookkeeping.service.ts` accidentally drops the
 *   `status = PAID` predicate.
 *
 * Fixture
 * --------------------------------------------------------------------
 * The fixture client is a single mutable orders array surfaced as
 * the union of read methods both services need:
 *
 *   - `order.findUnique({ where: { id }, select })` — used by
 *     `SalesHistoryService.transitionToTerminal` to read the source
 *     status. Honours `select` so the same call shape the service
 *     uses works.
 *   - `order.update({ where: { id }, data })` — used by
 *     `transitionToTerminal` to stamp the new status + audit pair.
 *     Mutates the in-memory row in place and returns the updated
 *     row in the shape `mapOrder` expects.
 *   - `order.aggregate({ where, _sum: { final_price } })` — used by
 *     `BookkeepingService.aggregate` to compute total / cash / qris
 *     income. Honours the `status`, `payment_method`, and
 *     `created_at: { gte, lte }` keys the production where-clause
 *     uses, and emits the canonical Decimal-`toString()` shape
 *     Prisma produces (`null` for empty selections).
 *   - `expense.aggregate`, `expense.groupBy`, `orderItem.findMany`
 *     return the empty-state shape — Property 13 is about income
 *     only, so seeding expenses or order-items adds no information.
 */
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import {
  ORDER_STATUS_VALUES,
  OrderStatus,
  PAYMENT_METHOD_VALUES,
  PaymentMethod,
  PeriodKind,
  Role,
} from '@shared/domain/enums';
import type { PeriodInput } from '@shared/ipc/contracts';
import type { SessionInfo } from '@shared/domain/types';

import { idArb, isoDateTimeArb } from '../../test/arbs';

import { BookkeepingService } from './bookkeeping.service';
import { SalesHistoryService } from './sales.service';

/* ------------------------------------------------------------------ */
/* Money helpers (integer cents)                                       */
/* ------------------------------------------------------------------ */

/**
 * Convert a canonical money string (`"X"` or `"X.YY"`) to integer
 * cents. Mirrors `decimalToCents` in `bookkeeping.service.ts` so the
 * fixture's per-row sums match what the service computes from the
 * same source rows.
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
 * Render integer cents back to the canonical decimal string the
 * Prisma `Decimal` runtime would emit via `.toString()`. Used by
 * the fixture's `_sum.final_price` projection so the service's
 * `decimalToCents` round-trip lands on the same number, and by the
 * seeded row's `subtotal/discount/final_price` `toString()` shims.
 */
function centsToDecimalString(cents: number): string {
  if (cents === 0) return '0';
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  const body =
    frac === 0
      ? String(whole)
      : `${whole}.${frac.toString().padStart(2, '0')}`;
  return negative ? `-${body}` : body;
}

/** Wrap a money string so `.toString()` returns its canonical form. */
function decimal(s: string): { toString(): string } {
  return { toString: () => s };
}

/* ------------------------------------------------------------------ */
/* Fixture row shape                                                   */
/* ------------------------------------------------------------------ */

/**
 * Mirrors the `OrderRow` shape both services read. Decimal columns
 * expose `toString()` returning a canonical decimal string; the
 * services pass the result through `parseMoneyString` (sales) or
 * `decimalToCents` (bookkeeping).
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
}

/* ------------------------------------------------------------------ */
/* Fixture-style PrismaClient stand-in                                 */
/* ------------------------------------------------------------------ */

interface AggregateArgs {
  where?: {
    status?: OrderStatus;
    payment_method?: PaymentMethod;
    created_at?: { gte?: Date; lte?: Date };
  };
  _sum?: { final_price?: boolean };
}

interface FixtureClient {
  order: {
    findUnique: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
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

interface Fixture {
  client: FixtureClient;
  /** Mutable persisted state — read after the transition. */
  orders: OrderRow[];
}

/**
 * Build the in-memory PrismaClient stand-in. The `orders` array is
 * shared across `findUnique`, `update`, and `aggregate` so the
 * sales-side `update` is observable to the subsequent bookkeeping
 * `aggregate` call. Only the read shapes both services actually
 * issue are implemented — keeping the fixture minimal.
 */
function makeFixture(seed: ReadonlyArray<OrderRow>): Fixture {
  const orders: OrderRow[] = seed.map((r) => ({ ...r }));

  const client: FixtureClient = {
    order: {
      findUnique: vi.fn(
        async ({
          where,
          select,
        }: {
          where: { id: string };
          select?: { id?: boolean; status?: boolean };
        }) => {
          const row = orders.find((o) => o.id === where.id);
          if (!row) return null;
          if (select) {
            // Mirror Prisma's behaviour: when `select` is supplied,
            // return only the requested keys.
            const projection: Partial<OrderRow> = {};
            if (select.id) projection.id = row.id;
            if (select.status) projection.status = row.status;
            return projection;
          }
          return row;
        },
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: {
            status: string;
            cancelled_by?: string;
            cancelled_at?: Date;
            refunded_by?: string;
            refunded_at?: Date;
          };
        }) => {
          const idx = orders.findIndex((o) => o.id === where.id);
          if (idx < 0) {
            throw new Error('Record to update not found');
          }
          const current = orders[idx]!;
          const updated: OrderRow = {
            ...current,
            status: data.status,
            cancelled_by: data.cancelled_by ?? current.cancelled_by,
            cancelled_at: data.cancelled_at ?? current.cancelled_at,
            refunded_by: data.refunded_by ?? current.refunded_by,
            refunded_at: data.refunded_at ?? current.refunded_at,
          };
          orders[idx] = updated;
          return updated;
        },
      ),
      aggregate: vi.fn(async (args: AggregateArgs) => {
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
          (acc, row) => acc + moneyToCents(row.final_price.toString()),
          0,
        );
        return {
          _sum: {
            final_price: { toString: () => centsToDecimalString(totalCents) },
          },
        };
      }),
    },
    expense: {
      aggregate: vi.fn(async () => ({ _sum: { amount: null } })),
      groupBy: vi.fn(async () => []),
    },
    orderItem: {
      findMany: vi.fn(async () => []),
    },
  };
  return { client, orders };
}

/* ------------------------------------------------------------------ */
/* Arbitraries                                                         */
/* ------------------------------------------------------------------ */

/**
 * Money cent amount in `[0, 999_999_999_99]` cents — the same range
 * `MAX_MONEY_NUMBER` allows. Used to build internally consistent
 * `(subtotal, discount, final_price)` triples for the seed orders.
 */
const moneyCentsArb: fc.Arbitrary<number> = fc.integer({
  min: 0,
  max: 99_999_999_999, // 999_999_999.99 in cents
});

/**
 * Date window the dataset rows live in. Wide enough that the
 * `from`/`to` generator below has room to bracket the target's
 * local calendar day on either side.
 */
const DATASET_MIN = new Date('2025-01-01T00:00:00Z');
const DATASET_MAX = new Date('2025-12-31T23:59:59Z');

const datasetDateArb: fc.Arbitrary<Date> = fc.date({
  min: DATASET_MIN,
  max: DATASET_MAX,
  noInvalidDate: true,
});

const orderStatusArb: fc.Arbitrary<OrderStatus> = fc.constantFrom(
  ...ORDER_STATUS_VALUES,
);

const paymentMethodArb: fc.Arbitrary<PaymentMethod> = fc.constantFrom(
  ...PAYMENT_METHOD_VALUES,
);

/**
 * Arbitrary internally-consistent `OrderRow` (status drawn from
 * the chosen pool). `(subtotal, discount, final_price)` is built
 * such that `final_price = max(subtotal - discount, 0)`. Property
 * 13 doesn't depend on that consistency — the bookkeeping aggregate
 * only reads `final_price` — but it makes shrunk counter-examples
 * realistic.
 *
 * `cancelled_*` and `refunded_*` are seeded as `null` for `PAID`
 * rows. For non-PAID seed rows we also leave them null because
 * Property 13 only reads them on the *target* (PAID source) row,
 * and we never transition the noise rows. That keeps the fixture
 * faithful enough without forcing the generator to build matching
 * audit shapes for terminal-status noise.
 */
function makeOrderRowArb(
  statusPool: ReadonlyArray<OrderStatus>,
): fc.Arbitrary<OrderRow> {
  return fc
    .tuple(
      idArb,
      fc.stringMatching(/^[0-9]{8}-[0-9]{4}$/),
      idArb,
      fc.constantFrom(...statusPool),
      moneyCentsArb,
      moneyCentsArb,
      paymentMethodArb,
      datasetDateArb,
    )
    .map(
      ([
        id,
        orderNumber,
        cashierId,
        status,
        subtotalCents,
        rawDiscountCents,
        paymentMethod,
        createdAt,
      ]) => {
        const discountCents = Math.min(rawDiscountCents, subtotalCents);
        const finalCents = Math.max(subtotalCents - discountCents, 0);
        return {
          id,
          order_number: orderNumber,
          cashier_id: cashierId,
          status,
          subtotal: decimal(centsToDecimalString(subtotalCents)),
          discount: decimal(centsToDecimalString(discountCents)),
          final_price: decimal(centsToDecimalString(finalCents)),
          payment_method: paymentMethod,
          created_at: createdAt,
          cancelled_by: null,
          cancelled_at: null,
          refunded_by: null,
          refunded_at: null,
        } satisfies OrderRow;
      },
    );
}

/** Target row: must be `PAID` (the only legal source for Property 13). */
const targetRowArb: fc.Arbitrary<OrderRow> = makeOrderRowArb([
  OrderStatus.PAID,
]);

/**
 * Noise rows: any status from the full enum. The dataset deliberately
 * includes `CANCELLED` / `REFUNDED` rows so the bookkeeping aggregate
 * exercises its `status = PAID` filter on real exclusion candidates.
 */
const noiseRowArb: fc.Arbitrary<OrderRow> = makeOrderRowArb(
  ORDER_STATUS_VALUES,
);

/** 0..6 noise rows. Upper bound keeps shrinking time bounded. */
const noiseRowsArb: fc.Arbitrary<OrderRow[]> = fc.array(noiseRowArb, {
  minLength: 0,
  maxLength: 6,
});

/** Render a `Date` to its local-time `YYYY-MM-DD`. */
function localIsoDate(d: Date): string {
  const y = d.getFullYear().toString().padStart(4, '0');
  const m = (d.getMonth() + 1).toString().padStart(2, '0');
  const day = d.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Build a `CUSTOM` `PeriodInput` whose local-time `[startAt, endAt]`
 * range provably contains the target's `created_at`. We pick `from`
 * to be on-or-before, and `to` to be on-or-after, the target's local
 * calendar day. The dataset window is `[2025-01-01, 2025-12-31]`, so
 * the period window can extend that range without falling outside
 * what the IPC schema accepts.
 *
 * Returns `(period, target)` together so the caller has a single
 * arbitrary to pass into `fc.asyncProperty`.
 */
const targetAndPeriodArb: fc.Arbitrary<{
  target: OrderRow;
  period: PeriodInput;
}> = targetRowArb.chain((target) => {
  const targetIso = localIsoDate(target.created_at);
  // `from` ranges from 2024-12-01 to the target's local date
  // (inclusive). `to` ranges from the target's local date to
  // 2026-01-31 (inclusive). This brackets the target on both sides.
  const fromArb = fc
    .date({
      min: new Date('2024-12-01T00:00:00Z'),
      max: new Date(`${targetIso}T12:00:00Z`),
      noInvalidDate: true,
    })
    .map(localIsoDate)
    // Defensive guard: timezone math at the dataset's local
    // boundary could in rare cases push `from` past `targetIso`.
    // Clamp to ensure the invariant holds in every iteration.
    .map((iso) => (iso <= targetIso ? iso : targetIso));
  const toArb = fc
    .date({
      min: new Date(`${targetIso}T12:00:00Z`),
      max: new Date('2026-01-31T23:59:59Z'),
      noInvalidDate: true,
    })
    .map(localIsoDate)
    .map((iso) => (iso >= targetIso ? iso : targetIso));
  return fc.tuple(fromArb, toArb).map(([from, to]) => ({
    target,
    period: { kind: PeriodKind.CUSTOM, from, to } as const,
  }));
});

/** Arbitrary Owner session — `cancel`/`refund` require a non-null caller. */
const ownerSessionArb: fc.Arbitrary<SessionInfo> = fc.record({
  userId: idArb,
  username: fc
    .stringMatching(/^[A-Za-z][A-Za-z0-9._-]{2,31}$/)
    .filter((s) => s.length >= 3 && s.length <= 32),
  role: fc.constant(Role.OWNER),
});

/** Choose `CANCELLED` or `REFUNDED` as the terminal target uniformly. */
const terminalArb: fc.Arbitrary<
  typeof OrderStatus.CANCELLED | typeof OrderStatus.REFUNDED
> = fc.constantFrom(OrderStatus.CANCELLED, OrderStatus.REFUNDED);

/* ------------------------------------------------------------------ */
/* Property                                                            */
/* ------------------------------------------------------------------ */

/**
 * Arbitrary `now` instant the bookkeeping clock is pinned to. The
 * value is irrelevant for `CUSTOM` periods (the boundaries come
 * from `from`/`to`), but the service still requires a clock factory.
 */
const NOW = new Date(2025, 5, 15, 12, 0, 0, 0);

describe('Property 13: Cancel/refund audit fields and income exclusion', () => {
  it(
    'cancel/refund stamps the audit triplet AND BookkeepingService.aggregate excludes the order from income totals',
    async () => {
      await fc.assert(
        fc.asyncProperty(
          targetAndPeriodArb,
          noiseRowsArb,
          ownerSessionArb,
          terminalArb,
          isoDateTimeArb,
          async ({ target, period }, noise, session, terminal, clockIso) => {
            // Noise rows must have ids distinct from the target so
            // the fixture's `findUnique`/`update` resolve to the
            // target reliably. Filter rather than re-generate to
            // keep the property check cheap.
            const distinctNoise = noise.filter((r) => r.id !== target.id);

            const fixture = makeFixture([target, ...distinctNoise]);
            const stampedAt = new Date(clockIso);

            const sales = new SalesHistoryService(
              fixture.client as never,
              { now: () => stampedAt },
            );
            const bookkeeping = new BookkeepingService(
              fixture.client as never,
              () => NOW,
            );

            // Pre-condition: the bookkeeping aggregate INCLUDES the
            // target's `final_price` because the period contains
            // its `created_at` and its status is currently `PAID`.
            const beforeResp = await bookkeeping.aggregate({ period });
            const totalIncomeBeforeCents = moneyToCents(
              beforeResp.totals.totalIncome,
            );
            const cashIncomeBeforeCents = moneyToCents(
              beforeResp.totals.cashIncome,
            );
            const qrisIncomeBeforeCents = moneyToCents(
              beforeResp.totals.qrisIncome,
            );

            // Act: cancel or refund the target. Both call into the
            // shared `transitionToTerminal`; the property must hold
            // for either entry point.
            const response =
              terminal === OrderStatus.CANCELLED
                ? await sales.cancel({ id: target.id }, session)
                : await sales.refund({ id: target.id }, session);

            /* ---- Clause (a): audit triplet on the projection ---- */
            const returned = response.order;
            expect(returned.status).toBe(terminal);
            if (terminal === OrderStatus.CANCELLED) {
              expect(returned.cancelledBy).toBe(session.userId);
              expect(returned.cancelledAt).toBe(stampedAt.toISOString());
              expect(returned.refundedBy).toBeNull();
              expect(returned.refundedAt).toBeNull();
            } else {
              expect(returned.refundedBy).toBe(session.userId);
              expect(returned.refundedAt).toBe(stampedAt.toISOString());
              expect(returned.cancelledBy).toBeNull();
              expect(returned.cancelledAt).toBeNull();
            }

            /* ---- Clause (a): audit triplet on the persisted row -- */
            // Reading from `fixture.orders` (rather than trusting
            // the response) confirms the write reached the
            // persistence layer — Property 13's "after transitioning
            // `o`" clause talks about persisted state, not just the
            // response payload.
            const persisted = fixture.orders.find((o) => o.id === target.id);
            expect(persisted).toBeDefined();
            expect(persisted!.status).toBe(terminal);
            if (terminal === OrderStatus.CANCELLED) {
              expect(persisted!.cancelled_by).toBe(session.userId);
              expect(persisted!.cancelled_at).toEqual(stampedAt);
              expect(persisted!.refunded_by).toBeNull();
              expect(persisted!.refunded_at).toBeNull();
            } else {
              expect(persisted!.refunded_by).toBe(session.userId);
              expect(persisted!.refunded_at).toEqual(stampedAt);
              expect(persisted!.cancelled_by).toBeNull();
              expect(persisted!.cancelled_at).toBeNull();
            }

            /* ---- Clause (b): bookkeeping income exclusion -------- */
            // The post-transition aggregate runs against the same
            // mutated `orders` array, so it sees the target's new
            // `status = T`. The bookkeeping `status = PAID` filter
            // therefore excludes the target while every noise row
            // remains exactly as before — meaning the totals delta
            // is exactly `-target.final_price` on `totalIncome` and
            // on whichever per-method partition matches the target.
            const afterResp = await bookkeeping.aggregate({ period });
            const totalIncomeAfterCents = moneyToCents(
              afterResp.totals.totalIncome,
            );
            const cashIncomeAfterCents = moneyToCents(
              afterResp.totals.cashIncome,
            );
            const qrisIncomeAfterCents = moneyToCents(
              afterResp.totals.qrisIncome,
            );

            const targetFinalCents = moneyToCents(
              target.final_price.toString(),
            );

            expect(totalIncomeAfterCents).toBe(
              totalIncomeBeforeCents - targetFinalCents,
            );

            if (target.payment_method === PaymentMethod.CASH) {
              expect(cashIncomeAfterCents).toBe(
                cashIncomeBeforeCents - targetFinalCents,
              );
              expect(qrisIncomeAfterCents).toBe(qrisIncomeBeforeCents);
            } else {
              expect(qrisIncomeAfterCents).toBe(
                qrisIncomeBeforeCents - targetFinalCents,
              );
              expect(cashIncomeAfterCents).toBe(cashIncomeBeforeCents);
            }
          },
        ),
        { numRuns: 100 },
      );
    },
    30_000,
  );
});
