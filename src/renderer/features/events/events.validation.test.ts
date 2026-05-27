/**
 * Unit tests for `validateEventForm`.
 *
 * Mirrors the rules enforced by `Event_Service`
 * (`event.service.ts`) and the inline-error UX from `EventsPage`
 * (Req 19.1, 19.2, 19.3, 27.6). Pure functions, so these run in
 * the unit suite without a renderer environment.
 */
import { describe, expect, it } from 'vitest';

import {
  DATE_FORMAT_MESSAGE,
  DESCRIPTION_LENGTH_MESSAGE,
  EVENT_DESCRIPTION_MAX_LENGTH,
  EVENT_TITLE_MAX_LENGTH,
  TITLE_LENGTH_MESSAGE,
  validateEventForm,
} from './events.validation';

const baseValid = {
  title: 'Open mic night',
  date: '2025-06-01',
  description: '',
};

describe('validateEventForm', () => {
  it('accepts a fully valid form', () => {
    expect(validateEventForm(baseValid)).toEqual({});
  });

  it('accepts a description within bounds', () => {
    expect(
      validateEventForm({ ...baseValid, description: 'Live music 7-9pm' }),
    ).toEqual({});
  });

  it('rejects a missing title (Req 27.6)', () => {
    expect(validateEventForm({ ...baseValid, title: '' })).toEqual({
      title: 'This field is required',
    });
  });

  it('rejects a whitespace-only title (Req 19.2)', () => {
    expect(validateEventForm({ ...baseValid, title: '   ' })).toEqual({
      title: 'This field is required',
    });
  });

  it('rejects a title longer than 100 chars after trim (Req 19.2)', () => {
    const tooLong = 'x'.repeat(EVENT_TITLE_MAX_LENGTH + 1);
    expect(validateEventForm({ ...baseValid, title: tooLong })).toEqual({
      title: TITLE_LENGTH_MESSAGE,
    });
  });

  it('accepts a title exactly 100 chars after trim', () => {
    const exact = 'a'.repeat(EVENT_TITLE_MAX_LENGTH);
    expect(validateEventForm({ ...baseValid, title: exact })).toEqual({});
  });

  it('rejects a missing date', () => {
    expect(validateEventForm({ ...baseValid, date: '' })).toEqual({
      date: 'This field is required',
    });
  });

  it('rejects a malformed date (Req 19.3)', () => {
    expect(validateEventForm({ ...baseValid, date: '06-01-2025' })).toEqual({
      date: DATE_FORMAT_MESSAGE,
    });
  });

  it('rejects a calendar-invalid date (Req 19.3)', () => {
    // 2025 is not a leap year, so Feb 29 is invalid.
    expect(validateEventForm({ ...baseValid, date: '2025-02-29' })).toEqual({
      date: DATE_FORMAT_MESSAGE,
    });
  });

  it('rejects a description longer than 500 chars after trim (Req 19.3)', () => {
    const tooLong = 'x'.repeat(EVENT_DESCRIPTION_MAX_LENGTH + 1);
    expect(
      validateEventForm({ ...baseValid, description: tooLong }),
    ).toEqual({ description: DESCRIPTION_LENGTH_MESSAGE });
  });

  it('accepts a description exactly 500 chars after trim', () => {
    const exact = 'y'.repeat(EVENT_DESCRIPTION_MAX_LENGTH);
    expect(
      validateEventForm({ ...baseValid, description: exact }),
    ).toEqual({});
  });

  it('reports every failing field at once (Req 27.6)', () => {
    const errors = validateEventForm({
      title: '',
      date: 'bad',
      description: 'z'.repeat(EVENT_DESCRIPTION_MAX_LENGTH + 1),
    });
    expect(errors.title).toBeDefined();
    expect(errors.date).toBeDefined();
    expect(errors.description).toBeDefined();
  });
});
