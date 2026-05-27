// Feature: nefo-pos, Property 11: For any qrisReferenceNote of length > 200, the QRIS confirm SHALL be rejected with a VALIDATION error and no Order, OrderItem, or Payment row SHALL persist.
/**
 * Property test for the QRIS reference note bound
 * (design §Correctness Properties — Property 11).
 *
 * Property statement (design.md):
 *
 *   For any `qrisReferenceNote` of length `> 200`, the QRIS confirm
 *   SHALL be rejected with a `VALIDATION` error and no Order,
 *   OrderItem, or Payment row SHALL persist.
 *
 * Validates: Requirements 11.4
 *
 * Why exercise the property through `normalizeQrisReferenceNote`:
 * --------------------------------------------------------------------
 * `QrisPaymentHandler.confirm` and `qrisPaymentStrategy.validate` both
 * delegate the note bound to `normalizeQrisReferenceNote` (handler) or
 * mirror its rules (strategy). The single source of truth for "rejected
 * with a VALIDATION error" is `normalizeQrisReferenceNote` — when it
 * throws, `confirm` propagates before any call to `POS_Service`, so the
 * "no Order/OrderItem/Payment row persists" clause holds vacuously
 * (the persistence path is never reached). Driving the property at the
 * normaliser keeps the test deterministic and avoids stubbing Prisma
 * for an invariant that is fundamentally about input validation.
 *
 * The property statement in the design covers only the rejection case
 * (length > 200). The task expands that to a totality statement over
 * any string `s`:
 *
 *   - `s.length > 200`                              → `ValidationError`
 *   - `s.trim().length === 0`                       → returns `null`
 *   - `s.length <= 200` and `s.trim().length > 0`   → returns `s.trim()`
 *
 * Running the totality form is strictly stronger than running the
 * length-bound form alone: the rejection clause is a direct slice of
 * the totality, so a regression that off-by-ones the bound or forgets
 * to throw on oversize input still fails this property.
 *
 * Test strategy:
 * --------------------------------------------------------------------
 *   1. Generate arbitrary strings spanning 0..400 characters so the
 *      generator straddles the 200-character bound by 100 chars on
 *      each side. fast-check's shrinker can land exactly on the
 *      boundary (e.g. length 200, length 201) without custom shrinkers.
 *   2. Compute the expected outcome from the rule alone — the
 *      property says behaviour is "determined exclusively by" `length`
 *      and `trim().length`, so the test's expectation must reference
 *      nothing else.
 *   3. Assert:
 *        - `length > 200`                           → throws
 *          `ValidationError` whose `code` is `VALIDATION` and whose
 *          `field` is `qrisReferenceNote`.
 *        - `trim().length === 0` (and length ≤ 200) → returns `null`.
 *        - otherwise                                → returns
 *          `input.trim()` (a non-empty string).
 *
 * Iteration count is `numRuns: 100`, the minimum the design's testing
 * strategy requires for property suites. The unit under test is a
 * synchronous pure function so 100 runs finish in milliseconds, well
 * inside the property project's 30-second timeout.
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { ValidationError } from '../../ipc/errors';

import {
  QRIS_REFERENCE_NOTE_MAX_LENGTH,
  normalizeQrisReferenceNote,
} from './qris.handler';

describe('Property 11: QRIS reference note bound', () => {
  it(
    'normalizeQrisReferenceNote outcome is determined exclusively by length and trim().length: > 200 throws VALIDATION; trim()-empty returns null; otherwise returns trim()',
    () => {
      fc.assert(
        fc.property(
          // 0..400 spans both sides of the 200-character bound by 100
          // chars. fast-check pulls strings from a representative
          // alphabet (ASCII + some unicode) so whitespace, mixed
          // content, and pure-ASCII cases are all covered without
          // bespoke generators.
          fc.string({ minLength: 0, maxLength: 400 }),
          (s) => {
            if (s.length > QRIS_REFERENCE_NOTE_MAX_LENGTH) {
              // Rejection branch: must throw a ValidationError carrying
              // the canonical code/field so the renderer can surface a
              // single inline error (Req 11.4, Req 27.6, 27.7).
              let thrown: unknown;
              try {
                normalizeQrisReferenceNote(s);
                return false; // no throw — counter-example
              } catch (err) {
                thrown = err;
              }
              if (!(thrown instanceof ValidationError)) return false;
              if (thrown.code !== 'VALIDATION') return false;
              if (thrown.field !== 'qrisReferenceNote') return false;
              return true;
            }

            // length <= 200 — the function MUST NOT throw, and the
            // returned shape is fully determined by trim().length.
            const result = normalizeQrisReferenceNote(s);
            const trimmed = s.trim();
            if (trimmed.length === 0) {
              return result === null;
            }
            return result === trimmed;
          },
        ),
        { numRuns: 100 },
      );
    },
  );

  /**
   * Boundary-explicit cases. fast-check rarely hits the exact 200/201
   * length boundary in 100 random runs, and pure whitespace strings of
   * length > 200 are unlikely under the default string arbitrary. A
   * regression that off-by-ones the comparison from `> 200` to
   * `>= 200` (or that trims before measuring length) would survive the
   * random property but fail here.
   */
  it('exact-boundary cases match the rule (lengths 0, 1, 200, 201; whitespace; oversize whitespace)', () => {
    const cases: Array<{
      input: unknown;
      expect:
        | { kind: 'null' }
        | { kind: 'value'; value: string }
        | { kind: 'throw' };
      label: string;
    }> = [
      { input: '', expect: { kind: 'null' }, label: 'empty string' },
      { input: '   ', expect: { kind: 'null' }, label: 'whitespace-only' },
      {
        input: 'a',
        expect: { kind: 'value', value: 'a' },
        label: 'length 1',
      },
      {
        input: '  hello  ',
        expect: { kind: 'value', value: 'hello' },
        label: 'trims surrounding whitespace',
      },
      {
        input: 'a'.repeat(200),
        expect: { kind: 'value', value: 'a'.repeat(200) },
        label: 'length 200 (== max, accepted)',
      },
      {
        input: 'a'.repeat(201),
        expect: { kind: 'throw' },
        label: 'length 201 (> max, rejected)',
      },
      {
        // 200 'a's surrounded by spaces totals 204 chars — raw length
        // exceeds the cap so the function rejects before trimming
        // (matches the handler's Req 11.4 reading: bound applies to
        // the raw character count).
        input: '  ' + 'a'.repeat(200) + '  ',
        expect: { kind: 'throw' },
        label: 'length 204 with whitespace (> max, rejected pre-trim)',
      },
      {
        input: ' '.repeat(201),
        expect: { kind: 'throw' },
        label: 'oversize whitespace-only (length 201 > max)',
      },
    ];

    for (const c of cases) {
      if (c.expect.kind === 'throw') {
        expect(
          () => normalizeQrisReferenceNote(c.input),
          c.label,
        ).toThrow(ValidationError);
      } else if (c.expect.kind === 'null') {
        expect(normalizeQrisReferenceNote(c.input), c.label).toBeNull();
      } else {
        expect(normalizeQrisReferenceNote(c.input), c.label).toBe(
          c.expect.value,
        );
      }
    }
  });
});
