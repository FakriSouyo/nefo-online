/**
 * Minimal ambient typings for `@prisma/migrate`.
 *
 * `@prisma/migrate` is documented as Prisma's internal CLI helper and does
 * not ship `.d.ts` files. We only consume the small surface area required
 * for programmatic `migrate deploy` (design §First-Launch Migration in
 * Production), so a hand-rolled declaration is enough — and far smaller
 * than pulling in an unmaintained third-party `@types/...` package.
 *
 * Keep this in sync with `node_modules/@prisma/migrate@5.22.0` exports. If
 * Prisma is upgraded, re-inspect `Migrate.prototype` and adjust.
 */
declare module '@prisma/migrate' {
  /** Reply shape returned by the schema engine for `applyMigrations`. */
  export interface ApplyMigrationsOutput {
    /** Migration directory names (e.g., `20260523181410_init`). */
    appliedMigrationNames: string[];
  }

  /**
   * Thin wrapper around the Schema Engine subprocess. Only the subset
   * needed for production deploy is typed here.
   */
  export class Migrate {
    constructor(schemaPath?: string, enabledPreviewFeatures?: string[]);

    /** Apply all pending migrations against the configured database. */
    applyMigrations(): Promise<ApplyMigrationsOutput>;

    /** Stop the underlying schema-engine subprocess. */
    stop(): void;
  }
}
