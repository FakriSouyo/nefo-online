/**
 * Unit tests for the cash- and QRIS-modal validation helpers.
 *
 * Covers the renderer-side rules that drive the inline-error UX on the
 * Cash modal (Req 10.1, 10.2, 10.3) and the QRIS modal (Req 11.2,
 * 11.3, 11.4). The IPC-bridge re-validation is exercised by the
 * payment service test suite (`src/main/services/payment/payment.test.ts`).
 */
import { describe, expect, it } from 'vitest';

import type { CartEntry, MoneyString } from '@shared';

import {
  MAX_MONEY_CENTS,
  QRIS_REFERENCE_NOTE_MAX_LENGTH,
  buildCartSnapshot,
  centsToMoney,
  formatCents,
  isQrisImageConfigured,
  moneyToCents,
  parseInputCents,
  validateCashInput,
  validateQrisReferenceNote,
} from './payment.helpers';

describe('parseInputCents', () => {
  it('returns null for empty / whitespace-only inputs (not yet entered)', () => {
    expect(parseInputCents('')).toBeNull();
    expect(parseInputCents('   ')).toBeNull();
  });

  it('parses a whole-rupiah amount as integer cents', () => {
    expect(parseInputCents('50000')).toBe(50000_00);
  });

  it('parses one and two fractional digits, padding to two', () => {
    expect(parseInputCents('1.5')).toBe(1_50);
    expect(parseInputCents('1.50')).toBe(1_50);
    expect(parseInputCents('1.05')).toBe(1_05);
  });

  it('rejects values with more than two fractional digits', () => {
    expect(parseInputCents('1.234')).toBeNull();
  });

  it('rejects negative or non-numeric inputs', () => {
    expect(parseInputCents('-100')).toBeNull();
    expect(parseInputCents('abc')).toBeNull();
    expect(parseInputCents('1,000')).toBeNull(); // comma not allowed
  });

  it('rejects amounts above the 999,999,999.99 cap (Req 10.3)', () => {
    expect(parseInputCents('999999999.99')).toBe(MAX_MONEY_CENTS);
    expect(parseInputCents('1000000000')).toBeNull();
  });

  it('rejects leading-zero values (other than `0` itself)', () => {
    expect(parseInputCents('0')).toBe(0);
    expect(parseInputCents('00')).toBeNull();
    expect(parseInputCents('01')).toBeNull();
  });
});

describe('moneyToCents', () => {
  it('round-trips a canonical money string through cents', () => {
    expect(moneyToCents('0')).toBe(0);
    expect(moneyToCents('100')).toBe(10000);
    expect(moneyToCents('1.5')).toBe(150);
    expect(moneyToCents('1.50')).toBe(150);
    expect(moneyToCents('999999999.99')).toBe(MAX_MONEY_CENTS);
  });
});

describe('centsToMoney', () => {
  it('renders zero and negative inputs as `"0"`', () => {
    expect(centsToMoney(0)).toBe('0');
    expect(centsToMoney(-1)).toBe('0');
  });

  it('renders whole rupiah without a fractional part', () => {
    expect(centsToMoney(10000)).toBe('100');
  });

  it('pads single-digit fractions to two', () => {
    expect(centsToMoney(105)).toBe('1.05');
    expect(centsToMoney(150)).toBe('1.50');
  });
});

describe('formatCents', () => {
  it('renders zero as `Rp 0`', () => {
    expect(formatCents(0)).toBe('Rp 0');
  });

  it('groups thousands with `.`', () => {
    expect(formatCents(1_234_567_89)).toBe('Rp 1.234.567,89');
    expect(formatCents(1_000_00)).toBe('Rp 1.000');
  });

  it('emits `Rp X,YY` when the cents are non-zero', () => {
    expect(formatCents(5_50)).toBe('Rp 5,50');
    expect(formatCents(5_05)).toBe('Rp 5,05');
  });
});

describe('validateCashInput (Req 10.1, 10.2, 10.3)', () => {
  it('returns `blank` for empty inputs', () => {
    expect(validateCashInput('', '50000')).toEqual({ kind: 'blank' });
  });

  it('returns `invalid` for non-numeric inputs', () => {
    expect(validateCashInput('abc', '50000')).toMatchObject({
      kind: 'invalid',
      message: 'Invalid cash amount',
    });
  });

  it('returns `invalid` for amounts above the 999,999,999.99 cap', () => {
    expect(validateCashInput('1000000000', '50000')).toMatchObject({
      kind: 'invalid',
    });
  });

  it('returns `invalid` for negative inputs', () => {
    expect(validateCashInput('-1', '50000')).toMatchObject({
      kind: 'invalid',
    });
  });

  it('returns `insufficient` when cashReceived < finalPrice (Req 10.2)', () => {
    expect(validateCashInput('40000', '50000')).toMatchObject({
      kind: 'insufficient',
      message: 'Insufficient cash received',
    });
  });

  it('returns `ok` with zero change when cashReceived equals finalPrice', () => {
    expect(validateCashInput('50000', '50000')).toEqual({
      kind: 'ok',
      cents: 5000000,
      changeCents: 0,
    });
  });

  it('returns `ok` with positive change when cashReceived > finalPrice (Req 10.4)', () => {
    expect(validateCashInput('100000', '65000.50')).toEqual({
      kind: 'ok',
      cents: 10_000_000,
      changeCents: 3_499_950,
    });
  });

  it('treats whitespace-only inputs as blank, not invalid', () => {
    expect(validateCashInput('   ', '50000')).toEqual({ kind: 'blank' });
  });
});

describe('validateQrisReferenceNote (Req 11.4)', () => {
  it('accepts an empty string (handler treats it as no note)', () => {
    expect(validateQrisReferenceNote('')).toBeNull();
  });

  it('accepts a note at the 200-character cap', () => {
    expect(
      validateQrisReferenceNote('a'.repeat(QRIS_REFERENCE_NOTE_MAX_LENGTH)),
    ).toBeNull();
  });

  it('rejects a note longer than 200 characters', () => {
    const message = validateQrisReferenceNote(
      'a'.repeat(QRIS_REFERENCE_NOTE_MAX_LENGTH + 1),
    );
    expect(message).toBe(
      'Reference note must be at most 200 characters',
    );
  });
});

describe('isQrisImageConfigured (Req 11.2)', () => {
  it('treats `null` and `undefined` as not configured', () => {
    expect(isQrisImageConfigured(null)).toBe(false);
    expect(isQrisImageConfigured(undefined)).toBe(false);
  });

  it('treats empty / whitespace-only strings as not configured', () => {
    expect(isQrisImageConfigured('')).toBe(false);
    expect(isQrisImageConfigured('   ')).toBe(false);
  });

  it('treats any non-empty path as configured', () => {
    expect(isQrisImageConfigured('images/qris.png')).toBe(true);
  });
});

describe('buildCartSnapshot', () => {
  const entry = (
    overrides: Partial<CartEntry> = {},
  ): CartEntry => ({
    menuItemId: 'm1',
    menuName: 'Latte',
    unitPrice: '30000' as MoneyString,
    quantity: 1,
    ...overrides,
  });

  it('forwards entries verbatim with the supplied totals', () => {
    const snapshot = buildCartSnapshot(
      [entry({ menuItemId: 'm1' }), entry({ menuItemId: 'm2', quantity: 2 })],
      '0' as MoneyString,
      '90000' as MoneyString,
      '90000' as MoneyString,
    );
    expect(snapshot.discount).toBe('0');
    expect(snapshot.subtotal).toBe('90000');
    expect(snapshot.finalPrice).toBe('90000');
    expect(snapshot.entries).toHaveLength(2);
  });

  it('omits `note` from the entry when the source entry has no note', () => {
    const snapshot = buildCartSnapshot(
      [entry()],
      '0' as MoneyString,
      '30000' as MoneyString,
      '30000' as MoneyString,
    );
    expect(snapshot.entries[0]).not.toHaveProperty('note');
  });

  it('preserves a non-empty `note` (Req 7.7)', () => {
    const snapshot = buildCartSnapshot(
      [entry({ note: 'less sugar' })],
      '0' as MoneyString,
      '30000' as MoneyString,
      '30000' as MoneyString,
    );
    expect(snapshot.entries[0]?.note).toBe('less sugar');
  });

  it('preserves an empty-string `note` because the cart treats it as set', () => {
    const snapshot = buildCartSnapshot(
      [entry({ note: '' })],
      '0' as MoneyString,
      '30000' as MoneyString,
      '30000' as MoneyString,
    );
    expect(snapshot.entries[0]).toHaveProperty('note', '');
  });
});
