/**
 * `_format.ts` — small, ASCII-safe formatting helpers shared by every
 * report template (task 7.2; design §PDF Report Layouts).
 *
 * The PDF builder gates every `drawText` call through
 * `sanitiseAscii(...)` (see `pdf.service.ts`) because the embedded
 * standard fonts use WinAnsi / MacRoman and would otherwise throw on
 * non-ASCII glyphs. The helpers here therefore deliberately stick to
 * pure ASCII output:
 *
 *   - Money is rendered with comma-grouped thousands and at most two
 *     fractional digits (matching the receipt formatter's
 *     `formatMoney`); a leading `-` is allowed when callers ask for
 *     a signed rendering (e.g. discount lines, profit-loss deltas).
 *   - Calendar dates render as `DD MMM YYYY` and instants as
 *     `DD MMM YYYY HH:mm` — the same convention `_header.ts` uses
 *     so the body and the header band agree visually.
 *   - The empty-state placeholder is `-- No data --` (ASCII variant
 *     of the design's `— No data —` em-dashed row, Req 17.8).
 *
 * Templates do not perform money arithmetic in this module; the only
 * arithmetic helpers are `moneyToCents` / `centsToMoney`, which are
 * used to express deltas (e.g. profit-loss's "previous-period
 * comparison") without re-summing any cell that already came out of
 * `Bookkeeping_Service.aggregate(period)`.
 *
 * @see ./_header.ts
 * @see ../pdf.service.ts
 */
import { MONEY_ZERO, type MoneyString } from '@shared/domain/money';
import type { IsoDate, IsoDateTime } from '@shared/domain/types';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

/**
 * Placeholder rendered into any breakdown row whose dataset is empty
 * (Req 17.8). The character set is restricted to ASCII so the
 * `pdf.service.ts` sanitiser does not turn the row into `? No data ?`.
 */
export const NO_DATA_PLACEHOLDER = '-- No data --';

/** Three-letter month abbreviations (matches the receipt formatter). */
const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

/* ------------------------------------------------------------------ */
/* Date helpers                                                        */
/* ------------------------------------------------------------------ */

/**
 * Format a calendar date `YYYY-MM-DD` as `DD MMM YYYY`. Returns the
 * input unchanged when it does not match the expected shape so
 * malformed strings — which should already be unreachable thanks to
 * Zod validation upstream — render visibly rather than crashing the
 * PDF render.
 */
export function formatIsoDate(date: IsoDate): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (m === null) return date;
  const year = m[1] ?? '';
  const monthIdx = Number(m[2]) - 1;
  const dayNum = Number(m[3] ?? '');
  const monthLabel = MONTHS[monthIdx] ?? '???';
  const dayLabel = Number.isFinite(dayNum) ? String(dayNum).padStart(2, '0') : '??';
  return `${dayLabel} ${monthLabel} ${year}`;
}

/**
 * Format an ISO-8601 instant as `DD MMM YYYY HH:mm` in the host's
 * local time zone. Mirrors the receipt formatter's `formatDateTime`
 * so a single sale shows the same timestamp on the receipt and on
 * any sales report that lists it.
 */
export function formatIsoDateTime(iso: IsoDateTime): string {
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
/* Money helpers                                                       */
/* ------------------------------------------------------------------ */

/** Options accepted by `formatMoney`. */
export interface FormatMoneyOptions {
  /**
   * When `true`, render the value with an explicit leading sign
   * (`+` for non-negative, `-` for negative). Defaults to `false`,
   * which produces `25,000` for non-negative and `-25,000` for
   * negative values.
   */
  signed?: boolean;
}

/**
 * Render a money string for display. Accepts either a `MoneyString`
 * (non-negative) or a free decimal string carrying a leading `-`
 * for negative values; the latter shape lets callers express deltas
 * in profit-loss reports without minting a fresh branded type.
 *
 * Trailing fractional zeros are stripped (`12.50` → `12.5`,
 * `12.00` → `12`) so the column does not pad trivial decimals,
 * matching the receipt formatter's behaviour.
 */
export function formatMoney(
  money: MoneyString | string,
  opts: FormatMoneyOptions = {},
): string {
  const negative = money.startsWith('-');
  const body = negative ? money.slice(1) : money;
  const [intPart = '0', fracPart = ''] = body.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const trimmedFrac = fracPart.replace(/0+$/, '');
  const display = trimmedFrac.length > 0 ? `${grouped}.${trimmedFrac}` : grouped;
  if (negative) return `-${display}`;
  if (opts.signed === true) return `+${display}`;
  return display;
}

/* ------------------------------------------------------------------ */
/* Cent arithmetic (delta only — never used to recompute totals)      */
/* ------------------------------------------------------------------ */

/**
 * Parse a decimal money string into integer cents. Supports an
 * optional leading `-` so the helper round-trips through
 * `centsToMoneyString`. Returns `0` for empty / unparseable input
 * — the templates only ever feed it values that originated in
 * `Bookkeeping_Service.aggregate(...)` so the defensive branch is
 * unreachable in practice.
 */
export function moneyToCents(value: MoneyString | string): number {
  const raw = value.trim();
  if (raw.length === 0) return 0;
  const negative = raw.startsWith('-');
  const body = negative ? raw.slice(1) : raw;
  const [intPart = '0', fracPart = ''] = body.split('.');
  const fracPadded = (fracPart + '00').slice(0, 2);
  const cents = Number(intPart) * 100 + Number(fracPadded);
  if (!Number.isFinite(cents)) return 0;
  return negative ? -cents : cents;
}

/**
 * Render integer cents back to a non-negative `MoneyString`. Negative
 * values are clamped to zero (`MONEY_ZERO`) — callers that need a
 * negative-sensitive rendering (e.g. profit-loss delta) should use
 * `centsToSignedMoney` below.
 */
export function centsToMoney(cents: number): MoneyString {
  if (cents <= 0) return MONEY_ZERO;
  const whole = Math.floor(cents / 100);
  const frac = cents % 100;
  if (frac === 0) return String(whole) as MoneyString;
  return `${whole}.${frac.toString().padStart(2, '0')}` as MoneyString;
}

/**
 * Render integer cents as a signed decimal string (negative values
 * keep their `-`). Used by the Profit_Loss template's
 * "Δ vs previous period" column. Never returns the branded
 * `MoneyString` type because `MoneyString` is by contract
 * non-negative (`@shared/domain/money`).
 */
export function centsToSignedMoney(cents: number): string {
  if (cents === 0) return '0';
  if (cents > 0) {
    const whole = Math.floor(cents / 100);
    const frac = cents % 100;
    if (frac === 0) return String(whole);
    return `${whole}.${frac.toString().padStart(2, '0')}`;
  }
  // Recurse on the absolute value, then prepend the sign.
  return `-${centsToSignedMoney(-cents)}`;
}

/* ------------------------------------------------------------------ */
/* Percent helpers                                                     */
/* ------------------------------------------------------------------ */

/**
 * Render a percentage delta for the profit-loss "vs previous period"
 * column. Always shows one fractional digit; the special case
 * "previous period was zero" is rendered as `n/a` (rather than
 * crashing on a division-by-zero) because there is nothing to
 * compare against.
 */
export function formatPercentDelta(
  currentCents: number,
  previousCents: number,
): string {
  if (previousCents === 0) return 'n/a';
  const ratio = ((currentCents - previousCents) / previousCents) * 100;
  const rounded = Math.round(ratio * 10) / 10;
  const sign = rounded > 0 ? '+' : '';
  return `${sign}${rounded.toFixed(1)}%`;
}
