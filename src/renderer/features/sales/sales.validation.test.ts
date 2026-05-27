/**
 * Unit tests for the Sales History filter validators.
 *
 * Covers the rules from Req 12.2 / 12.3 / 12.10 that
 * `validateSalesRange` and `validateSalesSearch` enforce on the
 * client side before the IPC round-trip.
 */
import { describe, expect, it } from 'vitest';

import {
  DATE_FORMAT_MESSAGE,
  SEARCH_MAX_LENGTH,
  validateSalesRange,
  validateSalesSearch,
} from './sales.validation';

/* ------------------------------------------------------------------ */
/* validateSalesRange (Req 12.2, 12.10)                                */
/* ------------------------------------------------------------------ */

describe('validateSalesRange', () => {
  it('accepts an empty range (no filter)', () => {
    expect(validateSalesRange('', '')).toBeUndefined();
  });

  it('accepts a from-only range', () => {
    expect(validateSalesRange('2024-06-01', '')).toBeUndefined();
  });

  it('accepts a to-only range', () => {
    expect(validateSalesRange('', '2024-06-30')).toBeUndefined();
  });

  it('accepts a valid full range', () => {
    expect(
      validateSalesRange('2024-06-01', '2024-06-30'),
    ).toBeUndefined();
  });

  it('rejects a malformed from date', () => {
    expect(validateSalesRange('not-a-date', '2024-06-30')).toBe(
      DATE_FORMAT_MESSAGE,
    );
  });

  it('rejects a calendar-invalid to date (Req 12.2)', () => {
    expect(validateSalesRange('2024-06-01', '2024-02-30')).toBe(
      DATE_FORMAT_MESSAGE,
    );
  });

  it('rejects from after to (Req 12.10)', () => {
    expect(validateSalesRange('2024-06-30', '2024-06-01')).toBe(
      'Invalid date range',
    );
  });

  it('accepts equal from and to', () => {
    expect(
      validateSalesRange('2024-06-01', '2024-06-01'),
    ).toBeUndefined();
  });
});

/* ------------------------------------------------------------------ */
/* validateSalesSearch (Req 12.3)                                      */
/* ------------------------------------------------------------------ */

describe('validateSalesSearch', () => {
  it('treats empty input as no filter', () => {
    expect(validateSalesSearch('')).toEqual({ kind: 'ok', value: null });
  });

  it('treats whitespace-only input as no filter (Req 12.3)', () => {
    expect(validateSalesSearch('   ')).toEqual({
      kind: 'ok',
      value: null,
    });
  });

  it('returns the trimmed needle for normal input', () => {
    expect(validateSalesSearch('  20240601-0001  ')).toEqual({
      kind: 'ok',
      value: '20240601-0001',
    });
  });

  it('accepts input at the maximum length', () => {
    const needle = 'a'.repeat(SEARCH_MAX_LENGTH);
    expect(validateSalesSearch(needle)).toEqual({
      kind: 'ok',
      value: needle,
    });
  });

  it('rejects input longer than the cap', () => {
    const needle = 'a'.repeat(SEARCH_MAX_LENGTH + 1);
    expect(validateSalesSearch(needle)).toEqual({
      kind: 'error',
      message: `Search must be ${SEARCH_MAX_LENGTH} characters or fewer`,
    });
  });
});
