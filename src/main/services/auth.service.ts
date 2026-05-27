/**
 * Auth_Service — initial-Owner setup, login, logout, and session
 * lookup (design §Service Catalogue, Req 2, 3).
 *
 * Method surface mirrors the IPC channels in design §IPC Channel
 * Contracts:
 *
 *   - `createInitialOwner({ username, password })`  → `setup.createOwner`
 *   - `login({ username, password })`               → `auth.login`
 *   - `logout({})`                                  → `auth.logout`
 *   - `getSession({})`                              → `auth.getSession`
 *
 * Service-level rules (Req 2, 3):
 *
 *   - Username is trimmed before lookup or persistence; password is
 *     left untouched (Req 3.1).
 *   - Empty/whitespace-only username or empty password rejects with
 *     "Invalid username or password" without performing any database
 *     lookup or hash comparison (Req 3.2).
 *   - Username length (after trim) must be 3..32 characters (Req 2.4,
 *     5.3). Password length must be 8..128 characters (Req 2.5, 5.4).
 *   - Mismatched username or password produces the same generic
 *     "Invalid username or password" error so the response cannot be
 *     used to enumerate accounts (Req 3.3, 3.4).
 *   - Inactive (`active = false`) users cannot log in (Req 3.5).
 *   - `createInitialOwner` is rejected with `PERMISSION` once at least
 *     one Owner row exists (Req 2.1, 2.7) — the IPC role tag is
 *     `OWNER_OR_SETUP` so the service must enforce the "no Owners yet"
 *     half itself.
 *   - Plaintext passwords never persist or leave this module (Req 3.7).
 *
 * Session lifetime is in-process only (Req 3.6); the store lives in
 * `src/main/security/session.ts` and is mutated here on `login`/
 * `logout`.
 *
 * Service-level Zod re-validation:
 * --------------------------------------------------------------------
 * Req 29.3 / 29.4 require services to re-validate inputs even after the
 * IPC router's Zod parse, so a buggy caller that bypasses the router
 * still cannot corrupt persisted state. The validation rules here
 * mirror the schemas in `src/main/ipc/schemas.ts` exactly — both sides
 * import the constants below so the source of truth never diverges.
 *
 * @see design.md §Service Catalogue, §Security → "In-memory session"
 * @see Requirements 2.1–2.7, 3.1–3.7
 */
import type { PrismaClient } from '@prisma/client';

import { Role } from '@shared/domain/enums';
import type { SessionInfo } from '@shared/domain/types';
import type {
  IpcRequest,
  IpcResponse,
} from '@shared/ipc/contracts';

import {
  PermissionError,
  ValidationError,
} from '../ipc/errors';
import { hashPassword, verifyPassword } from '../security/password';
import {
  clearSession,
  getSession as readSession,
  setSession,
} from '../security/session';

/* ------------------------------------------------------------------ */
/* Validation constants — shared with `src/main/ipc/schemas.ts`.      */
/* ------------------------------------------------------------------ */

/** Minimum username length after trimming (Req 2.4, 5.3). */
export const USERNAME_MIN_LENGTH = 3;
/** Maximum username length after trimming (Req 2.4, 5.3). */
export const USERNAME_MAX_LENGTH = 32;
/** Minimum password length (Req 2.5, 5.4). */
export const PASSWORD_MIN_LENGTH = 8;
/** Maximum password length (Req 2.5, 5.4). */
export const PASSWORD_MAX_LENGTH = 128;

/** Generic message used for both unknown-user and bad-password (Req 3.3, 3.4). */
const INVALID_CREDENTIALS_MESSAGE = 'Invalid username or password';

/* ------------------------------------------------------------------ */
/* Validation helpers                                                  */
/* ------------------------------------------------------------------ */

/**
 * Trims and length-checks a username for the **initial-setup / staff
 * create** path (Req 2.4). Throws `ValidationError` on rejection so
 * the IPC router maps it to a `VALIDATION` envelope with the offending
 * field name (`username`) for inline form feedback (Req 27.6).
 *
 * Returns the trimmed username on success so callers can pass it
 * directly to Prisma.
 */
function validateUsernameForCreate(input: unknown): string {
  if (typeof input !== 'string') {
    throw new ValidationError('username', 'Username is required');
  }
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    throw new ValidationError('username', 'Username is required');
  }
  if (
    trimmed.length < USERNAME_MIN_LENGTH ||
    trimmed.length > USERNAME_MAX_LENGTH
  ) {
    throw new ValidationError(
      'username',
      `Username must be ${USERNAME_MIN_LENGTH} to ${USERNAME_MAX_LENGTH} characters`,
    );
  }
  return trimmed;
}

/**
 * Length-checks a password for create / reset paths (Req 2.5, 5.4).
 * Passwords are not trimmed because leading/trailing spaces are valid
 * characters in a passphrase (Req 3.1: "trim leading and trailing
 * whitespace from the username, leave the password unmodified").
 */
function validatePasswordForCreate(input: unknown): string {
  if (typeof input !== 'string') {
    throw new ValidationError('password', 'Password is required');
  }
  if (
    input.length < PASSWORD_MIN_LENGTH ||
    input.length > PASSWORD_MAX_LENGTH
  ) {
    throw new ValidationError(
      'password',
      `Password must be ${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters`,
    );
  }
  return input;
}

/* ------------------------------------------------------------------ */
/* Service                                                             */
/* ------------------------------------------------------------------ */

/**
 * Auth_Service implementation. Methods are pure with respect to the
 * passed-in PrismaClient and the module-level session store, which
 * makes them easy to test with an isolated PrismaClient pointed at a
 * temporary database file.
 */
export class AuthService {
  public constructor(private readonly db: PrismaClient) {}

  /**
   * Create the **first** Owner account (Req 2.1, 2.2, 2.6, 2.7).
   *
   * Behaviour:
   *   - Validates `username` (3..32 trimmed) and `password` (8..128).
   *   - Rejects with `PermissionError` when at least one Owner already
   *     exists. The IPC role tag (`OWNER_OR_SETUP`) intentionally
   *     accepts both anonymous and Owner sessions; this check is the
   *     service-side enforcement of "only succeeds when zero Owners
   *     exist" (Req 2.1).
   *   - Persists a `User` row with `role = OWNER`, `active = true`, and
   *     the salted argon2id hash; plaintext password never persists
   *     (Req 3.7).
   *   - Returns a `SessionInfo` projection so the renderer can route to
   *     the Login page after creation (Req 2.7). The service does NOT
   *     auto-establish a session — the user must log in explicitly.
   */
  public async createInitialOwner(
    input: IpcRequest<'setup.createOwner'>,
  ): Promise<IpcResponse<'setup.createOwner'>> {
    const username = validateUsernameForCreate(input.username);
    const password = validatePasswordForCreate(input.password);

    // Req 2.1: only succeeds when zero Owners exist. We re-check inside
    // a transaction below to defend against a race where another setup
    // attempt sneaks an Owner in between this count and the insert.
    const existingOwners = await this.db.user.count({
      where: { role: Role.OWNER },
    });
    if (existingOwners > 0) {
      throw new PermissionError('Initial setup is already complete');
    }

    const passwordHash = await hashPassword(password);

    // Re-check + insert in a single transaction so the "zero Owners"
    // invariant holds under concurrency. SQLite serialises writes so in
    // practice this is bulletproof, but the explicit transaction makes
    // the invariant visible in the code.
    const user = await this.db.$transaction(async (tx) => {
      const ownerCount = await tx.user.count({
        where: { role: Role.OWNER },
      });
      if (ownerCount > 0) {
        throw new PermissionError('Initial setup is already complete');
      }
      return tx.user.create({
        data: {
          username,
          password_hash: passwordHash,
          role: Role.OWNER,
          active: true,
        },
        select: { id: true, username: true, role: true },
      });
    });

    return {
      user: {
        userId: user.id,
        username: user.username,
        role: user.role as SessionInfo['role'],
      },
    };
  }

  /**
   * Authenticate a user and establish an in-process session (Req 3.1
   * through 3.6).
   *
   * Behaviour:
   *   - Trims `username`; leaves `password` unmodified.
   *   - Empty trimmed username or empty password rejects immediately
   *     with the generic credentials error and no DB lookup (Req 3.2).
   *   - Returns the same generic error for unknown user, bad password,
   *     or inactive account-shaped credentials so responses cannot be
   *     used to enumerate accounts (Req 3.3, 3.4). Inactive accounts
   *     surface a distinct "Account is deactivated" error (Req 3.5)
   *     because the requirement explicitly calls for that wording.
   *   - On success, writes a `SessionInfo` to the in-memory store and
   *     returns it.
   */
  public async login(
    input: IpcRequest<'auth.login'>,
  ): Promise<IpcResponse<'auth.login'>> {
    if (typeof input.username !== 'string' || typeof input.password !== 'string') {
      throw new ValidationError('username', INVALID_CREDENTIALS_MESSAGE);
    }
    const username = input.username.trim();
    const password = input.password;

    // Req 3.2: short-circuit empty values without a DB lookup.
    if (username.length === 0 || password.length === 0) {
      throw new ValidationError('username', INVALID_CREDENTIALS_MESSAGE);
    }

    const user = await this.db.user.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        password_hash: true,
        role: true,
        active: true,
      },
    });

    if (!user) {
      // Req 3.3: unknown user → generic error.
      throw new ValidationError('username', INVALID_CREDENTIALS_MESSAGE);
    }

    const passwordOk = await verifyPassword(user.password_hash, password);
    if (!passwordOk) {
      // Req 3.4: bad password → same generic error.
      throw new ValidationError('username', INVALID_CREDENTIALS_MESSAGE);
    }

    if (!user.active) {
      // Req 3.5: inactive account uses the dedicated message and is
      // checked AFTER password verification so an attacker cannot use
      // the response to enumerate which usernames are deactivated.
      throw new ValidationError('username', 'Account is deactivated');
    }

    const session: SessionInfo = {
      userId: user.id,
      username: user.username,
      role: user.role as SessionInfo['role'],
    };
    setSession(session);
    return { session };
  }

  /**
   * Terminate the in-process session (Req 3.8). Idempotent — calling
   * `logout` when there is no active session is a no-op. The renderer
   * is responsible for clearing the cart store and navigating to the
   * Login page; this service only mutates the session slot.
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public async logout(
    _input: IpcRequest<'auth.logout'>,
  ): Promise<IpcResponse<'auth.logout'>> {
    clearSession();
    return {};
  }

  /**
   * Return the active `SessionInfo`, or `null` when no user is logged
   * in. Used by the renderer's `useAuth` hook on boot to decide between
   * `/login` and the role-aware home route.
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public async getSession(
    _input: IpcRequest<'auth.getSession'>,
  ): Promise<IpcResponse<'auth.getSession'>> {
    return { session: readSession() };
  }
}
