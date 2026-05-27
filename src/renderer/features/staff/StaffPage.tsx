/**
 * StaffPage — Owner-only Staff account management (Req 5.1–5.9, 27.1).
 *
 * Mounted at `/staff` and wired to the `staff.*` IPC channels.
 * Owner-only enforcement happens at three layers:
 *
 *   1. The route loader `requireOwner` (`guards.ts`) redirects Staff
 *      sessions to `/pos` (Req 4.2).
 *   2. The IPC `ROLE_MATRIX` rejects Staff/anonymous calls with
 *      `PERMISSION` (Req 4.3, 5.x).
 *   3. The service revalidates inputs (Req 29.3) so a buggy caller
 *      cannot bypass the Zod schema.
 *
 * Surface (mirrors design §Service Catalogue):
 *   - List of Staff users via `staff.list`, ordered by username.
 *   - "Add staff" primary action opens an inline modal that posts
 *     `staff.create` with `{ username, password, displayName? }`.
 *   - Per-row Edit (modal — `staff.update` for username / displayName),
 *     Reset password (modal — `staff.resetPassword`), Deactivate
 *     (`staff.deactivate`, idempotent), Activate (`staff.update` with
 *     `{ active: true }` is intentionally NOT exposed in v1; reactivation
 *     would require a service-level toggle that does not exist yet —
 *     we expose deactivate only and trust the Owner to delete + recreate
 *     when reactivation is required). Delete (`staff.delete`,
 *     hard-delete; rejected when the user has Orders — Req 5.8).
 *   - Empty state per Req 27.1 — Owner sees "No staff yet" with an
 *     "Add staff" CTA. Staff would never reach this page.
 *
 * Validation surface (Req 5.3, 5.4, 27.6, 27.7):
 *   - Empty / whitespace username → "This field is required"
 *     (Req 27.6).
 *   - Username 3..32 → "Username must be 3 to 32 characters"
 *     (Req 5.3).
 *   - Password 8..128 → "Password must be 8 to 128 characters"
 *     (Req 5.4).
 *   - Server CONFLICT (case-insensitive duplicate) is surfaced as an
 *     inline error on the username field (Req 5.2).
 *   - Server CONFLICT on delete (user has transactions) is surfaced
 *     as a row-level alert (Req 5.8).
 *
 * @see design.md §Service Catalogue (Staff_Management_Service)
 * @see Requirements 5.1–5.9, 27.1, 27.6, 27.7
 */
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import type { PublicUser } from '@shared';

import { IpcCallError, invokeIpc } from '../../hooks/useIpc';
import { useModalSounds } from '../../hooks/useAppSound';
import {
  DISPLAY_NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  USERNAME_MAX_LENGTH,
  validateStaffCreateForm,
  validateStaffEditForm,
  validateStaffPasswordForm,
  type StaffFormErrors,
} from './staff.validation';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

const STAFF_LIST_KEY = ['staff.list'] as const;

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

type ModalState =
  | { kind: 'closed' }
  | { kind: 'create' }
  | { kind: 'edit'; user: PublicUser }
  | { kind: 'resetPassword'; user: PublicUser };

export function StaffPage(): JSX.Element {
  const queryClient = useQueryClient();

  const [modal, setModal] = useState<ModalState>({ kind: 'closed' });
  const [rowError, setRowError] = useState<{ id: string; message: string } | null>(
    null,
  );

  const staffQuery = useQuery({
    queryKey: STAFF_LIST_KEY,
    queryFn: () => invokeIpc('staff.list', {}),
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) =>
      invokeIpc('staff.deactivate', { id }, { swallow: true }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: STAFF_LIST_KEY });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      invokeIpc('staff.delete', { id }, { swallow: true }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: STAFF_LIST_KEY });
    },
  });

  function handleDeactivate(user: PublicUser): void {
    setRowError(null);
    if (
      !window.confirm(
        `Deactivate staff "${user.username}"? They will no longer be able to log in.`,
      )
    ) {
      return;
    }
    deactivateMutation.mutate(user.id, {
      onError: (err) => {
        const message =
          err instanceof IpcCallError
            ? err.message
            : 'Failed to deactivate staff';
        setRowError({ id: user.id, message });
      },
    });
  }

  function handleDelete(user: PublicUser): void {
    setRowError(null);
    if (
      !window.confirm(
        `Permanently delete staff "${user.username}"? This cannot be undone.`,
      )
    ) {
      return;
    }
    deleteMutation.mutate(user.id, {
      onError: (err) => {
        const message =
          err instanceof IpcCallError
            ? err.message
            : 'Failed to delete staff';
        setRowError({ id: user.id, message });
      },
    });
  }

  if (staffQuery.isLoading) {
    return (
      <section
        className="rounded-lg bg-base-100 p-6 shadow-sm"
        aria-busy="true"
      >
        <h1 className="text-2xl font-semibold text-primary">Staff</h1>
        <p className="mt-2 text-sm opacity-70">Loading staff…</p>
      </section>
    );
  }

  if (staffQuery.isError) {
    return (
      <section className="rounded-lg bg-base-100 p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-primary">Staff</h1>
        <div role="alert" className="alert alert-error mt-4">
          <span>
            {staffQuery.error instanceof Error
              ? staffQuery.error.message
              : 'Failed to load staff'}
          </span>
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => void staffQuery.refetch()}
          >
            Retry
          </button>
        </div>
      </section>
    );
  }

  const staff = staffQuery.data?.users ?? [];

  return (
    <section className="rounded-lg bg-base-100 p-6 shadow-sm">
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-primary">Staff</h1>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setModal({ kind: 'create' })}
        >
          Add staff
        </button>
      </header>

      {staff.length === 0 ? (
        <StaffEmptyState onAdd={() => setModal({ kind: 'create' })} />
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-zebra">
            <thead>
              <tr>
                <th>Username</th>
                <th>Display name</th>
                <th>Status</th>
                <th className="w-96"></th>
              </tr>
            </thead>
            <tbody>
              {staff.map((user) => (
                <tr key={user.id}>
                  <td className="font-medium">{user.username}</td>
                  <td>
                    {user.displayName ?? (
                      <span className="opacity-60">—</span>
                    )}
                  </td>
                  <td>
                    {user.active ? (
                      <span className="badge badge-success badge-outline">
                        Active
                      </span>
                    ) : (
                      <span className="badge badge-ghost">Inactive</span>
                    )}
                  </td>
                  <td className="space-x-2 text-right">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => {
                        setRowError(null);
                        setModal({ kind: 'edit', user });
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => {
                        setRowError(null);
                        setModal({ kind: 'resetPassword', user });
                      }}
                    >
                      Reset password
                    </button>
                    {user.active && (
                      <button
                        type="button"
                        className="btn btn-sm btn-error"
                        onClick={() => handleDeactivate(user)}
                        disabled={
                          deactivateMutation.isPending &&
                          deactivateMutation.variables === user.id
                        }
                      >
                        Deactivate
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm btn-error"
                      onClick={() => handleDelete(user)}
                      disabled={
                        deleteMutation.isPending &&
                        deleteMutation.variables === user.id
                      }
                    >
                      Delete
                    </button>
                    {rowError?.id === user.id && (
                      <div
                        role="alert"
                        className="alert alert-error mt-2 text-left text-sm"
                      >
                        <span>{rowError.message}</span>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal.kind === 'create' && (
        <StaffCreateModal
          onClose={() => setModal({ kind: 'closed' })}
          onSaved={() => {
            setModal({ kind: 'closed' });
            void queryClient.invalidateQueries({ queryKey: STAFF_LIST_KEY });
          }}
        />
      )}
      {modal.kind === 'edit' && (
        <StaffEditModal
          user={modal.user}
          onClose={() => setModal({ kind: 'closed' })}
          onSaved={() => {
            setModal({ kind: 'closed' });
            void queryClient.invalidateQueries({ queryKey: STAFF_LIST_KEY });
          }}
        />
      )}
      {modal.kind === 'resetPassword' && (
        <StaffResetPasswordModal
          user={modal.user}
          onClose={() => setModal({ kind: 'closed' })}
          onSaved={() => setModal({ kind: 'closed' })}
        />
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Empty state                                                         */
/* ------------------------------------------------------------------ */

function StaffEmptyState({ onAdd }: { onAdd: () => void }): JSX.Element {
  return (
    <div
      className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-base-300 bg-base-200 px-6 py-12 text-center"
      role="status"
    >
      <p className="text-lg font-medium">No staff yet</p>
      <p className="text-sm opacity-70">
        Add a staff account so they can run the POS.
      </p>
      <button type="button" className="btn btn-primary mt-2" onClick={onAdd}>
        Add staff
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Create modal                                                        */
/* ------------------------------------------------------------------ */

interface StaffCreateModalProps {
  onClose: () => void;
  onSaved: () => void;
}

function StaffCreateModal({
  onClose,
  onSaved,
}: StaffCreateModalProps): JSX.Element {
  const titleId = useId();
  const usernameId = useId();
  const passwordId = useId();
  const displayNameId = useId();
  const usernameErrorId = `${usernameId}-error`;
  const passwordErrorId = `${passwordId}-error`;
  const displayNameErrorId = `${displayNameId}-error`;
  const submitErrorId = `${titleId}-submit-error`;
  const { closeWithSound } = useModalSounds();
  // Modal-close audio paired with the unmount animation (Req 24.2,
  // 24.5). The matching `playOpen` chime runs in `useModalSounds`.
  const handleClose = (): void => closeWithSound(onClose);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [errors, setErrors] = useState<StaffFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const displayNameRef = useRef<HTMLInputElement>(null);
  const focusTargetRef = useRef<
    'username' | 'password' | 'displayName' | null
  >('username');

  // Move focus to the first errored field after a render that
  // produces new errors (Req 27.6). Initial focus runs once on
  // open because `focusTargetRef` defaults to `'username'`.
  useEffect(() => {
    if (focusTargetRef.current === 'username') {
      usernameRef.current?.focus();
    } else if (focusTargetRef.current === 'password') {
      passwordRef.current?.focus();
    } else if (focusTargetRef.current === 'displayName') {
      displayNameRef.current?.focus();
    }
    focusTargetRef.current = null;
  }, [errors, submitError]);

  function clearFieldError(field: keyof StaffFormErrors): void {
    setErrors((prev) => {
      if (prev[field] === undefined) return prev;
      const next: StaffFormErrors = { ...prev };
      delete next[field];
      return next;
    });
    if (submitError !== null) setSubmitError(null);
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    setSubmitError(null);

    const validation = validateStaffCreateForm({
      username,
      password,
      displayName,
    });
    if (Object.keys(validation).length > 0) {
      focusTargetRef.current = validation.username
        ? 'username'
        : validation.password
          ? 'password'
          : 'displayName';
      setErrors(validation);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const trimmedUsername = username.trim();
      const trimmedDisplayName = displayName.trim();
      const payload: {
        username: string;
        password: string;
        displayName?: string;
      } = {
        username: trimmedUsername,
        password,
      };
      if (trimmedDisplayName.length > 0) {
        payload.displayName = trimmedDisplayName;
      }
      await invokeIpc('staff.create', payload, { swallow: true });
      onSaved();
    } catch (err) {
      if (err instanceof IpcCallError) {
        if (err.code === 'VALIDATION') {
          const field = err.field ?? '';
          if (field === 'username') {
            focusTargetRef.current = 'username';
            setErrors({ username: err.message });
          } else if (field === 'password') {
            focusTargetRef.current = 'password';
            setErrors({ password: err.message });
          } else if (field === 'displayName') {
            focusTargetRef.current = 'displayName';
            setErrors({ displayName: err.message });
          } else {
            setSubmitError(err.message);
          }
        } else if (err.code === 'CONFLICT') {
          // Case-insensitive duplicate username (Req 5.2).
          focusTargetRef.current = 'username';
          setErrors({ username: err.message });
        } else {
          setSubmitError(err.message);
        }
      } else {
        setSubmitError(
          err instanceof Error ? err.message : 'Failed to create staff',
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog className="modal modal-open" aria-labelledby={titleId}>
      <div className="modal-box max-w-md">
        <form className="flex flex-col gap-3" onSubmit={handleSubmit} noValidate>
          <h2 id={titleId} className="text-lg font-semibold">
            Add staff
          </h2>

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
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={USERNAME_MAX_LENGTH}
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                clearFieldError('username');
              }}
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
              onChange={(e) => {
                setPassword(e.target.value);
                clearFieldError('password');
              }}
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

          <div className="form-control">
            <label className="label" htmlFor={displayNameId}>
              <span className="label-text">
                Display name <span className="opacity-60">(optional)</span>
              </span>
            </label>
            <input
              id={displayNameId}
              ref={displayNameRef}
              className={
                errors.displayName
                  ? 'input input-bordered input-error'
                  : 'input input-bordered'
              }
              type="text"
              autoComplete="off"
              maxLength={DISPLAY_NAME_MAX_LENGTH}
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value);
                clearFieldError('displayName');
              }}
              aria-invalid={errors.displayName !== undefined}
              aria-describedby={
                errors.displayName !== undefined ? displayNameErrorId : undefined
              }
              disabled={submitting}
            />
            {errors.displayName !== undefined && (
              <span
                id={displayNameErrorId}
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                {errors.displayName}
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

          <div className="modal-action">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? 'Creating…' : 'Create'}
            </button>
          </div>
        </form>
      </div>
      <button
        type="button"
        className="modal-backdrop"
        onClick={handleClose}
        aria-label="Close dialog"
      >
        close
      </button>
    </dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Edit modal                                                          */
/* ------------------------------------------------------------------ */

interface StaffEditModalProps {
  user: PublicUser;
  onClose: () => void;
  onSaved: () => void;
}

function StaffEditModal({
  user,
  onClose,
  onSaved,
}: StaffEditModalProps): JSX.Element {
  const titleId = useId();
  const usernameId = useId();
  const displayNameId = useId();
  const usernameErrorId = `${usernameId}-error`;
  const displayNameErrorId = `${displayNameId}-error`;
  const submitErrorId = `${titleId}-submit-error`;
  const { closeWithSound } = useModalSounds();
  const handleClose = (): void => closeWithSound(onClose);

  const [username, setUsername] = useState(user.username);
  const [displayName, setDisplayName] = useState(user.displayName ?? '');
  const [errors, setErrors] = useState<StaffFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const usernameRef = useRef<HTMLInputElement>(null);
  const displayNameRef = useRef<HTMLInputElement>(null);
  const focusTargetRef = useRef<'username' | 'displayName' | null>('username');

  useEffect(() => {
    if (focusTargetRef.current === 'username') {
      usernameRef.current?.focus();
    } else if (focusTargetRef.current === 'displayName') {
      displayNameRef.current?.focus();
    }
    focusTargetRef.current = null;
  }, [errors, submitError]);

  function clearFieldError(field: keyof StaffFormErrors): void {
    setErrors((prev) => {
      if (prev[field] === undefined) return prev;
      const next: StaffFormErrors = { ...prev };
      delete next[field];
      return next;
    });
    if (submitError !== null) setSubmitError(null);
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    setSubmitError(null);

    const validation = validateStaffEditForm({ username, displayName });
    if (Object.keys(validation).length > 0) {
      focusTargetRef.current = validation.username ? 'username' : 'displayName';
      setErrors(validation);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const trimmedUsername = username.trim();
      const trimmedDisplayName = displayName.trim();
      const patch: { username?: string; displayName?: string | null } = {};

      if (trimmedUsername !== user.username) {
        patch.username = trimmedUsername;
      }
      // Treat empty trimmed input as "clear the display name" (set to
      // `null`); a non-empty input that matches the existing value is
      // a no-op so we avoid an unnecessary write.
      const previousDisplayName = user.displayName ?? '';
      if (trimmedDisplayName !== previousDisplayName) {
        patch.displayName =
          trimmedDisplayName.length === 0 ? null : trimmedDisplayName;
      }

      await invokeIpc(
        'staff.update',
        { id: user.id, patch },
        { swallow: true },
      );
      onSaved();
    } catch (err) {
      if (err instanceof IpcCallError) {
        if (err.code === 'VALIDATION') {
          const field = err.field ?? '';
          if (field === 'username') {
            focusTargetRef.current = 'username';
            setErrors({ username: err.message });
          } else if (field === 'displayName') {
            focusTargetRef.current = 'displayName';
            setErrors({ displayName: err.message });
          } else {
            setSubmitError(err.message);
          }
        } else if (err.code === 'CONFLICT') {
          focusTargetRef.current = 'username';
          setErrors({ username: err.message });
        } else {
          setSubmitError(err.message);
        }
      } else {
        setSubmitError(
          err instanceof Error ? err.message : 'Failed to update staff',
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog className="modal modal-open" aria-labelledby={titleId}>
      <div className="modal-box max-w-md">
        <form className="flex flex-col gap-3" onSubmit={handleSubmit} noValidate>
          <h2 id={titleId} className="text-lg font-semibold">
            Edit staff
          </h2>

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
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={USERNAME_MAX_LENGTH}
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                clearFieldError('username');
              }}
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
            <label className="label" htmlFor={displayNameId}>
              <span className="label-text">
                Display name <span className="opacity-60">(optional)</span>
              </span>
            </label>
            <input
              id={displayNameId}
              ref={displayNameRef}
              className={
                errors.displayName
                  ? 'input input-bordered input-error'
                  : 'input input-bordered'
              }
              type="text"
              autoComplete="off"
              maxLength={DISPLAY_NAME_MAX_LENGTH}
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value);
                clearFieldError('displayName');
              }}
              aria-invalid={errors.displayName !== undefined}
              aria-describedby={
                errors.displayName !== undefined ? displayNameErrorId : undefined
              }
              disabled={submitting}
            />
            {errors.displayName !== undefined && (
              <span
                id={displayNameErrorId}
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                {errors.displayName}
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

          <div className="modal-action">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
      <button
        type="button"
        className="modal-backdrop"
        onClick={handleClose}
        aria-label="Close dialog"
      >
        close
      </button>
    </dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Reset password modal                                                */
/* ------------------------------------------------------------------ */

interface StaffResetPasswordModalProps {
  user: PublicUser;
  onClose: () => void;
  onSaved: () => void;
}

function StaffResetPasswordModal({
  user,
  onClose,
  onSaved,
}: StaffResetPasswordModalProps): JSX.Element {
  const titleId = useId();
  const passwordId = useId();
  const passwordErrorId = `${passwordId}-error`;
  const submitErrorId = `${titleId}-submit-error`;
  const { closeWithSound } = useModalSounds();
  const handleClose = (): void => closeWithSound(onClose);

  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<StaffFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const passwordRef = useRef<HTMLInputElement>(null);
  const focusTargetRef = useRef<'password' | null>('password');

  useEffect(() => {
    if (focusTargetRef.current === 'password') {
      passwordRef.current?.focus();
    }
    focusTargetRef.current = null;
  }, [errors, submitError]);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    setSubmitError(null);

    const validation = validateStaffPasswordForm({ password });
    if (Object.keys(validation).length > 0) {
      focusTargetRef.current = 'password';
      setErrors(validation);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await invokeIpc(
        'staff.resetPassword',
        { id: user.id, password },
        { swallow: true },
      );
      onSaved();
    } catch (err) {
      if (err instanceof IpcCallError) {
        if (err.code === 'VALIDATION' && err.field === 'password') {
          focusTargetRef.current = 'password';
          setErrors({ password: err.message });
        } else {
          setSubmitError(err.message);
        }
      } else {
        setSubmitError(
          err instanceof Error ? err.message : 'Failed to reset password',
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog className="modal modal-open" aria-labelledby={titleId}>
      <div className="modal-box max-w-md">
        <form className="flex flex-col gap-3" onSubmit={handleSubmit} noValidate>
          <h2 id={titleId} className="text-lg font-semibold">
            Reset password
          </h2>
          <p className="text-sm opacity-70">
            Set a new password for{' '}
            <span className="font-medium">{user.username}</span>.
          </p>

          <div className="form-control">
            <label className="label" htmlFor={passwordId}>
              <span className="label-text">New password</span>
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
              onChange={(e) => {
                setPassword(e.target.value);
                if (errors.password !== undefined) {
                  setErrors((prev) => {
                    const next: StaffFormErrors = { ...prev };
                    delete next.password;
                    return next;
                  });
                }
                if (submitError !== null) setSubmitError(null);
              }}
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

          <div className="modal-action">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? 'Saving…' : 'Reset password'}
            </button>
          </div>
        </form>
      </div>
      <button
        type="button"
        className="modal-backdrop"
        onClick={handleClose}
        aria-label="Close dialog"
      >
        close
      </button>
    </dialog>
  );
}
