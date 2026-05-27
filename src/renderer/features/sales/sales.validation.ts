/**
 * Renderer-side validators for the Sales History filter bar.
 *
 * Mirrors the rules enforced by `Sales_History_Service`
 * (`sales.service.ts`) and the corresponding Zod schema so the
 * user gets inline feedback before the IPC round-trip. See
 * Req 12.2 / 12.3 / 12.10 for the data rules and Req 27.7 for
 * the live-clear error UX.
 *
 * Keeping the validators in their own module follows the same
 * pattern as `features/expenses/expenses.validation.ts`: pure
 * functions are easy to unit-test and the page stays terse.
 */

/** Strict `YYYY-MM-DD` matcher; calendar validity is checked separately. */
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** Unified message for any malformed `YYYY-MM-DD` rejection. */
export const DATE_FORMAT_MESSAGE = 'Date must be in YYYY-MM-DD format';

/**
 * Maximum length accepted for the order-number search input. Mirrors
 * the `SEARCH_MAX_LENGTH` constant in `sales.service.ts` so the
 * renderer rejects oversized inputs before sending them.
 */
export const SEARCH_MAX_LENGTH = 50;

/**
 * Confirm `value` is a syntactically valid `YYYY-MM-DD` AND a real
 * calendar day. JS `new Date('2025-02-30')` silently rolls forward,
 * so we round-trip through `toISOString().slice(0, 10)` to match the
 * service-side check.
 */
function isCalendarDate(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

/**
 * Validate the date-range filter on the Sales History page
 * (Req 12.2, 12.10). Returns a single message string when invalid
 * (suitable for display next to the range inputs), or `undefined`
 * on success.
 *
 *   - both bounds are optional (an open range is valid)
 *   - any provided bound must be calendar-valid `YYYY-MM-DD`
 *   - when both are provided, `from` must be on or before `to`
 *     (Req 12.10)
 */
export function validateSalesRange(
  from: string,
  to: string,
): string | undefined {
  const trimmedFrom = from.trim();
  const trimmedTo = to.trim();
  if (trimmedFrom.length > 0 && !isCalendarDate(trimmedFrom)) {
    return DATE_FORMAT_MESSAGE;
  }
  if (trimmedTo.length > 0 && !isCalendarDate(trimmedTo)) {
    return DATE_FORMAT_MESSAGE;
  }
  if (
    trimmedFrom.length > 0 &&
    trimmedTo.length > 0 &&
    trimmedFrom > trimmedTo
  ) {
    return 'Invalid date range';
  }
  return undefined;
}

/**
 * Validate the order-number search input. Returns the cleaned
 * (trimmed) needle when usable, `null` for empty / whitespace-only
 * input (matches the service treating that as "no search"
 * — Req 12.3), or an error message string for inputs longer than
 * `SEARCH_MAX_LENGTH`.
 *
 * The page uses the error case to render an inline "Search must be
 * 50 characters or fewer" message; valid input is forwarded to the
 * IPC list call and to the shared search store.
 */
export function validateSalesSearch(
  raw: string,
):
  | { kind: 'ok'; value: string | null }
  | { kind: 'error'; message: string } {
  if (raw.length > SEARCH_MAX_LENGTH) {
    return {
      kind: 'error',
      message: `Search must be ${SEARCH_MAX_LENGTH} characters or fewer`,
    };
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) return { kind: 'ok', value: null };
  return { kind: 'ok', value: trimmed };
}
