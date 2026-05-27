/**
 * Programmatic `prisma migrate deploy` and post-migration integrity check.
 *
 * In production builds the `prisma` CLI is not packaged. The design
 * (§First-Launch Migration in Production) prescribes invoking the
 * Schema/Migrate engine programmatically so the bundled app can apply
 * pending migrations without shelling out. This module wraps that
 * machinery, plus a `PRAGMA integrity_check` follow-up (Req 1.4, 1.6, 1.7).
 *
 * Implementation note — `@prisma/internals` vs `@prisma/migrate`:
 * The design references `@prisma/internals` (`createMigrate({...}).
 * applyMigrations()`). In Prisma `5.22.x` (the pinned version in
 * `package.json`) `createMigrate` is no longer re-exported from
 * `@prisma/internals`; the same Schema/Migrate engine is reached through
 * `new Migrate(schemaPath).applyMigrations()` in `@prisma/migrate`. Both
 * packages drive the same schema-engine subprocess and binary, so the
 * design intent — shipping the migration engine and invoking it
 * programmatically — is preserved. If Prisma reintroduces `createMigrate`
 * in a future release, this is the only file that needs to change.
 *
 * The Prisma engine binary lives under `node_modules/@prisma/engines` and
 * must be `asarUnpack`-ed in `electron-builder.yml` so it can be `chmod +x`'d
 * at runtime (Req 1.10, design §Build and Packaging).
 *
 * @see design.md §Build and Packaging
 * @see design.md §First-Launch Migration in Production
 */
import { PrismaClient } from '@prisma/client';
import { Migrate } from '@prisma/migrate';
import path from 'node:path';

/** Result of a successful migrate-deploy run. */
export interface ApplyMigrationsResult {
  /** Migration directory names that were applied during this call. Empty
   * when the database was already up to date. */
  appliedMigrationNames: string[];
}

/**
 * Resolves the absolute path to `prisma/schema.prisma` shipped with the
 * application. The path is relative to the project root in development and
 * to the unpacked resources directory in production builds.
 *
 * Production layout (electron-builder packs `prisma/schema.prisma` and
 * `prisma/migrations/**` via the `files:` glob):
 *
 *   <resources>/app.asar/prisma/schema.prisma         (when asar:true)
 *   <resources>/app/prisma/schema.prisma              (when asar:false)
 *
 * `app.getAppPath()` returns the asar root in either case, but importing
 * `electron` here would couple this module to Electron and break the
 * Vitest integration tests (which run in plain Node). Callers that need
 * the production path therefore pass an explicit, absolute `schemaPath`
 * — see `Database_Service` and `src/main/index.ts` for the production
 * wiring.
 *
 * Callers can override the result for tests via the `schemaPath` argument
 * to `applyMigrations`/`integrityCheck`.
 */
export function resolveDefaultSchemaPath(): string {
  // In dev (`npm run dev`) cwd === project root.
  // In production `process.resourcesPath` points at the unpacked resources
  // directory; the prisma folder is shipped as `extraResources` per
  // electron-builder.yml and resolved by Database_Service before this is
  // called. We default to a project-relative path so unit tests work; the
  // production caller passes an explicit, absolute path.
  return path.resolve(process.cwd(), 'prisma', 'schema.prisma');
}

/**
 * Applies any pending migrations from `prisma/migrations` against the
 * database referenced by `process.env.DATABASE_URL`. Equivalent to running
 * `prisma migrate deploy` from the CLI but without spawning a child process.
 *
 * @param schemaPath Absolute path to the schema file. The migrations folder
 *   is resolved as `<dirname(schemaPath)>/migrations` (the `Migrate` class
 *   does this automatically).
 *
 * @returns The migration directory names applied during this invocation.
 *
 * @throws if `process.env.DATABASE_URL` is unset, the migrations folder is
 *   missing, or the engine reports a failure. Database_Service routes those
 *   errors to the `/db-error` screen (Req 1.6, 1.7).
 */
export async function applyMigrations(
  schemaPath: string = resolveDefaultSchemaPath(),
): Promise<ApplyMigrationsResult> {
  if (!process.env['DATABASE_URL']) {
    throw new Error(
      '[nefo-pos] DATABASE_URL must be set before applying migrations.',
    );
  }

  const migrate = new Migrate(schemaPath);
  try {
    const { appliedMigrationNames } = await migrate.applyMigrations();
    return { appliedMigrationNames };
  } finally {
    // The Migrate instance owns a long-lived child process (the schema
    // engine). Stop it so the Electron main process can exit cleanly.
    migrate.stop();
  }
}

/**
 * Runs `PRAGMA integrity_check` against the resolved SQLite file. SQLite
 * returns the literal string `'ok'` on a clean database; anything else
 * indicates corruption and is bubbled up so Database_Service can route to
 * the `/db-error` screen (Req 1.6, 1.7).
 *
 * @param db Optional Prisma client. When omitted, a temporary client is
 *   constructed from the current `DATABASE_URL` and disconnected before
 *   returning so this function can be called before the singleton is
 *   initialized.
 */
export async function integrityCheck(db?: PrismaClient): Promise<void> {
  const ownsClient = db === undefined;
  const client = db ?? new PrismaClient();
  try {
    // `PRAGMA integrity_check` returns one or more rows. The first row's
    // single column is `'ok'` for a healthy database. We inspect every
    // returned row defensively because a corrupt database can yield
    // multiple error rows.
    const rows = await client.$queryRawUnsafe<Array<Record<string, unknown>>>(
      'PRAGMA integrity_check;',
    );

    if (!Array.isArray(rows) || rows.length === 0) {
      throw new Error(
        '[nefo-pos] PRAGMA integrity_check returned no rows.',
      );
    }

    for (const row of rows) {
      const message = Object.values(row)[0];
      if (typeof message !== 'string' || message.toLowerCase() !== 'ok') {
        throw new Error(
          `[nefo-pos] SQLite integrity check failed: ${String(message)}`,
        );
      }
    }
  } finally {
    if (ownsClient) {
      await client.$disconnect();
    }
  }
}
