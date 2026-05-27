/**
 * Money helpers shared between Main_Process and Renderer_Process.
 *
 * v1 carries money as a fixed-point decimal **string** with at most two
 * fractional digits across the IPC boundary (design §Domain Types — `unitPrice`
 * is `Decimal as string` "frozen at add-time"). Storing money as a string
 * sidesteps IEEE-754 drift and is the same representation used by Prisma's
 * `Decimal` columns when serialised through JSON.
 *
 * The application-layer bounds (Req 6.5, 8.1, 10.1, 14.x) cap money values to
 * `[0, 999_999_999.99]`. Helpers here perform that range check and the `0..2`
 * fractional-digits check using string comparisons so they remain exact for
 * every value in range.
 *
 * These helpers intentionally avoid `parseFloat`/`Number` arithmetic. The few
 * pure-arithmetic operations the app needs (subtotal sums, change calculation,
 * final-price recomputation) are concentrated in service code where Prisma's
 * `Decimal` runtime can be used, or in dedicated test arbitraries.
 */

/** Maximum money value allowed by application validation. */
export const MAX_MONEY_STRING = '999999999.99';

/** Numeric form of MAX_MONEY (used only inside test arbitraries / ranges). */
export const MAX_MONEY_NUMBER = 999_999_999.99;

/**
 * Branded type for money values that have passed `assertMoneyString`. Use
 * `MoneyString` in service signatures to make it obvious that validation has
 * already occurred. Construct it via `parseMoneyString`.
 */
export type MoneyString = string & { readonly __brand: 'MoneyString' };

/** Regex for "non-negative decimal with 0..2 fractional digits". */
const MONEY_RE = /^(?:0|[1-9][0-9]*)(?:\.[0-9]{1,2})?$/;

/**
 * Returns true when `value` is a non-negative decimal string with no leading
 * zeros (other than `0` itself), at most two fractional digits, and a value
 * <= 999_999_999.99. Empty strings and strings with whitespace are rejected.
 */
export function isMoneyString(value: unknown): value is MoneyString {
  if (typeof value !== 'string') return false;
  if (!MONEY_RE.test(value)) return false;
  return compareMoney(value, MAX_MONEY_STRING) <= 0;
}

/**
 * Throws `RangeError` when `value` is not a valid money string. Returns
 * `value` typed as `MoneyString` on success so callers can reuse the brand.
 */
export function parseMoneyString(value: unknown): MoneyString {
  if (!isMoneyString(value)) {
    throw new RangeError(
      `Invalid money string: ${JSON.stringify(value)}. Expected a non-negative decimal with up to 2 fractional digits and <= ${MAX_MONEY_STRING}.`,
    );
  }
  return value;
}

/**
 * Lexicographic-safe comparison of two money strings. Returns `-1`, `0`, or
 * `1`. Both inputs must already match the money-string format; otherwise the
 * result is undefined.
 */
export function compareMoney(a: string, b: string): -1 | 0 | 1 {
  const [aInt, aFrac = ''] = a.split('.');
  const [bInt, bFrac = ''] = b.split('.');
  // Compare integer parts by length first, then lexicographically.
  if ((aInt ?? '').length !== (bInt ?? '').length) {
    return (aInt ?? '').length < (bInt ?? '').length ? -1 : 1;
  }
  if ((aInt ?? '') !== (bInt ?? '')) {
    return (aInt ?? '') < (bInt ?? '') ? -1 : 1;
  }
  // Equal integer parts → compare fractions, padded to 2 digits.
  const aF = aFrac.padEnd(2, '0');
  const bF = bFrac.padEnd(2, '0');
  if (aF === bF) return 0;
  return aF < bF ? -1 : 1;
}

/** Money string for `0`. Default value for `discount` in cart and orders. */
export const MONEY_ZERO: MoneyString = '0' as MoneyString;
