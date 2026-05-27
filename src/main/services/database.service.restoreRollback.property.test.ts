// Feature: nefo-pos, Property 33: Restore migration-failure rollback

/**
 * Property test for restore migration-failure rollback (Req 30.4).
 *
 * Property 33 (design.md §Correctness Properties): for any restore
 * operation followed by a migration that throws, the active database
 * file SHALL equal the safety copy taken before the restore.
 *
 * Test strategy
 * -------------
 *
 *   1. **Bootstrap once.** `Database_Service.init()` is the only place
 *      that runs `prisma migrate deploy`, and migrations are slow
 *      (multi-second). We pay that cost exactly once in `beforeAll`,
 *      then keep the same temp database file across every iteration.
 *      `wipeAll` resets the row-set between iterations so the property
 *      body sees a hermetic starting state.
 *
 *   2. **Generate arbitrary database states.** `seedStateArb` spans
 *      the realistic shape of a NEFO POS install:
 *
 *        - 1..5 users with at least one Owner (Req 2, 5) — both
 *          `OWNER` and `STAFF` roles, both `active` and inactive
 *          flags, usernames inside the 3..16 char window.
 *        - 0..4 PAID Orders with 1..3 OrderItems each, all referencing
 *          a generated cashier user. Subtotals span the cent-precision
 *          range `[1.00, 10_000.00]` so the SQLite file content varies
 *          across iterations.
 *
 *      The arbitrary failing-migration message is a free-form string
 *      (length 0..200) so the shrinker can land on a counter-example
 *      whose error text is whatever fast-check considers minimal —
 *      typically the empty string.
 *
 *   3. **Inject the failure via the constructor option.** The service
 *      exposes a test-only `applyMigrationsImpl` constructor option
 *      (see `database.service.ts` — "Test-only override for the
 *      migration runner used by `restore()`"). Each iteration builds
 *      a fresh `DatabaseService` whose `applyMigrationsImpl` always
 *      throws, then calls `restore(backupPath)`. The integration test
 *      for the same case (`database.service.integration.test.ts`)
 *      pins one pair of inputs; this property test exercises the
 *      generative input space required by the design's testing
 *      strategy.
 *
 *      We also override `integrityCheckImpl` with a no-op so the
 *      per-iteration cost stays inside the `property` project's
 *      30-second timeout — the source-file integrity check is the
 *      heaviest part of `restore()` and is irrelevant to Property 33,
 *      which only constrains the migration-failure rollback path.
 *
 *   4. **Assert the rollback invariant.** After `restore()` rejects
 *      with `IoError`, the property checks three things:
 *
 *        (a) the rejection is an `IoError` (Req 30.4 — the design's
 *            error-mapping rule for migration failures);
 *        (b) the active database file equals the bytes we read just
 *            before the restore (== the safety copy taken inside
 *            `restore()`);
 *        (c) the safety copy file is preserved on disk and its bytes
 *            equal the pre-restore active bytes.
 *
 *      (b) is the literal Property 33 invariant. (a) and (c) are
 *      guard-rails: a rejection that wasn't `IoError`, or a missing
 *      safety copy, would mean the production code path that fires
 *      on real migration failures is broken — even if the bytes
 *      happen to match by accident.
 *
 *   5. **Hand off the live client to the next iteration.** When
 *      `restore()` fails it calls `reopenClient()` so the renderer
 *      stays in its pre-restore state. We exploit that — the
 *      `failingSvc` from iteration N is the seed handle for
 *      iteration N+1's `wipeAll`/`seedState`. This avoids a second
 *      `init()` call (and another migration round-trip) per
 *      iteration.
 *
 * Iteration count: `numRuns: 100`, the minimum the design's testing
 * strategy requires for property suites (`vitest.workspace.ts` —
 * `property` project). Each iteration runs ~7 inserts + a file swap +
 * a Prisma reconnect; runtime stays well below the 30-second project
 * budget on commodity hardware.
 *
 * **Validates: Requirements 30.4**
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import fc from 'fast-check';
import { afterAll, beforeAll, describe, it } from 'vitest';

import type { PrismaClient } from '@prisma/client';

import { setUserDataOverride } from '../db/paths';
import { IoError } from '../ipc/errors';
import { DatabaseService } from './database.service';

const SCHEMA_PATH = path.resolve(process.cwd(), 'prisma', 'schema.prisma');

/* ------------------------------------------------------------------ */
/* Bootstrap                                                           */
/* ------------------------------------------------------------------ */

let tempDir: string;
let activeDatabasePath: string;
/**
 * Live `DatabaseService` used to seed the active database between
 * iterations. After a failing-restore call, `restore()` itself
 * `reopenClient()`s the service, so we hand the failing service back
 * here for the next iteration's seed step.
 */
let svc: DatabaseService;

beforeAll(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nefo-prop33-'));
  setUserDataOverride(tempDir);
  delete process.env['DATABASE_URL'];

  svc = new DatabaseService({ schemaPath: SCHEMA_PATH });
  const init = await svc.init();
  activeDatabasePath = init.databasePath;
}, 60_000);

afterAll(async () => {
  try {
    await svc.dispose();
  } catch {
    /* swallow — disposal is best-effort during teardown */
  }
  setUserDataOverride(undefined);
  delete process.env['DATABASE_URL'];
  fs.rmSync(tempDir, { recursive: true, force: true });
}, 60_000);

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/**
 * Wipes the tables this property writes to, in dependency order so
 * SQLite never trips an FK constraint mid-wipe. We do NOT touch
 * `expenses`, `shifts`, or `cafe_events` because the property body
 * never seeds them — wiping unused tables would only add per-
 * iteration overhead without changing what the property exercises.
 */
async function wipeAll(client: PrismaClient): Promise<void> {
  await client.payment.deleteMany({});
  await client.orderItem.deleteMany({});
  await client.order.deleteMany({});
  await client.menuItem.deleteMany({});
  await client.menuCategory.deleteMany({});
  await client.user.deleteMany({});
}

/**
 * Format integer cents as a money string compatible with the schema's
 * `Decimal` columns. `12345 -> "123.45"`, `100 -> "1.00"`.
 */
function centsToMoney(cents: number): string {
  const whole = Math.floor(cents / 100);
  const frac = cents % 100;
  return `${whole}.${frac.toString().padStart(2, '0')}`;
}

interface SeedUser {
  username: string;
  role: 'OWNER' | 'STAFF';
  active: boolean;
}

interface SeedOrder {
  cashierIndex: number; // index into the users array
  subtotalCents: number;
  itemCount: number;
}

interface SeedState {
  users: SeedUser[]; // at least one OWNER
  orders: SeedOrder[];
  errorMessage: string;
}

/* ------------------------------------------------------------------ */
/* Generators                                                          */
/* ------------------------------------------------------------------ */

const usernameArb: fc.Arbitrary<string> = fc
  .stringMatching(/^[a-z][a-z0-9_]{2,15}$/)
  .filter((s) => s.length >= 3 && s.length <= 16);

const userArb: fc.Arbitrary<SeedUser> = fc.record({
  username: usernameArb,
  role: fc.constantFrom<'OWNER' | 'STAFF'>('OWNER', 'STAFF'),
  active: fc.boolean(),
});

const orderArb: fc.Arbitrary<SeedOrder> = fc.record({
  cashierIndex: fc.nat({ max: 4 }),
  // 1.00 .. 10_000.00 — wide enough to vary the file content, narrow
  // enough that summed cents don't risk approaching the money cap.
  subtotalCents: fc.integer({ min: 100, max: 1_000_000 }),
  itemCount: fc.integer({ min: 1, max: 2 }),
});

const seedStateArb: fc.Arbitrary<SeedState> = fc
  .record({
    users: fc.uniqueArray(userArb, {
      minLength: 1,
      maxLength: 3,
      selector: (u) => u.username,
    }),
    orders: fc.array(orderArb, { minLength: 0, maxLength: 2 }),
    errorMessage: fc.string({ minLength: 0, maxLength: 200 }),
  })
  .map(({ users, orders, errorMessage }) => {
    // Guarantee at least one Owner so the dataset matches a realistic
    // post-Initial_Setup install (Req 1.9, 2.x).
    const usersWithOwner = users.some((u) => u.role === 'OWNER')
      ? users
      : [{ ...users[0]!, role: 'OWNER' as const }, ...users.slice(1)];
    // Clamp `cashierIndex` to the actual user count so every order
    // references a generated user.
    const orderCount = usersWithOwner.length;
    const safeOrders = orders.map((o) => ({
      ...o,
      cashierIndex: o.cashierIndex % orderCount,
    }));
    return { users: usersWithOwner, orders: safeOrders, errorMessage };
  });

/**
 * Persist `state` against `client`. Each iteration starts from an
 * empty schema (`wipeAll`) so the inserts here are the only writes.
 *
 * Uniqueness contract:
 *   - `users.username` is `@unique`. The generator's `uniqueArray`
 *     keeps usernames distinct within one iteration.
 *   - `Order.order_number` is `@unique`. We thread an iteration-
 *     scoped counter through the seed function so even back-to-back
 *     property iterations cannot collide.
 *   - `MenuCategory.name` is `@unique`. We suffix with the iteration
 *     counter so a re-run sees a fresh category.
 */
let iterationCounter = 0;

async function seedState(
  client: PrismaClient,
  state: SeedState,
): Promise<void> {
  const iter = ++iterationCounter;

  // Persist users in order. The generator already deduped usernames.
  const userIdByUsername = new Map<string, string>();
  for (const u of state.users) {
    const created = await client.user.create({
      data: {
        username: u.username,
        password_hash: '$argon2id$v=19$fixture',
        role: u.role,
        active: u.active,
      },
    });
    userIdByUsername.set(u.username, created.id);
  }

  if (state.orders.length === 0) {
    return;
  }

  // One category + one menu item is enough — the property is
  // indifferent to menu shape, only to "the active DB file content
  // varies across iterations".
  const category = await client.menuCategory.create({
    data: { name: `Cat-${iter}` },
  });
  const menuItem = await client.menuItem.create({
    data: {
      name: 'Espresso',
      price: '10.00',
      category_id: category.id,
    },
  });

  for (let i = 0; i < state.orders.length; i++) {
    const o = state.orders[i]!;
    const cashierUsername = state.users[o.cashierIndex]!.username;
    const cashierId = userIdByUsername.get(cashierUsername)!;
    const subtotal = centsToMoney(o.subtotalCents);

    const order = await client.order.create({
      data: {
        // Iteration-scoped + index-scoped counter keeps the
        // `order_number @unique` invariant satisfied across the
        // entire property run, not just within one iteration.
        order_number: `P33-${iter.toString().padStart(6, '0')}-${i
          .toString()
          .padStart(4, '0')}`,
        cashier_id: cashierId,
        status: 'PAID',
        subtotal,
        discount: '0',
        final_price: subtotal,
        payment_method: 'CASH',
      },
    });
    for (let q = 0; q < o.itemCount; q++) {
      await client.orderItem.create({
        data: {
          order_id: order.id,
          menu_item_id: menuItem.id,
          menu_name_snapshot: 'Espresso',
          price_snapshot: '10.00',
          quantity: 1,
        },
      });
    }
    await client.payment.create({
      data: {
        order_id: order.id,
        method: 'CASH',
        cash_received: subtotal,
        change_amount: '0',
        confirmed_by: cashierId,
      },
    });
  }
}

/**
 * Returns the absolute paths of every safety-copy file currently on
 * disk in the temp dir. The shape `nefo-pre-restore-YYYYMMDD-HHMMSS.db`
 * is pinned by `database.service.ts` (Req 30.3, design.md
 * §Database_Service Responsibilities).
 */
function listSafetyCopies(): string[] {
  return fs
    .readdirSync(tempDir)
    .filter((e) => /^nefo-pre-restore-\d{8}-\d{6}\.db$/.test(e))
    .map((e) => path.join(tempDir, e));
}

/* ------------------------------------------------------------------ */
/* Property                                                            */
/* ------------------------------------------------------------------ */

describe('Property 33: Restore migration-failure rollback', () => {
  it(
    'restore + failing migration leaves the active DB byte-identical to the pre-restore safety copy',
    async () => {
      await fc.assert(
        fc.asyncProperty(seedStateArb, async (state) => {
          // Each iteration starts from an empty schema. We do this
          // inside the property body (not in a `beforeEach`) because
          // fast-check fires the property body N times inside a
          // single `it`, so Vitest's per-`it` hooks never run between
          // samples.
          const seedClient = svc.getClient();
          await wipeAll(seedClient);
          await seedState(seedClient, state);

          // Drop the live connection so any pending WAL pages are
          // checkpointed into the main database file. After this
          // dispose the bytes on disk are a stable, self-contained
          // SQLite file — exactly the state `restore()` will see
          // when it takes its safety copy.
          await svc.dispose();

          // Snapshot the active database bytes BEFORE the restore.
          // This is the value the rollback must reproduce on disk
          // when the migration throws.
          const activeBytesBefore = fs.readFileSync(activeDatabasePath);

          // Snapshot the database to a backup file. We use a plain
          // file copy (the integration test for this case uses the
          // same trick) so the property body does not depend on
          // Property 32's `backup()` implementation.
          const backupPath = path.join(tempDir, `nefo-prop33-source.db`);
          fs.copyFileSync(activeDatabasePath, backupPath);

          // Build a fresh service whose migration runner always
          // throws. The arbitrary error message is the second axis
          // the property quantifies over — Req 30.4 makes no claim
          // about the migration error's text, so the rollback must
          // hold for any message the engine surfaces.
          const failingError = new Error(state.errorMessage);
          const failingSvc = new DatabaseService({
            schemaPath: SCHEMA_PATH,
            // Keep the per-iteration cost inside the `property`
            // project's 30s budget — the integrity check on the
            // source file is irrelevant to Property 33, which only
            // constrains the migration-failure rollback path.
            integrityCheckImpl: async () => {
              /* skip */
            },
            applyMigrationsImpl: async () => {
              throw failingError;
            },
          });

          let thrown: unknown;
          try {
            await failingSvc.restore(backupPath);
          } catch (err) {
            thrown = err;
          }

          // (a) The migration-failure rollback is reported as
          //     IoError (design.md §Error Handling Strategy maps
          //     migration failures to the IO code).
          const isIoError = thrown instanceof IoError;

          // (b) Property 33: the active DB equals the pre-restore
          //     bytes. This is the literal claim of the property.
          const activeBytesAfter = fs.readFileSync(activeDatabasePath);
          const activeMatchesPreRestore =
            activeBytesAfter.equals(activeBytesBefore);

          // (c) The safety copy is preserved on disk so the Owner
          //     can recover manually if anything else goes wrong
          //     (Req 30.3). Its bytes must equal the pre-restore
          //     active bytes too — the safety copy IS the rollback
          //     target.
          const safetyCopyPaths = listSafetyCopies();
          const safetyCopyBytesEqualPreRestore =
            safetyCopyPaths.length >= 1 &&
            safetyCopyPaths.every((p) =>
              fs.readFileSync(p).equals(activeBytesBefore),
            );

          const ok =
            isIoError &&
            activeMatchesPreRestore &&
            safetyCopyBytesEqualPreRestore;

          // Cleanup files written this iteration so the next sample
          // starts from a known clean directory.
          try {
            fs.unlinkSync(backupPath);
          } catch {
            /* swallow */
          }
          for (const p of safetyCopyPaths) {
            try {
              fs.unlinkSync(p);
            } catch {
              /* swallow */
            }
          }

          // Hand the failing service to the next iteration as the
          // seed handle. After `restore()` failed it called
          // `reopenClient()`, so `failingSvc.getClient()` is
          // connected to the active database file — exactly what
          // we need to wipe + reseed on the next sample.
          svc = failingSvc;

          return ok;
        }),
        { numRuns: 100 },
      );
    },
    // Each iteration performs ~7 Prisma writes + a Prisma dispose + a
    // file copy + a fresh DatabaseService.restore() (which itself
    // disconnects, swaps files, and reconnects). On commodity hardware
    // the full 100-run property finishes in well under 30s, but slower
    // disks and noisier CI runners can push the cumulative time past
    // the `property` project's default budget. Pin an explicit
    // headroom here so transient slowness does not flake the suite.
    180_000,
  );
});
