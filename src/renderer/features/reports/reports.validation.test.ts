/**
 * Unit tests for `validateSavePath` and `REPORT_TYPE_LABELS`.
 *
 * Mirrors the rules enforced by `Report_Generator.generatePdf`
 * (`report.service.ts`) and the inline-error UX from `ReportsPage`
 * (Req 17.3, 27.6). Pure functions, so these run in the unit suite
 * without a renderer environment.
 */
import { describe, expect, it } from 'vitest';

import { REPORT_TYPE_VALUES } from '@shared';

import {
  REPORT_TYPE_LABELS,
  REPORT_TYPE_ORDER,
  SAVE_PATH_EXTENSION_MESSAGE,
  SAVE_PATH_REQUIRED_MESSAGE,
  validateSavePath,
} from './reports.validation';

/* ------------------------------------------------------------------ */
/* validateSavePath                                                    */
/* ------------------------------------------------------------------ */

describe('validateSavePath', () => {
  it('accepts a typical absolute pdf path', () => {
    expect(validateSavePath('/tmp/report.pdf')).toBeUndefined();
  });

  it('accepts uppercase `.PDF` extension', () => {
    // Server-side `path.extname(...).toLowerCase()` accepts this case.
    expect(validateSavePath('/tmp/report.PDF')).toBeUndefined();
  });

  it('trims whitespace before validating', () => {
    expect(validateSavePath('   /tmp/report.pdf   ')).toBeUndefined();
  });

  it('rejects an empty input', () => {
    expect(validateSavePath('')).toBe(SAVE_PATH_REQUIRED_MESSAGE);
  });

  it('rejects a whitespace-only input', () => {
    expect(validateSavePath('   ')).toBe(SAVE_PATH_REQUIRED_MESSAGE);
  });

  it('rejects a path with no extension', () => {
    expect(validateSavePath('/tmp/report')).toBe(SAVE_PATH_EXTENSION_MESSAGE);
  });

  it('rejects a path with a non-pdf extension', () => {
    expect(validateSavePath('/tmp/report.txt')).toBe(
      SAVE_PATH_EXTENSION_MESSAGE,
    );
  });

  it('rejects a bare `.pdf` (no basename)', () => {
    expect(validateSavePath('.pdf')).toBe(SAVE_PATH_EXTENSION_MESSAGE);
  });
});

/* ------------------------------------------------------------------ */
/* REPORT_TYPE_LABELS / REPORT_TYPE_ORDER                              */
/* ------------------------------------------------------------------ */

describe('REPORT_TYPE_LABELS', () => {
  it('has a label for every value in REPORT_TYPE_VALUES', () => {
    for (const value of REPORT_TYPE_VALUES) {
      expect(REPORT_TYPE_LABELS[value]).toBeTypeOf('string');
      expect(REPORT_TYPE_LABELS[value].length).toBeGreaterThan(0);
    }
  });

  it('REPORT_TYPE_ORDER mirrors the canonical tuple', () => {
    expect(REPORT_TYPE_ORDER).toEqual(REPORT_TYPE_VALUES);
  });
});
