/**
 * Unit tests for `validateExpenseForm` and `validateExpenseRange`.
 *
 * Mirrors the rules enforced by `Expense_Service`
 * (`expense.service.ts`) and the inline-error UX from
 * `ExpensesPage` (Req 14.1, 14.2, 14.3, 14.4, 14.9, 27.6). Pure
 * functions, so these run in the unit suite without a renderer
 * environment.
 */
import { describe, expect, it } from 'vitest';

import {
  AMOUNT_RANGE_MESSAGE,
  DATE_FORMAT_MESSAGE,
  EXPENSE_NOTE_MAX_LENGTH,
  INVALID_CATEGORY_MESSAGE,
  NOTE_LENGTH_MESSAGE,
  validateExpenseForm,
  validateExpenseRange,
} from './expenses.validation';

const baseValid = {
  category: 'INGREDIENTS',
  amount: '100',
  date: '2024-06-01',
  note: '',
};

/* ------------------------------------------------------------------ */
/* validateExpenseForm                                                 */
/* ------------------------------------------------------------------ */

describe('validateExpenseForm', () => {
  it('accepts a fully valid form', () => {
    expect(validateExpenseForm(baseValid)).toEqual({});
  });

  it('accepts a note within bounds', () => {
    expect(
      validateExpenseForm({ ...baseValid, note: 'rice 25kg' }),
    ).toEqual({});
  });

  it('rejects a missing category (Req 27.6)', () => {
    expect(validateExpenseForm({ ...baseValid, category: '' })).toEqual({
      category: 'This field is required',
    });
  });

  it('rejects an unknown category (Req 14.4)', () => {
    expect(
      validateExpenseForm({ ...baseValid, category: 'NOT_A_CATEGORY' }),
    ).toEqual({ category: INVALID_CATEGORY_MESSAGE });
  });

  it('accepts each known ExpenseCategory value', () => {
    for (const c of [
      'SALARY',
      'INGREDIENTS',
      'MAINTENANCE',
      'ELECTRICITY',
      'WATER',
      'RENT',
      'EVENT',
      'OTHER',
    ]) {
      expect(validateExpenseForm({ ...baseValid, category: c })).toEqual({});
    }
  });

  it('rejects a missing amount', () => {
    expect(validateExpenseForm({ ...baseValid, amount: '' })).toEqual({
      amount: 'This field is required',
    });
  });

  it('rejects amount exactly zero (Req 14.3)', () => {
    expect(validateExpenseForm({ ...baseValid, amount: '0' })).toEqual({
      amount: AMOUNT_RANGE_MESSAGE,
    });
    expect(validateExpenseForm({ ...baseValid, amount: '0.00' })).toEqual({
      amount: AMOUNT_RANGE_MESSAGE,
    });
  });

  it('rejects negative amount (Req 14.3)', () => {
    expect(validateExpenseForm({ ...baseValid, amount: '-1' })).toEqual({
      amount: AMOUNT_RANGE_MESSAGE,
    });
  });

  it('rejects amount with more than 2 fractional digits', () => {
    expect(
      validateExpenseForm({ ...baseValid, amount: '1.234' }),
    ).toEqual({ amount: AMOUNT_RANGE_MESSAGE });
  });

  it('rejects amount above the upper bound (Req 14.3)', () => {
    expect(
      validateExpenseForm({ ...baseValid, amount: '1000000000' }),
    ).toEqual({ amount: AMOUNT_RANGE_MESSAGE });
    expect(
      validateExpenseForm({ ...baseValid, amount: '999999999.999' }),
    ).toEqual({ amount: AMOUNT_RANGE_MESSAGE });
  });

  it('accepts amount at exactly the upper bound (Req 14.3)', () => {
    expect(
      validateExpenseForm({ ...baseValid, amount: '999999999.99' }),
    ).toEqual({});
  });

  it('rejects a missing date', () => {
    expect(validateExpenseForm({ ...baseValid, date: '' })).toEqual({
      date: 'This field is required',
    });
  });

  it('rejects a malformed date string', () => {
    expect(
      validateExpenseForm({ ...baseValid, date: '01/06/2024' }),
    ).toEqual({ date: DATE_FORMAT_MESSAGE });
  });

  it('rejects a calendar-invalid date such as 2024-02-30', () => {
    expect(
      validateExpenseForm({ ...baseValid, date: '2024-02-30' }),
    ).toEqual({ date: DATE_FORMAT_MESSAGE });
  });

  it('rejects a note longer than the cap (Req 14.1)', () => {
    expect(
      validateExpenseForm({
        ...baseValid,
        note: 'x'.repeat(EXPENSE_NOTE_MAX_LENGTH + 1),
      }),
    ).toEqual({ note: NOTE_LENGTH_MESSAGE });
  });

  it('reports every failed field at once (Req 27.6)', () => {
    const errors = validateExpenseForm({
      category: '',
      amount: '0',
      date: '',
      note: '',
    });
    expect(errors).toEqual({
      category: 'This field is required',
      amount: AMOUNT_RANGE_MESSAGE,
      date: 'This field is required',
    });
  });
});

/* ------------------------------------------------------------------ */
/* validateExpenseRange                                                */
/* ------------------------------------------------------------------ */

describe('validateExpenseRange', () => {
  it('accepts an empty range (no filter)', () => {
    expect(validateExpenseRange('', '')).toBeUndefined();
  });

  it('accepts a from-only range', () => {
    expect(validateExpenseRange('2024-06-01', '')).toBeUndefined();
  });

  it('accepts a to-only range', () => {
    expect(validateExpenseRange('', '2024-06-30')).toBeUndefined();
  });

  it('accepts a valid full range', () => {
    expect(
      validateExpenseRange('2024-06-01', '2024-06-30'),
    ).toBeUndefined();
  });

  it('rejects a malformed from date', () => {
    expect(validateExpenseRange('not-a-date', '2024-06-30')).toBe(
      DATE_FORMAT_MESSAGE,
    );
  });

  it('rejects a calendar-invalid to date', () => {
    expect(validateExpenseRange('2024-06-01', '2024-02-30')).toBe(
      DATE_FORMAT_MESSAGE,
    );
  });

  it('rejects from after to', () => {
    expect(validateExpenseRange('2024-06-30', '2024-06-01')).toBe(
      'Start date must be on or before end date',
    );
  });
});
