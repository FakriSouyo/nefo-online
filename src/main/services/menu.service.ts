/**
 * Menu_Service — Owner-only CRUD for `MenuItem` rows with snapshot-safe
 * deletion semantics and image storage inside `userData`
 * (Req 6.3–6.11; design §Service Catalogue, §Path-Traversal Protection).
 *
 * Method surface mirrors the IPC channels in design §IPC Channel
 * Contracts:
 *
 *   - `createMenu({ name, price, categoryId, imageBytes?, imageMimeType? })`
 *                                                  → `menu.create`
 *   - `updateMenu({ id, patch })`                  → `menu.update`
 *   - `deactivateMenu({ id })` (called via `delete` with `mode:'deactivate'`)
 *                                                  → part of `menu.delete`
 *   - `deleteMenu({ id })` (hard-delete)           → part of `menu.delete`
 *   - `listMenus({ categoryId?, search?, includeInactive? })`
 *                                                  → `menu.list`
 *
 * Validation rules (Req 6.3, 6.4, 6.5, 6.9, 6.10):
 *   - `name` required, trimmed, 1..80 characters after trim.
 *   - `price` is a money string in `[0, 999_999_999.99]`.
 *   - `categoryId` references an existing `MenuCategory.id`.
 *   - Optional image upload: JPEG or PNG, ≤ 5 MB. Validation matches
 *     the magic-number sniff in `pathGuard.sniffImageMimeType`; the
 *     declared MIME must match the sniffed type. The file is written
 *     inside `userData/images/menu` and the persisted `image_path` is
 *     a forward-slash relative path under `userData`.
 *
 * Snapshot-safe deletion (Req 6.7, 6.8, 9.5):
 *   - Hard-delete is rejected when at least one `OrderItem` references
 *     the MenuItem (i.e. the `MenuItem` has been used in a past sale).
 *     This is the application-layer enforcement of Property 6
 *     ("Order_Item snapshot immutability") — `OrderItem` rows already
 *     carry `menu_name_snapshot` / `price_snapshot`, but allowing the
 *     MenuItem to be deleted would also delete the FK target the
 *     report layer relies on for navigation.
 *   - Deactivation is always allowed and merely flips `active` to
 *     `false`; subsequent menu listings exclude inactive rows
 *     (Req 6.6, 6.11).
 *
 * @see design.md §Service Catalogue, §Path-Traversal Protection,
 *      §Property 6
 * @see Requirements 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 6.10, 6.11
 */
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { PrismaClient } from '@prisma/client';

import type {
  IpcRequest,
  IpcResponse,
} from '@shared/ipc/contracts';
import type { MenuItem } from '@shared/domain/types';
import { compareMoney, MAX_MONEY_STRING, parseMoneyString } from '@shared/domain/money';

import {
  ConflictError,
  IoError,
  NotFoundError,
  ValidationError,
} from '../ipc/errors';
import { getMenuImagesDir, getUserDataDir } from '../db/paths';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  ensureInsideRoot,
  extensionForMimeType,
  MAX_IMAGE_BYTES,
  sniffImageMimeType,
  type AllowedImageMimeType,
} from '../security/pathGuard';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

/** Maximum allowed name length after trimming (Req 6.3, 6.4). */
const NAME_MAX_LENGTH = 80;

/* ------------------------------------------------------------------ */
/* Validation helpers                                                  */
/* ------------------------------------------------------------------ */

/**
 * Validate a menu item name. Service-level totality (Req 29.3, 29.4)
 * mirrors the Zod schema at the IPC boundary.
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
 * Validate a price money string. Returns the canonical string value on
 * success; throws `ValidationError('price', …)` on failure.
 *
 * The error message matches Req 6.5 verbatim so the renderer can
 * surface it as an inline error.
 */
function validatePrice(input: unknown): string {
  if (typeof input !== 'string' || input.length === 0) {
    throw new ValidationError(
      'price',
      `Price must be between 0 and ${MAX_MONEY_STRING}`,
    );
  }
  // Re-use the money helper for the canonical format check.
  // Negative values are rejected by the regex (no leading `-`).
  // We must also reject empty / whitespace strings.
  if (!/^(?:0|[1-9][0-9]*)(?:\.[0-9]{1,2})?$/.test(input)) {
    throw new ValidationError(
      'price',
      `Price must be between 0 and ${MAX_MONEY_STRING}`,
    );
  }
  if (compareMoney(input, MAX_MONEY_STRING) > 0) {
    throw new ValidationError(
      'price',
      `Price must be between 0 and ${MAX_MONEY_STRING}`,
    );
  }
  return input;
}

/** Validate a non-empty cuid-shaped id. */
function validateId(input: unknown, field: string): string {
  if (typeof input !== 'string' || input.length === 0) {
    throw new ValidationError(field, `${field} is required`);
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
/* Image upload                                                        */
/* ------------------------------------------------------------------ */

/**
 * Persist an uploaded image inside `userData/images/menu` and return
 * the forward-slash relative path under `userData` (Req 6.9, 23.6,
 * design §Path-Traversal Protection).
 *
 * Validation order (matches Req 6.10):
 *   1. Bytes ≤ 5 MB.
 *   2. Magic-number sniff produces JPEG or PNG.
 *   3. Declared MIME type matches the sniffed value.
 *
 * On success, generates a random filename (`<uuid>.<ext>`), writes the
 * bytes inside the menu image directory using `pathGuard.ensureInsideRoot`
 * to defend against rogue path injection, and returns the relative path.
 *
 * Throws `ValidationError('image', …)` for invalid bytes/MIME and
 * `IoError` when the underlying write fails.
 */
function persistImage(
  bytes: Uint8Array,
  declaredMime: AllowedImageMimeType,
): string {
  if (bytes.byteLength > MAX_IMAGE_BYTES) {
    throw new ValidationError('image', 'Invalid image format or size');
  }
  const sniffed = sniffImageMimeType(bytes);
  if (sniffed === undefined) {
    throw new ValidationError('image', 'Invalid image format or size');
  }
  if (sniffed !== declaredMime) {
    throw new ValidationError('image', 'Invalid image format or size');
  }
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(declaredMime)) {
    // Defensive — Zod already restricts to the allowed list.
    throw new ValidationError('image', 'Invalid image format or size');
  }

  const root = getUserDataDir();
  const imagesDir = getMenuImagesDir();
  fs.mkdirSync(imagesDir, { recursive: true });

  const filename = `${randomUUID()}${extensionForMimeType(sniffed)}`;
  const targetPath = path.join(imagesDir, filename);

  // Run the candidate path through `ensureInsideRoot` to confirm it
  // truly lives under `userData` even if a future refactor of
  // `getMenuImagesDir` accidentally points elsewhere.
  const guarded = ensureInsideRoot(root, targetPath);

  try {
    fs.writeFileSync(guarded.absolutePath, bytes);
  } catch (err) {
    throw new IoError(
      `Failed to write menu image: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
  return guarded.relativePath;
}

/**
 * Best-effort delete of a previously persisted image. Errors are
 * swallowed because failing to remove a now-orphaned image must not
 * roll back the database mutation that just succeeded (the image
 * becomes garbage to be cleaned up by a future maintenance pass; the
 * canonical state lives in the database).
 */
function tryRemoveImage(relativePath: string | null): void {
  if (!relativePath) return;
  try {
    const absolute = path.join(getUserDataDir(), relativePath);
    // Run through ensureInsideRoot so a malicious legacy row cannot
    // make us delete an arbitrary file.
    const guarded = ensureInsideRoot(getUserDataDir(), absolute);
    fs.rmSync(guarded.absolutePath, { force: true });
  } catch {
    // Intentional swallow — see method docstring.
  }
}

/* ------------------------------------------------------------------ */
/* Row → projection                                                    */
/* ------------------------------------------------------------------ */

interface MenuItemRow {
  id: string;
  name: string;
  price: { toString(): string };
  category_id: string;
  image_path: string | null;
  active: boolean;
  created_at: Date;
  updated_at: Date;
}

/**
 * Project a Prisma row to the renderer-facing `MenuItem` shape. The
 * Prisma `Decimal` runtime exposes `toString()` returning the canonical
 * decimal string used as a `MoneyString` across the IPC boundary.
 *
 * `Decimal.toString()` may produce a trailing zero ("3.5"), no
 * fractional component ("3"), or two-digit fractions ("3.50") depending
 * on the input we wrote. We funnel through `parseMoneyString` to
 * confirm the value is in range and to brand it; values written by
 * `createMenu` / `updateMenu` always pass the same regex so this is a
 * defensive no-op for new rows.
 */
function mapMenu(row: MenuItemRow): MenuItem {
  return {
    id: row.id,
    name: row.name,
    price: parseMoneyString(row.price.toString()),
    categoryId: row.category_id,
    imagePath: row.image_path,
    active: row.active,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

/* ------------------------------------------------------------------ */
/* Service                                                             */
/* ------------------------------------------------------------------ */

/**
 * Owner-only CRUD service for `MenuItem`. Bound to the `menu.*` IPC
 * channels in `registerServices`.
 */
export class MenuService {
  public constructor(private readonly db: PrismaClient) {}

  /**
   * Create a new MenuItem. Validates the inputs, ensures the category
   * exists, optionally writes an uploaded image to disk, then persists
   * the row. Returns the renderer projection.
   *
   * @throws ValidationError when name/price/image is invalid.
   * @throws NotFoundError   when `categoryId` does not match a row.
   * @throws IoError         when the image write fails.
   */
  public async createMenu(
    input: IpcRequest<'menu.create'>,
  ): Promise<IpcResponse<'menu.create'>> {
    const name = validateName(input.name);
    const price = validatePrice(input.price);
    const categoryId = validateId(input.categoryId, 'categoryId');

    // Validate the category exists before writing any image bytes so
    // a bad request never produces an orphaned image file.
    const category = await this.db.menuCategory.findUnique({
      where: { id: categoryId },
      select: { id: true },
    });
    if (!category) {
      throw new ValidationError('categoryId', 'Category not found');
    }

    let imagePath: string | null = null;
    if (input.imageBytes !== undefined) {
      const mime = input.imageMimeType;
      if (mime === undefined) {
        throw new ValidationError(
          'imageMimeType',
          'Invalid image format or size',
        );
      }
      imagePath = persistImage(input.imageBytes, mime);
    }

    try {
      const row = await this.db.menuItem.create({
        data: {
          name,
          price,
          category_id: categoryId,
          image_path: imagePath,
        },
      });
      return { menu: mapMenu(row) };
    } catch (err) {
      // Clean up any image we just wrote if the DB insert fails so we
      // never leave a half-created entity behind.
      if (imagePath) tryRemoveImage(imagePath);
      throw err;
    }
  }

  /**
   * Update an existing MenuItem. Each field in `patch` is independently
   * optional; an empty patch returns the row unchanged so the renderer
   * can submit a "no changes" save without an extra round-trip.
   *
   * Image semantics:
   *   - `imageBytes` + `imageMimeType` → replace the image. Old image
   *     file is best-effort removed after the row update succeeds.
   *   - `imagePath: null`              → clear the association and
   *     remove the old image file.
   *   - both omitted                   → image untouched.
   *
   * @throws NotFoundError   when no row exists for `id`.
   * @throws ValidationError when a patched value is invalid (name,
   *   price, image MIME, missing category).
   * @throws IoError         when an image write fails.
   */
  public async updateMenu(
    input: IpcRequest<'menu.update'>,
  ): Promise<IpcResponse<'menu.update'>> {
    const id = validateId(input.id, 'id');

    const existing = await this.db.menuItem.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Menu item not found');
    }

    const data: {
      name?: string;
      price?: string;
      category_id?: string;
      image_path?: string | null;
      active?: boolean;
    } = {};

    if (input.patch.name !== undefined) {
      data.name = validateName(input.patch.name);
    }
    if (input.patch.price !== undefined) {
      data.price = validatePrice(input.patch.price);
    }
    if (input.patch.categoryId !== undefined) {
      const categoryId = validateId(input.patch.categoryId, 'categoryId');
      const category = await this.db.menuCategory.findUnique({
        where: { id: categoryId },
        select: { id: true },
      });
      if (!category) {
        throw new ValidationError('categoryId', 'Category not found');
      }
      data.category_id = categoryId;
    }
    if (input.patch.active !== undefined) {
      if (typeof input.patch.active !== 'boolean') {
        throw new ValidationError('active', 'Active must be a boolean');
      }
      data.active = input.patch.active;
    }

    // Image handling. Either upload new bytes, or clear the path. The
    // two branches are mutually exclusive — Zod enforces this at the
    // IPC boundary, but the service double-checks defensively.
    let newImagePath: string | null | undefined;
    if (input.patch.imageBytes !== undefined) {
      if (input.patch.imagePath !== undefined) {
        throw new ValidationError(
          'image',
          'Cannot upload bytes and clear image at the same time',
        );
      }
      const mime = input.patch.imageMimeType;
      if (mime === undefined) {
        throw new ValidationError(
          'imageMimeType',
          'Invalid image format or size',
        );
      }
      newImagePath = persistImage(input.patch.imageBytes, mime);
      data.image_path = newImagePath;
    } else if (input.patch.imagePath === null) {
      newImagePath = null;
      data.image_path = null;
    }

    if (Object.keys(data).length === 0) {
      return { menu: mapMenu(existing) };
    }

    try {
      const updated = await this.db.menuItem.update({
        where: { id },
        data,
      });
      // Best-effort cleanup of the previous image when we just
      // replaced or cleared it.
      if (newImagePath !== undefined && existing.image_path) {
        tryRemoveImage(existing.image_path);
      }
      return { menu: mapMenu(updated) };
    } catch (err) {
      if (newImagePath) tryRemoveImage(newImagePath);
      throw err;
    }
  }

  /**
   * Deactivate a MenuItem (Req 6.6). Sets `active = false`; the row
   * remains in the database so historical sales continue to resolve
   * the FK on `OrderItem.menu_item_id`. Always succeeds when the row
   * exists, regardless of past sales.
   *
   * @throws NotFoundError when no row exists for `id`.
   */
  public async deactivateMenu(input: { id: string }): Promise<{ id: string }> {
    const id = validateId(input.id, 'id');

    try {
      await this.db.menuItem.update({
        where: { id },
        data: { active: false },
      });
      return { id };
    } catch (err) {
      if (isPrismaErrorCode(err, 'P2025')) {
        throw new NotFoundError('Menu item not found');
      }
      throw err;
    }
  }

  /**
   * Hard-delete a MenuItem (Req 6.7, 6.8). Rejects with `CONFLICT` when
   * at least one `OrderItem` references the MenuItem so the historical
   * sale can keep its FK target intact (snapshot-safe deletion,
   * Property 6). The caller should fall back to deactivation in that
   * case — the renderer surfaces the error message verbatim.
   *
   * @throws NotFoundError when no row exists for `id`.
   * @throws ConflictError when the MenuItem still has order items.
   */
  public async deleteMenu(input: { id: string }): Promise<{ id: string }> {
    const id = validateId(input.id, 'id');

    const existing = await this.db.menuItem.findUnique({
      where: { id },
      select: { id: true, image_path: true },
    });
    if (!existing) {
      throw new NotFoundError('Menu item not found');
    }

    // Snapshot-safety check: refuse hard-delete when any OrderItem
    // references this MenuItem. We avoid `count` on the raw FK column
    // because it does not have a supporting index in the property
    // direction; we already have an index on `menu_item_id` for this
    // exact lookup.
    const orderItemCount = await this.db.orderItem.count({
      where: { menu_item_id: id },
    });
    if (orderItemCount > 0) {
      throw new ConflictError('Cannot delete menu used in past transactions');
    }

    try {
      await this.db.menuItem.delete({ where: { id } });
    } catch (err) {
      if (isPrismaErrorCode(err, 'P2025')) {
        throw new NotFoundError('Menu item not found');
      }
      // P2003 should never fire because of the count check above, but
      // surface it as CONFLICT defensively in case of a race.
      if (isPrismaErrorCode(err, 'P2003')) {
        throw new ConflictError('Cannot delete menu used in past transactions');
      }
      throw err;
    }

    // Best-effort cleanup of the image after the row is gone.
    tryRemoveImage(existing.image_path);
    return { id };
  }

  /**
   * Combined channel handler for `menu.delete`. Routes to either
   * `deactivateMenu` (default for `mode:'deactivate'`) or `deleteMenu`
   * (`mode:'hardDelete'`).
   *
   * @throws ValidationError when `mode` is missing/invalid.
   */
  public async deleteOrDeactivate(
    input: IpcRequest<'menu.delete'>,
  ): Promise<IpcResponse<'menu.delete'>> {
    if (input.mode === 'deactivate') {
      return this.deactivateMenu({ id: input.id });
    }
    if (input.mode === 'hardDelete') {
      return this.deleteMenu({ id: input.id });
    }
    throw new ValidationError('mode', 'Mode must be deactivate or hardDelete');
  }

  /**
   * List MenuItems for the POS grid (Req 6.11). By default returns
   * only `active = true` rows ordered by `(name ASC)`. Filters:
   *
   *   - `categoryId`        — restrict to one category.
   *   - `search`            — case-insensitive substring match on
   *                           `name`. Empty/whitespace input is
   *                           treated as no search filter.
   *   - `includeInactive`   — when `true`, include `active = false`
   *                           rows. The Owner-only Menu management
   *                           page passes this; the POS page does not.
   */
  public async listMenus(
    input: IpcRequest<'menu.list'>,
  ): Promise<IpcResponse<'menu.list'>> {
    const where: {
      active?: boolean;
      category_id?: string;
      name?: { contains: string };
    } = {};

    if (input.includeInactive !== true) {
      where.active = true;
    }
    if (input.categoryId !== undefined) {
      where.category_id = validateId(input.categoryId, 'categoryId');
    }
    if (input.search !== undefined) {
      const trimmed = input.search.trim();
      if (trimmed.length > 0) {
        // Case-insensitive substring search. Prisma's SQLite provider
        // does not expose `mode: 'insensitive'` for string filters, so
        // we filter in JS after fetching rows scoped by the other
        // filters. The menu table is small (cafe scale) so this is
        // negligible compared to the IPC round-trip.
        return this.listMenusWithSearchFallback(where, trimmed);
      }
    }

    const rows = await this.db.menuItem.findMany({
      where,
      orderBy: [{ name: 'asc' }],
    });
    return { menus: rows.map(mapMenu) };
  }

  /**
   * SQLite case-insensitive search fallback. See `listMenus` for why
   * the in-JS filter is acceptable at cafe scale.
   */
  private async listMenusWithSearchFallback(
    where: {
      active?: boolean;
      category_id?: string;
    },
    search: string,
  ): Promise<IpcResponse<'menu.list'>> {
    const rows = await this.db.menuItem.findMany({
      where,
      orderBy: [{ name: 'asc' }],
    });
    const needle = search.toLowerCase();
    const filtered = rows.filter((r) => r.name.toLowerCase().includes(needle));
    return { menus: filtered.map(mapMenu) };
  }
}
