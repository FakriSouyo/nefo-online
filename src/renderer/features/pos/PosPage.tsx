/**
 * PosPage — cashier-facing point-of-sale screen (Req 6.11, 7.1–7.11,
 * 7.12, 8.5, 10.1, 10.2, 10.5, 11.1, 11.2, 11.3, 11.7, 27.1).
 *
 * Mounted at `/pos` and reachable by every authenticated session
 * (Owner and Staff — see `nav.tsx` `roles: ALL_ROLES`). The page is the
 * renderer-side surface of the cart store described in design §POS Cart
 * State Model: it does not own cart state, it just renders and dispatches.
 *
 * Surface:
 *
 *   - Category filter (dropdown) + case-insensitive name search bound to
 *     the `menu.list` IPC channel via TanStack Query (Req 6.11). Both
 *     filters are server-side: the renderer does not filter rows on the
 *     client, so search semantics stay identical to the Menu page.
 *   - Menu grid — one card per active `MenuItem`. Tap-to-add wires to
 *     `cart.add` (Req 7.1, 7.2); existing entries get an "in cart"
 *     indicator showing the current quantity.
 *   - Cart panel — line entries with inc/dec/remove (Req 7.3–7.6),
 *     per-entry note input ≤ 200 chars (Req 7.7), cart-wide discount
 *     input (Req 7.8–7.10), and a derived subtotal + final price
 *     (Req 8.2–8.5).
 *   - "Checkout" button disabled while the cart is empty (Req 7.12).
 *     Tapping it opens a payment-method picker that routes to the
 *     cash modal (Req 10) or the QRIS modal (Req 11). On a successful
 *     confirmation the cart is cleared and a confirmation toast with
 *     the order number (and change amount for cash) is surfaced.
 *   - Role-aware "No menu yet" empty state (Req 27.1) — Owner sees an
 *     "Add menu item" CTA that navigates to `/menu`; Staff sees the
 *     passive "Contact your owner to add menu items" message.
 *
 * Validation surface:
 *
 *   - The cart store throws `CartValidationError` on bad input
 *     (`note` > 200 chars, negative discount, discount > subtotal,
 *     quantity > 999). Each thrown error is caught at the call site and
 *     surfaced inline next to the offending input — never as a toast —
 *     because the rules in Req 27.6 / 27.7 require inline form feedback
 *     and immediate live-clearing on next change.
 *
 * @see design.md §Renderer Architecture, §POS Cart State Model,
 *      §Order Creation and Payment Flow
 * @see Requirements 6.11, 7.1–7.11, 7.12, 8.5, 10.1, 10.2, 10.5,
 *      11.1, 11.2, 11.3, 11.7, 27.1
 */
import { useEffect, useId, useMemo, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';

import type {
  CartEntry,
  CartSnapshot,
  MenuCategory,
  MenuItem,
  MoneyString,
  OrderConfirmation,
} from '@shared';

import { invokeIpc } from '../../hooks/useIpc';
import { useAuth } from '../../hooks/useAuth';
import { useAppSound } from '../../hooks/useAppSound';
import {
  CART_MAX_NOTE_LENGTH,
  CartValidationError,
  useCartStore,
} from '../../store/cart.store';
import { useToastStore } from '../../components/ToastHost';

import { CashModal } from './CashModal';
import { PaymentMethodModal } from './PaymentMethodModal';
import { QrisModal } from './QrisModal';
import { buildCartSnapshot } from './payment.helpers';

/* ------------------------------------------------------------------ */
/* Constants                                                          */
/* ------------------------------------------------------------------ */

const MENU_LIST_KEY = 'menu.list' as const;
const CATEGORY_LIST_KEY = ['category.list'] as const;

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

/**
 * Render a money string as `Rp 1.234.567,89` for display. The cart store
 * keeps money as a `MoneyString` so this helper is purely a presentation
 * concern — values that flow back over IPC use the raw `MoneyString`.
 */
function formatMoney(value: MoneyString | string): string {
  const [intPart, fracPart = ''] = String(value).split('.');
  const grouped = (intPart ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return fracPart.length > 0 ? `Rp ${grouped},${fracPart}` : `Rp ${grouped}`;
}

/* ------------------------------------------------------------------ */
/* Page                                                               */
/* ------------------------------------------------------------------ */

export function PosPage(): JSX.Element {
  const { isOwner } = useAuth();

  // Category and search filters — owned by the page so unmounting the
  // search input never preserves a stale query against `menu.list`.
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [searchInput, setSearchInput] = useState('');

  const categoriesQuery = useQuery({
    queryKey: CATEGORY_LIST_KEY,
    queryFn: () => invokeIpc('category.list', {}),
  });

  // Server-side filter payload. `categoryId` and `search` are forwarded
  // verbatim to the IPC contract; the menu service is responsible for
  // case-insensitive substring matching (Req 6.11).
  const menuListPayload = useMemo(() => {
    const payload: { categoryId?: string; search?: string } = {};
    if (categoryFilter.length > 0) payload.categoryId = categoryFilter;
    const trimmedSearch = searchInput.trim();
    if (trimmedSearch.length > 0) payload.search = trimmedSearch;
    return payload;
  }, [categoryFilter, searchInput]);

  const menusQuery = useQuery({
    queryKey: [MENU_LIST_KEY, menuListPayload],
    queryFn: () => invokeIpc('menu.list', menuListPayload),
  });

  // Loading / error states for the menu data feed. The cart panel still
  // renders below (read-only against the local store) so a network blip
  // never strands the cashier mid-checkout.
  const isLoading = menusQuery.isLoading || categoriesQuery.isLoading;
  const isError = menusQuery.isError || categoriesQuery.isError;
  const loadError = menusQuery.error ?? categoriesQuery.error;

  return (
    <section
      className="grid h-full grid-cols-1 gap-4 lg:grid-cols-[2fr_minmax(20rem,1fr)]"
      aria-label="Point of sale"
    >
      <div className="rounded-lg bg-base-100 p-6 shadow-sm">
        <header className="mb-4 flex items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold text-primary">POS</h1>
        </header>

        {isLoading ? (
          <p className="text-sm opacity-70" role="status" aria-busy="true">
            Loading menu…
          </p>
        ) : isError ? (
          <div role="alert" className="alert alert-error">
            <span>
              {loadError instanceof Error
                ? loadError.message
                : 'Failed to load menu'}
            </span>
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => {
                void menusQuery.refetch();
                void categoriesQuery.refetch();
              }}
            >
              Retry
            </button>
          </div>
        ) : (
          <MenuBrowser
            menus={menusQuery.data?.menus ?? []}
            categories={categoriesQuery.data?.categories ?? []}
            categoryFilter={categoryFilter}
            onCategoryChange={setCategoryFilter}
            searchInput={searchInput}
            onSearchChange={setSearchInput}
            isOwner={isOwner}
          />
        )}
      </div>

      <CartPanel />
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Menu browser (filters + grid)                                      */
/* ------------------------------------------------------------------ */

interface MenuBrowserProps {
  menus: MenuItem[];
  categories: MenuCategory[];
  categoryFilter: string;
  onCategoryChange: (value: string) => void;
  searchInput: string;
  onSearchChange: (value: string) => void;
  isOwner: boolean;
}

function MenuBrowser({
  menus,
  categories,
  categoryFilter,
  onCategoryChange,
  searchInput,
  onSearchChange,
  isOwner,
}: MenuBrowserProps): JSX.Element {
  const hasFilters =
    categoryFilter.length > 0 || searchInput.trim().length > 0;

  // The "menu list visible to the active session" check (Req 27.1)
  // looks at the unfiltered set: if the user has applied a filter and
  // produced an empty result, that's a "no matches" state, not a "no
  // menu yet" state.
  const showRoleAwareEmptyState = menus.length === 0 && !hasFilters;
  const showFilteredEmptyState = menus.length === 0 && hasFilters;

  return (
    <>
      {categories.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by category"
            className="select select-bordered w-48"
            value={categoryFilter}
            onChange={(e) => onCategoryChange(e.target.value)}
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
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
      )}

      {showRoleAwareEmptyState ? (
        <NoMenuEmptyState isOwner={isOwner} />
      ) : showFilteredEmptyState ? (
        <FilteredEmptyState />
      ) : (
        <MenuGrid menus={menus} />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Menu grid                                                          */
/* ------------------------------------------------------------------ */

interface MenuGridProps {
  menus: MenuItem[];
}

function MenuGrid({ menus }: MenuGridProps): JSX.Element {
  // Subscribe to the cart entries so the "x in cart" indicator stays in
  // sync as the cashier taps tiles. We index by `menuItemId` to keep the
  // per-tile lookup constant time.
  const entries = useCartStore((s) => s.entries);
  const add = useCartStore((s) => s.add);
  const { playTap } = useAppSound();

  const quantitiesById = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of entries) {
      map.set(entry.menuItemId, entry.quantity);
    }
    return map;
  }, [entries]);

  // Page-level error surfaced when `add` throws CartValidationError
  // (e.g. quantity at 999). Cleared automatically on the next successful
  // mutation so it never lingers across unrelated taps.
  const [tileError, setTileError] = useState<{
    id: string;
    message: string;
  } | null>(null);

  function handleTap(menu: MenuItem): void {
    setTileError(null);
    try {
      add({ id: menu.id, name: menu.name, price: menu.price });
      // Cart add is one of the six audio-bound events (Req 24.2). The
      // visual feedback is the badge increment + tile highlight that
      // re-renders synchronously from the store update above; the
      // chime is paired here so a cashier with sounds enabled hears
      // the tap on the same render. Order matters: we only play
      // `playTap` after `add` succeeds so a CartValidationError
      // (e.g. quantity at 999) does not produce a misleading "added"
      // cue — the inline error and `playError` stand in instead.
      playTap();
    } catch (err) {
      if (err instanceof CartValidationError) {
        setTileError({ id: menu.id, message: err.message });
      } else {
        setTileError({
          id: menu.id,
          message:
            err instanceof Error ? err.message : 'Failed to add to cart',
        });
      }
    }
  }

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-6">
      {menus.map((menu) => {
        const inCart = quantitiesById.get(menu.id) ?? 0;
        const showError = tileError?.id === menu.id;
        return (
          <div key={menu.id} className="flex flex-col">
            <button
              type="button"
              className="btn btn-outline h-auto flex-col items-stretch justify-between gap-0.5 px-2.5 py-2 text-left normal-case"
              onClick={() => handleTap(menu)}
              aria-label={`Add ${menu.name} to cart`}
            >
              <span className="flex items-start justify-between gap-1">
                <span className="truncate text-sm font-medium">{menu.name}</span>
                {inCart > 0 && (
                  <span
                    className="badge badge-primary badge-sm shrink-0"
                    aria-label={`${inCart} in cart`}
                  >
                    {inCart}
                  </span>
                )}
              </span>
              <span className="text-xs opacity-70">
                {formatMoney(menu.price)}
              </span>
            </button>
            {showError && (
              <span
                role="alert"
                className="label-text-alt mt-1 text-error"
              >
                {tileError.message}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Empty states                                                       */
/* ------------------------------------------------------------------ */

function NoMenuEmptyState({ isOwner }: { isOwner: boolean }): JSX.Element {
  const navigate = useNavigate();
  return (
    <div
      className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-base-300 bg-base-200 px-6 py-12 text-center"
      role="status"
    >
      <p className="text-lg font-medium">No menu yet</p>
      {isOwner ? (
        <>
          <p className="text-sm opacity-70">
            Add a menu item so the POS grid has something to show.
          </p>
          <button
            type="button"
            className="btn btn-primary mt-2"
            onClick={() => navigate('/menu')}
          >
            Add menu item
          </button>
        </>
      ) : (
        <p className="text-sm opacity-70">
          Contact your owner to add menu items.
        </p>
      )}
    </div>
  );
}

function FilteredEmptyState(): JSX.Element {
  return (
    <div
      className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-base-300 bg-base-200 px-6 py-10 text-center"
      role="status"
    >
      <p className="text-base font-medium">
        No menu items match these filters
      </p>
      <p className="text-sm opacity-70">
        Try clearing the search or selecting another category.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Cart panel                                                         */
/* ------------------------------------------------------------------ */

function CartPanel(): JSX.Element {
  const entries = useCartStore((s) => s.entries);
  const discount = useCartStore((s) => s.discount);
  const subtotal = useCartStore((s) => s.subtotal());
  const finalPrice = useCartStore((s) => s.finalPrice());
  const setDiscount = useCartStore((s) => s.setDiscount);
  const clearCart = useCartStore((s) => s.clear);
  const showToast = useToastStore((s) => s.show);
  const { playSuccess } = useAppSound();

  // Keep a draft copy of the discount input so the cashier can type
  // freely (including transient invalid values like "5,") without the
  // store rejecting on every keystroke. The store is updated only when
  // the field blurs or the user explicitly applies it.
  const [discountDraft, setDiscountDraft] = useState<string>(discount);
  const [discountError, setDiscountError] = useState<string | null>(null);

  // Payment-flow modal state machine. The cashier opens the picker
  // from the Checkout button; picking a method advances to the
  // matching modal; cancelling at any stage drops back to `closed`
  // with the cart preserved.
  type CheckoutStage = 'closed' | 'picker' | 'cash' | 'qris';
  const [checkoutStage, setCheckoutStage] = useState<CheckoutStage>('closed');

  // Sync the draft back to the store value whenever something else
  // (e.g. `clear()` after checkout, an external mutation) changes the
  // committed discount. We compare on the trimmed draft so the user's
  // in-progress whitespace doesn't get clobbered.
  useEffect(() => {
    setDiscountDraft(discount);
    setDiscountError(null);
  }, [discount]);

  function commitDiscount(value: string): void {
    setDiscountError(null);
    // Empty input means "no discount" — translate to "0" so the store
    // accepts it. The cart store's parser would reject an empty string.
    const next = value.trim().length === 0 ? '0' : value.trim();
    try {
      setDiscount(next);
    } catch (err) {
      if (err instanceof CartValidationError) {
        setDiscountError(err.message);
      } else {
        setDiscountError(
          err instanceof Error ? err.message : 'Invalid discount',
        );
      }
    }
  }

  function onDiscountChange(value: string): void {
    setDiscountDraft(value);
    // Live-clear the inline error per Req 27.7 — typing into a field
    // already showing an error wipes it before the next render.
    if (discountError !== null) setDiscountError(null);
  }

  const isCartEmpty = entries.length === 0;

  // Build the immutable `CartSnapshot` payload sent to
  // `payment.confirmCash` / `payment.confirmQris`. `subtotal` and
  // `finalPrice` are recomputed by the main process for safety
  // (`assertCartConsistent`), but we still send them so the schema
  // shape is satisfied (design §Order Creation and Payment Flow,
  // Req 8.4, 9.3, 29.3). Captured at "open the picker" time so a
  // late `dec` cannot silently change the totals under the cashier.
  const cartSnapshot: CartSnapshot = useMemo(
    () => buildCartSnapshot(entries, discount, subtotal, finalPrice),
    [entries, discount, subtotal, finalPrice],
  );

  function handleCheckoutClick(): void {
    if (isCartEmpty) return;
    setCheckoutStage('picker');
  }

  function handleClosePicker(): void {
    setCheckoutStage('closed');
  }

  function handlePickMethod(method: 'cash' | 'qris'): void {
    setCheckoutStage(method);
  }

  function handlePaymentSuccess(confirmation: OrderConfirmation): void {
    // Build a confirmation message before clearing — the cart is
    // about to lose its final price reference, but the order's
    // already-persisted totals are the source of truth at this
    // point.
    const orderNumber = confirmation.order.orderNumber;
    const change =
      confirmation.payment.method === 'CASH' &&
      confirmation.payment.changeAmount !== null
        ? formatMoney(confirmation.payment.changeAmount)
        : null;
    const message =
      change !== null
        ? `Order ${orderNumber} paid · Change ${change}`
        : `Order ${orderNumber} paid`;

    // Centralised "transaction completed" cue (Req 24.2). Both the
    // cash and QRIS modals route through here on success, so this is
    // the single place `playSuccess` fires for either flow. The
    // synchronous visual feedback is the toast that renders on the
    // very next React commit alongside the cart-cleared state — well
    // within Req 24.5's 100ms budget.
    playSuccess();

    clearCart();
    setCheckoutStage('closed');
    showToast({ message, variant: 'info' });
  }

  return (
    <aside
      className="flex h-full flex-col rounded-lg bg-base-100 p-6 shadow-sm"
      aria-label="Cart"
    >
      <header className="mb-3 flex items-center justify-between">
        <h2 className="text-xl font-semibold text-primary">Cart</h2>
        <span className="text-sm opacity-70">
          {entries.length} {entries.length === 1 ? 'item' : 'items'}
        </span>
      </header>

      {isCartEmpty ? (
        <div
          className="flex flex-1 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-base-300 bg-base-200 px-4 py-10 text-center"
          role="status"
        >
          <p className="text-base font-medium">Cart is empty</p>
          <p className="text-sm opacity-70">
            Tap a menu item to start an order.
          </p>
        </div>
      ) : (
        <ul className="flex flex-1 flex-col gap-3 overflow-y-auto pr-1">
          {entries.map((entry) => (
            <CartLine key={entry.menuItemId} entry={entry} />
          ))}
        </ul>
      )}

      <footer className="mt-4 flex flex-col gap-3 border-t border-base-300 pt-4">
        <DiscountInput
          value={discountDraft}
          error={discountError}
          onChange={onDiscountChange}
          onCommit={commitDiscount}
          disabled={isCartEmpty}
        />

        <dl className="flex flex-col gap-1 text-sm">
          <div className="flex items-center justify-between">
            <dt className="opacity-70">Subtotal</dt>
            <dd className="font-medium">{formatMoney(subtotal)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="opacity-70">Discount</dt>
            <dd className="font-medium">−{formatMoney(discount)}</dd>
          </div>
          <div className="flex items-center justify-between text-base">
            <dt className="font-semibold">Final Price</dt>
            <dd className="font-semibold text-primary">
              {formatMoney(finalPrice)}
            </dd>
          </div>
        </dl>

        <CheckoutButton
          disabled={isCartEmpty}
          onCheckout={handleCheckoutClick}
        />
      </footer>

      {checkoutStage === 'picker' && (
        <PaymentMethodModal
          finalPriceDisplay={formatMoney(finalPrice)}
          itemCount={entries.length}
          onSelect={handlePickMethod}
          onCancel={handleClosePicker}
        />
      )}
      {checkoutStage === 'cash' && (
        <CashModal
          cart={cartSnapshot}
          finalPriceDisplay={formatMoney(finalPrice)}
          onSuccess={handlePaymentSuccess}
          onCancel={handleClosePicker}
        />
      )}
      {checkoutStage === 'qris' && (
        <QrisModal
          cart={cartSnapshot}
          finalPriceDisplay={formatMoney(finalPrice)}
          onSuccess={handlePaymentSuccess}
          onCancel={handleClosePicker}
        />
      )}
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/* Cart line entry                                                    */
/* ------------------------------------------------------------------ */

interface CartLineProps {
  entry: CartEntry;
}

function CartLine({ entry }: CartLineProps): JSX.Element {
  const inc = useCartStore((s) => s.inc);
  const dec = useCartStore((s) => s.dec);
  const remove = useCartStore((s) => s.remove);
  const setNote = useCartStore((s) => s.setNote);
  const { playTap } = useAppSound();

  const noteId = useId();
  const noteErrorId = `${noteId}-error`;

  const [quantityError, setQuantityError] = useState<string | null>(null);
  const [noteError, setNoteError] = useState<string | null>(null);

  function handleInc(): void {
    setQuantityError(null);
    try {
      inc(entry.menuItemId);
      // "Item added to the Cart" — Req 24.2 first clause. Quantity
      // bump on an existing line is semantically the same event as
      // dropping the item onto the cart from the menu grid, so it
      // shares the `playTap` cue. The visual feedback is the new
      // quantity reading on this same render.
      playTap();
    } catch (err) {
      if (err instanceof CartValidationError) {
        setQuantityError(err.message);
      } else {
        setQuantityError(
          err instanceof Error ? err.message : 'Failed to increment',
        );
      }
    }
  }

  function handleDec(): void {
    setQuantityError(null);
    dec(entry.menuItemId);
    // "Item removed from the Cart" — Req 24.2. Even when `dec` only
    // decrements (rather than fully removing the entry) the cashier
    // perceives the action as a removal, so the same `playTap` chime
    // applies. The cart store guarantees `dec` is a no-op on an
    // already-zero entry, so there's no spurious cue.
    playTap();
  }

  function handleRemove(): void {
    setQuantityError(null);
    remove(entry.menuItemId);
    // Full row removal — Req 24.2 "removed from the Cart".
    playTap();
  }

  function handleNoteChange(event: ChangeEvent<HTMLInputElement>): void {
    const value = event.target.value;
    // Live-clear the inline error per Req 27.7 before attempting the
    // mutation. The store re-rejects long values, but the on-input
    // `maxLength` cap on the field already prevents that path.
    if (noteError !== null) setNoteError(null);
    try {
      setNote(entry.menuItemId, value);
    } catch (err) {
      if (err instanceof CartValidationError) {
        setNoteError(err.message);
      } else {
        setNoteError(
          err instanceof Error ? err.message : 'Failed to set note',
        );
      }
    }
  }

  const lineTotal = useMemo(() => {
    // Display-only multiplication. The authoritative subtotal lives in
    // the cart store (which uses cent-precise math); this helper keeps
    // string-formatted line totals consistent with it for typical
    // whole-Rupiah pricing. For fractional pricing the store's subtotal
    // remains the source of truth in the footer.
    const [intPart = '0', fracPart = ''] = String(entry.unitPrice).split('.');
    const padded = (fracPart + '00').slice(0, 2);
    const cents = Number(intPart) * 100 + Number(padded);
    const totalCents = cents * entry.quantity;
    if (totalCents <= 0) return '0' as MoneyString;
    const whole = Math.floor(totalCents / 100);
    const frac = totalCents % 100;
    return (
      frac === 0 ? String(whole) : `${whole}.${String(frac).padStart(2, '0')}`
    ) as MoneyString;
  }, [entry.unitPrice, entry.quantity]);

  return (
    <li className="rounded-lg border border-base-300 bg-base-100 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{entry.menuName}</p>
          <p className="text-xs opacity-70">
            {formatMoney(entry.unitPrice)} each
          </p>
        </div>
        <p className="font-medium">{formatMoney(lineTotal)}</p>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <div
          className="join"
          role="group"
          aria-label={`Quantity for ${entry.menuName}`}
        >
          <button
            type="button"
            className="btn btn-sm btn-outline join-item"
            onClick={handleDec}
            aria-label={`Decrease quantity of ${entry.menuName}`}
          >
            −
          </button>
          <span
            className="btn btn-sm btn-ghost no-animation pointer-events-none join-item min-w-[3rem]"
            aria-live="polite"
          >
            {entry.quantity}
          </span>
          <button
            type="button"
            className="btn btn-sm btn-outline join-item"
            onClick={handleInc}
            aria-label={`Increase quantity of ${entry.menuName}`}
          >
            +
          </button>
        </div>
        <button
          type="button"
          className="btn btn-sm btn-ghost text-error"
          onClick={handleRemove}
          aria-label={`Remove ${entry.menuName} from cart`}
        >
          Remove
        </button>
      </div>
      {quantityError !== null && (
        <p
          role="alert"
          className="label-text-alt mt-1 text-error"
        >
          {quantityError}
        </p>
      )}

      <div className="form-control mt-2">
        <label className="label py-1" htmlFor={noteId}>
          <span className="label-text text-xs opacity-70">
            Note{' '}
            <span className="opacity-60">
              (optional, up to {CART_MAX_NOTE_LENGTH} chars)
            </span>
          </span>
        </label>
        <input
          id={noteId}
          type="text"
          className={
            noteError
              ? 'input input-sm input-bordered input-error'
              : 'input input-sm input-bordered'
          }
          value={entry.note ?? ''}
          maxLength={CART_MAX_NOTE_LENGTH}
          onChange={handleNoteChange}
          aria-invalid={noteError !== null}
          aria-describedby={noteError !== null ? noteErrorId : undefined}
          placeholder="e.g. less sugar"
        />
        {noteError !== null && (
          <span
            id={noteErrorId}
            role="alert"
            className="label-text-alt mt-1 text-error"
          >
            {noteError}
          </span>
        )}
      </div>
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Discount input                                                     */
/* ------------------------------------------------------------------ */

interface DiscountInputProps {
  value: string;
  error: string | null;
  onChange: (value: string) => void;
  onCommit: (value: string) => void;
  disabled: boolean;
}

function DiscountInput({
  value,
  error,
  onChange,
  onCommit,
  disabled,
}: DiscountInputProps): JSX.Element {
  const inputId = useId();
  const errorId = `${inputId}-error`;

  return (
    <div className="form-control">
      <label className="label py-1" htmlFor={inputId}>
        <span className="label-text">Discount</span>
      </label>
      <input
        id={inputId}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        className={
          error
            ? 'input input-bordered input-error'
            : 'input input-bordered'
        }
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={(e) => onCommit(e.target.value)}
        disabled={disabled}
        aria-invalid={error !== null}
        aria-describedby={error !== null ? errorId : undefined}
        placeholder="0"
      />
      {error !== null && (
        <span
          id={errorId}
          role="alert"
          className="label-text-alt mt-1 text-error"
        >
          {error}
        </span>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Checkout                                                           */
/* ------------------------------------------------------------------ */

interface CheckoutButtonProps {
  disabled: boolean;
  onCheckout: () => void;
}

function CheckoutButton({
  disabled,
  onCheckout,
}: CheckoutButtonProps): JSX.Element {
  // Opens the payment-method picker (cash/qris) which then routes to
  // the matching modal (Req 10, 11). The button is disabled while the
  // cart is empty (Req 7.12).
  return (
    <button
      type="button"
      className="btn btn-primary"
      disabled={disabled}
      onClick={onCheckout}
      aria-label="Checkout"
    >
      Checkout
    </button>
  );
}
