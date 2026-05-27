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
import { type ExpenseCategory, type OrderStatus, type PaymentMethod, type ReceiptPaperSize, type Role } from '../shared/domain/enums';
import { type MoneyString } from '../shared/domain/money';
import type { CartEntry, CartSnapshot, Expense, IsoDate, IsoDateTime, MenuItem, Order, OrderItem, Payment, PublicUser, SessionInfo } from '../shared/domain/types';
/**
 * Arbitrary `cuid`-like id. We don't need a real cuid here — only a stable
 * non-empty opaque string. Length is bounded so `fc.uniqueArray` collisions
 * stay rare without enabling the full unicode space.
 */
export declare const idArb: fc.Arbitrary<string>;
/** A whitespace string of length 0..4. Used to test trim invariants. */
export declare const whitespaceArb: fc.Arbitrary<string>;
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
export declare const validUsernameArb: fc.Arbitrary<string>;
/**
 * Arbitrary username that **fails** validation. Includes empty strings,
 * whitespace-only strings, too-short, and too-long inputs. Useful for
 * negative-path validation property tests (Property 22).
 */
export declare const invalidUsernameArb: fc.Arbitrary<string>;
/**
 * Arbitrary password that **passes** validation (Req 2.5, 5.4): 8..128
 * characters, no trim. We avoid surrogate halves so fast-check shrinking
 * can produce a printable counter-example.
 */
export declare const validPasswordArb: fc.Arbitrary<string>;
/**
 * Arbitrary password that **fails** validation: empty, < 8, or > 128 chars.
 */
export declare const invalidPasswordArb: fc.Arbitrary<string>;
/**
 * Arbitrary money string in `[0, 999_999_999.99]`. Includes the `0` and
 * `999_999_999.99` boundaries explicitly so fast-check exercises them on
 * every run rather than relying on shrinking to discover them.
 */
export declare const moneyStringArb: fc.Arbitrary<MoneyString>;
/**
 * Arbitrary money string strictly greater than zero. Useful for `Expense`
 * arbitraries because Req 14.2 requires `amount > 0`.
 */
export declare const positiveMoneyStringArb: fc.Arbitrary<MoneyString>;
/** Arbitrary local calendar date in `YYYY-MM-DD` form. */
export declare const isoDateArb: fc.Arbitrary<IsoDate>;
/** Arbitrary ISO-8601 timestamp in the same range as `isoDateArb`. */
export declare const isoDateTimeArb: fc.Arbitrary<IsoDateTime>;
export declare const roleArb: fc.Arbitrary<Role>;
export declare const orderStatusArb: fc.Arbitrary<OrderStatus>;
export declare const paymentMethodArb: fc.Arbitrary<PaymentMethod>;
export declare const expenseCategoryArb: fc.Arbitrary<ExpenseCategory>;
/**
 * Arbitrary receipt paper size. Returns exactly the two values supported by
 * the receipt formatter (`'58mm'` and `'80mm'`); the formatter's line-width
 * property test uses this to drive both branches.
 */
export declare const paperSizeArb: fc.Arbitrary<ReceiptPaperSize>;
/**
 * Arbitrary receipt copy count in the supported range `[1, 5]` (Req 21.7).
 * Boundaries `1` and `5` are emitted explicitly so every run exercises them.
 */
export declare const copyCountArb: fc.Arbitrary<number>;
/**
 * Arbitrary `(from, to)` order-status pair. Used by Property 12 to drive the
 * status transition machine: only `(PAID, CANCELLED)` and `(PAID, REFUNDED)`
 * are valid transitions; all other pairs must be rejected (Req 13.2).
 */
export declare const statusPairArb: fc.Arbitrary<{
    from: OrderStatus;
    to: OrderStatus;
}>;
/** Arbitrary `SessionInfo`. */
export declare const sessionInfoArb: fc.Arbitrary<SessionInfo>;
/** Arbitrary `PublicUser` (no password fields). */
export declare const publicUserArb: fc.Arbitrary<PublicUser>;
/** Arbitrary `MenuItem` with valid name, price, and category id. */
export declare const menuItemArb: fc.Arbitrary<MenuItem>;
/**
 * Arbitrary `CartEntry` with a frozen `unitPrice` snapshot. Quantity is
 * constrained to `[1, 999]` (Req 7.11) and `note` to `<= 200` characters
 * (Req 7.7). Bounds are emitted explicitly to exercise edge cases.
 */
export declare const cartEntryArb: fc.Arbitrary<CartEntry>;
/**
 * Build a `CartSnapshot` whose `subtotal` and `finalPrice` are computed from
 * `entries` and `discount` so the snapshot is internally consistent.
 *
 * The generator clamps `discount` to `[0, subtotal]` (Req 7.8–7.10) using
 * fixed-point cent arithmetic. We intentionally cap `entries` at 8 to keep
 * shrinking time bounded; longer carts can be exercised in a dedicated test.
 */
export declare const cartSnapshotArb: fc.Arbitrary<CartSnapshot>;
/** Arbitrary `Order` row. Status defaults broadly across the enum. */
export declare const orderArb: fc.Arbitrary<Order>;
/** Arbitrary `OrderItem` row with snapshot fields populated. */
export declare const orderItemArb: fc.Arbitrary<OrderItem>;
/** Arbitrary `Payment` row. */
export declare const paymentArb: fc.Arbitrary<Payment>;
/** Arbitrary `Expense` row (Req 14). */
export declare const expenseArb: fc.Arbitrary<Expense>;
//# sourceMappingURL=arbs.d.ts.map