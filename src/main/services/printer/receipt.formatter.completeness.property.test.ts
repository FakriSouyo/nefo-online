// Feature: nefo-pos, Property 27: Receipt content completeness
/**
 * Property test for receipt content completeness
 * (design §Correctness Properties — Property 27, task 5.4).
 *
 * Property statement (design.md §Property 27):
 *
 *   *For any* persisted Order, the formatted receipt string contains:
 *   cafe name, cafe address, cafe phone, order number, cashier
 *   identity, the Order's date and time in local-time format, every
 *   Order_Item's `menu_name_snapshot` with quantity and line total,
 *   the subtotal, the discount amount (when present), the
 *   `final_price` (TOTAL), the payment method, and (for CASH)
 *   `cash_received` and `change_amount`, or (for QRIS) the
 *   confirmation status and reference note (when present), plus a
 *   thank-you footer.
 *
 * Validates: Requirements 22.2
 *
 * Why this property test exists
 * --------------------------------------------------------------------
 * The unit suite for `receipt.formatter.ts` covers the line-by-line
 * shape with a couple of fixtures, and Property 26 covers the line-
 * width invariant. Property 27 is the *content* invariant: the
 * formatter must never silently drop a required field (per Req 22.2)
 * regardless of how the Order, items, payment, and cafe identity are
 * shaped. A regression that, for example, suppresses the Cashier
 * line when the id is empty, forgets to render `change_amount`, or
 * omits the QRIS `Status` row would slip past the existing fixture
 * suite but is exactly the kind of bug fast-check should surface.
 *
 * The CASH and QRIS branches are exercised in two separate `it`
 * blocks so any counter-example fast-check shrinks to is paired
 * with the branch it falsifies.
 *
 * Test strategy
 * --------------------------------------------------------------------
 * `formatReceiptText` is pure and synchronous (design §Receipt
 * Format Spec) so each iteration runs the formatter without I/O.
 * The arbitraries here intentionally constrain string lengths and
 * money magnitudes so every required token fits within both the
 * 32-column (58mm) and 48-column (80mm) layouts:
 *
 *   - Identity strings (cafe name/address/phone, cashier id, item
 *     names, QRIS reference note) are alphanumeric without
 *     surrounding whitespace and length 1..18. That keeps `wrap`
 *     from hard-splitting them and makes `trim()` an identity, so
 *     the literal substring is guaranteed to appear in the output.
 *   - `orderNumber` follows the `\d{8}-\d{4}` shape produced by
 *     `pos.service` (13 chars) — fits in both columns.
 *   - Money values are bounded so the longest line subtotal stays
 *     within both widths: `priceSnapshot in [0, 9_999.99]`,
 *     `quantity in [1, 99]`. The price line for an item is
 *     `formatMoney(price) + "  " + formatMoney(lineTotal)` ≤ 20
 *     chars, well under the 32-char budget. Without this bound the
 *     formatter's `right(...)` would clip leading digits, which
 *     would falsify a substring-includes assertion for reasons
 *     unrelated to Property 27 (line-width is Property 26's job).
 *   - `paper_size` is drawn from both `'58mm'` and `'80mm'` so each
 *     iteration randomly exercises one of the two layouts.
 *
 * Each iteration:
 *
 *   1. Format the receipt and join the lines with `\n`.
 *   2. Assert every fixed label appears at the start of some line
 *      (`Order #`, `Cashier`, `Date`, `Subtotal`, `TOTAL`,
 *      `Payment`, then `Cash`/`Change` for CASH or `Status` for
 *      QRIS). Anchoring on `startsWith` rather than `includes`
 *      distinguishes the `Cash` payment label from the `Cashier`
 *      row label.
 *   3. Assert the variable values appear verbatim:
 *      `cafe_name`/`cafe_address`/`cafe_phone`, `orderNumber`,
 *      `cashierId`, the `formatDateTime(createdAt)` rendering,
 *      every item's `menuNameSnapshot`, the qty marker `xN`,
 *      `formatMoney(lineTotal)`, `formatMoney(subtotal)`, and
 *      `formatMoney(finalPrice)`.
 *   4. Conditionally assert the Discount line — the formatter omits
 *      it when `discount === '0'` or `'0.00'` (design §Receipt
 *      Format Spec). The test branches on the same predicate so
 *      both paths are exercised across runs.
 *   5. Assert the thank-you footer (`'Terima kasih'`) is present.
 *   6. CASH branch: assert `Cash`/`Change` lines and the matching
 *      money strings.
 *   7. QRIS branch: assert `Status: Confirmed` and the optional
 *      `Note` row when `qrisReferenceNote` is non-null.
 *
 * `numRuns: 100` matches the design's testing-strategy minimum.
 * Each iteration is a synchronous call to the formatter (no I/O),
 * so the suite finishes well within the property project's
 * 30-second budget while still cycling fast-check across both
 * paper sizes, both payment methods, and the discount and QRIS
 * note forks.
 */
import fc from 'fast-check';
import { describe, it } from 'vitest';

import type { MoneyString } from '@shared/domain/money';
import type { Order, OrderItem, Payment } from '@shared/domain/types';

import {
  isoDateTimeArb,
  orderStatusArb,
  paperSizeArb,
} from '../../../test/arbs';

import {
  formatReceiptText,
  type ReceiptSettings,
} from './receipt.formatter';

/* ------------------------------------------------------------------ */
/* Local renderers — mirror the formatter's pure helpers              */
/* ------------------------------------------------------------------ */

/**
 * Mirror of `formatMoney` in `receipt.formatter.ts`. Replicating it
 * here keeps the property test honest: we assert the EXACT
 * formatted string appears, not just any digit-soup substring.
 */
function formatMoney(money: string, signed = false): string {
  const [intPart = '0', fracPart = ''] = money.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const trimmedFrac = fracPart.replace(/0+$/, '');
  const body = trimmedFrac.length > 0 ? `${grouped}.${trimmedFrac}` : grouped;
  return signed ? `-${body}` : body;
}

/** Mirror of `multiplyMoneyByQty` used by `buildItem`. */
function multiplyMoneyByQty(money: string, qty: number): string {
  const [intPart = '0', fracPart = ''] = money.split('.');
  const cents =
    BigInt(intPart) * 100n + BigInt((fracPart + '00').slice(0, 2));
  const product = cents * BigInt(Math.max(0, qty));
  const whole = product / 100n;
  const frac = product % 100n;
  if (frac === 0n) return whole.toString();
  return `${whole.toString()}.${frac.toString().padStart(2, '0')}`;
}

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

/** Mirror of `formatDateTime` (local-time `DD Mon YYYY HH:mm`). */
function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dd = String(d.getDate()).padStart(2, '0');
  const mon = MONTHS[d.getMonth()] ?? '???';
  const yyyy = String(d.getFullYear());
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${dd} ${mon} ${yyyy} ${hh}:${mm}`;
}

/* ------------------------------------------------------------------ */
/* Constrained arbitraries                                             */
/* ------------------------------------------------------------------ */

/** Alphanumeric pool — keeps `trim()` an identity. */
const ALPHANUM = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const safeChar = fc.constantFrom(...ALPHANUM.split(''));

/**
 * Identity-style string for cafe/address/phone, ids, item names,
 * and the QRIS reference note. Length is capped at 18 so the value
 * fits inside the 58mm column even after the qty marker (`xNN`)
 * pins to the right of an item name (32 - 1 - 3 = 28 → 18 leaves
 * room for the wrapped text plus the marker without splitting).
 */
const safeIdentArb: fc.Arbitrary<string> = fc.stringOf(safeChar, {
  minLength: 1,
  maxLength: 18,
});

/** Order number in the `\d{8}-\d{4}` shape produced by `pos.service`. */
const safeOrderNumberArb: fc.Arbitrary<string> = fc
  .tuple(
    fc.stringOf(fc.constantFrom(...'0123456789'.split('')), {
      minLength: 8,
      maxLength: 8,
    }),
    fc.stringOf(fc.constantFrom(...'0123456789'.split('')), {
      minLength: 4,
      maxLength: 4,
    }),
  )
  .map(([a, b]) => `${a}-${b}`);

/**
 * Money string bounded so `formatMoney(value) + "  " +
 * formatMoney(value * 99)` fits inside the 58mm column. See the
 * file header for the size budget.
 */
const smallMoneyArb: fc.Arbitrary<MoneyString> = fc.oneof(
  { weight: 1, arbitrary: fc.constant('0' as MoneyString) },
  {
    weight: 8,
    arbitrary: fc
      .double({
        min: 0,
        max: 9999.99,
        noNaN: true,
        noDefaultInfinity: true,
      })
      .map((n) => {
        const cents = Math.round(n * 100);
        const whole = Math.floor(cents / 100);
        const frac = cents % 100;
        return `${whole}.${frac.toString().padStart(2, '0')}` as MoneyString;
      }),
  },
);

/** Quantity capped at 99 so `qtyMarker = 'xNN'` is at most 3 chars. */
const safeQuantityArb: fc.Arbitrary<number> = fc.integer({ min: 1, max: 99 });

/** Generic Order with constrained-length strings and small money values. */
const safeOrderArb: fc.Arbitrary<Order> = fc
  .record({
    id: safeIdentArb,
    orderNumber: safeOrderNumberArb,
    cashierId: safeIdentArb,
    status: orderStatusArb,
    subtotal: smallMoneyArb,
    discount: smallMoneyArb,
    finalPrice: smallMoneyArb,
    paymentMethod: fc.constantFrom('CASH' as const, 'QRIS' as const),
    createdAt: isoDateTimeArb,
  })
  .map(
    (o): Order => ({
      ...o,
      // Audit columns are ignored by the formatter; reset them so
      // the Order shape is well-formed across all status values.
      cancelledBy: null,
      cancelledAt: null,
      refundedBy: null,
      refundedAt: null,
    }),
  );

const safeOrderItemArb: fc.Arbitrary<OrderItem> = fc.record({
  id: safeIdentArb,
  orderId: safeIdentArb,
  menuItemId: safeIdentArb,
  menuNameSnapshot: safeIdentArb,
  priceSnapshot: smallMoneyArb,
  quantity: safeQuantityArb,
  // Note rendering is exercised in Property 26 / the unit suite;
  // here we randomise null vs. short alphanumeric to drive both
  // formatter branches without risking substring collisions.
  note: fc.option(safeIdentArb, { nil: null }),
});

const safeCashPaymentArb: fc.Arbitrary<Payment> = fc.record({
  id: safeIdentArb,
  orderId: safeIdentArb,
  method: fc.constant('CASH' as const),
  cashReceived: smallMoneyArb,
  changeAmount: smallMoneyArb,
  qrisReferenceNote: fc.constant(null),
  confirmedBy: safeIdentArb,
  confirmedAt: isoDateTimeArb,
});

const safeQrisPaymentArb: fc.Arbitrary<Payment> = fc.record({
  id: safeIdentArb,
  orderId: safeIdentArb,
  method: fc.constant('QRIS' as const),
  cashReceived: fc.constant(null),
  changeAmount: fc.constant(null),
  // null exercises the Note-omitted branch; alphanumeric exercises
  // the Note-rendered branch unambiguously.
  qrisReferenceNote: fc.option(safeIdentArb, { nil: null }),
  confirmedBy: safeIdentArb,
  confirmedAt: isoDateTimeArb,
});

const safeSettingsArb: fc.Arbitrary<ReceiptSettings> = fc.record({
  cafe_name: safeIdentArb,
  cafe_address: safeIdentArb,
  cafe_phone: safeIdentArb,
  paper_size: paperSizeArb,
});

/* ------------------------------------------------------------------ */
/* Shared assertions                                                   */
/* ------------------------------------------------------------------ */

/**
 * Verify the parts of the receipt that are common to both payment
 * branches. Returns `true` iff every required field is present;
 * fast-check fails the run when this returns `false`.
 */
function checkCommonContent(
  order: Order,
  items: OrderItem[],
  payment: Payment,
  settings: ReceiptSettings,
): boolean {
  const lines = formatReceiptText(order, items, payment, settings);
  if (lines.length === 0) return false;
  const text = lines.join('\n');

  // Cafe identity — header lines render the literal trimmed string.
  if (!text.includes(settings.cafe_name)) return false;
  if (!text.includes(settings.cafe_address)) return false;
  if (!text.includes(settings.cafe_phone)) return false;

  // Order metadata. `Order #`, `Cashier`, and `Date` are kv labels;
  // their values appear verbatim because they fit in the column.
  if (!lines.some((l) => l.startsWith('Order #'))) return false;
  if (!text.includes(order.orderNumber)) return false;
  if (!lines.some((l) => l.startsWith('Cashier'))) return false;
  if (!text.includes(order.cashierId)) return false;
  if (!lines.some((l) => l.startsWith('Date'))) return false;
  if (!text.includes(formatDateTime(order.createdAt))) return false;

  // Items. Every item must contribute its name, qty marker, unit
  // price, and line subtotal.
  for (const item of items) {
    if (!text.includes(item.menuNameSnapshot)) return false;
    if (!text.includes(`x${item.quantity}`)) return false;
    if (!text.includes(formatMoney(item.priceSnapshot))) return false;
    const lineTotal = multiplyMoneyByQty(item.priceSnapshot, item.quantity);
    if (!text.includes(formatMoney(lineTotal))) return false;
  }

  // Totals block. `Subtotal` and `TOTAL` always render; `Discount`
  // is conditional on a non-zero amount (design §Receipt Format Spec).
  if (!lines.some((l) => l.startsWith('Subtotal'))) return false;
  if (!text.includes(formatMoney(order.subtotal))) return false;

  const discountIsZero =
    order.discount === '0' || order.discount === '0.00';
  if (!discountIsZero) {
    if (!lines.some((l) => l.startsWith('Discount'))) return false;
    if (!text.includes(`-${formatMoney(order.discount)}`)) return false;
  }

  if (!lines.some((l) => l.startsWith('TOTAL'))) return false;
  if (!text.includes(formatMoney(order.finalPrice))) return false;

  // Payment method label + value.
  if (!lines.some((l) => l.startsWith('Payment'))) return false;
  if (!text.includes(payment.method)) return false;

  // Thank-you footer.
  if (!text.includes('Terima kasih')) return false;

  return true;
}

/* ------------------------------------------------------------------ */
/* Property 27 — CASH branch                                          */
/* ------------------------------------------------------------------ */

describe('Property 27: Receipt content completeness', () => {
  it('CASH: every required field appears in the formatted receipt', () => {
    fc.assert(
      fc.property(
        safeOrderArb,
        // 1..8 items per receipt: keeps shrinking responsive while
        // still emitting multi-item carts that drive `buildItem`.
        fc.array(safeOrderItemArb, { minLength: 1, maxLength: 8 }),
        safeCashPaymentArb,
        safeSettingsArb,
        (order, items, payment, settings) => {
          if (!checkCommonContent(order, items, payment, settings)) {
            return false;
          }

          const lines = formatReceiptText(order, items, payment, settings);
          const text = lines.join('\n');

          // CASH-specific block: `Cash` and `Change` rows. Anchor
          // on a leading-space-aware regex so the `Cash` label
          // can't be confused with the `Cashier` row label.
          if (!lines.some((l) => /^Cash\s/.test(l))) return false;
          if (!lines.some((l) => l.startsWith('Change'))) return false;

          // The strategy populates these for CASH (Req 10.5/10.6).
          if (payment.cashReceived === null) return false;
          if (payment.changeAmount === null) return false;
          if (!text.includes(formatMoney(payment.cashReceived))) return false;
          if (!text.includes(formatMoney(payment.changeAmount))) return false;

          return true;
        },
      ),
      { numRuns: 100 },
    );
  });

  /* ---------------------------------------------------------------- */
  /* Property 27 — QRIS branch                                       */
  /* ---------------------------------------------------------------- */

  it('QRIS: every required field appears in the formatted receipt', () => {
    fc.assert(
      fc.property(
        safeOrderArb,
        fc.array(safeOrderItemArb, { minLength: 1, maxLength: 8 }),
        safeQrisPaymentArb,
        safeSettingsArb,
        (order, items, payment, settings) => {
          if (!checkCommonContent(order, items, payment, settings)) {
            return false;
          }

          const lines = formatReceiptText(order, items, payment, settings);
          const text = lines.join('\n');

          // QRIS-specific block: `Status: Confirmed`, plus an
          // optional `Note` row that carries the reference id when
          // the cashier captured one.
          if (!lines.some((l) => l.startsWith('Status'))) return false;
          if (!text.includes('Confirmed')) return false;

          const note = payment.qrisReferenceNote;
          const noteRendered = note !== null && note.trim().length > 0;
          if (noteRendered) {
            if (!lines.some((l) => l.startsWith('Note'))) return false;
            if (!text.includes(note.trim())) return false;
          }

          return true;
        },
      ),
      { numRuns: 100 },
    );
  });
});
