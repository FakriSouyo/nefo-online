/**
 * Unit tests: pure helpers in `database.service.ts`.
 *
 * Covers the `formatTimestamp` helper used by both the backup file
 * name (Req 30.1, Property 32) and the safety-copy file name used by
 * `restore()` (Req 30.3). The `restore()` round-trip and rollback
 * paths are covered by the integration test (`database.service.integration.test.ts`)
 * which needs a real on-disk SQLite to exercise the file swap.
 */
import { describe, expect, it } from 'vitest';

import { formatTimestamp } from './database.service';

describe('formatTimestamp', () => {
  it('formats a date as YYYYMMDD-HHMMSS', () => {
    // Constructed from local-time components so the assertion is
    // stable regardless of the test runner's timezone.
    const d = new Date(2025, 0, 7, 9, 5, 3);
    expect(formatTimestamp(d)).toBe('20250107-090503');
  });

  it('zero-pads single-digit fields', () => {
    const d = new Date(2025, 11, 31, 23, 59, 59);
    expect(formatTimestamp(d)).toBe('20251231-235959');
  });

  it('emits exactly 15 characters: 8 digits, dash, 6 digits', () => {
    const d = new Date(1999, 5, 15, 8, 30, 45);
    const formatted = formatTimestamp(d);
    expect(formatted).toMatch(/^\d{8}-\d{6}$/);
    expect(formatted.length).toBe(15);
  });
});
