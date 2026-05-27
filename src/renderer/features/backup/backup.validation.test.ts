/**
 * Unit tests for `validateTargetDir` and `validateSrcPath`.
 *
 * Covers the renderer-side fast-fail rules used by `BackupPage` to
 * surface inline errors before the IPC round-trip (Req 27.6, 30.2,
 * 30.5). Authoritative validation lives in `Database_Service` and
 * is exercised by the integration tests under `src/main/services`.
 */
import { describe, expect, it } from 'vitest';

import {
  SOURCE_PATH_REQUIRED_MESSAGE,
  TARGET_DIR_REQUIRED_MESSAGE,
  validateSrcPath,
  validateTargetDir,
} from './backup.validation';

describe('validateTargetDir', () => {
  it('accepts a typical absolute directory path', () => {
    expect(validateTargetDir('/Users/owner/Backups')).toBeUndefined();
  });

  it('accepts a relative path (service revalidates)', () => {
    expect(validateTargetDir('backups')).toBeUndefined();
  });

  it('trims whitespace before validating', () => {
    expect(validateTargetDir('   /tmp/backups   ')).toBeUndefined();
  });

  it('rejects an empty input', () => {
    expect(validateTargetDir('')).toBe(TARGET_DIR_REQUIRED_MESSAGE);
  });

  it('rejects a whitespace-only input', () => {
    expect(validateTargetDir('   ')).toBe(TARGET_DIR_REQUIRED_MESSAGE);
  });
});

describe('validateSrcPath', () => {
  it('accepts a typical .db path', () => {
    expect(validateSrcPath('/tmp/nefo-20240101-120000.db')).toBeUndefined();
  });

  it('accepts a path with any extension (service magic-byte checks)', () => {
    expect(validateSrcPath('/tmp/some-file')).toBeUndefined();
  });

  it('trims whitespace before validating', () => {
    expect(validateSrcPath('   /tmp/backup.db   ')).toBeUndefined();
  });

  it('rejects an empty input', () => {
    expect(validateSrcPath('')).toBe(SOURCE_PATH_REQUIRED_MESSAGE);
  });

  it('rejects a whitespace-only input', () => {
    expect(validateSrcPath('   ')).toBe(SOURCE_PATH_REQUIRED_MESSAGE);
  });
});
