/**
 * POS_Service — single transactional entry point for Order, OrderItem,
 * and Payment persistence (Req 9, 10.6, 11.5; design §Order Creation
 * and Payment Flow, §Service Catalogue).
 *
 * The renderer never calls `order.create` directly in v1. Both
 * `payment.confirmCash` and `payment.confirmQris` route through the
 * corresponding handler classes (`cash.handler.ts`, `qris.handler.ts`)
 * which validate their handler-specific inputs and then call
 * `createOrderWithPayment`. This service opens exactly one Prisma
 * `$transaction` covering all three rows so a partial state never
 * persists (Req 9.6, 10.6, 11.5; Property 7).
 *
 * Method surface:
 *   - `createOrderWithPayment(input)` — bound (indirectly through the
 *     payment handlers) to `payment.confirmCash` and
 *     `payment.confirmQris`.
 *
 * The `order.create` IPC channel itself is rejected with `PERMISSION`
 * in v1 — the channel is reserved for a future payment method that
 * delegates persistence (design §Order Creation and Payment Flow).
 *
 * Steps inside the transaction (the order matters for atomicity):
 *
 *   1. Re-validate the renderer-supplied `CartSnapshot` math against
 *      its entries (`assertCartConsistent`, shared with the cash
 *      handler) — Req 8.4, 9.3, 29.3.
 *   2. Resolve the payment-method strategy from the registry and call
 *      `strategy.validate(input)` for defence-in-depth (Req 29.3,
 *      31.1).
 *   3. Allocate a unique `order_number` in `YYYYMMDD-NNNN` format
 *      using a counter scoped to today's calendar date (Req 9.4).
 *      Collision retry is capped at 5 attempts per design §Order
 *      Creation and Payment Flow.
 *   4. Insert the Order row with `status = 'PAID'`, the cart's
 *      subtotal/discount/finalPrice, and the cashier id from the
 *      session.
 *   5. Insert one OrderItem row per cart entry with
 *      `menu_name_snapshot` and `price_snapshot` frozen at sale time
 *      (Req 9.2, Property 6).
 *   6. Insert the Payment row built by `strategy.buildPaymentRecord`.
 *   7. Assert the post-transaction invariant
 *      `Final_Price = sum(price_snapshot * quantity) - discount`
 *      (Req 9.3, Property 5). On failure throw — the surrounding
 *      transaction rolls back so no partial state remains.
 *
 * Money arithmetic uses integer cents inside this service so the
 * invariant assertion never trips on IEEE-754 drift. The cents
 * helpers are duplicated locally (rather than imported from the
 * cash handler) to keep the dependency graph one-directional —
 * the cash handler calls into this service, not the other way
 * around.
 *
 * @see ./payment/PaymentMethod.ts (CreateOrderInput, PaymentMethod, PosService)
 * @see ./payment/registry.ts (PaymentMethodRegistry)
 * @see ./payment/cash.handler.ts (assertCartConsistent)
 * @see Requirements 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 10.5, 10.6, 11.3, 11.5, 11.6, 11.7, 31.1
 */
import type { PrismaClient } from '@prisma/client';

import { OrderStatus } from '@shared/domain/enums';
import { parseMoneyString, type MoneyString } from '@shared/domain/money';
import type {
  CartEntry,
  Order,
  OrderItem,
  Payment,
} from '@shared/domain/types';
import type { OrderConfirmation } from '@shared/ipc/contracts';

import { ConflictError, IoError } from '../ipc/errors';

import { assertCartConsistent } from './payment/cash.handler';
import type {
  CreateOrderInput,
  PosService,
} from './payment/PaymentMethod';
import type { PaymentMethodRegistry } from './payment/registry';

/* ------------------------------------------------------------------ */
/* Constants                                                            */
/* ------------------------------------------------------------------ */

/**
 * Maximum number of `order_number` collision retries. The format is
 * `YYYYMMDD-NNNN` so up to 9999 orders per calendar day are
 * representable; in practice the next-counter probe collides only
 * under extreme concurrency (unlikely in single-process Electron
 * with SQLite serialised writes — design §Order Creation and Payment
 * Flow). Five attempts is the spec's cap.
 */
const ORDER_NUMBER_MAX_RETRIES = 5;

/** Width of the `NNNN` counter portion of an `order_number`. */
const ORDER_NUMBER_COUNTER_WIDTH = 4;

/** Maximum representable counter for one calendar day (`9999`). */
const ORDER_NUMBER_MAX_COUNTER = 9999;

/* ------------------------------------------------------------------ */
/* Money helpers (integer cents)                                       */
/* ------------------------------------------------------------------ */

/**
 * Parse a `MoneyString` into integer cents. Caller is responsible for
 * ensuring the input passed `isMoneyString` first; this helper does
 * not re-validate.
 */
function moneyToCents(value: string): number {
  const [intPart = '0', fracPart = ''] = value.split('.');
  const fracPadded = (fracPart + '00').slice(0, 2);
  return Number(intPart) * 100 + Number(fracPadded);
}

/* ------------------------------------------------------------------ */
/* order_number allocation                                              */
/* ------------------------------------------------------------------ */

/** Format a `Date` as a `YYYYMMDD` string in local time. */
function formatDatePrefix(now: Date): string {
  const y = now.getFullYear().toString().padStart(4, '0');
  const m = (now.getMonth() + 1).toString().padStart(2, '0');
  const d = now.getDate().toString().padStart(2, '0');
  return `${y}${m}${d}`;
}

/**
 * Read the highest `NNNN` counter currently used for the supplied
 * `prefix` ("YYYYMMDD") inside the transaction. Returns 0 when no
 * order has been allocated for the day yet.
 */
async function readMaxCounterForPrefix(
  tx: Pick<PrismaClient, 'order'>,
  prefix: string,
): Promise<number> {
  const row = await tx.order.findFirst({
    where: { order_number: { startsWith: `${prefix}-` } },
    orderBy: { order_number: 'desc' },
    select: { order_number: true },
  });
  if (!row) return 0;
  const suffix = row.order_number.slice(prefix.length + 1);
  // The `startsWith` filter matches `YYYYMMDD-NNNN`; the suffix is
  // always the four-digit counter for orders allocated by this
  // service. Defensive parse in case a future migration introduces
  // a different shape.
  const counter = Number(suffix);
  if (!Number.isFinite(counter) || counter < 0) return 0;
  return counter;
}

/** Render `prefix` and `counter` into the canonical `YYYYMMDD-NNNN` string. */
function formatOrderNumber(prefix: string, counter: number): string {
  return `${prefix}-${counter.toString().padStart(ORDER_NUMBER_COUNTER_WIDTH, '0')}`;
}

/* ------------------------------------------------------------------ */
/* Row → projection                                                     */
/* ------------------------------------------------------------------ */

/**
 * Shape returned by `prisma.order.*`. Decimal columns expose
 * `toString()` returning the canonical decimal string used as a
 * `MoneyString` across the IPC boundary (mirrors `mapMenu` in
 * `menu.service.ts`).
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

/** Project an Order row for the renderer. */
function mapOrder(row: OrderRow): Order {
  return {
    id: row.id,
    orderNumber: row.order_number,
    cashierId: row.cashier_id,
    status: row.status as OrderStatus,
    subtotal: parseMoneyString(row.subtotal.toString()),
    discount: parseMoneyString(row.discount.toString()),
    finalPrice: parseMoneyString(row.final_price.toString()),
    paymentMethod: row.payment_method as Order['paymentMethod'],
    createdAt: row.created_at.toISOString(),
    cancelledBy: row.cancelled_by,
    cancelledAt: row.cancelled_at ? row.cancelled_at.toISOString() : null,
    refundedBy: row.refunded_by,
    refundedAt: row.refunded_at ? row.refunded_at.toISOString() : null,
  };
}

interface OrderItemRow {
  id: string;
  order_id: string;
  menu_item_id: string;
  menu_name_snapshot: string;
  price_snapshot: { toString(): string };
  quantity: number;
  note: string | null;
}

/** Project an OrderItem row for the renderer. */
function mapOrderItem(row: OrderItemRow): OrderItem {
  return {
    id: row.id,
    orderId: row.order_id,
    menuItemId: row.menu_item_id,
    menuNameSnapshot: row.menu_name_snapshot,
    priceSnapshot: parseMoneyString(row.price_snapshot.toString()),
    quantity: row.quantity,
    note: row.note,
  };
}

interface PaymentRow {
  id: string;
  order_id: string;
  method: string;
  cash_received: { toString(): string } | null;
  change_amount: { toString(): string } | null;
  qris_reference_note: string | null;
  confirmed_by: string;
  confirmed_at: Date;
}

/** Project a Payment row for the renderer. */
function mapPayment(row: PaymentRow): Payment {
  return {
    id: row.id,
    orderId: row.order_id,
    method: row.method as Payment['method'],
    cashReceived:
      row.cash_received !== null
        ? parseMoneyString(row.cash_received.toString())
        : null,
    changeAmount:
      row.change_amount !== null
        ? parseMoneyString(row.change_amount.toString())
        : null,
    qrisReferenceNote: row.qris_reference_note,
    confirmedBy: row.confirmed_by,
    confirmedAt: row.confirmed_at.toISOString(),
  };
}

/* ------------------------------------------------------------------ */
/* Prisma error inspection                                              */
/* ------------------------------------------------------------------ */

/**
 * Returns true when `err` looks like a Prisma unique-constraint
 * failure (`P2002`) for the `order_number` column. We can't import
 * `Prisma.PrismaClientKnownRequestError` without coupling the file
 * to the runtime Prisma module, so we do a structural check the same
 * way `category.service.ts` and friends do.
 */
function isOrderNumberCollision(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) return false;
  if ((err as { code?: unknown }).code !== 'P2002') return false;
  const meta = (err as { meta?: { target?: unknown } }).meta;
  if (!meta || meta.target === undefined) return true;
  // `target` may be a string or a string array depending on the
  // Prisma version. Match either shape against `order_number`.
  if (typeof meta.target === 'string') {
    return meta.target.includes('order_number');
  }
  if (Array.isArray(meta.target)) {
    return meta.target.some(
      (t) => typeof t === 'string' && t.includes('order_number'),
    );
  }
  return false;
}

/* ------------------------------------------------------------------ */
/* Service                                                              */
/* ------------------------------------------------------------------ */

/**
 * `POS_Service` implementation.
 *
 * Constructed once at startup with the live `PrismaClient` and the
 * process-wide `PaymentMethodRegistry`. The handlers are constructed
 * against this instance and bound to their IPC channels by
 * `registerServices`.
 */
export class PosServiceImpl implements PosService {
  /**
   * Optional clock injection point. Tests pass a fixed `now()` so the
   * `YYYYMMDD-NNNN` allocation is deterministic.
   */
  private readonly clock: () => Date;

  public constructor(
    private readonly db: PrismaClient,
    private readonly payments: PaymentMethodRegistry,
    options?: { now?: () => Date },
  ) {
    this.clock = options?.now ?? (() => new Date());
  }

  /**
   * Single transactional entry point for Order + OrderItem + Payment
   * persistence (Req 9.1–9.6, 10.6, 11.5; design §Order Creation and
   * Payment Flow).
   *
   * Throws on any rule violation. The surrounding `$transaction`
   * automatically rolls back on a thrown error, so neither the Order
   * nor any OrderItem nor the Payment persists when the call fails
   * (Req 9.6, 10.6, 11.5; Property 7).
   *
   * @throws ValidationError when the cart math is inconsistent, when
   *   the strategy's defence-in-depth `validate` rejects, or when
   *   `cashier_id` does not reference a real user.
   * @throws ConflictError  when `order_number` collisions exhaust
   *   the retry cap (`ORDER_NUMBER_MAX_RETRIES`) — extremely
   *   unlikely in single-process Electron with SQLite-serialised
   *   writes, but possible if 9999 orders are written in the same
   *   calendar day.
   * @throws IoError        when the post-transaction invariant
   *   assertion fails (Req 9.3). The transaction has already
   *   rolled back at that point.
   */
  public async createOrderWithPayment(
    input: CreateOrderInput,
  ): Promise<OrderConfirmation> {
    // 1. Re-validate cart math at the boundary of the service so
    //    direct callers (tests, future internal services) cannot
    //    bypass the same checks the handlers ran (Req 29.3).
    assertCartConsistent(input.cart);

    // 2. Resolve the payment strategy and let it re-validate its
    //    handler-specific input (Req 31.1, 29.3). Throws
    //    `ValidationError` on a mismatch — the renderer's cart is
    //    preserved by the surrounding handler (Req 10.2, 11.5).
    const strategy = this.payments.get(input.paymentMethod);
    strategy.validate(input);

    return this.db.$transaction(async (tx) => {
      // 3. Allocate a unique `order_number`. Counter is scoped to
      //    today's local calendar date so the prefix matches what
      //    a human cashier would expect on the receipt.
      const prefix = formatDatePrefix(this.clock());
      const order = await this.allocateAndCreateOrder(tx, prefix, input);

      // 4. Insert one OrderItem per cart entry. We use sequential
      //    `await` instead of `Promise.all` so each insert sees a
      //    deterministic id sequence inside the transaction — this
      //    keeps the post-tx invariant assertion easier to debug
      //    when it ever trips. The OrderItem rows are returned in
      //    the same order as `cart.entries` so the receipt formatter
      //    can render them top-to-bottom without an extra sort.
      const items: OrderItem[] = [];
      for (const entry of input.cart.entries) {
        const itemRow = await tx.orderItem.create({
          data: this.buildOrderItemData(order.id, entry),
        });
        items.push(mapOrderItem(itemRow));
      }

      // 5. Insert the Payment row. The strategy already wrapped the
      //    handler-supplied values into a `PaymentRecordSeed`; we
      //    pass it verbatim so adding a future payment method only
      //    requires changing the strategy, not POS_Service
      //    (Req 31.1).
      const paymentRow = await tx.payment.create({
        data: strategy.buildPaymentRecord(order.id, input),
      });
      const payment = mapPayment(paymentRow);

      // 6. Defence-in-depth: assert the post-transaction invariant
      //    `Final_Price = sum(price_snapshot * quantity) - discount`
      //    (Req 9.3, Property 5). Throwing here rolls back the
      //    transaction so neither the Order, its OrderItems, nor
      //    the Payment persist — same atomicity contract as
      //    Property 7.
      this.assertOrderInvariant(mapOrder(order), items);

      return { order: mapOrder(order), orderItems: items, payment };
    });
  }

  /* ---------------------------------------------------------------- */
  /* Internal helpers                                                  */
  /* ---------------------------------------------------------------- */

  /**
   * Allocate a unique `order_number` and insert the Order row inside
   * the supplied transaction client (Req 9.1, 9.4). Retries up to
   * `ORDER_NUMBER_MAX_RETRIES` times on collision; the loop reads the
   * current max counter for `prefix` and writes
   * `prefix-(counter + attempt)` so a colliding insert resumes from a
   * higher counter rather than re-fetching from the start.
   *
   * Throws `ConflictError` after the retry cap is exhausted.
   */
  private async allocateAndCreateOrder(
    tx: Parameters<Parameters<PrismaClient['$transaction']>[0]>[0],
    prefix: string,
    input: CreateOrderInput,
  ): Promise<OrderRow> {
    const baseCounter = await readMaxCounterForPrefix(tx, prefix);

    for (let attempt = 0; attempt < ORDER_NUMBER_MAX_RETRIES; attempt += 1) {
      const counter = baseCounter + 1 + attempt;
      if (counter > ORDER_NUMBER_MAX_COUNTER) {
        // 9999 orders / calendar day exhausted — extremely unlikely
        // in cafe usage, but we surface it as a CONFLICT so the
        // renderer can render an actionable message. The
        // transaction rolls back so no row persists.
        throw new ConflictError(
          'Daily order number capacity exceeded',
          'order_number',
        );
      }
      const orderNumber = formatOrderNumber(prefix, counter);
      try {
        const row = await tx.order.create({
          data: {
            order_number: orderNumber,
            cashier_id: input.session.userId,
            status: OrderStatus.PAID,
            subtotal: input.cart.subtotal,
            discount: input.cart.discount,
            final_price: input.cart.finalPrice,
            payment_method: input.paymentMethod,
          },
        });
        return row as OrderRow;
      } catch (err) {
        if (!isOrderNumberCollision(err)) {
          // Anything other than a unique-constraint failure on
          // `order_number` is a real persistence error — propagate
          // immediately so the transaction rolls back and the
          // renderer surfaces an INTERNAL / IO error.
          throw err;
        }
        // Otherwise fall through to the next attempt; the loop
        // increments `counter` so we don't probe the same key
        // twice in a row.
      }
    }

    // Retry cap exhausted. Surface as CONFLICT so the renderer can
    // render a "please retry" inline message; the transaction has
    // not committed because no successful insert occurred.
    throw new ConflictError(
      `Could not allocate a unique order_number after ${ORDER_NUMBER_MAX_RETRIES} attempts`,
      'order_number',
    );
  }

  /**
   * Project a `CartEntry` into the seed for `prisma.orderItem.create`.
   * `menu_name_snapshot` and `price_snapshot` are read from the
   * (already-frozen) cart entry so the persisted OrderItem captures
   * the exact values the cashier confirmed (Req 9.2, Property 6).
   */
  private buildOrderItemData(
    orderId: string,
    entry: CartEntry,
  ): {
    order_id: string;
    menu_item_id: string;
    menu_name_snapshot: string;
    price_snapshot: string;
    quantity: number;
    note: string | null;
  } {
    return {
      order_id: orderId,
      menu_item_id: entry.menuItemId,
      menu_name_snapshot: entry.menuName,
      price_snapshot: entry.unitPrice,
      quantity: entry.quantity,
      note: entry.note ?? null,
    };
  }

  /**
   * Assert the Order Final_Price equation against the persisted
   * OrderItem rows (Req 9.3, Property 5):
   *
   *   `Final_Price = sum(price_snapshot * quantity) - discount`
   *
   * Throws `IoError` when the invariant fails — the transaction has
   * already rolled back at that point, so the message describes the
   * detected drift to aid debugging. In production this assertion
   * should never trip because the cart math was re-validated at the
   * top of `createOrderWithPayment`; treating a failure as a hard
   * error rather than a soft one means a future regression in the
   * persistence layer surfaces immediately rather than corrupting
   * historical sales data.
   */
  private assertOrderInvariant(order: Order, items: OrderItem[]): void {
    let sumCents = 0;
    for (const item of items) {
      sumCents += moneyToCents(item.priceSnapshot) * item.quantity;
    }
    const discountCents = moneyToCents(order.discount);
    const expectedFinalCents = Math.max(sumCents - discountCents, 0);
    const actualFinalCents = moneyToCents(order.finalPrice);
    if (expectedFinalCents !== actualFinalCents) {
      throw new IoError(
        `Order Final_Price invariant failed: expected ${expectedFinalCents} cents from sum(price_snapshot * quantity) - discount, got ${actualFinalCents} cents`,
      );
    }
  }
}

/**
 * Re-export the typed input shape so `registerServices` and tests can
 * import `CreateOrderInput` from a single module without reaching into
 * the payment package.
 */
export type { CreateOrderInput, MoneyString };
