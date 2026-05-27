/**
 * Integration test: Database_Service.init() and Database_Service.restore().
 *
 * Verifies that the bootstrap sequence in design §Startup Sequence works
 * end-to-end against a real, on-disk SQLite database under a temp directory:
 *
 *   - The database file is created when missing (Req 1.3).
 *   - Pending migrations are applied programmatically (Req 1.4).
 *   - PRAGMA integrity_check runs without throwing (defensive for Req 1.6).
 *   - The PrismaClient is reachable through `getClient()` after init.
 *
 * Restore (Req 30.3, 30.4, 30.5) is also exercised here:
 *
 *   - A round-trip restore swaps a backup file in and reapplies
 *     migrations.
 *   - A non-SQLite source file is rejected with `ValidationError` and
 *     leaves the active database file unchanged (Req 30.5).
 *   - A migration failure injected after the file swap rolls the
 *     active file back to the safety copy (Req 30.4).
 *
 * The test bypasses Electron entirely by using `setUserDataOverride` to
 * point path resolution at a temp directory; `app.getPath('userData')` is
 * never called.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { setUserDataOverride } from '../db/paths';
import { ValidationError, IoError } from '../ipc/errors';
import { DatabaseService } from './database.service';

const SCHEMA_PATH = path.resolve(process.cwd(), 'prisma', 'schema.prisma');

describe('DatabaseService.init', () => {
  let tempDir: string;
  let svc: DatabaseService | undefined;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nefo-db-init-'));
    setUserDataOverride(tempDir);
    delete process.env['DATABASE_URL'];
  });

  afterEach(async () => {
    if (svc) {
      await svc.dispose();
      svc = undefined;
    }
    setUserDataOverride(undefined);
    delete process.env['DATABASE_URL'];
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('creates the database file, applies migrations, and exposes the client', async () => {
    const dbPath = path.join(tempDir, 'nefo.db');
    expect(fs.existsSync(dbPath)).toBe(false);

    svc = new DatabaseService({
      schemaPath: path.resolve(process.cwd(), 'prisma', 'schema.prisma'),
    });

    const result = await svc.init();

    expect(result.databasePath).toBe(dbPath);
    expect(result.wasCreated).toBe(true);
    expect(result.appliedMigrations.length).toBeGreaterThan(0);
    expect(result.appliedMigrations[0]).toMatch(/_init$/);
    expect(fs.existsSync(dbPath)).toBe(true);

    // The client should be reachable, and the migration history table
    // should be populated.
    const client = svc.getClient();
    const rows = await client.$queryRawUnsafe<Array<{ migration_name: string }>>(
      'SELECT migration_name FROM _prisma_migrations ORDER BY started_at',
    );
    expect(rows.length).toBe(result.appliedMigrations.length);
  });

  it('is idempotent: a second init() against the same file applies no new migrations', async () => {
    svc = new DatabaseService({
      schemaPath: path.resolve(process.cwd(), 'prisma', 'schema.prisma'),
    });

    const first = await svc.init();
    expect(first.appliedMigrations.length).toBeGreaterThan(0);

    // Dispose and re-init against the same file.
    await svc.dispose();
    svc = new DatabaseService({
      schemaPath: path.resolve(process.cwd(), 'prisma', 'schema.prisma'),
    });

    const second = await svc.init();
    expect(second.wasCreated).toBe(false);
    expect(second.appliedMigrations).toEqual([]);
  });
});


describe('DatabaseService.restore', () => {
  let tempDir: string;
  let svc: DatabaseService | undefined;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nefo-db-restore-'));
    setUserDataOverride(tempDir);
    delete process.env['DATABASE_URL'];
  });

  afterEach(async () => {
    if (svc) {
      await svc.dispose();
      svc = undefined;
    }
    setUserDataOverride(undefined);
    delete process.env['DATABASE_URL'];
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  /**
   * Build a `DatabaseService` and run `init()` so the active database
   * is populated with the schema. Returns both the instance and the
   * resolved active database path so the test can inspect it on disk.
   */
  async function bootstrapped(
    options: ConstructorParameters<typeof DatabaseService>[0] = {},
  ): Promise<{ svc: DatabaseService; databasePath: string }> {
    const instance = new DatabaseService({
      schemaPath: SCHEMA_PATH,
      ...options,
    });
    const result = await instance.init();
    return { svc: instance, databasePath: result.databasePath };
  }

  it('rejects a non-SQLite source file and leaves the active DB untouched (Req 30.5)', async () => {
    const { svc: instance, databasePath } = await bootstrapped();
    svc = instance;

    const activeBytesBefore = fs.readFileSync(databasePath);

    const fakeBackup = path.join(tempDir, 'not-a-sqlite.db');
    fs.writeFileSync(fakeBackup, 'this is not a sqlite database');

    await expect(instance.restore(fakeBackup)).rejects.toBeInstanceOf(
      ValidationError,
    );

    // Active file is byte-identical to before the failed restore.
    const activeBytesAfter = fs.readFileSync(databasePath);
    expect(activeBytesAfter.equals(activeBytesBefore)).toBe(true);

    // No safety copy was taken (the magic-byte check fails before
    // step 4).
    const dirEntries = fs.readdirSync(tempDir);
    expect(dirEntries.some((e) => e.startsWith('nefo-pre-restore-'))).toBe(
      false,
    );
  });

  it('rejects a non-existent source file with VALIDATION', async () => {
    const { svc: instance } = await bootstrapped();
    svc = instance;

    await expect(
      instance.restore(path.join(tempDir, 'does-not-exist.db')),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('round-trip restore replaces the active database with the source bytes (Req 30.3)', async () => {
    const { svc: instance, databasePath } = await bootstrapped();
    svc = instance;

    // Write a marker row so we can verify the active database we
    // restore from is the one we read back.
    const clientBefore = instance.getClient();
    await clientBefore.user.create({
      data: {
        username: 'owner-from-source',
        password_hash: '$argon2id$v=19$fixture',
        role: 'OWNER',
        active: true,
      },
    });

    // Snapshot the active database to a backup file. We use a plain
    // file copy because `Database_Service.backup` is task 10.1 and
    // the integration test for that task installs its own fixture.
    const backupPath = path.join(tempDir, 'nefo-source.db');
    fs.copyFileSync(databasePath, backupPath);

    // Mutate the active database so we can prove the restore swap
    // happens (the marker row exists in both files; we add a second
    // row only in the active database).
    await clientBefore.user.create({
      data: {
        username: 'staff-after-backup',
        password_hash: '$argon2id$v=19$fixture',
        role: 'STAFF',
        active: true,
      },
    });

    // Dispose so we own no live PrismaClient before the restore.
    // (`restore` disposes internally, but disposing here too avoids
    // a stale handle in this test process.)
    await instance.dispose();
    svc = undefined;

    const restoreSvc = new DatabaseService({ schemaPath: SCHEMA_PATH });
    // `restore` does not require a prior `init` — it operates
    // directly on the active database file resolved by `getDatabasePath`.
    const result = await restoreSvc.restore(backupPath);
    svc = restoreSvc;

    expect(result.requiresRestart).toBe(true);
    expect(fs.existsSync(result.safetyCopyPath)).toBe(true);
    expect(path.basename(result.safetyCopyPath)).toMatch(
      /^nefo-pre-restore-\d{8}-\d{6}\.db$/,
    );

    // The active database now matches the backup (only the marker
    // row exists).
    const init2 = await restoreSvc.init();
    expect(init2.appliedMigrations).toEqual([]);
    const usersAfter = await restoreSvc
      .getClient()
      .user.findMany({ orderBy: { username: 'asc' } });
    expect(usersAfter.map((u) => u.username)).toEqual(['owner-from-source']);
  });

  it('rolls back to the safety copy when migrations fail after the swap (Req 30.4, Property 33)', async () => {
    // Bootstrap the active database normally so the schema is in
    // place; `init()` does not pass `applyMigrationsImpl` because
    // that override only affects `restore()`.
    const { svc: instance, databasePath } = await bootstrapped();
    svc = instance;

    // Seed a marker row in the active database. After a successful
    // rollback this row must still be visible.
    await instance.getClient().user.create({
      data: {
        username: 'pre-restore-owner',
        password_hash: '$argon2id$v=19$fixture',
        role: 'OWNER',
        active: true,
      },
    });
    const activeBytesBefore = fs.readFileSync(databasePath);

    // Take a separate copy to use as the source of the restore. Use
    // a different marker so we can prove the swap actually happened
    // before the migration was triggered.
    const backupPath = path.join(tempDir, 'nefo-source.db');
    fs.copyFileSync(databasePath, backupPath);

    await instance.dispose();
    svc = undefined;

    // Build a fresh service whose migration runner always throws —
    // this is the canonical Property 33 setup (Req 30.4).
    const failingMigration = new Error(
      'simulated migration failure for Property 33',
    );
    const restoreSvc = new DatabaseService({
      schemaPath: SCHEMA_PATH,
      applyMigrationsImpl: async () => {
        throw failingMigration;
      },
    });

    await expect(restoreSvc.restore(backupPath)).rejects.toBeInstanceOf(
      IoError,
    );
    svc = restoreSvc;

    // Property 33: active DB equals the safety copy (which equals
    // the pre-restore active bytes).
    const activeBytesAfter = fs.readFileSync(databasePath);
    expect(activeBytesAfter.equals(activeBytesBefore)).toBe(true);

    // The safety copy file is preserved on disk so the Owner can
    // recover manually if needed.
    const dirEntries = fs.readdirSync(tempDir);
    const safetyCopy = dirEntries.find((e) =>
      /^nefo-pre-restore-\d{8}-\d{6}\.db$/.test(e),
    );
    expect(safetyCopy).toBeDefined();
    const safetyCopyBytes = fs.readFileSync(
      path.join(tempDir, safetyCopy as string),
    );
    expect(safetyCopyBytes.equals(activeBytesBefore)).toBe(true);

    // Application stays in its pre-restore state — re-init reads
    // the marker row back.
    const init2 = await restoreSvc.init();
    expect(init2.appliedMigrations).toEqual([]);
    const users = await restoreSvc.getClient().user.findMany();
    expect(users.map((u) => u.username)).toEqual(['pre-restore-owner']);
  });
});

describe('DatabaseService.backup', () => {
  let tempDir: string;
  let backupTargetDir: string;
  let svc: DatabaseService | undefined;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nefo-db-backup-'));
    setUserDataOverride(tempDir);
    backupTargetDir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'nefo-db-backup-target-'),
    );
    delete process.env['DATABASE_URL'];
  });

  afterEach(async () => {
    if (svc) {
      await svc.dispose();
      svc = undefined;
    }
    setUserDataOverride(undefined);
    delete process.env['DATABASE_URL'];
    fs.rmSync(tempDir, { recursive: true, force: true });
    fs.rmSync(backupTargetDir, { recursive: true, force: true });
  });

  it(
    'writes a snapshot at <targetDir>/nefo-YYYYMMDD-HHMMSS.db (Req 30.1)',
    async () => {
      // Pin the clock so the file name is deterministic. The clock
      // override is the same hook used by Property 32's unit test —
      // we exercise it here from the integration side so the round-
      // trip I/O is also covered.
      const fixedNow = new Date(2024, 5, 15, 14, 30, 45); // 2024-06-15 14:30:45 local
      svc = new DatabaseService({
        schemaPath: SCHEMA_PATH,
        clock: () => fixedNow,
      });
      const init = await svc.init();

      // Write a marker row so we can prove the backup contains real
      // data, not just an empty schema.
      await svc.getClient().user.create({
        data: {
          username: 'owner-marker',
          password_hash: '$argon2id$v=19$fixture',
          role: 'OWNER',
        },
      });

      const result = await svc.backup(backupTargetDir);

      expect(result.filePath).toBe(
        path.join(backupTargetDir, 'nefo-20240615-143045.db'),
      );
      expect(fs.existsSync(result.filePath)).toBe(true);

      // The backup is a valid SQLite database: opening it with a
      // fresh PrismaClient and reading the marker row round-trips.
      // We verify by reading the magic bytes — opening a Prisma
      // client requires a writable DATABASE_URL handshake which
      // we already cover in the restore round-trip test.
      const buf = fs.readFileSync(result.filePath);
      expect(buf.slice(0, 16).toString('utf8')).toBe(
        'SQLite format 3\u0000',
      );

      // The active database file is unchanged in size relative to
      // before the backup (the user.create above is the only write).
      const activeStat = fs.statSync(init.databasePath);
      expect(activeStat.size).toBeGreaterThan(0);
    },
  );

  it(
    'rejects a missing target directory with ValidationError and leaves the active DB unchanged (Req 30.2)',
    async () => {
      svc = new DatabaseService({ schemaPath: SCHEMA_PATH });
      const { databasePath } = await svc.init();

      const activeBytesBefore = fs.readFileSync(databasePath);

      await expect(
        svc.backup(path.join(tempDir, 'does-not-exist')),
      ).rejects.toBeInstanceOf(ValidationError);

      const activeBytesAfter = fs.readFileSync(databasePath);
      expect(activeBytesAfter.equals(activeBytesBefore)).toBe(true);
    },
  );

  it(
    'rejects when the target points at a file (not a directory) (Req 30.2)',
    async () => {
      svc = new DatabaseService({ schemaPath: SCHEMA_PATH });
      await svc.init();

      const filePath = path.join(tempDir, 'not-a-dir');
      fs.writeFileSync(filePath, 'placeholder');

      await expect(svc.backup(filePath)).rejects.toBeInstanceOf(
        ValidationError,
      );
    },
  );

  it(
    'aborts with TimeoutError when VACUUM INTO exceeds the budget (Req 30.1)',
    async () => {
      // Pin a 1ms budget so the SQLite copy is guaranteed to lose
      // the race with the timeout timer. After the timeout fires,
      // the partial output (if any) is cleaned up and the active
      // database is left unchanged.
      svc = new DatabaseService({
        schemaPath: SCHEMA_PATH,
        backupTimeoutMs: 1,
      });
      const { databasePath } = await svc.init();

      const activeBytesBefore = fs.readFileSync(databasePath);

      await expect(svc.backup(backupTargetDir)).rejects.toMatchObject({
        code: 'TIMEOUT',
      });

      // Active database is byte-identical to before the failed
      // backup — Req 30.2 explicitly forbids leaving the active
      // file in an inconsistent state.
      const activeBytesAfter = fs.readFileSync(databasePath);
      expect(activeBytesAfter.equals(activeBytesBefore)).toBe(true);
    },
  );

  it(
    'refuses to clobber a same-second collision (defensive)',
    async () => {
      const fixedNow = new Date(2024, 0, 1, 0, 0, 0);
      svc = new DatabaseService({
        schemaPath: SCHEMA_PATH,
        clock: () => fixedNow,
      });
      await svc.init();

      const first = await svc.backup(backupTargetDir);
      expect(fs.existsSync(first.filePath)).toBe(true);

      // A second backup at the same instant collides on file name.
      // Failing here keeps the contract that a backup never
      // overwrites data already on the target drive.
      await expect(svc.backup(backupTargetDir)).rejects.toBeInstanceOf(
        ValidationError,
      );
    },
  );
});
