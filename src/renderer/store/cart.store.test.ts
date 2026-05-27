/**
 * Unit tests for the cart Zustand store.
 *
 * Covers the explicit examples and edge cases from Req 7 / 8 — the full
 * "for all command sequences" coverage lives in the property tests
 * (tasks 4.2–4.5) and is intentionally not duplicated here.
 *
 * The store keeps zero state on the module, so each test resets it via
 * `useCartStore.setState(initialState)` in `beforeEach` rather than
 * tearing down the module between cases.
 */
import { beforeEach, describe, expect, it } from 'vitest';

import { MONEY_ZERO, type MenuItem, type MoneyString } from '../../shared';

import {
  CART_MAX_NOTE_LENGTH,
  CART_MAX_QUANTITY,
  CartValidationError,
  useCartStore,
} from './cart.store';

/** Build a `MenuItem`-shaped record minimal enough for `add()`. */
function menu(
  overrides: Partial<Pick<MenuItem, 'id' | 'name' | 'price'>> = {},
): Pick<MenuItem, 'id' | 'name' | 'price'> {
  return {
    id: overrides.id ?? 'm_espresso',
    name: overrides.name ?? 'Espresso',
    price: overrides.price ?? ('25000' as MoneyString),
  };
}

beforeEach(() => {
  // Wipe entries and discount between tests. We don't rebuild the store
  // module because Zustand's identity matters for the hook contract; we
  // only need a deterministic starting state.
  useCartStore.setState({ entries: [], discount: MONEY_ZERO });
});

describe('add', () => {
  it('pushes a new entry with quantity 1 and snapshots price/name (Req 7.1, 7.2, 8.1)', () => {
    useCartStore.getState().add(menu({ id: 'm1', name: 'Latte', price: '30000' as MoneyString }));

    const { entries } = useCartStore.getState();
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      menuItemId: 'm1',
      menuName: 'Latte',
      unitPrice: '30000',
      quantity: 1,
    });
  });

  it('increments quantity when an entry for the same menu item already exists (Req 7.2)', () => {
    const item = menu({ id: 'm1' });
    useCartStore.getState().add(item);
    useCartStore.getState().add(item);
    useCartStore.getState().add(item);

    const { entries } = useCartStore.getState();
    expect(entries).toHaveLength(1);
    expect(entries[0]?.quantity).toBe(3);
  });

  it('keeps unitPrice frozen at the original add-time value (Req 8.1)', () => {
    useCartStore.getState().add(menu({ id: 'm1', price: '10000' as MoneyString }));
    // Subsequent adds simulate the menu source emitting a different price.
    useCartStore.getState().add(menu({ id: 'm1', price: '99999' as MoneyString }));

    const entry = useCartStore.getState().entries[0]!;
    expect(entry.unitPrice).toBe('10000');
    expect(entry.quantity).toBe(2);
  });

  it('rejects an add that would push quantity past 999 (Req 7.11)', () => {
    const item = menu({ id: 'm1' });
    useCartStore.getState().add(item);
    useCartStore.setState((s) => ({
      entries: s.entries.map((e) => ({ ...e, quantity: CART_MAX_QUANTITY })),
    }));

    expect(() => useCartStore.getState().add(item)).toThrow(CartValidationError);
    // Quantity preserved on rejection.
    expect(useCartStore.getState().entries[0]?.quantity).toBe(CART_MAX_QUANTITY);
  });
});

describe('inc / dec / remove', () => {
  it('inc bumps quantity by 1 (Req 7.3)', () => {
    useCartStore.getState().add(menu({ id: 'm1' }));
    useCartStore.getState().inc('m1');
    expect(useCartStore.getState().entries[0]?.quantity).toBe(2);
  });

  it('inc on a missing menuItemId is a no-op', () => {
    useCartStore.getState().add(menu({ id: 'm1' }));
    useCartStore.getState().inc('does-not-exist');
    expect(useCartStore.getState().entries[0]?.quantity).toBe(1);
  });

  it('inc past 999 is rejected and state preserved (Req 7.11)', () => {
    useCartStore.getState().add(menu({ id: 'm1' }));
    useCartStore.setState((s) => ({
      entries: s.entries.map((e) => ({ ...e, quantity: CART_MAX_QUANTITY })),
    }));
    expect(() => useCartStore.getState().inc('m1')).toThrow(CartValidationError);
    expect(useCartStore.getState().entries[0]?.quantity).toBe(CART_MAX_QUANTITY);
  });

  it('dec decrements quantity by 1 when the result is > 0 (Req 7.4)', () => {
    useCartStore.getState().add(menu({ id: 'm1' }));
    useCartStore.getState().add(menu({ id: 'm1' }));
    useCartStore.getState().dec('m1');
    expect(useCartStore.getState().entries[0]?.quantity).toBe(1);
  });

  it('dec to 0 removes the entry (Req 7.5)', () => {
    useCartStore.getState().add(menu({ id: 'm1' }));
    useCartStore.getState().dec('m1');
    expect(useCartStore.getState().entries).toHaveLength(0);
  });

  it('dec on a missing menuItemId is a no-op', () => {
    useCartStore.getState().add(menu({ id: 'm1' }));
    useCartStore.getState().dec('does-not-exist');
    expect(useCartStore.getState().entries).toHaveLength(1);
  });

  it('remove deletes the matching entry (Req 7.6)', () => {
    useCartStore.getState().add(menu({ id: 'm1' }));
    useCartStore.getState().add(menu({ id: 'm2', name: 'Croissant', price: '18000' as MoneyString }));
    useCartStore.getState().remove('m1');
    expect(useCartStore.getState().entries).toHaveLength(1);
    expect(useCartStore.getState().entries[0]?.menuItemId).toBe('m2');
  });

  it('remove on a missing menuItemId is a no-op', () => {
    useCartStore.getState().add(menu({ id: 'm1' }));
    useCartStore.getState().remove('does-not-exist');
    expect(useCartStore.getState().entries).toHaveLength(1);
  });
});

describe('setNote', () => {
  it('attaches a note up to 200 chars (Req 7.7)', () => {
    useCartStore.getState().add(menu({ id: 'm1' }));
    useCartStore.getState().setNote('m1', 'no sugar');
    expect(useCartStore.getState().entries[0]?.note).toBe('no sugar');
  });

  it('accepts an empty string as a note (Req 7.7 — empty string is a stored value)', () => {
    useCartStore.getState().add(menu({ id: 'm1' }));
    useCartStore.getState().setNote('m1', '');
    expect(useCartStore.getState().entries[0]?.note).toBe('');
  });

  it('rejects notes longer than 200 chars before mutating state (Req 7.7)', () => {
    useCartStore.getState().add(menu({ id: 'm1' }));
    const overlong = 'x'.repeat(CART_MAX_NOTE_LENGTH + 1);
    expect(() => useCartStore.getState().setNote('m1', overlong)).toThrow(
      CartValidationError,
    );
    expect(useCartStore.getState().entries[0]?.note).toBeUndefined();
  });

  it('is a no-op when the menuItemId does not match any entry', () => {
    useCartStore.getState().add(menu({ id: 'm1' }));
    useCartStore.getState().setNote('does-not-exist', 'ignored');
    expect(useCartStore.getState().entries[0]?.note).toBeUndefined();
  });
});

describe('setDiscount', () => {
  it('accepts 0 <= discount <= subtotal and stores the canonical money string (Req 7.8)', () => {
    useCartStore.getState().add(menu({ id: 'm1', price: '20000' as MoneyString }));
    useCartStore.getState().setDiscount('5000');
    expect(useCartStore.getState().discount).toBe('5000');
  });

  it('accepts a discount equal to the subtotal (boundary)', () => {
    useCartStore.getState().add(menu({ id: 'm1', price: '20000' as MoneyString }));
    useCartStore.getState().setDiscount('20000');
    expect(useCartStore.getState().discount).toBe('20000');
  });

  it('rejects a negative discount and preserves the previous value (Req 7.9)', () => {
    useCartStore.getState().add(menu({ id: 'm1', price: '20000' as MoneyString }));
    useCartStore.getState().setDiscount('1000');
    expect(() => useCartStore.getState().setDiscount('-5')).toThrow(
      CartValidationError,
    );
    expect(useCartStore.getState().discount).toBe('1000');
  });

  it('rejects a non-numeric discount and preserves the previous value (Req 7.9)', () => {
    useCartStore.getState().add(menu({ id: 'm1', price: '20000' as MoneyString }));
    expect(() => useCartStore.getState().setDiscount('not-a-number')).toThrow(
      CartValidationError,
    );
    expect(useCartStore.getState().discount).toBe(MONEY_ZERO);
  });

  it('rejects a discount greater than the subtotal and preserves the previous value (Req 7.10)', () => {
    useCartStore.getState().add(menu({ id: 'm1', price: '20000' as MoneyString }));
    useCartStore.getState().setDiscount('1000');
    expect(() => useCartStore.getState().setDiscount('20001')).toThrow(
      CartValidationError,
    );
    expect(useCartStore.getState().discount).toBe('1000');
  });
});

describe('subtotal()', () => {
  it('returns "0" for an empty cart (Req 8.2)', () => {
    expect(useCartStore.getState().subtotal()).toBe(MONEY_ZERO);
  });

  it('sums quantity * unitPrice across all entries (Req 8.2)', () => {
    useCartStore.getState().add(menu({ id: 'm1', price: '25000' as MoneyString }));
    useCartStore.getState().add(menu({ id: 'm1' })); // qty 2
    useCartStore.getState().add(menu({ id: 'm2', name: 'Croissant', price: '18000' as MoneyString }));

    // 2 * 25000 + 1 * 18000 = 68000
    expect(useCartStore.getState().subtotal()).toBe('68000');
  });

  it('handles fractional money strings using cent-precise math', () => {
    useCartStore.getState().add(menu({ id: 'm1', price: '0.10' as MoneyString }));
    useCartStore.getState().add(menu({ id: 'm1' })); // qty 2
    useCartStore.getState().add(menu({ id: 'm1' })); // qty 3

    // 3 * 0.10 = 0.30 — must not drift to 0.30000000000000004.
    expect(useCartStore.getState().subtotal()).toBe('0.30');
  });
});

describe('finalPrice()', () => {
  it('equals subtotal when no discount is set (Req 8.3)', () => {
    useCartStore.getState().add(menu({ id: 'm1', price: '20000' as MoneyString }));
    expect(useCartStore.getState().finalPrice()).toBe('20000');
  });

  it('equals subtotal - discount when a discount is set (Req 8.3)', () => {
    useCartStore.getState().add(menu({ id: 'm1', price: '20000' as MoneyString }));
    useCartStore.getState().setDiscount('5000');
    expect(useCartStore.getState().finalPrice()).toBe('15000');
  });

  it('is never negative even after entries shrink below the cached discount (Req 8.4 defensive)', () => {
    useCartStore.getState().add(menu({ id: 'm1', price: '20000' as MoneyString }));
    useCartStore.getState().setDiscount('20000');
    // Now reduce the cart so subtotal < discount. setDiscount itself
    // would have rejected this, but the cart can reach this state through
    // a `remove`/`dec` after the discount was set.
    useCartStore.getState().remove('m1');
    expect(useCartStore.getState().finalPrice()).toBe(MONEY_ZERO);
  });
});

describe('clear()', () => {
  it('resets entries and discount (Req 3.8 / cart-after-checkout)', () => {
    useCartStore.getState().add(menu({ id: 'm1', price: '20000' as MoneyString }));
    useCartStore.getState().setDiscount('5000');
    useCartStore.getState().clear();
    expect(useCartStore.getState().entries).toHaveLength(0);
    expect(useCartStore.getState().discount).toBe(MONEY_ZERO);
  });
});
