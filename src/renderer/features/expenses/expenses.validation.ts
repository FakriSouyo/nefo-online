/**
 * Renderer-side validators for the Expense forms.
 *
 * Mirrors the rules enforced by `Expense_Service`
 * (`expense.service.ts`) and the corresponding Zod schema so the
 * user gets inline feedback before the IPC round-trip. See
 * Req 14.1 / 14.2 / 14.3 / 14.4 for the data rules and Req 27.6 /
 * 27.7 for the empty / focus error UX.
 *
 * Keeping the validators in their own module (rather than inlining
 * inside `ExpensesPage.tsx`) follows the same pattern as
 * `features/menu/menu.validation.ts` and
 * `features/shifts/shifts.validation.ts`: pure functions are easy
 * to unit-test and call sites stay terse.
 */
import {
  ExpenseCategory,
  EXPENSE_CATEGORY_VALUES,
} from '@shared';

import { REQUIRED_FIELD_MESSAGE } from '../auth/credentials.validation';

/** Maximum allowed note length after trimming (Req 14.1). */
export const EXPENSE_NOTE_MAX_LENGTH = 500;

/** Strict `YYYY-MM-DD` matcher; calendar validity is checked separately. */
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** Money-string regex (mirrors `@shared/domain/money` and Zod schema). */
const MONEY_REGEX = /^(?:0|[1-9][0-9]*)(?:\.[0-9]{1,2})?$/;

/** Unified error message for amount rejections (Req 14.3). */
export const AMOUNT_RANGE_MESSAGE =
  'Amount must be greater than zero and at most 999,999,999.99';

/** Unified error message for category rejections (Req 14.4). */
export const INVALID_CATEGORY_MESSAGE = 'Invalid expense category';

/** Unified error message for note-length rejections (Req 14.1). */
export const NOTE_LENGTH_MESSAGE = `Note must be ${EXPENSE_NOTE_MAX_LENGTH} characters or fewer`;

/** Unified error message for malformed `YYYY-MM-DD` rejections (Req 14.1). */
export const DATE_FORMAT_MESSAGE = 'Date must be in YYYY-MM-DD format';

/** Inline-error map keyed by field name. */
export interface ExpenseFormErrors {
  category?: string;
  amount?: string;
  date?: string;
  note?: string;
}

/** Form values as they live in the renderer state. */
export interface ExpenseFormValues {
  category: string;
  amount: string;
  date: string;
  note: string;
}

/**
 * Confirm `value` is a syntactically valid `YYYY-MM-DD` AND a real
 * calendar day. JS `new Date('2025-02-30')` silently rolls forward,
 * so we round-trip through `toISOString().slice(0, 10)` to match
 * the service-side check.
 */
function isCalendarDate(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

/**
 * Confirm `raw` is a strictly-positive money string in
 * `(0, 999_999_999.99]` with at most two fractional digits
 * (Req 14.3). The `0` boundary is what distinguishes expense
 * amounts from menu prices, which admit `0`.
 */
function isExpenseAmount(raw: string): boolean {
  if (!MONEY_REGEX.test(raw)) return false;
  if (raw === '0' || raw === '0.0' || raw === '0.00') return false;
  const [intPart = '0', fracPart = ''] = raw.split('.');
  const intLen = intPart.length;
  if (intLen < 9) return true;
  if (intLen > 9) return false;
  if (intPart !== '999999999') return intPart < '999999999';
  return fracPart.padEnd(2, '0') <= '99';
}

/**
 * Validate the Expense form. Returns an object containing only the
 * keys for fields that failed, in the same order the page focuses
 * them (Req 27.6).
 *
 *   - `category` : required, must be one of `EXPENSE_CATEGORY_VALUES`
 *                  (Req 14.2, 14.4).
 *   - `amount`   : required, money string in `(0, 999_999_999.99]`
 *                  with at most two fractional digits (Req 14.3).
 *   - `date`     : required, valid `YYYY-MM-DD` calendar day
 *                  (Req 14.1).
 *   - `note`     : optional, ≤ 500 chars after trimming (Req 14.1).
 */
export function validateExpenseForm(
  values: ExpenseFormValues,
): ExpenseFormErrors {
  const errors: ExpenseFormErrors = {};

  if (values.category.length === 0) {
    errors.category = REQUIRED_FIELD_MESSAGE;
  } else if (
    !EXPENSE_CATEGORY_VALUES.includes(values.category as ExpenseCategory)
  ) {
    errors.category = INVALID_CATEGORY_MESSAGE;
  }

  const amount = values.amount.trim();
  if (amount.length === 0) {
    errors.amount = REQUIRED_FIELD_MESSAGE;
  } else if (!isExpenseAmount(amount)) {
    errors.amount = AMOUNT_RANGE_MESSAGE;
  }

  const date = values.date.trim();
  if (date.length === 0) {
    errors.date = REQUIRED_FIELD_MESSAGE;
  } else if (!isCalendarDate(date)) {
    errors.date = DATE_FORMAT_MESSAGE;
  }

  const trimmedNote = values.note.trim();
  if (trimmedNote.length > EXPENSE_NOTE_MAX_LENGTH) {
    errors.note = NOTE_LENGTH_MESSAGE;
  }

  return errors;
}

/**
 * Validate the start / end of the date-range filter on the Expenses
 * page (Req 14.9). Returns a single message string when invalid
 * (suitable for display next to the range inputs), or `undefined`
 * on success.
 *
 *   - both bounds are optional (an open range is valid)
 *   - any provided bound must be calendar-valid `YYYY-MM-DD`
 *   - when both are provided, `from` must be on or before `to`
 */
export function validateExpenseRange(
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
    return 'Start date must be on or before end date';
  }
  return undefined;
}

/**
 * Human-friendly labels for each `ExpenseCategory`. Used by the
 * filter chips, the form select, and the list rows. Centralised here
 * so the wording stays consistent across the page.
 */
export const EXPENSE_CATEGORY_LABELS: Readonly<Record<ExpenseCategory, string>> = {
  SALARY: 'Salary',
  INGREDIENTS: 'Ingredients',
  MAINTENANCE: 'Maintenance',
  ELECTRICITY: 'Electricity',
  WATER: 'Water',
  RENT: 'Rent',
  EVENT: 'Event',
  OTHER: 'Other',
};
