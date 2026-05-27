/**
 * Renderer-side validators for the Staff Management forms.
 *
 * Mirrors the rules enforced by `Staff_Management_Service` and the
 * Zod schema (`src/main/ipc/schemas.ts`) so the user gets inline
 * feedback before the IPC round-trip. See Req 5.1–5.4 and
 * Req 27.6 / 27.7.
 *
 * Keeping the validators in their own module (rather than inlining
 * in `StaffPage.tsx`) follows the same pattern as
 * `features/auth/credentials.validation.ts` and
 * `features/menu/menu.validation.ts`: pure functions are easy to
 * unit-test and call sites stay terse.
 */
import {
  PASSWORD_LENGTH_MESSAGE,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  REQUIRED_FIELD_MESSAGE,
  USERNAME_LENGTH_MESSAGE,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
} from '../auth/credentials.validation';

export {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
};

/** Display-name bound. Mirrors the service-side constant. */
export const DISPLAY_NAME_MAX_LENGTH = 64;

/** Inline-error map keyed by field name. */
export interface StaffFormErrors {
  username?: string;
  password?: string;
  displayName?: string;
}

/** Form values as they live in the renderer state. */
export interface StaffCreateFormValues {
  username: string;
  password: string;
  displayName: string;
}

/** Form values for the edit flow — password is reset separately. */
export interface StaffEditFormValues {
  username: string;
  displayName: string;
}

/** Form values for the reset-password flow. */
export interface StaffPasswordFormValues {
  password: string;
}

/**
 * Validate the username field. Empty / whitespace-only → required
 * message; out-of-range → length message (Req 5.3).
 */
function validateUsernameField(value: string): string | undefined {
  const trimmed = value.trim();
  if (trimmed.length === 0) return REQUIRED_FIELD_MESSAGE;
  if (
    trimmed.length < USERNAME_MIN_LENGTH ||
    trimmed.length > USERNAME_MAX_LENGTH
  ) {
    return USERNAME_LENGTH_MESSAGE;
  }
  return undefined;
}

/**
 * Validate the password field. Empty → required; out-of-range →
 * length message (Req 5.4). Passwords are not trimmed.
 */
function validatePasswordField(value: string): string | undefined {
  if (value.length === 0) return REQUIRED_FIELD_MESSAGE;
  if (
    value.length < PASSWORD_MIN_LENGTH ||
    value.length > PASSWORD_MAX_LENGTH
  ) {
    return PASSWORD_LENGTH_MESSAGE;
  }
  return undefined;
}

/**
 * Validate the optional display name. Empty / whitespace-only is
 * allowed (treated as "no display name"); only a too-long trimmed
 * value triggers an error.
 */
function validateDisplayNameField(value: string): string | undefined {
  const trimmed = value.trim();
  if (trimmed.length === 0) return undefined;
  if (trimmed.length > DISPLAY_NAME_MAX_LENGTH) {
    return `Display name must be ${DISPLAY_NAME_MAX_LENGTH} characters or fewer`;
  }
  return undefined;
}

/** Validate the Create-Staff form (Req 5.1, 5.3, 5.4). */
export function validateStaffCreateForm(
  values: StaffCreateFormValues,
): StaffFormErrors {
  const errors: StaffFormErrors = {};
  const username = validateUsernameField(values.username);
  if (username !== undefined) errors.username = username;
  const password = validatePasswordField(values.password);
  if (password !== undefined) errors.password = password;
  const displayName = validateDisplayNameField(values.displayName);
  if (displayName !== undefined) errors.displayName = displayName;
  return errors;
}

/** Validate the Edit-Staff form (Req 5.5). */
export function validateStaffEditForm(
  values: StaffEditFormValues,
): StaffFormErrors {
  const errors: StaffFormErrors = {};
  const username = validateUsernameField(values.username);
  if (username !== undefined) errors.username = username;
  const displayName = validateDisplayNameField(values.displayName);
  if (displayName !== undefined) errors.displayName = displayName;
  return errors;
}

/** Validate the Reset-Password form (Req 5.6). */
export function validateStaffPasswordForm(
  values: StaffPasswordFormValues,
): StaffFormErrors {
  const errors: StaffFormErrors = {};
  const password = validatePasswordField(values.password);
  if (password !== undefined) errors.password = password;
  return errors;
}
