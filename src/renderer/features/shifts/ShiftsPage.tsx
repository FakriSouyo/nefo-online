/**
 * ShiftsPage — role-aware shift schedule view (Req 18.7, 18.8, 27.4).
 *
 * Mounted at `/shifts` by `nav.tsx` and reachable by every authenticated
 * session. The page renders one of two shapes based on the active role:
 *
 *   - Owner   → "Shifts" management view.
 *               Lists all shifts in the selected period via
 *               `shift.list({ scope: 'all', period })` and exposes
 *               create / edit / delete controls wired to
 *               `shift.create` / `shift.update` / `shift.delete`. The
 *               staff dropdown for the form is populated from
 *               `staff.list`.
 *
 *   - Staff   → "My Shift" read-only view.
 *               Lists only the active session's shifts via
 *               `shift.list({ scope: 'mine', period })`. No CRUD
 *               controls are rendered (the IPC ROLE_MATRIX would
 *               reject them anyway — Req 4.5, 18.7).
 *
 * Period filter (Req 18.7):
 *   {`This Week`, `This Month`, `Custom Range`} are required by Req 18.7;
 *   the underlying `shift.list` channel also supports `Today` so the
 *   component exposes that as a convenience preset.
 *
 * Empty state (Req 27.4):
 *   When the filtered list returns zero shifts, the page renders the
 *   shared "No shifts scheduled" empty state. Owner sees a primary
 *   "Add shift" call-to-action; Staff sees only the message because
 *   they cannot create shifts.
 *
 * Single-component design:
 *   The Staff "My Shift" view reuses this same component with `scope`
 *   forced to `'mine'`, matching the task description ("the My Shift
 *   list (Staff) that reuses the same component with `scope:'mine'`").
 *   Hiding CRUD controls behind `isOwner` keeps the renderer in lockstep
 *   with the IPC `ROLE_MATRIX`.
 *
 * @see design.md §Service Catalogue (Shift_Service)
 * @see Requirements 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 18.7, 18.8, 27.4
 */
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import {
  PeriodKind,
  type IsoDate,
  type PeriodInput,
  type PublicUser,
  type Shift,
  type ShiftPatch,
} from '@shared';

import { IpcCallError, invokeIpc } from '../../hooks/useIpc';
import { useAuth } from '../../hooks/useAuth';
import { useModalSounds } from '../../hooks/useAppSound';
import { EmptyState, ErrorState } from '../../components/ui';
import {
  SHIFT_NOTE_MAX_LENGTH,
  validateShiftCustomRange,
  validateShiftForm,
  type ShiftFormErrors,
  type ShiftFormValues,
} from './shifts.validation';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

/** Stable query-key prefix so we can invalidate every variant at once. */
const SHIFT_LIST_KEY = 'shift.list' as const;
const STAFF_LIST_KEY = ['staff.list'] as const;

/**
 * Period preset chips shown above the list.
 *
 * `This Week` is the default because it is the most common Owner
 * scheduling horizon and matches the leftmost option in the
 * requirement set (Req 18.7).
 */
type PeriodPreset = 'today' | 'this_week' | 'this_month' | 'custom';

const PERIOD_PRESETS: ReadonlyArray<{ id: PeriodPreset; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'this_week', label: 'This Week' },
  { id: 'this_month', label: 'This Month' },
  { id: 'custom', label: 'Custom Range' },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** Today as `YYYY-MM-DD` in the local time zone (used for defaults). */
function todayIsoDate(): IsoDate {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Build the typed `PeriodInput` payload from the preset state. */
function buildPeriod(
  preset: PeriodPreset,
  customFrom: string,
  customTo: string,
): PeriodInput | null {
  switch (preset) {
    case 'today':
      return { kind: PeriodKind.TODAY };
    case 'this_week':
      return { kind: PeriodKind.THIS_WEEK };
    case 'this_month':
      return { kind: PeriodKind.THIS_MONTH };
    case 'custom': {
      const error = validateShiftCustomRange(customFrom, customTo);
      if (error !== undefined) return null;
      return {
        kind: PeriodKind.CUSTOM,
        from: customFrom.trim(),
        to: customTo.trim(),
      };
    }
    default:
      return null;
  }
}

/** Format a `HH:mm` pair as `09:00 – 17:00` for the table cell. */
function formatTimeRange(startTime: string, endTime: string): string {
  return `${startTime} – ${endTime}`;
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

type ModalState =
  | { kind: 'closed' }
  | { kind: 'create' }
  | { kind: 'edit'; shift: Shift };

export function ShiftsPage(): JSX.Element {
  const { isOwner } = useAuth();
  const queryClient = useQueryClient();

  const scope: 'all' | 'mine' = isOwner ? 'all' : 'mine';

  const [preset, setPreset] = useState<PeriodPreset>('this_week');
  const [customFrom, setCustomFrom] = useState<string>(todayIsoDate);
  const [customTo, setCustomTo] = useState<string>(todayIsoDate);
  const [modal, setModal] = useState<ModalState>({ kind: 'closed' });
  const [rowError, setRowError] = useState<{ id: string; message: string } | null>(
    null,
  );

  // Build the period payload. `null` means the custom range is
  // currently invalid; we suppress the IPC fetch in that case so the
  // user can finish typing before we round-trip to the main process.
  const period = useMemo(
    () => buildPeriod(preset, customFrom, customTo),
    [preset, customFrom, customTo],
  );
  const customRangeError = useMemo(
    () =>
      preset === 'custom'
        ? validateShiftCustomRange(customFrom, customTo)
        : undefined,
    [preset, customFrom, customTo],
  );

  const shiftsQuery = useQuery({
    queryKey: [SHIFT_LIST_KEY, scope, period],
    queryFn: () =>
      invokeIpc('shift.list', {
        scope,
        // The query is disabled when `period` is null, so this cast
        // can never reach the IPC boundary with an invalid payload.
        period: period as PeriodInput,
      }),
    enabled: period !== null,
  });

  // Owner-only: load staff for the create/edit form's userId dropdown.
  // Staff sessions never open the modal, so we skip the fetch entirely.
  const staffQuery = useQuery({
    queryKey: STAFF_LIST_KEY,
    queryFn: () => invokeIpc('staff.list', {}),
    enabled: isOwner,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      invokeIpc('shift.delete', { id }, { swallow: true }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [SHIFT_LIST_KEY] });
    },
  });

  function handleDelete(shift: Shift): void {
    setRowError(null);
    if (
      !window.confirm(
        `Delete shift on ${shift.date} (${formatTimeRange(shift.startTime, shift.endTime)})? This cannot be undone.`,
      )
    ) {
      return;
    }
    deleteMutation.mutate(shift.id, {
      onError: (err) => {
        const message =
          err instanceof IpcCallError ? err.message : 'Failed to delete shift';
        setRowError({ id: shift.id, message });
      },
    });
  }

  /* ------------------------------------------------------------------
   * Render branches: loading / error / data
   * ----------------------------------------------------------------*/

  const pageTitle = isOwner ? 'Shifts' : 'My Shift';

  if (period === null) {
    // Custom range typed but not yet valid — render the shell so the
    // user keeps the inputs they were editing without a list flash.
    return (
      <ShiftsShell
        title={pageTitle}
        isOwner={isOwner}
        preset={preset}
        customFrom={customFrom}
        customTo={customTo}
        customRangeError={customRangeError}
        onPresetChange={setPreset}
        onCustomFromChange={setCustomFrom}
        onCustomToChange={setCustomTo}
        onAdd={() => setModal({ kind: 'create' })}
      >
        <p className="mt-4 text-sm opacity-70">
          Pick a valid date range to see shifts.
        </p>
      </ShiftsShell>
    );
  }

  if (shiftsQuery.isLoading || (isOwner && staffQuery.isLoading)) {
    return (
      <ShiftsShell
        title={pageTitle}
        isOwner={isOwner}
        preset={preset}
        customFrom={customFrom}
        customTo={customTo}
        customRangeError={customRangeError}
        onPresetChange={setPreset}
        onCustomFromChange={setCustomFrom}
        onCustomToChange={setCustomTo}
        onAdd={() => setModal({ kind: 'create' })}
        ariaBusy
      >
        <p className="mt-4 text-sm opacity-70">Loading shifts…</p>
      </ShiftsShell>
    );
  }

  if (shiftsQuery.isError || (isOwner && staffQuery.isError)) {
    const err = shiftsQuery.error ?? staffQuery.error;
    return (
      <ShiftsShell
        title={pageTitle}
        isOwner={isOwner}
        preset={preset}
        customFrom={customFrom}
        customTo={customTo}
        customRangeError={customRangeError}
        onPresetChange={setPreset}
        onCustomFromChange={setCustomFrom}
        onCustomToChange={setCustomTo}
        onAdd={() => setModal({ kind: 'create' })}
      >
        <ErrorState
          className="mt-4"
          description={err instanceof Error ? err.message : 'Failed to load shifts'}
          onRetry={() => {
            void shiftsQuery.refetch();
            if (isOwner) void staffQuery.refetch();
          }}
        />
      </ShiftsShell>
    );
  }

  const shifts = shiftsQuery.data?.shifts ?? [];
  const staff = (staffQuery.data?.users ?? []).filter((u) => u.active);
  const staffById = new Map(staff.map((u) => [u.id, u]));

  return (
    <ShiftsShell
      title={pageTitle}
      isOwner={isOwner}
      preset={preset}
      customFrom={customFrom}
      customTo={customTo}
      customRangeError={customRangeError}
      onPresetChange={setPreset}
      onCustomFromChange={setCustomFrom}
      onCustomToChange={setCustomTo}
      onAdd={() => setModal({ kind: 'create' })}
      headerAction={
        isOwner ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setModal({ kind: 'create' })}
            disabled={staff.length === 0}
            title={
              staff.length === 0
                ? 'Add a Staff account before scheduling shifts'
                : undefined
            }
          >
            Add shift
          </button>
        ) : null
      }
    >
      {shifts.length === 0 ? (
        <ShiftsEmptyState
          isOwner={isOwner}
          canAdd={staff.length > 0}
          onAdd={() => setModal({ kind: 'create' })}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-zebra">
            <thead>
              <tr>
                <th>Date</th>
                <th>Time</th>
                {isOwner && <th>Staff</th>}
                <th>Note</th>
                {isOwner && <th className="w-48"></th>}
              </tr>
            </thead>
            <tbody>
              {shifts.map((shift) => {
                const user = staffById.get(shift.userId);
                return (
                  <tr key={shift.id}>
                    <td className="font-medium">{shift.date}</td>
                    <td>{formatTimeRange(shift.startTime, shift.endTime)}</td>
                    {isOwner && (
                      <td>
                        {user ? (
                          <span>
                            {user.displayName ?? user.username}
                            {user.displayName && (
                              <span className="ml-1 opacity-60">
                                ({user.username})
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="opacity-60">Unknown</span>
                        )}
                      </td>
                    )}
                    <td>
                      {shift.note ? (
                        shift.note
                      ) : (
                        <span className="opacity-60">—</span>
                      )}
                    </td>
                    {isOwner && (
                      <td className="space-x-2 text-right">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => {
                            setRowError(null);
                            setModal({ kind: 'edit', shift });
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-error"
                          onClick={() => handleDelete(shift)}
                          disabled={
                            deleteMutation.isPending &&
                            deleteMutation.variables === shift.id
                          }
                        >
                          Delete
                        </button>
                        {rowError?.id === shift.id && (
                          <div
                            role="alert"
                            className="alert alert-error mt-2 text-left text-sm"
                          >
                            <span>{rowError.message}</span>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {isOwner && modal.kind !== 'closed' && (
        <ShiftFormModal
          state={modal}
          staff={staff}
          onClose={() => setModal({ kind: 'closed' })}
          onSaved={() => {
            setModal({ kind: 'closed' });
            void queryClient.invalidateQueries({ queryKey: [SHIFT_LIST_KEY] });
          }}
        />
      )}
    </ShiftsShell>
  );
}

/* ------------------------------------------------------------------ */
/* Shell — header + period filter wrapper                              */
/* ------------------------------------------------------------------ */

interface ShiftsShellProps {
  title: string;
  isOwner: boolean;
  preset: PeriodPreset;
  customFrom: string;
  customTo: string;
  customRangeError: string | undefined;
  onPresetChange: (next: PeriodPreset) => void;
  onCustomFromChange: (next: string) => void;
  onCustomToChange: (next: string) => void;
  onAdd: () => void;
  headerAction?: JSX.Element | null;
  ariaBusy?: boolean;
  children: React.ReactNode;
}

function ShiftsShell({
  title,
  preset,
  customFrom,
  customTo,
  customRangeError,
  onPresetChange,
  onCustomFromChange,
  onCustomToChange,
  headerAction,
  ariaBusy,
  children,
}: ShiftsShellProps): JSX.Element {
  const fromId = useId();
  const toId = useId();
  const rangeErrorId = `${fromId}-error`;

  return (
    <section
      className="rounded-lg bg-base-100 p-6 shadow-sm"
      aria-busy={ariaBusy ? 'true' : undefined}
    >
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-primary">{title}</h1>
        {headerAction}
      </header>

      {/* Period filter chips (Req 18.7). */}
      <div
        className="mb-4 flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Period filter"
      >
        {PERIOD_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={
              preset === p.id
                ? 'btn btn-sm btn-primary'
                : 'btn btn-sm btn-outline'
            }
            onClick={() => onPresetChange(p.id)}
            aria-pressed={preset === p.id}
          >
            {p.label}
          </button>
        ))}
      </div>

      {preset === 'custom' && (
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <div className="form-control">
            <label className="label" htmlFor={fromId}>
              <span className="label-text">From</span>
            </label>
            <input
              id={fromId}
              type="date"
              className={
                customRangeError !== undefined
                  ? 'input input-bordered input-error'
                  : 'input input-bordered'
              }
              value={customFrom}
              onChange={(e) => onCustomFromChange(e.target.value)}
              aria-invalid={customRangeError !== undefined}
              aria-describedby={
                customRangeError !== undefined ? rangeErrorId : undefined
              }
            />
          </div>
          <div className="form-control">
            <label className="label" htmlFor={toId}>
              <span className="label-text">To</span>
            </label>
            <input
              id={toId}
              type="date"
              className={
                customRangeError !== undefined
                  ? 'input input-bordered input-error'
                  : 'input input-bordered'
              }
              value={customTo}
              onChange={(e) => onCustomToChange(e.target.value)}
              aria-invalid={customRangeError !== undefined}
              aria-describedby={
                customRangeError !== undefined ? rangeErrorId : undefined
              }
            />
          </div>
          {customRangeError !== undefined && (
            <span
              id={rangeErrorId}
              role="alert"
              className="label-text-alt text-error"
            >
              {customRangeError}
            </span>
          )}
        </div>
      )}

      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Empty state                                                         */
/* ------------------------------------------------------------------ */

function ShiftsEmptyState({
  isOwner,
  canAdd,
  onAdd,
}: {
  isOwner: boolean;
  canAdd: boolean;
  onAdd: () => void;
}): JSX.Element {
  if (!isOwner) {
    return (
      <EmptyState
        title="No shifts scheduled"
        description="Your owner will schedule shifts here when they are ready."
      />
    );
  }
  if (!canAdd) {
    return (
      <EmptyState
        title="No shifts scheduled"
        description="Add a Staff account first, then schedule their shifts."
      />
    );
  }
  return (
    <EmptyState
      title="No shifts scheduled"
      description="Schedule a shift so your staff knows when to work."
      action={
        <button type="button" className="btn btn-primary" onClick={onAdd}>
          Add shift
        </button>
      }
    />
  );
}

/* ------------------------------------------------------------------ */
/* Form modal                                                          */
/* ------------------------------------------------------------------ */

interface ShiftFormModalProps {
  state: Exclude<ModalState, { kind: 'closed' }>;
  staff: PublicUser[];
  onClose: () => void;
  onSaved: () => void;
}

/**
 * Owner-only Create / Edit modal. Fields:
 *
 *   - userId    (select; populated from `staff.list`, active staff only)
 *   - date      (`<input type="date">`, native picker)
 *   - startTime (`<input type="time">`, native picker)
 *   - endTime   (`<input type="time">`, native picker)
 *   - note      (textarea, optional, ≤ 200 chars)
 *
 * All renderer-side validation lives in `validateShiftForm`. Server-
 * side validation errors are mapped back to the same field through
 * the `IpcCallError.field` carrier so the user sees a single inline
 * message in the right place (Req 27.6).
 */
function ShiftFormModal({
  state,
  staff,
  onClose,
  onSaved,
}: ShiftFormModalProps): JSX.Element {
  const isEdit = state.kind === 'edit';

  const titleId = useId();
  const userIdId = useId();
  const dateId = useId();
  const startTimeId = useId();
  const endTimeId = useId();
  const noteId = useId();
  const userIdErrorId = `${userIdId}-error`;
  const dateErrorId = `${dateId}-error`;
  const startTimeErrorId = `${startTimeId}-error`;
  const endTimeErrorId = `${endTimeId}-error`;
  const noteErrorId = `${noteId}-error`;
  const submitErrorId = `${titleId}-submit-error`;
  const { closeWithSound } = useModalSounds();
  // Close handler — pairs `playClose` with the unmount animation
  // (Req 24.2, 24.5). The mount-side `playOpen` is fired by
  // `useModalSounds`.
  const handleClose = (): void => closeWithSound(onClose);

  const initialUserId =
    isEdit ? state.shift.userId : (staff[0]?.id ?? '');

  const [values, setValues] = useState<ShiftFormValues>({
    userId: initialUserId,
    date: isEdit ? state.shift.date : todayIsoDate(),
    startTime: isEdit ? state.shift.startTime : '09:00',
    endTime: isEdit ? state.shift.endTime : '17:00',
    note: isEdit ? (state.shift.note ?? '') : '',
  });
  const [errors, setErrors] = useState<ShiftFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const userIdRef = useRef<HTMLSelectElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const startTimeRef = useRef<HTMLInputElement>(null);
  const endTimeRef = useRef<HTMLInputElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const focusTargetRef = useRef<keyof ShiftFormErrors | null>('userId');

  // Move focus to the first errored field after a render that
  // produces new errors (Req 27.6). Initial focus runs once on open
  // because `focusTargetRef` defaults to `'userId'`.
  useEffect(() => {
    switch (focusTargetRef.current) {
      case 'userId':
        userIdRef.current?.focus();
        break;
      case 'date':
        dateRef.current?.focus();
        break;
      case 'startTime':
        startTimeRef.current?.focus();
        break;
      case 'endTime':
        endTimeRef.current?.focus();
        break;
      case 'note':
        noteRef.current?.focus();
        break;
      default:
        break;
    }
    focusTargetRef.current = null;
  }, [errors, submitError]);

  function setField<K extends keyof ShiftFormValues>(
    field: K,
    value: ShiftFormValues[K],
  ): void {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      // Clear the error on this field as the user edits (Req 27.7).
      // Also clear `endTime` when the user edits `startTime`, since
      // the cross-field message could be stale either way.
      const next: ShiftFormErrors = { ...prev };
      delete next[field as keyof ShiftFormErrors];
      if (field === 'startTime') delete next.endTime;
      return next;
    });
    if (submitError !== null) setSubmitError(null);
  }

  function focusFirstError(errs: ShiftFormErrors): void {
    if (errs.userId !== undefined) focusTargetRef.current = 'userId';
    else if (errs.date !== undefined) focusTargetRef.current = 'date';
    else if (errs.startTime !== undefined) focusTargetRef.current = 'startTime';
    else if (errs.endTime !== undefined) focusTargetRef.current = 'endTime';
    else if (errs.note !== undefined) focusTargetRef.current = 'note';
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    setSubmitError(null);

    const validation = validateShiftForm(values);
    if (Object.keys(validation).length > 0) {
      focusFirstError(validation);
      setErrors(validation);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const trimmedNote = values.note.trim();
      const noteValue = trimmedNote.length === 0 ? null : trimmedNote;

      if (state.kind === 'create') {
        const payload: {
          userId: string;
          date: IsoDate;
          startTime: string;
          endTime: string;
          note?: string | null;
        } = {
          userId: values.userId,
          date: values.date,
          startTime: values.startTime,
          endTime: values.endTime,
        };
        if (noteValue !== null) payload.note = noteValue;
        await invokeIpc('shift.create', payload, { swallow: true });
      } else {
        const patch: ShiftPatch = {};
        if (values.userId !== state.shift.userId) {
          patch.userId = values.userId;
        }
        if (values.date !== state.shift.date) {
          patch.date = values.date;
        }
        if (values.startTime !== state.shift.startTime) {
          patch.startTime = values.startTime;
        }
        if (values.endTime !== state.shift.endTime) {
          patch.endTime = values.endTime;
        }
        const previousNote = state.shift.note ?? '';
        if (trimmedNote !== previousNote) {
          patch.note = noteValue;
        }
        await invokeIpc(
          'shift.update',
          { id: state.shift.id, patch },
          { swallow: true },
        );
      }
      onSaved();
    } catch (err) {
      if (err instanceof IpcCallError && err.code === 'VALIDATION') {
        const field = err.field ?? '';
        if (
          field === 'userId' ||
          field === 'date' ||
          field === 'startTime' ||
          field === 'endTime' ||
          field === 'note'
        ) {
          const next: ShiftFormErrors = { [field]: err.message };
          focusFirstError(next);
          setErrors(next);
        } else {
          setSubmitError(err.message);
        }
      } else if (err instanceof IpcCallError) {
        setSubmitError(err.message);
      } else {
        setSubmitError(
          err instanceof Error ? err.message : 'Failed to save shift',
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
            {isEdit ? 'Edit shift' : 'Add shift'}
          </h2>

          <div className="form-control">
            <label className="label" htmlFor={userIdId}>
              <span className="label-text">Staff</span>
            </label>
            <select
              id={userIdId}
              ref={userIdRef}
              className={
                errors.userId
                  ? 'select select-bordered select-error'
                  : 'select select-bordered'
              }
              value={values.userId}
              onChange={(e) => setField('userId', e.target.value)}
              aria-invalid={errors.userId !== undefined}
              aria-describedby={
                errors.userId !== undefined ? userIdErrorId : undefined
              }
              disabled={submitting}
            >
              {staff.length === 0 && <option value="">No staff available</option>}
              {staff.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.displayName ? `${u.displayName} (${u.username})` : u.username}
                </option>
              ))}
            </select>
            {errors.userId !== undefined && (
              <span
                id={userIdErrorId}
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                {errors.userId}
              </span>
            )}
          </div>

          <div className="form-control">
            <label className="label" htmlFor={dateId}>
              <span className="label-text">Date</span>
            </label>
            <input
              id={dateId}
              ref={dateRef}
              type="date"
              className={
                errors.date
                  ? 'input input-bordered input-error'
                  : 'input input-bordered'
              }
              value={values.date}
              onChange={(e) => setField('date', e.target.value)}
              aria-invalid={errors.date !== undefined}
              aria-describedby={
                errors.date !== undefined ? dateErrorId : undefined
              }
              disabled={submitting}
            />
            {errors.date !== undefined && (
              <span
                id={dateErrorId}
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                {errors.date}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="form-control">
              <label className="label" htmlFor={startTimeId}>
                <span className="label-text">Start time</span>
              </label>
              <input
                id={startTimeId}
                ref={startTimeRef}
                type="time"
                className={
                  errors.startTime
                    ? 'input input-bordered input-error'
                    : 'input input-bordered'
                }
                value={values.startTime}
                onChange={(e) => setField('startTime', e.target.value)}
                aria-invalid={errors.startTime !== undefined}
                aria-describedby={
                  errors.startTime !== undefined ? startTimeErrorId : undefined
                }
                disabled={submitting}
              />
              {errors.startTime !== undefined && (
                <span
                  id={startTimeErrorId}
                  role="alert"
                  className="label-text-alt mt-1 text-error"
                >
                  {errors.startTime}
                </span>
              )}
            </div>

            <div className="form-control">
              <label className="label" htmlFor={endTimeId}>
                <span className="label-text">End time</span>
              </label>
              <input
                id={endTimeId}
                ref={endTimeRef}
                type="time"
                className={
                  errors.endTime
                    ? 'input input-bordered input-error'
                    : 'input input-bordered'
                }
                value={values.endTime}
                onChange={(e) => setField('endTime', e.target.value)}
                aria-invalid={errors.endTime !== undefined}
                aria-describedby={
                  errors.endTime !== undefined ? endTimeErrorId : undefined
                }
                disabled={submitting}
              />
              {errors.endTime !== undefined && (
                <span
                  id={endTimeErrorId}
                  role="alert"
                  className="label-text-alt mt-1 text-error"
                >
                  {errors.endTime}
                </span>
              )}
            </div>
          </div>

          <div className="form-control">
            <label className="label" htmlFor={noteId}>
              <span className="label-text">
                Note <span className="opacity-60">(optional)</span>
              </span>
            </label>
            <textarea
              id={noteId}
              ref={noteRef}
              className={
                errors.note
                  ? 'textarea textarea-bordered textarea-error'
                  : 'textarea textarea-bordered'
              }
              rows={3}
              maxLength={SHIFT_NOTE_MAX_LENGTH}
              value={values.note}
              onChange={(e) => setField('note', e.target.value)}
              aria-invalid={errors.note !== undefined}
              aria-describedby={
                errors.note !== undefined ? noteErrorId : undefined
              }
              disabled={submitting}
            />
            {errors.note !== undefined && (
              <span
                id={noteErrorId}
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                {errors.note}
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
              {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create'}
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
