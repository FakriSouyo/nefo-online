/**
 * Renderer-side validators for the App Settings form (Req 23.1-23.5).
 *
 * Mirrors the rules enforced by `Settings_Service`
 * (`src/main/services/settings.service.ts`) and the corresponding Zod
 * schema (`src/main/ipc/schemas.ts`) so the user gets inline feedback
 * before the IPC round-trip (Req 27.6, 27.7).
 *
 * Keeping the validators in their own module follows the pattern set
 * by `features/printer/printer.validation.ts` and
 * `features/menu/menu.validation.ts`: pure functions are easy to
 * unit-test and the page stays terse.
 */

/** Cafe-name length bounds after trimming (Req 23.1, 23.2). */
export const CAFE_NAME_MIN_LENGTH = 1;
export const CAFE_NAME_MAX_LENGTH = 80;

/** Cafe-address length bound (Req 23.1, 23.3). */
export const CAFE_ADDRESS_MAX_LENGTH = 200;

/** Cafe-phone length bound (Req 23.1, 23.3). */
export const CAFE_PHONE_MAX_LENGTH = 32;

/** Maximum QRIS image upload size (Req 23.4, 23.5). */
export const QRIS_IMAGE_MAX_BYTES = 2 * 1024 * 1024;

/** Allowed QRIS image MIME types (Req 23.4). */
export const QRIS_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png'] as const;
export type QrisImageMime = (typeof QRIS_IMAGE_MIME_TYPES)[number];

/** Canonical error messages (kept aligned with `Settings_Service`). */
export const CAFE_NAME_MESSAGE = 'Cafe name must be 1 to 80 characters';
export const CAFE_ADDRESS_MESSAGE =
  'Cafe address must be at most 200 characters';
export const CAFE_PHONE_MESSAGE =
  'Cafe phone must be at most 32 characters';
export const QRIS_IMAGE_MESSAGE = 'Invalid QRIS image format or size';

/** Inline-error map keyed by field name. */
export interface SettingsFormErrors {
  cafeName?: string;
  cafeAddress?: string;
  cafePhone?: string;
  qrisImage?: string;
}

/** Form values as they live in the renderer state. */
export interface SettingsFormValues {
  cafeName: string;
  cafeAddress: string;
  cafePhone: string;
}

/**
 * Validate a cafe-identity submission (Req 23.1, 23.2, 23.3).
 *
 *   - `cafeName` must be 1 to 80 characters after trimming
 *     (Req 23.2).
 *   - `cafeAddress` must be at most 200 characters after trimming
 *     (Req 23.3).
 *   - `cafePhone` must be at most 32 characters after trimming
 *     (Req 23.3).
 *
 * Returns an object containing only the keys for fields that failed
 * (an empty object means the submission is valid).
 */
export function validateSettingsForm(
  values: SettingsFormValues,
): SettingsFormErrors {
  const errors: SettingsFormErrors = {};

  const trimmedName = values.cafeName.trim();
  if (
    trimmedName.length < CAFE_NAME_MIN_LENGTH ||
    trimmedName.length > CAFE_NAME_MAX_LENGTH
  ) {
    errors.cafeName = CAFE_NAME_MESSAGE;
  }

  // Address and phone allow empty values (Req 23.1) — only the
  // upper bound applies. Trim before measuring so trailing spaces
  // do not trip the rule.
  if (values.cafeAddress.trim().length > CAFE_ADDRESS_MAX_LENGTH) {
    errors.cafeAddress = CAFE_ADDRESS_MESSAGE;
  }

  if (values.cafePhone.trim().length > CAFE_PHONE_MAX_LENGTH) {
    errors.cafePhone = CAFE_PHONE_MESSAGE;
  }

  return errors;
}

/**
 * Validate a QRIS image file BEFORE upload (Req 23.4, 23.5). Mirrors
 * the magic-number / size checks the main process performs so the
 * user is told immediately when they pick a file that would be
 * rejected.
 *
 *   - MIME type MUST be `image/jpeg` or `image/png`.
 *   - Size MUST be ≤ 2 MB.
 *
 * Returns the inline error message on failure, or `undefined` when
 * the file passes the renderer-side checks. Pass-through still has
 * to clear the service-level magic-number sniff, but a JPEG/PNG
 * declared as either of these is the renderer's best signal.
 */
export function validateQrisImageFile(file: File): string | undefined {
  if (!QRIS_IMAGE_MIME_TYPES.includes(file.type as QrisImageMime)) {
    return QRIS_IMAGE_MESSAGE;
  }
  if (file.size > QRIS_IMAGE_MAX_BYTES) {
    return QRIS_IMAGE_MESSAGE;
  }
  return undefined;
}
