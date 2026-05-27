/**
 * Unit tests for the renderer-side credential validators.
 *
 * Covers the cases that drive the inline-error UX on Initial Setup and
 * Login (Req 2.2–2.5, 3.1–3.4, 27.6, 27.7). The IPC-bridge re-validation
 * is tested separately by the auth-service property tests.
 */
import { describe, expect, it } from 'vitest';

import {
  LOGIN_GENERIC_MESSAGE,
  PASSWORD_LENGTH_MESSAGE,
  REQUIRED_FIELD_MESSAGE,
  USERNAME_LENGTH_MESSAGE,
  validateLoginCredentials,
  validateOwnerCredentials,
} from './credentials.validation';

describe('validateOwnerCredentials', () => {
  it('returns no errors for valid credentials', () => {
    expect(
      validateOwnerCredentials({
        username: 'owner',
        password: 'a-good-password',
      }),
    ).toEqual({});
  });

  it('flags an empty username as required (Req 27.6)', () => {
    const errors = validateOwnerCredentials({
      username: '',
      password: 'a-good-password',
    });
    expect(errors.username).toBe(REQUIRED_FIELD_MESSAGE);
    expect(errors.password).toBeUndefined();
  });

  it('treats whitespace-only usernames as empty (Req 2.3)', () => {
    const errors = validateOwnerCredentials({
      username: '   ',
      password: 'a-good-password',
    });
    expect(errors.username).toBe(REQUIRED_FIELD_MESSAGE);
  });

  it('rejects too-short usernames after trimming (Req 2.4)', () => {
    const errors = validateOwnerCredentials({
      username: '  ab  ',
      password: 'a-good-password',
    });
    expect(errors.username).toBe(USERNAME_LENGTH_MESSAGE);
  });

  it('rejects too-long usernames after trimming (Req 2.4)', () => {
    const errors = validateOwnerCredentials({
      username: 'a'.repeat(33),
      password: 'a-good-password',
    });
    expect(errors.username).toBe(USERNAME_LENGTH_MESSAGE);
  });

  it('accepts usernames at the trim-length boundaries (3 and 32)', () => {
    expect(
      validateOwnerCredentials({
        username: 'abc',
        password: 'a-good-password',
      }),
    ).toEqual({});
    expect(
      validateOwnerCredentials({
        username: 'a'.repeat(32),
        password: 'a-good-password',
      }),
    ).toEqual({});
  });

  it('flags an empty password as required (Req 27.6)', () => {
    const errors = validateOwnerCredentials({
      username: 'owner',
      password: '',
    });
    expect(errors.password).toBe(REQUIRED_FIELD_MESSAGE);
  });

  it('rejects too-short passwords (Req 2.5)', () => {
    const errors = validateOwnerCredentials({
      username: 'owner',
      password: 'short',
    });
    expect(errors.password).toBe(PASSWORD_LENGTH_MESSAGE);
  });

  it('rejects too-long passwords (Req 2.5)', () => {
    const errors = validateOwnerCredentials({
      username: 'owner',
      password: 'a'.repeat(129),
    });
    expect(errors.password).toBe(PASSWORD_LENGTH_MESSAGE);
  });

  it('does not trim passwords before measuring length (Req 3.1)', () => {
    // Eight visible chars + leading/trailing whitespace = still valid.
    expect(
      validateOwnerCredentials({
        username: 'owner',
        password: '  pass1234  ',
      }),
    ).toEqual({});
  });

  it('reports both fields when both are invalid (Req 27.6 simultaneous errors)', () => {
    const errors = validateOwnerCredentials({ username: '', password: '' });
    expect(errors.username).toBe(REQUIRED_FIELD_MESSAGE);
    expect(errors.password).toBe(REQUIRED_FIELD_MESSAGE);
  });
});

describe('validateLoginCredentials', () => {
  it('returns no errors for non-empty inputs (Req 3.1)', () => {
    expect(
      validateLoginCredentials({ username: 'x', password: 'y' }),
    ).toEqual({});
  });

  it('flags an empty username as required (Req 27.6)', () => {
    expect(
      validateLoginCredentials({ username: '', password: 'y' }),
    ).toEqual({ username: REQUIRED_FIELD_MESSAGE });
  });

  it('treats whitespace-only usernames as empty (Req 3.1)', () => {
    expect(
      validateLoginCredentials({ username: '   ', password: 'y' }),
    ).toEqual({ username: REQUIRED_FIELD_MESSAGE });
  });

  it('flags an empty password as required (Req 27.6)', () => {
    expect(
      validateLoginCredentials({ username: 'owner', password: '' }),
    ).toEqual({ password: REQUIRED_FIELD_MESSAGE });
  });

  it('does NOT surface length-specific messages so usernames cannot be enumerated (Req 3.2)', () => {
    // A too-short username on Login passes the *client* validator
    // because Login only checks emptiness; the service then rejects
    // the call with the generic `LOGIN_GENERIC_MESSAGE`.
    expect(
      validateLoginCredentials({ username: 'ab', password: 'short' }),
    ).toEqual({});
  });

  it('exposes the generic credential-failure message constant', () => {
    expect(LOGIN_GENERIC_MESSAGE).toBe('Invalid username or password');
  });
});
