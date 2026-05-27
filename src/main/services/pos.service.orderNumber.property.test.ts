// Feature: nefo-pos, Property 8: order_number uniqueness
/**
 * Property test for `order_number` uniqueness
 * (design §Correctness Properties — Property 8).
 *
 * Property statement (design.md):
 *
 *   *For any* sequence of `N` successful `createOrderWithPayment`
 *   invocations, the set of generated `order_number` values has
 *   cardinality `N`.
 *
 * Validates: Requirements 9.4
 *
 * Test strategy
 * --------------------------------------------------------------------
 * Property 8 is enforced by `POS_Service.createOrderWithPayment` —
 * specifically by `allocateAndCreateOrder`, which reads the highest
 * `NNNN` counter for today's `YYYYMMDD` prefix, then probes
 * `prefix-(counter + attempt)` until the unique-constraint insert
 * succeeds (with a cap of 5 retries, design §Order Creation and
 * Payment Flow). The check is purely about the orchestration of
 * Prisma calls inside the transaction, so we drive the service
 * against a shared in-memory PrismaClient stub (the same fixture
 * pattern used by `pos.service.test.ts`) rather than a real SQLite
 * file. That keeps each iteration fast enough to run 100+ samples
 * inside the property project's 30s budget.
 *
 * The stub mirrors the production database's contract that matters
 * for this property:
 *
 *   - `order.create` rejects with a `P2002 / target=order_number`
 *     error when the supplied `order_number` already exists in the
 *     in-memory `orders` table (this is what triggers the service's
 *     retry loop).
 *   - `order.findFirst({ where: { order_number: { startsWith }, },
 *     orderBy: { order_number: 'desc' } })` returns the latest
 *     row matching the date prefix so the service can read the
 *     "max counter so far".
 *
 * Each generator iteration:
 *
 *   1. Builds a fresh PrismaClient stub plus a registry pre-loaded
 *      with the built-in CASH and QRIS strategies. The clock is
 *      pinned to a fixed date so every order in the iteration
 *      belongs to the same `YYYYMMDD` prefix — that's the regime
 *      where uniqueness is non-trivial (different days trivially
 *      produce different prefixes).
 *   2. Optionally pre-seeds the stub with a synthetic order whose
 *      counter is `seedCounter` so the service starts allocating
 *      from a non-zero base. This exercises the
 *      `readMaxCounterForPrefix` branch.
 *   3. Runs `N` successful `createOrderWithPayment` calls in
 *      sequence with varying CASH / QRIS payloads.
 *   4. Asserts that every persisted `order.order_number` is unique
 *      and that the count of persisted Orders equals `N` (the
 *      cardinality assertion from Property 8).
 *
 * A second property re-runs the same harness with a *random
 * collision plan* injected on top of the natural unique-constraint
 * check: a subset of the early `order.create` invocations is forced
 * to throw the unique-constraint error so the retry loop fires.
 * Property 8 must still hold across the *successful* invocations
 * even when each one had to retry. The collision plan is bounded
 * so the retry cap (5 attempts) is never exhausted — that branch is
 * covered by `pos.service.test.ts` which asserts the `ConflictError`.
 *
 * Iteration count: `numRuns: 100`, the minimum required by the
 * design (`vitest.workspace.ts` — `property` project, design
 * §Testing Strategy).
 *
 * Generator notes (input space)
 * --------------------------------------------------------------------
 *
 *   - `N` is drawn from `[1, 25]`. The lower bound of 1 keeps the
 *     property meaningful for trivial sequences (a single order is
 *     trivially unique). The upper bound of 25 keeps iteration time
 *     bounded; uniqueness is structural, not scale-dependent, so
 *     larger N adds runtime without adding coverage.
 *   - `seedCounter` is drawn from `[0, 50]` so the service
 *     occasionally allocates from a non-zero base. The cap of 50
 *     keeps the iteration well below the 9999/day overflow; the
 *     overflow branch is covered by `pos.service.test.ts`.
 *   - Each call uses a small, internally-consistent CASH or QRIS
 *     cart. We don't reuse `cartSnapshotArb` from `src/test/arbs`
 *     because that arbitrary can produce empty carts (which
 *     `assertCartConsistent` rejects); a local helper builds a
 *     guaranteed-non-empty consistent cart in cents arithmetic.
 *   - Collision indices for the second property are sampled as a
 *     bounded subset of `[0, N)` so the retry loop is always able
 *     to find a free counter within the 5-attempt cap.
 */
import { describe, it, expect, vi } from 'vitest';
import fc from 'fast-check';

import {
  PaymentMethod as PaymentMethodEnum,
  Role,
} from '@shared/domain/enums';
import type { MoneyString } from '@shared/domain/money';
import type { CartSnapshot, SessionInfo } from '@shared/domain/types';

import {
  PaymentMethodRegistry,
  registerBuiltInHandlers,
} from './payment/registry';
import type {
  CreateOrderInput,
  CreateOrderInputCash,
  CreateOrderInputQris,
} from './payment/PaymentMethod';

import { PosServiceImpl } from './pos.service';

/* ------------------------------------------------------------------ */
/* Shared session                                                      */
/* ------------------------------------------------------------------ */

const session: SessionInfo = {
  userId: 'u_cashier_property',
  username: 'cashier',
  role: Role.STAFF,
};

/* ------------------------------------------------------------------ */
/* Money helpers (integer cents — same approach as pos.service.ts)    */
/* ------------------------------------------------------------------ */

function centsToMoney(cents: number): MoneyString {
  if (cents <= 0) return '0' as MoneyString;
  const whole = Math.floor(cents / 100);
  const frac = cents % 100;
  if (frac === 0) return String(whole) as MoneyString;
  return `${whole}.${frac.toString().padStart(2, '0')}` as MoneyString;
}

/* ------------------------------------------------------------------ */
/* Cart and input arbitraries                                          */
/* ------------------------------------------------------------------ */

/**
 * Internally-consistent CartSnapshot built from cents arithmetic.
 *
 * The cart is guaranteed non-empty (Req: assertCartConsistent
 * rejects empty carts) and has at least one entry. The unit price
 * is constrained to a sane sub-range (`[100, 100_000]` cents,
 * i.e. `1.00` to `1000.00`) so we never trip the `MAX_MONEY` cap
 * when summing. Quantity is `[1, 5]` to keep totals small enough
 * that a `cashReceived = finalPrice` field is trivial to satisfy.
 */
const consistentCartArb: fc.Arbitrary<CartSnapshot> = fc
  .array(
    fc.record({
      menuItemId: fc.stringMatching(/^[a-z0-9]{6,12}$/),
      menuName: fc
        .string({ minLength: 1, maxLength: 20 })
        .filter((s) => s.trim().length >= 1),
      unitPriceCents: fc.integer({ min: 100, max: 100_000 }),
      quantity: fc.integer({ min: 1, max: 5 }),
    }),
    { minLength: 1, maxLength: 4 },
  )
  .map((entries) => {
    const subtotalCents = entries.reduce(
      (acc, e) => acc + e.unitPriceCents * e.quantity,
      0,
    );
    return {
      entries: entries.map((e) => ({
        menuItemId: e.menuItemId,
        menuName: e.menuName,
        unitPrice: centsToMoney(e.unitPriceCents),
        quantity: e.quantity,
      })),
      discount: '0' as MoneyString,
      subtotal: centsToMoney(subtotalCents),
      finalPrice: centsToMoney(subtotalCents),
    };
  });

/**
 * Arbitrary `CreateOrderInput` (CASH or QRIS) for a fresh cart.
 * For CASH we set `cashReceived = finalPrice` and `changeAmount = 0`
 * so the strategy's defence-in-depth re-validation always passes.
 */
const createOrderInputArb: fc.Arbitrary<CreateOrderInput> = consistentCartArb
  .chain<CreateOrderInput>((cart) =>
    fc.oneof(
      fc.constant<CreateOrderInputCash>({
        paymentMethod: PaymentMethodEnum.CASH,
        cart,
        session,
        cashReceived: cart.finalPrice,
        changeAmount: '0' as MoneyString,
      }),
      // QRIS note is either `null` (no note) or a non-empty string
      // after trim (the QRIS strategy rejects whitespace-only notes
      // because the handler is supposed to normalise empty input to
      // `null`). We feed only the two valid shapes here.
      fc.option(
        fc
          .string({ minLength: 1, maxLength: 50 })
          .filter((s) => s.trim().length >= 1 && s.length <= 200),
        { nil: null },
      ).map<CreateOrderInputQris>((note) => ({
        paymentMethod: PaymentMethodEnum.QRIS,
        cart,
        session,
        qrisReferenceNote: note,
      })),
    ),
  );

/* ------------------------------------------------------------------ */
/* PrismaClient stub                                                   */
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
  orderItem: { create: ReturnType<typeof vi.fn> };
  payment: { create: ReturnType<typeof vi.fn> };
  $transaction: ReturnType<typeof vi.fn>;
}

interface FixtureOptions {
  /** Optional seed for the "max counter" returned by `findFirst`. */
  initialMaxCounter?: number;
  /**
   * Optional collision plan: a `Set` of 0-based attempt indices that
   * should throw a unique-constraint error on `order.create`. Indices
   * are global across all `order.create` invocations in the test, so
   * `{0, 2}` means "the 1st and 3rd `create` calls collide".
   */
  collideOn?: ReadonlySet<number>;
  /** Fixed date used to derive the `YYYYMMDD` prefix. */
  fixedNow: Date;
}

function formatPrefix(d: Date): string {
  const y = d.getFullYear().toString().padStart(4, '0');
  const m = (d.getMonth() + 1).toString().padStart(2, '0');
  const day = d.getDate().toString().padStart(2, '0');
  return `${y}${m}${day}`;
}

function makeClient(options: FixtureOptions): {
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

  if (options.initialMaxCounter && options.initialMaxCounter > 0) {
    const prefix = formatPrefix(options.fixedNow);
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
      created_at: options.fixedNow,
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
          const idx = attempts.current;
          attempts.current += 1;

          // Forced-collision plan (still fires unique-constraint error
          // even if the order_number isn't actually duplicated yet —
          // simulates two parallel actors racing on the same key).
          if (options.collideOn?.has(idx)) {
            const err = new Error(
              'Unique constraint failed on the fields: (`order_number`)',
            ) as Error & { code: string; meta: { target: string[] } };
            err.code = 'P2002';
            err.meta = { target: ['order_number'] };
            throw err;
          }

          // Natural unique-constraint check — rejects duplicates the
          // same way SQLite would.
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
            created_at: options.fixedNow,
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
      create: vi.fn(
        async ({ data }: { data: Omit<OrderItemRow, 'id'> }) => {
          const row: OrderItemRow = {
            id: `oi_${orderItems.length + 1}`,
            ...data,
          };
          orderItems.push(row);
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
          const row: PaymentRow = {
            id: `p_${payments.length + 1}`,
            ...data,
            confirmed_at: options.fixedNow,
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

  return { client, orders, orderItems, payments, attempts };
}

function makeRegistry(): PaymentMethodRegistry {
  const registry = new PaymentMethodRegistry();
  registerBuiltInHandlers(registry);
  return registry;
}

/* ------------------------------------------------------------------ */
/* Property                                                            */
/* ------------------------------------------------------------------ */

describe('Property 8: order_number uniqueness', () => {
  it(
    'every persisted order_number across N successful createOrderWithPayment calls is unique',
    async () => {
      await fc.assert(
        fc.asyncProperty(
          // N — the length of the order sequence. Bounded to keep
          // iteration time inside the property project's 30s budget;
          // uniqueness is structural, not scale-dependent.
          fc.integer({ min: 1, max: 25 }),
          // Initial counter seed so the allocator sometimes starts
          // from a non-zero base. Bounded well below the 9999/day
          // overflow so we never trip the cap.
          fc.integer({ min: 0, max: 50 }),
          // The actual order inputs. We generate `N` of them via
          // `fc.array` chained on the count so each iteration uses a
          // fresh sequence.
          fc.array(createOrderInputArb, { minLength: 1, maxLength: 25 }),
          async (n, seedCounter, inputsRaw) => {
            // Trim / pad the inputs to exactly `n` entries (we
            // generated up to 25 above, but `n` may be smaller).
            const inputs = inputsRaw.slice(0, n);
            // If the generator produced fewer than `n` entries we
            // shrink `n` to match — no need to fabricate inputs.
            const effectiveN = inputs.length;

            const fixedNow = new Date(2024, 5, 15, 14, 30, 0);
            const fixture = makeClient({
              fixedNow,
              initialMaxCounter: seedCounter,
            });
            const svc = new PosServiceImpl(
              fixture.client as never,
              makeRegistry(),
              { now: () => fixedNow },
            );

            for (const input of inputs) {
              await svc.createOrderWithPayment(input);
            }

            // Cardinality assertion (Property 8): N successful
            // invocations produce exactly N persisted Orders, and the
            // set of order_numbers has cardinality N.
            const initialOrderCount = seedCounter > 0 ? 1 : 0;
            const persistedOrderNumbers = fixture.orders
              .map((o) => o.order_number)
              .slice(initialOrderCount);
            expect(persistedOrderNumbers).toHaveLength(effectiveN);
            const uniqueNumbers = new Set(persistedOrderNumbers);
            expect(uniqueNumbers.size).toBe(effectiveN);
            // Sanity: every allocated number conforms to the
            // `YYYYMMDD-NNNN` shape for the fixed prefix.
            const expectedPrefix = formatPrefix(fixedNow);
            for (const num of persistedOrderNumbers) {
              expect(num).toMatch(
                new RegExp(`^${expectedPrefix}-\\d{4}$`),
              );
            }
          },
        ),
        { numRuns: 100 },
      );
    },
    60_000,
  );

  it(
    'order_number uniqueness holds even when collisions force retries',
    async () => {
      await fc.assert(
        fc.asyncProperty(
          // Smaller N for the collision variant so the (collisions
          // x retries x N) work stays bounded. Each natural insert
          // can require up to 4 retries (the cap is 5 total attempts)
          // so the collision plan is bounded accordingly.
          fc.integer({ min: 1, max: 10 }),
          fc.integer({ min: 0, max: 20 }),
          fc.array(createOrderInputArb, { minLength: 1, maxLength: 10 }),
          // Per-order collision count. A value of `k` for the `i`-th
          // order means the first `k` attempts of that order fail
          // with the unique-constraint error. We cap at 4 so the
          // 5-attempt service cap is never exhausted (the cap-
          // exhaustion case is covered by `pos.service.test.ts`).
          fc.array(fc.integer({ min: 0, max: 4 }), {
            minLength: 1,
            maxLength: 10,
          }),
          async (n, seedCounter, inputsRaw, collisionCountsRaw) => {
            const inputs = inputsRaw.slice(0, n);
            const effectiveN = inputs.length;
            const collisionCounts = collisionCountsRaw.slice(0, effectiveN);

            // Translate per-order collision counts into a flat set
            // of global attempt indices. The service makes
            // `1 + collisionCount` attempts for the i-th order, so
            // we know the global index of each.
            const collideOn = new Set<number>();
            let globalIdx = 0;
            for (let i = 0; i < effectiveN; i += 1) {
              const k = collisionCounts[i] ?? 0;
              for (let r = 0; r < k; r += 1) {
                collideOn.add(globalIdx + r);
              }
              globalIdx += k + 1;
            }

            const fixedNow = new Date(2024, 5, 15, 14, 30, 0);
            const fixture = makeClient({
              fixedNow,
              initialMaxCounter: seedCounter,
              collideOn,
            });
            const svc = new PosServiceImpl(
              fixture.client as never,
              makeRegistry(),
              { now: () => fixedNow },
            );

            for (const input of inputs) {
              await svc.createOrderWithPayment(input);
            }

            const initialOrderCount = seedCounter > 0 ? 1 : 0;
            const persistedOrderNumbers = fixture.orders
              .map((o) => o.order_number)
              .slice(initialOrderCount);
            expect(persistedOrderNumbers).toHaveLength(effectiveN);
            expect(new Set(persistedOrderNumbers).size).toBe(effectiveN);
          },
        ),
        { numRuns: 100 },
      );
    },
    60_000,
  );
});
