/**
 * Event_Service — CRUD for `CafeEvent` rows (Req 19; design §Service
 * Catalogue).
 *
 * Method surface mirrors the IPC channels in design §IPC Channel
 * Contracts:
 *
 *   - `create({ title, date, description? })`  → `event.create`
 *   - `update({ id, patch })`                  → `event.update`
 *   - `delete({ id })`                         → `event.delete`
 *   - `list({})`                               → `event.list`
 *
 * Role surface (Req 19.5, 19.6):
 *   - Writes (`create`, `update`, `delete`) are Owner-only. The
 *     `ROLE_MATRIX` entries in `src/main/ipc/guard.ts` enforce that
 *     at the IPC boundary; this service does not re-check the role
 *     because the router has already done so by the time the handler
 *     runs.
 *   - `list` is reachable by any authenticated session (Owner or
 *     Staff) so the Events page and the Dashboard's "Upcoming events"
 *     panel can both read it without divergent code paths.
 *
 * Validation rules (Req 19.1, 19.2, 19.3):
 *   - `title` is required, trimmed, 1..100 characters after trim.
 *     A whitespace-only title is rejected with the same "Title is
 *     required and must be 1 to 100 characters" message used by the
 *     Zod schema at the IPC boundary so the renderer can surface a
 *     single, deterministic inline error (Req 27.6, 27.7).
 *   - `date` is an `IsoDate` (`YYYY-MM-DD`). The service parses it
 *     into a `Date` at UTC midnight before persisting. An empty,
 *     malformed, or unparseable value is rejected with `VALIDATION`
 *     and `field: 'date'`.
 *   - `description` is optional. When provided it is trimmed; an
 *     empty trimmed string is stored as `NULL` so the Dashboard and
 *     Events page never have to special-case "empty string vs null".
 *     A non-empty trimmed value is bounded at 500 characters.
 *
 * Why we re-validate here even though Zod already ran:
 * --------------------------------------------------------------------
 * Req 29.3 / 29.4 require service-level totality — the service must
 * reject invalid inputs even when called directly (e.g. by tests, or
 * by another service in a future phase). The validation logic stays
 * in lock-step with the Zod schema in `src/main/ipc/schemas.ts`; the
 * shared message strings make the two surfaces interchangeable from
 * the renderer's point of view.
 *
 * `update` semantics:
 * --------------------------------------------------------------------
 * Each field in `patch` is independently optional. An empty patch
 * returns the existing row unchanged so the renderer can submit a
 * "no fields changed" save without a special case. `description` may
 * be set to `null` to clear the value; a trimmed empty string in the
 * patch is also treated as "clear" for parity with `create`.
 *
 * `list` ordering (Req 19.5):
 * --------------------------------------------------------------------
 * Returns every row ordered by `(date ASC, created_at ASC)`. The
 * Dashboard's "Upcoming events" panel is implemented in the dashboard
 * service (Req 19.4, 20.1) — `list` here returns the full list and
 * the dashboard slices off the relevant prefix.
 *
 * @see design.md §Service Catalogue, §IPC Channel Contracts
 * @see Requirements 19.1, 19.2, 19.3, 19.5, 19.6
 */
import type { PrismaClient } from '@prisma/client';

import type { CafeEvent } from '@shared/domain/types';
import type { IpcRequest, IpcResponse } from '@shared/ipc/contracts';

import { NotFoundError, ValidationError } from '../ipc/errors';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

/** Maximum allowed title length after trimming (Req 19.1, 19.2). */
const TITLE_MAX_LENGTH = 100;

/** Maximum allowed description length after trimming (Req 19.1, 19.3). */
const DESCRIPTION_MAX_LENGTH = 500;

/**
 * Strict `YYYY-MM-DD` matcher. We require a calendar-valid date —
 * the JS `Date` constructor would happily accept `2024-02-30` and
 * silently roll it forward, so a format match alone is not enough.
 * `isValidIsoDate` below combines this regex with a round-trip check.
 */
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** Shared error message for title validation (Req 19.2). */
const TITLE_REQUIRED_MESSAGE =
  'Title is required and must be 1 to 100 characters';

/* ------------------------------------------------------------------ */
/* Validation helpers                                                  */
/* ------------------------------------------------------------------ */

/**
 * Trim and length-check a `CafeEvent` title (Req 19.1, 19.2). Returns
 * the trimmed value on success.
 */
function validateTitle(input: unknown): string {
  if (typeof input !== 'string') {
    throw new ValidationError('title', TITLE_REQUIRED_MESSAGE);
  }
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    throw new ValidationError('title', TITLE_REQUIRED_MESSAGE);
  }
  if (trimmed.length > TITLE_MAX_LENGTH) {
    throw new ValidationError('title', TITLE_REQUIRED_MESSAGE);
  }
  return trimmed;
}

/**
 * Parse an `IsoDate` (`YYYY-MM-DD`) into a UTC midnight `Date`. A
 * format match alone is not enough — `new Date('2024-02-30')`
 * succeeds (and returns 2024-03-01) so we round-trip through
 * `toISOString().slice(0, 10)` to confirm calendar validity (Req
 * 19.3).
 */
function validateDate(input: unknown): Date {
  if (typeof input !== 'string' || !ISO_DATE_REGEX.test(input)) {
    throw new ValidationError('date', 'Date must be in YYYY-MM-DD format');
  }
  const parsed = new Date(`${input}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    throw new ValidationError('date', 'Date must be in YYYY-MM-DD format');
  }
  // Round-trip to detect rolled-over invalid calendar dates such as
  // 2024-02-30. `toISOString()` re-emits the canonical UTC date.
  if (parsed.toISOString().slice(0, 10) !== input) {
    throw new ValidationError('date', 'Date must be in YYYY-MM-DD format');
  }
  return parsed;
}

/**
 * Validate optional description. Returns `null` for `undefined`,
 * `null`, or a whitespace-only value so the database stores `NULL`
 * (Req 19.1).
 */
function validateDescription(input: unknown): string | null {
  if (input === undefined || input === null) return null;
  if (typeof input !== 'string') {
    throw new ValidationError(
      'description',
      'Description must be 500 characters or fewer',
    );
  }
  const trimmed = input.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > DESCRIPTION_MAX_LENGTH) {
    throw new ValidationError(
      'description',
      'Description must be 500 characters or fewer',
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

/** Shape returned by `prisma.cafeEvent.*`. */
interface CafeEventRow {
  id: string;
  title: string;
  date: Date;
  description: string | null;
  created_at: Date;
  updated_at: Date;
}

/**
 * Project a Prisma row to the renderer-facing `CafeEvent` shape. The
 * `date` column is stored as a UTC midnight `Date`; we serialise it
 * back to `YYYY-MM-DD` so it survives the IPC bridge as the
 * `IsoDate` brand (`src/shared/domain/types.ts`). `created_at` /
 * `updated_at` are full ISO-8601 timestamps.
 */
function mapEvent(row: CafeEventRow): CafeEvent {
  return {
    id: row.id,
    title: row.title,
    date: row.date.toISOString().slice(0, 10),
    description: row.description,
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
 * CRUD service for `CafeEvent`. Bound to the `event.*` IPC channels
 * in `registerServices`. Construction takes the PrismaClient
 * explicitly so tests can pass an isolated client pointed at a
 * temporary database file.
 */
export class EventService {
  public constructor(private readonly db: PrismaClient) {}

  /**
   * Create a new CafeEvent (Req 19.1). Validates inputs, persists
   * the row, and returns the renderer projection.
   *
   * @throws ValidationError when title / date / description is invalid.
   */
  public async create(
    input: IpcRequest<'event.create'>,
  ): Promise<IpcResponse<'event.create'>> {
    const title = validateTitle(input.title);
    const date = validateDate(input.date);
    const description = validateDescription(input.description);

    const row = await this.db.cafeEvent.create({
      data: { title, date, description },
    });
    return { event: mapEvent(row) };
  }

  /**
   * Update an existing CafeEvent. Each field in `patch` is
   * independently optional; an empty patch returns the row
   * unchanged so the renderer can submit a "no fields changed" save
   * without a special case.
   *
   * @throws NotFoundError when no row exists for `id`.
   * @throws ValidationError when a patched value fails validation.
   */
  public async update(
    input: IpcRequest<'event.update'>,
  ): Promise<IpcResponse<'event.update'>> {
    const id = validateId(input.id, 'id');

    const existing = await this.db.cafeEvent.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    const data: { title?: string; date?: Date; description?: string | null } =
      {};

    if (input.patch.title !== undefined) {
      data.title = validateTitle(input.patch.title);
    }
    if (input.patch.date !== undefined) {
      data.date = validateDate(input.patch.date);
    }
    if (input.patch.description !== undefined) {
      // `null` clears the value; an empty / whitespace-only string is
      // also treated as "clear" for parity with `create`.
      data.description =
        input.patch.description === null
          ? null
          : validateDescription(input.patch.description);
    }

    if (Object.keys(data).length === 0) {
      return { event: mapEvent(existing) };
    }

    const updated = await this.db.cafeEvent.update({
      where: { id },
      data,
    });
    return { event: mapEvent(updated) };
  }

  /**
   * Permanently delete a CafeEvent. Surfaces missing-row errors as
   * `NotFoundError` so the renderer can render an actionable inline
   * error.
   *
   * @throws NotFoundError when no row exists for `id` (`P2025`).
   */
  public async delete(
    input: IpcRequest<'event.delete'>,
  ): Promise<IpcResponse<'event.delete'>> {
    const id = validateId(input.id, 'id');

    try {
      await this.db.cafeEvent.delete({ where: { id } });
      return { id };
    } catch (err) {
      if (isPrismaErrorCode(err, 'P2025')) {
        throw new NotFoundError('Event not found');
      }
      throw err;
    }
  }

  /**
   * List every CafeEvent ordered by `(date ASC, created_at ASC)`
   * (Req 19.5). Returns an empty list when no events exist — the
   * renderer's role-aware empty state handles that case (Req 27.5).
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public async list(
    _input: IpcRequest<'event.list'>,
  ): Promise<IpcResponse<'event.list'>> {
    const rows = await this.db.cafeEvent.findMany({
      orderBy: [{ date: 'asc' }, { created_at: 'asc' }],
    });
    return { events: rows.map(mapEvent) };
  }
}
