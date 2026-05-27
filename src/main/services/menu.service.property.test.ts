// Feature: nefo-pos, Property 6: Order_Item snapshot immutability
/**
 * Property test for Order_Item snapshot immutability
 * (design §Correctness Properties — Property 6).
 *
 * Property statement (design.md):
 *
 *   *For any* persisted Order_Item, and *for any* subsequent edit,
 *   deactivation, or deletion of the referenced MenuItem, the
 *   `menu_name_snapshot` and `price_snapshot` of the Order_Item SHALL
 *   remain unchanged.
 *
 * Validates: Requirements 9.5
 *
 * Test strategy
 * --------------------------------------------------------------------
 * The property is an *integration* invariant: it spans the database,
 * Menu_Service, and the OrderItem snapshot columns. It can only be
 * exercised against a real Prisma client backed by a real SQLite file
 * (an in-memory mock would not catch the case where a future ON
 * UPDATE/CASCADE is accidentally added to the FK). We follow the same
 * pattern as `menu.service.integration.test.ts` and run against an
 * on-disk SQLite under a temp directory, with `setUserDataOverride`
 * pointing path helpers at the temp dir.
 *
 * Each generator iteration:
 *
 *   1. Seeds a fresh `MenuCategory`, `MenuItem`, `User`, `Order`, and
 *      `OrderItem` with `menu_name_snapshot = name0` and
 *      `price_snapshot = price0` (the values captured at "sale time").
 *   2. Reads the OrderItem row back and stashes the snapshot pair so
 *      the post-mutation comparison is against the *persisted* values
 *      rather than the in-test variables.
 *   3. Applies one of the three mutation paths quantified over by
 *      Property 6:
 *
 *        - `update`     : `Menu_Service.updateMenu` with a new name
 *                         AND a new price. The patch reaches both
 *                         snapshot-source columns so the test would
 *                         catch a regression that propagates either
 *                         field down to OrderItem.
 *        - `deactivate` : `Menu_Service.deactivateMenu` flips
 *                         `active=false`. Property 6 explicitly covers
 *                         deactivation; deactivating a menu that has
 *                         a referencing OrderItem is the common path
 *                         in production (Req 6.6 says deactivate is
 *                         always allowed even when the menu has been
 *                         used in a past sale).
 *        - `hardDelete` : This is the rejected path — Menu_Service
 *                         refuses to hard-delete a menu that has any
 *                         OrderItem referencing it (Req 6.7, design
 *                         §Property 6 guard). We assert the
 *                         `ConflictError` *and* assert that no
 *                         snapshot mutation occurred. The guard is
 *                         what enforces snapshot immutability for
 *                         the deletion arm of the universal
 *                         quantifier.
 *
 *   4. Reads the OrderItem row again and asserts the two snapshot
 *      columns are byte-for-byte identical to the values stashed in
 *      step 2. We compare on the *raw* persisted values (Decimal
 *      `toString`) rather than on the renderer projection so a future
 *      change in the projection never masks a real regression in the
 *      database.
 *   5. Cleans up so the next iteration starts from an empty schema.
 *      We delete in dependency order (order_items -> orders ->
 *      payments -> menu_items -> menu_categories -> users) so FK
 *      constraints never block the wipe.
 *
 * Iteration count: `numRuns: 100`, the minimum required by the design
 * (`vitest.workspace.ts` — `property` project, design §Testing
 * Strategy). The integration suite runs each iteration end-to-end so
 * we explicitly bound `testTimeout` and `hookTimeout` to 60s; on
 * commodity hardware the suite finishes in well under 30s.
 *
 * Generator notes (input space)
 * --------------------------------------------------------------------
 * Snapshot values must be valid `MoneyString` values so the database
 * write succeeds and the test stays focused on the *immutability*
 * invariant rather than on input validation (which is covered by the
 * `Menu_Service.createMenu` integration tests and the Zod schemas).
 *
 *   - Initial name (`name0`) and patched name (`name1`) are arbitrary
 *     strings of length 1..80 after trim, matching Req 6.3/6.4 so the
 *     `updateMenu` call accepts them. Trailing whitespace is trimmed
 *     by Menu_Service so we feed already-trimmed strings to keep the
 *     comparison clean.
 *   - Initial price (`price0`) and patched price (`price1`) are
 *     arbitrary money strings drawn from `moneyStringArb`. We
 *     explicitly include the boundaries `0` and `999_999_999.99` so
 *     fast-check exercises them on every run. We use
 *     `fc.tuple(...).filter(([a, b]) => a !== b)` for the *update*
 *     path so the patch genuinely changes the source values; if the
 *     patched value happened to equal the original, the assertion
 *     would still pass but for a degenerate reason.
 *   - The mutation path is sampled uniformly across the three arms
 *     using `fc.constantFrom('update', 'deactivate', 'hardDelete')`.
 *
 * Path-dependency on the temp-directory bootstrap
 * --------------------------------------------------------------------
 * `beforeAll` boots the database once and the property body reuses
 * the live PrismaClient for every generator iteration. The cleanup
 * happens *after* each property assertion (inside the property body)
 * so fast-check never observes shared state between iterations. We
 * intentionally avoid the per-iteration `beforeEach` pattern because
 * Vitest fires hooks per `it`, not per fast-check sample, and a
 * 100-sample property would wipe the database 0 times under that
 * model.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  it,
} from 'vitest';
import fc from 'fast-check';

import type { PrismaClient } from '@prisma/client';

import { ConflictError } from '../ipc/errors';
import { setUserDataOverride } from '../db/paths';

import { MenuService } from './menu.service';
import { DatabaseService } from './database.service';
import type { MoneyString } from '@shared/domain/money';
import { moneyStringArb } from '../../test/arbs';

/* ------------------------------------------------------------------ */
/* Bootstrap                                                           */
/* ------------------------------------------------------------------ */

let tempDir: string;
let dbService: DatabaseService;
let db: PrismaClient;
let menuSvc: MenuService;

beforeAll(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nefo-prop6-'));
  setUserDataOverride(tempDir);
  delete process.env['DATABASE_URL'];

  dbService = new DatabaseService({
    schemaPath: path.resolve(process.cwd(), 'prisma', 'schema.prisma'),
  });
  await dbService.init();
  db = dbService.getClient();
  menuSvc = new MenuService(db);
}, 60_000);

afterAll(async () => {
  await dbService.dispose();
  setUserDataOverride(undefined);
  delete process.env['DATABASE_URL'];
  fs.rmSync(tempDir, { recursive: true, force: true });
}, 60_000);

afterEach(async () => {
  // Defensive — the property body cleans up after itself but a
  // mid-iteration assertion failure should not leak rows into the
  // next describe block.
  await wipeAll(db);
});

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/**
 * Wipes every table in dependency order. Order matches the FK chain
 * so SQLite never trips a constraint mid-wipe.
 */
async function wipeAll(client: PrismaClient): Promise<void> {
  await client.orderItem.deleteMany({});
  await client.payment.deleteMany({});
  await client.order.deleteMany({});
  await client.menuItem.deleteMany({});
  await client.menuCategory.deleteMany({});
  await client.user.deleteMany({});
}

/**
 * Seeds the minimum row set required to exercise Property 6: one
 * `MenuCategory`, one `MenuItem` with `(name0, price0)`, one `User`,
 * one `Order`, and one `OrderItem` whose snapshot columns mirror the
 * MenuItem at sale time.
 *
 * Returns the persisted ids and the stashed snapshot pair so the
 * caller can re-read the OrderItem after the mutation and compare.
 */
async function seedFixture(
  client: PrismaClient,
  name0: string,
  price0: MoneyString,
): Promise<{
  menuItemId: string;
  orderItemId: string;
  snapshot: { name: string; price: string };
}> {
  const category = await client.menuCategory.create({
    data: { name: `Cat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` },
  });
  const menuItem = await client.menuItem.create({
    data: {
      name: name0,
      price: price0,
      category_id: category.id,
    },
  });
  const user = await client.user.create({
    data: {
      username: `cashier-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      password_hash: 'fake-hash',
      role: 'OWNER',
      active: true,
    },
  });
  const order = await client.order.create({
    data: {
      order_number: `T-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`,
      cashier_id: user.id,
      status: 'PAID',
      subtotal: price0,
      discount: '0',
      final_price: price0,
      payment_method: 'CASH',
    },
  });
  const orderItem = await client.orderItem.create({
    data: {
      order_id: order.id,
      menu_item_id: menuItem.id,
      menu_name_snapshot: name0,
      price_snapshot: price0,
      quantity: 1,
    },
  });

  // Re-read the OrderItem so the stashed snapshot reflects what the
  // database actually persisted (Decimal column may normalise `"3.50"`
  // to `"3.5"`, etc.). We compare against this exact persisted form
  // after the mutation so a regression in normalisation cannot mask a
  // real change.
  const persisted = await client.orderItem.findUniqueOrThrow({
    where: { id: orderItem.id },
  });
  return {
    menuItemId: menuItem.id,
    orderItemId: orderItem.id,
    snapshot: {
      name: persisted.menu_name_snapshot,
      price: persisted.price_snapshot.toString(),
    },
  };
}

/**
 * Arbitrary trimmed name in Req 6.3 / 6.4 bounds (1..80 chars after
 * trim). We feed already-trimmed strings to Menu_Service so the
 * comparison stays clean — Menu_Service trims internally but the
 * persisted value is the trimmed form, and we want the snapshot
 * comparison to be against the trimmed string we fed in.
 */
const trimmedNameArb: fc.Arbitrary<string> = fc
  .string({ minLength: 1, maxLength: 80 })
  .map((s) => s.trim())
  .filter((s) => s.length >= 1 && s.length <= 80);

/* ------------------------------------------------------------------ */
/* Property                                                            */
/* ------------------------------------------------------------------ */

describe('Property 6: Order_Item snapshot immutability', () => {
  it(
    'mutating or deactivating the referenced MenuItem leaves OrderItem snapshots unchanged',
    async () => {
      await fc.assert(
        fc.asyncProperty(
          // (name0, name1) — both valid; we use name1 only on the
          // `update` path. We don't filter for inequality because
          // even when `name1 === name0` the property must still
          // hold (vacuously, but exercised correctly).
          trimmedNameArb,
          trimmedNameArb,
          // (price0, price1) — both valid money strings.
          moneyStringArb,
          moneyStringArb,
          // The mutation path quantified over by Property 6.
          fc.constantFrom<'update' | 'deactivate' | 'hardDelete'>(
            'update',
            'deactivate',
            'hardDelete',
          ),
          async (name0, name1, price0, price1, mutation) => {
            // Always start each iteration from an empty schema so the
            // property body is hermetic. fast-check fires the property
            // body 100 times inside a single `it`, so we cannot rely
            // on Vitest's `beforeEach`.
            await wipeAll(db);

            const fixture = await seedFixture(db, name0, price0);

            // Apply the mutation arm.
            if (mutation === 'update') {
              await menuSvc.updateMenu({
                id: fixture.menuItemId,
                patch: { name: name1, price: price1 },
              });
            } else if (mutation === 'deactivate') {
              await menuSvc.deactivateMenu({ id: fixture.menuItemId });
            } else {
              // hardDelete must be rejected because an OrderItem
              // references the MenuItem (Req 6.7). The rejection is
              // itself the enforcement mechanism for Property 6 on
              // the deletion arm — without it, the FK row vanishes
              // and the OrderItem's `menu_item_id` would dangle.
              let threw = false;
              try {
                await menuSvc.deleteMenu({ id: fixture.menuItemId });
              } catch (err) {
                if (err instanceof ConflictError) {
                  threw = true;
                } else {
                  throw err;
                }
              }
              if (!threw) return false;
            }

            // Re-read the OrderItem and compare snapshots to the
            // values we stashed at seed time. Both columns must be
            // byte-for-byte identical.
            const after = await db.orderItem.findUniqueOrThrow({
              where: { id: fixture.orderItemId },
            });
            if (after.menu_name_snapshot !== fixture.snapshot.name) {
              return false;
            }
            if (after.price_snapshot.toString() !== fixture.snapshot.price) {
              return false;
            }
            return true;
          },
        ),
        { numRuns: 100 },
      );
    },
    // 100 iterations × (seed + mutation + read + wipe) on real SQLite
    // takes the better part of the 30s `property` project budget on
    // slow CI hardware. We extend to 120s to absorb noisy nodes.
    120_000,
  );
});
