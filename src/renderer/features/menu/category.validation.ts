/**
 * Renderer-side validators for the Category form.
 *
 * Mirrors the rules enforced by `Category_Service` and the Zod schema
 * (`src/main/ipc/schemas.ts`) so the user gets inline feedback before
 * the IPC round-trip. See Req 6.1, 6.2 and Req 27.6 / 27.7.
 *
 * Keeping the validators in their own module (rather than inlining in
 * `CategoryPage.tsx`) follows the same pattern as
 * `features/auth/credentials.validation.ts`: pure functions are easy
 * to unit-test and call sites stay terse.
 */

/** Maximum allowed name length after trimming (Req 6.1, 6.2). */
export const CATEGORY_NAME_MAX_LENGTH = 50;

/** Inline-error map keyed by field name. */
export interface CategoryFormErrors {
  name?: string;
  sortOrder?: string;
}

/** Form values as they live in the renderer state (strings before parse). */
export interface CategoryFormValues {
  name: string;
  sortOrder: string;
}

/**
 * Validate a Category form submission.
 *
 *   - `name`: required (Req 27.6 — "This field is required"),
 *     ≤ 50 characters after trimming (Req 6.1, 6.2).
 *   - `sortOrder`: optional. When non-empty, MUST parse as a
 *     non-negative integer; otherwise surface the same message the
 *     service emits ("Sort order must be a non-negative integer").
 *
 * Returns an object containing only the keys for fields that failed —
 * an empty object means "valid".
 */
export function validateCategoryForm(
  values: CategoryFormValues,
): CategoryFormErrors {
  const errors: CategoryFormErrors = {};

  const trimmed = values.name.trim();
  if (trimmed.length === 0) {
    errors.name = 'This field is required';
  } else if (trimmed.length > CATEGORY_NAME_MAX_LENGTH) {
    errors.name = `Name must be ${CATEGORY_NAME_MAX_LENGTH} characters or fewer`;
  }

  const raw = values.sortOrder.trim();
  if (raw.length > 0) {
    const parsed = Number(raw);
    if (
      !Number.isFinite(parsed) ||
      !Number.isInteger(parsed) ||
      parsed < 0
    ) {
      errors.sortOrder = 'Sort order must be a non-negative integer';
    }
  }

  return errors;
}
