/**
 * ExpensesPage — Owner-only expense ledger (Req 14.1, 14.5, 14.6,
 * 14.7, 14.9, 27.3, 27.8).
 *
 * Mounted at `/expenses` by `nav.tsx`. Owner-only on every IPC
 * channel (Req 14.8) — `ROLE_MATRIX` in `src/main/ipc/guard.ts`
 * enforces that at the boundary, and the route loader also marks
 * the path as `requireOwner`. The page still consults `useAuth()`
 * because Requirement 27.3 calls out a role-aware empty state — a
 * Staff session that ever lands on this page (e.g. via a future
 * direct-link admin tool) sees the message-only branch.
 *
 * Surface:
 *   - Filter bar with category chips and a date-range picker
 *     (Req 14.9). Filters are sent to `expense.list` with AND
 *     semantics; an invalid range pauses the query so the renderer
 *     does not flash an error while the user is still typing.
 *   - List table ordered by `date DESC` (the service's own
 *     ordering — the renderer does not re-sort).
 *   - Create / Edit modal wired to `expense.create` / `expense.update`
 *     with the same validators that the service uses.
 *   - Delete with `window.confirm` confirmation, surfacing
 *     row-scoped errors when the IPC call rejects.
 *
 * Empty state (Req 27.3):
 *   When the filtered list is empty, the page renders the shared
 *   "No expenses yet" empty state. Owner sees a primary "Add expense"
 *   call-to-action; Staff sees only the message because they cannot
 *   create expenses.
 *
 * Error state (Req 27.8):
 *   When the IPC fetch fails, the page renders a distinct alert with
 *   the failure description and a "Retry" action so the user can
 *   re-trigger the query without remounting the page.
 *
 * @see design.md §Service Catalogue (Expense_Service)
 * @see Requirements 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 14.8, 14.9, 27.3, 27.8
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
  EXPENSE_CATEGORY_VALUES,
  type Expense,
  type ExpenseCategory,
  type ExpensePatch,
  type IsoDate,
  type MoneyString,
} from '@shared';

import { IpcCallError, invokeIpc } from '../../hooks/useIpc';
import { useAuth } from '../../hooks/useAuth';
import { useModalSounds } from '../../hooks/useAppSound';
import { EmptyState, ErrorState } from '../../components/ui';
import {
  EXPENSE_CATEGORY_LABELS,
  EXPENSE_NOTE_MAX_LENGTH,
  validateExpenseForm,
  validateExpenseRange,
  type ExpenseFormErrors,
  type ExpenseFormValues,
} from './expenses.validation';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

/** Stable query-key prefix so we can invalidate every variant at once. */
const EXPENSE_LIST_KEY = 'expense.list' as const;

/** Sentinel value for the "All categories" filter chip. */
const ALL_CATEGORIES = '__ALL__' as const;
type CategoryFilter = ExpenseCategory | typeof ALL_CATEGORIES;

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

/**
 * Render a money string as `Rp 1.234.567,89` for display only.
 * Mirrors the `formatMoney` helper in `MenuPage` so the renderer
 * presents money consistently across pages.
 */
function formatMoney(value: MoneyString): string {
  const [intPart, fracPart = ''] = value.split('.');
  const grouped = (intPart ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return fracPart.length > 0 ? `Rp ${grouped},${fracPart}` : `Rp ${grouped}`;
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

type ModalState =
  | { kind: 'closed' }
  | { kind: 'create' }
  | { kind: 'edit'; expense: Expense };

export function ExpensesPage(): JSX.Element {
  const { isOwner } = useAuth();
  const queryClient = useQueryClient();

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>(
    ALL_CATEGORIES,
  );
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [modal, setModal] = useState<ModalState>({ kind: 'closed' });
  const [rowError, setRowError] = useState<{ id: string; message: string } | null>(
    null,
  );

  const rangeError = useMemo(
    () => validateExpenseRange(fromDate, toDate),
    [fromDate, toDate],
  );

  // Build the IPC payload only when the range is valid. When the
  // range is invalid we suppress the fetch so the user can finish
  // typing without the list flashing an error.
  const listPayload = useMemo(() => {
    const payload: {
      from?: IsoDate;
      to?: IsoDate;
      category?: ExpenseCategory;
    } = {};
    const trimmedFrom = fromDate.trim();
    const trimmedTo = toDate.trim();
    if (trimmedFrom.length > 0) payload.from = trimmedFrom;
    if (trimmedTo.length > 0) payload.to = trimmedTo;
    if (categoryFilter !== ALL_CATEGORIES) {
      payload.category = categoryFilter;
    }
    return payload;
  }, [fromDate, toDate, categoryFilter]);

  const expensesQuery = useQuery({
    queryKey: [EXPENSE_LIST_KEY, listPayload],
    queryFn: () => invokeIpc('expense.list', listPayload),
    enabled: rangeError === undefined,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      invokeIpc('expense.delete', { id }, { swallow: true }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [EXPENSE_LIST_KEY] });
    },
  });

  function handleDelete(expense: Expense): void {
    setRowError(null);
    if (
      !window.confirm(
        `Delete this ${EXPENSE_CATEGORY_LABELS[expense.category]} expense from ${expense.date}? This cannot be undone.`,
      )
    ) {
      return;
    }
    deleteMutation.mutate(expense.id, {
      onError: (err) => {
        const message =
          err instanceof IpcCallError ? err.message : 'Failed to delete expense';
        setRowError({ id: expense.id, message });
      },
    });
  }

  /* ------------------------------------------------------------------
   * Render branches: invalid range / loading / error / data
   * ----------------------------------------------------------------*/

  const pageTitle = 'Expenses';

  if (rangeError !== undefined) {
    // Range typed but not yet valid — render the shell so the user
    // keeps the inputs they were editing without a list flash.
    return (
      <ExpensesShell
        title={pageTitle}
        isOwner={isOwner}
        categoryFilter={categoryFilter}
        fromDate={fromDate}
        toDate={toDate}
        rangeError={rangeError}
        onCategoryFilterChange={setCategoryFilter}
        onFromDateChange={setFromDate}
        onToDateChange={setToDate}
        onAdd={() => setModal({ kind: 'create' })}
      >
        <p className="mt-4 text-sm opacity-70">
          Pick a valid date range to see expenses.
        </p>
      </ExpensesShell>
    );
  }

  if (expensesQuery.isLoading) {
    return (
      <ExpensesShell
        title={pageTitle}
        isOwner={isOwner}
        categoryFilter={categoryFilter}
        fromDate={fromDate}
        toDate={toDate}
        rangeError={undefined}
        onCategoryFilterChange={setCategoryFilter}
        onFromDateChange={setFromDate}
        onToDateChange={setToDate}
        onAdd={() => setModal({ kind: 'create' })}
        ariaBusy
      >
        <p className="mt-4 text-sm opacity-70">Loading expenses…</p>
      </ExpensesShell>
    );
  }

  if (expensesQuery.isError) {
    return (
      <ExpensesShell
        title={pageTitle}
        isOwner={isOwner}
        categoryFilter={categoryFilter}
        fromDate={fromDate}
        toDate={toDate}
        rangeError={undefined}
        onCategoryFilterChange={setCategoryFilter}
        onFromDateChange={setFromDate}
        onToDateChange={setToDate}
        onAdd={() => setModal({ kind: 'create' })}
      >
        <ErrorState
          className="mt-4"
          description={
            expensesQuery.error instanceof Error
              ? expensesQuery.error.message
              : 'Failed to load expenses'
          }
          onRetry={() => {
            void expensesQuery.refetch();
          }}
        />
      </ExpensesShell>
    );
  }

  const expenses = expensesQuery.data?.expenses ?? [];
  const total = expenses.reduce((sum, e) => sum + Number(e.amount), 0);

  return (
    <ExpensesShell
      title={pageTitle}
      isOwner={isOwner}
      categoryFilter={categoryFilter}
      fromDate={fromDate}
      toDate={toDate}
      rangeError={undefined}
      onCategoryFilterChange={setCategoryFilter}
      onFromDateChange={setFromDate}
      onToDateChange={setToDate}
      onAdd={() => setModal({ kind: 'create' })}
      headerAction={
        isOwner ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setModal({ kind: 'create' })}
          >
            Add expense
          </button>
        ) : null
      }
    >
      {expenses.length === 0 ? (
        <ExpensesEmptyState
          isOwner={isOwner}
          onAdd={() => setModal({ kind: 'create' })}
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="table table-zebra">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Category</th>
                  <th className="text-right">Amount</th>
                  <th>Note</th>
                  {isOwner && <th className="w-48"></th>}
                </tr>
              </thead>
              <tbody>
                {expenses.map((expense) => (
                  <tr key={expense.id}>
                    <td className="font-medium">{expense.date}</td>
                    <td>{EXPENSE_CATEGORY_LABELS[expense.category]}</td>
                    <td className="text-right font-mono">
                      {formatMoney(expense.amount)}
                    </td>
                    <td>
                      {expense.note ? (
                        expense.note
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
                            setModal({ kind: 'edit', expense });
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-error"
                          onClick={() => handleDelete(expense)}
                          disabled={
                            deleteMutation.isPending &&
                            deleteMutation.variables === expense.id
                          }
                        >
                          Delete
                        </button>
                        {rowError?.id === expense.id && (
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
              <tfoot>
                <tr>
                  <th colSpan={2} className="text-right">
                    Total
                  </th>
                  <th className="text-right font-mono">
                    {formatMoney(
                      // The display total is recomputed from the rows
                      // visible to the current filter. Any rounding
                      // difference vs. server aggregation would only
                      // show up if amounts had >2 fractional digits,
                      // which the schema rejects (Req 14.3).
                      (total.toFixed(2).replace(
                        /\.?0+$/,
                        '',
                      ) || '0') as MoneyString,
                    )}
                  </th>
                  <th colSpan={isOwner ? 2 : 1} />
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}

      {isOwner && modal.kind !== 'closed' && (
        <ExpenseFormModal
          state={modal}
          onClose={() => setModal({ kind: 'closed' })}
          onSaved={() => {
            setModal({ kind: 'closed' });
            void queryClient.invalidateQueries({
              queryKey: [EXPENSE_LIST_KEY],
            });
          }}
        />
      )}
    </ExpensesShell>
  );
}

/* ------------------------------------------------------------------ */
/* Shell — header + filter wrapper                                     */
/* ------------------------------------------------------------------ */

interface ExpensesShellProps {
  title: string;
  isOwner: boolean;
  categoryFilter: CategoryFilter;
  fromDate: string;
  toDate: string;
  rangeError: string | undefined;
  onCategoryFilterChange: (next: CategoryFilter) => void;
  onFromDateChange: (next: string) => void;
  onToDateChange: (next: string) => void;
  onAdd: () => void;
  headerAction?: JSX.Element | null;
  ariaBusy?: boolean;
  children: React.ReactNode;
}

function ExpensesShell({
  title,
  categoryFilter,
  fromDate,
  toDate,
  rangeError,
  onCategoryFilterChange,
  onFromDateChange,
  onToDateChange,
  headerAction,
  ariaBusy,
  children,
}: ExpensesShellProps): JSX.Element {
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

      {/* Category filter chips (Req 14.9). */}
      <div
        className="mb-4 flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Category filter"
      >
        <button
          type="button"
          className={
            categoryFilter === ALL_CATEGORIES
              ? 'btn btn-sm btn-primary'
              : 'btn btn-sm btn-outline'
          }
          onClick={() => onCategoryFilterChange(ALL_CATEGORIES)}
          aria-pressed={categoryFilter === ALL_CATEGORIES}
        >
          All
        </button>
        {EXPENSE_CATEGORY_VALUES.map((c) => (
          <button
            key={c}
            type="button"
            className={
              categoryFilter === c
                ? 'btn btn-sm btn-primary'
                : 'btn btn-sm btn-outline'
            }
            onClick={() => onCategoryFilterChange(c)}
            aria-pressed={categoryFilter === c}
          >
            {EXPENSE_CATEGORY_LABELS[c]}
          </button>
        ))}
      </div>

      {/* Date-range filter (Req 14.9). Both bounds optional. */}
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="form-control">
          <label className="label" htmlFor={fromId}>
            <span className="label-text">From</span>
          </label>
          <input
            id={fromId}
            type="date"
            className={
              rangeError !== undefined
                ? 'input input-bordered input-error'
                : 'input input-bordered'
            }
            value={fromDate}
            onChange={(e) => onFromDateChange(e.target.value)}
            aria-invalid={rangeError !== undefined}
            aria-describedby={
              rangeError !== undefined ? rangeErrorId : undefined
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
              rangeError !== undefined
                ? 'input input-bordered input-error'
                : 'input input-bordered'
            }
            value={toDate}
            onChange={(e) => onToDateChange(e.target.value)}
            aria-invalid={rangeError !== undefined}
            aria-describedby={
              rangeError !== undefined ? rangeErrorId : undefined
            }
          />
        </div>
        {(fromDate.length > 0 || toDate.length > 0) && (
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => {
              onFromDateChange('');
              onToDateChange('');
            }}
          >
            Clear range
          </button>
        )}
        {rangeError !== undefined && (
          <span
            id={rangeErrorId}
            role="alert"
            className="label-text-alt text-error"
          >
            {rangeError}
          </span>
        )}
      </div>

      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Empty state (Req 27.3)                                              */
/* ------------------------------------------------------------------ */

function ExpensesEmptyState({
  isOwner,
  onAdd,
}: {
  isOwner: boolean;
  onAdd: () => void;
}): JSX.Element {
  if (isOwner) {
    return (
      <EmptyState
        title="No expenses yet"
        description="Track your operating costs by recording an expense."
        action={
          <button type="button" className="btn btn-primary" onClick={onAdd}>
            Add expense
          </button>
        }
      />
    );
  }
  return (
    <EmptyState
      title="No expenses yet"
      description="Your owner records expenses here."
    />
  );
}

/* ------------------------------------------------------------------ */
/* Form modal                                                          */
/* ------------------------------------------------------------------ */

interface ExpenseFormModalProps {
  state: Exclude<ModalState, { kind: 'closed' }>;
  onClose: () => void;
  onSaved: () => void;
}

/**
 * Owner-only Create / Edit modal. Fields:
 *
 *   - category (select; populated from `EXPENSE_CATEGORY_VALUES`)
 *   - amount   (number, money string, strictly > 0)
 *   - date     (`<input type="date">`, native picker)
 *   - note     (textarea, optional, ≤ 500 chars)
 *
 * All renderer-side validation lives in `validateExpenseForm`.
 * Server-side validation errors are mapped back to the same field
 * through `IpcCallError.field` so the user sees a single inline
 * message in the right place (Req 27.6).
 */
function ExpenseFormModal({
  state,
  onClose,
  onSaved,
}: ExpenseFormModalProps): JSX.Element {
  const isEdit = state.kind === 'edit';

  const titleId = useId();
  const categoryId = useId();
  const amountId = useId();
  const dateId = useId();
  const noteId = useId();
  const categoryErrorId = `${categoryId}-error`;
  const amountErrorId = `${amountId}-error`;
  const dateErrorId = `${dateId}-error`;
  const noteErrorId = `${noteId}-error`;
  const submitErrorId = `${titleId}-submit-error`;
  const { closeWithSound } = useModalSounds();
  // Close handler — pairs `playClose` with the unmount animation
  // (Req 24.2, 24.5). The mount-side `playOpen` is fired by
  // `useModalSounds`.
  const handleClose = (): void => closeWithSound(onClose);

  const [values, setValues] = useState<ExpenseFormValues>({
    category: isEdit ? state.expense.category : EXPENSE_CATEGORY_VALUES[0],
    amount: isEdit ? state.expense.amount : '',
    date: isEdit ? state.expense.date : todayIsoDate(),
    note: isEdit ? (state.expense.note ?? '') : '',
  });
  const [errors, setErrors] = useState<ExpenseFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const categoryRef = useRef<HTMLSelectElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const focusTargetRef = useRef<keyof ExpenseFormErrors | null>('category');

  // Move focus to the first errored field after a render that
  // produces new errors (Req 27.6). Initial focus runs once on open
  // because `focusTargetRef` defaults to `'category'`.
  useEffect(() => {
    switch (focusTargetRef.current) {
      case 'category':
        categoryRef.current?.focus();
        break;
      case 'amount':
        amountRef.current?.focus();
        break;
      case 'date':
        dateRef.current?.focus();
        break;
      case 'note':
        noteRef.current?.focus();
        break;
      default:
        break;
    }
    focusTargetRef.current = null;
  }, [errors, submitError]);

  function setField<K extends keyof ExpenseFormValues>(
    field: K,
    value: ExpenseFormValues[K],
  ): void {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      // Clear the error on this field as the user edits (Req 27.7).
      const next: ExpenseFormErrors = { ...prev };
      delete next[field as keyof ExpenseFormErrors];
      return next;
    });
    if (submitError !== null) setSubmitError(null);
  }

  function focusFirstError(errs: ExpenseFormErrors): void {
    if (errs.category !== undefined) focusTargetRef.current = 'category';
    else if (errs.amount !== undefined) focusTargetRef.current = 'amount';
    else if (errs.date !== undefined) focusTargetRef.current = 'date';
    else if (errs.note !== undefined) focusTargetRef.current = 'note';
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    setSubmitError(null);

    const validation = validateExpenseForm(values);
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
      const amount = values.amount.trim() as MoneyString;

      if (state.kind === 'create') {
        const payload: {
          category: ExpenseCategory;
          amount: MoneyString;
          date: IsoDate;
          note?: string | null;
        } = {
          category: values.category as ExpenseCategory,
          amount,
          date: values.date,
        };
        if (noteValue !== null) payload.note = noteValue;
        await invokeIpc('expense.create', payload, { swallow: true });
      } else {
        const patch: ExpensePatch = {};
        if (values.category !== state.expense.category) {
          patch.category = values.category as ExpenseCategory;
        }
        if (amount !== state.expense.amount) {
          patch.amount = amount;
        }
        if (values.date !== state.expense.date) {
          patch.date = values.date;
        }
        const previousNote = state.expense.note ?? '';
        if (trimmedNote !== previousNote) {
          patch.note = noteValue;
        }
        await invokeIpc(
          'expense.update',
          { id: state.expense.id, patch },
          { swallow: true },
        );
      }
      onSaved();
    } catch (err) {
      if (err instanceof IpcCallError && err.code === 'VALIDATION') {
        const field = err.field ?? '';
        if (
          field === 'category' ||
          field === 'amount' ||
          field === 'date' ||
          field === 'note'
        ) {
          const next: ExpenseFormErrors = { [field]: err.message };
          focusFirstError(next);
          setErrors(next);
        } else {
          setSubmitError(err.message);
        }
      } else if (err instanceof IpcCallError) {
        setSubmitError(err.message);
      } else {
        setSubmitError(
          err instanceof Error ? err.message : 'Failed to save expense',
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
            {isEdit ? 'Edit expense' : 'Add expense'}
          </h2>

          <div className="form-control">
            <label className="label" htmlFor={categoryId}>
              <span className="label-text">Category</span>
            </label>
            <select
              id={categoryId}
              ref={categoryRef}
              className={
                errors.category
                  ? 'select select-bordered select-error'
                  : 'select select-bordered'
              }
              value={values.category}
              onChange={(e) => setField('category', e.target.value)}
              aria-invalid={errors.category !== undefined}
              aria-describedby={
                errors.category !== undefined ? categoryErrorId : undefined
              }
              disabled={submitting}
            >
              {EXPENSE_CATEGORY_VALUES.map((c) => (
                <option key={c} value={c}>
                  {EXPENSE_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
            {errors.category !== undefined && (
              <span
                id={categoryErrorId}
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                {errors.category}
              </span>
            )}
          </div>

          <div className="form-control">
            <label className="label" htmlFor={amountId}>
              <span className="label-text">Amount</span>
            </label>
            <input
              id={amountId}
              ref={amountRef}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              className={
                errors.amount
                  ? 'input input-bordered input-error font-mono'
                  : 'input input-bordered font-mono'
              }
              value={values.amount}
              onChange={(e) => setField('amount', e.target.value)}
              aria-invalid={errors.amount !== undefined}
              aria-describedby={
                errors.amount !== undefined ? amountErrorId : undefined
              }
              disabled={submitting}
            />
            {errors.amount !== undefined && (
              <span
                id={amountErrorId}
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                {errors.amount}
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
              maxLength={EXPENSE_NOTE_MAX_LENGTH}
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
