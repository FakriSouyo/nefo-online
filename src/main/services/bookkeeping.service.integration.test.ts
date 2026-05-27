/**
 * Integration test: Bookkeeping_Service.
 *
 * Drives `aggregate(period)` end-to-end against a real, on-disk
 * SQLite database under a temp directory. Covers the core
 * acceptance-criteria branches (Req 15, 16):
 *
 *   - Empty-state payload: zero totals, empty groupings, valid
 *     `period.startAt` / `period.endAt` (Req 15.6, 16.6)
 *   - Income totals: total / cash / qris match the seeded sums
 *     (Req 15.1, 15.2, 15.3)
 *   - Income split invariant: cash + qris == total (Req 15.4)
 *   - Status filter: CANCELLED / REFUNDED Orders excluded from
 *     income and from `byMenu` (Req 15.5, 13.x)
 *   - Expenses: total + by-category buckets, only non-zero
 *     categories surfaced (Req 16.1, 16.6)
 *   - Net profit equation: `total_income - total_expenses` clamped
 *     to zero (Req 16.5)
 *   - Period boundaries (Property 29):
 *       · Today: 00:00:00.000–23:59:59.999 of the local calendar
 *         day (Req 16.2)
 *       · This Week: Mon..Sun of the local week (Req 16.2)
 *       · This Month: 1st..last of the local month (Req 16.2)
 *       · Custom Range inclusive (Req 16.3)
 *   - Custom range `from > to` rejected with `VALIDATION` "Invalid
 *     date range" (Req 16.4)
 *
 * Property tests for the universal invariants (income split, totals
 * correctness, net profit, period boundaries) live alongside this
 * test in tasks 6.10–6.13. This integration test focuses on the
 * concrete acceptance-criteria branches that property tests do not
 * cover directly (status filter, by-category / by-menu projections,
 * empty-state shape).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import {
  ExpenseCategory,
  OrderStatus,
  PaymentMethod,
  PeriodKind,
  Role,
} from '@shared/domain/enums';

import { setUserDataOverride } from '../db/paths';
import { ValidationError } from '../ipc/errors';

import { BookkeepingService } from './bookkeeping.service';
import { DatabaseService } from './database.service';

/* ------------------------------------------------------------------ */
/* Shared bootstrap                                                    */
/* ------------------------------------------------------------------ */

let tempDir: string;
let dbService: DatabaseService;
let cashier: { id: string };

/**
 * Pin the bookkeeping clock to a deterministic instant. We use
 * 2025-06-15 12:00:00 local time (Sunday June 15 2025) to match the
 * dashboard test's reference instant so:
 *   - "today" covers 2025-06-15 00:00:00.000–23:59:59.999
 *   - "this week" covers 2025-06-09 (Mon)–2025-06-15 (Sun)
 *   - "this month" covers 2025-06-01–2025-06-30
 */
const NOW = new Date(2025, 5, 15, 12, 0, 0, 0);

function makeService(now: Date = NOW): BookkeepingService {
  return new BookkeepingService(dbService.getClient(), () => now);
}

beforeAll(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nefo-bookkeeping-'));
  setUserDataOverride(tempDir);
  delete process.env['DATABASE_URL'];

  dbService = new DatabaseService({
    schemaPath: path.resolve(process.cwd(), 'prisma', 'schema.prisma'),
  });
  await dbService.init();
});

afterAll(async () => {
  await dbService.dispose();
  setUserDataOverride(undefined);
  delete process.env['DATABASE_URL'];
  fs.rmSync(tempDir, { recursive: true, force: true });
});

beforeEach(async () => {
  const db = dbService.getClient();
  await db.payment.deleteMany({});
  await db.orderItem.deleteMany({});
  await db.order.deleteMany({});
  await db.expense.deleteMany({});
  await db.menuItem.deleteMany({});
  await db.menuCategory.deleteMany({});
  await db.user.deleteMany({});

  // Seed a cashier so order FK constraints succeed.
  const c = await db.user.create({
    data: {
      username: 'cashier',
      password_hash: 'placeholder',
      role: Role.STAFF,
      active: true,
    },
  });
  cashier = { id: c.id };
});

afterEach(async () => {
  const db = dbService.getClient();
  await db.payment.deleteMany({});
  await db.orderItem.deleteMany({});
  await db.order.deleteMany({});
  await db.expense.deleteMany({});
  await db.menuItem.deleteMany({});
  await db.menuCategory.deleteMany({});
  await db.user.deleteMany({});
});

/* ------------------------------------------------------------------ */
/* Seed helpers                                                        */
/* ------------------------------------------------------------------ */

interface SeedOrderItem {
  snapshotName: string;
  /** Per-item snapshot price (canonical money string). */
  priceSnapshot: string;
  quantity: number;
}

/**
 * Persist an Order with one-or-more OrderItems and an optional
 * Payment row. Returns the order id so the caller can chain
 * mutations (cancel / refund) when the test path needs it.
 */
async function seedOrder(opts: {
  createdAt: Date;
  status?: OrderStatus;
  finalPrice: string;
  paymentMethod?: PaymentMethod;
  items?: SeedOrderItem[];
}): Promise<string> {
  const db = dbService.getClient();
  const status = opts.status ?? OrderStatus.PAID;
  const paymentMethod = opts.paymentMethod ?? PaymentMethod.CASH;
  const items = opts.items ?? [
    {
      snapshotName: 'Item',
      priceSnapshot: opts.finalPrice,
      quantity: 1,
    },
  ];

  // Generate a unique order number per call.
  const orderNumber = `T${opts.createdAt.getTime()}-${Math.floor(
    Math.random() * 100_000,
  )
    .toString()
    .padStart(5, '0')}`;

  const order = await db.order.create({
    data: {
      order_number: orderNumber,
      cashier_id: cashier.id,
      status,
      subtotal: opts.finalPrice,
      discount: '0',
      final_price: opts.finalPrice,
      payment_method: paymentMethod,
      created_at: opts.createdAt,
    },
  });

  // OrderItems require a real MenuItem (FK). Reuse a single
  // category per test for simplicity.
  const category = await db.menuCategory.upsert({
    where: { name: 'cat' },
    create: { name: 'cat' },
    update: {},
  });
  for (const item of items) {
    const menuItem = await db.menuItem.create({
      data: {
        name: item.snapshotName,
        price: item.priceSnapshot,
        category_id: category.id,
        active: true,
      },
    });
    await db.orderItem.create({
      data: {
        order_id: order.id,
        menu_item_id: menuItem.id,
        menu_name_snapshot: item.snapshotName,
        price_snapshot: item.priceSnapshot,
        quantity: item.quantity,
      },
    });
  }

  return order.id;
}

async function seedExpense(opts: {
  date: Date;
  category: ExpenseCategory;
  amount: string;
}): Promise<void> {
  await dbService.getClient().expense.create({
    data: {
      category: opts.category,
      amount: opts.amount,
      date: opts.date,
    },
  });
}

/* ------------------------------------------------------------------ */
/* Empty state (Req 15.6, 16.6)                                        */
/* ------------------------------------------------------------------ */

describe('BookkeepingService.aggregate — empty state', () => {
  it('returns zero totals and empty groupings when no data exists', async () => {
    const svc = makeService();
    const payload = await svc.aggregate({
      period: { kind: PeriodKind.TODAY },
    });

    expect(payload.totals.totalIncome).toBe('0');
    expect(payload.totals.cashIncome).toBe('0');
    expect(payload.totals.qrisIncome).toBe('0');
    expect(payload.totals.totalExpenses).toBe('0');
    expect(payload.totals.netProfit).toBe('0');
    expect(payload.byCategory).toEqual([]);
    expect(payload.byMenu).toEqual([]);

    // Period boundary surfaces canonical ISO strings.
    expect(typeof payload.period.startAt).toBe('string');
    expect(typeof payload.period.endAt).toBe('string');
    expect(new Date(payload.period.startAt).getTime()).toBeLessThanOrEqual(
      new Date(payload.period.endAt).getTime(),
    );
  });
});

/* ------------------------------------------------------------------ */
/* Income totals + split invariant (Req 15.1, 15.2, 15.3, 15.4)        */
/* ------------------------------------------------------------------ */

describe('BookkeepingService.aggregate — income totals', () => {
  it('sums final_price across PAID Orders by payment method', async () => {
    // Today: two cash orders + one QRIS order.
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 9, 0, 0),
      finalPrice: '15000',
      paymentMethod: PaymentMethod.CASH,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 11, 30, 0),
      finalPrice: '7500.50',
      paymentMethod: PaymentMethod.CASH,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 14, 0, 0),
      finalPrice: '20000',
      paymentMethod: PaymentMethod.QRIS,
    });

    const svc = makeService();
    const payload = await svc.aggregate({
      period: { kind: PeriodKind.TODAY },
    });

    expect(payload.totals.cashIncome).toBe('22500.50');
    expect(payload.totals.qrisIncome).toBe('20000');
    expect(payload.totals.totalIncome).toBe('42500.50');
  });

  it('cash + qris == total income (split invariant)', async () => {
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 9, 0, 0),
      finalPrice: '12345.67',
      paymentMethod: PaymentMethod.CASH,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 10, 0, 0),
      finalPrice: '987.65',
      paymentMethod: PaymentMethod.QRIS,
    });

    const svc = makeService();
    const { totals } = await svc.aggregate({
      period: { kind: PeriodKind.TODAY },
    });

    // Reassemble in cents to confirm the equality holds without
    // string-comparison gotchas.
    const toCents = (s: string): number => {
      const [i = '0', f = ''] = s.split('.');
      return Number(i) * 100 + Number((f + '00').slice(0, 2));
    };
    expect(toCents(totals.cashIncome) + toCents(totals.qrisIncome)).toBe(
      toCents(totals.totalIncome),
    );
  });

  it('excludes CANCELLED and REFUNDED Orders from income', async () => {
    // Two PAID orders (counted) and two terminal orders (excluded).
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 9, 0, 0),
      finalPrice: '10000',
      paymentMethod: PaymentMethod.CASH,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 10, 0, 0),
      finalPrice: '5000',
      paymentMethod: PaymentMethod.QRIS,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 11, 0, 0),
      finalPrice: '99999',
      paymentMethod: PaymentMethod.CASH,
      status: OrderStatus.CANCELLED,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 12, 0, 0),
      finalPrice: '88888',
      paymentMethod: PaymentMethod.QRIS,
      status: OrderStatus.REFUNDED,
    });

    const svc = makeService();
    const { totals } = await svc.aggregate({
      period: { kind: PeriodKind.TODAY },
    });

    expect(totals.cashIncome).toBe('10000');
    expect(totals.qrisIncome).toBe('5000');
    expect(totals.totalIncome).toBe('15000');
  });
});

/* ------------------------------------------------------------------ */
/* Expenses + net profit (Req 16.1, 16.5, 16.6)                        */
/* ------------------------------------------------------------------ */

describe('BookkeepingService.aggregate — expenses + net profit', () => {
  it('groups expenses by category and surfaces only non-zero buckets', async () => {
    await seedExpense({
      date: new Date(2025, 5, 15),
      category: ExpenseCategory.INGREDIENTS,
      amount: '5000',
    });
    await seedExpense({
      date: new Date(2025, 5, 15),
      category: ExpenseCategory.INGREDIENTS,
      amount: '2500',
    });
    await seedExpense({
      date: new Date(2025, 5, 15),
      category: ExpenseCategory.RENT,
      amount: '10000',
    });

    const svc = makeService();
    const payload = await svc.aggregate({
      period: { kind: PeriodKind.TODAY },
    });

    expect(payload.totals.totalExpenses).toBe('17500');
    // Only the two seeded categories appear; the other six are
    // omitted (Req 16.6).
    expect(payload.byCategory).toHaveLength(2);
    const ingredients = payload.byCategory.find(
      (b) => b.category === ExpenseCategory.INGREDIENTS,
    );
    const rent = payload.byCategory.find(
      (b) => b.category === ExpenseCategory.RENT,
    );
    expect(ingredients?.total).toBe('7500');
    expect(rent?.total).toBe('10000');
  });

  it('computes net profit = total_income - total_expenses', async () => {
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 9, 0, 0),
      finalPrice: '50000',
      paymentMethod: PaymentMethod.CASH,
    });
    await seedExpense({
      date: new Date(2025, 5, 15),
      category: ExpenseCategory.INGREDIENTS,
      amount: '12500',
    });

    const svc = makeService();
    const { totals } = await svc.aggregate({
      period: { kind: PeriodKind.TODAY },
    });

    expect(totals.totalIncome).toBe('50000');
    expect(totals.totalExpenses).toBe('12500');
    expect(totals.netProfit).toBe('37500');
  });

  it('clamps net profit to zero when expenses exceed income', async () => {
    // No orders, only expenses.
    await seedExpense({
      date: new Date(2025, 5, 15),
      category: ExpenseCategory.RENT,
      amount: '10000',
    });

    const svc = makeService();
    const { totals } = await svc.aggregate({
      period: { kind: PeriodKind.TODAY },
    });

    expect(totals.totalIncome).toBe('0');
    expect(totals.totalExpenses).toBe('10000');
    expect(totals.netProfit).toBe('0');
  });
});

/* ------------------------------------------------------------------ */
/* By-menu sales (Req 16.1)                                            */
/* ------------------------------------------------------------------ */

describe('BookkeepingService.aggregate — byMenu', () => {
  it('groups by menu_name_snapshot with summed quantity and total', async () => {
    // Two items, two orders, one item appears in both.
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 9, 0, 0),
      finalPrice: '15000',
      paymentMethod: PaymentMethod.CASH,
      items: [
        { snapshotName: 'Latte', priceSnapshot: '5000', quantity: 2 },
        { snapshotName: 'Croissant', priceSnapshot: '5000', quantity: 1 },
      ],
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 11, 0, 0),
      finalPrice: '5000',
      paymentMethod: PaymentMethod.CASH,
      items: [{ snapshotName: 'Latte', priceSnapshot: '5000', quantity: 1 }],
    });

    const svc = makeService();
    const { byMenu } = await svc.aggregate({
      period: { kind: PeriodKind.TODAY },
    });

    expect(byMenu).toHaveLength(2);
    // Sorted by total desc (Latte: 3 × 5000 = 15000 > Croissant: 5000).
    expect(byMenu[0]).toEqual({
      menuName: 'Latte',
      quantity: 3,
      total: '15000',
    });
    expect(byMenu[1]).toEqual({
      menuName: 'Croissant',
      quantity: 1,
      total: '5000',
    });
  });

  it('excludes items from CANCELLED / REFUNDED Orders', async () => {
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 9, 0, 0),
      finalPrice: '5000',
      paymentMethod: PaymentMethod.CASH,
      items: [{ snapshotName: 'Latte', priceSnapshot: '5000', quantity: 1 }],
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 10, 0, 0),
      finalPrice: '5000',
      paymentMethod: PaymentMethod.CASH,
      status: OrderStatus.CANCELLED,
      items: [
        { snapshotName: 'CancelledItem', priceSnapshot: '5000', quantity: 99 },
      ],
    });

    const svc = makeService();
    const { byMenu } = await svc.aggregate({
      period: { kind: PeriodKind.TODAY },
    });

    expect(byMenu).toHaveLength(1);
    expect(byMenu[0]?.menuName).toBe('Latte');
  });
});

/* ------------------------------------------------------------------ */
/* Period boundaries (Property 29 / Req 16.2, 16.3)                    */
/* ------------------------------------------------------------------ */

describe('BookkeepingService.aggregate — period boundaries', () => {
  it('Today covers 00:00:00.000 to 23:59:59.999 of the current local day', async () => {
    // Yesterday late evening (excluded).
    await seedOrder({
      createdAt: new Date(2025, 5, 14, 23, 59, 59, 999),
      finalPrice: '99999',
      paymentMethod: PaymentMethod.CASH,
    });
    // Today 00:00:00.000 (included — boundary).
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 0, 0, 0, 0),
      finalPrice: '5000',
      paymentMethod: PaymentMethod.CASH,
    });
    // Today 23:59:59.999 (included — boundary).
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 23, 59, 59, 999),
      finalPrice: '7000',
      paymentMethod: PaymentMethod.CASH,
    });
    // Tomorrow 00:00:00.000 (excluded).
    await seedOrder({
      createdAt: new Date(2025, 5, 16, 0, 0, 0, 0),
      finalPrice: '88888',
      paymentMethod: PaymentMethod.CASH,
    });

    const svc = makeService();
    const { totals } = await svc.aggregate({
      period: { kind: PeriodKind.TODAY },
    });

    expect(totals.totalIncome).toBe('12000');
  });

  it('This Week covers Mon..Sun of the local week (boundary 2025-06-15 is Sunday)', async () => {
    // Sunday June 8 (excluded — previous week's Sunday).
    await seedOrder({
      createdAt: new Date(2025, 5, 8, 12, 0, 0),
      finalPrice: '99999',
      paymentMethod: PaymentMethod.CASH,
    });
    // Monday June 9 (included — week start).
    await seedOrder({
      createdAt: new Date(2025, 5, 9, 0, 0, 0, 0),
      finalPrice: '1000',
      paymentMethod: PaymentMethod.CASH,
    });
    // Sunday June 15 (included — week end).
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 23, 59, 59, 999),
      finalPrice: '2000',
      paymentMethod: PaymentMethod.CASH,
    });
    // Monday June 16 (excluded).
    await seedOrder({
      createdAt: new Date(2025, 5, 16, 0, 0, 0, 0),
      finalPrice: '88888',
      paymentMethod: PaymentMethod.CASH,
    });

    const svc = makeService();
    const { totals } = await svc.aggregate({
      period: { kind: PeriodKind.THIS_WEEK },
    });

    expect(totals.totalIncome).toBe('3000');
  });

  it('This Month covers 1st..last of the current local month', async () => {
    // May 31 23:59 (excluded).
    await seedOrder({
      createdAt: new Date(2025, 4, 31, 23, 59, 59, 999),
      finalPrice: '99999',
      paymentMethod: PaymentMethod.CASH,
    });
    // June 1 00:00 (included).
    await seedOrder({
      createdAt: new Date(2025, 5, 1, 0, 0, 0, 0),
      finalPrice: '1000',
      paymentMethod: PaymentMethod.CASH,
    });
    // June 30 23:59 (included).
    await seedOrder({
      createdAt: new Date(2025, 5, 30, 23, 59, 59, 999),
      finalPrice: '2000',
      paymentMethod: PaymentMethod.CASH,
    });
    // July 1 00:00 (excluded).
    await seedOrder({
      createdAt: new Date(2025, 6, 1, 0, 0, 0, 0),
      finalPrice: '88888',
      paymentMethod: PaymentMethod.CASH,
    });

    const svc = makeService();
    const { totals } = await svc.aggregate({
      period: { kind: PeriodKind.THIS_MONTH },
    });

    expect(totals.totalIncome).toBe('3000');
  });

  it('Custom Range uses inclusive local-time boundaries', async () => {
    // Outside (excluded).
    await seedOrder({
      createdAt: new Date(2025, 5, 9, 23, 59, 59, 999),
      finalPrice: '99999',
      paymentMethod: PaymentMethod.CASH,
    });
    // Range start 2025-06-10 00:00 (included).
    await seedOrder({
      createdAt: new Date(2025, 5, 10, 0, 0, 0, 0),
      finalPrice: '1000',
      paymentMethod: PaymentMethod.CASH,
    });
    // Range end 2025-06-12 23:59:59.999 (included).
    await seedOrder({
      createdAt: new Date(2025, 5, 12, 23, 59, 59, 999),
      finalPrice: '2000',
      paymentMethod: PaymentMethod.CASH,
    });
    // Outside (excluded).
    await seedOrder({
      createdAt: new Date(2025, 5, 13, 0, 0, 0, 0),
      finalPrice: '88888',
      paymentMethod: PaymentMethod.CASH,
    });

    const svc = makeService();
    const { totals } = await svc.aggregate({
      period: {
        kind: PeriodKind.CUSTOM,
        from: '2025-06-10',
        to: '2025-06-12',
      },
    });

    expect(totals.totalIncome).toBe('3000');
  });

  it('rejects custom range with from > to as VALIDATION', async () => {
    const svc = makeService();
    await expect(
      svc.aggregate({
        period: {
          kind: PeriodKind.CUSTOM,
          from: '2025-06-15',
          to: '2025-06-10',
        },
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects calendar-invalid custom range dates as VALIDATION', async () => {
    const svc = makeService();
    await expect(
      svc.aggregate({
        period: {
          kind: PeriodKind.CUSTOM,
          from: '2025-02-30',
          to: '2025-03-15',
        },
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});
