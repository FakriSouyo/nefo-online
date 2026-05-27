/**
 * LoginPage — username + password authentication (Req 3).
 *
 * Renders inside `AuthLayout` at `/login`. After a successful login the
 * page redirects to `/pos` (the universal landing route — Req 4.2 sends
 * Staff there directly and Owner sessions reach the Dashboard via the
 * sidebar). The route guards added in task 2.7 will keep already-
 * authenticated users from revisiting `/login`.
 *
 * Validation surface (Req 3.1–3.4, 27.6, 27.7):
 *
 *   - Empty username / password show `"This field is required"` inline
 *     before any IPC call (Req 27.6) and never reveal account state.
 *   - Submitting with empty fields focuses the first errored field
 *     (Req 27.6).
 *   - Typing into a field with an active error clears it (Req 27.7).
 *   - Authentication failures (unknown user, bad password, deactivated
 *     account) are returned by `Auth_Service` as a single
 *     `"Invalid username or password"` (Req 3.2–3.5). The page surfaces
 *     them in the form-level alert slot — never under a specific input
 *     — so the response cannot be used to enumerate usernames.
 *
 * @see design.md §Service Catalogue (Auth_Service)
 * @see Requirements 3.1–3.8, 27.6, 27.7
 */
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  LOGIN_GENERIC_MESSAGE,
  USERNAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  type CredentialErrors,
  validateLoginCredentials,
} from './credentials.validation';
import { IpcCallError } from '../../hooks/useIpc';
import { useAuth } from '../../hooks/useAuth';

export function LoginPage(): JSX.Element {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<CredentialErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const focusTargetRef = useRef<'username' | 'password' | null>(null);

  const usernameId = useId();
  const passwordId = useId();
  const usernameErrorId = `${usernameId}-error`;
  const passwordErrorId = `${passwordId}-error`;
  const submitErrorId = `${usernameId}-submit-error`;

  function onUsernameChange(value: string): void {
    setUsername(value);
    // Live-clear the inline "required" error (Req 27.7).
    if (errors.username !== undefined) {
      setErrors((prev) => {
        if (prev.username === undefined) return prev;
        const next: CredentialErrors = { ...prev };
        delete next.username;
        return next;
      });
    }
    // Editing either field also clears the form-level credential error
    // so the user does not see "Invalid username or password" linger
    // while they are typing the corrected value.
    if (submitError !== null) setSubmitError(null);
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
    if (submitError !== null) setSubmitError(null);
  }

  // Focus-on-first-error behaviour (Req 27.6) — see `InitialSetupPage`
  // for the rationale on running this inside `useEffect`.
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

    const validationErrors = validateLoginCredentials({ username, password });
    if (Object.keys(validationErrors).length > 0) {
      focusTargetRef.current = validationErrors.username
        ? 'username'
        : 'password';
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      // `useAuth().login` calls `auth.login` with `{ swallow: true }` so
      // the toast host stays quiet — the form renders the error itself.
      await login(username, password);
      navigate('/pos', { replace: true });
    } catch (err) {
      // `Auth_Service` returns the same generic message for every
      // credential failure (Req 3.2, 3.3, 3.4). Anything else (network
      // glitch, unexpected service error) is surfaced verbatim because
      // it carries useful diagnostic info and cannot be used to
      // enumerate accounts (it never reflects which field was bad).
      const message =
        err instanceof IpcCallError && err.code === 'VALIDATION'
          ? LOGIN_GENERIC_MESSAGE
          : err instanceof Error
            ? err.message
            : LOGIN_GENERIC_MESSAGE;
      focusTargetRef.current = 'username';
      setSubmitError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="flex flex-col gap-3" onSubmit={handleSubmit} noValidate>
      <h2 className="text-lg font-semibold text-base-content">Log in</h2>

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
          autoComplete="current-password"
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
        {submitting ? 'Logging in…' : 'Log in'}
      </button>
    </form>
  );
}
