/**
 * Staff_Management_Service — Owner-only CRUD for Staff users
 * (Req 5.1–5.9; design §Service Catalogue).
 *
 * Method surface mirrors the IPC channels in design §IPC Channel
 * Contracts:
 *
 *   - `createStaff({ username, password, displayName? })`
 *                                                 → `staff.create`
 *   - `updateStaff({ id, patch: { username?, displayName? } })`
 *                                                 → `staff.update`
 *   - `resetPassword({ id, password })`           → `staff.resetPassword`
 *   - `deactivate({ id })`                        → `staff.deactivate`
 *   - `delete({ id })`                            → `staff.delete`
 *   - `list({})`                                  → `staff.list`
 *
 * The `staff.delete` channel is a small extension over the design's
 * IPC table — Req 5.8 and 5.9 require permanent deletion semantics
 * that the design's `staff.deactivate` alone cannot express. The new
 * channel reuses the same Owner-only role tag.
 *
 * Validation rules (Req 5.1–5.4):
 *   - `username` required, trimmed, 3..32 characters after trim
 *     (matches Auth_Service constants for parity).
 *   - `password` required, 8..128 characters, never trimmed
 *     (Req 3.1 — leave passwords untouched).
 *   - `username` is unique compared **case-insensitively** at the
 *     application layer (Req 5.2). Same-row casing changes are
 *     allowed during update.
 *   - `displayName` is optional; when provided it is trimmed and
 *     must be 1..64 characters (no acceptance criterion gives a
 *     bound, so we use the same bound the renderer enforces).
 *
 * Snapshot-safe deletion (Req 5.7, 5.8, 5.9):
 *   - `deactivate` flips `active = false`. The user row remains so
 *     historical Orders authored by the user continue to resolve
 *     `Order.cashier_id`. Always succeeds when the row exists.
 *   - Hard `delete` is rejected when the user authored at least one
 *     `Order`. The row is otherwise removed. Active sessions for the
 *     deleted user are NOT terminated by this service — the
 *     in-memory session store is per-process and the deleted user
 *     would have no way to log in again, but a currently-logged-in
 *     session keeps working until logout. (v1 has no concept of
 *     forced logout from another session.)
 *
 * Case-insensitivity note (mirrors `category.service.ts`):
 * --------------------------------------------------------------------
 * Prisma's SQLite provider does not support `mode: 'insensitive'`
 * filters. We implement the case-insensitive uniqueness check in
 * JavaScript: `findMany({ select: { id, username } })` then a linear
 * scan with `String.prototype.toLowerCase()`. A cafe will have at
 * most a handful of staff so the scan is negligible compared to the
 * round-trip cost of the query itself.
 *
 * @see design.md §Service Catalogue, §IPC Channel Contracts
 * @see Requirements 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9
 */
import type { PrismaClient } from '@prisma/client';

import { Role } from '@shared/domain/enums';
import type { PublicUser } from '@shared/domain/types';
import type { IpcRequest, IpcResponse } from '@shared/ipc/contracts';

import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../ipc/errors';
import { hashPassword } from '../security/password';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
} from './auth.service';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

/** Display-name bounds. The design does not specify a length; the
 *  renderer mirrors this constant so the two surfaces stay in sync. */
const DISPLAY_NAME_MAX_LENGTH = 64;

/* ------------------------------------------------------------------ */
/* Validation helpers                                                  */
/* ------------------------------------------------------------------ */

/**
 * Trim and length-check a username for create/update paths
 * (Req 5.3). Throws `ValidationError` on rejection so the IPC router
 * maps it to a `VALIDATION` envelope with the offending field name
 * (`username`) for inline form feedback (Req 27.6).
 */
function validateUsername(input: unknown): string {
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
 * Length-check a password for create / reset paths (Req 5.4). Not
 * trimmed because leading / trailing whitespace are valid passphrase
 * characters (Req 3.1).
 */
function validatePassword(input: unknown): string {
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

/**
 * Validate optional display name. Returns `null` for absent / empty /
 * whitespace-only inputs so the database stores `NULL`. Throws when
 * the trimmed value exceeds the bound.
 */
function validateDisplayName(input: unknown): string | null {
  if (input === undefined || input === null) return null;
  if (typeof input !== 'string') {
    throw new ValidationError(
      'displayName',
      'Display name must be a string',
    );
  }
  const trimmed = input.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > DISPLAY_NAME_MAX_LENGTH) {
    throw new ValidationError(
      'displayName',
      `Display name must be ${DISPLAY_NAME_MAX_LENGTH} characters or fewer`,
    );
  }
  return trimmed;
}

/** Validate a non-empty cuid-shaped id. */
function validateId(input: unknown, field: string): string {
  if (typeof input !== 'string' || input.length === 0) {
    throw new ValidationError(field, `${field} is required`);
  }
  return input;
}

/* ------------------------------------------------------------------ */
/* Row → projection                                                    */
/* ------------------------------------------------------------------ */

/** Shape returned by `prisma.user.*` for the `select` we use. */
interface UserRow {
  id: string;
  username: string;
  display_name: string | null;
  role: string;
  active: boolean;
  created_at: Date;
  updated_at: Date;
}

/**
 * Project a Prisma row to the renderer-facing `PublicUser` shape
 * (`src/shared/domain/types.ts`). Password fields are NEVER included
 * (Req 3.7). Date columns are serialised to ISO-8601 strings so they
 * survive the IPC bridge unchanged.
 */
function mapUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role as PublicUser['role'],
    active: row.active,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

/* ------------------------------------------------------------------ */
/* Case-insensitive uniqueness check                                   */
/* ------------------------------------------------------------------ */

/**
 * Throws `ConflictError` when another `User` row already has a
 * `username` that matches `candidate` case-insensitively. `excludeId`
 * suppresses the match against a single row so `update` can keep a
 * row's username even when only the casing changes.
 *
 * Implemented with `findMany` + JS scan because Prisma's SQLite
 * provider does not support `mode: 'insensitive'` filters (see
 * `category.service.ts` for the same pattern). The select list is
 * limited to `id` + `username` so the payload stays small even if
 * the user table grows.
 */
async function ensureUniqueUsername(
  db: PrismaClient,
  candidate: string,
  excludeId: string | undefined,
): Promise<void> {
  const rows = await db.user.findMany({
    select: { id: true, username: true },
  });
  const normalized = candidate.toLowerCase();
  for (const row of rows) {
    if (excludeId !== undefined && row.id === excludeId) continue;
    if (row.username.toLowerCase() === normalized) {
      throw new ConflictError('Username already exists', 'username');
    }
  }
}

/* ------------------------------------------------------------------ */
/* Service                                                             */
/* ------------------------------------------------------------------ */

/**
 * Owner-only Staff CRUD service. Bound to the `staff.*` IPC channels
 * in `registerServices`. Construction takes the PrismaClient
 * explicitly so tests can pass an isolated client pointed at a
 * temporary database file.
 */
export class StaffService {
  public constructor(private readonly db: PrismaClient) {}

  /**
   * Create a new Staff account (Req 5.1). Validates inputs, ensures
   * the username is unique case-insensitively (Req 5.2), hashes the
   * password with argon2id (Req 3.7), and persists the row with
   * `role = STAFF` and `active = true`.
   *
   * @throws ValidationError when username / password / displayName is invalid.
   * @throws ConflictError when the username collides case-insensitively.
   */
  public async createStaff(
    input: IpcRequest<'staff.create'>,
  ): Promise<IpcResponse<'staff.create'>> {
    const username = validateUsername(input.username);
    const password = validatePassword(input.password);
    const displayName = validateDisplayName(input.displayName);

    await ensureUniqueUsername(this.db, username, undefined);

    const passwordHash = await hashPassword(password);

    const row = await this.db.user.create({
      data: {
        username,
        password_hash: passwordHash,
        display_name: displayName,
        role: Role.STAFF,
        active: true,
      },
      select: {
        id: true,
        username: true,
        display_name: true,
        role: true,
        active: true,
        created_at: true,
        updated_at: true,
      },
    });

    return { user: mapUser(row) };
  }

  /**
   * Update a Staff account's username and/or display name (Req 5.5).
   * Only the fields present in `patch` are touched; an empty patch
   * returns the row unchanged.
   *
   * Important: the user's `id` is preserved (Req 5.5). Updating the
   * `role` is not exposed through this method — Owner accounts must
   * not be demoted to Staff via this surface, and Staff cannot be
   * promoted to Owner (the latter is intentional in v1).
   *
   * @throws NotFoundError when no row exists for `id`.
   * @throws ValidationError when a patched value fails validation.
   * @throws ConflictError when a new username collides with another
   *   user case-insensitively. Same-row casing changes are allowed.
   */
  public async updateStaff(
    input: IpcRequest<'staff.update'>,
  ): Promise<IpcResponse<'staff.update'>> {
    const id = validateId(input.id, 'id');

    const existing = await this.db.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        display_name: true,
        role: true,
        active: true,
        created_at: true,
        updated_at: true,
      },
    });
    if (!existing) {
      throw new NotFoundError('Staff member not found');
    }

    const data: { username?: string; display_name?: string | null } = {};

    if (input.patch.username !== undefined) {
      const username = validateUsername(input.patch.username);
      // Skip the uniqueness round-trip when the new username only
      // differs in casing from the row's current username — that is
      // by definition unique with respect to the rest of the table.
      if (existing.username.toLowerCase() !== username.toLowerCase()) {
        await ensureUniqueUsername(this.db, username, id);
      }
      data.username = username;
    }

    if (input.patch.displayName !== undefined) {
      data.display_name = validateDisplayName(input.patch.displayName);
    }

    if (Object.keys(data).length === 0) {
      return { user: mapUser(existing) };
    }

    const updated = await this.db.user.update({
      where: { id },
      data,
      select: {
        id: true,
        username: true,
        display_name: true,
        role: true,
        active: true,
        created_at: true,
        updated_at: true,
      },
    });
    return { user: mapUser(updated) };
  }

  /**
   * Reset a Staff account's password (Req 5.6). Updates ONLY the
   * `password_hash` column; all other fields of the user are
   * preserved verbatim.
   *
   * @throws NotFoundError when no row exists for `id`.
   * @throws ValidationError when the new password fails the length
   *   check (Req 5.4).
   */
  public async resetPassword(
    input: IpcRequest<'staff.resetPassword'>,
  ): Promise<IpcResponse<'staff.resetPassword'>> {
    const id = validateId(input.id, 'id');
    const password = validatePassword(input.password);

    const existing = await this.db.user.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundError('Staff member not found');
    }

    const passwordHash = await hashPassword(password);

    await this.db.user.update({
      where: { id },
      data: { password_hash: passwordHash },
    });

    return {};
  }

  /**
   * Deactivate a Staff account (Req 5.7). Sets `active = false`; all
   * other fields remain so historical Orders authored by the user
   * continue to resolve `Order.cashier_id`.
   *
   * Idempotent — calling deactivate on an already-inactive user
   * succeeds without changing observable state.
   *
   * @throws NotFoundError when no row exists for `id`.
   */
  public async deactivate(
    input: IpcRequest<'staff.deactivate'>,
  ): Promise<IpcResponse<'staff.deactivate'>> {
    const id = validateId(input.id, 'id');

    const existing = await this.db.user.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundError('Staff member not found');
    }

    await this.db.user.update({
      where: { id },
      data: { active: false },
    });
    return {};
  }

  /**
   * Permanently delete a Staff account (Req 5.8, 5.9). Rejects with
   * `CONFLICT` when the user has authored at least one Order so the
   * historical sales records keep a valid FK target. The renderer
   * surfaces the error message verbatim and the Owner can fall back
   * to deactivation in that case.
   *
   * @throws NotFoundError when no row exists for `id`.
   * @throws ConflictError when the user has at least one Order
   *   (Req 5.8).
   */
  public async delete(
    input: { id: string },
  ): Promise<Record<string, never>> {
    const id = validateId(input.id, 'id');

    const existing = await this.db.user.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundError('Staff member not found');
    }

    // Snapshot-safety check: refuse hard-delete when any Order
    // references this user as cashier. We intentionally only check
    // `Order.cashier_id` — `Order.cancelled_by` / `refunded_by` /
    // `Payment.confirmed_by` are also FKs to the user, but those
    // audit fields belong to Owners (the only role that can cancel
    // / refund / confirm payment in v1). A Staff user with zero
    // Orders cannot have any of those, so the cashier check is
    // sufficient and matches the requirement wording ("with existing
    // transactions").
    const orderCount = await this.db.order.count({
      where: { cashier_id: id },
    });
    if (orderCount > 0) {
      throw new ConflictError(
        'Cannot delete staff with existing transactions',
      );
    }

    await this.db.user.delete({ where: { id } });
    return {};
  }

  /**
   * List all Staff accounts (Req 5 — no specific list contract). The
   * design's table types this as `{ users: PublicUser[] }`, with no
   * filtering surface in v1. Returns rows ordered by `username` ASC
   * for stable rendering.
   *
   * Owner accounts are intentionally excluded — the Staff Management
   * page manages Staff, not Owners. v1 has exactly one Owner created
   * via the Initial_Setup_Flow, so listing Owners would only confuse
   * the user.
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public async list(
    _input: IpcRequest<'staff.list'>,
  ): Promise<IpcResponse<'staff.list'>> {
    const rows = await this.db.user.findMany({
      where: { role: Role.STAFF },
      orderBy: [{ username: 'asc' }],
      select: {
        id: true,
        username: true,
        display_name: true,
        role: true,
        active: true,
        created_at: true,
        updated_at: true,
      },
    });
    return { users: rows.map(mapUser) };
  }
}
