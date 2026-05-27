/**
 * Category_Service — Owner-only CRUD for MenuCategory rows
 * (Req 6.1, 6.2; design §Service Catalogue).
 *
 * Method surface mirrors the IPC channels in design §IPC Channel
 * Contracts:
 *
 *   - `create({ name, sortOrder? })`        → `category.create`
 *   - `update({ id, patch })`               → `category.update`
 *   - `delete({ id })`                      → `category.delete`
 *   - `list()`                              → `category.list`
 *
 * Validation rules from Req 6.1 / 6.2:
 *   - `name` is required, trimmed, 1..50 characters after trim.
 *   - Names are unique compared **case-insensitively** at the
 *     application layer.
 *   - `sortOrder` is a non-negative integer; defaults to 0 on create.
 *
 * Case-insensitivity note (design §Data Models):
 * --------------------------------------------------------------------
 * The design originally proposed using
 *
 *   findFirst({ where: { name: { equals, mode: 'insensitive' } } })
 *
 * to detect duplicate names. That filter only exists on Prisma's
 * Postgres provider; on SQLite (Prisma 5.22) it raises
 * `PrismaClientValidationError` because the schema engine does not
 * generate an `insensitive` filter for string fields. We therefore
 * implement uniqueness checks in JS: read the candidate rows and
 * compare with `String.prototype.toLowerCase()`. A cafe will have at
 * most a few dozen categories, so the linear scan is negligible
 * compared to the round-trip cost of the query itself.
 *
 * If the table ever grows past a few thousand rows the comparison can
 * be moved into a `prisma.$queryRaw` call that uses SQLite's
 * `LOWER()` function with an index on `LOWER(name)`. We pre-emptively
 * wrap the check in `ensureUniqueName` so that change is local.
 *
 * Foreign-key behaviour for `delete`:
 * --------------------------------------------------------------------
 * `MenuItem.category_id` references `MenuCategory.id` with the
 * default referential action (RESTRICT in SQLite, surfaced by Prisma
 * as `P2003 — Foreign key constraint failed`). Req 6.5 ("cannot
 * delete menu used in past transactions") is about MenuItems, not
 * categories — but a category that still has menu items pointing at
 * it cannot be deleted either. We surface that as a `CONFLICT`
 * envelope with a clear message so the renderer can render the right
 * inline error.
 *
 * @see design.md §Service Catalogue, §Data Models, §IPC Channel Contracts
 * @see Requirements 6.1, 6.2
 */
import type { PrismaClient } from '@prisma/client';

import type {
  IpcRequest,
  IpcResponse,
} from '@shared/ipc/contracts';
import type { MenuCategory } from '@shared/domain/types';

import { ConflictError, NotFoundError, ValidationError } from '../ipc/errors';

/* ------------------------------------------------------------------ */
/* Validation helpers                                                  */
/* ------------------------------------------------------------------ */

/** Maximum allowed name length after trimming (Req 6.1, 6.2). */
const NAME_MAX_LENGTH = 50;

/**
 * Throws `ValidationError` when `input` is not a string between 1 and
 * 50 characters after `String.prototype.trim()`. Returns the trimmed
 * value on success so the caller can pass it directly to Prisma.
 *
 * The Zod schema in `src/main/ipc/schemas.ts` performs the same check
 * at the IPC boundary (Req 29.1, 29.2). Re-validating here is the
 * service-level totality required by Req 29.3 / 29.4 — the service
 * must not assume an upstream caller already validated.
 */
function validateName(input: unknown): string {
  if (typeof input !== 'string') {
    throw new ValidationError('name', 'Name is required');
  }
  const trimmed = input.trim();
  if (trimmed.length < 1) {
    throw new ValidationError('name', 'Name is required');
  }
  if (trimmed.length > NAME_MAX_LENGTH) {
    throw new ValidationError(
      'name',
      `Name must be ${NAME_MAX_LENGTH} characters or fewer`,
    );
  }
  return trimmed;
}

/**
 * Validates an optional `sortOrder` (non-negative integer). Returns
 * `0` when `undefined` so callers can use the result as the default
 * for `create`. Returning `0` on create matches the Prisma schema's
 * `sort_order Int @default(0)`.
 */
function validateSortOrder(input: unknown): number {
  if (input === undefined) return 0;
  if (
    typeof input !== 'number' ||
    !Number.isInteger(input) ||
    input < 0
  ) {
    throw new ValidationError(
      'sortOrder',
      'Sort order must be a non-negative integer',
    );
  }
  return input;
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
/* Row → projection                                                    */
/* ------------------------------------------------------------------ */

/**
 * Shape returned by `prisma.menuCategory.*`. Prisma uses the schema
 * field names verbatim, so the row carries snake_case columns even
 * though the renderer-facing `MenuCategory` type uses camelCase.
 */
interface MenuCategoryRow {
  id: string;
  name: string;
  sort_order: number;
  created_at: Date;
  updated_at: Date;
}

/**
 * Project a Prisma row to the renderer-facing `MenuCategory` shape
 * (`src/shared/domain/types.ts`). Date columns are serialised to
 * ISO-8601 strings so they survive the IPC bridge unchanged
 * (design §Domain Types).
 */
function mapCategory(row: MenuCategoryRow): MenuCategory {
  return {
    id: row.id,
    name: row.name,
    sortOrder: row.sort_order,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

/* ------------------------------------------------------------------ */
/* Case-insensitive uniqueness check                                   */
/* ------------------------------------------------------------------ */

/**
 * Throws `ConflictError` when another `MenuCategory` row already has
 * a `name` that matches `candidate` case-insensitively. `excludeId`
 * suppresses the match against a single row so `update` can keep a
 * row's name even when only the casing changes.
 *
 * Implemented as a `findMany` + JS scan because Prisma's SQLite
 * provider does not support `mode: 'insensitive'` filters (see file
 * docstring). The select list is limited to `id` + `name` so the
 * payload stays small even if the table grows.
 */
async function ensureUniqueName(
  db: PrismaClient,
  candidate: string,
  excludeId: string | undefined,
): Promise<void> {
  const rows = await db.menuCategory.findMany({
    select: { id: true, name: true },
  });
  const normalized = candidate.toLowerCase();
  for (const row of rows) {
    if (excludeId !== undefined && row.id === excludeId) continue;
    if (row.name.toLowerCase() === normalized) {
      throw new ConflictError('Category name already exists', 'name');
    }
  }
}

/* ------------------------------------------------------------------ */
/* Service                                                             */
/* ------------------------------------------------------------------ */

/**
 * Owner-only CRUD service for `MenuCategory`. Bound to the
 * `category.*` IPC channels in `registerServices`.
 *
 * Construction takes the PrismaClient explicitly so tests can pass an
 * isolated client pointed at a temporary database file (the
 * `Database_Service.init()` integration tests do exactly this for the
 * database service itself).
 */
export class CategoryService {
  public constructor(private readonly db: PrismaClient) {}

  /**
   * Create a new MenuCategory. Validates the input, ensures the name
   * does not collide with any existing category compared
   * case-insensitively, and returns the persisted row projected to
   * the renderer-facing `MenuCategory` shape.
   *
   * @throws ValidationError when `name` or `sortOrder` is invalid.
   * @throws ConflictError when the case-insensitive name is taken.
   */
  public async create(
    input: IpcRequest<'category.create'>,
  ): Promise<IpcResponse<'category.create'>> {
    const name = validateName(input.name);
    const sortOrder = validateSortOrder(input.sortOrder);

    await ensureUniqueName(this.db, name, undefined);

    const row = await this.db.menuCategory.create({
      data: { name, sort_order: sortOrder },
    });
    return { category: mapCategory(row) };
  }

  /**
   * Update an existing MenuCategory. Only the fields present in
   * `patch` are touched; an empty patch returns the row unchanged so
   * callers can use the same handler for "did the user submit any
   * change" checks without an extra read.
   *
   * @throws NotFoundError when no row exists for `id`.
   * @throws ValidationError when a patched value fails validation.
   * @throws ConflictError when a new name collides with another
   *   row's name case-insensitively. Same-row casing changes are
   *   allowed (e.g. `"Coffee"` → `"COFFEE"` on the same row).
   */
  public async update(
    input: IpcRequest<'category.update'>,
  ): Promise<IpcResponse<'category.update'>> {
    const existing = await this.db.menuCategory.findUnique({
      where: { id: input.id },
    });
    if (!existing) {
      throw new NotFoundError('Category not found');
    }

    // Build the Prisma `data` payload incrementally so absent fields
    // remain absent (Prisma treats `undefined` as "do not update" but
    // we keep it tidy by omitting keys outright).
    const data: { name?: string; sort_order?: number } = {};

    if (input.patch.name !== undefined) {
      const name = validateName(input.patch.name);
      // Skip the uniqueness round-trip if the new name only differs
      // in casing from the row's current name — that case is by
      // definition unique with respect to the rest of the table
      // (otherwise the old row would already have been a duplicate).
      if (existing.name.toLowerCase() !== name.toLowerCase()) {
        await ensureUniqueName(this.db, name, input.id);
      }
      data.name = name;
    }

    if (input.patch.sortOrder !== undefined) {
      data.sort_order = validateSortOrder(input.patch.sortOrder);
    }

    if (Object.keys(data).length === 0) {
      // No-op patch — return the existing projection.
      return { category: mapCategory(existing) };
    }

    const updated = await this.db.menuCategory.update({
      where: { id: input.id },
      data,
    });
    return { category: mapCategory(updated) };
  }

  /**
   * Permanently delete a MenuCategory. Surfaces FK violations
   * (categories with menu items pointing at them) as `CONFLICT` so
   * the renderer can render an actionable inline error.
   *
   * @throws NotFoundError when no row exists for `id` (`P2025`).
   * @throws ConflictError when the category still has menu items
   *   (`P2003`, FK constraint failed on `menu_items.category_id`).
   */
  public async delete(
    input: IpcRequest<'category.delete'>,
  ): Promise<IpcResponse<'category.delete'>> {
    try {
      await this.db.menuCategory.delete({ where: { id: input.id } });
      return { id: input.id };
    } catch (err) {
      if (isPrismaErrorCode(err, 'P2025')) {
        throw new NotFoundError('Category not found');
      }
      if (isPrismaErrorCode(err, 'P2003')) {
        throw new ConflictError('Cannot delete category with menu items');
      }
      throw err;
    }
  }

  /**
   * List every MenuCategory ordered by `sort_order` ascending, then
   * by `name` ascending as a tie-breaker (design §Service
   * Catalogue). Returns an empty list when no categories exist —
   * the renderer's role-aware empty state handles that case
   * (Req 27.1).
   */
  public async list(): Promise<IpcResponse<'category.list'>> {
    const rows = await this.db.menuCategory.findMany({
      orderBy: [{ sort_order: 'asc' }, { name: 'asc' }],
    });
    return { categories: rows.map(mapCategory) };
  }
}
