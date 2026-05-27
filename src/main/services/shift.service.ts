/**
 * Shift_Service — CRUD for `Shift` rows with role-aware listing
 * (Req 18; design §Service Catalogue).
 *
 * Method surface mirrors the IPC channels in design §IPC Channel
 * Contracts:
 *
 *   - `create({ userId, date, startTime, endTime, note? })`
 *                                                  → `shift.create`
 *   - `update({ id, patch })`                      → `shift.update`
 *   - `delete({ id })`                             → `shift.delete`
 *   - `list({ scope, period }, session)`           → `shift.list`
 *
 * Role surface (Req 4.5, 18.1, 18.7, 18.8):
 *   - Writes (`create`, `update`, `delete`) are Owner-only. The
 *     `ROLE_MATRIX` entries in `src/main/ipc/guard.ts` enforce that
 *     at the IPC boundary; the writes here do not re-check the role.
 *   - `list` is reachable by any authenticated session (`ANY`) so
 *     the Shifts page (Owner) and the My Shift view (Staff) share
 *     the same channel. The service performs the actual scoping:
 *       - `scope: 'mine'` returns only rows where `user_id` equals
 *         the session's userId. Owners are allowed to use this
 *         scope too — it simply filters to their own user id (which
 *         is rare since Owners do not have shifts in v1, but it
 *         keeps the contract symmetric).
 *       - `scope: 'all'` requires an Owner session; a Staff session
 *         is rejected with `PermissionError` (Req 4.5).
 *
 * Validation rules (Req 18.1–18.4):
 *   - `userId` is required, must reference an existing `User` row
 *     whose `role` is `STAFF`. Missing, empty, unknown, or non-Staff
 *     ids are rejected with the unified "Invalid staff user" message.
 *   - `date` is an `IsoDate` (`YYYY-MM-DD`). The service parses it
 *     into a UTC-midnight `Date` before persisting and rejects
 *     calendar-invalid dates such as `2024-02-30` via a round-trip
 *     check (mirrors `event.service.ts`).
 *   - `startTime` / `endTime` are `HhMm` (`"HH:mm"` 24h). Both are
 *     required, both must match the strict regex, and the end time
 *     must be strictly greater than the start time. String compare
 *     suffices for `HH:mm` because the format is lexicographically
 *     sortable.
 *   - `note` is optional. When provided it is trimmed; an empty
 *     trimmed string is stored as `NULL` so the renderer never has
 *     to special-case "empty string vs null". A non-empty trimmed
 *     value is bounded at 200 characters.
 *
 * Why we re-validate here even though Zod will run at the IPC
 * boundary (in a later phase task wiring the real schemas):
 * --------------------------------------------------------------------
 * Req 29.3 / 29.4 require service-level totality — the service must
 * reject invalid inputs even when called directly (e.g. from tests
 * or another service). Both surfaces share message wording so the
 * renderer can render one inline error per field regardless of which
 * boundary fired.
 *
 * Period filtering (Req 18.7):
 * --------------------------------------------------------------------
 * `list` accepts a `PeriodInput` from the shared contract. For each
 * variant we compute an `[fromDate, toDate]` range of UTC midnight
 * `Date` values matching the calendar days of the period in the
 * local time zone (Property 29 boundaries). Because `Shift.date` is
 * stored at UTC midnight, the range can be applied directly with
 * `{ gte: fromDate, lte: toDate }`. The "Today" period — not part of
 * the spec's required period set for shifts (Req 18.7 only requires
 * `This Week`, `This Month`, `Custom Range`) — is supported anyway so
 * the channel can be reused by future surfaces without diverging.
 *
 * Ordering (Req 18.7, 18.8):
 * --------------------------------------------------------------------
 * `list` returns `(date ASC, start_time ASC)`. `start_time` is
 * stored as `"HH:mm"` strings, which sort lexicographically in the
 * same order as time-of-day, so the SQLite index on the column does
 * the right thing without a derived numeric column.
 *
 * @see design.md §Service Catalogue, §IPC Channel Contracts
 * @see Requirements 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 18.7, 18.8
 */
import type { PrismaClient } from '@prisma/client';

import { PeriodKind, Role } from '@shared/domain/enums';
import type { Shift, SessionInfo } from '@shared/domain/types';
import type { PeriodInput } from '@shared/ipc/contracts';
import type { IpcRequest, IpcResponse } from '@shared/ipc/contracts';

import {
  NotFoundError,
  PermissionError,
  ValidationError,
} from '../ipc/errors';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

/** Maximum allowed note length after trimming (Req 18.1). */
const NOTE_MAX_LENGTH = 200;

/** Strict `YYYY-MM-DD` matcher. Round-trip parse is in `validateDate`. */
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** Strict `HH:mm` matcher in 24h format (00:00..23:59). */
const HH_MM_REGEX = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

/**
 * Unified message for any rejection rooted in the staff-user check
 * (Req 18.4). The renderer surfaces this verbatim as the inline
 * error on the `userId` field.
 */
const INVALID_STAFF_USER_MESSAGE = 'Invalid staff user';

/** Unified message for any time / date parse rejection (Req 18.3). */
const TIME_FORMAT_MESSAGE = 'Time must be in HH:mm format';

/** Unified message for the end-after-start rejection (Req 18.2). */
const END_AFTER_START_MESSAGE = 'End time must be after start time';

/* ------------------------------------------------------------------ */
/* Validation helpers                                                  */
/* ------------------------------------------------------------------ */

/**
 * Parse an `IsoDate` (`YYYY-MM-DD`) into a UTC-midnight `Date`. A
 * format match alone is not enough — `new Date('2024-02-30')`
 * silently rolls forward, so we round-trip through
 * `toISOString().slice(0, 10)` to confirm calendar validity
 * (Req 18.3).
 */
function validateDate(input: unknown): Date {
  if (typeof input !== 'string' || !ISO_DATE_REGEX.test(input)) {
    throw new ValidationError('date', 'Date must be in YYYY-MM-DD format');
  }
  const parsed = new Date(`${input}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    throw new ValidationError('date', 'Date must be in YYYY-MM-DD format');
  }
  if (parsed.toISOString().slice(0, 10) !== input) {
    throw new ValidationError('date', 'Date must be in YYYY-MM-DD format');
  }
  return parsed;
}

/**
 * Validate an `HhMm` time string (`"HH:mm"` 24h). Returns the value
 * unchanged on success.
 */
function validateTime(input: unknown, field: string): string {
  if (typeof input !== 'string' || !HH_MM_REGEX.test(input)) {
    throw new ValidationError(field, TIME_FORMAT_MESSAGE);
  }
  return input;
}

/**
 * Confirm `endTime > startTime` (Req 18.2). The strings are already
 * known-valid `HH:mm` values so a lexicographic compare is exact.
 */
function ensureEndAfterStart(startTime: string, endTime: string): void {
  if (endTime <= startTime) {
    throw new ValidationError('endTime', END_AFTER_START_MESSAGE);
  }
}

/**
 * Validate optional note. Returns `null` for `undefined`, `null`,
 * or a whitespace-only value so the database stores `NULL`.
 */
function validateNote(input: unknown): string | null {
  if (input === undefined || input === null) return null;
  if (typeof input !== 'string') {
    throw new ValidationError(
      'note',
      `Note must be ${NOTE_MAX_LENGTH} characters or fewer`,
    );
  }
  const trimmed = input.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > NOTE_MAX_LENGTH) {
    throw new ValidationError(
      'note',
      `Note must be ${NOTE_MAX_LENGTH} characters or fewer`,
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

/**
 * Confirm `userId` references an existing `User` row whose role is
 * `STAFF` (Req 18.4). Missing, empty, unknown, or non-Staff values
 * are rejected with the unified "Invalid staff user" message on the
 * `userId` field so the renderer can render a single inline error.
 */
async function ensureStaffUser(
  db: PrismaClient,
  input: unknown,
): Promise<string> {
  if (typeof input !== 'string' || input.length === 0) {
    throw new ValidationError('userId', INVALID_STAFF_USER_MESSAGE);
  }
  const row = await db.user.findUnique({
    where: { id: input },
    select: { role: true },
  });
  if (!row || row.role !== Role.STAFF) {
    throw new ValidationError('userId', INVALID_STAFF_USER_MESSAGE);
  }
  return input;
}

/* ------------------------------------------------------------------ */
/* Period boundary helpers                                             */
/* ------------------------------------------------------------------ */

/**
 * Convert a calendar `Date` (read with local-time accessors) to its
 * UTC-midnight equivalent. Used to express local calendar days as
 * `Date` values that compare correctly against `Shift.date` (which
 * is stored at UTC midnight via `validateDate`).
 */
function toUtcMidnight(year: number, monthIndex: number, day: number): Date {
  return new Date(Date.UTC(year, monthIndex, day, 0, 0, 0, 0));
}

/**
 * Compute the inclusive `[from, to]` UTC-midnight `Date` range that
 * matches the calendar days of `period` in the local time zone
 * (Property 29). The returned range is suitable for direct use as a
 * Prisma `{ date: { gte: from, lte: to } }` filter against shifts
 * stored with UTC-midnight `date` values.
 *
 * Throws `ValidationError` for malformed custom ranges (missing
 * boundaries, calendar-invalid dates, `from > to`).
 */
function computeShiftPeriodRange(
  period: PeriodInput,
  now: Date = new Date(),
): { from: Date; to: Date } {
  if (period === null || typeof period !== 'object' || !('kind' in period)) {
    throw new ValidationError('period', 'Period is required');
  }

  switch (period.kind) {
    case PeriodKind.TODAY: {
      const y = now.getFullYear();
      const m = now.getMonth();
      const d = now.getDate();
      const day = toUtcMidnight(y, m, d);
      return { from: day, to: day };
    }

    case PeriodKind.THIS_WEEK: {
      // Property 29: "most recent Monday" through "following Sunday".
      // JS `getDay()` returns 0 for Sunday … 6 for Saturday; convert
      // so Monday = 0 … Sunday = 6.
      const dow = now.getDay();
      const daysSinceMonday = (dow + 6) % 7;
      const monday = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - daysSinceMonday,
      );
      const sunday = new Date(
        monday.getFullYear(),
        monday.getMonth(),
        monday.getDate() + 6,
      );
      return {
        from: toUtcMidnight(
          monday.getFullYear(),
          monday.getMonth(),
          monday.getDate(),
        ),
        to: toUtcMidnight(
          sunday.getFullYear(),
          sunday.getMonth(),
          sunday.getDate(),
        ),
      };
    }

    case PeriodKind.THIS_MONTH: {
      const y = now.getFullYear();
      const m = now.getMonth();
      // Day 0 of the next month is the last day of this month.
      const lastDay = new Date(y, m + 1, 0).getDate();
      return {
        from: toUtcMidnight(y, m, 1),
        to: toUtcMidnight(y, m, lastDay),
      };
    }

    case PeriodKind.CUSTOM: {
      const from = validateDate((period as { from?: unknown }).from);
      const to = validateDate((period as { to?: unknown }).to);
      if (from.getTime() > to.getTime()) {
        throw new ValidationError(
          'period',
          'Custom range start must be on or before end',
        );
      }
      return { from, to };
    }

    default: {
      // Unknown kind. The Zod schema (wired separately) is the
      // authoritative gate; this branch keeps the service total.
      throw new ValidationError('period', 'Period is required');
    }
  }
}

/* ------------------------------------------------------------------ */
/* Row → projection                                                    */
/* ------------------------------------------------------------------ */

/** Shape returned by `prisma.shift.*`. */
interface ShiftRow {
  id: string;
  user_id: string;
  date: Date;
  start_time: string;
  end_time: string;
  note: string | null;
  created_at: Date;
  updated_at: Date;
}

/**
 * Project a Prisma row to the renderer-facing `Shift` shape. The
 * `date` column is stored as a UTC-midnight `Date`; we serialise it
 * back to `YYYY-MM-DD` so it survives the IPC bridge as `IsoDate`.
 */
function mapShift(row: ShiftRow): Shift {
  return {
    id: row.id,
    userId: row.user_id,
    date: row.date.toISOString().slice(0, 10),
    startTime: row.start_time,
    endTime: row.end_time,
    note: row.note,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

/** Returns true when `err` looks like a Prisma error with `code === target`. */
function isPrismaErrorCode(err: unknown, target: string): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === target
  );
}

/* ------------------------------------------------------------------ */
/* Service                                                             */
/* ------------------------------------------------------------------ */

/**
 * CRUD service for `Shift` with role-aware listing. Bound to the
 * `shift.*` IPC channels in `registerServices`.
 */
export class ShiftService {
  public constructor(private readonly db: PrismaClient) {}

  /**
   * Create a new Shift (Req 18.1). Validates inputs, persists the
   * row, and returns the renderer projection.
   *
   * @throws ValidationError when any field fails validation, or when
   *   `userId` does not reference an active Staff user (Req 18.2,
   *   18.3, 18.4).
   */
  public async create(
    input: IpcRequest<'shift.create'>,
  ): Promise<IpcResponse<'shift.create'>> {
    const userId = await ensureStaffUser(this.db, input.userId);
    const date = validateDate(input.date);
    const startTime = validateTime(input.startTime, 'startTime');
    const endTime = validateTime(input.endTime, 'endTime');
    ensureEndAfterStart(startTime, endTime);
    const note = validateNote(input.note);

    const row = await this.db.shift.create({
      data: {
        user_id: userId,
        date,
        start_time: startTime,
        end_time: endTime,
        note,
      },
    });
    return { shift: mapShift(row) };
  }

  /**
   * Update an existing Shift (Req 18.5). Each field in `patch` is
   * independently optional; an empty patch returns the row unchanged
   * so the renderer can submit a "no fields changed" save without a
   * special case.
   *
   * Cross-field validation: when `patch` changes only one of
   * `startTime` / `endTime`, the end-after-start check is performed
   * against the *other* side from the existing row (Req 18.2). The
   * same applies when both are patched together.
   *
   * @throws NotFoundError when no row exists for `id`.
   * @throws ValidationError when a patched value fails validation
   *   (including the end-after-start check across the merged state)
   *   or when a new `userId` is not a Staff user (Req 18.4).
   */
  public async update(
    input: IpcRequest<'shift.update'>,
  ): Promise<IpcResponse<'shift.update'>> {
    const id = validateId(input.id, 'id');

    const existing = await this.db.shift.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Shift not found');
    }

    const data: {
      user_id?: string;
      date?: Date;
      start_time?: string;
      end_time?: string;
      note?: string | null;
    } = {};

    if (input.patch.userId !== undefined) {
      data.user_id = await ensureStaffUser(this.db, input.patch.userId);
    }
    if (input.patch.date !== undefined) {
      data.date = validateDate(input.patch.date);
    }
    if (input.patch.startTime !== undefined) {
      data.start_time = validateTime(input.patch.startTime, 'startTime');
    }
    if (input.patch.endTime !== undefined) {
      data.end_time = validateTime(input.patch.endTime, 'endTime');
    }
    if (input.patch.note !== undefined) {
      // `null` clears the value; an empty / whitespace-only string
      // is also treated as "clear" for parity with `create`.
      data.note =
        input.patch.note === null
          ? null
          : validateNote(input.patch.note);
    }

    // Re-check end-after-start against the merged state when either
    // boundary was touched (Req 18.2).
    if (data.start_time !== undefined || data.end_time !== undefined) {
      const merged = {
        startTime: data.start_time ?? existing.start_time,
        endTime: data.end_time ?? existing.end_time,
      };
      ensureEndAfterStart(merged.startTime, merged.endTime);
    }

    if (Object.keys(data).length === 0) {
      return { shift: mapShift(existing) };
    }

    const updated = await this.db.shift.update({
      where: { id },
      data,
    });
    return { shift: mapShift(updated) };
  }

  /**
   * Permanently delete a Shift (Req 18.6). Surfaces missing-row
   * errors as `NotFoundError` so the renderer can render an
   * actionable inline error.
   *
   * @throws NotFoundError when no row exists for `id` (`P2025`).
   */
  public async delete(
    input: IpcRequest<'shift.delete'>,
  ): Promise<IpcResponse<'shift.delete'>> {
    const id = validateId(input.id, 'id');

    try {
      await this.db.shift.delete({ where: { id } });
      return { id };
    } catch (err) {
      if (isPrismaErrorCode(err, 'P2025')) {
        throw new NotFoundError('Shift not found');
      }
      throw err;
    }
  }

  /**
   * List Shifts within a period, scoped by role (Req 18.7, 18.8).
   *
   *   - `scope: 'mine'` filters to the active session's userId.
   *     Anonymous callers (no session) are rejected with
   *     `PermissionError` because there is no valid scope target.
   *   - `scope: 'all'` requires an Owner session; non-Owner
   *     sessions are rejected with `PermissionError`.
   *
   * Ordered by `(date ASC, start_time ASC)`. Returns an empty list
   * when no shifts match — the renderer's empty state handles that
   * case (Req 27.4).
   *
   * @throws PermissionError when the requested scope is not allowed
   *   for the active session (Req 4.5, 18.8).
   * @throws ValidationError when `period` is missing or malformed.
   */
  public async list(
    input: IpcRequest<'shift.list'>,
    session: SessionInfo | null,
  ): Promise<IpcResponse<'shift.list'>> {
    const where: { user_id?: string; date?: { gte: Date; lte: Date } } = {};

    if (input.scope === 'mine') {
      if (!session) {
        // Anonymous caller cannot resolve "mine"; the role guard
        // allows `ANY` here so we stop the request at the service.
        throw new PermissionError();
      }
      where.user_id = session.userId;
    } else if (input.scope === 'all') {
      if (session?.role !== Role.OWNER) {
        // Staff requesting `scope: 'all'` is the canonical RBAC
        // case for Req 4.5; anonymous callers land here too.
        throw new PermissionError();
      }
    } else {
      // Defensive — the Zod schema is authoritative, but the
      // service stays total even when invoked directly.
      throw new ValidationError(
        'scope',
        "Scope must be 'mine' or 'all'",
      );
    }

    const range = computeShiftPeriodRange(input.period);
    where.date = { gte: range.from, lte: range.to };

    const rows = await this.db.shift.findMany({
      where,
      orderBy: [{ date: 'asc' }, { start_time: 'asc' }],
    });
    return { shifts: rows.map(mapShift) };
  }
}
