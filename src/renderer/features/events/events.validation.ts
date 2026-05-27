/**
 * Renderer-side validators for the Cafe Event forms.
 *
 * Mirrors the rules enforced by `Event_Service`
 * (`event.service.ts`) and the corresponding Zod schema so the
 * user gets inline feedback before the IPC round-trip. See
 * Req 19.1 / 19.2 / 19.3 for the data rules and Req 27.6 / 27.7
 * for the empty / focus error UX.
 *
 * Keeping the validators in their own module (rather than inlining
 * inside `EventsPage.tsx`) follows the same pattern as
 * `features/shifts/shifts.validation.ts` and
 * `features/expenses/expenses.validation.ts`: pure functions are
 * easy to unit-test and call sites stay terse.
 */
import { REQUIRED_FIELD_MESSAGE } from '../auth/credentials.validation';

/** Maximum allowed title length after trimming (Req 19.1, 19.2). */
export const EVENT_TITLE_MAX_LENGTH = 100;

/** Maximum allowed description length after trimming (Req 19.1, 19.3). */
export const EVENT_DESCRIPTION_MAX_LENGTH = 500;

/** Strict `YYYY-MM-DD` matcher; calendar validity is checked separately. */
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** Unified message for title rejections (Req 19.2). */
export const TITLE_LENGTH_MESSAGE =
  'Title is required and must be 1 to 100 characters';

/** Unified message for any malformed `YYYY-MM-DD` rejection (Req 19.3). */
export const DATE_FORMAT_MESSAGE = 'Date must be in YYYY-MM-DD format';

/** Unified message for description-length rejections (Req 19.3). */
export const DESCRIPTION_LENGTH_MESSAGE = `Description must be ${EVENT_DESCRIPTION_MAX_LENGTH} characters or fewer`;

/** Inline-error map keyed by field name. */
export interface EventFormErrors {
  title?: string;
  date?: string;
  description?: string;
}

/** Form values as they live in the renderer state. */
export interface EventFormValues {
  title: string;
  date: string;
  description: string;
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
 * Validate the Event form. Returns an object containing only the keys
 * for fields that failed, in the same order the page focuses them
 * (Req 27.6).
 *
 *   - `title`       : required, trimmed, 1..100 characters
 *                     (Req 19.1, 19.2).
 *   - `date`        : required, valid `YYYY-MM-DD` calendar day
 *                     (Req 19.1, 19.3).
 *   - `description` : optional, ≤ 500 chars after trimming
 *                     (Req 19.1, 19.3).
 */
export function validateEventForm(values: EventFormValues): EventFormErrors {
  const errors: EventFormErrors = {};

  const trimmedTitle = values.title.trim();
  if (trimmedTitle.length === 0) {
    errors.title = REQUIRED_FIELD_MESSAGE;
  } else if (trimmedTitle.length > EVENT_TITLE_MAX_LENGTH) {
    errors.title = TITLE_LENGTH_MESSAGE;
  }

  const date = values.date.trim();
  if (date.length === 0) {
    errors.date = REQUIRED_FIELD_MESSAGE;
  } else if (!isCalendarDate(date)) {
    errors.date = DATE_FORMAT_MESSAGE;
  }

  const trimmedDescription = values.description.trim();
  if (trimmedDescription.length > EVENT_DESCRIPTION_MAX_LENGTH) {
    errors.description = DESCRIPTION_LENGTH_MESSAGE;
  }

  return errors;
}

/**
 * Today as `YYYY-MM-DD` in the local time zone. Exposed here so the
 * page and the validation share one definition of "today" when
 * partitioning events into upcoming vs. past sections (Req 27.5).
 */
export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
