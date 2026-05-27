/**
 * Sales_History_Service — list, detail, cancel, refund for `Order`
 * rows (Req 12, 13.1–13.3; design §Service Catalogue, §IPC Channel
 * Contracts).
 *
 * Method surface mirrors the IPC channels in design §IPC Channel
 * Contracts:
 *
 *   - `list({ from?, to?, paymentMethod?, cashierId?, search? }, session)`
 *                                                  → `sales.list`
 *   - `detail({ id }, session)`                    → `sales.detail`
 *   - `cancel({ id }, session)`                    → `sales.cancel`
 *   - `refund({ id }, session)`                    → `sales.refund`
 *
 * Role surface (design §IPC Channel Contracts, Req 4.4, 4.5):
 *   - `list` and `detail` are reachable from any authenticated
 *     session (`ANY`). The IPC role guard does not narrow Staff away
 *     — the service is the place that scopes Staff sessions to their
 *     own orders by forcing `cashier_id = session.userId` on every
 *     query (Req 4.4, Property 19). For `detail`, an out-of-scope id
 *     surfaces as `NOT_FOUND` so we don't leak the existence of
 *     orders the caller cannot see.
 *   - `cancel` and `refund` are Owner-only at the IPC boundary
 *     (`ROLE_MATRIX` in `guard.ts`). Staff or anonymous attempts are
 *     rejected with `PERMISSION` before reaching this service
 *     (Req 4.5). The service additionally requires a non-null
 *     session to stamp the `cancelled_by/at` and `refunded_by/at`
 *     audit fields (Req 12.6, 12.7).
 *
 * List filters (Req 12.2, 12.3):
 *   - `from` / `to` are `IsoDate` values (`YYYY-MM-DD`). They map to
 *     **inclusive** boundaries in the local time zone — start at
 *     `00:00:00.000` and end at `23:59:59.999` (Property 31). The
 *     resulting `Date` instants are compared against the UTC-stored
 *     `created_at` column directly because both sides represent the
 *     same wall-clock instant.
 *   - `paymentMethod` is a `PaymentMethod` enum value. When set, the
 *     filter is applied with AND semantics on top of the others.
 *   - `cashierId` is a non-empty cuid-shaped string. When set, it is
 *     applied with AND semantics. For Staff sessions the service
 *     overrides any caller-supplied value with `session.userId` so a
 *     Staff caller cannot see other cashiers' orders (Req 4.4,
 *     Property 19).
 *   - `search` is a case-insensitive substring match on
 *     `order_number`. Empty / whitespace-only inputs are treated as
 *     "no search filter" per Req 12.3. SQLite via Prisma does not
 *     expose `mode: 'insensitive'` for string filters, so the same
 *     post-fetch JS filter pattern as `menu.service.listMenus`
 *     applies. The other filters narrow the row set first so the
 *     in-memory pass stays small.
 *
 * Date range validation (Req 12.10):
 *   - When both `from` and `to` are provided and `from > to`, the
 *     service rejects with `ValidationError('to', 'Invalid date
 *     range')`. The same `from <= to` predicate is enforced at the
 *     IPC boundary so a malformed payload is rejected before reaching
 *     this code path (`schemas.ts`); the service repeats the check
 *     defensively per Req 29.3.
 *
 * Ordering (Req 12.1, Property 30):
 *   - `(created_at DESC, order_number ASC)`.
 *   - The `order_number` tie-breaker is alphabetic ASC, which matches
 *     the `YYYYMMDD-NNNN` allocation in `pos.service` — orders with
 *     identical `created_at` (rare but possible at sub-millisecond
 *     resolution) sort by their numeric counter.
 *
 * Status transitions (Req 12.6, 12.7, 12.8, 13.1–13.3):
 *   - The status machine permits exactly `PAID → CANCELLED` and
 *     `PAID → REFUNDED` (Property 12). Any other source status —
 *     `CANCELLED` or `REFUNDED` — is rejected with
 *     `InvalidStateError('Order is already finalized')` (Req 12.8).
 *     A request that targets a `PAID` order with the same status
 *     (the `PAID → PAID` identity transition) is unreachable through
 *     the public surface because the only callers are `cancel` and
 *     `refund`, both of which force a different terminal status.
 *
 * Audit fields (Req 12.6, 12.7, Property 13):
 *   - `cancel` sets `cancelled_by = session.userId` and
 *     `cancelled_at = now()`.
 *   - `refund` sets `refunded_by = session.userId` and
 *     `refunded_at = now()`.
 *   - The audit fields for the *other* terminal state are left
 *     untouched (`cancelled_by/at` for refunds and vice versa) because
 *     the only legal transitions originate from `PAID`, where both
 *     pairs are `null`.
 *
 * @see design.md §Service Catalogue, §IPC Channel Contracts, §Property 30, §Property 31
 * @see Requirements 4.4, 12.1, 12.2, 12.3, 12.4, 12.6, 12.7, 12.8, 12.9, 12.10, 13.1, 13.2, 13.3
 */
import type { PrismaClient } from '@prisma/client';

import { OrderStatus, PaymentMethod, Role } from '@shared/domain/enums';
import { parseMoneyString } from '@shared/domain/money';
import type {
  Order,
  OrderItem,
  OrderListItem,
  Payment,
  SessionInfo,
} from '@shared/domain/types';
import type { IpcRequest, IpcResponse } from '@shared/ipc/contracts';

import {
  InvalidStateError,
  NotFoundError,
  PermissionError,
  ValidationError,
} from '../ipc/errors';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

/** Strict `YYYY-MM-DD` matcher. Round-trip parse runs in `validateIsoDate`. */
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Maximum length accepted for the `search` filter. The matched column
 * (`order_number`) follows the `YYYYMMDD-NNNN` layout (13 characters)
 * so anything longer than this cap can never match. We pick 50 to
 * leave headroom for future order-number formats while still
 * preventing the renderer from sending megabytes of needle data.
 */
const SEARCH_MAX_LENGTH = 50;

/* ------------------------------------------------------------------ */
/* Validation helpers                                                  */
/* ------------------------------------------------------------------ */

/**
 * Validate a non-empty cuid-shaped id. Mirrors the helper in other
 * services (Req 29.3 — service-level validation totality).
 */
function validateId(input: unknown, field: string): string {
  if (typeof input !== 'string' || input.length === 0) {
    throw new ValidationError(field, `${field} is required`);
  }
  return input;
}

/**
 * Parse an `IsoDate` (`YYYY-MM-DD`) and validate the calendar (Req
 * 29.3). Round-trips through `toISOString().slice(0, 10)` so values
 * that JavaScript would silently roll over (`2024-02-30`) are
 * rejected.
 *
 * Throws `ValidationError(field, 'Date must be in YYYY-MM-DD
 * format')` on rejection.
 */
function validateIsoDate(input: unknown, field: string): string {
  if (typeof input !== 'string' || !ISO_DATE_REGEX.test(input)) {
    throw new ValidationError(field, 'Date must be in YYYY-MM-DD format');
  }
  const probe = new Date(`${input}T00:00:00.000Z`);
  if (Number.isNaN(probe.getTime())) {
    throw new ValidationError(field, 'Date must be in YYYY-MM-DD format');
  }
  if (probe.toISOString().slice(0, 10) !== input) {
    throw new ValidationError(field, 'Date must be in YYYY-MM-DD format');
  }
  return input;
}

/**
 * Convert an `IsoDate` (`YYYY-MM-DD`) into a local-time `Date` at
 * `00:00:00.000`. Used for the inclusive `from` boundary.
 *
 * The returned `Date` represents the start-of-day instant in the
 * machine's local time zone (Property 31). SQLite stores `created_at`
 * as UTC; the JS `Date` class compares against that value as a UTC
 * instant, so passing a local-time `Date` produces the correct
 * inclusive boundary regardless of the time-zone offset.
 */
function localStartOfDay(iso: string): Date {
  const parts = iso.split('-');
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

/**
 * Convert an `IsoDate` (`YYYY-MM-DD`) into a local-time `Date` at
 * `23:59:59.999`. Used for the inclusive `to` boundary (Property 31).
 */
function localEndOfDay(iso: string): Date {
  const parts = iso.split('-');
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  return new Date(y, m - 1, d, 23, 59, 59, 999);
}

/**
 * Validate the optional `paymentMethod` filter. Returns the value
 * unchanged on success.
 */
function validatePaymentMethod(input: unknown): PaymentMethod {
  if (
    typeof input !== 'string' ||
    (input !== PaymentMethod.CASH && input !== PaymentMethod.QRIS)
  ) {
    throw new ValidationError(
      'paymentMethod',
      'paymentMethod must be CASH or QRIS',
    );
  }
  return input;
}

/**
 * Validate the optional `search` filter. Empty / whitespace-only
 * inputs collapse to `null` so the caller can skip the JS-side filter
 * altogether (Req 12.3).
 *
 * Throws `ValidationError('search', …)` for non-string input or
 * strings longer than `SEARCH_MAX_LENGTH`.
 */
function validateSearch(input: unknown): string | null {
  if (input === undefined || input === null) return null;
  if (typeof input !== 'string') {
    throw new ValidationError(
      'search',
      `Search must be ${SEARCH_MAX_LENGTH} characters or fewer`,
    );
  }
  if (input.length > SEARCH_MAX_LENGTH) {
    throw new ValidationError(
      'search',
      `Search must be ${SEARCH_MAX_LENGTH} characters or fewer`,
    );
  }
  const trimmed = input.trim();
  if (trimmed.length === 0) return null;
  return trimmed;
}

/* ------------------------------------------------------------------ */
/* Row → projection                                                    */
/* ------------------------------------------------------------------ */

/**
 * Shape returned by `prisma.order.*`. Decimal columns expose
 * `toString()` returning the canonical decimal string used as a
 * `MoneyString` across the IPC boundary (mirrors the projection in
 * `pos.service.ts`).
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
    paymentMethod: row.payment_method as PaymentMethod,
    createdAt: row.created_at.toISOString(),
    cancelledBy: row.cancelled_by,
    cancelledAt: row.cancelled_at ? row.cancelled_at.toISOString() : null,
    refundedBy: row.refunded_by,
    refundedAt: row.refunded_at ? row.refunded_at.toISOString() : null,
  };
}

/** Project an Order + cashier username row for the list view. */
function mapOrderListItem(
  row: OrderRow & { cashier: { username: string } },
): OrderListItem {
  return {
    id: row.id,
    orderNumber: row.order_number,
    cashierId: row.cashier_id,
    cashierUsername: row.cashier.username,
    status: row.status as OrderStatus,
    finalPrice: parseMoneyString(row.final_price.toString()),
    paymentMethod: row.payment_method as PaymentMethod,
    createdAt: row.created_at.toISOString(),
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
    method: row.method as PaymentMethod,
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
/* Service                                                             */
/* ------------------------------------------------------------------ */

/**
 * Internal where-clause shape passed to `prisma.order.findMany`. The
 * `created_at` predicate is only present when at least one of `from`
 * / `to` is supplied.
 */
interface OrderListWhere {
  cashier_id?: string;
  payment_method?: PaymentMethod;
  created_at?: { gte?: Date; lte?: Date };
}

/**
 * Sales_History_Service implementation. Bound to the `sales.*` IPC
 * channels in `registerServices`.
 */
export class SalesHistoryService {
  /**
   * Optional clock injection point. Tests pass a fixed `now()` so the
   * `cancelled_at` / `refunded_at` audit fields are deterministic.
   */
  private readonly clock: () => Date;

  public constructor(
    private readonly db: PrismaClient,
    options?: { now?: () => Date },
  ) {
    this.clock = options?.now ?? (() => new Date());
  }

  /**
   * List Orders with the supplied filters, ordered by `(created_at
   * DESC, order_number ASC)` (Req 12.1, Property 30). Filters combine
   * with AND semantics (Req 12.2, Property 31). Staff sessions are
   * scoped to their own `cashier_id` (Req 4.4, Property 19).
   *
   * @throws ValidationError when a filter fails validation, including
   *   `from > to` for the date range (Req 12.10).
   */
  public async list(
    input: IpcRequest<'sales.list'>,
    session: SessionInfo | null,
  ): Promise<IpcResponse<'sales.list'>> {
    const where: OrderListWhere = {};

    // Validate `from` / `to` defensively (Req 29.3) and apply the
    // inclusive boundary mapping (Property 31). Reject `from > to`
    // with the canonical message (Req 12.10).
    let fromDate: Date | undefined;
    let toDate: Date | undefined;
    if (input.from !== undefined) {
      const fromIso = validateIsoDate(input.from, 'from');
      fromDate = localStartOfDay(fromIso);
    }
    if (input.to !== undefined) {
      const toIso = validateIsoDate(input.to, 'to');
      toDate = localEndOfDay(toIso);
    }
    if (
      fromDate !== undefined &&
      toDate !== undefined &&
      fromDate.getTime() > toDate.getTime()
    ) {
      throw new ValidationError('to', 'Invalid date range');
    }
    if (fromDate !== undefined || toDate !== undefined) {
      where.created_at = {};
      if (fromDate !== undefined) where.created_at.gte = fromDate;
      if (toDate !== undefined) where.created_at.lte = toDate;
    }

    if (input.paymentMethod !== undefined) {
      where.payment_method = validatePaymentMethod(input.paymentMethod);
    }

    // Cashier scoping: Staff sessions are forced to their own
    // `cashier_id` (Req 4.4, Property 19) regardless of any
    // caller-supplied `cashierId`. Owner sessions use the supplied
    // value directly. Anonymous callers reach this point only if the
    // role guard is bypassed in tests; treat them as Owners with no
    // implicit scope so the test surface stays simple.
    if (session?.role === Role.STAFF) {
      where.cashier_id = session.userId;
    } else if (input.cashierId !== undefined) {
      where.cashier_id = validateId(input.cashierId, 'cashierId');
    }

    const search = validateSearch(input.search);

    const rows = await this.db.order.findMany({
      where,
      orderBy: [{ created_at: 'desc' }, { order_number: 'asc' }],
      include: { cashier: { select: { username: true } } },
    });

    if (search === null) {
      return { orders: rows.map(mapOrderListItem) };
    }

    // Case-insensitive substring search on `order_number`. SQLite
    // via Prisma does not expose `mode: 'insensitive'` for string
    // filters, so we narrow with the structured predicates above
    // (which use real indexes) and then run the case-insensitive
    // pass in JS — the same approach `menu.service.listMenus` takes
    // for menu-name search. At cafe scale the JS pass is negligible
    // compared to the IPC round-trip.
    const needle = search.toLowerCase();
    const filtered = rows.filter((r) =>
      r.order_number.toLowerCase().includes(needle),
    );
    return { orders: filtered.map(mapOrderListItem) };
  }

  /**
   * Return one Order with its OrderItems and Payment (Req 12.4).
   * Staff sessions only see their own orders (Req 4.4, Property 19);
   * a Staff caller asking for an order outside their scope receives
   * `NotFoundError` (Req 12.9) so existence of out-of-scope orders is
   * not leaked.
   *
   * @throws NotFoundError when no row exists for `id`, or when the
   *   row exists but is out of scope for a Staff caller.
   */
  public async detail(
    input: IpcRequest<'sales.detail'>,
    session: SessionInfo | null,
  ): Promise<IpcResponse<'sales.detail'>> {
    const id = validateId(input.id, 'id');

    const row = await this.db.order.findUnique({
      where: { id },
      include: {
        items: { orderBy: { id: 'asc' } },
        payment: true,
      },
    });
    if (!row) {
      throw new NotFoundError('Order not found');
    }
    // Staff scoping: hide rows outside the caller's `cashier_id` by
    // returning the same `NOT_FOUND` envelope (Req 4.4, 12.9). Owner
    // and anonymous sessions are not narrowed.
    if (session?.role === Role.STAFF && row.cashier_id !== session.userId) {
      throw new NotFoundError('Order not found');
    }

    return {
      order: mapOrder(row),
      items: row.items.map(mapOrderItem),
      payment: row.payment ? mapPayment(row.payment) : null,
    };
  }

  /**
   * Transition a `PAID` Order to `CANCELLED` (Req 12.6, 13.2). Stamps
   * `cancelled_by = session.userId` and `cancelled_at = now()`
   * (Property 13). The IPC role guard (`ROLE_MATRIX`) already
   * restricts the channel to Owner sessions; this method additionally
   * requires a non-null session so the audit fields can be filled.
   *
   * @throws NotFoundError when no row exists for `id`.
   * @throws InvalidStateError when the source status is not `PAID`
   *   (Req 12.8, 13.3, Property 12).
   * @throws PermissionError when invoked without an active session
   *   (defensive — the role guard rejects anonymous callers earlier).
   */
  public async cancel(
    input: IpcRequest<'sales.cancel'>,
    session: SessionInfo | null,
  ): Promise<IpcResponse<'sales.cancel'>> {
    return this.transitionToTerminal(input, session, OrderStatus.CANCELLED);
  }

  /**
   * Transition a `PAID` Order to `REFUNDED` (Req 12.7, 13.2). Stamps
   * `refunded_by = session.userId` and `refunded_at = now()`
   * (Property 13).
   *
   * Same error contract as `cancel` (see above).
   */
  public async refund(
    input: IpcRequest<'sales.refund'>,
    session: SessionInfo | null,
  ): Promise<IpcResponse<'sales.refund'>> {
    return this.transitionToTerminal(input, session, OrderStatus.REFUNDED);
  }

  /* ---------------------------------------------------------------- */
  /* Internal helpers                                                  */
  /* ---------------------------------------------------------------- */

  /**
   * Shared transition helper for `cancel` / `refund`. The status
   * machine permits exactly `PAID → CANCELLED` and `PAID → REFUNDED`
   * (Property 12); any other source status is rejected with
   * `InvalidStateError`. The audit-field pair (`cancelled_by/at` or
   * `refunded_by/at`) for the chosen terminal status is stamped from
   * the active session and clock.
   *
   * Caller passes one of `OrderStatus.CANCELLED` /
   * `OrderStatus.REFUNDED`; the function rejects any other target
   * with `InvalidStateError('Invalid status transition')` so the
   * helper stays total even when invoked from a future surface.
   */
  private async transitionToTerminal(
    input: { id: string },
    session: SessionInfo | null,
    target: OrderStatus,
  ): Promise<{ order: Order }> {
    const id = validateId(input.id, 'id');

    if (target !== OrderStatus.CANCELLED && target !== OrderStatus.REFUNDED) {
      // Defensive — only `cancel` and `refund` call this helper, but
      // make the totality obvious for future readers (Req 13.3).
      throw new InvalidStateError('Invalid status transition');
    }
    if (!session) {
      // The IPC role guard already rejects anonymous callers for
      // OWNER-only channels, so this path is reachable only from
      // tests / direct service calls. Surface as PERMISSION so the
      // contract matches the Owner-only role tag.
      throw new PermissionError();
    }

    const existing = await this.db.order.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!existing) {
      throw new NotFoundError('Order not found');
    }

    if (existing.status !== OrderStatus.PAID) {
      // Both `CANCELLED` and `REFUNDED` are terminal; rejecting them
      // with the "already finalized" message lines up with Req 12.8.
      // Any other unexpected source value (e.g. a future schema
      // change) maps to "Invalid status transition" per Req 13.3.
      if (
        existing.status === OrderStatus.CANCELLED ||
        existing.status === OrderStatus.REFUNDED
      ) {
        throw new InvalidStateError('Order is already finalized');
      }
      throw new InvalidStateError('Invalid status transition');
    }

    const now = this.clock();
    const data =
      target === OrderStatus.CANCELLED
        ? {
            status: OrderStatus.CANCELLED,
            cancelled_by: session.userId,
            cancelled_at: now,
          }
        : {
            status: OrderStatus.REFUNDED,
            refunded_by: session.userId,
            refunded_at: now,
          };

    const updated = await this.db.order.update({
      where: { id },
      data,
    });
    return { order: mapOrder(updated as OrderRow) };
  }
}
