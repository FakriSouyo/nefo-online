/**
 * Renderer-side validator for the Bookkeeping page's custom date range.
 *
 * Mirrors the rules enforced by `Bookkeeping_Service.aggregate`
 * (`bookkeeping.service.ts`) so the user gets inline feedback before the
 * IPC round-trip. See Req 16.1, 16.3, and 16.4 for the data rules and Req
 * 27.6 / 27.7 for the inline-error UX.
 *
 * Keeping the validator in its own module (rather than inlining inside
 * `BookkeepingPage.tsx`) follows the same pattern as
 * `features/expenses/expenses.validation.ts` and
 * `features/shifts/shifts.validation.ts`: pure functions are easy to
 * unit-test and call sites stay terse.
 */
import { PeriodKind } from '@shared';
import type { IsoDate, PeriodInput } from '@shared';

/** Strict `YYYY-MM-DD` matcher; calendar validity is checked separately. */
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** Unified error message for missing or empty bounds (Req 16.3). */
export const RANGE_REQUIRED_MESSAGE =
  'Both dates are required for a custom range.';

/** Unified error message for malformed `YYYY-MM-DD` rejections (Req 16.3). */
export const DATE_FORMAT_MESSAGE = 'Date must be in YYYY-MM-DD format';

/** Unified error message for inverted ranges (Req 16.4). */
export const RANGE_ORDER_MESSAGE =
  'Start date must be before or equal to end date.';

/**
 * Confirm `value` is a syntactically valid `YYYY-MM-DD` AND a real
 * calendar day. `new Date('2025-02-30')` silently rolls forward, so we
 * round-trip through `toISOString().slice(0, 10)` to match the
 * service-side check.
 */
function isCalendarDate(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

/**
 * Validate the start / end of a `Custom Range` period.
 *
 *   - Both bounds are required (Req 16.3).
 *   - Each bound must be a real `YYYY-MM-DD` calendar day.
 *   - `from` must be on or before `to` (Req 16.4).
 *
 * Returns a single message string when invalid (suitable for an inline
 * alert), or `undefined` on success.
 */
export function validateCustomRange(
  from: string,
  to: string,
): string | undefined {
  const trimmedFrom = from.trim();
  const trimmedTo = to.trim();
  if (trimmedFrom.length === 0 || trimmedTo.length === 0) {
    return RANGE_REQUIRED_MESSAGE;
  }
  if (!isCalendarDate(trimmedFrom) || !isCalendarDate(trimmedTo)) {
    return DATE_FORMAT_MESSAGE;
  }
  if (trimmedFrom > trimmedTo) {
    return RANGE_ORDER_MESSAGE;
  }
  return undefined;
}

/** The four period choices the page exposes (Req 16.2). */
export type PeriodChoice =
  | typeof PeriodKind.TODAY
  | typeof PeriodKind.THIS_WEEK
  | typeof PeriodKind.THIS_MONTH
  | typeof PeriodKind.CUSTOM;

/**
 * Build the `PeriodInput` shape the IPC channel expects. Returns `null`
 * when a `Custom Range` selection fails validation so the caller can
 * skip the query until the user fixes their input.
 */
export function buildPeriod(
  choice: PeriodChoice,
  from: string,
  to: string,
): PeriodInput | null {
  if (choice === PeriodKind.CUSTOM) {
    if (validateCustomRange(from, to) !== undefined) return null;
    return {
      kind: PeriodKind.CUSTOM,
      from: from.trim() as IsoDate,
      to: to.trim() as IsoDate,
    };
  }
  return { kind: choice };
}

/** Today as `YYYY-MM-DD` in the local time zone (used as a default). */
export function todayIsoDate(): IsoDate {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
