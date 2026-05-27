/**
 * Cart Zustand store — snapshot-safe entries with full command surface.
 *
 * The cart is the renderer-side single source of truth for the in-memory
 * `Cart` described in the requirements glossary. Its mutators are pure
 * `(state, command) -> next-state` reducers so the cart command-sequence
 * property tests (4.2–4.5) can drive arbitrary sequences and assert
 * invariants on the resulting state.
 *
 * Behavioural rules (design §POS Cart State Model, Req 7 / 8):
 *
 *   - `add(item)` looks up an entry by `menuItemId`. If absent, it pushes
 *     a new entry whose `unitPrice` and `menuName` are **frozen snapshots**
 *     of the menu item at the moment of add (Req 7.1, 8.1). If present, it
 *     increments the existing entry's quantity by 1 (Req 7.2), rejecting
 *     when that would push the quantity past 999 (Req 7.11).
 *   - `inc(menuItemId)` / `dec(menuItemId)` mutate quantity by ±1.
 *     `dec` to 0 removes the entry (Req 7.4, 7.5). `inc` past 999 is
 *     rejected (Req 7.11).
 *   - `remove(menuItemId)` deletes the entry (Req 7.6).
 *   - `setNote(menuItemId, note)` stores a note up to 200 characters
 *     (Req 7.7).
 *   - `setDiscount(discount)` validates `0 <= discount <= subtotal`
 *     (Req 7.8–7.10). On rejection the previous discount is preserved.
 *   - `clear()` resets entries and discount, used on logout (Req 3.8) and
 *     after a successful order.
 *   - `subtotal()` returns `sum(entry.quantity * entry.unitPrice)`
 *     (Req 8.2), or `"0"` for an empty cart.
 *   - `finalPrice()` returns `max(subtotal - discount, 0)` (Req 8.3, 8.4).
 *     The `max` is defensive: setDiscount already enforces the bound, but
 *     entries may shrink afterwards, so finalPrice never goes negative.
 *
 * Money math is performed as **integer cents** (string -> cents via
 * `moneyToCents`) so the cart never sees IEEE-754 drift. The output of
 * `subtotal()` and `finalPrice()` is rendered back to a `MoneyString`
 * that `parseMoneyString` accepts (`"0"` for zero, `"X.YY"` otherwise).
 *
 * Validation failures throw `CartValidationError` with a `field` member so
 * UI consumers can render the inline error under the right input
 * (Req 27.6, 27.7). Throwing inside `set` is safe in Zustand: the updater
 * runs synchronously and state is left untouched if the updater throws.
 */
import { create } from 'zustand';

import {
  MONEY_ZERO,
  parseMoneyString,
  type CartEntry,
  type MenuItem,
  type MoneyString,
} from '@shared';

/** Maximum quantity per entry (Req 7.11). */
export const CART_MAX_QUANTITY = 999;

/** Maximum length for an item-level note (Req 7.7). */
export const CART_MAX_NOTE_LENGTH = 200;

/**
 * Validation error thrown by cart mutators on a rule violation (max
 * quantity, note length, negative or excessive discount, malformed
 * discount string).
 *
 * Carrying a `field` lets consumers map the error to the offending UI
 * input — `"quantity"`, `"note"`, `"discount"` — and surface an inline
 * message under that input (Req 27.6, 27.7).
 */
export class CartValidationError extends Error {
  /** Logical form field this error is bound to. */
  readonly field: 'quantity' | 'note' | 'discount';

  constructor(field: 'quantity' | 'note' | 'discount', message: string) {
    super(message);
    this.name = 'CartValidationError';
    this.field = field;
  }
}

// ---------------------------------------------------------------------------
// Money <-> cents helpers
//
// The store keeps monetary values as `MoneyString` (string with up to two
// fractional digits), but every arithmetic operation routes through integer
// cents so the cart never returns a value the IPC `parseMoneyString`
// validator would reject.
// ---------------------------------------------------------------------------

/**
 * Parse a `MoneyString` (already validated upstream) into integer cents.
 * Returns `0` for `"0"` and the canonical zero string.
 */
function moneyToCents(value: string): number {
  const [intPart = '0', fracPart = ''] = value.split('.');
  // Pad to exactly two digits so "0.5" and "0.50" both yield `50` cents.
  const fracPadded = (fracPart + '00').slice(0, 2);
  return Number(intPart) * 100 + Number(fracPadded);
}

/**
 * Render a non-negative integer-cents amount back to a `MoneyString`.
 * Emits `"0"` for zero (matches `MONEY_ZERO`) and `"X.YY"` otherwise so
 * the result always satisfies `isMoneyString`.
 */
function centsToMoney(cents: number): MoneyString {
  if (cents <= 0) return MONEY_ZERO;
  const whole = Math.floor(cents / 100);
  const frac = cents % 100;
  if (frac === 0) return String(whole) as MoneyString;
  return `${whole}.${frac.toString().padStart(2, '0')}` as MoneyString;
}

/** Sum `entry.quantity * entry.unitPrice` for every entry, in cents. */
function computeSubtotalCents(entries: ReadonlyArray<CartEntry>): number {
  let acc = 0;
  for (const entry of entries) {
    acc += moneyToCents(entry.unitPrice) * entry.quantity;
  }
  return acc;
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export interface CartState {
  /** Cart entries with frozen `unitPrice`/`menuName` (Req 7.1, 8.1). */
  entries: CartEntry[];
  /** Current discount as `MoneyString`. Defaults to `"0"`. */
  discount: MoneyString;

  /**
   * Add a menu item. Increments an existing entry's quantity by 1 if one
   * already exists; otherwise pushes a fresh entry with `unitPrice` and
   * `menuName` snapshotted (Req 7.1, 7.2, 8.1).
   *
   * @throws {CartValidationError} when the existing entry is already at
   * `CART_MAX_QUANTITY` (Req 7.11).
   */
  add: (item: Pick<MenuItem, 'id' | 'name' | 'price'>) => void;

  /**
   * Increment the quantity of an existing entry by 1 (Req 7.3).
   * No-op when no entry matches `menuItemId`.
   *
   * @throws {CartValidationError} when the entry is already at
   * `CART_MAX_QUANTITY` (Req 7.11).
   */
  inc: (menuItemId: string) => void;

  /**
   * Decrement the quantity of an existing entry by 1 (Req 7.4). When the
   * resulting quantity would be 0 the entry is removed (Req 7.5). No-op
   * when no entry matches `menuItemId`.
   */
  dec: (menuItemId: string) => void;

  /**
   * Delete the entry matching `menuItemId` (Req 7.6). No-op when absent.
   */
  remove: (menuItemId: string) => void;

  /**
   * Attach (or replace) an item-level note on an entry (Req 7.7). No-op
   * when no entry matches `menuItemId`.
   *
   * @throws {CartValidationError} when `note.length > 200` (Req 7.7).
   */
  setNote: (menuItemId: string, note: string) => void;

  /**
   * Replace the cart-wide discount. The previous discount is preserved on
   * rejection (Req 7.9, 7.10).
   *
   * @throws {CartValidationError} when the value is negative, malformed,
   * or strictly greater than the current subtotal.
   */
  setDiscount: (discount: string) => void;

  /** Reset entries and discount. Used on logout (Req 3.8). */
  clear: () => void;

  /** Sum of `entry.quantity * entry.unitPrice` (Req 8.2). */
  subtotal: () => MoneyString;

  /** `max(subtotal - discount, 0)` (Req 8.3, 8.4). */
  finalPrice: () => MoneyString;
}

export const useCartStore = create<CartState>((set, get) => ({
  entries: [],
  discount: MONEY_ZERO,

  add: (item) => {
    set((state) => {
      const idx = state.entries.findIndex((e) => e.menuItemId === item.id);
      if (idx === -1) {
        // Snapshot price and name at this instant (Req 7.1, 8.1). We
        // re-validate the price string as a defence-in-depth check; an
        // upstream MenuItem already passed `parseMoneyString` but the
        // throw makes the snapshot guarantee explicit.
        const unitPrice = parseMoneyString(item.price);
        const newEntry: CartEntry = {
          menuItemId: item.id,
          menuName: item.name,
          unitPrice,
          quantity: 1,
        };
        return { entries: [...state.entries, newEntry] };
      }
      const existing = state.entries[idx]!;
      if (existing.quantity >= CART_MAX_QUANTITY) {
        throw new CartValidationError('quantity', 'Maximum quantity is 999');
      }
      const next = state.entries.slice();
      next[idx] = { ...existing, quantity: existing.quantity + 1 };
      return { entries: next };
    });
  },

  inc: (menuItemId) => {
    set((state) => {
      const idx = state.entries.findIndex((e) => e.menuItemId === menuItemId);
      if (idx === -1) return {};
      const existing = state.entries[idx]!;
      if (existing.quantity >= CART_MAX_QUANTITY) {
        throw new CartValidationError('quantity', 'Maximum quantity is 999');
      }
      const next = state.entries.slice();
      next[idx] = { ...existing, quantity: existing.quantity + 1 };
      return { entries: next };
    });
  },

  dec: (menuItemId) => {
    set((state) => {
      const idx = state.entries.findIndex((e) => e.menuItemId === menuItemId);
      if (idx === -1) return {};
      const existing = state.entries[idx]!;
      const newQty = existing.quantity - 1;
      const next = state.entries.slice();
      if (newQty <= 0) {
        // Decrementing to 0 removes the entry (Req 7.5).
        next.splice(idx, 1);
      } else {
        next[idx] = { ...existing, quantity: newQty };
      }
      return { entries: next };
    });
  },

  remove: (menuItemId) => {
    set((state) => {
      const idx = state.entries.findIndex((e) => e.menuItemId === menuItemId);
      if (idx === -1) return {};
      const next = state.entries.slice();
      next.splice(idx, 1);
      return { entries: next };
    });
  },

  setNote: (menuItemId, note) => {
    if (typeof note !== 'string') {
      throw new CartValidationError('note', 'Note must be a string');
    }
    if (note.length > CART_MAX_NOTE_LENGTH) {
      throw new CartValidationError(
        'note',
        `Note must be at most ${CART_MAX_NOTE_LENGTH} characters`,
      );
    }
    set((state) => {
      const idx = state.entries.findIndex((e) => e.menuItemId === menuItemId);
      if (idx === -1) return {};
      const existing = state.entries[idx]!;
      const next = state.entries.slice();
      // Empty string is treated verbatim — Req 7.7 says "stores the note
      // string with that entry". Consumers that prefer "no note" semantics
      // can call `setNote(id, '')` and read `entry.note === ''`.
      next[idx] = { ...existing, note };
      return { entries: next };
    });
  },

  setDiscount: (discount) => {
    // Parse first so a malformed / negative input is rejected before we
    // touch state. `parseMoneyString` throws `RangeError` on negatives,
    // non-numeric strings, or values out of [0, 999_999_999.99]. We
    // remap to `CartValidationError` with the user-facing message
    // dictated by Req 7.9.
    let parsed: MoneyString;
    try {
      parsed = parseMoneyString(discount);
    } catch {
      throw new CartValidationError(
        'discount',
        'Discount must be zero or greater',
      );
    }
    set((state) => {
      const subtotalCents = computeSubtotalCents(state.entries);
      const discountCents = moneyToCents(parsed);
      if (discountCents > subtotalCents) {
        // Req 7.10: preserve previous discount on rejection by throwing
        // before returning a state delta.
        throw new CartValidationError(
          'discount',
          'Discount cannot exceed subtotal',
        );
      }
      return { discount: parsed };
    });
  },

  clear: () => set({ entries: [], discount: MONEY_ZERO }),

  subtotal: () => centsToMoney(computeSubtotalCents(get().entries)),

  finalPrice: () => {
    const state = get();
    const subtotalCents = computeSubtotalCents(state.entries);
    const discountCents = moneyToCents(state.discount);
    // Defensive `max(..., 0)`: setDiscount already guarantees discount <=
    // subtotal at the moment of setting, but a subsequent `dec`/`remove`
    // can shrink the subtotal below the cached discount. finalPrice must
    // still be non-negative (Req 8.4).
    return centsToMoney(Math.max(subtotalCents - discountCents, 0));
  },
}));
