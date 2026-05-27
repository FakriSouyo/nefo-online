/**
 * MenuPage — Owner-only menu item management (Req 6.3, 6.4, 6.5, 6.6,
 * 6.7, 6.8, 6.9, 6.10, 6.11, 27.1).
 *
 * Mounted at `/menu` and wired to the `menu.*` IPC channels. Owner-only
 * writes are enforced by `ROLE_MATRIX` in `src/main/ipc/guard.ts`; the
 * page itself is reached only via a route loader marked `requireOwner`
 * (task 2.7).
 *
 * Surface:
 *   - Lists menu items via `menu.list({ includeInactive: true })` so
 *     the Owner can see and reactivate deactivated rows.
 *   - Filter by category and case-insensitive substring search by name
 *     (Req 6.11). Filtering happens server-side; the renderer only owns
 *     the filter inputs.
 *   - Create / edit modal supporting name (Req 6.3, 6.4), price
 *     (Req 6.5), category (Req 6.4), optional image upload (JPEG / PNG,
 *     ≤ 5 MB — Req 6.9, 6.10) sent as `imageBytes: Uint8Array` +
 *     `imageMimeType` per the IPC contract.
 *   - Per-row Deactivate (Req 6.6), Activate (re-enable a deactivated
 *     row), and Delete (Req 6.7, 6.8). Hard-delete failures from the
 *     service ("Cannot delete menu used in past transactions") are
 *     surfaced inline so the user knows to deactivate instead.
 *   - Empty state per Req 27.1: Owner sees "No menu yet" with an "Add
 *     menu item" CTA; Staff sees a "Contact your owner to add menu
 *     items" message.
 *
 * @see design.md §Service Catalogue (Menu_Service)
 * @see Requirements 6.1, 6.3, 6.6, 27.1
 */
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import type { MenuCategory, MenuItem, MoneyString } from '@shared';

import { IpcCallError, invokeIpc } from '../../hooks/useIpc';
import { useAuth } from '../../hooks/useAuth';
import { useModalSounds } from '../../hooks/useAppSound';
import { EmptyState, ErrorState } from '../../components/ui';
import {
  MENU_IMAGE_MIME_TYPES,
  MENU_NAME_MAX_LENGTH,
  validateMenuForm,
  validateMenuImageFile,
  type MenuFormErrors,
  type MenuImageMime,
} from './menu.validation';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

const NAME_MAX_LENGTH = MENU_NAME_MAX_LENGTH;
const ALLOWED_IMAGE_MIME = MENU_IMAGE_MIME_TYPES;
type AllowedImageMime = MenuImageMime;

const MENU_LIST_KEY = 'menu.list' as const;
const CATEGORY_LIST_KEY = ['category.list'] as const;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** Read a `File` into a `Uint8Array` for the IPC payload. */
async function readFileAsUint8Array(file: File): Promise<Uint8Array> {
  const buffer = await file.arrayBuffer();
  return new Uint8Array(buffer);
}

/** Render a money string as `Rp 1.234.567,89` for display only. */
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
  | { kind: 'edit'; menu: MenuItem };

export function MenuPage(): JSX.Element {
  const { isOwner } = useAuth();
  const queryClient = useQueryClient();

  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [searchInput, setSearchInput] = useState('');
  const [modal, setModal] = useState<ModalState>({ kind: 'closed' });
  const [rowError, setRowError] = useState<{ id: string; message: string } | null>(
    null,
  );

  const categoriesQuery = useQuery({
    queryKey: CATEGORY_LIST_KEY,
    queryFn: () => invokeIpc('category.list', {}),
  });

  // Menu list — include inactive rows so the Owner can see and reactivate
  // them. Server filtering is preferred over client-side filtering so the
  // search is consistent with the case-insensitive contract in Req 6.11.
  const menuListPayload = useMemo(() => {
    const payload: {
      categoryId?: string;
      search?: string;
      includeInactive?: boolean;
    } = { includeInactive: true };
    if (categoryFilter.length > 0) payload.categoryId = categoryFilter;
    const trimmedSearch = searchInput.trim();
    if (trimmedSearch.length > 0) payload.search = trimmedSearch;
    return payload;
  }, [categoryFilter, searchInput]);

  const menusQuery = useQuery({
    queryKey: [MENU_LIST_KEY, menuListPayload],
    queryFn: () => invokeIpc('menu.list', menuListPayload),
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) =>
      invokeIpc('menu.delete', { id, mode: 'deactivate' }, { swallow: true }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [MENU_LIST_KEY] });
    },
  });

  const activateMutation = useMutation({
    mutationFn: (id: string) =>
      invokeIpc(
        'menu.update',
        { id, patch: { active: true } },
        { swallow: true },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [MENU_LIST_KEY] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      invokeIpc('menu.delete', { id, mode: 'hardDelete' }, { swallow: true }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [MENU_LIST_KEY] });
    },
  });

  function handleDeactivate(menu: MenuItem): void {
    setRowError(null);
    deactivateMutation.mutate(menu.id, {
      onError: (err) => {
        const message =
          err instanceof IpcCallError ? err.message : 'Failed to deactivate';
        setRowError({ id: menu.id, message });
      },
    });
  }

  function handleActivate(menu: MenuItem): void {
    setRowError(null);
    activateMutation.mutate(menu.id, {
      onError: (err) => {
        const message =
          err instanceof IpcCallError ? err.message : 'Failed to activate';
        setRowError({ id: menu.id, message });
      },
    });
  }

  function handleDelete(menu: MenuItem): void {
    setRowError(null);
    if (
      !window.confirm(
        `Permanently delete "${menu.name}"? This cannot be undone.`,
      )
    ) {
      return;
    }
    deleteMutation.mutate(menu.id, {
      onError: (err) => {
        const message =
          err instanceof IpcCallError ? err.message : 'Failed to delete';
        setRowError({ id: menu.id, message });
      },
    });
  }

  if (menusQuery.isLoading || categoriesQuery.isLoading) {
    return (
      <section
        className="rounded-lg bg-base-100 p-6 shadow-sm"
        aria-busy="true"
      >
        <h1 className="text-2xl font-semibold text-primary">Menu</h1>
        <p className="mt-2 text-sm opacity-70">Loading menu…</p>
      </section>
    );
  }

  if (menusQuery.isError || categoriesQuery.isError) {
    const err = menusQuery.error ?? categoriesQuery.error;
    return (
      <section className="rounded-lg bg-base-100 p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-primary">Menu</h1>
        <ErrorState
          className="mt-4"
          description={err instanceof Error ? err.message : 'Failed to load menu'}
          onRetry={() => {
            void menusQuery.refetch();
            void categoriesQuery.refetch();
          }}
        />
      </section>
    );
  }

  const menus = menusQuery.data?.menus ?? [];
  const categories = categoriesQuery.data?.categories ?? [];
  const categoriesById = new Map(categories.map((c) => [c.id, c]));

  const hasFilters =
    categoryFilter.length > 0 || searchInput.trim().length > 0;
  const allMenusEmpty = menus.length === 0 && !hasFilters;

  return (
    <section className="rounded-lg bg-base-100 p-6 shadow-sm">
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-primary">Menu</h1>
        {isOwner && categories.length > 0 && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setModal({ kind: 'create' })}
            disabled={categories.length === 0}
          >
            Add menu item
          </button>
        )}
      </header>

      {/* Filter bar — only useful once at least one category exists. */}
      {categories.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by category"
            className="select select-bordered w-48"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          <input
            aria-label="Search menu items"
            className="input input-bordered w-64"
            type="search"
            placeholder="Search by name"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
      )}

      {allMenusEmpty ? (
        <MenuEmptyState
          isOwner={isOwner}
          hasCategories={categories.length > 0}
          onAdd={() => setModal({ kind: 'create' })}
        />
      ) : menus.length === 0 ? (
        <FilteredEmptyState />
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-zebra">
            <thead>
              <tr>
                <th className="w-16"></th>
                <th>Name</th>
                <th>Category</th>
                <th>Price</th>
                <th>Status</th>
                <th className="w-72"></th>
              </tr>
            </thead>
            <tbody>
              {menus.map((menu) => (
                <tr key={menu.id}>
                  <td>
                    {menu.imagePath ? (
                      <span
                        className="badge badge-ghost"
                        title={menu.imagePath}
                      >
                        IMG
                      </span>
                    ) : (
                      <span className="opacity-40">—</span>
                    )}
                  </td>
                  <td className="font-medium">{menu.name}</td>
                  <td>
                    {categoriesById.get(menu.categoryId)?.name ?? (
                      <span className="opacity-60">Unknown</span>
                    )}
                  </td>
                  <td>{formatMoney(menu.price)}</td>
                  <td>
                    {menu.active ? (
                      <span className="badge badge-success badge-outline">
                        Active
                      </span>
                    ) : (
                      <span className="badge badge-ghost">Inactive</span>
                    )}
                  </td>
                  <td className="space-x-2 text-right">
                    {isOwner && (
                      <>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => {
                            setRowError(null);
                            setModal({ kind: 'edit', menu });
                          }}
                        >
                          Edit
                        </button>
                        {menu.active ? (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            onClick={() => handleDeactivate(menu)}
                            disabled={
                              deactivateMutation.isPending &&
                              deactivateMutation.variables === menu.id
                            }
                          >
                            Deactivate
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            onClick={() => handleActivate(menu)}
                            disabled={
                              activateMutation.isPending &&
                              activateMutation.variables === menu.id
                            }
                          >
                            Activate
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-sm btn-error"
                          onClick={() => handleDelete(menu)}
                          disabled={
                            deleteMutation.isPending &&
                            deleteMutation.variables === menu.id
                          }
                        >
                          Delete
                        </button>
                      </>
                    )}
                    {rowError?.id === menu.id && (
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
        <MenuFormModal
          state={modal}
          categories={categories}
          onClose={() => setModal({ kind: 'closed' })}
          onSaved={() => {
            setModal({ kind: 'closed' });
            void queryClient.invalidateQueries({ queryKey: [MENU_LIST_KEY] });
          }}
        />
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Empty states                                                        */
/* ------------------------------------------------------------------ */

function MenuEmptyState({
  isOwner,
  hasCategories,
  onAdd,
}: {
  isOwner: boolean;
  hasCategories: boolean;
  onAdd: () => void;
}): JSX.Element {
  if (!isOwner) {
    return (
      <EmptyState
        title="No menu yet"
        description="Contact your owner to add menu items."
      />
    );
  }
  if (!hasCategories) {
    return (
      <EmptyState
        title="No menu yet"
        description="Add a category first, then create your menu items."
      />
    );
  }
  return (
    <EmptyState
      title="No menu yet"
      description="Add a menu item so the POS grid has something to show."
      action={
        <button type="button" className="btn btn-primary" onClick={onAdd}>
          Add menu item
        </button>
      }
    />
  );
}

function FilteredEmptyState(): JSX.Element {
  return (
    <EmptyState
      density="compact"
      title="No menu items match these filters"
      description="Try clearing the search or selecting another category."
    />
  );
}

/* ------------------------------------------------------------------ */
/* Form modal                                                          */
/* ------------------------------------------------------------------ */

interface MenuFormModalProps {
  state: Exclude<ModalState, { kind: 'closed' }>;
  categories: MenuCategory[];
  onClose: () => void;
  onSaved: () => void;
}

function MenuFormModal({
  state,
  categories,
  onClose,
  onSaved,
}: MenuFormModalProps): JSX.Element {
  const isEdit = state.kind === 'edit';
  const titleId = useId();
  const nameId = useId();
  const priceId = useId();
  const categoryId = useId();
  const imageId = useId();
  const nameErrorId = `${nameId}-error`;
  const { closeWithSound } = useModalSounds();
  // Single helper so Cancel button + backdrop click both produce the
  // close chime alongside the modal unmount animation (Req 24.2,
  // 24.5). Submitting is checked at the call sites that already
  // disabled the cancel control during in-flight saves.
  const handleClose = (): void => closeWithSound(onClose);
  const priceErrorId = `${priceId}-error`;
  const categoryErrorId = `${categoryId}-error`;
  const imageErrorId = `${imageId}-error`;
  const submitErrorId = `${titleId}-submit-error`;

  const initialCategory =
    isEdit && state.menu.categoryId
      ? state.menu.categoryId
      : (categories[0]?.id ?? '');

  const [name, setName] = useState(isEdit ? state.menu.name : '');
  const [price, setPrice] = useState(isEdit ? state.menu.price : '');
  const [categoryIdValue, setCategoryIdValue] = useState(initialCategory);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [clearImage, setClearImage] = useState(false);
  const [errors, setErrors] = useState<MenuFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const priceRef = useRef<HTMLInputElement>(null);
  const categoryRef = useRef<HTMLSelectElement>(null);
  const focusTargetRef = useRef<
    'name' | 'price' | 'category' | 'image' | null
  >('name');

  useEffect(() => {
    if (focusTargetRef.current === 'name') {
      nameRef.current?.focus();
    } else if (focusTargetRef.current === 'price') {
      priceRef.current?.focus();
    } else if (focusTargetRef.current === 'category') {
      categoryRef.current?.focus();
    }
    focusTargetRef.current = null;
  }, [errors, submitError]);

  function clearFieldError(field: keyof MenuFormErrors): void {
    setErrors((prev) => {
      if (prev[field] === undefined) return prev;
      const next: MenuFormErrors = { ...prev };
      delete next[field];
      return next;
    });
  }

  function onNameChange(value: string): void {
    setName(value);
    clearFieldError('name');
    if (submitError !== null) setSubmitError(null);
  }

  function onPriceChange(value: string): void {
    setPrice(value);
    clearFieldError('price');
    if (submitError !== null) setSubmitError(null);
  }

  function onCategoryChange(value: string): void {
    setCategoryIdValue(value);
    clearFieldError('categoryId');
    if (submitError !== null) setSubmitError(null);
  }

  function onImageChange(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0] ?? null;
    clearFieldError('image');
    if (submitError !== null) setSubmitError(null);

    if (file === null) {
      setImageFile(null);
      return;
    }

    const error = validateMenuImageFile(file);
    if (error !== undefined) {
      setImageFile(null);
      setErrors((prev) => ({ ...prev, image: error }));
      // Reset the input so re-selecting the same bad file fires onChange.
      event.target.value = '';
      return;
    }

    setImageFile(file);
    // Selecting a new image cancels any pending "clear" request.
    setClearImage(false);
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    setSubmitError(null);

    const validation = validateMenuForm({
      name,
      price,
      categoryId: categoryIdValue,
    });
    if (Object.keys(validation).length > 0) {
      focusTargetRef.current = validation.name
        ? 'name'
        : validation.price
          ? 'price'
          : validation.categoryId
            ? 'category'
            : null;
      setErrors(validation);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const trimmedName = name.trim();
      const priceValue = price.trim() as MoneyString;

      // Optional image bytes.
      let imageBytes: Uint8Array | undefined;
      let imageMimeType: AllowedImageMime | undefined;
      if (imageFile !== null) {
        imageBytes = await readFileAsUint8Array(imageFile);
        imageMimeType = imageFile.type as AllowedImageMime;
      }

      if (state.kind === 'create') {
        const payload: {
          name: string;
          price: MoneyString;
          categoryId: string;
          imageBytes?: Uint8Array;
          imageMimeType?: AllowedImageMime;
        } = {
          name: trimmedName,
          price: priceValue,
          categoryId: categoryIdValue,
        };
        if (imageBytes !== undefined && imageMimeType !== undefined) {
          payload.imageBytes = imageBytes;
          payload.imageMimeType = imageMimeType;
        }
        await invokeIpc('menu.create', payload, { swallow: true });
      } else {
        const patch: {
          name?: string;
          price?: MoneyString;
          categoryId?: string;
          imageBytes?: Uint8Array;
          imageMimeType?: AllowedImageMime;
          imagePath?: null;
        } = {};
        if (trimmedName !== state.menu.name) patch.name = trimmedName;
        if (priceValue !== state.menu.price) patch.price = priceValue;
        if (categoryIdValue !== state.menu.categoryId) {
          patch.categoryId = categoryIdValue;
        }
        if (imageBytes !== undefined && imageMimeType !== undefined) {
          patch.imageBytes = imageBytes;
          patch.imageMimeType = imageMimeType;
        } else if (clearImage) {
          patch.imagePath = null;
        }
        await invokeIpc(
          'menu.update',
          { id: state.menu.id, patch },
          { swallow: true },
        );
      }
      onSaved();
    } catch (err) {
      if (err instanceof IpcCallError) {
        if (err.code === 'VALIDATION') {
          const field = err.field ?? '';
          if (field === 'name') {
            focusTargetRef.current = 'name';
            setErrors({ name: err.message });
          } else if (field === 'price') {
            focusTargetRef.current = 'price';
            setErrors({ price: err.message });
          } else if (field === 'categoryId') {
            focusTargetRef.current = 'category';
            setErrors({ categoryId: err.message });
          } else if (
            field === 'image' ||
            field === 'imageMimeType' ||
            field === 'imageBytes' ||
            field === 'imagePath'
          ) {
            setErrors({ image: err.message });
          } else {
            setSubmitError(err.message);
          }
        } else {
          setSubmitError(err.message);
        }
      } else {
        setSubmitError(
          err instanceof Error ? err.message : 'Failed to save menu item',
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
            {isEdit ? 'Edit menu item' : 'Add menu item'}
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
            <label className="label" htmlFor={priceId}>
              <span className="label-text">Price</span>
            </label>
            <input
              id={priceId}
              ref={priceRef}
              className={
                errors.price
                  ? 'input input-bordered input-error'
                  : 'input input-bordered'
              }
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="e.g. 15000"
              value={price}
              onChange={(e) => onPriceChange(e.target.value)}
              aria-invalid={errors.price !== undefined}
              aria-describedby={
                errors.price !== undefined ? priceErrorId : undefined
              }
              disabled={submitting}
            />
            {errors.price !== undefined && (
              <span
                id={priceErrorId}
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                {errors.price}
              </span>
            )}
          </div>

          <div className="form-control">
            <label className="label" htmlFor={categoryId}>
              <span className="label-text">Category</span>
            </label>
            <select
              id={categoryId}
              ref={categoryRef}
              className={
                errors.categoryId
                  ? 'select select-bordered select-error'
                  : 'select select-bordered'
              }
              value={categoryIdValue}
              onChange={(e) => onCategoryChange(e.target.value)}
              aria-invalid={errors.categoryId !== undefined}
              aria-describedby={
                errors.categoryId !== undefined ? categoryErrorId : undefined
              }
              disabled={submitting}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {errors.categoryId !== undefined && (
              <span
                id={categoryErrorId}
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                {errors.categoryId}
              </span>
            )}
          </div>

          <div className="form-control">
            <label className="label" htmlFor={imageId}>
              <span className="label-text">
                Image{' '}
                <span className="opacity-60">
                  (JPEG or PNG, up to 5 MB — optional)
                </span>
              </span>
            </label>
            <input
              id={imageId}
              className={
                errors.image
                  ? 'file-input file-input-bordered file-input-error'
                  : 'file-input file-input-bordered'
              }
              type="file"
              accept={ALLOWED_IMAGE_MIME.join(',')}
              onChange={onImageChange}
              aria-invalid={errors.image !== undefined}
              aria-describedby={
                errors.image !== undefined ? imageErrorId : undefined
              }
              disabled={submitting}
            />
            {imageFile !== null && (
              <p className="mt-1 text-xs opacity-70">
                Selected: {imageFile.name} ({Math.round(imageFile.size / 1024)}{' '}
                KB)
              </p>
            )}
            {isEdit && state.menu.imagePath !== null && imageFile === null && (
              <label className="label cursor-pointer justify-start gap-2 pt-2">
                <input
                  type="checkbox"
                  className="checkbox checkbox-sm"
                  checked={clearImage}
                  onChange={(e) => setClearImage(e.target.checked)}
                  disabled={submitting}
                />
                <span className="label-text">Remove existing image</span>
              </label>
            )}
            {errors.image !== undefined && (
              <span
                id={imageErrorId}
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                {errors.image}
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
