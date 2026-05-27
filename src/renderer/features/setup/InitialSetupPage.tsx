/**
 * InitialSetupPage — first-launch Initial_Setup_Flow (Req 2).
 *
 * Renders inside `AuthLayout` at `/setup` and is reachable only when no
 * Owner exists yet (Req 2.1 — the route's `requireNoOwner` loader stub
 * lands in task 2.7). Submitting the form invokes `setup.createOwner`;
 * on success the renderer navigates to `/login` (Req 2.7) so the new
 * owner can authenticate.
 *
 * Validation surface (Req 2.2–2.5, 27.6, 27.7):
 *
 *   - Empty fields → `"This field is required"` (Req 27.6).
 *   - Username length wrong → `"Username must be 3 to 32 characters"`
 *     (Req 2.4).
 *   - Password length wrong → `"Password must be 8 to 128 characters"`
 *     (Req 2.5).
 *   - On submit with errors, focus moves to the **first** errored field
 *     and submission is blocked (Req 27.6).
 *   - Typing into a field with an active error clears it before the
 *     next render (Req 27.7).
 *
 * Server-side errors (CONFLICT — owner already exists, INTERNAL —
 * Req 2.6) are surfaced under the form as a single inline alert so the
 * user does not see a duplicate toast plus an inline error.
 *
 * @see design.md §Renderer Architecture
 * @see Requirements 2.1–2.7, 27.6, 27.7, 28.1, 29.2
 */
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  USERNAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  type CredentialErrors,
  validateOwnerCredentials,
} from '../auth/credentials.validation';
import { IpcCallError, invokeIpcRaw } from '../../hooks/useIpc';
import { useSessionStore } from '../../store/session.store';

export function InitialSetupPage(): JSX.Element {
  const navigate = useNavigate();
  const setSession = useSessionStore((s) => s.setSession);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<CredentialErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  // Track which field needs focus after a validation pass so we can move
  // focus inside `useEffect` once React has rendered the latest errors.
  const focusTargetRef = useRef<'username' | 'password' | null>(null);

  const usernameId = useId();
  const passwordId = useId();
  const usernameErrorId = `${usernameId}-error`;
  const passwordErrorId = `${passwordId}-error`;
  const submitErrorId = `${usernameId}-submit-error`;

  // Re-clear inline errors as the user types (Req 27.7). Done by computing
  // the next error map on every keystroke handler instead of waiting for
  // the next submit.
  function onUsernameChange(value: string): void {
    setUsername(value);
    if (errors.username !== undefined) {
      setErrors((prev) => {
        if (prev.username === undefined) return prev;
        const next: CredentialErrors = { ...prev };
        delete next.username;
        return next;
      });
    }
  }

  function onPasswordChange(value: string): void {
    setPassword(value);
    if (errors.password !== undefined) {
      setErrors((prev) => {
        if (prev.password === undefined) return prev;
        const next: CredentialErrors = { ...prev };
        delete next.password;
        return next;
      });
    }
  }

  // Move focus to the first errored field after a failed submit. Keeping
  // the focus logic inside `useEffect` (rather than calling `.focus()`
  // synchronously inside the submit handler) lets React commit the new
  // error styling first, so screen-reader users hear the error message
  // alongside the focus shift (Req 27.6).
  useEffect(() => {
    if (focusTargetRef.current === 'username') {
      usernameRef.current?.focus();
    } else if (focusTargetRef.current === 'password') {
      passwordRef.current?.focus();
    }
    focusTargetRef.current = null;
  }, [errors, submitError]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSubmitError(null);

    const validationErrors = validateOwnerCredentials({ username, password });
    if (Object.keys(validationErrors).length > 0) {
      // Focus the first errored field — username takes precedence over
      // password (Req 27.6: "the first such field").
      focusTargetRef.current = validationErrors.username
        ? 'username'
        : 'password';
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const result = await invokeIpcRaw('setup.createOwner', {
        username: username.trim(),
        password,
      });
      if (!result.ok) {
        // VALIDATION carries a `field` for inline placement; everything
        // else (CONFLICT — Owner already exists; INTERNAL — Req 2.6)
        // goes to the form-level slot.
        if (result.error.code === 'VALIDATION' && result.error.field) {
          const field =
            result.error.field === 'username' ? 'username' : 'password';
          focusTargetRef.current = field;
          setErrors({ [field]: result.error.message });
        } else {
          focusTargetRef.current = 'username';
          setSubmitError(result.error.message);
        }
        return;
      }

      // Initial Owner created successfully — Auth_Service has already
      // established a local session (`setup.createOwner` returns a
      // SessionInfo). Persist it so the user does not need to log in
      // again, then send them to the Login page per Req 2.7.
      setSession(result.data.user);
      navigate('/login', { replace: true });
    } catch (err) {
      // Defensive — `invokeIpcRaw` does not throw, but a hostile mock
      // could. Convert anything we don't recognise into the form-level
      // error slot (Req 2.6).
      const message =
        err instanceof IpcCallError
          ? err.message
          : 'Failed to create owner account';
      focusTargetRef.current = 'username';
      setSubmitError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="flex flex-col gap-3" onSubmit={handleSubmit} noValidate>
      <h2 className="text-lg font-semibold text-base-content">
        Create owner account
      </h2>
      <p className="text-sm opacity-70">
        Set up the first administrator for this NEFO POS install.
      </p>

      <div className="form-control">
        <label className="label" htmlFor={usernameId}>
          <span className="label-text">Username</span>
        </label>
        <input
          id={usernameId}
          ref={usernameRef}
          className={
            errors.username
              ? 'input input-bordered input-error'
              : 'input input-bordered'
          }
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={USERNAME_MAX_LENGTH}
          value={username}
          onChange={(e) => onUsernameChange(e.target.value)}
          aria-invalid={errors.username !== undefined}
          aria-describedby={
            errors.username !== undefined ? usernameErrorId : undefined
          }
          disabled={submitting}
        />
        {errors.username !== undefined && (
          <span
            id={usernameErrorId}
            role="alert"
            className="label-text-alt mt-1 text-error"
          >
            {errors.username}
          </span>
        )}
      </div>

      <div className="form-control">
        <label className="label" htmlFor={passwordId}>
          <span className="label-text">Password</span>
        </label>
        <input
          id={passwordId}
          ref={passwordRef}
          className={
            errors.password
              ? 'input input-bordered input-error'
              : 'input input-bordered'
          }
          type="password"
          autoComplete="new-password"
          maxLength={PASSWORD_MAX_LENGTH}
          value={password}
          onChange={(e) => onPasswordChange(e.target.value)}
          aria-invalid={errors.password !== undefined}
          aria-describedby={
            errors.password !== undefined ? passwordErrorId : undefined
          }
          disabled={submitting}
        />
        {errors.password !== undefined && (
          <span
            id={passwordErrorId}
            role="alert"
            className="label-text-alt mt-1 text-error"
          >
            {errors.password}
          </span>
        )}
      </div>

      {submitError !== null && (
        <div
          id={submitErrorId}
          role="alert"
          className="alert alert-error text-sm"
        >
          <span>{submitError}</span>
        </div>
      )}

      <button
        type="submit"
        className="btn btn-primary mt-2"
        disabled={submitting}
      >
        {submitting ? 'Creating…' : 'Create owner account'}
      </button>
    </form>
  );
}
