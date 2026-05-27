/**
 * Unit tests for `POS_Service.createOrderWithPayment` (Req 9.1, 9.2,
 * 9.3, 9.4, 9.6, 10.6, 11.5; design §Order Creation and Payment Flow).
 *
 * The service orchestrates Prisma `$transaction`, the
 * `PaymentMethodRegistry`, and the cart-math invariants. We test it
 * here against a fixture Prisma client so we can verify:
 *
 *   - the strategy is resolved through the registry and `validate`
 *     is called inside the transaction (Req 31.1, 29.3)
 *   - cart math is re-validated and a `VALIDATION` error is thrown
 *     on a mismatch — the transaction never opens (Req 9.3, 8.4)
 *   - `order_number` is allocated in `YYYYMMDD-NNNN` format using
 *     today's local calendar date (Req 9.4)
 *   - on collision, the next allocation increments to the next
 *     counter (Req 9.4)
 *   - the retry cap surfaces as `CONFLICT` after 5 attempts
 *   - the post-transaction invariant
 *     `Final_Price = sum(price_snapshot * quantity) - discount` is
 *     asserted defensively (Req 9.3, Property 5)
 *   - `Order.payment_method`, `Order.cashier_id`, and `Order.status`
 *     are set as required (Req 9.1, 13.1)
 *   - `OrderItem.menu_name_snapshot` and `price_snapshot` are
 *     captured at sale time (Req 9.2, Property 6)
 *
 * Atomicity (Property 7) is exercised by the integration test suite
 * that drives the service against a real SQLite database; here we
 * only assert the invariant that the service throws on partial
 * failure, since the transaction-rollback behaviour is owned by
 * Prisma.
 */
import { describe, expect, it, vi } from 'vitest';

import {
  OrderStatus,
  PaymentMethod as PaymentMethodEnum,
  Role,
} from '@shared/domain/enums';
import type { MoneyString } from '@shared/domain/money';
import type { CartSnapshot, SessionInfo } from '@shared/domain/types';

import { ConflictError, IoError, ValidationError } from '../ipc/errors';

import {
  PaymentMethodRegistry,
  registerBuiltInHandlers,
} from './payment/registry';
import { cashPaymentStrategy } from './payment/cash.handler';
import { qrisPaymentStrategy } from './payment/qris.handler';
import type {
  CreateOrderInputCash,
  CreateOrderInputQris,
} from './payment/PaymentMethod';

import { PosServiceImpl } from './pos.service';

/* ------------------------------------------------------------------ */
/* Fixtures                                                            */
/* ------------------------------------------------------------------ */

const session: SessionInfo = {
  userId: 'u_cashier_1',
  username: 'cashier',
  role: Role.STAFF,
};

/** Build a consistent `CartSnapshot` for the supplied entries / discount. */
function makeCart(
  entries: Array<{
    menuItemId: string;
    menuName: string;
    unitPrice: string;
    quantity: number;
    note?: string;
  }>,
  discount = '0',
): CartSnapshot {
  const subtotalCents = entries.reduce((acc, e) => {
    const [intPart = '0', fracPart = ''] = e.unitPrice.split('.');
    const cents =
      Number(intPart) * 100 + Number((fracPart + '00').slice(0, 2));
    return acc + cents * e.quantity;
  }, 0);
  const [dInt = '0', dFrac = ''] = discount.split('.');
  const discountCents = Number(dInt) * 100 + Number((dFrac + '00').slice(0, 2));
  const finalCents = Math.max(subtotalCents - discountCents, 0);

  function toMoney(c: number): string {
    if (c <= 0) return '0';
    const w = Math.floor(c / 100);
    const f = c % 100;
    return f === 0 ? String(w) : `${w}.${f.toString().padStart(2, '0')}`;
  }

  return {
    entries: entries.map((e) => ({
      menuItemId: e.menuItemId,
      menuName: e.menuName,
      unitPrice: e.unitPrice as MoneyString,
      quantity: e.quantity,
      ...(e.note !== undefined ? { note: e.note } : {}),
    })),
    discount: toMoney(discountCents) as MoneyString,
    subtotal: toMoney(subtotalCents) as MoneyString,
    finalPrice: toMoney(finalCents) as MoneyString,
  };
}

const sampleCart = makeCart([
  {
    menuItemId: 'm_coffee',
    menuName: 'Coffee',
    unitPrice: '25000',
    quantity: 2,
  },
  {
    menuItemId: 'm_cake',
    menuName: 'Cake',
    unitPrice: '15000.50',
    quantity: 1,
  },
]); // subtotal = 65000.50, finalPrice = 65000.50

/* ------------------------------------------------------------------ */
/* Prisma fixture                                                      */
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

interface FixtureClient {
  order: {
    create: ReturnType<typeof vi.fn>;
    findFirst: ReturnType<typeof vi.fn>;
  };
  orderItem: {
    create: ReturnType<typeof vi.fn>;
  };
  payment: {
    create: ReturnType<typeof vi.fn>;
  };
  $transaction: ReturnType<typeof vi.fn>;
}

interface FixtureOptions {
  /**
   * Optional collision plan: the indices in this set indicate which
   * `order.create` invocations should throw a unique-constraint error
   * before the next attempt succeeds. Indices are 0-based across the
   * full sequence of attempts in a single test invocation.
   */
  collideOn?: ReadonlySet<number>;
  /** Optional override for the seeded "max counter" used by `findFirst`. */
  initialMaxCounter?: number;
}

/**
 * Build a tiny in-memory PrismaClient stand-in. Tracks Order rows so
 * `findFirst({ orderBy: order_number desc })` returns the latest
 * created order — enough for the service's `readMaxCounterForPrefix`
 * helper to work. Captures every call so the tests can assert on
 * the data shape passed in.
 */
function makeClient(options: FixtureOptions = {}): {
  client: FixtureClient;
  orders: OrderRow[];
  orderItems: OrderItemRow[];
  payments: PaymentRow[];
  attempts: { current: number };
} {
  const orders: OrderRow[] = [];
  const orderItems: OrderItemRow[] = [];
  const payments: PaymentRow[] = [];
  const attempts = { current: 0 };

  // Seed a synthetic order so `findFirst` returns the desired
  // initial counter value (`initialMaxCounter`) — used to test the
  // collision-retry path without first having to write `n` orders.
  if (options.initialMaxCounter && options.initialMaxCounter > 0) {
    const today = new Date();
    const prefix = `${today.getFullYear()}${(today.getMonth() + 1)
      .toString()
      .padStart(2, '0')}${today.getDate().toString().padStart(2, '0')}`;
    orders.push({
      id: 'o_seed',
      order_number: `${prefix}-${options.initialMaxCounter
        .toString()
        .padStart(4, '0')}`,
      cashier_id: session.userId,
      status: 'PAID',
      subtotal: '0',
      discount: '0',
      final_price: '0',
      payment_method: 'CASH',
      created_at: today,
      cancelled_by: null,
      cancelled_at: null,
      refunded_by: null,
      refunded_at: null,
    });
  }

  const client: FixtureClient = {
    order: {
      findFirst: vi.fn(
        async ({
          where,
        }: {
          where?: { order_number?: { startsWith?: string } };
          orderBy?: unknown;
        }) => {
          const prefix = where?.order_number?.startsWith ?? '';
          const matching = orders
            .filter((o) => o.order_number.startsWith(prefix))
            .sort((a, b) => b.order_number.localeCompare(a.order_number));
          return matching[0] ?? null;
        },
      ),
      create: vi.fn(
        async ({ data }: { data: Omit<OrderRow, 'id' | 'created_at' | 'cancelled_by' | 'cancelled_at' | 'refunded_by' | 'refunded_at'> }) => {
          const idx = attempts.current;
          attempts.current += 1;
          if (options.collideOn?.has(idx)) {
            const err = new Error(
              'Unique constraint failed on the fields: (`order_number`)',
            ) as Error & { code: string; meta: { target: string[] } };
            err.code = 'P2002';
            err.meta = { target: ['order_number'] };
            throw err;
          }
          // Reject if the same order_number is already present —
          // simulates the actual database unique constraint when a
          // collision is NOT injected by the test.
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
      create: vi.fn(async ({ data }: { data: Omit<PaymentRow, 'id' | 'confirmed_at'> }) => {
        const row: PaymentRow = {
          id: `p_${payments.length + 1}`,
          ...data,
          confirmed_at: new Date(),
        };
        payments.push(row);
        return row;
      }),
    },
    $transaction: vi.fn(async (cb: (tx: FixtureClient) => Promise<unknown>) => {
      return cb(client);
    }),
  };
  return { client, orders, orderItems, payments, attempts };
}

/** Build a registry that has both built-in strategies registered. */
function makeRegistry(): PaymentMethodRegistry {
  const registry = new PaymentMethodRegistry();
  registerBuiltInHandlers(registry);
  return registry;
}

/* ------------------------------------------------------------------ */
/* Happy paths                                                         */
/* ------------------------------------------------------------------ */

describe('PosService.createOrderWithPayment', () => {
  it('persists Order, OrderItems, and Payment for a CASH input', async () => {
    const fixture = makeClient();
    const registry = makeRegistry();
    const svc = new PosServiceImpl(fixture.client as never, registry);

    const input: CreateOrderInputCash = {
      paymentMethod: PaymentMethodEnum.CASH,
      cart: sampleCart,
      session,
      cashReceived: '70000' as MoneyString,
      changeAmount: '4999.50' as MoneyString,
    };
    const result = await svc.createOrderWithPayment(input);

    expect(fixture.client.$transaction).toHaveBeenCalledTimes(1);
    expect(fixture.orders).toHaveLength(1);
    expect(fixture.orderItems).toHaveLength(2);
    expect(fixture.payments).toHaveLength(1);

    // Order shape
    const order = fixture.orders[0]!;
    expect(order.cashier_id).toBe(session.userId);
    expect(order.status).toBe(OrderStatus.PAID);
    expect(order.payment_method).toBe('CASH');
    expect(order.subtotal).toBe(sampleCart.subtotal);
    expect(order.discount).toBe(sampleCart.discount);
    expect(order.final_price).toBe(sampleCart.finalPrice);

    // OrderItem snapshots
    expect(fixture.orderItems[0]!.menu_name_snapshot).toBe('Coffee');
    expect(fixture.orderItems[0]!.price_snapshot).toBe('25000');
    expect(fixture.orderItems[0]!.quantity).toBe(2);
    expect(fixture.orderItems[1]!.menu_name_snapshot).toBe('Cake');
    expect(fixture.orderItems[1]!.price_snapshot).toBe('15000.50');
    expect(fixture.orderItems[1]!.quantity).toBe(1);

    // Payment shape
    expect(fixture.payments[0]!.method).toBe('CASH');
    expect(fixture.payments[0]!.cash_received).toBe('70000');
    expect(fixture.payments[0]!.change_amount).toBe('4999.50');
    expect(fixture.payments[0]!.qris_reference_note).toBeNull();
    expect(fixture.payments[0]!.confirmed_by).toBe(session.userId);

    // Returned projection mirrors what the renderer expects
    expect(result.order.orderNumber).toMatch(/^\d{8}-\d{4}$/);
    expect(result.order.status).toBe('PAID');
    expect(result.payment.method).toBe('CASH');
    expect(result.orderItems).toHaveLength(2);
  });

  it('persists Order, OrderItems, and Payment for a QRIS input', async () => {
    const fixture = makeClient();
    const registry = makeRegistry();
    const svc = new PosServiceImpl(fixture.client as never, registry);

    const input: CreateOrderInputQris = {
      paymentMethod: PaymentMethodEnum.QRIS,
      cart: sampleCart,
      session,
      qrisReferenceNote: 'ref-123',
    };
    const result = await svc.createOrderWithPayment(input);

    expect(fixture.payments[0]!.method).toBe('QRIS');
    expect(fixture.payments[0]!.cash_received).toBeNull();
    expect(fixture.payments[0]!.change_amount).toBeNull();
    expect(fixture.payments[0]!.qris_reference_note).toBe('ref-123');
    expect(result.payment.method).toBe('QRIS');
  });
});

/* ------------------------------------------------------------------ */
/* order_number allocation (Req 9.4)                                  */
/* ------------------------------------------------------------------ */

describe('order_number allocation', () => {
  it('formats today as YYYYMMDD-NNNN with a four-digit counter', async () => {
    const fixedNow = new Date(2024, 5, 15, 14, 30, 0); // 2024-06-15
    const fixture = makeClient();
    const svc = new PosServiceImpl(
      fixture.client as never,
      makeRegistry(),
      { now: () => fixedNow },
    );

    const input: CreateOrderInputCash = {
      paymentMethod: PaymentMethodEnum.CASH,
      cart: sampleCart,
      session,
      cashReceived: '65000.50' as MoneyString,
      changeAmount: '0' as MoneyString,
    };
    const result = await svc.createOrderWithPayment(input);
    expect(result.order.orderNumber).toBe('20240615-0001');
  });

  it('increments the counter for subsequent orders on the same day', async () => {
    const fixedNow = new Date(2024, 5, 15, 14, 30, 0);
    const fixture = makeClient();
    const svc = new PosServiceImpl(
      fixture.client as never,
      makeRegistry(),
      { now: () => fixedNow },
    );

    const input: CreateOrderInputCash = {
      paymentMethod: PaymentMethodEnum.CASH,
      cart: sampleCart,
      session,
      cashReceived: '65000.50' as MoneyString,
      changeAmount: '0' as MoneyString,
    };
    const a = await svc.createOrderWithPayment(input);
    const b = await svc.createOrderWithPayment(input);
    const c = await svc.createOrderWithPayment(input);
    expect(a.order.orderNumber).toBe('20240615-0001');
    expect(b.order.orderNumber).toBe('20240615-0002');
    expect(c.order.orderNumber).toBe('20240615-0003');
  });

  it('retries on collision and proceeds to the next counter', async () => {
    const fixedNow = new Date(2024, 5, 15);
    const fixture = makeClient({
      // First two attempts collide; third one succeeds.
      collideOn: new Set([0, 1]),
    });
    const svc = new PosServiceImpl(
      fixture.client as never,
      makeRegistry(),
      { now: () => fixedNow },
    );

    const input: CreateOrderInputCash = {
      paymentMethod: PaymentMethodEnum.CASH,
      cart: sampleCart,
      session,
      cashReceived: '65000.50' as MoneyString,
      changeAmount: '0' as MoneyString,
    };
    const result = await svc.createOrderWithPayment(input);
    expect(fixture.client.order.create).toHaveBeenCalledTimes(3);
    // Counter advances on each collision: 0001, 0002, 0003.
    expect(result.order.orderNumber).toBe('20240615-0003');
  });

  it('throws ConflictError after 5 collision retries (cap)', async () => {
    const fixedNow = new Date(2024, 5, 15);
    const fixture = makeClient({
      collideOn: new Set([0, 1, 2, 3, 4]),
    });
    const svc = new PosServiceImpl(
      fixture.client as never,
      makeRegistry(),
      { now: () => fixedNow },
    );

    const input: CreateOrderInputCash = {
      paymentMethod: PaymentMethodEnum.CASH,
      cart: sampleCart,
      session,
      cashReceived: '65000.50' as MoneyString,
      changeAmount: '0' as MoneyString,
    };
    await expect(svc.createOrderWithPayment(input)).rejects.toBeInstanceOf(
      ConflictError,
    );
    expect(fixture.client.order.create).toHaveBeenCalledTimes(5);
  });
});

/* ------------------------------------------------------------------ */
/* Validation defence-in-depth                                         */
/* ------------------------------------------------------------------ */

describe('cart math re-validation (Req 9.3, 8.4)', () => {
  it('rejects when cart subtotal does not match its entries', async () => {
    const fixture = makeClient();
    const svc = new PosServiceImpl(fixture.client as never, makeRegistry());

    const tampered: CartSnapshot = {
      ...sampleCart,
      subtotal: '1' as MoneyString,
    };
    const input: CreateOrderInputCash = {
      paymentMethod: PaymentMethodEnum.CASH,
      cart: tampered,
      session,
      cashReceived: '65000.50' as MoneyString,
      changeAmount: '65000.49' as MoneyString,
    };
    await expect(svc.createOrderWithPayment(input)).rejects.toBeInstanceOf(
      ValidationError,
    );
    // Transaction never opened.
    expect(fixture.client.$transaction).not.toHaveBeenCalled();
    expect(fixture.orders).toHaveLength(0);
  });

  it('rejects when cart finalPrice does not match subtotal - discount', async () => {
    const fixture = makeClient();
    const svc = new PosServiceImpl(fixture.client as never, makeRegistry());

    const tampered: CartSnapshot = {
      ...sampleCart,
      finalPrice: '0' as MoneyString,
    };
    const input: CreateOrderInputCash = {
      paymentMethod: PaymentMethodEnum.CASH,
      cart: tampered,
      session,
      cashReceived: '65000.50' as MoneyString,
      changeAmount: '0' as MoneyString,
    };
    await expect(svc.createOrderWithPayment(input)).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(fixture.orders).toHaveLength(0);
  });

  it('rejects when the strategy validate fails (defence in depth)', async () => {
    const fixture = makeClient();
    const svc = new PosServiceImpl(fixture.client as never, makeRegistry());

    const input: CreateOrderInputCash = {
      paymentMethod: PaymentMethodEnum.CASH,
      cart: sampleCart,
      session,
      cashReceived: '70000' as MoneyString,
      // Stale change forces strategy.validate() to throw.
      changeAmount: '0' as MoneyString,
    };
    await expect(svc.createOrderWithPayment(input)).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(fixture.client.$transaction).not.toHaveBeenCalled();
  });
});

/* ------------------------------------------------------------------ */
/* Post-tx invariant assertion (Req 9.3, Property 5)                  */
/* ------------------------------------------------------------------ */

describe('Final_Price invariant assertion', () => {
  it('throws when the strategy persists the wrong final_price', async () => {
    const fixture = makeClient();
    const registry = new PaymentMethodRegistry();
    // Register a malicious strategy that lies — `validate` returns
    // OK but the strategy calls a `buildPaymentRecord` that triggers
    // a mismatch when we tamper with the order row before the
    // assertion fires. Easier path: monkey-patch `order.create` to
    // return a row whose `final_price` does not match the input.
    registry.register({
      ...cashPaymentStrategy,
    });
    const svc = new PosServiceImpl(fixture.client as never, registry);

    fixture.client.order.create.mockImplementationOnce(
      async ({ data }: { data: Omit<OrderRow, 'id' | 'created_at' | 'cancelled_by' | 'cancelled_at' | 'refunded_by' | 'refunded_at'> }) => {
        // Persist with a tampered final_price that doesn't match
        // sum(price_snapshot * quantity) - discount.
        return {
          id: 'o_tampered',
          ...data,
          final_price: '1', // breaks the invariant
          created_at: new Date(),
          cancelled_by: null,
          cancelled_at: null,
          refunded_by: null,
          refunded_at: null,
        };
      },
    );

    const input: CreateOrderInputCash = {
      paymentMethod: PaymentMethodEnum.CASH,
      cart: sampleCart,
      session,
      cashReceived: '70000' as MoneyString,
      changeAmount: '4999.50' as MoneyString,
    };
    await expect(svc.createOrderWithPayment(input)).rejects.toBeInstanceOf(
      IoError,
    );
  });

  it('passes the assertion for a correctly-persisted order with discount', async () => {
    const fixture = makeClient();
    const registry = makeRegistry();
    const svc = new PosServiceImpl(fixture.client as never, registry);

    const cart = makeCart(
      [
        {
          menuItemId: 'm_x',
          menuName: 'X',
          unitPrice: '10000',
          quantity: 3,
        },
      ],
      '5000',
    );
    // subtotal = 30000, discount = 5000, finalPrice = 25000

    const input: CreateOrderInputCash = {
      paymentMethod: PaymentMethodEnum.CASH,
      cart,
      session,
      cashReceived: '25000' as MoneyString,
      changeAmount: '0' as MoneyString,
    };
    await expect(svc.createOrderWithPayment(input)).resolves.toBeDefined();
    expect(fixture.orders[0]!.final_price).toBe('25000');
  });
});

/* ------------------------------------------------------------------ */
/* Strategy registration                                               */
/* ------------------------------------------------------------------ */

describe('strategy resolution', () => {
  it('throws ValidationError when the registry does not have the requested method', async () => {
    const fixture = makeClient();
    const empty = new PaymentMethodRegistry();
    // Only register CASH; QRIS is missing.
    empty.register(cashPaymentStrategy);
    const svc = new PosServiceImpl(fixture.client as never, empty);

    const input: CreateOrderInputQris = {
      paymentMethod: PaymentMethodEnum.QRIS,
      cart: sampleCart,
      session,
      qrisReferenceNote: null,
    };
    await expect(svc.createOrderWithPayment(input)).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(fixture.client.$transaction).not.toHaveBeenCalled();
  });

  it('uses the registered strategy to build the Payment seed', async () => {
    const fixture = makeClient();
    const registry = new PaymentMethodRegistry();
    // Replace the qris strategy with a spy strategy.
    const spyStrategy = {
      ...qrisPaymentStrategy,
      buildPaymentRecord: vi.fn(qrisPaymentStrategy.buildPaymentRecord),
    };
    registry.register(spyStrategy);
    const svc = new PosServiceImpl(fixture.client as never, registry);

    const input: CreateOrderInputQris = {
      paymentMethod: PaymentMethodEnum.QRIS,
      cart: sampleCart,
      session,
      qrisReferenceNote: 'spy-ref',
    };
    await svc.createOrderWithPayment(input);
    expect(spyStrategy.buildPaymentRecord).toHaveBeenCalledTimes(1);
  });
});
