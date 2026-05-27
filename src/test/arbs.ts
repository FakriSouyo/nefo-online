/**
 * Shared fast-check arbitraries for NEFO POS property tests.
 *
 * The arbitraries here are referenced from every `*.property.test.ts` file
 * (design §Testing Strategy → "Custom arbitraries in `src/test/arbs.ts`").
 * They produce realistic instances of the application's domain types and
 * deliberately cover the edge cases listed in the prework:
 *
 *   - whitespace usernames (Req 2.3, 5.3)
 *   - decimal boundaries (`0` and `999_999_999.99`, Req 6.5, 8.1, 10.1, 14.x)
 *   - copy counts at `1` and `5` (Req 21.7, 22.4)
 *   - paper sizes `58mm`/`80mm` (Req 22.6)
 *   - terminal status pairs (`PAID`/`CANCELLED`/`REFUNDED`, Req 13.2)
 *
 * These arbitraries return shapes from `src/shared/domain/types.ts` so the
 * same generators can drive both unit and property tests.
 */
import fc from 'fast-check';

import {
  EXPENSE_CATEGORY_VALUES,
  ORDER_STATUS_VALUES,
  PAYMENT_METHOD_VALUES,
  RECEIPT_PAPER_SIZE_VALUES,
  ROLE_VALUES,
  type ExpenseCategory,
  type OrderStatus,
  type PaymentMethod,
  type ReceiptPaperSize,
  type Role,
} from '../shared/domain/enums';
import {
  MAX_MONEY_NUMBER,
  MAX_MONEY_STRING,
  type MoneyString,
} from '../shared/domain/money';
import type {
  CartEntry,
  CartSnapshot,
  Expense,
  IsoDate,
  IsoDateTime,
  MenuItem,
  Order,
  OrderItem,
  Payment,
  PublicUser,
  SessionInfo,
} from '../shared/domain/types';

// ---------------------------------------------------------------------------
// Primitive arbitraries
// ---------------------------------------------------------------------------

/**
 * Arbitrary `cuid`-like id. We don't need a real cuid here — only a stable
 * non-empty opaque string. Length is bounded so `fc.uniqueArray` collisions
 * stay rare without enabling the full unicode space.
 */
export const idArb: fc.Arbitrary<string> = fc
  .stringMatching(/^[a-z0-9]{8,24}$/)
  .filter((s) => s.length >= 8);

/** A whitespace string of length 0..4. Used to test trim invariants. */
export const whitespaceArb: fc.Arbitrary<string> = fc
  .stringOf(fc.constantFrom(' ', '\t', '\n', '\r'), { minLength: 0, maxLength: 4 });

/**
 * Arbitrary username that **passes** validation (Req 2.2, 5.1, 5.3):
 *
 *   - 3..32 chars *after trimming*
 *   - non-empty after trim
 *
 * The generator emits values padded with random whitespace on both sides so
 * tests automatically exercise the "trim then validate" rule. Use
 * `validUsernameArb.map(s => s.trim())` if you need the canonical form.
 */
export const validUsernameArb: fc.Arbitrary<string> = fc
  .tuple(
    whitespaceArb,
    fc
      .stringMatching(/^[A-Za-z][A-Za-z0-9._-]{2,31}$/)
      .filter((s) => s.trim().length >= 3 && s.trim().length <= 32),
    whitespaceArb,
  )
  .map(([pre, body, post]) => `${pre}${body}${post}`);

/**
 * Arbitrary username that **fails** validation. Includes empty strings,
 * whitespace-only strings, too-short, and too-long inputs. Useful for
 * negative-path validation property tests (Property 22).
 */
export const invalidUsernameArb: fc.Arbitrary<string> = fc.oneof(
  fc.constant(''),
  whitespaceArb,
  fc.string({ minLength: 1, maxLength: 2 }), // too short after trim
  fc
    .string({ minLength: 33, maxLength: 64 })
    .filter((s) => s.trim().length > 32),
);

/**
 * Arbitrary password that **passes** validation (Req 2.5, 5.4): 8..128
 * characters, no trim. We avoid surrogate halves so fast-check shrinking
 * can produce a printable counter-example.
 */
export const validPasswordArb: fc.Arbitrary<string> = fc.string({
  minLength: 8,
  maxLength: 128,
});

/**
 * Arbitrary password that **fails** validation: empty, < 8, or > 128 chars.
 */
export const invalidPasswordArb: fc.Arbitrary<string> = fc.oneof(
  fc.string({ minLength: 0, maxLength: 7 }),
  fc.string({ minLength: 129, maxLength: 256 }),
);

// ---------------------------------------------------------------------------
// Money arbitraries
// ---------------------------------------------------------------------------

/**
 * Render a non-negative number with two fractional digits as a money string,
 * matching the format accepted by `parseMoneyString`. We round the input to
 * the nearest cent to avoid floating-point drift (e.g. `12.345 -> "12.35"`).
 */
function toMoneyString(value: number): MoneyString {
  const cents = Math.round(value * 100);
  const whole = Math.trunc(cents / 100);
  const frac = Math.abs(cents % 100);
  const fracStr = frac.toString().padStart(2, '0');
  return `${whole}.${fracStr}` as MoneyString;
}

/**
 * Arbitrary money string in `[0, 999_999_999.99]`. Includes the `0` and
 * `999_999_999.99` boundaries explicitly so fast-check exercises them on
 * every run rather than relying on shrinking to discover them.
 */
export const moneyStringArb: fc.Arbitrary<MoneyString> = fc.oneof(
  { weight: 1, arbitrary: fc.constant('0' as MoneyString) },
  {
    weight: 1,
    arbitrary: fc.constant(MAX_MONEY_STRING as MoneyString),
  },
  {
    weight: 8,
    arbitrary: fc
      .double({
        min: 0,
        max: MAX_MONEY_NUMBER,
        noNaN: true,
        noDefaultInfinity: true,
      })
      .map(toMoneyString),
  },
);

/**
 * Arbitrary money string strictly greater than zero. Useful for `Expense`
 * arbitraries because Req 14.2 requires `amount > 0`.
 */
export const positiveMoneyStringArb: fc.Arbitrary<MoneyString> = fc.oneof(
  {
    weight: 1,
    arbitrary: fc.constant('0.01' as MoneyString),
  },
  {
    weight: 1,
    arbitrary: fc.constant(MAX_MONEY_STRING as MoneyString),
  },
  {
    weight: 8,
    arbitrary: fc
      .double({
        min: 0.01,
        max: MAX_MONEY_NUMBER,
        noNaN: true,
        noDefaultInfinity: true,
      })
      .map(toMoneyString),
  },
);

// ---------------------------------------------------------------------------
// Date arbitraries
// ---------------------------------------------------------------------------

/** Arbitrary local calendar date in `YYYY-MM-DD` form. */
export const isoDateArb: fc.Arbitrary<IsoDate> = fc
  .date({
    min: new Date('2020-01-01T00:00:00Z'),
    max: new Date('2030-12-31T23:59:59Z'),
    noInvalidDate: true,
  })
  .map((d) => d.toISOString().slice(0, 10));

/** Arbitrary ISO-8601 timestamp in the same range as `isoDateArb`. */
export const isoDateTimeArb: fc.Arbitrary<IsoDateTime> = fc
  .date({
    min: new Date('2020-01-01T00:00:00Z'),
    max: new Date('2030-12-31T23:59:59Z'),
    noInvalidDate: true,
  })
  .map((d) => d.toISOString());

// ---------------------------------------------------------------------------
// Enum arbitraries
// ---------------------------------------------------------------------------

export const roleArb: fc.Arbitrary<Role> = fc.constantFrom(...ROLE_VALUES);

export const orderStatusArb: fc.Arbitrary<OrderStatus> = fc.constantFrom(
  ...ORDER_STATUS_VALUES,
);

export const paymentMethodArb: fc.Arbitrary<PaymentMethod> = fc.constantFrom(
  ...PAYMENT_METHOD_VALUES,
);

export const expenseCategoryArb: fc.Arbitrary<ExpenseCategory> = fc.constantFrom(
  ...EXPENSE_CATEGORY_VALUES,
);

/**
 * Arbitrary receipt paper size. Returns exactly the two values supported by
 * the receipt formatter (`'58mm'` and `'80mm'`); the formatter's line-width
 * property test uses this to drive both branches.
 */
export const paperSizeArb: fc.Arbitrary<ReceiptPaperSize> = fc.constantFrom(
  ...RECEIPT_PAPER_SIZE_VALUES,
);

/**
 * Arbitrary receipt copy count in the supported range `[1, 5]` (Req 21.7).
 * Boundaries `1` and `5` are emitted explicitly so every run exercises them.
 */
export const copyCountArb: fc.Arbitrary<number> = fc.oneof(
  fc.constant(1),
  fc.constant(5),
  fc.integer({ min: 1, max: 5 }),
);

/**
 * Arbitrary `(from, to)` order-status pair. Used by Property 12 to drive the
 * status transition machine: only `(PAID, CANCELLED)` and `(PAID, REFUNDED)`
 * are valid transitions; all other pairs must be rejected (Req 13.2).
 */
export const statusPairArb: fc.Arbitrary<{
  from: OrderStatus;
  to: OrderStatus;
}> = fc.record({ from: orderStatusArb, to: orderStatusArb });

// ---------------------------------------------------------------------------
// Domain arbitraries
// ---------------------------------------------------------------------------

/** Arbitrary `SessionInfo`. */
export const sessionInfoArb: fc.Arbitrary<SessionInfo> = fc.record({
  userId: idArb,
  username: validUsernameArb.map((s) => s.trim()),
  role: roleArb,
});

/** Arbitrary `PublicUser` (no password fields). */
export const publicUserArb: fc.Arbitrary<PublicUser> = fc.record({
  id: idArb,
  username: validUsernameArb.map((s) => s.trim()),
  displayName: fc.option(fc.string({ minLength: 1, maxLength: 64 }), {
    nil: null,
  }),
  role: roleArb,
  active: fc.boolean(),
  createdAt: isoDateTimeArb,
  updatedAt: isoDateTimeArb,
});

/** Arbitrary `MenuItem` with valid name, price, and category id. */
export const menuItemArb: fc.Arbitrary<MenuItem> = fc.record({
  id: idArb,
  name: fc
    .string({ minLength: 1, maxLength: 80 })
    .filter((s) => s.trim().length >= 1 && s.trim().length <= 80),
  price: moneyStringArb,
  categoryId: idArb,
  imagePath: fc.option(
    fc.stringMatching(/^[a-z0-9_-]{1,40}\.(jpe?g|png)$/),
    { nil: null },
  ),
  active: fc.boolean(),
  createdAt: isoDateTimeArb,
  updatedAt: isoDateTimeArb,
});

/**
 * Arbitrary `CartEntry` with a frozen `unitPrice` snapshot. Quantity is
 * constrained to `[1, 999]` (Req 7.11) and `note` to `<= 200` characters
 * (Req 7.7). Bounds are emitted explicitly to exercise edge cases.
 */
export const cartEntryArb: fc.Arbitrary<CartEntry> = fc.record({
  menuItemId: idArb,
  menuName: fc
    .string({ minLength: 1, maxLength: 80 })
    .filter((s) => s.trim().length >= 1),
  unitPrice: moneyStringArb,
  quantity: fc.oneof(
    fc.constant(1),
    fc.constant(999),
    fc.integer({ min: 1, max: 999 }),
  ),
  note: fc.option(fc.string({ minLength: 0, maxLength: 200 }), { nil: undefined }),
});

/**
 * Build a `CartSnapshot` whose `subtotal` and `finalPrice` are computed from
 * `entries` and `discount` so the snapshot is internally consistent.
 *
 * The generator clamps `discount` to `[0, subtotal]` (Req 7.8–7.10) using
 * fixed-point cent arithmetic. We intentionally cap `entries` at 8 to keep
 * shrinking time bounded; longer carts can be exercised in a dedicated test.
 */
export const cartSnapshotArb: fc.Arbitrary<CartSnapshot> = fc
  .tuple(
    fc.array(cartEntryArb, { minLength: 0, maxLength: 8 }),
    fc.double({ min: 0, max: 1, noNaN: true, noDefaultInfinity: true }),
  )
  .map(([entries, discountFraction]) => {
    const subtotalCents = entries.reduce((acc, e) => {
      const [intPart = '0', fracPart = '0'] = e.unitPrice.split('.');
      const cents =
        Number(intPart) * 100 + Number((fracPart + '00').slice(0, 2));
      return acc + cents * e.quantity;
    }, 0);
    const discountCents = Math.min(
      subtotalCents,
      Math.floor(discountFraction * subtotalCents),
    );
    const finalCents = subtotalCents - discountCents;
    return {
      entries,
      discount: toMoneyString(discountCents / 100),
      subtotal: toMoneyString(subtotalCents / 100),
      finalPrice: toMoneyString(finalCents / 100),
    };
  });

/** Arbitrary `Order` row. Status defaults broadly across the enum. */
export const orderArb: fc.Arbitrary<Order> = fc
  .record({
    id: idArb,
    orderNumber: fc.stringMatching(/^[0-9]{8}-[0-9]{4}$/),
    cashierId: idArb,
    status: orderStatusArb,
    subtotal: moneyStringArb,
    discount: moneyStringArb,
    finalPrice: moneyStringArb,
    paymentMethod: paymentMethodArb,
    createdAt: isoDateTimeArb,
    cancelledBy: fc.option(idArb, { nil: null }),
    cancelledAt: fc.option(isoDateTimeArb, { nil: null }),
    refundedBy: fc.option(idArb, { nil: null }),
    refundedAt: fc.option(isoDateTimeArb, { nil: null }),
  })
  .map((o) => {
    // Keep audit fields consistent with status: PAID Orders cannot have
    // cancelled/refunded markers, and a non-PAID Order populates only the
    // markers matching its terminal status.
    if (o.status === 'PAID') {
      return {
        ...o,
        cancelledBy: null,
        cancelledAt: null,
        refundedBy: null,
        refundedAt: null,
      };
    }
    if (o.status === 'CANCELLED') {
      return { ...o, refundedBy: null, refundedAt: null };
    }
    return { ...o, cancelledBy: null, cancelledAt: null };
  });

/** Arbitrary `OrderItem` row with snapshot fields populated. */
export const orderItemArb: fc.Arbitrary<OrderItem> = fc.record({
  id: idArb,
  orderId: idArb,
  menuItemId: idArb,
  menuNameSnapshot: fc
    .string({ minLength: 1, maxLength: 80 })
    .filter((s) => s.trim().length >= 1),
  priceSnapshot: moneyStringArb,
  quantity: fc.integer({ min: 1, max: 999 }),
  note: fc.option(fc.string({ minLength: 0, maxLength: 200 }), { nil: null }),
});

/** Arbitrary `Payment` row. */
export const paymentArb: fc.Arbitrary<Payment> = fc
  .record({
    id: idArb,
    orderId: idArb,
    method: paymentMethodArb,
    cashReceived: fc.option(moneyStringArb, { nil: null }),
    changeAmount: fc.option(moneyStringArb, { nil: null }),
    qrisReferenceNote: fc.option(fc.string({ maxLength: 200 }), { nil: null }),
    confirmedBy: idArb,
    confirmedAt: isoDateTimeArb,
  })
  .map((p) => {
    // CASH payments carry cash/change; QRIS payments carry the optional note
    // but never cash/change. This mirrors the persisted shape produced by
    // the cash and QRIS handlers (design §POS_Service).
    if (p.method === 'CASH') {
      return {
        ...p,
        cashReceived: p.cashReceived ?? '0' as MoneyString,
        changeAmount: p.changeAmount ?? '0' as MoneyString,
        qrisReferenceNote: null,
      };
    }
    return { ...p, cashReceived: null, changeAmount: null };
  });

/** Arbitrary `Expense` row (Req 14). */
export const expenseArb: fc.Arbitrary<Expense> = fc.record({
  id: idArb,
  category: expenseCategoryArb,
  amount: positiveMoneyStringArb,
  date: isoDateArb,
  note: fc.option(fc.string({ maxLength: 500 }), { nil: null }),
  createdAt: isoDateTimeArb,
  updatedAt: isoDateTimeArb,
});
