/**
 * Integration test: Dashboard_Service.
 *
 * Drives the service end-to-end against a real, on-disk SQLite
 * database under a temp directory. Covers:
 *
 *   - Empty-state payload shape (Req 20.1, 20.5, 27.5)
 *   - Today metrics: total sales, transaction count, best-seller
 *     by `menu_name_snapshot` (Req 20.1)
 *   - `null` best-seller when no PAID orders exist for today
 *     (Req 20.5)
 *   - Month metrics: income, expenses, net profit (Req 20.1)
 *   - `CANCELLED` and `REFUNDED` orders are excluded from every
 *     order-derived aggregate (Req 20.4)
 *   - Active staff count counts only `STAFF` users with
 *     `active = true` (Req 20.1)
 *   - Upcoming events: only events with `date >= today`, ordered
 *     by `(date ASC, created_at ASC)`, capped at 5 (Req 19.4, 20.1)
 *   - Chart data: 30-day daily, 12-week weekly, 12-month monthly
 *     buckets sized correctly with zero-fill, top 5 menu items by
 *     quantity, expenses by every category (Req 20.3)
 *
 * The service takes an injectable `clock` so we can pin "now" to a
 * deterministic instant. All seeded `Date` values are written via
 * the Prisma `created_at` field directly (which the schema only
 * defaults when omitted, so an explicit value overrides it).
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
  EXPENSE_CATEGORY_VALUES,
  ExpenseCategory,
  OrderStatus,
  PaymentMethod,
  Role,
} from '@shared/domain/enums';

import { setUserDataOverride } from '../db/paths';

import { DashboardService } from './dashboard.service';
import { DatabaseService } from './database.service';

/* ------------------------------------------------------------------ */
/* Shared bootstrap                                                    */
/* ------------------------------------------------------------------ */

let tempDir: string;
let dbService: DatabaseService;

let cashier: { id: string };
let staffActive: { id: string };
let staffInactive: { id: string };
let owner: { id: string };

/**
 * Pin the dashboard's clock to a deterministic instant. We use
 * 2025-06-15 12:00:00 local time so:
 *   - "today" boundaries cover the whole calendar day 2025-06-15
 *   - "this month" covers all of June 2025
 *   - the 30-day window starts at 2025-05-17
 *   - the 12-week window starts on the Monday 11 weeks before
 *     2025-06-09 (which is the Monday of 2025-06-15)
 *   - the 12-month window starts on 2024-07-01
 */
const NOW = new Date(2025, 5, 15, 12, 0, 0, 0); // Sunday June 15 2025

function makeService(now: Date = NOW): DashboardService {
  return new DashboardService(dbService.getClient(), () => now);
}

beforeAll(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nefo-dashboard-'));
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
  // Wipe in dependency order: payments → order_items → orders → ...
  await db.payment.deleteMany({});
  await db.orderItem.deleteMany({});
  await db.order.deleteMany({});
  await db.expense.deleteMany({});
  await db.cafeEvent.deleteMany({});
  await db.menuItem.deleteMany({});
  await db.menuCategory.deleteMany({});
  await db.shift.deleteMany({});
  await db.user.deleteMany({});

  // Seed users used as cashier / staff-count fixtures.
  const c = await db.user.create({
    data: {
      username: 'cashier',
      password_hash: 'placeholder',
      role: Role.STAFF,
      active: true,
    },
  });
  const sa = await db.user.create({
    data: {
      username: 'sa',
      password_hash: 'placeholder',
      role: Role.STAFF,
      active: true,
    },
  });
  const si = await db.user.create({
    data: {
      username: 'si',
      password_hash: 'placeholder',
      role: Role.STAFF,
      active: false, // excluded from active staff count
    },
  });
  const o = await db.user.create({
    data: {
      username: 'owner',
      password_hash: 'placeholder',
      role: Role.OWNER, // excluded from active staff count
      active: true,
    },
  });
  cashier = { id: c.id };
  staffActive = { id: sa.id };
  staffInactive = { id: si.id };
  owner = { id: o.id };
});

afterEach(async () => {
  // Defensive cleanup if a test leaves rows behind on failure.
  const db = dbService.getClient();
  await db.payment.deleteMany({});
  await db.orderItem.deleteMany({});
  await db.order.deleteMany({});
  await db.expense.deleteMany({});
  await db.cafeEvent.deleteMany({});
  await db.menuItem.deleteMany({});
  await db.menuCategory.deleteMany({});
  await db.shift.deleteMany({});
  await db.user.deleteMany({});
});

/* ------------------------------------------------------------------ */
/* Seed helpers                                                        */
/* ------------------------------------------------------------------ */

/**
 * Persist an Order with one OrderItem. The signature accepts every
 * dimension the dashboard tests care about so each call site is a
 * single line: (status, createdAt, finalPrice, snapshotName, qty).
 */
async function seedOrder(opts: {
  createdAt: Date;
  status?: OrderStatus;
  finalPrice: string;
  snapshotName: string;
  quantity: number;
  paymentMethod?: PaymentMethod;
}): Promise<string> {
  const db = dbService.getClient();
  const status = opts.status ?? OrderStatus.PAID;
  const paymentMethod = opts.paymentMethod ?? PaymentMethod.CASH;

  // Generate a unique order number per call so the unique index does
  // not collide between fixtures created in the same test.
  const ts = opts.createdAt.getTime();
  const orderNumber = `T${ts.toString().padStart(13, '0')}-${Math.floor(
    Math.random() * 10_000,
  )
    .toString()
    .padStart(4, '0')}`;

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

  // OrderItem with the snapshot name + quantity. We need a real
  // MenuItem because of the FK; create one per test on demand.
  const category = await db.menuCategory.upsert({
    where: { name: 'cat' },
    create: { name: 'cat' },
    update: {},
  });
  const menuItem = await db.menuItem.create({
    data: {
      name: opts.snapshotName,
      price: opts.finalPrice,
      category_id: category.id,
      active: true,
    },
  });
  await db.orderItem.create({
    data: {
      order_id: order.id,
      menu_item_id: menuItem.id,
      menu_name_snapshot: opts.snapshotName,
      price_snapshot: opts.finalPrice,
      quantity: opts.quantity,
    },
  });

  return order.id;
}

/** Persist an expense for a given local-time date. */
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

/** Persist a CafeEvent with a UTC-midnight date matching `iso`. */
async function seedEvent(opts: {
  title: string;
  date: string; // YYYY-MM-DD
  description?: string | null;
  createdAt?: Date;
}): Promise<string> {
  const created = await dbService.getClient().cafeEvent.create({
    data: {
      title: opts.title,
      date: new Date(`${opts.date}T00:00:00.000Z`),
      description: opts.description ?? null,
      ...(opts.createdAt ? { created_at: opts.createdAt } : {}),
    },
  });
  return created.id;
}

/* ------------------------------------------------------------------ */
/* Empty state                                                         */
/* ------------------------------------------------------------------ */

describe('DashboardService.get — empty state', () => {
  it('returns zero metrics, null best-seller, and zero-filled charts', async () => {
    const svc = makeService();
    const payload = await svc.get({});

    expect(payload.metrics.todayTotalSales).toBe('0');
    expect(payload.metrics.todayTransactionCount).toBe(0);
    expect(payload.metrics.monthIncome).toBe('0');
    expect(payload.metrics.monthExpenses).toBe('0');
    expect(payload.metrics.monthNetProfit).toBe('0');
    expect(payload.metrics.todayBestSeller).toBeNull();
    // Owner is OWNER role, the inactive staff is excluded, leaving
    // exactly the two active STAFF rows seeded in beforeEach.
    expect(payload.metrics.activeStaffCount).toBe(2);
    expect(payload.metrics.upcomingEvents).toEqual([]);

    expect(payload.charts.dailySales).toHaveLength(30);
    expect(payload.charts.weeklySales).toHaveLength(12);
    expect(payload.charts.monthlySales).toHaveLength(12);
    expect(payload.charts.topMenuItems).toEqual([]);

    // Every category is surfaced with `'0'` when no expenses exist.
    expect(payload.charts.expensesByCategory).toHaveLength(
      EXPENSE_CATEGORY_VALUES.length,
    );
    for (const bucket of payload.charts.expensesByCategory) {
      expect(bucket.total).toBe('0');
    }

    // Daily / weekly / monthly buckets are zero-filled.
    expect(payload.charts.dailySales.every((b) => b.total === '0')).toBe(true);
    expect(payload.charts.weeklySales.every((b) => b.total === '0')).toBe(true);
    expect(payload.charts.monthlySales.every((b) => b.total === '0')).toBe(
      true,
    );
  });

  it('uses unused fixture vars to keep ESLint happy', () => {
    // Reference the fixtures that some test paths may not use.
    expect(staffActive.id).toBeDefined();
    expect(staffInactive.id).toBeDefined();
    expect(owner.id).toBeDefined();
  });
});

/* ------------------------------------------------------------------ */
/* Today metrics                                                        */
/* ------------------------------------------------------------------ */

describe('DashboardService.get — today metrics', () => {
  it('sums today PAID orders and counts transactions', async () => {
    // Two PAID orders today.
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 9, 0, 0, 0),
      finalPrice: '12.50',
      snapshotName: 'Latte',
      quantity: 1,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 14, 0, 0, 0),
      finalPrice: '7.00',
      snapshotName: 'Espresso',
      quantity: 1,
    });
    // Yesterday's order — must not contribute to today's metrics.
    await seedOrder({
      createdAt: new Date(2025, 5, 14, 9, 0, 0, 0),
      finalPrice: '999.99',
      snapshotName: 'Yesterday',
      quantity: 1,
    });

    const payload = await makeService().get({});

    expect(payload.metrics.todayTotalSales).toBe('19.50');
    expect(payload.metrics.todayTransactionCount).toBe(2);
  });

  it('excludes CANCELLED and REFUNDED orders from today (Req 20.4)', async () => {
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 9, 0, 0, 0),
      finalPrice: '10',
      snapshotName: 'Latte',
      quantity: 1,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 10, 0, 0, 0),
      finalPrice: '50',
      snapshotName: 'Burger',
      quantity: 1,
      status: OrderStatus.CANCELLED,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 11, 0, 0, 0),
      finalPrice: '30',
      snapshotName: 'Refund',
      quantity: 1,
      status: OrderStatus.REFUNDED,
    });

    const payload = await makeService().get({});

    expect(payload.metrics.todayTotalSales).toBe('10');
    expect(payload.metrics.todayTransactionCount).toBe(1);
  });

  it('returns the highest-quantity menu_name_snapshot as today best-seller', async () => {
    // Latte sold 5 today, Espresso sold 8 today.
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 8, 0, 0, 0),
      finalPrice: '25',
      snapshotName: 'Latte',
      quantity: 5,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 9, 0, 0, 0),
      finalPrice: '24',
      snapshotName: 'Espresso',
      quantity: 8,
    });

    const payload = await makeService().get({});

    expect(payload.metrics.todayBestSeller).toEqual({
      menuName: 'Espresso',
      quantitySold: 8,
    });
  });

  it('returns null best-seller when no PAID orders exist today (Req 20.5)', async () => {
    // Yesterday has a PAID order; today has only a CANCELLED order.
    await seedOrder({
      createdAt: new Date(2025, 5, 14, 9, 0, 0, 0),
      finalPrice: '10',
      snapshotName: 'Yesterday',
      quantity: 3,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 9, 0, 0, 0),
      finalPrice: '10',
      snapshotName: 'CancelledToday',
      quantity: 1,
      status: OrderStatus.CANCELLED,
    });

    const payload = await makeService().get({});

    expect(payload.metrics.todayBestSeller).toBeNull();
  });
});

/* ------------------------------------------------------------------ */
/* Month metrics                                                        */
/* ------------------------------------------------------------------ */

describe('DashboardService.get — month metrics', () => {
  it('sums income and expenses over the current calendar month', async () => {
    // Income: 100 + 50 = 150 in June 2025.
    await seedOrder({
      createdAt: new Date(2025, 5, 1, 9, 0, 0, 0),
      finalPrice: '100',
      snapshotName: 'A',
      quantity: 1,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 30, 9, 0, 0, 0),
      finalPrice: '50',
      snapshotName: 'B',
      quantity: 1,
    });
    // May 2025 income — not part of this month.
    await seedOrder({
      createdAt: new Date(2025, 4, 31, 23, 0, 0, 0),
      finalPrice: '999',
      snapshotName: 'May',
      quantity: 1,
    });

    // Expenses in June: 30 + 20 = 50.
    await seedExpense({
      date: new Date(2025, 5, 5, 0, 0, 0, 0),
      category: ExpenseCategory.RENT,
      amount: '30',
    });
    await seedExpense({
      date: new Date(2025, 5, 20, 0, 0, 0, 0),
      category: ExpenseCategory.SALARY,
      amount: '20',
    });
    // May expense — must be ignored.
    await seedExpense({
      date: new Date(2025, 4, 1, 0, 0, 0, 0),
      category: ExpenseCategory.SALARY,
      amount: '500',
    });

    const payload = await makeService().get({});

    expect(payload.metrics.monthIncome).toBe('150');
    expect(payload.metrics.monthExpenses).toBe('50');
    expect(payload.metrics.monthNetProfit).toBe('100');
  });

  it('excludes CANCELLED and REFUNDED orders from monthly income (Req 20.4)', async () => {
    await seedOrder({
      createdAt: new Date(2025, 5, 5, 9, 0, 0, 0),
      finalPrice: '100',
      snapshotName: 'Paid',
      quantity: 1,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 6, 9, 0, 0, 0),
      finalPrice: '500',
      snapshotName: 'Cancelled',
      quantity: 1,
      status: OrderStatus.CANCELLED,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 7, 9, 0, 0, 0),
      finalPrice: '300',
      snapshotName: 'Refunded',
      quantity: 1,
      status: OrderStatus.REFUNDED,
    });

    const payload = await makeService().get({});

    expect(payload.metrics.monthIncome).toBe('100');
  });
});

/* ------------------------------------------------------------------ */
/* Active staff count                                                   */
/* ------------------------------------------------------------------ */

describe('DashboardService.get — active staff count', () => {
  it('counts only STAFF users with active=true (Req 20.1)', async () => {
    const payload = await makeService().get({});
    // Seeded in beforeEach: cashier (STAFF active), staffActive (STAFF
    // active), staffInactive (STAFF inactive — excluded), owner
    // (OWNER — excluded).
    expect(payload.metrics.activeStaffCount).toBe(2);
  });
});

/* ------------------------------------------------------------------ */
/* Upcoming events                                                      */
/* ------------------------------------------------------------------ */

describe('DashboardService.get — upcoming events', () => {
  it('includes events with date >= today, ordered (date ASC, created_at ASC), capped at 5', async () => {
    // Past events (excluded).
    await seedEvent({ title: 'Past1', date: '2025-06-14' });
    await seedEvent({ title: 'Past2', date: '2025-01-01' });

    // Today's event (included).
    await seedEvent({ title: 'Today', date: '2025-06-15' });

    // Future events.
    await seedEvent({ title: 'Future1', date: '2025-06-16' });
    await seedEvent({ title: 'Future2', date: '2025-06-17' });

    // Two events on the same future date; created_at tiebreaker.
    await seedEvent({
      title: 'Tie-A',
      date: '2025-06-18',
      createdAt: new Date('2025-06-01T10:00:00.000Z'),
    });
    await seedEvent({
      title: 'Tie-B',
      date: '2025-06-18',
      createdAt: new Date('2025-06-01T11:00:00.000Z'),
    });

    // 7 events qualify but the cap is 5.
    const payload = await makeService().get({});
    const titles = payload.metrics.upcomingEvents.map((e) => e.title);

    expect(titles).toEqual(['Today', 'Future1', 'Future2', 'Tie-A', 'Tie-B']);
    expect(payload.metrics.upcomingEvents).toHaveLength(5);
  });

  it('returns an empty list when no upcoming events exist (Req 27.5)', async () => {
    await seedEvent({ title: 'Past', date: '2025-06-14' });

    const payload = await makeService().get({});
    expect(payload.metrics.upcomingEvents).toEqual([]);
  });
});

/* ------------------------------------------------------------------ */
/* Charts                                                              */
/* ------------------------------------------------------------------ */

describe('DashboardService.get — charts', () => {
  it('emits 30 daily buckets ending today, with totals at the right offsets', async () => {
    // Two orders today (offset 29) and one order 5 days ago (offset
    // 24) within the daily window.
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 9, 0, 0, 0),
      finalPrice: '10',
      snapshotName: 'A',
      quantity: 1,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 12, 0, 0, 0),
      finalPrice: '5',
      snapshotName: 'B',
      quantity: 1,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 10, 9, 0, 0, 0),
      finalPrice: '7',
      snapshotName: 'C',
      quantity: 1,
    });

    // An order outside the 30-day window (40 days ago) — excluded.
    await seedOrder({
      createdAt: new Date(2025, 4, 6, 9, 0, 0, 0),
      finalPrice: '999',
      snapshotName: 'OldDaily',
      quantity: 1,
    });

    const payload = await makeService().get({});

    expect(payload.charts.dailySales).toHaveLength(30);
    // Last bucket is today.
    expect(payload.charts.dailySales[29]).toEqual({
      date: '2025-06-15',
      total: '15',
    });
    // 5 days before today (index 24) is 2025-06-10.
    expect(payload.charts.dailySales[24]).toEqual({
      date: '2025-06-10',
      total: '7',
    });
    // First bucket is 29 days before today.
    expect(payload.charts.dailySales[0]?.date).toBe('2025-05-17');
  });

  it('emits 12 weekly buckets keyed by Monday, with this-week total set', async () => {
    // 2025-06-15 is Sunday; Monday of this week is 2025-06-09.
    await seedOrder({
      createdAt: new Date(2025, 5, 9, 9, 0, 0, 0),
      finalPrice: '20',
      snapshotName: 'WeekStart',
      quantity: 1,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 15, 9, 0, 0, 0),
      finalPrice: '15',
      snapshotName: 'WeekEnd',
      quantity: 1,
    });

    const payload = await makeService().get({});

    expect(payload.charts.weeklySales).toHaveLength(12);
    expect(payload.charts.weeklySales[11]).toEqual({
      weekStart: '2025-06-09',
      total: '35',
    });
  });

  it('emits 12 monthly buckets keyed to the 1st, with current-month total set', async () => {
    await seedOrder({
      createdAt: new Date(2025, 5, 5, 9, 0, 0, 0),
      finalPrice: '40',
      snapshotName: 'M1',
      quantity: 1,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 14, 9, 0, 0, 0),
      finalPrice: '60',
      snapshotName: 'M2',
      quantity: 1,
    });
    // Previous month — should land in bucket index 10 (2025-05-01).
    await seedOrder({
      createdAt: new Date(2025, 4, 15, 9, 0, 0, 0),
      finalPrice: '25',
      snapshotName: 'M_prev',
      quantity: 1,
    });

    const payload = await makeService().get({});

    expect(payload.charts.monthlySales).toHaveLength(12);
    expect(payload.charts.monthlySales[11]).toEqual({
      month: '2025-06-01',
      total: '100',
    });
    expect(payload.charts.monthlySales[10]).toEqual({
      month: '2025-05-01',
      total: '25',
    });
    // Earliest bucket (index 0) is 11 months before June 2025 →
    // 2024-07-01.
    expect(payload.charts.monthlySales[0]?.month).toBe('2024-07-01');
  });

  it('returns top 5 menu items by quantity for the current month, grouped by snapshot name (Req 20.3)', async () => {
    // Place six different snapshots in the current month with
    // different total quantities. Top 5 should be returned, ordered
    // descending.
    await seedOrder({
      createdAt: new Date(2025, 5, 5, 9, 0, 0, 0),
      finalPrice: '10',
      snapshotName: 'Coffee',
      quantity: 100,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 7, 9, 0, 0, 0),
      finalPrice: '10',
      snapshotName: 'Tea',
      quantity: 80,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 8, 9, 0, 0, 0),
      finalPrice: '10',
      snapshotName: 'Cake',
      quantity: 60,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 9, 9, 0, 0, 0),
      finalPrice: '10',
      snapshotName: 'Sandwich',
      quantity: 40,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 10, 9, 0, 0, 0),
      finalPrice: '10',
      snapshotName: 'Soda',
      quantity: 20,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 11, 9, 0, 0, 0),
      finalPrice: '10',
      snapshotName: 'Water',
      quantity: 5, // outside top-5
    });
    // Two more orders for "Coffee" — should aggregate by snapshot.
    await seedOrder({
      createdAt: new Date(2025, 5, 12, 9, 0, 0, 0),
      finalPrice: '10',
      snapshotName: 'Coffee',
      quantity: 50,
    });

    const payload = await makeService().get({});

    expect(payload.charts.topMenuItems).toEqual([
      { menuName: 'Coffee', quantity: 150 },
      { menuName: 'Tea', quantity: 80 },
      { menuName: 'Cake', quantity: 60 },
      { menuName: 'Sandwich', quantity: 40 },
      { menuName: 'Soda', quantity: 20 },
    ]);
  });

  it('excludes CANCELLED / REFUNDED orders from the top-menu chart (Req 20.4)', async () => {
    // Big-quantity but CANCELLED order — must not appear.
    await seedOrder({
      createdAt: new Date(2025, 5, 5, 9, 0, 0, 0),
      finalPrice: '10',
      snapshotName: 'CancelledItem',
      quantity: 999,
      status: OrderStatus.CANCELLED,
    });
    await seedOrder({
      createdAt: new Date(2025, 5, 6, 9, 0, 0, 0),
      finalPrice: '10',
      snapshotName: 'PaidItem',
      quantity: 5,
    });

    const payload = await makeService().get({});

    expect(payload.charts.topMenuItems).toEqual([
      { menuName: 'PaidItem', quantity: 5 },
    ]);
  });

  it('groups expenses by category and zero-fills missing categories', async () => {
    await seedExpense({
      date: new Date(2025, 5, 5, 0, 0, 0, 0),
      category: ExpenseCategory.SALARY,
      amount: '100',
    });
    await seedExpense({
      date: new Date(2025, 5, 6, 0, 0, 0, 0),
      category: ExpenseCategory.SALARY,
      amount: '50',
    });
    await seedExpense({
      date: new Date(2025, 5, 6, 0, 0, 0, 0),
      category: ExpenseCategory.RENT,
      amount: '200',
    });
    // Outside the month — excluded.
    await seedExpense({
      date: new Date(2025, 4, 1, 0, 0, 0, 0),
      category: ExpenseCategory.SALARY,
      amount: '999',
    });

    const payload = await makeService().get({});

    const map = new Map(
      payload.charts.expensesByCategory.map((b) => [b.category, b.total]),
    );
    expect(map.get(ExpenseCategory.SALARY)).toBe('150');
    expect(map.get(ExpenseCategory.RENT)).toBe('200');
    // Other categories surface with `'0'`.
    expect(map.get(ExpenseCategory.INGREDIENTS)).toBe('0');
    expect(map.get(ExpenseCategory.WATER)).toBe('0');
    expect(map.get(ExpenseCategory.OTHER)).toBe('0');
    expect(payload.charts.expensesByCategory).toHaveLength(
      EXPENSE_CATEGORY_VALUES.length,
    );
  });
});
