// Feature: nefo-pos, Property 3: Cart entry unit_price snapshot immutability
/**
 * Property test for cart entry unit_price snapshot immutability
 * (design §Correctness Properties — Property 3).
 *
 * Property statement (design.md):
 *
 *   For any cart entry created from a menu item at time `t`, and for any
 *   subsequent menu mutation (price change, name change, deactivation),
 *   the cart entry's `unitPrice` and `menuName` SHALL remain equal to the
 *   values captured at time `t`.
 *
 * Validates: Requirements 7.1, 8.1
 *
 * Test strategy
 * --------------------------------------------------------------------
 * The cart store has no view of the upstream menu — it only sees the
 * `{ id, name, price }` shape passed to `add()`. So a "menu mutation"
 * in the cart's universe is observed indirectly: it manifests as a
 * **subsequent operation that references the same `menuItemId` but
 * carries different price/name values**. Concretely we exercise:
 *
 *   1. `add(mutatedMenuItem)` where `mutatedMenuItem.id` matches an
 *      existing entry but `name` and/or `price` differ (Req 7.2 says
 *      this only increments quantity — the entry's snapshot must be
 *      preserved).
 *   2. `inc(menuItemId)` / `dec(menuItemId)` / `setNote(menuItemId, ...)`
 *      — these reference the entry by id only and must never overwrite
 *      the snapshot.
 *   3. `setDiscount(...)` — a cart-wide operation that touches no entry
 *      field but is included so the property holds across every
 *      command kind.
 *
 * The property is universally quantified over **entry lifetimes**:
 * once an entry is removed (via `dec` to zero or `remove`), its
 * snapshot is gone with it. A subsequent `add(sameId, ...)` creates a
 * fresh entry at a new "time t" with its own snapshot. So the test
 * tracks snapshots dynamically across the sequence, not once at the
 * end.
 *
 * For each iteration we:
 *   - Generate a small pool of "original" menu items.
 *   - Generate a sequence of commands that interleave initial adds,
 *     mutated re-adds (same id, different price/name), inc/dec/remove
 *     references, setNote, and setDiscount.
 *   - Apply the commands one at a time. After every command:
 *       (a) For each entry currently in the cart whose id has a
 *           recorded snapshot from a previous step, assert
 *           `unitPrice` and `menuName` match the recorded values. If
 *           any disagree, the property has been violated.
 *       (b) For each entry currently in the cart whose id has *no*
 *           recorded snapshot (new entry created by this command),
 *           record its `{ unitPrice, menuName }` as the snapshot for
 *           future steps.
 *       (c) For each id in the snapshot map whose entry is no longer
 *           present, drop it from the map — the entry's lifetime has
 *           ended and a future `add` of the same id starts a new
 *           lifetime with a fresh snapshot.
 *
 * The store's mutators are pure synchronous reducers, so 100+ runs
 * complete in well under a second. We use `numRuns: 200` to comfortably
 * exceed the design's 100-iteration floor and to give the shrinker more
 * material if a regression slips in.
 */
import fc from 'fast-check';
import { afterEach, beforeEach, describe, it } from 'vitest';

import {
  MAX_MONEY_NUMBER,
  MONEY_ZERO,
  type MenuItem,
  type MoneyString,
} from '../../shared';

import { CartValidationError, useCartStore } from './cart.store';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/**
 * Render a non-negative integer-cents amount as a `MoneyString`. Mirrors
 * the cart store's internal `centsToMoney` so generated prices match
 * the canonical form the store itself produces (`"0"` for zero,
 * `"X.YY"` otherwise). Generating prices in this form lets us compare
 * recorded snapshots to live entry fields with strict string equality.
 */
function centsToMoney(cents: number): MoneyString {
  if (cents <= 0) return MONEY_ZERO;
  const whole = Math.floor(cents / 100);
  const frac = cents % 100;
  if (frac === 0) return String(whole) as MoneyString;
  return `${whole}.${frac.toString().padStart(2, '0')}` as MoneyString;
}

/** Cart-shaped subset of a MenuItem accepted by `add()`. */
type AddArg = Pick<MenuItem, 'id' | 'name' | 'price'>;

/** Snapshot of `{ unitPrice, menuName }` captured at add-time. */
interface EntrySnapshot {
  unitPrice: MoneyString;
  menuName: string;
}

/* ------------------------------------------------------------------ */
/* Arbitraries                                                         */
/* ------------------------------------------------------------------ */

/**
 * Price arbitrary covering the full validation range plus the two
 * boundaries (`0` and the application maximum). The cart caps quantity
 * at 999 and prices at 999_999_999.99, so cumulative subtotals stay
 * well inside `Number.MAX_SAFE_INTEGER` even at the upper boundary.
 */
const priceArb: fc.Arbitrary<MoneyString> = fc.oneof(
  { weight: 1, arbitrary: fc.constant(MONEY_ZERO) },
  {
    weight: 1,
    arbitrary: fc.constant(centsToMoney(Math.round(MAX_MONEY_NUMBER * 100))),
  },
  {
    weight: 8,
    arbitrary: fc
      .integer({ min: 0, max: Math.round(MAX_MONEY_NUMBER * 100) })
      .map((cents) => centsToMoney(cents)),
  },
);

/** Display name arbitrary. The cart store treats name as opaque. */
const nameArb: fc.Arbitrary<string> = fc.string({ minLength: 1, maxLength: 32 });

/**
 * Generate a fixed pool of original menu items with stable ids. Five
 * items is enough variety for the mutation phase to reference both
 * present and absent ids while keeping shrunk counter-examples small.
 */
const originalsArb: fc.Arbitrary<AddArg[]> = fc
  .tuple(
    fc.uniqueArray(
      fc.record({
        id: fc.stringMatching(/^m[1-5]$/),
        name: nameArb,
        price: priceArb,
      }),
      { selector: (it) => it.id, minLength: 1, maxLength: 5 },
    ),
  )
  .map(([items]) => items);

/**
 * Build a mutated copy of an original menu item: same id, but at least
 * one of `name` or `price` (or both) differs. We always force a change
 * — there's no value in a "mutation" that doesn't actually mutate, and
 * forcing the change makes the property's intent visible at the
 * counter-example layer.
 *
 * The `name` change is performed by appending `'_mut'` to the original
 * (a guaranteed distinct string of bounded length). The `price` change
 * flips between `'0'` and the application maximum, ensuring the new
 * price is definitely different from the original even when the
 * original was already `'0'` or the max (in which case we land on the
 * other endpoint).
 */
function mutate(orig: AddArg): AddArg {
  const newName = `${orig.name}_mut`;
  const maxMoney = centsToMoney(Math.round(MAX_MONEY_NUMBER * 100));
  const newPrice: MoneyString = orig.price === MONEY_ZERO ? maxMoney : MONEY_ZERO;
  return { id: orig.id, name: newName, price: newPrice };
}

/**
 * Command kinds applied to the cart. `addOriginal` captures the
 * snapshot when an entry is created from one of the pool's originals;
 * `addMutated` re-adds with a mutated price/name and must NOT
 * overwrite an existing snapshot (Req 7.2 says it only increments
 * quantity when an entry already exists).
 *
 *   - `addOriginal`  : add with the original price/name (creates a
 *                      fresh entry on first add for that id, or bumps
 *                      quantity on subsequent adds — both cases must
 *                      preserve the snapshot)
 *   - `addMutated`   : add with mutated price/name (same id)
 *   - `addUnknown`   : add a fresh menu item with an id outside the
 *                      pool (new entry, new snapshot)
 *   - `inc` / `dec` / `remove` / `setNote` : reference an entry by id
 *   - `setDiscount`  : cart-wide operation
 */
type Command =
  | { kind: 'addOriginal'; itemIndex: number }
  | { kind: 'addMutated'; itemIndex: number }
  | { kind: 'addUnknown'; item: AddArg }
  | { kind: 'inc'; itemIndex: number }
  | { kind: 'dec'; itemIndex: number }
  | { kind: 'remove'; itemIndex: number }
  | { kind: 'setNote'; itemIndex: number; note: string }
  | { kind: 'setDiscount'; raw: string };

/**
 * Arbitrary unknown-id menu item used by the `addUnknown` branch. Its
 * id space (`/^u[1-9]$/`) is disjoint from the originals' (`/^m[1-5]$/`)
 * so the new entry never collides with the snapshot pool.
 */
const unknownItemArb: fc.Arbitrary<AddArg> = fc.record({
  id: fc.stringMatching(/^u[1-9]$/),
  name: nameArb,
  price: priceArb,
});

function commandArb(originalsLength: number): fc.Arbitrary<Command> {
  const indexArb = fc.integer({ min: 0, max: originalsLength - 1 });
  return fc.oneof(
    {
      weight: 6,
      arbitrary: indexArb.map((itemIndex) => ({
        kind: 'addOriginal' as const,
        itemIndex,
      })),
    },
    {
      weight: 4,
      arbitrary: indexArb.map((itemIndex) => ({
        kind: 'addMutated' as const,
        itemIndex,
      })),
    },
    {
      weight: 1,
      arbitrary: unknownItemArb.map((item) => ({
        kind: 'addUnknown' as const,
        item,
      })),
    },
    {
      weight: 2,
      arbitrary: indexArb.map((itemIndex) => ({
        kind: 'inc' as const,
        itemIndex,
      })),
    },
    {
      weight: 2,
      arbitrary: indexArb.map((itemIndex) => ({
        kind: 'dec' as const,
        itemIndex,
      })),
    },
    {
      weight: 1,
      arbitrary: indexArb.map((itemIndex) => ({
        kind: 'remove' as const,
        itemIndex,
      })),
    },
    {
      weight: 2,
      arbitrary: fc
        .tuple(indexArb, fc.string({ minLength: 0, maxLength: 200 }))
        .map(([itemIndex, note]) => ({
          kind: 'setNote' as const,
          itemIndex,
          note,
        })),
    },
    {
      weight: 1,
      arbitrary: fc
        .integer({ min: 0, max: 100_000 })
        .map((n) => ({ kind: 'setDiscount' as const, raw: String(n) })),
    },
  );
}

/* ------------------------------------------------------------------ */
/* Lifecycle                                                           */
/* ------------------------------------------------------------------ */

beforeEach(() => {
  useCartStore.setState({ entries: [], discount: MONEY_ZERO });
});

afterEach(() => {
  useCartStore.setState({ entries: [], discount: MONEY_ZERO });
});

/* ------------------------------------------------------------------ */
/* Property 3                                                          */
/* ------------------------------------------------------------------ */

describe('Property 3: Cart entry unit_price snapshot immutability', () => {
  it(
    'every cart entry retains the unitPrice and menuName captured at add-time across subsequent menu mutations',
    () => {
      fc.assert(
        fc.property(
          originalsArb.chain((originals) =>
            fc
              .array(commandArb(originals.length), {
                minLength: 1,
                maxLength: 30,
              })
              .map((commands) => ({ originals, commands })),
          ),
          ({ originals, commands }) => {
            // Reset to "empty cart" inside the predicate so each
            // fast-check iteration starts from a known state. The
            // property statement's "time t" is the moment a given
            // entry is created; we capture that snapshot the first
            // time we observe the entry after a successful `add`.
            useCartStore.setState({ entries: [], discount: MONEY_ZERO });

            // Snapshot map keyed by `menuItemId`. An entry is added
            // to the map when its lifetime begins (first `add` for
            // that id, or after a previous lifetime was terminated by
            // `dec`-to-zero or `remove`) and removed when its
            // lifetime ends. This matches the property statement's
            // semantics: the snapshot is bound to the entry, not to
            // the id across all time.
            const snapshots = new Map<string, EntrySnapshot>();

            /**
             * Sync the snapshot map to the current cart state and
             * verify the immutability invariant.
             *
             *   - For every present entry whose id has a recorded
             *     snapshot, assert the snapshot still matches.
             *   - For every present entry whose id has no recorded
             *     snapshot, capture one (this is the entry's "time t").
             *   - For every recorded id that is no longer present,
             *     drop it (lifetime ended; a future re-add starts a
             *     fresh lifetime with its own snapshot).
             *
             * Returns `false` on the first immutability violation so
             * fast-check can shrink to the smallest counter-example.
             */
            const reconcileAndCheck = (): boolean => {
              const present = new Set<string>();
              for (const entry of useCartStore.getState().entries) {
                present.add(entry.menuItemId);
                const captured = snapshots.get(entry.menuItemId);
                if (captured === undefined) {
                  snapshots.set(entry.menuItemId, {
                    unitPrice: entry.unitPrice,
                    menuName: entry.menuName,
                  });
                  continue;
                }
                if (entry.unitPrice !== captured.unitPrice) return false;
                if (entry.menuName !== captured.menuName) return false;
              }
              for (const id of [...snapshots.keys()]) {
                if (!present.has(id)) snapshots.delete(id);
              }
              return true;
            };

            // The empty starting cart trivially satisfies the property
            // (no entries, no snapshots) — the inductive step below
            // does the real work.
            if (!reconcileAndCheck()) return false;

            for (const cmd of commands) {
              try {
                const store = useCartStore.getState();
                switch (cmd.kind) {
                  case 'addOriginal':
                    store.add(originals[cmd.itemIndex]!);
                    break;
                  case 'addMutated':
                    store.add(mutate(originals[cmd.itemIndex]!));
                    break;
                  case 'addUnknown':
                    store.add(cmd.item);
                    break;
                  case 'inc':
                    store.inc(originals[cmd.itemIndex]!.id);
                    break;
                  case 'dec':
                    store.dec(originals[cmd.itemIndex]!.id);
                    break;
                  case 'remove':
                    store.remove(originals[cmd.itemIndex]!.id);
                    break;
                  case 'setNote':
                    store.setNote(originals[cmd.itemIndex]!.id, cmd.note);
                    break;
                  case 'setDiscount':
                    store.setDiscount(cmd.raw);
                    break;
                }
              } catch (err) {
                // Rule-driven rejection (Req 7.7, 7.9, 7.10, 7.11) —
                // the cart is required to preserve state across
                // these, which the next `reconcileAndCheck` call
                // verifies. Anything else (TypeError, etc.) is a
                // genuine bug and gets rethrown.
                if (!(err instanceof CartValidationError)) throw err;
              }

              if (!reconcileAndCheck()) return false;
            }
            return true;
          },
        ),
        { numRuns: 200 },
      );
    },
  );
});
