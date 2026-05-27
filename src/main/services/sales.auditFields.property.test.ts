// Feature: nefo-pos, Property 13: For any PAID Order o and any terminal status T in {CANCELLED, REFUNDED}, after transitioning o to T: o.status = T, o.{T}_by = session.userId and o.{T}_at = now, and for any period containing o.created_at, the Bookkeeping totals SHALL exclude o.final_price.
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
 * The audit-field portion of the property is owned by
 * `SalesHistoryService.transitionToTerminal` — the shared helper
 * that powers both `cancel` and `refund` (see `sales.service.ts`
 * §"Audit fields"). The income-exclusion portion is owned by every
 * income aggregator in the system (`Bookkeeping_Service`,
 * `Dashboard_Service`, the per-period totals embedded in PDF
 * reports). All of those aggregators implement the same exclusion
 * predicate: `Order.status = 'PAID'`. The design's §"Status filter"
 * (Dashboard) and Property 15 (Bookkeeping) make this explicit
 * because v1's status enum has only three values, so excluding
 * `CANCELLED` / `REFUNDED` is the same as filtering on `PAID`.
 *
 * To keep the property test focused on the contract and free of any
 * specific aggregator implementation, this test models income
 * aggregation as the canonical predicate from the spec:
 *
 *   income(orders) = sum(o.final_price) for o in orders where o.status = 'PAID'
 *
 * That predicate is the universal claim shared by every income
 * aggregator in the design. Verifying it here, against the post-
 * transition row, captures the property without coupling the test
 * to any one aggregator's wiring (Bookkeeping isn't even built yet
 * — Task 6.9). When the aggregators are implemented, their own
 * property tests (15, 16, 29, 17) will further validate that they
 * compute the same income predicate against persisted state.
 *
 * For each iteration:
 *
 *   1. Generate an arbitrary `PAID` Order row with internally
 *      consistent decimal columns (subtotal/discount/final_price)
 *      and non-null `cashier_id`, plus a non-null session and a
 *      target terminal status `T in {CANCELLED, REFUNDED}`.
 *   2. Seed the fixture PrismaClient stub with the order and assert
 *      pre-transition income contains the order's `final_price`.
 *   3. Invoke `cancel` (when `T = CANCELLED`) or `refund` (when
 *      `T = REFUNDED`) with the active session.
 *   4. Assert on the returned `{ order }` projection:
 *        - `order.status = T`
 *        - When `T = CANCELLED`:
 *            - `order.cancelledBy = session.userId`
 *            - `order.cancelledAt` is a non-null ISO timestamp equal
 *              to the injected clock's tick
 *            - `order.refundedBy = null` and `order.refundedAt = null`
 *        - When `T = REFUNDED`: symmetric (the cancel pair stays null).
 *   5. Assert on the persisted row (read back through the fixture):
 *        - Same audit-field invariants as above
 *        - The opposite audit pair stays exactly as it was before
 *          the transition (both `null` for a PAID source — Req 12.8
 *          guarantees we only ever transition from `PAID`, where
 *          both pairs are `null`).
 *   6. Compute post-transition income via the canonical predicate
 *      (`status = PAID`) and assert it equals
 *      `pre_income - order.final_price`. This is the universal claim
 *      "Bookkeeping totals SHALL exclude `o.final_price` for any
 *      period containing `o.created_at`": income drops by exactly
 *      `o.final_price` because exactly one row left the PAID set.
 *
 * Iteration count: `numRuns: 100`, the minimum the design's testing
 * strategy requires (`vitest.workspace.ts` — `property` project).
 *
 * The fixture
 * --------------------------------------------------------------------
 * `SalesHistoryService.transitionToTerminal` reads the order with
 * `db.order.findUnique({ select: { id, status } })` to validate the
 * source status, then writes through `db.order.update({ data })` to
 * stamp the terminal status and audit fields. The fixture below
 * implements both methods over a mutable `orders` array so each
 * iteration starts from a clean slate, and exposes the array so
 * the test can compute income totals before and after the
 * transition.
 *
 * The clock is injected through `SalesHistoryService`'s `now`
 * option so `cancelled_at`/`refunded_at` are deterministic and the
 * "non-null Date" claim is checkable against the exact instant the
 * service stamped (avoids flake from real-time drift).
 */
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import { OrderStatus, PaymentMethod, Role } from '@shared/domain/enums';
import type { SessionInfo } from '@shared/domain/types';

import { idArb, isoDateTimeArb } from '../../test/arbs';

import { SalesHistoryService } from './sales.service';

/* ------------------------------------------------------------------ */
/* Fixture row shape                                                   */
/* ------------------------------------------------------------------ */

/**
 * Mirrors `OrderRow` in `sales.service.ts`. Decimal columns expose
 * `toString()` returning a canonical decimal string — the service
 * passes the result through `parseMoneyString` to build the
 * `MoneyString` projection. `cashier` is included because
 * `mapOrder` does not read it (the audit-field path uses
 * `order.findUnique` then `order.update` without `include`), but
 * we keep the seed shape consistent with `mapOrder`'s expectations
 * to make the fixture portable for future tests.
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

/** Wrap a money string so `.toString()` returns its canonical form. */
function decimal(s: string): { toString(): string } {
  return { toString: () => s };
}

/* ------------------------------------------------------------------ */
/* Fixture-style PrismaClient stub                                     */
/* ------------------------------------------------------------------ */

interface FixtureClient {
  order: {
    findUnique: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
}

interface Fixture {
  client: FixtureClient;
  /** Mutable persisted state — read after the transition to verify writes. */
  orders: OrderRow[];
}

/**
 * Build an in-memory PrismaClient stand-in for `order.findUnique` /
 * `order.update`. Only the two methods `transitionToTerminal` calls
 * are implemented — keeping the fixture minimal.
 *
 * `findUnique` honours the `select: { id, status }` projection used
 * by the service (returning the full row works too, but staying
 * faithful to the call shape catches accidental coupling). `update`
 * mutates the matching row in place and returns the updated row in
 * the shape `mapOrder` expects (decimal columns wrapped via
 * `decimal()`).
 */
function makeFixture(seed: OrderRow): Fixture {
  const orders: OrderRow[] = [seed];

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
    },
  };
  return { client, orders };
}

/* ------------------------------------------------------------------ */
/* Income aggregation (canonical predicate)                             */
/* ------------------------------------------------------------------ */

/**
 * Canonical income predicate from design §Property 15 / §Status
 * filter: sum `final_price` over Orders with `status = PAID`. We
 * compute the sum in integer cents to avoid IEEE-754 drift, the
 * same trick the production aggregators use (see
 * `dashboard.service.ts` §"Money handling").
 */
function totalIncomeCents(rows: OrderRow[]): number {
  return rows
    .filter((r) => r.status === OrderStatus.PAID)
    .reduce((acc, r) => acc + moneyStringToCents(r.final_price.toString()), 0);
}

/**
 * Convert a money string (`"X"` or `"X.YY"`) to integer cents.
 * Mirrors `decimalToCents` in `dashboard.service.ts` so the test's
 * arithmetic matches what production aggregators would compute.
 */
function moneyStringToCents(s: string): number {
  const [intPart = '0', fracPart = ''] = s.split('.');
  return Number(intPart) * 100 + Number((fracPart + '00').slice(0, 2));
}

/* ------------------------------------------------------------------ */
/* Arbitraries                                                         */
/* ------------------------------------------------------------------ */

/**
 * Money cent amount in `[0, 999_999_999_99]` cents — the same range
 * `MAX_MONEY_NUMBER` allows. Used to build internally consistent
 * subtotal/discount/final_price triples for the seed order.
 */
const moneyCentsArb: fc.Arbitrary<number> = fc.integer({
  min: 0,
  max: 99_999_999_999, // 999_999_999.99 in cents
});

/** Render integer cents as a canonical money string. */
function centsToMoneyString(cents: number): string {
  if (cents <= 0) return '0';
  const whole = Math.trunc(cents / 100);
  const frac = cents % 100;
  return frac === 0 ? String(whole) : `${whole}.${frac.toString().padStart(2, '0')}`;
}

/**
 * Arbitrary internally-consistent PAID seed order with the audit
 * fields all `null`. The status is fixed to `PAID` because Property
 * 13 is universally quantified over PAID sources — the status
 * machine (Property 12) rejects any other source state and that
 * rejection is owned by Property 12's test, not this one.
 *
 * `(subtotal, discount, final_price)` is internally consistent
 * (`final_price = max(subtotal - discount, 0)`) but Property 13
 * doesn't depend on that invariant — it cares only about the
 * audit-field stamping and exclusion delta. The consistency makes
 * the seed look realistic and lets shrinking surface readable
 * counter-examples.
 */
const seedOrderArb: fc.Arbitrary<OrderRow> = fc
  .tuple(
    idArb,
    fc.stringMatching(/^[0-9]{8}-[0-9]{4}$/),
    idArb,
    moneyCentsArb,
    moneyCentsArb,
    fc.constantFrom(PaymentMethod.CASH, PaymentMethod.QRIS),
    isoDateTimeArb,
  )
  .map(([id, orderNumber, cashierId, subtotalCents, rawDiscountCents, paymentMethod, createdAt]) => {
    const discountCents = Math.min(rawDiscountCents, subtotalCents);
    const finalCents = Math.max(subtotalCents - discountCents, 0);
    return {
      id,
      order_number: orderNumber,
      cashier_id: cashierId,
      status: OrderStatus.PAID,
      subtotal: decimal(centsToMoneyString(subtotalCents)),
      discount: decimal(centsToMoneyString(discountCents)),
      final_price: decimal(centsToMoneyString(finalCents)),
      payment_method: paymentMethod,
      created_at: new Date(createdAt),
      cancelled_by: null,
      cancelled_at: null,
      refunded_by: null,
      refunded_at: null,
    } satisfies OrderRow;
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
const terminalArb: fc.Arbitrary<typeof OrderStatus.CANCELLED | typeof OrderStatus.REFUNDED> =
  fc.constantFrom(OrderStatus.CANCELLED, OrderStatus.REFUNDED);

/* ------------------------------------------------------------------ */
/* Property                                                            */
/* ------------------------------------------------------------------ */

describe('Property 13: Cancel/refund audit fields and income exclusion', () => {
  it(
    'cancel/refund stamps {by, at} from session/clock, leaves the opposite pair null, and excludes the order from income aggregation',
    async () => {
      await fc.assert(
        fc.asyncProperty(
          seedOrderArb,
          ownerSessionArb,
          terminalArb,
          isoDateTimeArb,
          async (seed, session, terminal, clockIso) => {
            const fixture = makeFixture(seed);
            // Inject a deterministic clock so the test can assert
            // the exact `cancelled_at` / `refunded_at` instant the
            // service stamped (rather than a bracket-around-now
            // approximation).
            const stampedAt = new Date(clockIso);
            const svc = new SalesHistoryService(
              fixture.client as never,
              { now: () => stampedAt },
            );

            // Pre-condition: income aggregation includes the order.
            // This is what the property says the post-transition
            // income MUST drop by — capturing it before the call
            // makes the income-exclusion check a clean delta
            // instead of a magic-number assertion.
            const seedFinalCents = moneyStringToCents(seed.final_price.toString());
            const incomeBefore = totalIncomeCents(fixture.orders);
            expect(incomeBefore).toBe(seedFinalCents);

            // Act: invoke `cancel` or `refund` per the chosen
            // terminal. Both call into the shared
            // `transitionToTerminal` helper — the property must
            // hold for either entry point.
            const response =
              terminal === OrderStatus.CANCELLED
                ? await svc.cancel({ id: seed.id }, session)
                : await svc.refund({ id: seed.id }, session);

            const returned = response.order;

            // Returned projection: status flipped to T.
            expect(returned.status).toBe(terminal);

            // Returned projection: target audit pair stamped from
            // session.userId and the injected clock; opposite pair
            // remains null.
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

            // Persisted row mirrors the projection. Reading the
            // fixture's array (rather than trusting the response)
            // confirms the write reached the persistence layer
            // — the property's "after transitioning `o`" clause
            // talks about persisted state, not just the response.
            const persisted = fixture.orders.find((o) => o.id === seed.id);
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

            // Income exclusion: the canonical income predicate
            // (sum of `final_price` over `status = PAID` rows)
            // drops by exactly the order's `final_price`. Equivalent
            // to the design's "for any period containing
            // `o.created_at`, the Bookkeeping totals SHALL exclude
            // `o.final_price`" — the only PAID-set member that
            // changed is the transitioned order, so the delta is
            // its `final_price`.
            const incomeAfter = totalIncomeCents(fixture.orders);
            expect(incomeAfter).toBe(incomeBefore - seedFinalCents);
          },
        ),
        { numRuns: 100 },
      );
    },
  );
});
