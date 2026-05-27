/**
 * Renderer-side validators for the Backup / Restore page.
 *
 * Mirrors the structural rules enforced by `Database_Service.backup`
 * and `Database_Service.restore` (`src/main/services/database.service.ts`)
 * so the Owner gets immediate inline feedback before the IPC round-trip.
 *
 * Note that authoritative validation is intentionally left to the main
 * process — the renderer cannot stat the filesystem (no Node access in
 * the renderer per Req 28.1, 28.4) so it cannot tell whether
 * `targetDir` exists, is writable, or whether `srcPath` points at a
 * valid SQLite file. We only catch the "obviously empty" cases here so
 * the user is not penalised by an IPC round-trip for a typo before
 * they have typed anything.
 *
 * Keeping validators in a dedicated module mirrors the pattern used by
 * `features/reports/reports.validation.ts` and
 * `features/settings/settings.validation.ts`: pure functions that are
 * trivially unit-testable.
 *
 * @see Requirements 30.1, 30.2, 30.3, 30.5
 */

/** Unified error message for empty backup target directory paths. */
export const TARGET_DIR_REQUIRED_MESSAGE =
  'Backup target directory is required.';

/** Unified error message for empty backup source paths. */
export const SOURCE_PATH_REQUIRED_MESSAGE = 'Backup file to restore is required.';

/**
 * Validate the typed `targetDir` for a backup.
 *
 * Returns a single inline message on failure or `undefined` on
 * success. Existence and writability are enforced authoritatively by
 * `Database_Service.backup` (Req 30.2) — failures bubble back over
 * the IPC envelope as `VALIDATION` / `IO` errors with messages we
 * surface verbatim.
 */
export function validateTargetDir(input: string): string | undefined {
  if (input.trim().length === 0) {
    return TARGET_DIR_REQUIRED_MESSAGE;
  }
  return undefined;
}

/**
 * Validate the typed `srcPath` for a restore.
 *
 * Returns a single inline message on failure or `undefined` on
 * success. The SQLite magic-byte check and integrity check live in
 * `Database_Service.restore` (Req 30.5) and surface as `VALIDATION`
 * errors with the canonical "Invalid backup file" message.
 */
export function validateSrcPath(input: string): string | undefined {
  if (input.trim().length === 0) {
    return SOURCE_PATH_REQUIRED_MESSAGE;
  }
  return undefined;
}
