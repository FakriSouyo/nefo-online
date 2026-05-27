/**
 * Resolves on-disk paths used by Database_Service and related services.
 *
 * The SQLite file lives under the platform-specific Electron `userData`
 * directory (Req 1.2, design §First-Launch Migration in Production). Path
 * resolution is centralized here so tests can override the base directory
 * without touching the rest of the codebase.
 *
 * @see design.md §Build and Packaging
 */
import { app } from 'electron';
import path from 'node:path';

/** File name of the SQLite database. */
export const DATABASE_FILE_NAME = 'nefo.db';

/** Sub-directory under `userData` that holds backup files (Req 30). */
export const BACKUP_DIR_NAME = 'backups';

/** Sub-directory under `userData` that holds uploaded menu images (Req 6.9). */
export const MENU_IMAGES_DIR_NAME = path.join('images', 'menu');

/**
 * Override hook for tests and tooling. When set, all path helpers below
 * resolve against this directory instead of `app.getPath('userData')`. The
 * production code path never reads from this; only test bootstrapping does.
 */
let userDataOverride: string | undefined;

/**
 * Set the base data directory used by all path helpers in this module. The
 * override is consumed by every subsequent `getDatabasePath()` etc. call.
 * Pass `undefined` to clear and fall back to Electron's `userData`.
 *
 * @internal Test-only helper. Production callers must not invoke this.
 */
export function setUserDataOverride(dir: string | undefined): void {
  userDataOverride = dir;
}

/**
 * Returns the directory where Electron stores per-user application data.
 * Falls back to the test override when set so unit/integration tests can
 * point the database at a temporary directory without spinning up Electron.
 */
export function getUserDataDir(): string {
  if (userDataOverride !== undefined) {
    return userDataOverride;
  }
  return app.getPath('userData');
}

/**
 * Absolute path to the SQLite database file (Req 1.2).
 *
 * Example (Linux): `/home/<user>/.config/NEFO POS/nefo.db`.
 */
export function getDatabasePath(): string {
  return path.join(getUserDataDir(), DATABASE_FILE_NAME);
}

/**
 * Prisma datasource URL for the resolved database path. Used to set
 * `process.env.DATABASE_URL` before invoking `prisma migrate deploy` or
 * instantiating the `PrismaClient`.
 *
 * Prisma's SQLite driver expects a `file:` URL. Backslashes on Windows are
 * intentionally passed through — Prisma normalizes them.
 */
export function getDatabaseUrl(): string {
  return `file:${getDatabasePath()}`;
}

/**
 * Absolute path to the backups sub-directory (Req 30). Database_Service
 * creates this lazily on first backup.
 */
export function getBackupDir(): string {
  return path.join(getUserDataDir(), BACKUP_DIR_NAME);
}

/**
 * Absolute path to the menu-image upload directory (Req 6.9). Menu_Service
 * creates this lazily on first upload via `pathGuard`.
 */
export function getMenuImagesDir(): string {
  return path.join(getUserDataDir(), MENU_IMAGES_DIR_NAME);
}
