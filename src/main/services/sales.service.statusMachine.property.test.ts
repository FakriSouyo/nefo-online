// Feature: nefo-pos, Property 12: Order status transition machine
/**
 * Property test for the Order status transition machine
 * (design §Correctness Properties — Property 12).
 *
 * Property statement (design.md):
 *
 *   *For any* `(from, to)` status pair, transition SHALL be
 *   permitted iff `from = PAID and to in {CANCELLED, REFUNDED}`.
 *   For any other pair, the transition SHALL be rejected and the
 *   Order's status preserved.
 *
 * Validates: Requirements 13.2, 13.3, 12.8
 *
 * Test strategy
 * --------------------------------------------------------------------
 * The status machine is implemented inside
 * `Sales_History_Service.transitionToTerminal` (`sales.service.ts`),
 * which is invoked by `cancel` and `refund`. The two public methods
 * are the only callers, so the reachable `to` set through the public
 * surface is `{CANCELLED, REFUNDED}` — exactly the target set named
 * in Property 12. The reachable `from` set is the full `OrderStatus`
 * enum because a row in any of the three states can land at the
 * service after creation (`PAID`) or after a previous terminal
 * transition (`CANCELLED` / `REFUNDED`).
 *
 * For each iteration we drive the property by:
 *
 *   1. Choosing a `from` ∈ `{PAID, CANCELLED, REFUNDED}` uniformly
 *      and a `to` ∈ `{CANCELLED, REFUNDED}` uniformly.
 *   2. Building a fixture PrismaClient stub seeded with one Order
 *      row whose `status = from` (mirroring the
 *      `pos.service.test.ts` fixture pattern: an in-memory row
 *      table plus `vi.fn` stubs for `findUnique` / `update`).
 *   3. Invoking `cancel` (when `to = CANCELLED`) or `refund` (when
 *      `to = REFUNDED`) with a fixed Owner session.
 *   4. Asserting:
 *        - `from = PAID` ⇒ the call resolves, the persisted row's
 *          `status = to`, and the matching audit-field pair
 *          (`cancelled_by/at` for cancel, `refunded_by/at` for
 *          refund) is stamped.
 *        - `from ∈ {CANCELLED, REFUNDED}` ⇒ the call throws
 *          `InvalidStateError('Order is already finalized')`
 *          (Req 12.8) AND the persisted row's `status` is
 *          unchanged from `from` (preservation clause of
 *          Property 12 / Req 13.3).
 *
 * The fixture-stub approach is used per the task instructions and
 * keeps each iteration cheap (no SQLite migration / file I/O), so
 * 100 runs comfortably fits inside the property project's 30s
 * budget. Atomicity of the underlying `update` is not in scope for
 * Property 12 — that's covered by Property 7.
 *
 * Iteration count: `numRuns: 100`, the minimum required by the
 * design (`vitest.workspace.ts` — `property` project).
 *
 * Generator notes (input space)
 * --------------------------------------------------------------------
 *
 *   - `from` is `fc.constantFrom(PAID, CANCELLED, REFUNDED)` —
 *     the full enum; the property's universal claim covers every
 *     reachable source state.
 *   - `to` is `fc.constantFrom(CANCELLED, REFUNDED)` — the target
 *     set reachable through the `cancel` / `refund` surface. The
 *     identity transition `PAID → PAID` is unreachable through
 *     these two public methods (cancel / refund both force a
 *     different terminal status), and Req 13.2 explicitly defers
 *     it to that surface; `transitionToTerminal` rejects any
 *     non-terminal `to` defensively with `'Invalid status
 *     transition'`, but that path is unreachable from the public
 *     surface so it is not part of the input space here.
 *   - We do not vary the order id because the property is about
 *     status semantics; the id is a stable opaque identifier and
 *     `validateId` is exercised by other tests (`pos.service.test`).
 */
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import { OrderStatus, PaymentMethod, Role } from '@shared/domain/enums';
import type { SessionInfo } from '@shared/domain/types';

import { InvalidStateError } from '../ipc/errors';

import { SalesHistoryService } from './sales.service';

/* ------------------------------------------------------------------ */
/* Fixture                                                             */
/* ------------------------------------------------------------------ */

/**
 * Shape returned by the real Prisma layer. Decimal columns expose
 * `toString()`; the stub uses plain strings for the same reason
 * `pos.service.test.ts` does — the service treats them as opaque
 * `MoneyString`s after `toString()` is called.
 */
interface OrderRow {
  id: string;
  order_number: string;
  cashier_id: string;
  status: string;
  subtotal: string;
  discount: string;
  final_price: string;
  payment_method: string;
  created_at: Date;
  cancelled_by: string | null;
  cancelled_at: Date | null;
  refunded_by: string | null;
  refunded_at: Date | null;
}

/** Reduced shape used by the service's `findUnique({ select })` call. */
interface OrderSelectIdStatusRow {
  id: string;
  status: string;
}

interface FixtureClient {
  order: {
    findUnique: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
}

interface Fixture {
  client: FixtureClient;
  /** Single Order row backing the fixture — mutated in place by `update`. */
  row: OrderRow;
}

/**
 * Build a tiny in-memory PrismaClient stand-in seeded with one
 * Order row at the supplied `from` status. The fixture honours the
 * shape of `findUnique({ where: { id }, select: { id, status } })`
 * (returns the projected fields only) and `update({ where, data })`
 * (mutates the row in place and returns the full row, mirroring
 * Prisma's default `RETURNING *` semantics).
 *
 * Using a single backing row keeps the property focused on the
 * status transition; multiple rows would add noise without testing
 * anything additional for Property 12.
 */
function makeFixture(fromStatus: OrderStatus): Fixture {
  const row: OrderRow = {
    id: 'o_sut',
    order_number: '20240615-0001',
    cashier_id: 'u_cashier',
    status: fromStatus,
    subtotal: '50000',
    discount: '0',
    final_price: '50000',
    payment_method: PaymentMethod.CASH,
    created_at: new Date('2024-06-15T07:30:00.000Z'),
    cancelled_by: fromStatus === OrderStatus.CANCELLED ? 'u_owner_prev' : null,
    cancelled_at:
      fromStatus === OrderStatus.CANCELLED
        ? new Date('2024-06-15T08:00:00.000Z')
        : null,
    refunded_by: fromStatus === OrderStatus.REFUNDED ? 'u_owner_prev' : null,
    refunded_at:
      fromStatus === OrderStatus.REFUNDED
        ? new Date('2024-06-15T08:00:00.000Z')
        : null,
  };

  const client: FixtureClient = {
    order: {
      findUnique: vi.fn(
        async ({
          where,
          select,
        }: {
          where: { id: string };
          select?: { id?: boolean; status?: boolean };
        }): Promise<OrderRow | OrderSelectIdStatusRow | null> => {
          if (where.id !== row.id) return null;
          // Service calls `findUnique` with `select: { id, status }`
          // for the transition path. Honour the projection so the
          // stub matches the production contract exactly.
          if (select && (select.id || select.status)) {
            return { id: row.id, status: row.status };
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
          data: Partial<OrderRow>;
        }): Promise<OrderRow> => {
          if (where.id !== row.id) {
            throw new Error('fixture: update on unknown id');
          }
          // Mutate in place so the post-condition assertion can
          // observe the persisted state. Mirrors SQLite's UPDATE
          // RETURNING * behaviour Prisma exposes for `update`.
          Object.assign(row, data);
          return row;
        },
      ),
    },
  };

  return { client, row };
}

/* ------------------------------------------------------------------ */
/* Session                                                             */
/* ------------------------------------------------------------------ */

const ownerSession: SessionInfo = {
  userId: 'u_owner_1',
  username: 'owner',
  role: Role.OWNER,
};

/* ------------------------------------------------------------------ */
/* Arbitraries                                                         */
/* ------------------------------------------------------------------ */

/**
 * `from` covers the full enum: `PAID` is the only legal source per
 * Req 13.2; `CANCELLED` / `REFUNDED` are the rejection cases that
 * Property 12 / Req 12.8 require the service to refuse.
 */
const fromArb: fc.Arbitrary<OrderStatus> = fc.constantFrom<OrderStatus>(
  OrderStatus.PAID,
  OrderStatus.CANCELLED,
  OrderStatus.REFUNDED,
);

/**
 * `to` is the set reachable through the public `cancel` / `refund`
 * surface. The cancel / refund methods each force a single target,
 * so this arbitrary picks which method is invoked for the iteration.
 */
const toArb: fc.Arbitrary<
  Extract<OrderStatus, 'CANCELLED' | 'REFUNDED'>
> = fc.constantFrom(OrderStatus.CANCELLED, OrderStatus.REFUNDED);

/* ------------------------------------------------------------------ */
/* Property                                                            */
/* ------------------------------------------------------------------ */

describe('Property 12: Order status transition machine', () => {
  it(
    'cancel/refund permit (from, to) iff from = PAID and to ∈ {CANCELLED, REFUNDED}; otherwise InvalidStateError and status preserved',
    async () => {
      await fc.assert(
        fc.asyncProperty(fromArb, toArb, async (from, to) => {
          // Pin the clock so the audit-field timestamps are
          // deterministic — keeps shrinking output readable when a
          // counter-example surfaces.
          const fixedNow = new Date('2024-06-15T09:00:00.000Z');
          const fixture = makeFixture(from);
          const svc = new SalesHistoryService(fixture.client as never, {
            now: () => fixedNow,
          });

          const callMethod = (): Promise<unknown> =>
            to === OrderStatus.CANCELLED
              ? svc.cancel({ id: 'o_sut' }, ownerSession)
              : svc.refund({ id: 'o_sut' }, ownerSession);

          if (from === OrderStatus.PAID) {
            // Permitted transition: PAID → {CANCELLED, REFUNDED}.
            // The call resolves, the row's status flips to the
            // target, and the matching audit-field pair is stamped
            // (cancelled_* for cancel, refunded_* for refund). The
            // *other* pair stays null because Property 12 is
            // about the status machine; Property 13 owns the audit
            // semantics in detail but we re-assert the relevant
            // bits here to make the "transition succeeds" half of
            // Property 12 testable end-to-end.
            await callMethod();
            expect(fixture.row.status).toBe(to);
            if (to === OrderStatus.CANCELLED) {
              expect(fixture.row.cancelled_by).toBe(ownerSession.userId);
              expect(fixture.row.cancelled_at).toEqual(fixedNow);
              expect(fixture.row.refunded_by).toBeNull();
              expect(fixture.row.refunded_at).toBeNull();
            } else {
              expect(fixture.row.refunded_by).toBe(ownerSession.userId);
              expect(fixture.row.refunded_at).toEqual(fixedNow);
              expect(fixture.row.cancelled_by).toBeNull();
              expect(fixture.row.cancelled_at).toBeNull();
            }
          } else {
            // Rejected transition: from ∈ {CANCELLED, REFUNDED}.
            // The service throws InvalidStateError with the
            // "Order is already finalized" message (Req 12.8) and
            // the persisted row is preserved verbatim — neither
            // `status` nor the audit fields change.
            const before = { ...fixture.row };
            await expect(callMethod()).rejects.toBeInstanceOf(
              InvalidStateError,
            );
            await expect(callMethod()).rejects.toThrow(
              'Order is already finalized',
            );
            // Preservation: status unchanged AND no `update` call
            // was issued (the service must reject before writing).
            expect(fixture.row.status).toBe(before.status);
            expect(fixture.row.cancelled_by).toBe(before.cancelled_by);
            expect(fixture.row.cancelled_at).toEqual(before.cancelled_at);
            expect(fixture.row.refunded_by).toBe(before.refunded_by);
            expect(fixture.row.refunded_at).toEqual(before.refunded_at);
            expect(fixture.client.order.update).not.toHaveBeenCalled();
          }
        }),
        { numRuns: 100 },
      );
    },
  );
});
