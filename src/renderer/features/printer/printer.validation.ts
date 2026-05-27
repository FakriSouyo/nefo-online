/**
 * Renderer-side validators for the Printer Settings form (Req 21.6,
 * 21.7).
 *
 * Mirrors the rules enforced by `Settings_Service`
 * (`settings.service.ts`) and the corresponding Zod schema so the
 * user gets inline feedback before the IPC round-trip.
 *
 * Keeping the validators in their own module follows the same
 * pattern as `features/expenses/expenses.validation.ts`: pure
 * functions are easy to unit-test and the page stays terse.
 */

/** Inclusive lower bound on `receipt_copy_count` (Req 21.6). */
export const COPY_COUNT_MIN = 1;
/** Inclusive upper bound on `receipt_copy_count` (Req 21.6). */
export const COPY_COUNT_MAX = 5;

/**
 * Canonical error message for any rejected `receipt_copy_count`
 * input. Matches the `COPY_COUNT_MESSAGE` constant in
 * `settings.service.ts` so the inline error text is identical no
 * matter which side fired first.
 */
export const COPY_COUNT_MESSAGE =
  'Copy count must be an integer between 1 and 5';

/**
 * Parse and validate the copy-count input from the Printer Settings
 * page (Req 21.6, 21.7). The field is rendered as `<input
 * type="number">` so the form value arrives as a string; parsing
 * happens here so the page only deals with the validated outcome.
 *
 * Returns the parsed integer when valid, or an error message string
 * when the input is empty / non-integer / out of `[1, 5]`. The
 * outcome shape mirrors `validateSalesSearch` so the page can
 * branch on `kind` without further type narrowing.
 */
export function validateCopyCount(
  raw: string,
): { kind: 'ok'; value: number } | { kind: 'error'; message: string } {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { kind: 'error', message: COPY_COUNT_MESSAGE };
  }
  // Reject decimal points and non-digit characters up-front so a
  // value like "2.5" or "1e2" never round-trips through `Number`.
  if (!/^-?\d+$/.test(trimmed)) {
    return { kind: 'error', message: COPY_COUNT_MESSAGE };
  }
  const value = Number.parseInt(trimmed, 10);
  if (
    !Number.isInteger(value) ||
    value < COPY_COUNT_MIN ||
    value > COPY_COUNT_MAX
  ) {
    return { kind: 'error', message: COPY_COUNT_MESSAGE };
  }
  return { kind: 'ok', value };
}
