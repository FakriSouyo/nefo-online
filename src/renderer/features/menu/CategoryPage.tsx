/**
 * CategoryPage — Owner-only menu category management (Req 6.1, 6.2,
 * 6.3, 27.1).
 *
 * Mounted at `/categories` and wired to the `category.*` IPC channels.
 * Owner-only writes are enforced by `ROLE_MATRIX` in
 * `src/main/ipc/guard.ts`; the page itself is reached only via a route
 * loader marked `requireOwner` (task 2.7).
 *
 * Surface (mirrors design §Service Catalogue):
 *   - List ordered by `sort_order ASC, name ASC` from `category.list`.
 *   - "Add category" primary action opens an inline modal that posts
 *     `category.create`.
 *   - Each row exposes Edit (opens the modal pre-filled, posts
 *     `category.update`) and Delete (`category.delete`).
 *   - Empty state per Req 27.1 — Owner sees an "Add category" CTA;
 *     Staff would see a passive message, but Staff cannot reach this
 *     page in normal navigation.
 *
 * Validation surface (Req 6.2, 27.6, 27.7):
 *   - Empty / whitespace-only name → "This field is required" (Req 27.6).
 *   - Name longer than 50 characters → "Name must be 50 characters or
 *     fewer" (matches Zod / service messages).
 *   - Sort order must be a non-negative integer.
 *   - Server CONFLICT (case-insensitive duplicate) is surfaced as an
 *     inline error on the name field.
 *   - Server CONFLICT on delete (category still has menu items) is
 *     surfaced as a row-level alert with a Retry control.
 *
 * @see design.md §Service Catalogue (Category_Service)
 * @see Requirements 6.1, 6.2, 27.1, 27.6, 27.7
 */
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import type { MenuCategory } from '@shared';

import { IpcCallError, invokeIpc } from '../../hooks/useIpc';
import { useAuth } from '../../hooks/useAuth';
import { useModalSounds } from '../../hooks/useAppSound';
import {
  CATEGORY_NAME_MAX_LENGTH,
  validateCategoryForm,
  type CategoryFormErrors,
} from './category.validation';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

const NAME_MAX_LENGTH = CATEGORY_NAME_MAX_LENGTH;

const CATEGORY_LIST_KEY = ['category.list'] as const;

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

type ModalState =
  | { kind: 'closed' }
  | { kind: 'create' }
  | { kind: 'edit'; category: MenuCategory };

export function CategoryPage(): JSX.Element {
  const { isOwner } = useAuth();
  const queryClient = useQueryClient();

  const categoriesQuery = useQuery({
    queryKey: CATEGORY_LIST_KEY,
    queryFn: () => invokeIpc('category.list', {}),
  });

  const [modal, setModal] = useState<ModalState>({ kind: 'closed' });
  const [rowError, setRowError] = useState<{ id: string; message: string } | null>(
    null,
  );

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      invokeIpc('category.delete', { id }, { swallow: true }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CATEGORY_LIST_KEY });
    },
  });

  function handleDelete(category: MenuCategory): void {
    setRowError(null);
    if (
      !window.confirm(
        `Delete category "${category.name}"? This cannot be undone.`,
      )
    ) {
      return;
    }
    deleteMutation.mutate(category.id, {
      onError: (err) => {
        const message =
          err instanceof IpcCallError
            ? err.message
            : 'Failed to delete category';
        setRowError({ id: category.id, message });
      },
    });
  }

  if (categoriesQuery.isLoading) {
    return (
      <section
        className="rounded-lg bg-base-100 p-6 shadow-sm"
        aria-busy="true"
      >
        <h1 className="text-2xl font-semibold text-primary">Categories</h1>
        <p className="mt-2 text-sm opacity-70">Loading categories…</p>
      </section>
    );
  }

  if (categoriesQuery.isError) {
    return (
      <section className="rounded-lg bg-base-100 p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-primary">Categories</h1>
        <div role="alert" className="alert alert-error mt-4">
          <span>
            {categoriesQuery.error instanceof Error
              ? categoriesQuery.error.message
              : 'Failed to load categories'}
          </span>
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => void categoriesQuery.refetch()}
          >
            Retry
          </button>
        </div>
      </section>
    );
  }

  const categories = categoriesQuery.data?.categories ?? [];

  return (
    <section className="rounded-lg bg-base-100 p-6 shadow-sm">
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-primary">Categories</h1>
        {isOwner && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setModal({ kind: 'create' })}
          >
            Add category
          </button>
        )}
      </header>

      {categories.length === 0 ? (
        <CategoryEmptyState
          isOwner={isOwner}
          onAdd={() => setModal({ kind: 'create' })}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-zebra">
            <thead>
              <tr>
                <th>Name</th>
                <th className="w-32">Sort order</th>
                <th className="w-48"></th>
              </tr>
            </thead>
            <tbody>
              {categories.map((category) => (
                <tr key={category.id}>
                  <td className="font-medium">{category.name}</td>
                  <td>{category.sortOrder}</td>
                  <td className="space-x-2 text-right">
                    {isOwner && (
                      <>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => {
                            setRowError(null);
                            setModal({ kind: 'edit', category });
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-error"
                          onClick={() => handleDelete(category)}
                          disabled={
                            deleteMutation.isPending &&
                            deleteMutation.variables === category.id
                          }
                        >
                          Delete
                        </button>
                      </>
                    )}
                    {rowError?.id === category.id && (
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

      {modal.kind !== 'closed' && (
        <CategoryFormModal
          state={modal}
          onClose={() => setModal({ kind: 'closed' })}
          onSaved={() => {
            setModal({ kind: 'closed' });
            void queryClient.invalidateQueries({
              queryKey: CATEGORY_LIST_KEY,
            });
          }}
        />
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Empty state                                                         */
/* ------------------------------------------------------------------ */

function CategoryEmptyState({
  isOwner,
  onAdd,
}: {
  isOwner: boolean;
  onAdd: () => void;
}): JSX.Element {
  return (
    <div
      className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-base-300 bg-base-200 px-6 py-12 text-center"
      role="status"
    >
      <p className="text-lg font-medium">No categories yet</p>
      {isOwner ? (
        <>
          <p className="text-sm opacity-70">
            Add a category to start organising your menu.
          </p>
          <button
            type="button"
            className="btn btn-primary mt-2"
            onClick={onAdd}
          >
            Add category
          </button>
        </>
      ) : (
        <p className="text-sm opacity-70">
          Contact your owner to add categories.
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Form modal                                                          */
/* ------------------------------------------------------------------ */

interface CategoryFormModalProps {
  state: Exclude<ModalState, { kind: 'closed' }>;
  onClose: () => void;
  onSaved: () => void;
}

function CategoryFormModal({
  state,
  onClose,
  onSaved,
}: CategoryFormModalProps): JSX.Element {
  const isEdit = state.kind === 'edit';
  const titleId = useId();
  const nameId = useId();
  const sortOrderId = useId();
  const nameErrorId = `${nameId}-error`;
  const sortOrderErrorId = `${sortOrderId}-error`;
  const submitErrorId = `${titleId}-submit-error`;
  const { closeWithSound } = useModalSounds();
  // Close handler — pairs the visual unmount animation with the
  // `playClose` chime (Req 24.2, 24.5). The mount-side `playOpen`
  // chime is fired by `useModalSounds` itself.
  const handleClose = (): void => closeWithSound(onClose);

  const [name, setName] = useState(isEdit ? state.category.name : '');
  const [sortOrder, setSortOrder] = useState<string>(
    isEdit ? String(state.category.sortOrder) : '',
  );
  const [errors, setErrors] = useState<CategoryFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const sortOrderRef = useRef<HTMLInputElement>(null);
  const focusTargetRef = useRef<'name' | 'sortOrder' | null>('name');

  // Focus management: focus the first errored field after a failed
  // submit (Req 27.6). On open, focus the first field.
  useEffect(() => {
    if (focusTargetRef.current === 'name') {
      nameRef.current?.focus();
    } else if (focusTargetRef.current === 'sortOrder') {
      sortOrderRef.current?.focus();
    }
    focusTargetRef.current = null;
  }, [errors, submitError]);

  function onNameChange(value: string): void {
    setName(value);
    if (errors.name !== undefined) {
      setErrors((prev) => {
        const next: CategoryFormErrors = { ...prev };
        delete next.name;
        return next;
      });
    }
    if (submitError !== null) setSubmitError(null);
  }

  function onSortOrderChange(value: string): void {
    setSortOrder(value);
    if (errors.sortOrder !== undefined) {
      setErrors((prev) => {
        const next: CategoryFormErrors = { ...prev };
        delete next.sortOrder;
        return next;
      });
    }
    if (submitError !== null) setSubmitError(null);
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    setSubmitError(null);

    const validation = validateCategoryForm({ name, sortOrder });
    if (Object.keys(validation).length > 0) {
      focusTargetRef.current = validation.name ? 'name' : 'sortOrder';
      setErrors(validation);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const trimmedName = name.trim();
      const sortOrderValue =
        sortOrder.trim().length > 0 ? Number(sortOrder) : undefined;

      if (state.kind === 'create') {
        await invokeIpc(
          'category.create',
          sortOrderValue !== undefined
            ? { name: trimmedName, sortOrder: sortOrderValue }
            : { name: trimmedName },
          { swallow: true },
        );
      } else {
        const patch: { name?: string; sortOrder?: number } = {};
        if (trimmedName !== state.category.name) patch.name = trimmedName;
        if (
          sortOrderValue !== undefined &&
          sortOrderValue !== state.category.sortOrder
        ) {
          patch.sortOrder = sortOrderValue;
        }
        await invokeIpc(
          'category.update',
          { id: state.category.id, patch },
          { swallow: true },
        );
      }
      onSaved();
    } catch (err) {
      if (err instanceof IpcCallError) {
        if (err.code === 'VALIDATION' && err.field === 'name') {
          focusTargetRef.current = 'name';
          setErrors({ name: err.message });
        } else if (err.code === 'VALIDATION' && err.field === 'sortOrder') {
          focusTargetRef.current = 'sortOrder';
          setErrors({ sortOrder: err.message });
        } else if (err.code === 'CONFLICT') {
          // Case-insensitive duplicate name (Req 6.2).
          focusTargetRef.current = 'name';
          setErrors({ name: err.message });
        } else {
          focusTargetRef.current = 'name';
          setSubmitError(err.message);
        }
      } else {
        focusTargetRef.current = 'name';
        setSubmitError(
          err instanceof Error ? err.message : 'Failed to save category',
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog className="modal modal-open" aria-labelledby={titleId}>
      <div className="modal-box">
        <form className="flex flex-col gap-3" onSubmit={handleSubmit} noValidate>
          <h2 id={titleId} className="text-lg font-semibold">
            {isEdit ? 'Edit category' : 'Add category'}
          </h2>

          <div className="form-control">
            <label className="label" htmlFor={nameId}>
              <span className="label-text">Name</span>
            </label>
            <input
              id={nameId}
              ref={nameRef}
              className={
                errors.name
                  ? 'input input-bordered input-error'
                  : 'input input-bordered'
              }
              type="text"
              autoComplete="off"
              maxLength={NAME_MAX_LENGTH}
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              aria-invalid={errors.name !== undefined}
              aria-describedby={
                errors.name !== undefined ? nameErrorId : undefined
              }
              disabled={submitting}
            />
            {errors.name !== undefined && (
              <span
                id={nameErrorId}
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                {errors.name}
              </span>
            )}
          </div>

          <div className="form-control">
            <label className="label" htmlFor={sortOrderId}>
              <span className="label-text">
                Sort order{' '}
                <span className="opacity-60">(optional, defaults to 0)</span>
              </span>
            </label>
            <input
              id={sortOrderId}
              ref={sortOrderRef}
              className={
                errors.sortOrder
                  ? 'input input-bordered input-error'
                  : 'input input-bordered'
              }
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={sortOrder}
              onChange={(e) => onSortOrderChange(e.target.value)}
              aria-invalid={errors.sortOrder !== undefined}
              aria-describedby={
                errors.sortOrder !== undefined ? sortOrderErrorId : undefined
              }
              disabled={submitting}
            />
            {errors.sortOrder !== undefined && (
              <span
                id={sortOrderErrorId}
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                {errors.sortOrder}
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
