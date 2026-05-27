/**
 * Integration test: Menu_Service.
 *
 * Drives the service end-to-end against a real, on-disk SQLite
 * database under a temp directory. Covers:
 *
 *   - `createMenu` happy path + projection shape
 *   - validation rejections for name, price, missing category
 *   - image upload happy path (writes file inside `userData`,
 *     persists relative path, defends against path traversal)
 *   - image upload validation (size, format, MIME mismatch)
 *   - `updateMenu` patch (name, price, active, categoryId, image
 *     replacement, image clear, no-op patch)
 *   - `deactivateMenu` flips `active=false` (Req 6.6)
 *   - `deleteMenu` rejects with CONFLICT when at least one OrderItem
 *     references the row (snapshot-safe deletion, Req 6.7, Property 6)
 *   - `deleteMenu` succeeds when no OrderItem references the row
 *     (Req 6.8) and removes the image file
 *   - `listMenus` filters: `active=true` by default, `categoryId`,
 *     case-insensitive search, `includeInactive`
 *
 * Service-level validation totality (Req 29.3 / 29.4) is exercised
 * directly because the service is invoked without going through the
 * router/Zod path.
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
  IoError,
  NotFoundError,
  ValidationError,
} from '../ipc/errors';
import { setUserDataOverride, getMenuImagesDir, getUserDataDir } from '../db/paths';

import { CategoryService } from './category.service';
import { MenuService } from './menu.service';
import { DatabaseService } from './database.service';
import type { MoneyString } from '@shared/domain/money';

/** Local helper that brands a literal as MoneyString for test ergonomics. */
const m = (s: string): MoneyString => s as MoneyString;

/* ------------------------------------------------------------------ */
/* Test fixtures                                                       */
/* ------------------------------------------------------------------ */

/** Minimal valid PNG (1x1 black pixel). */
const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x00, 0x00, 0x00, 0x00, 0x3a, 0x7e, 0x9b,
  0x55, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

/** Minimal valid JPEG header (will fail to decode but passes the magic-number sniff). */
const JPEG_BYTES = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46,
  0x49, 0x46, 0x00, 0x01, 0xff, 0xd9,
]);

/* ------------------------------------------------------------------ */
/* Bootstrap                                                           */
/* ------------------------------------------------------------------ */

let tempDir: string;
let dbService: DatabaseService;
let menuSvc: MenuService;
let categorySvc: CategoryService;

beforeAll(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nefo-menu-'));
  setUserDataOverride(tempDir);
  delete process.env['DATABASE_URL'];

  dbService = new DatabaseService({
    schemaPath: path.resolve(process.cwd(), 'prisma', 'schema.prisma'),
  });
  await dbService.init();
  menuSvc = new MenuService(dbService.getClient());
  categorySvc = new CategoryService(dbService.getClient());
});

afterAll(async () => {
  await dbService.dispose();
  setUserDataOverride(undefined);
  delete process.env['DATABASE_URL'];
  fs.rmSync(tempDir, { recursive: true, force: true });
});

beforeEach(async () => {
  const db = dbService.getClient();
  // Cascade order: order_items -> orders -> users; menu_items -> menu_categories.
  await db.orderItem.deleteMany({});
  await db.payment.deleteMany({});
  await db.order.deleteMany({});
  await db.menuItem.deleteMany({});
  await db.menuCategory.deleteMany({});
  await db.user.deleteMany({});
  // Wipe the menu images directory so size assertions are deterministic.
  const imagesDir = getMenuImagesDir();
  if (fs.existsSync(imagesDir)) {
    fs.rmSync(imagesDir, { recursive: true, force: true });
  }
});

afterEach(async () => {
  const db = dbService.getClient();
  await db.orderItem.deleteMany({});
  await db.payment.deleteMany({});
  await db.order.deleteMany({});
  await db.menuItem.deleteMany({});
  await db.menuCategory.deleteMany({});
  await db.user.deleteMany({});
});

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

async function makeCategory(name = 'Coffee'): Promise<string> {
  const result = await categorySvc.create({ name });
  return result.category.id;
}

/* ------------------------------------------------------------------ */
/* createMenu                                                          */
/* ------------------------------------------------------------------ */

describe('MenuService.createMenu', () => {
  it('persists a menu item and returns the renderer projection', async () => {
    const categoryId = await makeCategory();

    const { menu } = await menuSvc.createMenu({
      name: 'Latte',
      price: m('3.50'),
      categoryId,
    });

    expect(menu.name).toBe('Latte');
    expect(menu.price).toBe('3.5');
    expect(menu.categoryId).toBe(categoryId);
    expect(menu.imagePath).toBeNull();
    expect(menu.active).toBe(true);
    expect(menu.id).toMatch(/^[a-z0-9]{8,}$/i);
    expect(typeof menu.createdAt).toBe('string');
    expect(Number.isNaN(new Date(menu.createdAt).getTime())).toBe(false);
  });

  it('trims the name', async () => {
    const categoryId = await makeCategory();
    const { menu } = await menuSvc.createMenu({
      name: '  Latte  ',
      price: m('3.50'),
      categoryId,
    });
    expect(menu.name).toBe('Latte');
  });

  it('rejects an empty name with VALIDATION', async () => {
    const categoryId = await makeCategory();
    await expect(
      menuSvc.createMenu({ name: '', price: m('1.00'), categoryId }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      menuSvc.createMenu({ name: '   ', price: m('1.00'), categoryId }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects a name longer than 80 characters with VALIDATION', async () => {
    const categoryId = await makeCategory();
    await expect(
      menuSvc.createMenu({
        name: 'x'.repeat(81),
        price: m('1.00'),
        categoryId,
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects a non-money price with VALIDATION', async () => {
    const categoryId = await makeCategory();
    await expect(
      menuSvc.createMenu({
        name: 'Bad',
        price: '-1' as unknown as MoneyString,
        categoryId,
      }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      menuSvc.createMenu({
        name: 'Bad',
        price: 'abc' as unknown as MoneyString,
        categoryId,
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects a price above 999_999_999.99 with VALIDATION', async () => {
    const categoryId = await makeCategory();
    await expect(
      menuSvc.createMenu({
        name: 'Too expensive',
        price: '1000000000.00' as unknown as MoneyString,
        categoryId,
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('accepts the boundary price 999_999_999.99', async () => {
    const categoryId = await makeCategory();
    const { menu } = await menuSvc.createMenu({
      name: 'Boundary',
      price: '999999999.99' as unknown as MoneyString,
      categoryId,
    });
    expect(menu.price).toBe('999999999.99');
  });

  it('rejects with VALIDATION when categoryId does not exist', async () => {
    await expect(
      menuSvc.createMenu({
        name: 'Espresso',
        price: m('2.00'),
        categoryId: 'no-such-category',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('writes a PNG image inside userData and stores a relative path', async () => {
    const categoryId = await makeCategory();
    const { menu } = await menuSvc.createMenu({
      name: 'Pic',
      price: m('1.00'),
      categoryId,
      imageBytes: PNG_BYTES,
      imageMimeType: 'image/png',
    });

    expect(menu.imagePath).toBeTruthy();
    expect(menu.imagePath!.endsWith('.png')).toBe(true);
    expect(menu.imagePath!.startsWith('images/menu/')).toBe(true);

    // The persisted relative path resolves to a file that actually exists.
    const absolute = path.join(getUserDataDir(), menu.imagePath!);
    expect(fs.existsSync(absolute)).toBe(true);
    expect(fs.readFileSync(absolute).length).toBe(PNG_BYTES.byteLength);

    // Path stays inside `userData`.
    expect(absolute.startsWith(tempDir)).toBe(true);
    expect(menu.imagePath).not.toContain('..');
  });

  it('writes a JPEG image when bytes match the JPEG magic number', async () => {
    const categoryId = await makeCategory();
    const { menu } = await menuSvc.createMenu({
      name: 'JpegPic',
      price: m('1.00'),
      categoryId,
      imageBytes: JPEG_BYTES,
      imageMimeType: 'image/jpeg',
    });
    expect(menu.imagePath!.endsWith('.jpg')).toBe(true);
  });

  it('rejects when declared MIME does not match the magic-number sniff', async () => {
    const categoryId = await makeCategory();
    await expect(
      menuSvc.createMenu({
        name: 'Liar',
        price: m('1.00'),
        categoryId,
        imageBytes: PNG_BYTES,
        imageMimeType: 'image/jpeg',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects when image bytes do not match any allowed format', async () => {
    const categoryId = await makeCategory();
    await expect(
      menuSvc.createMenu({
        name: 'NotAnImage',
        price: m('1.00'),
        categoryId,
        imageBytes: new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0]),
        imageMimeType: 'image/png',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects an image that exceeds 5 MB', async () => {
    const categoryId = await makeCategory();
    // Build a "PNG" larger than 5 MB. Magic number is correct.
    const big = new Uint8Array(5 * 1024 * 1024 + 1);
    big.set(PNG_BYTES, 0);
    await expect(
      menuSvc.createMenu({
        name: 'TooBig',
        price: m('1.00'),
        categoryId,
        imageBytes: big,
        imageMimeType: 'image/png',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

/* ------------------------------------------------------------------ */
/* updateMenu                                                          */
/* ------------------------------------------------------------------ */

describe('MenuService.updateMenu', () => {
  it('updates the name, price, and active flag', async () => {
    const categoryId = await makeCategory();
    const created = await menuSvc.createMenu({
      name: 'Latte',
      price: m('3.50'),
      categoryId,
    });

    const { menu } = await menuSvc.updateMenu({
      id: created.menu.id,
      patch: { name: 'Cappuccino', price: m('4.00'), active: false },
    });
    expect(menu.name).toBe('Cappuccino');
    expect(menu.price).toBe('4');
    expect(menu.active).toBe(false);
  });

  it('returns the row unchanged for an empty patch', async () => {
    const categoryId = await makeCategory();
    const created = await menuSvc.createMenu({
      name: 'Latte',
      price: m('3.50'),
      categoryId,
    });
    const { menu } = await menuSvc.updateMenu({
      id: created.menu.id,
      patch: {},
    });
    expect(menu.name).toBe('Latte');
    expect(menu.active).toBe(true);
  });

  it('rejects with NotFoundError for an unknown id', async () => {
    await expect(
      menuSvc.updateMenu({ id: 'missing', patch: { name: 'Foo' } }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('changes categoryId when the new category exists', async () => {
    const c1 = await makeCategory('Coffee');
    const c2 = await makeCategory('Tea');
    const created = await menuSvc.createMenu({
      name: 'Latte',
      price: m('3.50'),
      categoryId: c1,
    });

    const { menu } = await menuSvc.updateMenu({
      id: created.menu.id,
      patch: { categoryId: c2 },
    });
    expect(menu.categoryId).toBe(c2);
  });

  it('rejects categoryId that does not exist', async () => {
    const c1 = await makeCategory('Coffee');
    const created = await menuSvc.createMenu({
      name: 'Latte',
      price: m('3.50'),
      categoryId: c1,
    });

    await expect(
      menuSvc.updateMenu({
        id: created.menu.id,
        patch: { categoryId: 'no-such-category' },
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('replaces the image file and removes the previous one', async () => {
    const categoryId = await makeCategory();
    const created = await menuSvc.createMenu({
      name: 'Pic',
      price: m('1.00'),
      categoryId,
      imageBytes: PNG_BYTES,
      imageMimeType: 'image/png',
    });
    const oldPath = path.join(getUserDataDir(), created.menu.imagePath!);
    expect(fs.existsSync(oldPath)).toBe(true);

    const { menu } = await menuSvc.updateMenu({
      id: created.menu.id,
      patch: {
        imageBytes: JPEG_BYTES,
        imageMimeType: 'image/jpeg',
      },
    });

    expect(menu.imagePath).not.toBe(created.menu.imagePath);
    expect(menu.imagePath!.endsWith('.jpg')).toBe(true);
    const newPath = path.join(getUserDataDir(), menu.imagePath!);
    expect(fs.existsSync(newPath)).toBe(true);
    // The old file is best-effort cleaned up.
    expect(fs.existsSync(oldPath)).toBe(false);
  });

  it('clears the image association when imagePath is set to null', async () => {
    const categoryId = await makeCategory();
    const created = await menuSvc.createMenu({
      name: 'Pic',
      price: m('1.00'),
      categoryId,
      imageBytes: PNG_BYTES,
      imageMimeType: 'image/png',
    });
    const oldPath = path.join(getUserDataDir(), created.menu.imagePath!);

    const { menu } = await menuSvc.updateMenu({
      id: created.menu.id,
      patch: { imagePath: null },
    });
    expect(menu.imagePath).toBeNull();
    expect(fs.existsSync(oldPath)).toBe(false);
  });

  it('rejects an upload when imagePath is also set to null', async () => {
    const categoryId = await makeCategory();
    const created = await menuSvc.createMenu({
      name: 'Latte',
      price: m('3.50'),
      categoryId,
    });
    await expect(
      menuSvc.updateMenu({
        id: created.menu.id,
        patch: {
          imagePath: null,
          imageBytes: PNG_BYTES,
          imageMimeType: 'image/png',
        },
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

/* ------------------------------------------------------------------ */
/* deactivateMenu                                                      */
/* ------------------------------------------------------------------ */

describe('MenuService.deactivateMenu', () => {
  it('flips active to false and keeps the row', async () => {
    const categoryId = await makeCategory();
    const created = await menuSvc.createMenu({
      name: 'Latte',
      price: m('3.50'),
      categoryId,
    });
    await menuSvc.deactivateMenu({ id: created.menu.id });

    const { menus } = await menuSvc.listMenus({ includeInactive: true });
    expect(menus).toHaveLength(1);
    expect(menus[0]!.active).toBe(false);
  });

  it('rejects with NotFoundError for an unknown id', async () => {
    await expect(
      menuSvc.deactivateMenu({ id: 'missing' }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('succeeds even when the menu has been used in a past order (Req 6.6)', async () => {
    const categoryId = await makeCategory();
    const created = await menuSvc.createMenu({
      name: 'Latte',
      price: m('3.50'),
      categoryId,
    });
    await seedOrderForMenu(created.menu.id);

    await expect(
      menuSvc.deactivateMenu({ id: created.menu.id }),
    ).resolves.toEqual({ id: created.menu.id });
  });
});

/* ------------------------------------------------------------------ */
/* deleteMenu                                                          */
/* ------------------------------------------------------------------ */

describe('MenuService.deleteMenu', () => {
  it('removes the row when no order item references it', async () => {
    const categoryId = await makeCategory();
    const created = await menuSvc.createMenu({
      name: 'Latte',
      price: m('3.50'),
      categoryId,
    });
    const result = await menuSvc.deleteMenu({ id: created.menu.id });
    expect(result.id).toBe(created.menu.id);

    const { menus } = await menuSvc.listMenus({ includeInactive: true });
    expect(menus).toEqual([]);
  });

  it('removes the image file alongside the row', async () => {
    const categoryId = await makeCategory();
    const created = await menuSvc.createMenu({
      name: 'Latte',
      price: m('3.50'),
      categoryId,
      imageBytes: PNG_BYTES,
      imageMimeType: 'image/png',
    });
    const filePath = path.join(getUserDataDir(), created.menu.imagePath!);
    expect(fs.existsSync(filePath)).toBe(true);

    await menuSvc.deleteMenu({ id: created.menu.id });
    expect(fs.existsSync(filePath)).toBe(false);
  });

  it('rejects with ConflictError when the menu has order items (Req 6.7)', async () => {
    const categoryId = await makeCategory();
    const created = await menuSvc.createMenu({
      name: 'Latte',
      price: m('3.50'),
      categoryId,
    });
    await seedOrderForMenu(created.menu.id);

    await expect(
      menuSvc.deleteMenu({ id: created.menu.id }),
    ).rejects.toBeInstanceOf(ConflictError);

    // The row must still exist after the failed delete.
    const { menus } = await menuSvc.listMenus({ includeInactive: true });
    expect(menus.map((m) => m.id)).toEqual([created.menu.id]);
  });

  it('rejects with NotFoundError for an unknown id', async () => {
    await expect(
      menuSvc.deleteMenu({ id: 'missing' }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

/* ------------------------------------------------------------------ */
/* deleteOrDeactivate (channel handler)                                */
/* ------------------------------------------------------------------ */

describe('MenuService.deleteOrDeactivate', () => {
  it('routes mode:deactivate to deactivateMenu', async () => {
    const categoryId = await makeCategory();
    const created = await menuSvc.createMenu({
      name: 'Latte',
      price: m('3.50'),
      categoryId,
    });
    await menuSvc.deleteOrDeactivate({
      id: created.menu.id,
      mode: 'deactivate',
    });
    const { menus } = await menuSvc.listMenus({ includeInactive: true });
    expect(menus[0]!.active).toBe(false);
  });

  it('routes mode:hardDelete to deleteMenu', async () => {
    const categoryId = await makeCategory();
    const created = await menuSvc.createMenu({
      name: 'Latte',
      price: m('3.50'),
      categoryId,
    });
    await menuSvc.deleteOrDeactivate({
      id: created.menu.id,
      mode: 'hardDelete',
    });
    const { menus } = await menuSvc.listMenus({ includeInactive: true });
    expect(menus).toEqual([]);
  });

  it('rejects an unknown mode with VALIDATION', async () => {
    const categoryId = await makeCategory();
    const created = await menuSvc.createMenu({
      name: 'Latte',
      price: m('3.50'),
      categoryId,
    });
    await expect(
      menuSvc.deleteOrDeactivate({
        id: created.menu.id,
        mode: 'oops' as 'deactivate',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

/* ------------------------------------------------------------------ */
/* listMenus                                                           */
/* ------------------------------------------------------------------ */

describe('MenuService.listMenus', () => {
  it('returns active menus by default ordered by name ASC', async () => {
    const c1 = await makeCategory('Coffee');
    await menuSvc.createMenu({ name: 'Banana Bread', price: m('2.50'), categoryId: c1 });
    await menuSvc.createMenu({ name: 'Apple Pie', price: m('3.00'), categoryId: c1 });
    const cherry = await menuSvc.createMenu({
      name: 'Cherry Tart',
      price: m('4.00'),
      categoryId: c1,
    });
    await menuSvc.deactivateMenu({ id: cherry.menu.id });

    const { menus } = await menuSvc.listMenus({});
    expect(menus.map((m) => m.name)).toEqual(['Apple Pie', 'Banana Bread']);
  });

  it('includes inactive menus when includeInactive is true', async () => {
    const c1 = await makeCategory('Coffee');
    const created = await menuSvc.createMenu({
      name: 'Latte',
      price: m('3.50'),
      categoryId: c1,
    });
    await menuSvc.deactivateMenu({ id: created.menu.id });

    const { menus } = await menuSvc.listMenus({ includeInactive: true });
    expect(menus).toHaveLength(1);
    expect(menus[0]!.active).toBe(false);
  });

  it('filters by categoryId', async () => {
    const c1 = await makeCategory('Coffee');
    const c2 = await makeCategory('Tea');
    await menuSvc.createMenu({ name: 'Latte', price: m('3.50'), categoryId: c1 });
    await menuSvc.createMenu({ name: 'Earl Grey', price: m('2.50'), categoryId: c2 });

    const { menus } = await menuSvc.listMenus({ categoryId: c2 });
    expect(menus.map((m) => m.name)).toEqual(['Earl Grey']);
  });

  it('case-insensitive substring search by name', async () => {
    const c1 = await makeCategory('Coffee');
    await menuSvc.createMenu({ name: 'Iced Latte', price: m('3.50'), categoryId: c1 });
    await menuSvc.createMenu({ name: 'Hot Latte', price: m('3.50'), categoryId: c1 });
    await menuSvc.createMenu({ name: 'Mocha', price: m('4.00'), categoryId: c1 });

    const { menus } = await menuSvc.listMenus({ search: 'LATTE' });
    expect(menus.map((m) => m.name).sort()).toEqual([
      'Hot Latte',
      'Iced Latte',
    ]);

    // Whitespace-only search returns all rows.
    const all = await menuSvc.listMenus({ search: '   ' });
    expect(all.menus).toHaveLength(3);
  });
});

/* ------------------------------------------------------------------ */
/* Path traversal protection                                           */
/* ------------------------------------------------------------------ */

describe('Menu_Service path-traversal protection', () => {
  it('rejects an image upload that resolves outside userData', async () => {
    // Forge an `IoError` from `pathGuard.ensureInsideRoot` by supplying
    // a malicious `imagesDir` symlink. This test is a smoke test for
    // the integration; the comprehensive case lives in pathGuard's
    // unit tests.
    const categoryId = await makeCategory();
    // Replace `images/menu` with a symlink pointing outside `tempDir`.
    const evilTarget = fs.mkdtempSync(path.join(os.tmpdir(), 'nefo-evil-'));
    try {
      const imagesDir = getMenuImagesDir();
      fs.mkdirSync(path.dirname(imagesDir), { recursive: true });
      // Best-effort: skip the test on platforms where symlinks need
      // elevated permissions (Windows by default).
      try {
        fs.symlinkSync(evilTarget, imagesDir, 'dir');
      } catch {
        return;
      }

      await expect(
        menuSvc.createMenu({
          name: 'Evil',
          price: m('1.00'),
          categoryId,
          imageBytes: PNG_BYTES,
          imageMimeType: 'image/png',
        }),
      ).rejects.toBeInstanceOf(IoError);
    } finally {
      // Remove the symlink before cleaning up the evil dir.
      try {
        fs.unlinkSync(getMenuImagesDir());
      } catch {
        /* swallow */
      }
      fs.rmSync(evilTarget, { recursive: true, force: true });
    }
  });
});

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/**
 * Seeds a User, an Order, and a single OrderItem referencing
 * `menuItemId`. Used by the snapshot-safe deletion tests so the
 * `OrderItem.count` lookup returns 1.
 */
async function seedOrderForMenu(menuItemId: string): Promise<void> {
  const db = dbService.getClient();
  const user = await db.user.create({
    data: {
      username: `cashier-${Date.now()}`,
      password_hash: 'fake-hash',
      role: 'OWNER',
      active: true,
    },
  });
  const order = await db.order.create({
    data: {
      order_number: `T-${Date.now()}`,
      cashier_id: user.id,
      status: 'PAID',
      subtotal: '3.50',
      discount: '0',
      final_price: m('3.50'),
      payment_method: 'CASH',
    },
  });
  await db.orderItem.create({
    data: {
      order_id: order.id,
      menu_item_id: menuItemId,
      menu_name_snapshot: 'Latte',
      price_snapshot: '3.50',
      quantity: 1,
    },
  });
}
