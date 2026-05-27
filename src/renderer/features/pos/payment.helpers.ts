/**
 * Pure helpers for the cash and QRIS payment modals.
 *
 * Extracted into a stand-alone module so the validation and money-format
 * logic can be exercised by unit tests without rendering React. The cash
 * modal in particular has several edge cases (Req 10.1, 10.2, 10.3) that
 * are far easier to verify against this surface than against the rendered
 * DOM.
 */
import type { CartEntry, CartSnapshot, MoneyString } from '@shared';

/* ------------------------------------------------------------------ */
/* Constants                                                          */
/* ------------------------------------------------------------------ */

/** Cap for cash amounts in cents — `999_999_999.99` (Req 10.1, 10.3). */
export const MAX_MONEY_CENTS = 99_999_999_999;

/** Reference-note cap from Req 11.4. */
export const QRIS_REFERENCE_NOTE_MAX_LENGTH = 200;

/** Mirrors the renderer's `MoneyString` regex from `domain/money`. */
const MONEY_RE = /^(?:0|[1-9][0-9]*)(?:\.[0-9]{1,2})?$/;

/* ------------------------------------------------------------------ */
/* Money helpers                                                      */
/* ------------------------------------------------------------------ */

/**
 * Parse a free-form input string into integer cents, or `null` when
 * the input is not a valid money string. Empty / whitespace-only
 * strings parse to `null` too — those are "not yet entered", not
 * "invalid".
 */
export function parseInputCents(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  if (!MONEY_RE.test(trimmed)) return null;
  const [intPart = '0', fracPart = ''] = trimmed.split('.');
  const cents =
    Number(intPart) * 100 + Number((fracPart + '00').slice(0, 2));
  if (cents > MAX_MONEY_CENTS) return null;
  return cents;
}

/** Convert a `MoneyString` (already validated upstream) to cents. */
export function moneyToCents(value: string): number {
  const [intPart = '0', fracPart = ''] = value.split('.');
  return Number(intPart) * 100 + Number((fracPart + '00').slice(0, 2));
}

/** Convert integer cents back to the canonical `MoneyString` shape. */
export function centsToMoney(cents: number): MoneyString {
  if (cents <= 0) return '0' as MoneyString;
  const whole = Math.floor(cents / 100);
  const frac = cents % 100;
  return (
    frac === 0
      ? String(whole)
      : `${whole}.${String(frac).padStart(2, '0')}`
  ) as MoneyString;
}

/** Render a non-negative integer-cents amount as `Rp 1.234.567,89`. */
export function formatCents(cents: number): string {
  if (cents <= 0) return 'Rp 0';
  const whole = Math.floor(cents / 100);
  const frac = cents % 100;
  const grouped = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return frac === 0
    ? `Rp ${grouped}`
    : `Rp ${grouped},${String(frac).padStart(2, '0')}`;
}

/* ------------------------------------------------------------------ */
/* Cash validation                                                    */
/* ------------------------------------------------------------------ */

/** Outcome of validating the cash-received input on the cash modal. */
export type CashValidationResult =
  | { kind: 'blank' }
  | { kind: 'invalid'; message: string }
  | { kind: 'insufficient'; message: string }
  | { kind: 'ok'; cents: number; changeCents: number };

/**
 * Validate `cashReceived` against `finalPrice` (Req 10.1, 10.2, 10.3).
 *
 *   - `blank`         — input is empty / whitespace; no error to show.
 *   - `invalid`       — non-numeric, > 999,999,999.99, or > 2 fraction
 *                       digits. Maps to "Invalid cash amount".
 *   - `insufficient`  — cashReceived < finalPrice. Maps to
 *                       "Insufficient cash received".
 *   - `ok`            — passes; carries the parsed cents and the
 *                       computed change (always >= 0).
 *
 * The `finalPriceMoney` argument is taken as a string so callers can
 * pass either a `MoneyString` or the plain decimal form returned by
 * the cart store directly.
 */
export function validateCashInput(
  rawInput: string,
  finalPriceMoney: string,
): CashValidationResult {
  const trimmed = rawInput.trim();
  if (trimmed.length === 0) return { kind: 'blank' };
  const cents = parseInputCents(trimmed);
  if (cents === null) {
    return { kind: 'invalid', message: 'Invalid cash amount' };
  }
  const finalCents = moneyToCents(finalPriceMoney);
  if (cents < finalCents) {
    return { kind: 'insufficient', message: 'Insufficient cash received' };
  }
  return { kind: 'ok', cents, changeCents: cents - finalCents };
}

/* ------------------------------------------------------------------ */
/* QRIS reference note validation                                     */
/* ------------------------------------------------------------------ */

/**
 * Validate the optional reference note for a QRIS payment (Req 11.4).
 * Returns an error message when the note exceeds the cap; otherwise
 * `null`. Empty / whitespace-only inputs are valid — the handler
 * normalises them to "no note" (Req 11.3).
 */
export function validateQrisReferenceNote(value: string): string | null {
  if (value.length > QRIS_REFERENCE_NOTE_MAX_LENGTH) {
    return `Reference note must be at most ${QRIS_REFERENCE_NOTE_MAX_LENGTH} characters`;
  }
  return null;
}

/**
 * Returns true when the QRIS image setting is "configured" enough for
 * the cashier to be allowed to confirm a QRIS payment (Req 11.2). The
 * actual file-readability check happens in the main process; the
 * renderer treats `null` and empty / whitespace-only paths as missing.
 */
export function isQrisImageConfigured(
  qrisImagePath: string | null | undefined,
): boolean {
  return (
    typeof qrisImagePath === 'string' && qrisImagePath.trim().length > 0
  );
}

/* ------------------------------------------------------------------ */
/* Cart snapshot construction                                         */
/* ------------------------------------------------------------------ */

/**
 * Build the immutable `CartSnapshot` payload sent over IPC to
 * `payment.confirmCash` / `payment.confirmQris`. `subtotal` and
 * `finalPrice` are recomputed by the main process for safety
 * (`assertCartConsistent`), but we still send them so the schema
 * shape is satisfied (design §Order Creation and Payment Flow,
 * Req 8.4, 9.3, 29.3). Notes that are `undefined` are omitted from the
 * entry so the schema's `strict()` check accepts the payload.
 */
export function buildCartSnapshot(
  entries: ReadonlyArray<CartEntry>,
  discount: MoneyString,
  subtotal: MoneyString,
  finalPrice: MoneyString,
): CartSnapshot {
  return {
    entries: entries.map((entry) => ({
      menuItemId: entry.menuItemId,
      menuName: entry.menuName,
      unitPrice: entry.unitPrice,
      quantity: entry.quantity,
      ...(entry.note !== undefined ? { note: entry.note } : {}),
    })),
    discount,
    subtotal,
    finalPrice,
  };
}
