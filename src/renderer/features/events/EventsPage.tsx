/**
 * EventsPage — role-aware Cafe Event list (Req 19.4, 19.5, 27.5).
 *
 * Mounted at `/events` by `nav.tsx` and reachable by every
 * authenticated session. The page renders one of two shapes based
 * on the active role:
 *
 *   - Owner   → full CRUD view.
 *               Lists every event via `event.list` and exposes
 *               create / edit / delete controls wired to
 *               `event.create` / `event.update` / `event.delete`.
 *
 *   - Staff   → read-only view.
 *               Lists every event via `event.list` (Req 19.5 makes
 *               reads open to all). No CRUD controls are rendered
 *               (the IPC `ROLE_MATRIX` would reject them anyway —
 *               Req 19.6).
 *
 * Ordering (Req 19.5):
 *   The service returns rows ordered by `(date ASC, created_at ASC)`.
 *   The page does not re-sort.
 *
 * Empty state (Req 27.5):
 *   "No upcoming events" displays when there are no events whose
 *   date is on or after today. Past events are listed in a separate
 *   section so deleting old rows is still convenient — the headline
 *   empty-state copy still fires when no upcoming events exist.
 *
 * @see design.md §Service Catalogue (Event_Service)
 * @see Requirements 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 27.5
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

import type { CafeEvent, EventPatch, IsoDate } from '@shared';

import { IpcCallError, invokeIpc } from '../../hooks/useIpc';
import { useAuth } from '../../hooks/useAuth';
import { useModalSounds } from '../../hooks/useAppSound';
import { EmptyState, ErrorState } from '../../components/ui';
import {
  EVENT_DESCRIPTION_MAX_LENGTH,
  EVENT_TITLE_MAX_LENGTH,
  todayIsoDate,
  validateEventForm,
  type EventFormErrors,
  type EventFormValues,
} from './events.validation';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

/** Stable query-key prefix so we can invalidate every variant at once. */
const EVENT_LIST_KEY = ['event.list'] as const;

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

type ModalState =
  | { kind: 'closed' }
  | { kind: 'create' }
  | { kind: 'edit'; event: CafeEvent };

export function EventsPage(): JSX.Element {
  const { isOwner } = useAuth();
  const queryClient = useQueryClient();

  const [modal, setModal] = useState<ModalState>({ kind: 'closed' });
  const [rowError, setRowError] = useState<{ id: string; message: string } | null>(
    null,
  );

  const eventsQuery = useQuery({
    queryKey: EVENT_LIST_KEY,
    queryFn: () => invokeIpc('event.list', {}),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      invokeIpc('event.delete', { id }, { swallow: true }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: EVENT_LIST_KEY });
    },
  });

  function handleDelete(event: CafeEvent): void {
    setRowError(null);
    if (
      !window.confirm(
        `Delete event "${event.title}" on ${event.date}? This cannot be undone.`,
      )
    ) {
      return;
    }
    deleteMutation.mutate(event.id, {
      onError: (err) => {
        const message =
          err instanceof IpcCallError ? err.message : 'Failed to delete event';
        setRowError({ id: event.id, message });
      },
    });
  }

  /* ------------------------------------------------------------------
   * Render branches: loading / error / data
   * ----------------------------------------------------------------*/

  if (eventsQuery.isLoading) {
    return (
      <section
        className="rounded-lg bg-base-100 p-6 shadow-sm"
        aria-busy="true"
      >
        <h1 className="text-2xl font-semibold text-primary">Events</h1>
        <p className="mt-2 text-sm opacity-70">Loading events…</p>
      </section>
    );
  }

  if (eventsQuery.isError) {
    return (
      <section className="rounded-lg bg-base-100 p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-primary">Events</h1>
        <ErrorState
          className="mt-4"
          description={
            eventsQuery.error instanceof Error
              ? eventsQuery.error.message
              : 'Failed to load events'
          }
          onRetry={() => void eventsQuery.refetch()}
        />
      </section>
    );
  }

  const events = eventsQuery.data?.events ?? [];
  const today = todayIsoDate();
  // Service already orders by `(date ASC, created_at ASC)`, so a
  // simple linear partition preserves that ordering inside each
  // bucket without re-sorting (Req 19.5).
  const upcoming = events.filter((e) => e.date >= today);
  const past = events.filter((e) => e.date < today);

  return (
    <section className="rounded-lg bg-base-100 p-6 shadow-sm">
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-primary">Events</h1>
        {isOwner && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setRowError(null);
              setModal({ kind: 'create' });
            }}
          >
            Add event
          </button>
        )}
      </header>

      {/* Upcoming section — empty state copy follows Req 27.5. */}
      <h2 className="text-sm font-medium uppercase tracking-wide opacity-70">
        Upcoming
      </h2>
      {upcoming.length === 0 ? (
        <UpcomingEmptyState
          isOwner={isOwner}
          onAdd={() => {
            setRowError(null);
            setModal({ kind: 'create' });
          }}
        />
      ) : (
        <EventTable
          events={upcoming}
          isOwner={isOwner}
          rowError={rowError}
          deletingId={
            deleteMutation.isPending
              ? (deleteMutation.variables ?? null)
              : null
          }
          onEdit={(event) => {
            setRowError(null);
            setModal({ kind: 'edit', event });
          }}
          onDelete={handleDelete}
        />
      )}

      {past.length > 0 && (
        <>
          <h2 className="mt-8 text-sm font-medium uppercase tracking-wide opacity-70">
            Past
          </h2>
          <EventTable
            events={past}
            isOwner={isOwner}
            rowError={rowError}
            deletingId={
              deleteMutation.isPending
                ? (deleteMutation.variables ?? null)
                : null
            }
            onEdit={(event) => {
              setRowError(null);
              setModal({ kind: 'edit', event });
            }}
            onDelete={handleDelete}
            muted
          />
        </>
      )}

      {isOwner && modal.kind !== 'closed' && (
        <EventFormModal
          state={modal}
          onClose={() => setModal({ kind: 'closed' })}
          onSaved={() => {
            setModal({ kind: 'closed' });
            void queryClient.invalidateQueries({ queryKey: EVENT_LIST_KEY });
          }}
        />
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Empty state (Req 27.5)                                              */
/* ------------------------------------------------------------------ */

function UpcomingEmptyState({
  isOwner,
  onAdd,
}: {
  isOwner: boolean;
  onAdd: () => void;
}): JSX.Element {
  // Owner sees a primary "Add event" call-to-action; Staff sees only
  // the message because they cannot create events (Req 27.5, 19.5).
  if (isOwner) {
    return (
      <EmptyState
        className="mt-2"
        title="No upcoming events"
        description="Add an event so the team knows what is coming up."
        action={
          <button type="button" className="btn btn-primary" onClick={onAdd}>
            Add event
          </button>
        }
      />
    );
  }
  return (
    <EmptyState
      className="mt-2"
      title="No upcoming events"
      description="Your owner will post events here when they are ready."
    />
  );
}

/* ------------------------------------------------------------------ */
/* Table                                                               */
/* ------------------------------------------------------------------ */

interface EventTableProps {
  events: CafeEvent[];
  isOwner: boolean;
  rowError: { id: string; message: string } | null;
  deletingId: string | null;
  onEdit: (event: CafeEvent) => void;
  onDelete: (event: CafeEvent) => void;
  /** Render rows with reduced opacity (used for past events). */
  muted?: boolean;
}

function EventTable({
  events,
  isOwner,
  rowError,
  deletingId,
  onEdit,
  onDelete,
  muted,
}: EventTableProps): JSX.Element {
  return (
    <div className={muted ? 'mt-2 overflow-x-auto opacity-80' : 'mt-2 overflow-x-auto'}>
      <table className="table table-zebra">
        <thead>
          <tr>
            <th className="w-32">Date</th>
            <th>Title</th>
            <th>Description</th>
            {isOwner && <th className="w-48"></th>}
          </tr>
        </thead>
        <tbody>
          {events.map((event) => (
            <tr key={event.id}>
              <td className="font-medium">{event.date}</td>
              <td className="font-medium">{event.title}</td>
              <td>
                {event.description ? (
                  event.description
                ) : (
                  <span className="opacity-60">—</span>
                )}
              </td>
              {isOwner && (
                <td className="space-x-2 text-right">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => onEdit(event)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-error"
                    onClick={() => onDelete(event)}
                    disabled={deletingId === event.id}
                  >
                    Delete
                  </button>
                  {rowError?.id === event.id && (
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
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Form modal                                                          */
/* ------------------------------------------------------------------ */

interface EventFormModalProps {
  state: Exclude<ModalState, { kind: 'closed' }>;
  onClose: () => void;
  onSaved: () => void;
}

/**
 * Owner-only Create / Edit modal. Fields:
 *
 *   - title       (input, required, ≤ 100 chars after trim)
 *   - date        (`<input type="date">`, required, valid calendar day)
 *   - description (textarea, optional, ≤ 500 chars after trim)
 *
 * All renderer-side validation lives in `validateEventForm`. Server-
 * side validation errors are mapped back to the same field through
 * the `IpcCallError.field` carrier so the user sees a single inline
 * message in the right place (Req 27.6).
 */
function EventFormModal({
  state,
  onClose,
  onSaved,
}: EventFormModalProps): JSX.Element {
  const isEdit = state.kind === 'edit';

  const titleId = useId();
  const titleFieldId = useId();
  const dateId = useId();
  const descriptionId = useId();
  const titleErrorId = `${titleFieldId}-error`;
  const dateErrorId = `${dateId}-error`;
  const descriptionErrorId = `${descriptionId}-error`;
  const submitErrorId = `${titleId}-submit-error`;
  const { closeWithSound } = useModalSounds();
  // Close handler — pairs `playClose` with the unmount animation
  // (Req 24.2, 24.5). The mount-side `playOpen` is fired by
  // `useModalSounds`.
  const handleClose = (): void => closeWithSound(onClose);

  const [values, setValues] = useState<EventFormValues>({
    title: isEdit ? state.event.title : '',
    date: isEdit ? state.event.date : todayIsoDate(),
    description: isEdit ? (state.event.description ?? '') : '',
  });
  const [errors, setErrors] = useState<EventFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const titleRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const focusTargetRef = useRef<keyof EventFormErrors | null>('title');

  // Move focus to the first errored field after a render that
  // produces new errors (Req 27.6). Initial focus runs once on open
  // because `focusTargetRef` defaults to `'title'`.
  useEffect(() => {
    switch (focusTargetRef.current) {
      case 'title':
        titleRef.current?.focus();
        break;
      case 'date':
        dateRef.current?.focus();
        break;
      case 'description':
        descriptionRef.current?.focus();
        break;
      default:
        break;
    }
    focusTargetRef.current = null;
  }, [errors, submitError]);

  function setField<K extends keyof EventFormValues>(
    field: K,
    value: EventFormValues[K],
  ): void {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      // Clear the error on this field as the user edits (Req 27.7).
      const next: EventFormErrors = { ...prev };
      delete next[field as keyof EventFormErrors];
      return next;
    });
    if (submitError !== null) setSubmitError(null);
  }

  function focusFirstError(errs: EventFormErrors): void {
    if (errs.title !== undefined) focusTargetRef.current = 'title';
    else if (errs.date !== undefined) focusTargetRef.current = 'date';
    else if (errs.description !== undefined) focusTargetRef.current = 'description';
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    setSubmitError(null);

    const validation = validateEventForm(values);
    if (Object.keys(validation).length > 0) {
      focusFirstError(validation);
      setErrors(validation);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const trimmedTitle = values.title.trim();
      const trimmedDescription = values.description.trim();
      const descriptionValue =
        trimmedDescription.length === 0 ? null : trimmedDescription;

      if (state.kind === 'create') {
        const payload: {
          title: string;
          date: IsoDate;
          description?: string | null;
        } = {
          title: trimmedTitle,
          date: values.date as IsoDate,
        };
        if (descriptionValue !== null) {
          payload.description = descriptionValue;
        }
        await invokeIpc('event.create', payload, { swallow: true });
      } else {
        const patch: EventPatch = {};
        if (trimmedTitle !== state.event.title) {
          patch.title = trimmedTitle;
        }
        if (values.date !== state.event.date) {
          patch.date = values.date as IsoDate;
        }
        const previousDescription = state.event.description ?? '';
        if (trimmedDescription !== previousDescription) {
          patch.description = descriptionValue;
        }
        await invokeIpc(
          'event.update',
          { id: state.event.id, patch },
          { swallow: true },
        );
      }
      onSaved();
    } catch (err) {
      if (err instanceof IpcCallError && err.code === 'VALIDATION') {
        const field = err.field ?? '';
        if (
          field === 'title' ||
          field === 'date' ||
          field === 'description'
        ) {
          const next: EventFormErrors = { [field]: err.message };
          focusFirstError(next);
          setErrors(next);
        } else {
          setSubmitError(err.message);
        }
      } else if (err instanceof IpcCallError) {
        setSubmitError(err.message);
      } else {
        setSubmitError(
          err instanceof Error ? err.message : 'Failed to save event',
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
            {isEdit ? 'Edit event' : 'Add event'}
          </h2>

          <div className="form-control">
            <label className="label" htmlFor={titleFieldId}>
              <span className="label-text">Title</span>
            </label>
            <input
              id={titleFieldId}
              ref={titleRef}
              className={
                errors.title
                  ? 'input input-bordered input-error'
                  : 'input input-bordered'
              }
              type="text"
              autoComplete="off"
              maxLength={EVENT_TITLE_MAX_LENGTH}
              value={values.title}
              onChange={(e) => setField('title', e.target.value)}
              aria-invalid={errors.title !== undefined}
              aria-describedby={
                errors.title !== undefined ? titleErrorId : undefined
              }
              disabled={submitting}
            />
            {errors.title !== undefined && (
              <span
                id={titleErrorId}
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                {errors.title}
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

          <div className="form-control">
            <label className="label" htmlFor={descriptionId}>
              <span className="label-text">
                Description <span className="opacity-60">(optional)</span>
              </span>
            </label>
            <textarea
              id={descriptionId}
              ref={descriptionRef}
              className={
                errors.description
                  ? 'textarea textarea-bordered textarea-error'
                  : 'textarea textarea-bordered'
              }
              rows={3}
              maxLength={EVENT_DESCRIPTION_MAX_LENGTH}
              value={values.description}
              onChange={(e) => setField('description', e.target.value)}
              aria-invalid={errors.description !== undefined}
              aria-describedby={
                errors.description !== undefined ? descriptionErrorId : undefined
              }
              disabled={submitting}
            />
            {errors.description !== undefined && (
              <span
                id={descriptionErrorId}
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                {errors.description}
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
