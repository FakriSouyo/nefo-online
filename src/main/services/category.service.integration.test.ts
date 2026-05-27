/**
 * Integration test: Category_Service.
 *
 * Drives the service end-to-end against a real, on-disk SQLite
 * database under a temp directory. Covers:
 *
 *   - `create` happy path + sort-order default + projection shape
 *   - case-insensitive duplicate rejection on `create`
 *   - `update` patch (name, sort order, both, none)
 *   - case-insensitive duplicate rejection on `update`
 *   - `update` allows same-row casing change without conflict
 *   - `list` ordering by `(sort_order ASC, name ASC)`
 *   - `delete` happy path
 *   - `delete` returns CONFLICT when the category still has menu items
 *   - `delete` and `update` return NOT_FOUND for missing ids
 *
 * Validation totality (Req 29.3 / 29.4) is exercised here too — the
 * service is invoked directly, bypassing the router/Zod path, so any
 * validation failure here is the service's own check.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../ipc/errors';
import { setUserDataOverride } from '../db/paths';

import { CategoryService } from './category.service';
import { DatabaseService } from './database.service';

/* ------------------------------------------------------------------ */
/* Shared bootstrap                                                    */
/* ------------------------------------------------------------------ */

let tempDir: string;
let dbService: DatabaseService;
let svc: CategoryService;

beforeAll(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nefo-cat-'));
  setUserDataOverride(tempDir);
  delete process.env['DATABASE_URL'];

  dbService = new DatabaseService({
    schemaPath: path.resolve(process.cwd(), 'prisma', 'schema.prisma'),
  });
  await dbService.init();
  svc = new CategoryService(dbService.getClient());
});

afterAll(async () => {
  await dbService.dispose();
  setUserDataOverride(undefined);
  delete process.env['DATABASE_URL'];
  fs.rmSync(tempDir, { recursive: true, force: true });
});

/**
 * Truncate every table the test touches between tests. SQLite does not
 * support `TRUNCATE`, so we issue per-table deletes via Prisma.
 *
 * Order matters: `menu_items` must go first because it carries an FK
 * to `menu_categories`.
 */
beforeEach(async () => {
  const db = dbService.getClient();
  await db.menuItem.deleteMany({});
  await db.menuCategory.deleteMany({});
});

afterEach(async () => {
  // Defensive cleanup if a test leaves rows behind on failure.
  const db = dbService.getClient();
  await db.menuItem.deleteMany({});
  await db.menuCategory.deleteMany({});
});

/* ------------------------------------------------------------------ */
/* create                                                              */
/* ------------------------------------------------------------------ */

describe('CategoryService.create', () => {
  it('persists a category and returns the renderer projection', async () => {
    const { category } = await svc.create({ name: 'Coffee' });

    expect(category.name).toBe('Coffee');
    expect(category.sortOrder).toBe(0);
    expect(category.id).toMatch(/^[a-z0-9]{8,}$/i);
    expect(typeof category.createdAt).toBe('string');
    expect(typeof category.updatedAt).toBe('string');
    // ISO-8601 round-trips back to a Date without throwing.
    expect(Number.isNaN(new Date(category.createdAt).getTime())).toBe(false);
  });

  it('uses the supplied sortOrder when provided', async () => {
    const { category } = await svc.create({ name: 'Tea', sortOrder: 7 });
    expect(category.sortOrder).toBe(7);
  });

  it('rejects a case-insensitive duplicate name with CONFLICT', async () => {
    await svc.create({ name: 'Coffee' });

    await expect(svc.create({ name: 'COFFEE' })).rejects.toBeInstanceOf(
      ConflictError,
    );
    await expect(svc.create({ name: 'coffee' })).rejects.toBeInstanceOf(
      ConflictError,
    );
    await expect(svc.create({ name: '  Coffee  ' })).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it('rejects an empty / whitespace-only name with VALIDATION', async () => {
    await expect(svc.create({ name: '' })).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(svc.create({ name: '   ' })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it('rejects a name longer than 50 characters after trim with VALIDATION', async () => {
    await expect(
      svc.create({ name: 'x'.repeat(51) }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

/* ------------------------------------------------------------------ */
/* update                                                              */
/* ------------------------------------------------------------------ */

describe('CategoryService.update', () => {
  it('updates the name of an existing category', async () => {
    const created = await svc.create({ name: 'Coffee' });
    const { category } = await svc.update({
      id: created.category.id,
      patch: { name: 'Hot Drinks' },
    });
    expect(category.name).toBe('Hot Drinks');
    expect(category.id).toBe(created.category.id);
  });

  it('updates only the sortOrder when name is omitted', async () => {
    const created = await svc.create({ name: 'Coffee' });
    const { category } = await svc.update({
      id: created.category.id,
      patch: { sortOrder: 12 },
    });
    expect(category.name).toBe('Coffee');
    expect(category.sortOrder).toBe(12);
  });

  it('returns the row unchanged when patch is empty', async () => {
    const created = await svc.create({ name: 'Coffee', sortOrder: 3 });
    const { category } = await svc.update({
      id: created.category.id,
      patch: {},
    });
    expect(category.name).toBe('Coffee');
    expect(category.sortOrder).toBe(3);
  });

  it('allows changing only the casing of the same row without conflict', async () => {
    const created = await svc.create({ name: 'Coffee' });
    const { category } = await svc.update({
      id: created.category.id,
      patch: { name: 'COFFEE' },
    });
    expect(category.name).toBe('COFFEE');
  });

  it('rejects a name that collides with another row case-insensitively', async () => {
    await svc.create({ name: 'Coffee' });
    const tea = await svc.create({ name: 'Tea' });

    await expect(
      svc.update({ id: tea.category.id, patch: { name: 'COFFEE' } }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('throws NotFoundError for an unknown id', async () => {
    await expect(
      svc.update({ id: 'does-not-exist', patch: { name: 'x' } }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('rejects an empty new name with VALIDATION', async () => {
    const created = await svc.create({ name: 'Coffee' });
    await expect(
      svc.update({ id: created.category.id, patch: { name: '   ' } }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects a negative sortOrder with VALIDATION', async () => {
    const created = await svc.create({ name: 'Coffee' });
    await expect(
      svc.update({ id: created.category.id, patch: { sortOrder: -1 } }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

/* ------------------------------------------------------------------ */
/* list                                                                */
/* ------------------------------------------------------------------ */

describe('CategoryService.list', () => {
  it('returns an empty list when no categories exist', async () => {
    const { categories } = await svc.list();
    expect(categories).toEqual([]);
  });

  it('orders by (sort_order ASC, name ASC)', async () => {
    await svc.create({ name: 'Banana', sortOrder: 2 });
    await svc.create({ name: 'Apple', sortOrder: 2 });
    await svc.create({ name: 'Cherry', sortOrder: 0 });
    await svc.create({ name: 'Donut', sortOrder: 1 });

    const { categories } = await svc.list();
    expect(categories.map((c) => c.name)).toEqual([
      'Cherry', // sort=0
      'Donut', // sort=1
      'Apple', // sort=2, name first
      'Banana', // sort=2, name second
    ]);
  });
});

/* ------------------------------------------------------------------ */
/* delete                                                              */
/* ------------------------------------------------------------------ */

describe('CategoryService.delete', () => {
  it('removes the row and returns the id', async () => {
    const created = await svc.create({ name: 'Coffee' });
    const result = await svc.delete({ id: created.category.id });
    expect(result.id).toBe(created.category.id);

    const { categories } = await svc.list();
    expect(categories).toEqual([]);
  });

  it('throws NotFoundError for an unknown id', async () => {
    await expect(svc.delete({ id: 'missing' })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('throws ConflictError when the category still has menu items (P2003)', async () => {
    const created = await svc.create({ name: 'Coffee' });

    // Insert a MenuItem pointing at the category so the FK fires.
    const db = dbService.getClient();
    await db.menuItem.create({
      data: {
        name: 'Latte',
        price: '3.50',
        category_id: created.category.id,
      },
    });

    await expect(
      svc.delete({ id: created.category.id }),
    ).rejects.toBeInstanceOf(ConflictError);

    // The category row must still exist after the failed delete.
    const { categories } = await svc.list();
    expect(categories.map((c) => c.id)).toEqual([created.category.id]);
  });
});
