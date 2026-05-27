/**
 * Unit tests for `staff.validation.ts`.
 *
 * Validates the renderer-side rules that produce inline form errors
 * before an IPC round-trip (Req 5.3, 5.4, 27.6, 27.7).
 */
import { describe, expect, it } from 'vitest';

import {
  validateStaffCreateForm,
  validateStaffEditForm,
  validateStaffPasswordForm,
} from './staff.validation';

describe('validateStaffCreateForm', () => {
  it('returns an empty object for a valid submission', () => {
    expect(
      validateStaffCreateForm({
        username: 'cashier',
        password: 'super-secret-password',
        displayName: 'C One',
      }),
    ).toEqual({});
  });

  it('flags an empty username with the universal required message (Req 27.6)', () => {
    expect(
      validateStaffCreateForm({
        username: '',
        password: 'super-secret-password',
        displayName: '',
      }),
    ).toEqual({ username: 'This field is required' });
  });

  it('flags a whitespace-only username (Req 5.3)', () => {
    expect(
      validateStaffCreateForm({
        username: '   ',
        password: 'super-secret-password',
        displayName: '',
      }),
    ).toEqual({ username: 'This field is required' });
  });

  it('flags username < 3 chars after trim (Req 5.3)', () => {
    expect(
      validateStaffCreateForm({
        username: '  ab  ',
        password: 'super-secret-password',
        displayName: '',
      }),
    ).toEqual({ username: 'Username must be 3 to 32 characters' });
  });

  it('flags username > 32 chars after trim (Req 5.3)', () => {
    expect(
      validateStaffCreateForm({
        username: 'a'.repeat(33),
        password: 'super-secret-password',
        displayName: '',
      }),
    ).toEqual({ username: 'Username must be 3 to 32 characters' });
  });

  it('flags an empty password with the universal required message (Req 27.6)', () => {
    expect(
      validateStaffCreateForm({
        username: 'cashier',
        password: '',
        displayName: '',
      }),
    ).toEqual({ password: 'This field is required' });
  });

  it('flags password < 8 chars (Req 5.4)', () => {
    expect(
      validateStaffCreateForm({
        username: 'cashier',
        password: 'short',
        displayName: '',
      }),
    ).toEqual({ password: 'Password must be 8 to 128 characters' });
  });

  it('flags password > 128 chars (Req 5.4)', () => {
    expect(
      validateStaffCreateForm({
        username: 'cashier',
        password: 'p'.repeat(129),
        displayName: '',
      }),
    ).toEqual({ password: 'Password must be 8 to 128 characters' });
  });

  it('flags a too-long display name', () => {
    const result = validateStaffCreateForm({
      username: 'cashier',
      password: 'super-secret-password',
      displayName: 'x'.repeat(65),
    });
    expect(result.displayName).toMatch(/64 characters/);
  });

  it('treats an empty / whitespace-only display name as valid', () => {
    expect(
      validateStaffCreateForm({
        username: 'cashier',
        password: 'super-secret-password',
        displayName: '   ',
      }),
    ).toEqual({});
  });

  it('returns multiple errors together when several fields are invalid', () => {
    const errors = validateStaffCreateForm({
      username: '',
      password: '',
      displayName: 'x'.repeat(65),
    });
    expect(errors.username).toBeDefined();
    expect(errors.password).toBeDefined();
    expect(errors.displayName).toBeDefined();
  });
});

describe('validateStaffEditForm', () => {
  it('does not require a password (Req 5.5 — username/displayName only)', () => {
    expect(
      validateStaffEditForm({
        username: 'cashier',
        displayName: '',
      }),
    ).toEqual({});
  });

  it('flags an empty username (Req 27.6)', () => {
    expect(
      validateStaffEditForm({
        username: '   ',
        displayName: '',
      }),
    ).toEqual({ username: 'This field is required' });
  });
});

describe('validateStaffPasswordForm', () => {
  it('returns an empty object for a valid password (Req 5.6)', () => {
    expect(
      validateStaffPasswordForm({ password: 'super-secret-password' }),
    ).toEqual({});
  });

  it('flags an empty password (Req 27.6)', () => {
    expect(validateStaffPasswordForm({ password: '' })).toEqual({
      password: 'This field is required',
    });
  });

  it('flags password length out of range (Req 5.4)', () => {
    expect(validateStaffPasswordForm({ password: 'short' })).toEqual({
      password: 'Password must be 8 to 128 characters',
    });
  });
});
