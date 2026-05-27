/**
 * Unit tests for `validateCustomRange` and `buildPeriod`.
 *
 * Mirrors the rules enforced by `Bookkeeping_Service.aggregate`
 * (`bookkeeping.service.ts`) and the inline-error UX from
 * `BookkeepingPage` (Req 16.1, 16.3, 16.4, 27.6). Pure functions, so
 * these run in the unit suite without a renderer environment.
 */
import { describe, expect, it } from 'vitest';

import { PeriodKind } from '@shared';

import {
  buildPeriod,
  DATE_FORMAT_MESSAGE,
  RANGE_ORDER_MESSAGE,
  RANGE_REQUIRED_MESSAGE,
  validateCustomRange,
} from './bookkeeping.validation';

/* ------------------------------------------------------------------ */
/* validateCustomRange                                                 */
/* ------------------------------------------------------------------ */

describe('validateCustomRange', () => {
  it('accepts a valid forward range', () => {
    expect(validateCustomRange('2025-06-10', '2025-06-12')).toBeUndefined();
  });

  it('accepts an equal start and end (single-day range)', () => {
    expect(validateCustomRange('2025-06-10', '2025-06-10')).toBeUndefined();
  });

  it('trims whitespace before validating', () => {
    expect(
      validateCustomRange('  2025-06-10  ', '\t2025-06-12\n'),
    ).toBeUndefined();
  });

  it('rejects an empty start date', () => {
    expect(validateCustomRange('', '2025-06-12')).toBe(RANGE_REQUIRED_MESSAGE);
  });

  it('rejects an empty end date', () => {
    expect(validateCustomRange('2025-06-10', '')).toBe(RANGE_REQUIRED_MESSAGE);
  });

  it('rejects a whitespace-only bound', () => {
    expect(validateCustomRange('   ', '2025-06-12')).toBe(
      RANGE_REQUIRED_MESSAGE,
    );
  });

  it('rejects a malformed `YYYY-MM-DD` start', () => {
    expect(validateCustomRange('2025/06/10', '2025-06-12')).toBe(
      DATE_FORMAT_MESSAGE,
    );
  });

  it('rejects a non-existent calendar day (Feb 30)', () => {
    expect(validateCustomRange('2025-02-30', '2025-03-15')).toBe(
      DATE_FORMAT_MESSAGE,
    );
  });

  it('rejects an inverted range', () => {
    expect(validateCustomRange('2025-06-15', '2025-06-10')).toBe(
      RANGE_ORDER_MESSAGE,
    );
  });
});

/* ------------------------------------------------------------------ */
/* buildPeriod                                                         */
/* ------------------------------------------------------------------ */

describe('buildPeriod', () => {
  it('returns a non-custom period regardless of date inputs', () => {
    expect(buildPeriod(PeriodKind.TODAY, '', '')).toEqual({
      kind: PeriodKind.TODAY,
    });
    expect(buildPeriod(PeriodKind.THIS_WEEK, 'junk', 'junk')).toEqual({
      kind: PeriodKind.THIS_WEEK,
    });
    expect(buildPeriod(PeriodKind.THIS_MONTH, '2025-06-10', '2025-06-12')).toEqual(
      { kind: PeriodKind.THIS_MONTH },
    );
  });

  it('returns a CUSTOM payload with trimmed bounds when valid', () => {
    expect(
      buildPeriod(PeriodKind.CUSTOM, ' 2025-06-10 ', ' 2025-06-12 '),
    ).toEqual({
      kind: PeriodKind.CUSTOM,
      from: '2025-06-10',
      to: '2025-06-12',
    });
  });

  it('returns null when a CUSTOM range fails validation', () => {
    expect(buildPeriod(PeriodKind.CUSTOM, '', '')).toBeNull();
    expect(buildPeriod(PeriodKind.CUSTOM, '2025-06-15', '2025-06-10')).toBeNull();
    expect(buildPeriod(PeriodKind.CUSTOM, '2025/06/10', '2025-06-12')).toBeNull();
  });
});
