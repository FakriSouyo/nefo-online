// Feature: nefo-pos, Property 7: For any createOrderWithPayment invocation that fails at any step (Order insert, OrderItem insert, Payment insert), zero rows SHALL persist for that operation. The set of Order, OrderItem, and Payment rows attributable to the failed call SHALL be empty.
/**
 * Property test for Order atomicity
 * (design §Correctness Properties — Property 7).
 *
 * Property statement (design.md §Property 7):
 *
 *   For any `createOrderWithPayment` invocation that fails at any
 *   step (Order insert, OrderItem insert, Payment insert), zero
 *   rows SHALL persist for that operation. The set of Order,
 *   OrderItem, and Payment rows attributable to the failed call
 *   SHALL be empty.
 *
 * Validates: Requirements 9.6, 10.6, 11.5
 *
 * Test strategy
 * --------------------------------------------------------------------
 * `POS_Service.createOrderWithPayment` opens a single Prisma
 * `$transaction` covering all three writes (Order, OrderItem,
 * Payment — design §Order Creation and Payment Flow). The atomicity
 * guarantee is owned by Prisma's `$transaction` semantics: any
 * thrown error causes the transaction to roll back, leaving zero
 * rows persisted.
 *
 * The integration suite covers the SQLite-backed end of this
 * contract. This *property* test exercises the same invariant
 * against a deterministic in-memory PrismaClient stand-in that
 * faithfully simulates `$transaction` rollback semantics, then
 * injects a fault at each of the three write steps and asserts
 * that the post-failure committed-row sets are empty.
 *
 * The fixture is the linchpin: pending writes inside the
 * `$transaction` callback live in scratch arrays. Only when the
 * callback returns successfully are pending rows moved to the
 * committed arrays. A throw — whether from a fault we injected,
 * the post-tx invariant assertion, or anywhere else — discards
 * the entire pending set, mirroring SQLite's all-or-nothing
 * transaction guarantee. This means the fixture itself enforces
 * the property: the test merely asks the fixture for the
 * post-failure committed counts and asserts they are zero.
 *
 * For each iteration:
 *
 *   1. Generate an internally-consistent `CartSnapshot` via
 *      `cartSnapshotArb` (filtered to non-empty carts so the
 *      `assertCartConsistent` defence-in-depth check accepts —
 *      atomicity for empty carts is vacuous because the service
 *      throws before opening the transaction).
 *   2. Pick a fault point uniformly across the three write steps:
 *        - `order.create`     — fault on the first Order insert.
 *        - `orderItem.create` — fault on a specific OrderItem index
 *                               drawn from `[0, cart.entries.length)`.
 *        - `payment.create`   — fault on the single Payment insert.
 *   3. Build the corresponding `CreateOrderInput` (CASH or QRIS,
 *      sampled uniformly so both strategy branches are exercised).
 *   4. Run `createOrderWithPayment` and expect it to throw.
 *   5. Assert the fixture's committed arrays are empty for Order,
 *      OrderItem, AND Payment — the universal claim of Property 7.
 *
 * Iteration count: `numRuns: 100`, the minimum the design's testing
 * strategy requires (`vitest.workspace.ts` — `property` project).
 * Each iteration is synchronous validation plus a few `vi.fn`
 * pushes; well under the 30s `property`-project budget.
 *
 * Fault injection contract
 * --------------------------------------------------------------------
 * The fault thrown is a plain `Error` (not a Prisma `P2002`
 * unique-constraint failure) so the service's
 * `order_number`-collision retry loop (`isOrderNumberCollision`)
 * does NOT swallow it. This keeps the fault deterministic — exactly
 * one throw per fault point, no incidental retries that would muddy
 * the counter-example.
 *
 * The `orderItem` fault index is bounded by the cart size so we
 * never request a fault on an index past the last item.
 */
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import {
  PaymentMethod as PaymentMethodEnum,
  Role,
} from '@shared/domain/enums';
import type { MoneyString } from '@shared/domain/money';
import type { CartSnapshot, SessionInfo } from '@shared/domain/types';

import { cartSnapshotArb } from '../../test/arbs';

import {
  PaymentMethodRegistry,
  registerBuiltInHandlers,
} from './payment/registry';
import type {
  CreateOrderInputCash,
  CreateOrderInputQris,
} from './payment/PaymentMethod';

import { PosServiceImpl } from './pos.service';

/* ------------------------------------------------------------------ */
/* Fixture row shapes                                                   */
/* ------------------------------------------------------------------ */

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

interface OrderItemRow {
  id: string;
  order_id: string;
  menu_item_id: string;
  menu_name_snapshot: string;
  price_snapshot: string;
  quantity: number;
  note: string | null;
}

interface PaymentRow {
  id: string;
  order_id: string;
  method: string;
  cash_received: string | null;
  change_amount: string | null;
  qris_reference_note: string | null;
  confirmed_by: string;
  confirmed_at: Date;
}

/** Tagged union describing where to inject the fault for one run. */
type FaultPoint =
  | { kind: 'order.create' }
  | { kind: 'orderItem.create'; index: number }
  | { kind: 'payment.create' };

/* ------------------------------------------------------------------ */
/* Fault-injecting Prisma fixture                                       */
/* ------------------------------------------------------------------ */

interface FixtureClient {
  order: {
    create: ReturnType<typeof vi.fn>;
    findFirst: ReturnType<typeof vi.fn>;
  };
  orderItem: { create: ReturnType<typeof vi.fn> };
  payment: { create: ReturnType<typeof vi.fn> };
  $transaction: ReturnType<typeof vi.fn>;
}

interface Fixture {
  client: FixtureClient;
  /** Rows that survive `$transaction` commit. Equals the persisted state. */
  committed: {
    orders: OrderRow[];
    orderItems: OrderItemRow[];
    payments: PaymentRow[];
  };
}

/**
 * Build a fault-injecting in-memory PrismaClient stand-in.
 *
 * `$transaction(cb)` opens a tx-local "pending" set of arrays.
 * The tx wrapper passed into `cb` writes to those pending arrays
 * (and reads from `committed ∪ pending` so an Order created and
 * read back inside the same callback is visible). When `cb`
 * returns successfully, pending rows are moved to the committed
 * arrays — this is the "commit" step. When `cb` throws (whether
 * from an injected fault or anywhere else), pending rows are
 * discarded — this is the "rollback" step.
 *
 * The fault is delivered by the matching `*.create` wrapper when
 * the call's "kind" matches the injected fault point. For
 * `orderItem.create` we count invocations and fire on the
 * configured index so the test can target a specific item in a
 * multi-entry cart.
 *
 * The thrown error is intentionally a plain `Error` (not a
 * P2002 collision) so `POS_Service.allocateAndCreateOrder` does
 * not transparently retry — exactly one throw per fault point.
 */
function makeFixture(fault: FaultPoint): Fixture {
  const committed: Fixture['committed'] = {
    orders: [],
    orderItems: [],
    payments: [],
  };

  // Inside-transaction state. Reset per `$transaction` call so each
  // call gets fresh scratch storage; this is what makes the
  // fixture's commit/rollback semantics correct.
  let pendingOrders: OrderRow[] = [];
  let pendingOrderItems: OrderItemRow[] = [];
  let pendingPayments: PaymentRow[] = [];
  let orderItemCalls = 0;

  const txClient: FixtureClient = {
    order: {
      findFirst: vi.fn(
        async ({
          where,
        }: {
          where?: { order_number?: { startsWith?: string } };
        }) => {
          const prefix = where?.order_number?.startsWith ?? '';
          // Read from `committed ∪ pending` so reads inside the
          // same transaction see uncommitted writes (the same
          // behaviour SQLite gives inside one transaction).
          const all: OrderRow[] = [
            ...committed.orders,
            ...pendingOrders,
          ];
          const matching = all
            .filter((o) => o.order_number.startsWith(prefix))
            .sort((a, b) =>
              b.order_number.localeCompare(a.order_number),
            );
          return matching[0] ?? null;
        },
      ),
      create: vi.fn(
        async ({
          data,
        }: {
          data: Omit<
            OrderRow,
            | 'id'
            | 'created_at'
            | 'cancelled_by'
            | 'cancelled_at'
            | 'refunded_by'
            | 'refunded_at'
          >;
        }) => {
          // Fire the injected fault BEFORE persisting so the
          // fixture's pending arrays never see this write — same
          // as a real database that rejects the row before it
          // hits the table.
          if (fault.kind === 'order.create') {
            throw new Error('injected fault: order.create');
          }
          // Reject duplicates (matches SQLite's unique constraint
          // on `order_number`). Re-checks both committed and
          // pending writes — committed because previous successful
          // transactions are visible; pending because the service
          // could (in theory) try to insert the same number twice
          // inside one transaction.
          const all = [...committed.orders, ...pendingOrders];
          if (all.some((o) => o.order_number === data.order_number)) {
            const err = new Error(
              'Unique constraint failed on the fields: (`order_number`)',
            ) as Error & { code: string; meta: { target: string[] } };
            err.code = 'P2002';
            err.meta = { target: ['order_number'] };
            throw err;
          }
          const row: OrderRow = {
            id: `o_${committed.orders.length + pendingOrders.length + 1}`,
            ...data,
            created_at: new Date(),
            cancelled_by: null,
            cancelled_at: null,
            refunded_by: null,
            refunded_at: null,
          };
          pendingOrders.push(row);
          return row;
        },
      ),
    },
    orderItem: {
      create: vi.fn(
        async ({ data }: { data: Omit<OrderItemRow, 'id'> }) => {
          const idx = orderItemCalls;
          orderItemCalls += 1;
          if (
            fault.kind === 'orderItem.create' &&
            fault.index === idx
          ) {
            throw new Error('injected fault: orderItem.create');
          }
          const row: OrderItemRow = {
            id: `oi_${
              committed.orderItems.length + pendingOrderItems.length + 1
            }`,
            ...data,
          };
          pendingOrderItems.push(row);
          return row;
        },
      ),
    },
    payment: {
      create: vi.fn(
        async ({
          data,
        }: {
          data: Omit<PaymentRow, 'id' | 'confirmed_at'>;
        }) => {
          if (fault.kind === 'payment.create') {
            throw new Error('injected fault: payment.create');
          }
          const row: PaymentRow = {
            id: `p_${
              committed.payments.length + pendingPayments.length + 1
            }`,
            ...data,
            confirmed_at: new Date(),
          };
          pendingPayments.push(row);
          return row;
        },
      ),
    },
    $transaction: vi.fn(),
  };

  // Wire `$transaction` to the simulated commit/rollback machine.
  // Defined here (rather than inline above) so the closure can
  // reference the same `txClient` it manages.
  txClient.$transaction.mockImplementation(
    async (cb: (tx: FixtureClient) => Promise<unknown>) => {
      // Reset pending state for this call so an earlier failed
      // transaction in the same fixture cannot leak into this one.
      pendingOrders = [];
      pendingOrderItems = [];
      pendingPayments = [];
      orderItemCalls = 0;
      try {
        const result = await cb(txClient);
        // Commit: move pending → committed.
        committed.orders.push(...pendingOrders);
        committed.orderItems.push(...pendingOrderItems);
        committed.payments.push(...pendingPayments);
        pendingOrders = [];
        pendingOrderItems = [];
        pendingPayments = [];
        return result;
      } catch (err) {
        // Rollback: discard pending. Committed arrays are left
        // untouched, which is exactly the atomicity guarantee.
        pendingOrders = [];
        pendingOrderItems = [];
        pendingPayments = [];
        throw err;
      }
    },
  );

  return { client: txClient, committed };
}

/* ------------------------------------------------------------------ */
/* Input arbitraries                                                    */
/* ------------------------------------------------------------------ */

const session: SessionInfo = {
  userId: 'u_cashier_1',
  username: 'cashier',
  role: Role.STAFF,
};

/**
 * Empty carts are rejected by `assertCartConsistent` before the
 * transaction opens — atomicity is vacuously satisfied for that
 * case (no rows could persist if no transaction ever ran), so we
 * filter it out and focus the property on the persistable shape.
 */
const persistableCartArb: fc.Arbitrary<CartSnapshot> = cartSnapshotArb.filter(
  (cart) => cart.entries.length >= 1,
);

/**
 * Build a CASH input. We pick `cashReceived = finalPrice` (the
 * minimum that satisfies the cash strategy's `validate`), giving
 * `changeAmount = 0`. Property 7 is about post-failure persistence,
 * not cash arithmetic — those have their own properties (9, 10).
 */
function makeCashInput(cart: CartSnapshot): CreateOrderInputCash {
  return {
    paymentMethod: PaymentMethodEnum.CASH,
    cart,
    session,
    cashReceived: cart.finalPrice as MoneyString,
    changeAmount: '0' as MoneyString,
  };
}

/** Build a QRIS input with no reference note. */
function makeQrisInput(cart: CartSnapshot): CreateOrderInputQris {
  return {
    paymentMethod: PaymentMethodEnum.QRIS,
    cart,
    session,
    qrisReferenceNote: null,
  };
}

/** Sample either CASH or QRIS so both strategy branches are exercised. */
const inputArb: fc.Arbitrary<CreateOrderInputCash | CreateOrderInputQris> =
  fc
    .tuple(persistableCartArb, fc.boolean())
    .map(([cart, useCash]) =>
      useCash ? makeCashInput(cart) : makeQrisInput(cart),
    );

/**
 * Combine an input with a fault point. The `orderItem.create` fault
 * index is bounded by `cart.entries.length` so we never request a
 * fault on a slot the service won't reach.
 */
const inputWithFaultArb: fc.Arbitrary<{
  input: CreateOrderInputCash | CreateOrderInputQris;
  fault: FaultPoint;
}> = inputArb.chain((input) =>
  fc
    .oneof(
      fc.constant<FaultPoint>({ kind: 'order.create' }),
      fc.constant<FaultPoint>({ kind: 'payment.create' }),
      fc
        .integer({ min: 0, max: input.cart.entries.length - 1 })
        .map<FaultPoint>((index) => ({
          kind: 'orderItem.create',
          index,
        })),
    )
    .map((fault) => ({ input, fault })),
);

/* ------------------------------------------------------------------ */
/* Property                                                            */
/* ------------------------------------------------------------------ */

describe('Property 7: Order atomicity', () => {
  it(
    'a failure at any of {order.create, orderItem.create, payment.create} leaves zero Order, OrderItem, and Payment rows persisted',
    async () => {
      await fc.assert(
        fc.asyncProperty(inputWithFaultArb, async ({ input, fault }) => {
          // Fresh fixture per iteration. The fixture starts with
          // empty committed arrays so any non-empty post-failure
          // count is attributable to *this* call — exactly the
          // scope the property statement requires.
          const fixture = makeFixture(fault);
          const registry = new PaymentMethodRegistry();
          registerBuiltInHandlers(registry);
          const svc = new PosServiceImpl(
            fixture.client as never,
            registry,
          );

          // The injected fault MUST cause the call to throw. If
          // the call resolves successfully the property is
          // unverifiable — the fault never fired — so we surface
          // that as a counter-example by failing the assertion.
          let threw = false;
          try {
            await svc.createOrderWithPayment(input);
          } catch {
            threw = true;
          }
          expect(threw).toBe(true);

          // Universal claim of Property 7: the failed call leaves
          // zero rows in any of the three persistence sets.
          expect(fixture.committed.orders).toHaveLength(0);
          expect(fixture.committed.orderItems).toHaveLength(0);
          expect(fixture.committed.payments).toHaveLength(0);
        }),
        { numRuns: 100 },
      );
    },
  );
});
