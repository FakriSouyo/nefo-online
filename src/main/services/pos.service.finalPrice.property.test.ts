// Feature: nefo-pos, Property 5: For any persisted Order o with order items oi[1..n], o.final_price = sum(oi[i].price_snapshot * oi[i].quantity) - o.discount.
/**
 * Property test for the Order Final_Price equation post-persist
 * (design §Correctness Properties — Property 5).
 *
 * Property statement (design.md §Property 5):
 *
 *   For any persisted Order `o` with order items `oi[1..n]`,
 *   `o.final_price = sum(oi[i].price_snapshot * oi[i].quantity) - o.discount`.
 *
 * Validates: Requirements 9.3
 *
 * Test strategy:
 * --------------------------------------------------------------------
 * Drive `POS_Service.createOrderWithPayment` with arbitrary, internally
 * consistent `CartSnapshot` inputs (the same shape the renderer
 * delivers across IPC). The cart math is already re-validated at the
 * boundary of the service via `assertCartConsistent`, so any cart that
 * survives validation should produce a persisted Order whose
 * `final_price` equals `sum(price_snapshot * quantity) - discount`.
 *
 * The property is checked against the **captured row data** (what the
 * service handed to `prisma.order.create` and `prisma.orderItem.create`),
 * not the in-memory `OrderConfirmation` projection. This catches
 * drift between what the service computed and what it actually
 * persisted — exactly the integrity guarantee Req 9.3 demands.
 *
 *   1. Use `cartSnapshotArb` (from `src/test/arbs.ts`) which already
 *      generates internally-consistent `CartSnapshot` values whose
 *      `subtotal`/`finalPrice` are computed from entries and discount
 *      using fixed-point cent arithmetic.
 *   2. Filter to non-empty carts because `assertCartConsistent` (the
 *      first defence-in-depth re-check inside `createOrderWithPayment`)
 *      rejects empty carts with `VALIDATION`. A property statement
 *      ranging over "persisted Orders" implicitly requires the order
 *      to have been persisted at all, so empty carts are out of scope.
 *   3. Vary the payment method between CASH and QRIS so both strategy
 *      branches are exercised. CASH inputs derive `cashReceived` and
 *      `changeAmount` deterministically from the cart's `finalPrice`
 *      so the strategy's defence-in-depth `validate` accepts.
 *   4. Run `createOrderWithPayment` against an in-memory PrismaClient
 *      stand-in (the fixture pattern from `pos.service.test.ts` —
 *      vi.fn-mocked client that captures rows). The fixture commits
 *      no real I/O; each iteration is roughly the cost of a few
 *      synchronous validations plus a Map insert.
 *   5. Read the captured Order and OrderItem rows and assert the
 *      equation in **integer cents** so the comparison is exact and
 *      never trips on `"10"` vs `"10.00"` representational differences.
 *
 * Iteration count is `numRuns: 100`, the minimum the design's testing
 * strategy requires for property suites. The runtime budget is well
 * under the `property` project's 30-second timeout — each iteration
 * is a synchronous cart validation plus a handful of vi.fn calls.
 */
import fc from 'fast-check';
import { describe, it, expect, vi } from 'vitest';

import {
  PaymentMethod as PaymentMethodEnum,
  Role,
} from '@shared/domain/enums';
import { MAX_MONEY_NUMBER, type MoneyString } from '@shared/domain/money';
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
/* Money helpers (integer cents)                                       */
/* ------------------------------------------------------------------ */

/**
 * Parse a `MoneyString` into integer cents. The fixture and assertion
 * use the same helper the service uses internally so the test never
 * compares decimal strings directly (which would falsely fail on
 * `"10"` vs `"10.00"`).
 */
function moneyToCents(value: string): number {
  const [intPart = '0', fracPart = ''] = value.split('.');
  const fracPadded = (fracPart + '00').slice(0, 2);
  return Number(intPart) * 100 + Number(fracPadded);
}

/**
 * Render integer cents back to a canonical `MoneyString`. Used to
 * derive `cashReceived` / `changeAmount` for CASH inputs in a way
 * that satisfies `cashPaymentStrategy.validate`.
 */
function centsToMoney(cents: number): MoneyString {
  if (cents <= 0) return '0' as MoneyString;
  const whole = Math.floor(cents / 100);
  const frac = cents % 100;
  if (frac === 0) return String(whole) as MoneyString;
  return `${whole}.${frac.toString().padStart(2, '0')}` as MoneyString;
}

/**
 * Application money cap, in integer cents. `cartSnapshotArb` does not
 * cap the aggregated `subtotal`/`finalPrice` (a single entry priced
 * at `MAX_MONEY` with `quantity = 999` already overflows the cap),
 * so we filter such carts out below — `assertCartConsistent`'s
 * `isMoneyString` predicate would reject them at the service
 * boundary, which would prevent the order from ever being persisted
 * and make Property 5 vacuous on those inputs.
 */
const MAX_MONEY_CENTS = Math.round(MAX_MONEY_NUMBER * 100);

/* ------------------------------------------------------------------ */
/* Fixtures                                                            */
/* ------------------------------------------------------------------ */

const session: SessionInfo = {
  userId: 'u_cashier_1',
  username: 'cashier',
  role: Role.STAFF,
};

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
  orders: OrderRow[];
  orderItems: OrderItemRow[];
  payments: PaymentRow[];
}

/**
 * Build a fresh in-memory PrismaClient stand-in. Each iteration gets
 * its own fixture so leaks across iterations cannot mask a bug. The
 * fixture mirrors the one in `pos.service.test.ts` — including the
 * unique-constraint emulation on `order_number` so the service's
 * collision-retry loop behaves the same as it would against SQLite.
 */
function makeFixture(): Fixture {
  const orders: OrderRow[] = [];
  const orderItems: OrderItemRow[] = [];
  const payments: PaymentRow[] = [];

  const client: FixtureClient = {
    order: {
      findFirst: vi.fn(
        async ({
          where,
        }: {
          where?: { order_number?: { startsWith?: string } };
        }) => {
          const prefix = where?.order_number?.startsWith ?? '';
          const matching = orders
            .filter((o) => o.order_number.startsWith(prefix))
            .sort((a, b) => b.order_number.localeCompare(a.order_number));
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
          if (orders.some((o) => o.order_number === data.order_number)) {
            const err = new Error(
              'Unique constraint failed on the fields: (`order_number`)',
            ) as Error & { code: string; meta: { target: string[] } };
            err.code = 'P2002';
            err.meta = { target: ['order_number'] };
            throw err;
          }
          const row: OrderRow = {
            id: `o_${orders.length + 1}`,
            ...data,
            created_at: new Date(),
            cancelled_by: null,
            cancelled_at: null,
            refunded_by: null,
            refunded_at: null,
          };
          orders.push(row);
          return row;
        },
      ),
    },
    orderItem: {
      create: vi.fn(async ({ data }: { data: Omit<OrderItemRow, 'id'> }) => {
        const row: OrderItemRow = {
          id: `oi_${orderItems.length + 1}`,
          ...data,
        };
        orderItems.push(row);
        return row;
      }),
    },
    payment: {
      create: vi.fn(
        async ({
          data,
        }: {
          data: Omit<PaymentRow, 'id' | 'confirmed_at'>;
        }) => {
          const row: PaymentRow = {
            id: `p_${payments.length + 1}`,
            ...data,
            confirmed_at: new Date(),
          };
          payments.push(row);
          return row;
        },
      ),
    },
    $transaction: vi.fn(
      async (cb: (tx: FixtureClient) => Promise<unknown>) => cb(client),
    ),
  };

  return { client, orders, orderItems, payments };
}

/* ------------------------------------------------------------------ */
/* Arbitraries                                                         */
/* ------------------------------------------------------------------ */

/**
 * Constrain `cartSnapshotArb` to non-empty carts whose aggregated
 * `subtotal` and `finalPrice` fit within the application money cap
 * (`MAX_MONEY` in `src/shared/domain/money.ts`). Both filters are
 * required so the cart passes `assertCartConsistent` (the empty-cart
 * branch is a separate validation case, out of scope for Property 5
 * which speaks of persisted Orders; the over-cap branch is rejected
 * by `isMoneyString` and equally never reaches persistence).
 */
const persistableCartArb: fc.Arbitrary<CartSnapshot> = cartSnapshotArb.filter(
  (cart) =>
    cart.entries.length >= 1 &&
    moneyToCents(cart.subtotal) <= MAX_MONEY_CENTS &&
    moneyToCents(cart.finalPrice) <= MAX_MONEY_CENTS,
);

/**
 * Build a CASH input from a cart by deriving `cashReceived` and
 * `changeAmount` so `cashPaymentStrategy.validate` accepts. We choose
 * `cashReceived = finalPrice` (the minimum that satisfies the cash
 * rule) which yields `changeAmount = 0`. Property 5 is about the
 * persisted Order math, not the cash arithmetic — those have their
 * own properties (9, 10).
 */
function makeCashInput(cart: CartSnapshot): CreateOrderInputCash {
  return {
    paymentMethod: PaymentMethodEnum.CASH,
    cart,
    session,
    cashReceived: cart.finalPrice as MoneyString,
    changeAmount: centsToMoney(0),
  };
}

/** Build a QRIS input with a null reference note. */
function makeQrisInput(cart: CartSnapshot): CreateOrderInputQris {
  return {
    paymentMethod: PaymentMethodEnum.QRIS,
    cart,
    session,
    qrisReferenceNote: null,
  };
}

/**
 * Drive both payment-method branches in roughly equal proportion so
 * the property exercises whichever strategy `POS_Service` ends up
 * resolving through the registry.
 */
const inputArb: fc.Arbitrary<CreateOrderInputCash | CreateOrderInputQris> =
  fc
    .tuple(persistableCartArb, fc.boolean())
    .map(([cart, useCash]) =>
      useCash ? makeCashInput(cart) : makeQrisInput(cart),
    );

/* ------------------------------------------------------------------ */
/* Property                                                            */
/* ------------------------------------------------------------------ */

describe('Property 5: Order Final_Price equation (post-persist)', () => {
  it(
    'persisted Order.final_price equals sum(OrderItem.price_snapshot * quantity) - Order.discount',
    async () => {
      await fc.assert(
        fc.asyncProperty(inputArb, async (input) => {
          // Fresh fixture per iteration: no row state leaks across
          // iterations, so a counter-example points at exactly the
          // shrunk input and not at residual fixture data.
          const fixture = makeFixture();
          const registry = new PaymentMethodRegistry();
          registerBuiltInHandlers(registry);
          const svc = new PosServiceImpl(fixture.client as never, registry);

          await svc.createOrderWithPayment(input);

          // Exactly one Order row + one OrderItem per cart entry +
          // exactly one Payment row should have been persisted. If
          // any of these are off the property cannot meaningfully
          // hold either, so we assert them up-front.
          expect(fixture.orders).toHaveLength(1);
          expect(fixture.orderItems).toHaveLength(input.cart.entries.length);
          expect(fixture.payments).toHaveLength(1);

          const persistedOrder = fixture.orders[0]!;
          const persistedItems = fixture.orderItems;

          // Compute the right-hand side from the **persisted** rows so
          // the assertion catches any drift between what the service
          // computed in memory and what it handed to Prisma.
          const sumCents = persistedItems.reduce(
            (acc, item) =>
              acc + moneyToCents(item.price_snapshot) * item.quantity,
            0,
          );
          const discountCents = moneyToCents(persistedOrder.discount);
          const expectedFinalCents = Math.max(sumCents - discountCents, 0);
          const actualFinalCents = moneyToCents(persistedOrder.final_price);

          expect(actualFinalCents).toBe(expectedFinalCents);
        }),
        { numRuns: 100 },
      );
    },
  );
});
