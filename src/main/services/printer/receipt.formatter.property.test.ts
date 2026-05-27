// Feature: nefo-pos, Property 26: Receipt line-width bound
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
 * Why this test exists alongside the unit suite
 * --------------------------------------------------------------------
 * `receipt.formatter.test.ts` covers the canonical fixtures
 * (small/long item names, missing notes, both paper sizes) with
 * hand-rolled Orders/OrderItems/Payments. Property 26 pins the
 * *universal* claim that every line emitted by `formatReceiptText`
 * fits the column for *every* persisted Order shape, item list,
 * payment branch (CASH or QRIS, with or without a `qris_reference_
 * note`), cafe-identity slice, and paper size. A regression that —
 * for example — drops a `clip` call inside `kv`, forgets to wrap a
 * pathologically long cafe name, or lets a long
 * `priceSnapshot * quantity` line subtotal overflow the totals
 * column would slip past a fixture-only suite but is exactly the
 * kind of bug fast-check should surface here.
 *
 * Test strategy
 * --------------------------------------------------------------------
 * The property is exercised through `formatReceiptText` directly
 * (the formatter is pure and synchronous, design §Receipt Format
 * Spec). The arbitraries in `src/test/arbs.ts` already produce
 * domain-correct `Order`, `OrderItem`, and `Payment` shapes — this
 * file extends them with three "stressors" that focus fast-check's
 * exploration on the wrap/clip code paths:
 *
 *   1. **Long cafe-identity strings** — `buildHeader` wraps each of
 *      `cafe_name`, `cafe_address`, and `cafe_phone` to the column
 *      width. We mix the regular short generator (1..64 chars) with
 *      a "long with sparse spaces" variant and a "long no-space
 *      token" variant so fast-check exercises both the "break on
 *      space" and "hard-split inside a long token" branches of the
 *      formatter's `wrap` helper.
 *   2. **Long item-name snapshots** — `buildItem` wraps the name to
 *      `width - 1 - len('xN')`. A no-space name longer than that
 *      region exercises the hard-split branch and the qty-marker
 *      pinning that follows it.
 *   3. **Long item notes and long QRIS reference notes** — the
 *      optional `*<note>*` line and the QRIS `Note: <ref>` row both
 *      route through `wrap` again. We allow up to 200 chars so the
 *      generator regularly produces multi-line wraps that have to
 *      stay within the column.
 *
 * The non-stressor fields (order number, cashier id, ISO timestamps,
 * money amounts, payment method, copy of `qris_reference_note` for
 * the QRIS branch) come from the shared arbitraries — they're
 * already well-shaped and the formatter's worst case for those is
 * the maximum-width money string (`'999,999,999.99'`, 15 chars),
 * which fits in both columns with room for a label.
 *
 * For each iteration:
 *
 *   - Build a `ReceiptSettings` with stressor cafe identity and a
 *     `paper_size` from `paperSizeArb` (boundaries `'58mm'` and
 *     `'80mm'` are emitted explicitly by the shared arbitrary, so
 *     every run reaches both widths over its 100-iteration budget).
 *   - Build a non-empty list of `OrderItem`s (`1..8`) using the
 *     long-name and long-note overrides on top of `orderItemArb`.
 *     Quantity stays in `[1, 999]` (Req 7.11) so the qty marker
 *     `xN` is at most four characters — consistent with the
 *     formatter's allowance of `width - 1 - len(qtyMarker)` for the
 *     wrapped name.
 *   - Pull a fresh `Order` and matching `Payment` from the shared
 *     arbitraries. Property 26 doesn't depend on the Order's totals
 *     being arithmetically consistent because the formatter just
 *     renders them; the shared arbitrary covers both `CASH` and
 *     `QRIS` payment shapes (with cash/change vs. reference-note).
 *   - Run `formatReceiptText(...)` and assert every emitted line
 *     satisfies `line.length <= PAPER_WIDTH[paper_size]`. We also
 *     assert the receipt is non-empty: a zero-length output would
 *     trivially satisfy the bound but indicate a different bug.
 *
 * `numRuns` is set to 200. The per-iteration body is a synchronous
 * call to a pure function (microseconds), so 200 runs amortises to
 * well under the property project's 30-second budget while giving
 * fast-check enough samples to cross both paper sizes and both wrap
 * branches.
 *
 * Edge cases intentionally NOT covered here
 * --------------------------------------------------------------------
 *   - Receipt content completeness (every required field appears) —
 *     covered by Property 27 / task 5.4. Property 26 is strictly
 *     about the line-width upper bound.
 *   - ESC/POS byte framing (init + cut sequences) — covered by the
 *     unit suite. The byte stream just concatenates the same lines
 *     this property already pins, so the bound transfers
 *     automatically.
 */
import fc from 'fast-check';
import { describe, it, expect } from 'vitest';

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
 * "Long with sparse spaces" generator. Reliably exceeds both column
 * widths (32 and 48) and includes spaces frequently enough to drive
 * the "break on space" branch of the formatter's `wrap` helper.
 */
const longLatinArb: fc.Arbitrary<string> = fc.stringOf(
  fc.constantFrom(
    ...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .,-&!'.split(
      '',
    ),
  ),
  { minLength: 0, maxLength: 200 },
);

/**
 * No-space variant — every break has to happen via the hard-split
 * branch of `wrap` (no space at or before the column edge). This is
 * the path that's easiest to regress when refactoring the formatter.
 */
const longTokenArb: fc.Arbitrary<string> = fc.stringOf(
  fc.constantFrom(
    ...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split(
      '',
    ),
  ),
  { minLength: 0, maxLength: 200 },
);

/**
 * Cafe-identity stressor. Mixes the canonical short form, the
 * long-with-spaces form, and the no-space form with equal weight so a
 * single iteration reliably reaches at least one wrap path. Short
 * identities still appear — the bound has to hold on those too, and
 * shrinkers should be able to produce a tiny counter-example when one
 * exists.
 */
const cafeIdentityArb: fc.Arbitrary<string> = fc.oneof(
  { weight: 1, arbitrary: fc.string({ minLength: 0, maxLength: 64 }) },
  { weight: 1, arbitrary: longLatinArb },
  { weight: 1, arbitrary: longTokenArb },
);

/** Stressor `ReceiptSettings`. Paper size flips between 58mm and 80mm. */
const settingsArb: fc.Arbitrary<ReceiptSettings> = fc.record({
  cafe_name: cafeIdentityArb,
  cafe_address: cafeIdentityArb,
  cafe_phone: cafeIdentityArb,
  paper_size: paperSizeArb,
});

/**
 * Long item-name stressor. Combines the shared arbitrary's
 * 1..80-char domain (with a `.trim().length >= 1` filter) with the
 * long-with-spaces and long-no-space variants. The final filter
 * keeps the empty string out so `buildItem`'s `'(item)'` fallback
 * branch is exercised by the fixture suite rather than here (the
 * bound holds for that branch trivially since `'(item)'.length = 6`).
 */
const longItemNameArb: fc.Arbitrary<string> = fc.oneof(
  fc
    .string({ minLength: 1, maxLength: 80 })
    .filter((s) => s.trim().length >= 1),
  longLatinArb.filter((s) => s.length >= 1),
  longTokenArb.filter((s) => s.length >= 1),
);

/**
 * Item-note stressor. `null` for "no note" (skips the second item
 * line) and three text variants (short, long-with-spaces, long-no-
 * space) so fast-check sees both wrap branches on the optional row.
 */
const longNoteArb: fc.Arbitrary<string | null> = fc.oneof(
  fc.constant(null),
  fc.string({ minLength: 0, maxLength: 200 }),
  longLatinArb,
  longTokenArb,
);

/**
 * Stressor `OrderItem`. We re-wrap the shared arbitrary so any
 * future field addition on `OrderItem` is picked up automatically;
 * only `menuNameSnapshot` and `note` are overridden with the
 * stressors above.
 */
const stressorOrderItemArb = orderItemArb.chain((base) =>
  fc
    .record({
      menuNameSnapshot: longItemNameArb,
      note: longNoteArb,
    })
    .map((overrides) => ({ ...base, ...overrides })),
);

/**
 * Stressor `Payment`. The shared `paymentArb` already covers the
 * CASH (cash/change) and QRIS (reference note) variants; we widen
 * the QRIS reference-note generator so wrap on that row is
 * exercised when the variant is QRIS. CASH iterations pass through
 * untouched (the field is forced to `null` by the shared arbitrary).
 */
const stressorPaymentArb = paymentArb.chain((base) =>
  base.method === 'QRIS'
    ? longNoteArb.map((qrisRef) => ({
        ...base,
        qrisReferenceNote: qrisRef,
      }))
    : fc.constant(base),
);

/* ------------------------------------------------------------------ */
/* Property 26                                                         */
/* ------------------------------------------------------------------ */

describe('Property 26: Receipt line-width bound', () => {
  it('every line emitted by formatReceiptText satisfies line.length <= PAPER_WIDTH[paper_size] for arbitrary persisted Orders, items, payments, and paper sizes (Req 22.6)', () => {
    fc.assert(
      fc.property(
        orderArb,
        // 1..8 items per receipt: keeps shrinking responsive while
        // still emitting multi-item carts that drive the loop in
        // `buildItem`.
        fc.array(stressorOrderItemArb, { minLength: 1, maxLength: 8 }),
        stressorPaymentArb,
        settingsArb,
        (order, items, payment, settings) => {
          const width = PAPER_WIDTH[settings.paper_size];
          const lines = formatReceiptText(order, items, payment, settings);

          // The formatter must always emit at least the header,
          // dividers, totals, and footer. A zero-length output would
          // trivially satisfy the bound but indicate a regression.
          expect(lines.length).toBeGreaterThan(0);

          for (const line of lines) {
            // Use `expect` so a counter-example pinpoints the
            // offending line in the test output.
            expect(line.length).toBeLessThanOrEqual(width);
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});
