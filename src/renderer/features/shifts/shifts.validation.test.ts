/**
 * Unit tests for `validateShiftForm` and `validateShiftCustomRange`.
 *
 * Mirrors the rules enforced by `Shift_Service` (`shift.service.ts`)
 * and the inline-error UX from `ShiftsPage` (Req 18.1–18.4, 27.6).
 * Pure functions, so these run in the unit suite without a renderer
 * environment.
 */
import { describe, expect, it } from 'vitest';

import {
  DATE_FORMAT_MESSAGE,
  END_AFTER_START_MESSAGE,
  SHIFT_NOTE_MAX_LENGTH,
  TIME_FORMAT_MESSAGE,
  validateShiftCustomRange,
  validateShiftForm,
} from './shifts.validation';

const baseValid = {
  userId: 'user-1',
  date: '2024-06-01',
  startTime: '09:00',
  endTime: '17:00',
  note: '',
};

/* ------------------------------------------------------------------ */
/* validateShiftForm                                                   */
/* ------------------------------------------------------------------ */

describe('validateShiftForm', () => {
  it('accepts a fully valid form', () => {
    expect(validateShiftForm(baseValid)).toEqual({});
  });

  it('accepts an optional note within bounds', () => {
    expect(validateShiftForm({ ...baseValid, note: 'morning' })).toEqual({});
  });

  it('rejects a missing userId (Req 18.3, 27.6)', () => {
    expect(validateShiftForm({ ...baseValid, userId: '' })).toEqual({
      userId: 'This field is required',
    });
  });

  it('rejects a missing date (Req 18.3)', () => {
    expect(validateShiftForm({ ...baseValid, date: '' })).toEqual({
      date: 'This field is required',
    });
  });

  it('rejects a malformed date string (Req 18.3)', () => {
    expect(validateShiftForm({ ...baseValid, date: '01/06/2024' })).toEqual({
      date: DATE_FORMAT_MESSAGE,
    });
  });

  it('rejects a calendar-invalid date such as 2024-02-30 (Req 18.3)', () => {
    expect(validateShiftForm({ ...baseValid, date: '2024-02-30' })).toEqual({
      date: DATE_FORMAT_MESSAGE,
    });
  });

  it('rejects a missing start time', () => {
    expect(validateShiftForm({ ...baseValid, startTime: '' })).toEqual({
      startTime: 'This field is required',
    });
  });

  it('rejects a malformed start time (Req 18.3)', () => {
    expect(validateShiftForm({ ...baseValid, startTime: '9:00' })).toEqual({
      startTime: TIME_FORMAT_MESSAGE,
    });
  });

  it('rejects a malformed end time', () => {
    expect(validateShiftForm({ ...baseValid, endTime: '24:00' })).toEqual({
      endTime: TIME_FORMAT_MESSAGE,
    });
  });

  it('rejects end equal to start (Req 18.2)', () => {
    expect(
      validateShiftForm({ ...baseValid, startTime: '09:00', endTime: '09:00' }),
    ).toEqual({ endTime: END_AFTER_START_MESSAGE });
  });

  it('rejects end before start (Req 18.2)', () => {
    expect(
      validateShiftForm({ ...baseValid, startTime: '17:00', endTime: '09:00' }),
    ).toEqual({ endTime: END_AFTER_START_MESSAGE });
  });

  it('does NOT cross-check end-after-start when one side is malformed', () => {
    // Only `startTime` should fire — the cross-field check is suppressed
    // so the user sees one actionable message at a time.
    expect(
      validateShiftForm({ ...baseValid, startTime: 'bad', endTime: '09:00' }),
    ).toEqual({ startTime: TIME_FORMAT_MESSAGE });
  });

  it('rejects a too-long note (Req 18.1)', () => {
    const longNote = 'x'.repeat(SHIFT_NOTE_MAX_LENGTH + 1);
    expect(validateShiftForm({ ...baseValid, note: longNote })).toEqual({
      note: `Note must be ${SHIFT_NOTE_MAX_LENGTH} characters or fewer`,
    });
  });

  it('accepts a note exactly at the max length', () => {
    const note = 'x'.repeat(SHIFT_NOTE_MAX_LENGTH);
    expect(validateShiftForm({ ...baseValid, note })).toEqual({});
  });
});

/* ------------------------------------------------------------------ */
/* validateShiftCustomRange                                            */
/* ------------------------------------------------------------------ */

describe('validateShiftCustomRange', () => {
  it('accepts a valid inclusive range', () => {
    expect(validateShiftCustomRange('2024-06-01', '2024-06-07')).toBeUndefined();
  });

  it('accepts a single-day range (from === to)', () => {
    expect(validateShiftCustomRange('2024-06-01', '2024-06-01')).toBeUndefined();
  });

  it('rejects an empty bound', () => {
    expect(validateShiftCustomRange('', '2024-06-07')).toBe(
      'This field is required',
    );
  });

  it('rejects a malformed bound', () => {
    expect(validateShiftCustomRange('2024-06-01', '2024-13-01')).toBe(
      DATE_FORMAT_MESSAGE,
    );
  });

  it('rejects when start is after end', () => {
    expect(validateShiftCustomRange('2024-06-08', '2024-06-01')).toBe(
      'Start date must be on or before end date',
    );
  });
});
