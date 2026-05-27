/**
 * Unit tests for the Printer Settings copy-count validator
 * (Req 21.6, 21.7).
 */
import { describe, expect, it } from 'vitest';

import {
  COPY_COUNT_MAX,
  COPY_COUNT_MESSAGE,
  COPY_COUNT_MIN,
  validateCopyCount,
} from './printer.validation';

describe('validateCopyCount', () => {
  it('accepts the minimum (1)', () => {
    expect(validateCopyCount(String(COPY_COUNT_MIN))).toEqual({
      kind: 'ok',
      value: COPY_COUNT_MIN,
    });
  });

  it('accepts the maximum (5)', () => {
    expect(validateCopyCount(String(COPY_COUNT_MAX))).toEqual({
      kind: 'ok',
      value: COPY_COUNT_MAX,
    });
  });

  it('accepts a value in the middle of the range', () => {
    expect(validateCopyCount('3')).toEqual({ kind: 'ok', value: 3 });
  });

  it('strips surrounding whitespace before parsing', () => {
    expect(validateCopyCount('  2  ')).toEqual({ kind: 'ok', value: 2 });
  });

  it('rejects an empty input (Req 21.7)', () => {
    expect(validateCopyCount('')).toEqual({
      kind: 'error',
      message: COPY_COUNT_MESSAGE,
    });
  });

  it('rejects whitespace-only input (Req 21.7)', () => {
    expect(validateCopyCount('   ')).toEqual({
      kind: 'error',
      message: COPY_COUNT_MESSAGE,
    });
  });

  it('rejects 0 (below the lower bound, Req 21.7)', () => {
    expect(validateCopyCount('0')).toEqual({
      kind: 'error',
      message: COPY_COUNT_MESSAGE,
    });
  });

  it('rejects negative integers (Req 21.7)', () => {
    expect(validateCopyCount('-1')).toEqual({
      kind: 'error',
      message: COPY_COUNT_MESSAGE,
    });
  });

  it('rejects values above 5 (Req 21.7)', () => {
    expect(validateCopyCount('6')).toEqual({
      kind: 'error',
      message: COPY_COUNT_MESSAGE,
    });
  });

  it('rejects fractional values (Req 21.7)', () => {
    expect(validateCopyCount('2.5')).toEqual({
      kind: 'error',
      message: COPY_COUNT_MESSAGE,
    });
  });

  it('rejects scientific notation (Req 21.7)', () => {
    expect(validateCopyCount('1e2')).toEqual({
      kind: 'error',
      message: COPY_COUNT_MESSAGE,
    });
  });

  it('rejects non-numeric input (Req 21.7)', () => {
    expect(validateCopyCount('many')).toEqual({
      kind: 'error',
      message: COPY_COUNT_MESSAGE,
    });
  });
});
