/**
 * Renderer-side validators for the Shift forms.
 *
 * Mirrors the rules enforced by `Shift_Service` (`shift.service.ts`)
 * and the corresponding Zod schema so the user gets inline feedback
 * before the IPC round-trip. See Req 18.1–18.4 for the data rules,
 * Req 27.6 / 27.7 for the empty / focus error UX, and the constants
 * in `shift.service.ts` for the canonical bounds.
 *
 * Keeping the validators in their own module (rather than inlining
 * inside `ShiftsPage.tsx`) follows the same pattern as
 * `features/menu/menu.validation.ts` and
 * `features/staff/staff.validation.ts`: pure functions are easy to
 * unit-test and call sites stay terse.
 */
import { REQUIRED_FIELD_MESSAGE } from '../auth/credentials.validation';

/** Maximum allowed note length after trimming (Req 18.1). */
export const SHIFT_NOTE_MAX_LENGTH = 200;

/** Strict `YYYY-MM-DD` matcher; calendar validity is checked separately. */
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** Strict `HH:mm` matcher in 24h format (00:00..23:59). */
const HH_MM_REGEX = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

/** Unified message for any time / date parse rejection (Req 18.3). */
export const TIME_FORMAT_MESSAGE = 'Time must be in HH:mm format';

/** Unified message for the end-after-start rejection (Req 18.2). */
export const END_AFTER_START_MESSAGE = 'End time must be after start time';

/** Unified message for any malformed `YYYY-MM-DD` rejection (Req 18.3). */
export const DATE_FORMAT_MESSAGE = 'Date must be in YYYY-MM-DD format';

/** Inline-error map keyed by field name. */
export interface ShiftFormErrors {
  userId?: string;
  date?: string;
  startTime?: string;
  endTime?: string;
  note?: string;
}

/** Form values as they live in the renderer state. */
export interface ShiftFormValues {
  userId: string;
  date: string;
  startTime: string;
  endTime: string;
  note: string;
}

/**
 * Confirm `value` is a syntactically valid `YYYY-MM-DD` AND a real
 * calendar day. JS `new Date('2024-02-30')` silently rolls forward,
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
 * Validate the Shift form. Returns an object containing only the keys
 * for fields that failed, in the same order the page focuses them
 * (Req 27.6). The cross-field "end after start" check fires only when
 * both times are independently valid so the user does not see two
 * conflicting messages on the same submit.
 *
 *   - `userId`   : required (Req 18.3 — staff selection is mandatory).
 *   - `date`     : required, valid `YYYY-MM-DD` (Req 18.3).
 *   - `startTime`: required, valid `HH:mm` (Req 18.3).
 *   - `endTime`  : required, valid `HH:mm`, strictly greater than
 *                  `startTime` (Req 18.2).
 *   - `note`     : optional, ≤ 200 chars after trimming (Req 18.1).
 */
export function validateShiftForm(values: ShiftFormValues): ShiftFormErrors {
  const errors: ShiftFormErrors = {};

  if (values.userId.trim().length === 0) {
    errors.userId = REQUIRED_FIELD_MESSAGE;
  }

  const date = values.date.trim();
  if (date.length === 0) {
    errors.date = REQUIRED_FIELD_MESSAGE;
  } else if (!isCalendarDate(date)) {
    errors.date = DATE_FORMAT_MESSAGE;
  }

  const startTime = values.startTime.trim();
  if (startTime.length === 0) {
    errors.startTime = REQUIRED_FIELD_MESSAGE;
  } else if (!HH_MM_REGEX.test(startTime)) {
    errors.startTime = TIME_FORMAT_MESSAGE;
  }

  const endTime = values.endTime.trim();
  if (endTime.length === 0) {
    errors.endTime = REQUIRED_FIELD_MESSAGE;
  } else if (!HH_MM_REGEX.test(endTime)) {
    errors.endTime = TIME_FORMAT_MESSAGE;
  }

  // Cross-field check only when both sides are independently valid.
  if (
    errors.startTime === undefined &&
    errors.endTime === undefined &&
    endTime <= startTime
  ) {
    errors.endTime = END_AFTER_START_MESSAGE;
  }

  // Note is optional. Only the upper bound is checked here; an empty
  // trimmed value is treated as "no note" by the page on submit.
  const trimmedNote = values.note.trim();
  if (trimmedNote.length > SHIFT_NOTE_MAX_LENGTH) {
    errors.note = `Note must be ${SHIFT_NOTE_MAX_LENGTH} characters or fewer`;
  }

  return errors;
}

/**
 * Validate the start / end of a Custom Range period filter
 * (Req 18.7). Returns a single message string when invalid (suitable
 * for display next to the range inputs), or `undefined` on success.
 *
 *   - both bounds required
 *   - both bounds must be calendar-valid `YYYY-MM-DD`
 *   - `from` must be on or before `to`
 */
export function validateShiftCustomRange(
  from: string,
  to: string,
): string | undefined {
  const trimmedFrom = from.trim();
  const trimmedTo = to.trim();
  if (trimmedFrom.length === 0 || trimmedTo.length === 0) {
    return REQUIRED_FIELD_MESSAGE;
  }
  if (!isCalendarDate(trimmedFrom) || !isCalendarDate(trimmedTo)) {
    return DATE_FORMAT_MESSAGE;
  }
  if (trimmedFrom > trimmedTo) {
    return 'Start date must be on or before end date';
  }
  return undefined;
}
