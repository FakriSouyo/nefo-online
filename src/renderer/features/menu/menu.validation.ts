/**
 * Renderer-side validators for the Menu form.
 *
 * Mirrors the rules enforced by `Menu_Service` and the Zod schema
 * (`src/main/ipc/schemas.ts`) so the user gets inline feedback before
 * the IPC round-trip. See Req 6.3, 6.4, 6.5, 6.9, 6.10 and
 * Req 27.6 / 27.7.
 *
 * Keeping the validators in their own module (rather than inlining in
 * `MenuPage.tsx`) follows the same pattern as
 * `features/auth/credentials.validation.ts`: pure functions are easy
 * to unit-test and call sites stay terse.
 */

/** Maximum allowed name length after trimming (Req 6.3, 6.4). */
export const MENU_NAME_MAX_LENGTH = 80;

/** Maximum image upload size (Req 6.9, 6.10). */
export const MENU_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** Allowed image MIME types (Req 6.9). */
export const MENU_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png'] as const;
export type MenuImageMime = (typeof MENU_IMAGE_MIME_TYPES)[number];

/**
 * Same range as the service / Zod schema: `[0, 999_999_999.99]` with
 * at most two fractional digits.
 *
 * Exposed both as a regex (for fast structural rejection) and as a
 * helper that performs the upper-bound comparison without touching
 * floating-point math (the integer part is up to nine digits — a JS
 * `Number` covers that, but staying in string-space matches the
 * service-side check exactly).
 */
const PRICE_REGEX = /^(?:0|[1-9][0-9]*)(?:\.[0-9]{1,2})?$/;

function priceWithinRange(raw: string): boolean {
  if (!PRICE_REGEX.test(raw)) return false;
  const [intPart, fracPart = ''] = raw.split('.');
  const intLen = (intPart ?? '').length;
  if (intLen < 9) return true;
  if (intLen > 9) return false;
  if ((intPart ?? '') !== '999999999') return (intPart ?? '') < '999999999';
  // intPart === '999999999': fractional part may be at most 99.
  return fracPart.padEnd(2, '0') <= '99';
}

/** Inline-error map keyed by field name. */
export interface MenuFormErrors {
  name?: string;
  price?: string;
  categoryId?: string;
  image?: string;
}

/** Form values as they live in the renderer state. */
export interface MenuFormValues {
  name: string;
  price: string;
  categoryId: string;
}

/**
 * Validate a Menu form submission.
 *
 *   - `name`: required (Req 27.6), ≤ 80 characters after trimming
 *     (Req 6.3, 6.4).
 *   - `price`: required, must match `[0, 999_999_999.99]` with up to
 *     two fractional digits (Req 6.5).
 *   - `categoryId`: required (Req 6.4 — "references an existing
 *     category id"; renderer cannot pre-validate "exists", so this
 *     check covers the empty case only).
 *
 * Returns an object containing only the keys for fields that failed.
 */
export function validateMenuForm(values: MenuFormValues): MenuFormErrors {
  const errors: MenuFormErrors = {};

  const trimmedName = values.name.trim();
  if (trimmedName.length === 0) {
    errors.name = 'This field is required';
  } else if (trimmedName.length > MENU_NAME_MAX_LENGTH) {
    errors.name = `Name must be ${MENU_NAME_MAX_LENGTH} characters or fewer`;
  }

  const rawPrice = values.price.trim();
  if (rawPrice.length === 0) {
    errors.price = 'This field is required';
  } else if (!priceWithinRange(rawPrice)) {
    errors.price = 'Price must be between 0 and 999,999,999.99';
  }

  if (values.categoryId.length === 0) {
    errors.categoryId = 'This field is required';
  }

  return errors;
}

/**
 * Validate an image file BEFORE upload. Mirrors the magic-number /
 * size checks the main process performs (Req 6.10) so the user is
 * told immediately when they pick a file that would be rejected.
 *
 *   - MIME type MUST be `image/jpeg` or `image/png`.
 *   - Size MUST be ≤ 5 MB.
 *
 * Returns the inline error message on failure, or `undefined` when
 * the file passes the renderer-side checks. Pass-through still has
 * to clear the service-level magic-number sniff, but a JPEG/PNG
 * declared as either of these is the renderer's best signal.
 */
export function validateMenuImageFile(file: File): string | undefined {
  if (!MENU_IMAGE_MIME_TYPES.includes(file.type as MenuImageMime)) {
    return 'Invalid image format or size';
  }
  if (file.size > MENU_IMAGE_MAX_BYTES) {
    return 'Invalid image format or size';
  }
  return undefined;
}
