// Feature: nefo-pos, Property 26: For any persisted Order and any paper size s in {58mm, 80mm} with width w in {32, 48}, every line in the formatted receipt has length <= w.
/**
 * Property test for the receipt line-width bound
 * (design §Correctness Properties — Property 26, task 5.3).
 *
 * Property statement (design.md §Property 26):
 *
 *   *For any* persisted Order and any paper size `s in {58mm, 80mm}`
 *   with width `w in {32, 48}`, every line in the formatted receipt
 *   has length `<= w`.
 *
 * Validates: Requirements 22.6
 *
 * Why this test exists
 * --------------------------------------------------------------------
 * `receipt.formatter.ts` enforces the line-width invariant through a
 * fanout of helpers (`clip`, `padRight`, `right`, `center`, `wrap`,
 * `kv`, `buildItem`, `buildHeader`). Each helper carries the bound on
 * its own, but the public `formatReceiptText` composes them across
 * five distinct sections (header, kv block, items, totals, payment,
 * footer). A regression that, for example, forgets to wrap a long
 * cafe name, drops the `clip` call inside `kv`, or lets a long
 * `priceSnapshot * quantity` line subtotal overflow the column would
 * silently break Req 22.6 — the unit suite (`receipt.formatter.test`)
 * exercises a handful of fixtures, but the rare-but-possible long
 * inputs that drive the wrap/clip logic are exactly what fast-check
 * is for.
 *
 * Test strategy
 * --------------------------------------------------------------------
 * The property is exercised through `formatReceiptText` directly
 * (the formatter is pure and synchronous, design §Receipt Format
 * Spec). The arbitraries in `src/test/arbs.ts` already cover the
 * canonical Order / OrderItem / Payment shapes and emit both paper
 * sizes; this file extends them with three "stressors" that focus
 * fast-check's exploration on the wrap/clip code paths:
 *
 *   1. **Long cafe identity strings** — `header` has to wrap each of
 *      `cafe_name`, `cafe_address`, and `cafe_phone` to the column
 *      width. We mix the regular generator (1..64 chars) with a
 *      "long" generator (up to 200 chars, no spaces or with sparse
 *      spaces) so fast-check exercises both the "wraps cleanly on a
 *      space" and the "hard-splits inside a long token" branches of
 *      `wrap` (~ 25% / 25% / 50% mix).
 *   2. **Long item names** — `buildItem` wraps the name to
 *      `width - len(qtyMarker) - 1`, then pins the `xN` marker on
 *      the last name line. A name that is *just* longer than the
 *      column or that contains no spaces stresses the qty-marker
 *      pinning and the hard-split code path.
 *   3. **Long item notes** — the optional `*<note>*` line goes
 *      through `wrap` again. We allow notes up to 400 chars so the
 *      generator regularly produces multi-line notes that have to
 *      wrap inside the column.
 *
 * The non-stressor fields (order number, cashier id, ISO timestamps,
 * money amounts, payment method) are taken directly from the shared
 * arbitraries — they're already well-shaped and the formatter's
 * worst case for those is the maximum-width money string
 * (`'999,999,999.99'`, 15 chars), which fits in both columns with
 * room for a label.
 *
 * Each iteration:
 *
 *   1. Build a `ReceiptSettings` with a stressor cafe identity and a
 *      paper size from `paperSizeArb`.
 *   2. Build a non-empty list of `OrderItem`s using the long-name and
 *      long-note stressors. We constrain `quantity` to `1..999` (Req
 *      7.11) so the generated qty marker stays within `xN` ≤ 4
 *      chars; that is consistent with the formatter's allowance of
 *      `width - 1 - len(qtyMarker)` for the wrapped name.
 *   3. Pull a fresh `Order` and matching `Payment` from the shared
 *      arbitraries (any combination of subtotal / discount / final
 *      price — Property 26 doesn't depend on those being
 *      arithmetically consistent because the formatter just renders
 *      them).
 *   4. Run `formatReceiptText(...)` and assert every emitted line
 *      satisfies `line.length <= PAPER_WIDTH[paper_size]`.
 *
 * `numRuns` is set to 200 — the per-iteration body is a synchronous
 * call to a pure function (microseconds), so 200 runs amortises to
 * well under the property project's 30-second budget while giving
 * fast-check enough samples to cross both paper sizes and both wrap
 * branches.
 */
import fc from 'fast-check';
import { describe, it } from 'vitest';

import {
  orderArb,
  orderItemArb,
  paperSizeArb,
  paymentArb,
} from '../../../test/arbs';

import {
  formatReceiptText,
  PAPER_WIDTH,
  type ReceiptSettings,
} from './receipt.formatter';

/* ------------------------------------------------------------------ */
/* Stressor arbitraries                                                */
/* ------------------------------------------------------------------ */

/**
 * "Long" string generator that stays within reasonable bounds for a
 * cafe identity field but reliably exceeds both column widths so the
 * formatter's wrap/clip logic is exercised. Mixed-case characters
 * with sparse spaces give fast-check both the "break on space" and
 * the "hard-split inside a token" branches.
 */
const longLatinArb: fc.Arbitrary<string> = fc.stringOf(
  fc.constantFrom(
    ...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .,-&!'.split(''),
  ),
  { minLength: 0, maxLength: 200 },
);

/** No-space variant — forces the hard-split branch of `wrap`. */
const longTokenArb: fc.Arbitrary<string> = fc.stringOf(
  fc.constantFrom(
    ...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split(''),
  ),
  { minLength: 0, maxLength: 200 },
);

/**
 * Cafe-identity string. We mix the canonical short form with the
 * long-with-spaces and long-no-space variants so a single iteration
 * reliably stresses at least one wrap path. The 1:1:1 weighting also
 * means short identities still reach the formatter — the bound has
 * to hold there too.
 */
const cafeIdentityArb: fc.Arbitrary<string> = fc.oneof(
  { weight: 1, arbitrary: fc.string({ minLength: 0, maxLength: 64 }) },
  { weight: 1, arbitrary: longLatinArb },
  { weight: 1, arbitrary: longTokenArb },
);

const settingsArb: fc.Arbitrary<ReceiptSettings> = fc.record({
  cafe_name: cafeIdentityArb,
  cafe_address: cafeIdentityArb,
  cafe_phone: cafeIdentityArb,
  paper_size: paperSizeArb,
});

/**
 * Long item-name stressor for `OrderItem.menuNameSnapshot`. The
 * formatter clamps the wrapped name region to `width - 1 -
 * len(qtyMarker)`, and the hardest case is a no-space token wider
 * than that region. We mix the shared `orderItemArb`'s 1..80-char
 * generator with the long-with-space and long-no-space variants so
 * both wrap branches are reachable.
 */
const longItemNameArb: fc.Arbitrary<string> = fc.oneof(
  fc.string({ minLength: 1, maxLength: 80 }).filter((s) => s.trim().length >= 1),
  longLatinArb.filter((s) => s.length >= 1),
  longTokenArb.filter((s) => s.length >= 1),
);

/** Note stressor — optional, up to 400 chars to drive wrap multiple times. */
const longNoteArb: fc.Arbitrary<string | null> = fc.oneof(
  fc.constant(null),
  fc.string({ minLength: 0, maxLength: 200 }),
  longLatinArb,
  longTokenArb,
);

/**
 * Stressor `OrderItem` that combines the shared arbitrary's domain-
 * correct shape (id, quantity, money snapshot) with the long-name
 * and long-note overrides above. We re-wrap rather than build from
 * scratch so any future field addition on `OrderItem` is picked up
 * by the shared arbitrary automatically.
 */
const stressorOrderItemArb = orderItemArb.chain((base) =>
  fc
    .record({
      menuNameSnapshot: longItemNameArb,
      note: longNoteArb,
    })
    .map((overrides) => ({ ...base, ...overrides })),
);

/* ------------------------------------------------------------------ */
/* Property 26                                                         */
/* ------------------------------------------------------------------ */

describe('Property 26: Receipt line-width bound', () => {
  it('every line in formatReceiptText satisfies line.length <= PAPER_WIDTH[paper_size] for any Order, OrderItems, Payment, and ReceiptSettings', () => {
    fc.assert(
      fc.property(
        orderArb,
        // 1..8 items per receipt: keeps shrinking responsive while still
        // emitting multi-item carts that drive the loop in `buildItem`.
        fc.array(stressorOrderItemArb, { minLength: 1, maxLength: 8 }),
        paymentArb,
        settingsArb,
        (order, items, payment, settings) => {
          const width = PAPER_WIDTH[settings.paper_size];
          const lines = formatReceiptText(order, items, payment, settings);
          // Defensive: the formatter must always emit at least the
          // section dividers, totals, and footer. A zero-length
          // output would silently satisfy the bound but indicates a
          // bug elsewhere in the formatter, so guard against it.
          if (lines.length === 0) return false;
          for (const line of lines) {
            if (line.length > width) return false;
          }
          return true;
        },
      ),
      { numRuns: 200 },
    );
  });
});
