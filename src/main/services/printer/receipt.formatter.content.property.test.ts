// Feature: nefo-pos, Property 27: For any persisted Order, the formatted receipt string contains: cafe name, cafe address, order number, cashier username, the Order's date and time in local-time format, every Order_Item's menu_name_snapshot with quantity and unit price, the discount amount, the final_price, the payment method, and (for CASH) cash_received and change_amount, or (for QRIS) the confirmation status.
/**
 * Property test for receipt content completeness
 * (design §Correctness Properties — Property 27, task 5.4).
 *
 * Property statement (design.md §Property 27):
 *
 *   *For any* persisted Order, the formatted receipt string contains:
 *   cafe name, cafe address, order number, cashier username, the
 *   Order's date and time in local-time format, every Order_Item's
 *   `menu_name_snapshot` with quantity and unit price, the discount
 *   amount, the `final_price`, the payment method, and (for CASH)
 *   `cash_received` and `change_amount`, or (for QRIS) the
 *   confirmation status.
 *
 * Validates: Requirements 22.2
 *
 * Why this test exists alongside the unit suite
 * --------------------------------------------------------------------
 * `receipt.formatter.test.ts` covers content completeness with two
 * canonical fixtures (one CASH, one QRIS). Property 26 already pins
 * the line-width invariant across many random shapes; Property 27
 * pins the *content* invariant — the receipt formatter must never
 * silently drop a required field, regardless of how the Order, items,
 * payment, and cafe identity are populated. A regression that, for
 * example, conditionally suppresses the Cashier line, forgets to
 * render `change_amount`, or omits the QRIS `Status` row would slip
 * past the existing two-fixture suite but is exactly the kind of bug
 * fast-check should surface here.
 *
 * The test drives the CASH and QRIS branches in two separate `it`
 * blocks so the payment-specific assertions stay paired with the
 * branch they verify and any counter-example fast-check shrinks to
 * is easy to attribute.
 *
 * Test strategy
 * --------------------------------------------------------------------
 * `formatReceiptText` is pure and synchronous (design §Receipt Format
 * Spec) so each iteration runs the formatter with no I/O. The
 * arbitraries here intentionally constrain string lengths and money
 * magnitudes so every required field fits cleanly inside both the
 * 32-column (58mm) and 48-column (80mm) layouts:
 *
 *   - Identity strings (`cafe_name`, `cafe_address`, `cafe_phone`,
 *     `cashierId`, `menuNameSnapshot`) are alphanumeric (no spaces)
 *     with length 1..20. That keeps them well under both column
 *     widths so the formatter's `wrap` never hard-splits them, and
 *     since they have no surrounding whitespace `trim()` is the
 *     identity. The header / kv / item builders therefore emit the
 *     exact substring we're asserting on.
 *   - `orderNumber` follows the `\d{8}-\d{4}` shape produced by
 *     `pos.service` (Req 6.x) and is 13 chars — fits in both columns.
 *   - Money values are bounded so the longest line subtotal stays
 *     within both widths: `priceSnapshot in [0, 9_999.99]` and
 *     `quantity in [1, 99]` ⇒ `lineTotal <= 989_999.01`. The
 *     formatted price line is `formatMoney(price) + "  " +
 *     formatMoney(lineTotal)` which is at most 8 + 2 + 10 = 20 chars,
 *     comfortably below 32. Without this bound the fast-check shrink
 *     space includes `999_999_999.99 * 999` — that line is 34 chars
 *     wide and `right(...)` would slice off the leading digits,
 *     making `text.includes(formatMoney(price))` fail for a reason
 *     unrelated to Property 27 (it's a line-width concern, already
 *     covered by Property 26).
 *   - Order metadata money fields (`subtotal`, `discount`,
 *     `finalPrice`) reuse the same small-money generator so the
 *     totals block stays predictable.
 *   - `paper_size` is drawn from both supported values
 *     (`'58mm'` / `'80mm'`) so each iteration randomly exercises one
 *     of the two layouts.
 *
 * Each iteration:
 *
 *   1. Format the receipt and join the lines with `\n`.
 *   2. Assert every fixed label appears at the start of some line
 *      (`Order #`, `Cashier`, `Date`, `Subtotal`, `TOTAL`, `Payment`,
 *      `Cash`/`Change` for CASH or `Status` for QRIS). Anchoring on
 *      `startsWith` rather than `includes` distinguishes the `Cash`
 *      payment label from the `Cashier` row label, which would
 *      otherwise silently satisfy a substring check.
 *   3. Assert the variable values appear verbatim:
 *      `cafe_name`/`cafe_address`/`cafe_phone`, `orderNumber`,
 *      `cashierId`, every item's `menuNameSnapshot`, the qty marker
 *      `xN`, `formatMoney(priceSnapshot)`, `formatMoney(lineTotal)`,
 *      `formatMoney(subtotal)`, `formatMoney(finalPrice)`, the
 *      `formatDateTime(createdAt)` rendering, and the payment method
 *      string.
 *   4. Conditionally assert the Discount line — the formatter omits
 *      it when `discount === '0'` or `'0.00'` (design §Receipt Format
 *      Spec, mirrored at `buildTotals`). The test branches on the
 *      same predicate so both paths are exercised across runs.
 *   5. For QRIS, the `Note` row is similarly conditional on
 *      `qrisReferenceNote` being non-null and non-whitespace after
 *      `trim()`. Using `null` and a definitely-non-whitespace string
 *      as the only two cases makes the branch unambiguous.
 *
 * `numRuns` is set to 100 (the design's testing-strategy minimum).
 * Each iteration is a synchronous call to the formatter (no I/O),
 * so the suite finishes well within the `property` project's
 * 30-second budget while still cycling fast-check through both
 * paper sizes, both payment methods, the discount-zero / non-zero
 * fork, and the QRIS-note present / absent fork.
 */
import fc from 'fast-check';
import { describe, it } from 'vitest';

import type { MoneyString } from '@shared/domain/money';
import type { Order, OrderItem, Payment } from '@shared/domain/types';

import { isoDateTimeArb, orderStatusArb, paperSizeArb } from '../../../test/arbs';

import {
  formatReceiptText,
  type ReceiptSettings,
} from './receipt.formatter';

/* ------------------------------------------------------------------ */
/* Local helpers — mirror the formatter's pure renderers              */
/* ------------------------------------------------------------------ */

/**
 * Mirror of `formatMoney` in `receipt.formatter.ts`. Replicating it
 * here keeps the property test honest: we assert that the EXACT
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

/** Alphanumeric characters only — keeps `trim()` an identity. */
const safeChars = fc.constantFrom(
  ...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split(
    '',
  ),
);

/**
 * Identity-style string (cafe identity, ids, item names). Length is
 * capped at 20 so the value fits inside the 58mm column even after
 * the qty marker (`xNN`) pins to the right of an item name.
 */
const safeIdentArb: fc.Arbitrary<string> = fc.stringOf(safeChars, {
  minLength: 1,
  maxLength: 20,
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
 * formatMoney(value * 99)` fits inside the 58mm column. See the file
 * header for the full size budget.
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
    // The formatter doesn't read `paymentMethod` from `Order`; it
    // reads it from the `Payment`. Keep the field present so the
    // shape matches the persisted row.
    paymentMethod: fc.constantFrom('CASH' as const, 'QRIS' as const),
    createdAt: isoDateTimeArb,
    cancelledBy: fc.constant(null),
    cancelledAt: fc.constant(null),
    refundedBy: fc.constant(null),
    refundedAt: fc.constant(null),
  })
  .map(
    (o): Order => ({
      ...o,
      // Reset audit columns for non-PAID statuses too — the formatter
      // ignores them, so the simplest choice keeps `Order` well-formed.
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
  // Note rendering is not part of Property 27 — Property 26 covers
  // the line-width side and the unit suite covers the literal note
  // formatting. Pick from {null, short alphanum} so the formatter
  // exercises both branches without any string-collision risk.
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
  // null exercises the Note-omitted branch; alphanum (no whitespace)
  // exercises the Note-rendered branch unambiguously.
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

  // Order metadata. `Order #` and `Cashier` are kv labels; the value
  // (orderNumber, cashierId) appears verbatim because both fit
  // inside the column width.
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

  // Footer.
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
        // still emitting multi-item carts that drive the loop in
        // `buildItem`.
        fc.array(safeOrderItemArb, { minLength: 1, maxLength: 8 }),
        safeCashPaymentArb,
        safeSettingsArb,
        (order, items, payment, settings) => {
          if (!checkCommonContent(order, items, payment, settings)) {
            return false;
          }

          // CASH-specific block: `Cash` and `Change` rows. Anchor on
          // line prefix so the `Cash` label can't be confused with
          // the `Cashier` row.
          const lines = formatReceiptText(order, items, payment, settings);
          const text = lines.join('\n');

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
          // optional `Note` row.
          if (!lines.some((l) => l.startsWith('Status'))) return false;
          if (!text.includes('Confirmed')) return false;

          const note = payment.qrisReferenceNote;
          const noteRendered =
            note !== null && note.trim().length > 0;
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
