/**
 * Database_Service — opens (or creates) the local SQLite database, applies
 * pending migrations, and runs `PRAGMA integrity_check` before any other
 * service is allowed to read or write (Req 1.2–1.7, design §Startup
 * Sequence).
 *
 * Backup / restore (Req 30) extend the same class so the lifecycle of
 * the active SQLite file (open → migrate → integrity-check → close) is
 * owned in one place.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import {
  disconnectPrismaClient,
  getPrismaClient,
  setPrismaClientForTesting,
} from '../db/client';
import {
  applyMigrations,
  integrityCheck,
  resolveDefaultSchemaPath,
} from '../db/migrate';
import { getDatabasePath, getDatabaseUrl } from '../db/paths';
import { IoError, TimeoutError, ValidationError } from '../ipc/errors';

/**
 * Hard time budget for `backup()` (Req 30.1 — "within 30 seconds for
 * databases up to 100 MB"). Exposed for tests so they can drive the
 * timeout path with a small budget instead of waiting 30 seconds.
 */
export const BACKUP_TIMEOUT_MS = 30_000;

/** Result returned from `Database_Service.init()`. */
export interface DatabaseInitResult {
  /** Absolute path to the SQLite file that was opened or created. */
  databasePath: string;
  /** Migrations applied during this init call (empty when up-to-date). */
  appliedMigrations: string[];
  /**
   * `true` when the SQLite file did not exist on disk before this init
   * call. The caller can use this to decide whether to launch the
   * Initial_Setup_Flow (Req 1.9).
   */
  wasCreated: boolean;
}

/** Construction options. All optional — production code uses defaults. */
export interface DatabaseServiceOptions {
  /**
   * Override the schema file location. Production passes the unpacked
   * resources path; tests pass an absolute path to a fixture.
   */
  schemaPath?: string;
  /**
   * Test-only override for the migration runner used by `restore()`.
   *
   * `restore()` re-applies migrations after the active database file is
   * replaced (Req 30.3). The integration test for Property 33
   * (Req 30.4) needs to inject a migration failure after the file
   * swap so it can assert the rollback path puts the safety copy back
   * in place. Production callers omit this option and the default
   * `applyMigrations` from `db/migrate.ts` is used.
   *
   * @internal Test-only. Production callers MUST NOT pass this.
   */
  applyMigrationsImpl?: (schemaPath: string) => Promise<void>;
  /**
   * Test-only override for the integrity-check used to validate the
   * source file passed to `restore()` (Req 30.5). Defaults to
   * `integrityCheck` from `db/migrate.ts`. The function receives a
   * one-shot `PrismaClient` that has already been pointed at the
   * candidate file via `DATABASE_URL`; throwing rejects the restore
   * with `ValidationError`.
   *
   * @internal Test-only. Production callers MUST NOT pass this.
   */
  integrityCheckImpl?: (client: PrismaClient) => Promise<void>;
  /**
   * Test-only override for the `backup()` time budget (default
   * {@link BACKUP_TIMEOUT_MS} = 30s, Req 30.1). Tests pin this to a
   * small value so the timeout path can be exercised deterministically
   * without sleeping for 30 seconds.
   *
   * @internal Test-only. Production callers MUST NOT pass this.
   */
  backupTimeoutMs?: number;
  /**
   * Test-only override for the clock used to stamp the backup file
   * name (Req 30.1, Property 32 — `nefo-YYYYMMDD-HHMMSS.db`). Tests
   * pin a fixed `Date` so the resulting file path is deterministic.
   * Production callers omit this and `new Date()` is used.
   *
   * @internal Test-only. Production callers MUST NOT pass this.
   */
  clock?: () => Date;
}

/**
 * Opens (or creates) the local SQLite database and prepares it for use by
 * other services.
 *
 * Lifecycle:
 *   1. Resolve the database file path under `userData`.
 *   2. Set `process.env.DATABASE_URL` so Prisma picks up the resolved path.
 *   3. Create the parent directory and an empty database file if missing.
 *   4. Run `prisma migrate deploy` programmatically.
 *   5. Run `PRAGMA integrity_check`.
 *   6. Eagerly construct the PrismaClient singleton so the first IPC call
 *      does not pay connection-open latency.
 *
 * Any failure in steps 3–5 throws; the Main process surfaces the error to
 * `/db-error` (Req 1.6, 1.7).
 *
 * Restore (Req 30.3, 30.4, 30.5) is implemented by `restore(srcPath)`
 * — see that method's docstring for the safety-copy + migration
 * rollback semantics.
 */

/** Result returned from `Database_Service.restore()`. */
export interface DatabaseRestoreResult {
  /**
   * Absolute path to the safety copy taken just before the active
   * database was overwritten with the source file. The renderer
   * surfaces this so the Owner can confirm where the rollback target
   * lives (Req 30.3).
   */
  safetyCopyPath: string;
  /** Always `true` — the renderer must prompt the user to restart
   * the application before any service is exercised against the
   * restored data (Req 30.3). */
  requiresRestart: true;
}

/** Result returned from `Database_Service.backup()`. */
export interface DatabaseBackupResult {
  /**
   * Absolute path of the backup file written under `targetDir`. The
   * file name follows the canonical `nefo-YYYYMMDD-HHMMSS.db` shape
   * (Req 30.1, Property 32) so the renderer can surface the path in
   * the post-backup confirmation dialog.
   */
  filePath: string;
}

export class DatabaseService {
  private readonly schemaPath: string;
  private readonly applyMigrationsImpl: (schemaPath: string) => Promise<void>;
  private readonly integrityCheckImpl: (client: PrismaClient) => Promise<void>;
  private readonly backupTimeoutMs: number;
  private readonly clock: () => Date;
  private initialized = false;
  private client: PrismaClient | undefined;

  constructor(options: DatabaseServiceOptions = {}) {
    this.schemaPath = options.schemaPath ?? resolveDefaultSchemaPath();
    this.applyMigrationsImpl =
      options.applyMigrationsImpl ??
      (async (schemaPath: string) => {
        await applyMigrations(schemaPath);
      });
    this.integrityCheckImpl =
      options.integrityCheckImpl ??
      ((client: PrismaClient) => integrityCheck(client));
    this.backupTimeoutMs = options.backupTimeoutMs ?? BACKUP_TIMEOUT_MS;
    this.clock = options.clock ?? (() => new Date());
  }

  /**
   * Run the full bootstrap sequence. Safe to call multiple times — only the
   * first call performs work; subsequent calls return the cached result.
   */
  async init(): Promise<DatabaseInitResult> {
    if (this.initialized && this.client) {
      return {
        databasePath: getDatabasePath(),
        appliedMigrations: [],
        wasCreated: false,
      };
    }

    const databasePath = getDatabasePath();
    process.env['DATABASE_URL'] = getDatabaseUrl();

    const wasCreated = ensureDatabaseFileExists(databasePath);

    // Run migrations against the resolved file. The schema engine reads
    // the migrations folder relative to schemaPath.
    const { appliedMigrationNames } = await applyMigrations(this.schemaPath);

    // Build the singleton client now that the schema is in place. The
    // integrity check piggybacks on the same client so it sees the
    // post-migration state.
    this.client = getPrismaClient();

    await integrityCheck(this.client);

    this.initialized = true;
    return {
      databasePath,
      appliedMigrations: appliedMigrationNames,
      wasCreated,
    };
  }

  /**
   * Returns the live PrismaClient. Throws if `init()` has not run yet —
   * callers must wait for the bootstrap promise to resolve before reaching
   * for the client (Req 1.5 forbids serving IPC during init).
   */
  getClient(): PrismaClient {
    if (!this.initialized || !this.client) {
      throw new Error(
        '[nefo-pos] Database_Service.init() has not completed. ' +
          'IPC services must not be invoked before init resolves.',
      );
    }
    return this.client;
  }

  /**
   * Closes the database connection and resets internal state. Called from
   * the Electron `before-quit` hook. After `dispose()` the service must be
   * `init()`-ed again before reuse.
   */
  async dispose(): Promise<void> {
    await disconnectPrismaClient();
    this.client = undefined;
    this.initialized = false;
  }

  /**
   * Copy the active SQLite database to `targetDir` under a
   * timestamped file name (Req 30.1, Property 32 —
   * `nefo-YYYYMMDD-HHMMSS.db`).
   *
   * Lifecycle:
   *   1. Validate `targetDir` is a non-empty string and exists as a
   *      directory; reject with `ValidationError` otherwise so the
   *      renderer can surface a directed message (Req 30.2).
   *   2. Compose the canonical file name using the local-time clock.
   *      The file name MUST follow `nefo-YYYYMMDD-HHMMSS.db`.
   *   3. Refuse to overwrite an existing file at the target path —
   *      the timestamp granularity is one second, so a same-second
   *      collision is exotic but possible. Failing here keeps the
   *      semantics that a backup never destroys data on the target
   *      drive.
   *   4. Use SQLite's `VACUUM INTO` against the live PrismaClient so
   *      the destination is a hot, transactionally-consistent
   *      snapshot (no torn pages from concurrent writers, no WAL to
   *      merge later). The path is bound as a SQL parameter so a
   *      malicious target name cannot inject SQL.
   *   5. Wrap step 4 in a 30-second time budget (Req 30.1). If the
   *      budget elapses, attempt to clean up any partial output and
   *      reject with `TimeoutError`.
   *   6. On any failure (validation, IO, timeout) leave the active
   *      database file untouched (Req 30.2). Partial output at the
   *      target path is best-effort cleaned up so a retry does not
   *      see a half-written file.
   *
   * The active database file itself is never moved or modified —
   * `VACUUM INTO` reads the source pages and writes them to a new
   * file, so no concurrent writer is blocked beyond the SQLite
   * shared-lock duration.
   *
   * @param targetDir Absolute path of the directory the Owner picked
   *   in the file dialog. The directory MUST already exist.
   * @returns The absolute path of the resulting backup file.
   *
   * @throws {ValidationError} when `targetDir` is empty, missing, or
   *   not a directory; or when the resulting file path collides with
   *   an existing file (one-second granularity).
   * @throws {IoError} on any file-system error (unwritable target,
   *   low disk, interrupted copy). The active database is unchanged.
   * @throws {TimeoutError} when `VACUUM INTO` does not finish within
   *   the time budget. The active database is unchanged.
   */
  async backup(targetDir: string): Promise<DatabaseBackupResult> {
    // Step 1: structural validation. Anything that fails here is the
    // renderer's fault — the dialog should hand us an existing
    // directory. Use ValidationError so the IPC envelope surfaces
    // the failing field.
    if (typeof targetDir !== 'string' || targetDir.length === 0) {
      throw new ValidationError('targetDir', 'Backup target directory is required');
    }

    let stat: fs.Stats;
    try {
      stat = fs.statSync(targetDir);
    } catch {
      throw new ValidationError(
        'targetDir',
        'Backup target directory does not exist',
      );
    }
    if (!stat.isDirectory()) {
      throw new ValidationError(
        'targetDir',
        'Backup target must be a directory',
      );
    }

    // Step 2: compose the file name. The shape is pinned by Property
    // 32; tests for that property assert the regex on the returned
    // path.
    const fileName = `nefo-${formatTimestamp(this.clock())}.db`;
    const filePath = path.join(targetDir, fileName);

    // Step 3: refuse to clobber. Using O_CREAT|O_EXCL semantics via
    // fs.openSync with 'wx' would also work, but `existsSync` keeps
    // the error path uniform with the rest of the file-system checks
    // above.
    if (fs.existsSync(filePath)) {
      throw new ValidationError(
        'targetDir',
        `A backup already exists at ${filePath}`,
      );
    }

    // Step 4 + 5: VACUUM INTO under a hard time budget. We resolve
    // the live PrismaClient through `getClient()` so the standard
    // "init() must run first" guard fires if the Owner somehow
    // triggers a backup before bootstrap finishes.
    const client = this.getClient();

    // SQLite's VACUUM INTO accepts a quoted string literal but not a
    // parameter in every driver. Prisma's `$executeRawUnsafe`
    // forwards the SQL text to the engine without parameterisation,
    // so we MUST escape any embedded single quotes in `filePath`
    // ourselves to prevent SQL injection through a malicious target
    // path. Single quotes are doubled per SQLite's standard literal
    // escaping rules; backslashes are passed through unchanged
    // because SQLite does not interpret them.
    const escapedPath = filePath.replace(/'/g, "''");
    const sql = `VACUUM INTO '${escapedPath}'`;

    try {
      await withTimeout(
        client.$executeRawUnsafe(sql),
        this.backupTimeoutMs,
        'Backup timed out',
      );
    } catch (err) {
      // Best-effort cleanup of any partial output. SQLite typically
      // unlinks the target itself when VACUUM INTO fails, but a
      // process kill or filesystem error mid-write may leave a
      // partial file. We swallow cleanup errors because the primary
      // error is more informative to the caller.
      try {
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      } catch {
        /* swallow */
      }

      // Preserve the typed error if we already raised one.
      if (err instanceof TimeoutError) {
        throw err;
      }
      throw new IoError(`Backup failed: ${describeError(err)}`);
    }

    // Defensive sanity check: VACUUM INTO must produce a file. A
    // missing file here would indicate the SQLite engine succeeded
    // silently, which would be a bug — surface as IoError so the
    // renderer does not show a "success" toast pointing at a path
    // that does not exist.
    if (!fs.existsSync(filePath)) {
      throw new IoError('Backup failed: target file was not created');
    }

    return { filePath };
  }

  /**
   * Restore the active database from a previously taken backup file
   * (Req 30.3, 30.4, 30.5).
   *
   * Lifecycle:
   *   1. Validate `srcPath` exists, is a regular file, and starts with
   *      the SQLite magic bytes (`"SQLite format 3\0"`) — protects
   *      against an Owner accidentally selecting a non-database file
   *      (Req 30.5).
   *   2. Open a one-shot `PrismaClient` against `srcPath` and run
   *      `PRAGMA integrity_check` so a corrupt SQLite file is rejected
   *      before anything on disk is touched (Req 30.5).
   *   3. Disconnect the live `PrismaClient` so the active database file
   *      is closed cleanly. Any in-flight WAL / journal data is flushed.
   *   4. Take a safety copy of the active database with name
   *      `nefo-pre-restore-YYYYMMDD-HHMMSS.db` next to it (Req 30.3).
   *   5. Replace the active database file with the source bytes.
   *   6. Re-apply migrations. On failure (Req 30.4):
   *        a. Restore the safety copy over the active file.
   *        b. Re-init the live client so the application stays in its
   *           pre-restore state.
   *        c. Re-throw an `IoError` whose message names the rollback
   *           and surfaces the original migration-failure message.
   *   7. Reset internal state and let the caller prompt for a restart
   *      (Req 30.3) — `init()` runs again on the next launch.
   *
   * The active database is left in one of two states on return:
   *   - Success: replaced with `srcPath`'s contents and migrated.
   *   - Failure: equal to the safety copy taken in step 4.
   *
   * In both states the safety copy file is preserved on disk so the
   * Owner can recover manually if anything else goes wrong.
   *
   * @throws {ValidationError} on `srcPath` magic-byte / integrity
   *   failure (Req 30.5). The active database is not touched.
   * @throws {IoError} on file-system failure (missing source, copy
   *   error) before the swap, on migration failure with rollback, or
   *   on rollback failure (the latter being the worst case — the
   *   error message names the safety copy path so manual recovery is
   *   possible).
   */
  async restore(srcPath: string): Promise<DatabaseRestoreResult> {
    if (typeof srcPath !== 'string' || srcPath.length === 0) {
      throw new ValidationError('srcPath', 'Invalid backup file');
    }

    // 1) Magic-byte sniff before any other work — opening a Prisma
    //    client against a non-SQLite file produces confusing errors.
    let stat: fs.Stats;
    try {
      stat = fs.statSync(srcPath);
    } catch {
      throw new ValidationError('srcPath', 'Invalid backup file');
    }
    if (!stat.isFile()) {
      throw new ValidationError('srcPath', 'Invalid backup file');
    }

    if (!hasSqliteMagic(srcPath)) {
      throw new ValidationError('srcPath', 'Invalid backup file');
    }

    // 2) Run PRAGMA integrity_check against the candidate file using a
    //    one-shot PrismaClient. We restore `process.env.DATABASE_URL`
    //    afterwards so the live client (if any) stays consistent.
    await this.integrityCheckSource(srcPath);

    // 3) Close the live PrismaClient so the file lock is released
    //    before we copy/swap on disk. Some platforms (Windows in
    //    particular) refuse to overwrite a file that another handle
    //    has open.
    await disconnectPrismaClient();
    this.client = undefined;
    this.initialized = false;

    const databasePath = getDatabasePath();

    // 4) Take the safety copy. Naming follows Req 30.3:
    //    `nefo-pre-restore-YYYYMMDD-HHMMSS.db`.
    const safetyCopyPath = path.join(
      path.dirname(databasePath),
      `nefo-pre-restore-${formatTimestamp(new Date())}.db`,
    );
    try {
      fs.copyFileSync(databasePath, safetyCopyPath);
    } catch (err) {
      // Re-init the client so the renderer can continue working
      // against the unchanged active file (Req 30.2 spirit — leave
      // the active DB untouched on failure).
      await this.reopenClient();
      throw new IoError(
        `Failed to take safety copy before restore: ${describeError(err)}`,
      );
    }

    // 5) Replace the active database file with the source bytes.
    try {
      fs.copyFileSync(srcPath, databasePath);
    } catch (err) {
      // Active file may have been left in a half-written state;
      // restore the safety copy and re-throw.
      try {
        fs.copyFileSync(safetyCopyPath, databasePath);
      } catch {
        /* fall through — the IoError below names the safety copy */
      }
      await this.reopenClient();
      throw new IoError(
        `Failed to replace active database during restore: ${describeError(err)}. ` +
          `Safety copy preserved at ${safetyCopyPath}.`,
      );
    }

    // 6) Re-run migrations against the restored file. A failure here
    //    is the rollback case (Req 30.4).
    process.env['DATABASE_URL'] = getDatabaseUrl();
    try {
      await this.applyMigrationsImpl(this.schemaPath);
    } catch (err) {
      const migrationMessage = describeError(err);
      // Roll back: copy the safety copy back over the active file.
      try {
        fs.copyFileSync(safetyCopyPath, databasePath);
      } catch (rollbackErr) {
        // Worst case: the rollback itself failed. Re-init the
        // client against the failed restore (it may still open) so
        // we can surface a useful error, but name the safety copy
        // path so the Owner can recover manually.
        await this.reopenClient();
        throw new IoError(
          `Restore migration failed and rollback to safety copy failed: ${describeError(
            rollbackErr,
          )}. Safety copy preserved at ${safetyCopyPath}. ` +
            `Original migration error: ${migrationMessage}.`,
        );
      }

      // Re-init the client so the application stays in its
      // pre-restore state.
      await this.reopenClient();
      throw new IoError(
        `Restore reverted: migration failed (${migrationMessage}). ` +
          `Active database rolled back to safety copy (${safetyCopyPath}).`,
      );
    }

    // 7) Success. Drop the live client so the next service call
    //    re-creates it against the new file. The caller must prompt
    //    the user to restart (Req 30.3) — we leave `initialized`
    //    false so any stray service call before restart fails fast
    //    via `getClient()`.
    return { safetyCopyPath, requiresRestart: true };
  }

  /**
   * Run `PRAGMA integrity_check` against a candidate database file
   * without touching the live client. Restores
   * `process.env.DATABASE_URL` to its previous value before returning
   * so the rest of the restore sequence sees the unchanged
   * environment.
   */
  private async integrityCheckSource(srcPath: string): Promise<void> {
    const previousUrl = process.env['DATABASE_URL'];
    const candidateClient = new PrismaClient({
      datasources: { db: { url: `file:${srcPath}` } },
    });
    try {
      await this.integrityCheckImpl(candidateClient);
    } catch (err) {
      throw new ValidationError(
        'srcPath',
        `Invalid backup file: ${describeError(err)}`,
      );
    } finally {
      try {
        await candidateClient.$disconnect();
      } catch {
        /* swallow — disconnect is best-effort */
      }
      if (previousUrl === undefined) {
        delete process.env['DATABASE_URL'];
      } else {
        process.env['DATABASE_URL'] = previousUrl;
      }
    }
  }

  /**
   * Re-construct the live PrismaClient against the current active
   * database file. Used by the restore-failure paths so the
   * application stays usable after the failed operation.
   */
  private async reopenClient(): Promise<void> {
    process.env['DATABASE_URL'] = getDatabaseUrl();
    setPrismaClientForTesting(undefined);
    this.client = getPrismaClient();
    this.initialized = true;
  }
}

/* ------------------------------------------------------------------ */
/* File helpers                                                        */
/* ------------------------------------------------------------------ */

/**
 * Wrap `task` in a hard time budget. Resolves with the task's value
 * when the task completes first; rejects with `TimeoutError(message)`
 * when `ms` elapses first.
 *
 * Mirrors the helper of the same name in `printer.service.ts` (Req
 * 22.7, 30s budget). Kept local to this module so backup behaviour
 * does not depend on the printer subsystem.
 */
async function withTimeout<T>(
  task: Promise<T>,
  ms: number,
  message: string,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TimeoutError(message)), ms);
    if (timer !== undefined && typeof timer.unref === 'function') {
      timer.unref();
    }
  });
  try {
    return await Promise.race([task, timeoutPromise]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/**
 * Header bytes every SQLite database file starts with — the literal
 * ASCII string `"SQLite format 3\0"` (16 bytes). See
 * https://www.sqlite.org/fileformat.html §1.3.
 */
const SQLITE_MAGIC = Buffer.from('SQLite format 3\u0000', 'utf8');

/**
 * Returns `true` when the first 16 bytes of `filePath` exactly match
 * the SQLite header. The check is cheap (one read of 16 bytes) and
 * lets us reject obviously-wrong files before paying the cost of
 * opening a Prisma client (Req 30.5).
 */
function hasSqliteMagic(filePath: string): boolean {
  let fd: number | undefined;
  try {
    fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(SQLITE_MAGIC.length);
    const bytesRead = fs.readSync(fd, buf, 0, SQLITE_MAGIC.length, 0);
    if (bytesRead < SQLITE_MAGIC.length) {
      return false;
    }
    return buf.equals(SQLITE_MAGIC);
  } catch {
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        /* swallow */
      }
    }
  }
}

/**
 * Format a `Date` as `YYYYMMDD-HHMMSS` in the local timezone. Used by
 * both the backup file name (Req 30.1, Property 32) and the safety
 * copy file name (Req 30.3).
 *
 * Local time is intentional — the user picks the file in a desktop
 * file dialog, so the timestamp must read as the wall-clock time the
 * Owner saw when they triggered the restore.
 */
export function formatTimestamp(date: Date): string {
  const pad = (n: number): string => n.toString().padStart(2, '0');
  const y = date.getFullYear().toString().padStart(4, '0');
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  return `${y}${m}${d}-${hh}${mm}${ss}`;
}

/** Best-effort `Error → string` so callers always get a readable reason. */
function describeError(err: unknown): string {
  if (err instanceof Error) {
    return err.message || err.name || 'Unknown error';
  }
  return String(err);
}

/**
 * Creates the parent directory and an empty database file if it does not
 * already exist. Returns `true` when a new file was created, `false` when
 * the file was already present (Req 1.3).
 */
function ensureDatabaseFileExists(databasePath: string): boolean {
  const parentDir = path.dirname(databasePath);
  fs.mkdirSync(parentDir, { recursive: true });

  if (fs.existsSync(databasePath)) {
    return false;
  }

  // SQLite is happy to open a brand-new empty file; the migrate engine will
  // populate it with the schema. We use `wx` to avoid clobbering a file
  // that appeared between the `existsSync` check and this `writeFile` call
  // (e.g., a parallel process creating the file).
  try {
    fs.writeFileSync(databasePath, '', { flag: 'wx' });
    return true;
  } catch (error: unknown) {
    // EEXIST means another caller raced us; treat as "already present".
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: unknown }).code === 'EEXIST'
    ) {
      return false;
    }
    throw error;
  }
}
