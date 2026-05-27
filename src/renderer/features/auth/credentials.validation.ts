/**
 * Client-side credential validators shared by `LoginPage` and
 * `InitialSetupPage`.
 *
 * The renderer revalidates inputs locally so users see inline feedback
 * before an IPC round-trip — but the *authoritative* check still happens
 * in `Auth_Service` (Req 29.3). Keeping the rule constants identical
 * here and in `src/main/services/auth.service.ts` ensures the two
 * surfaces never disagree about what counts as a valid credential.
 *
 * The two flows differ in error wording on purpose:
 *
 *   - **Initial Setup** (Req 2.3–2.5) surfaces the specific cause:
 *     `"This field is required"` when empty (Req 27.6),
 *     `"Username must be 3 to 32 characters"` when length is wrong,
 *     `"Password must be 8 to 128 characters"` when password length is
 *     wrong. This is safe because there are no accounts to enumerate
 *     before the first Owner exists.
 *   - **Login** (Req 3.2–3.4) collapses every credential failure into
 *     `"Invalid username or password"` so an attacker cannot use the
 *     response to enumerate usernames. Empty fields still surface
 *     `"This field is required"` inline (Req 27.6) — that is a UX
 *     hint, not an authentication signal.
 *
 * @see design.md §Service Catalogue (Auth_Service)
 * @see Requirements 2.2–2.5, 3.1–3.4, 5.3, 5.4, 27.6, 27.7
 */

/** Minimum username length after trimming (Req 2.4, 5.3). */
export const USERNAME_MIN_LENGTH = 3;
/** Maximum username length after trimming (Req 2.4, 5.3). */
export const USERNAME_MAX_LENGTH = 32;
/** Minimum password length (Req 2.5, 5.4). */
export const PASSWORD_MIN_LENGTH = 8;
/** Maximum password length (Req 2.5, 5.4). */
export const PASSWORD_MAX_LENGTH = 128;

/** Universal "empty required field" message from Req 27.6. */
export const REQUIRED_FIELD_MESSAGE = 'This field is required';

/**
 * Length-violation message used by Initial Setup and Staff Management
 * (Req 2.4, 5.3). Login does not surface this message — see
 * `validateLoginCredentials` for why.
 */
export const USERNAME_LENGTH_MESSAGE = 'Username must be 3 to 32 characters';

/** Length-violation message used by Initial Setup (Req 2.5, 5.4). */
export const PASSWORD_LENGTH_MESSAGE = 'Password must be 8 to 128 characters';

/** Generic credential-failure message (Req 3.2, 3.3, 3.4). */
export const LOGIN_GENERIC_MESSAGE = 'Invalid username or password';

export interface CredentialInput {
  /** Raw value from the form input. Caller does NOT pre-trim. */
  username: string;
  /** Raw password value. Never trimmed (Req 3.1). */
  password: string;
}

export interface CredentialErrors {
  username?: string;
  password?: string;
}

/**
 * Validate the Initial Setup form (Req 2.2–2.5, 27.6).
 *
 * Returns an empty object when both fields pass. Returns a partial map
 * of `{ username?, password? }` when one or both fail; the caller
 * focuses the first errored field.
 */
export function validateOwnerCredentials({
  username,
  password,
}: CredentialInput): CredentialErrors {
  const errors: CredentialErrors = {};
  const trimmed = username.trim();

  if (trimmed.length === 0) {
    errors.username = REQUIRED_FIELD_MESSAGE;
  } else if (
    trimmed.length < USERNAME_MIN_LENGTH ||
    trimmed.length > USERNAME_MAX_LENGTH
  ) {
    errors.username = USERNAME_LENGTH_MESSAGE;
  }

  if (password.length === 0) {
    errors.password = REQUIRED_FIELD_MESSAGE;
  } else if (
    password.length < PASSWORD_MIN_LENGTH ||
    password.length > PASSWORD_MAX_LENGTH
  ) {
    errors.password = PASSWORD_LENGTH_MESSAGE;
  }

  return errors;
}

/**
 * Validate the Login form (Req 3.2, 27.6).
 *
 * Per Req 3.2 we never reveal whether the username "looks valid" pre-
 * lookup — the only client-side signal is the universal "This field is
 * required" message for an empty input (Req 27.6). All other failure
 * modes are deferred to `Auth_Service`, which collapses them into the
 * single `LOGIN_GENERIC_MESSAGE`.
 */
export function validateLoginCredentials({
  username,
  password,
}: CredentialInput): CredentialErrors {
  const errors: CredentialErrors = {};
  if (username.trim().length === 0) {
    errors.username = REQUIRED_FIELD_MESSAGE;
  }
  if (password.length === 0) {
    errors.password = REQUIRED_FIELD_MESSAGE;
  }
  return errors;
}
