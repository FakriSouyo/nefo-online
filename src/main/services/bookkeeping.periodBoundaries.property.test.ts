// Feature: nefo-pos, Property 29: For any reference time t in the local time zone, the Today boundary equals [00:00:00, 23:59:59.999] of the calendar day containing t; the This Week boundary equals [00:00:00 of most recent Monday, 23:59:59.999 of following Sunday]; the This Month boundary equals [00:00:00 of day 1, 23:59:59.999 of last day] of the calendar month containing t. For any custom range [d1, d2] with d1 <= d2, the boundary equals [00:00:00 of d1, 23:59:59.999 of d2].
/**
 * Property test for bookkeeping period boundaries
 * (design §Correctness Properties — Property 29).
 *
 * Property statement (design.md §Property 29):
 *
 *   *For any* reference time `t` in the local time zone, the `Today`
 *   boundary equals `[00:00:00, 23:59:59.999]` of the calendar day
 *   containing `t`; the `This Week` boundary equals `[00:00:00 of
 *   most recent Monday, 23:59:59.999 of following Sunday]`; the
 *   `This Month` boundary equals `[00:00:00 of day 1, 23:59:59.999
 *   of last day]` of the calendar month containing `t`. *For any*
 *   custom range `[d1, d2]` with `d1 <= d2`, the boundary equals
 *   `[00:00:00 of d1, 23:59:59.999 of d2]`.
 *
 * Validates: Requirements 16.2, 16.3
 *
 * Test strategy
 * --------------------------------------------------------------------
 * Property 29 is purely about how `BookkeepingService.aggregate`
 * derives its `[startAt, endAt]` window from `period` and the
 * service's clock. The window is exposed back to the caller through
 * `payload.period.{startAt,endAt}` (the service's only public window
 * surface — see `BookkeepingAggregates` in
 * `shared/ipc/contracts.ts`), so the property collapses to:
 *
 *   1. Pin the service's clock to an arbitrary reference instant `t`.
 *   2. Call `aggregate({ period: P })` for each `PeriodKind`.
 *   3. Assert the returned `period.startAt` / `period.endAt` equal
 *      the canonical local-time boundaries the property statement
 *      defines for that `kind` and that `t` (resp. `[d1, d2]` for
 *      `CUSTOM`).
 *
 * Because the property is about the boundary *itself* — not the
 * aggregates that flow through it — we drive the service against a
 * fixture-style PrismaClient stub that returns empty results for
 * every read. The aggregates are unrelated to Property 29 and are
 * covered by Properties 14, 15, 16, 17 (each with a dedicated test).
 * Keeping the stub trivial avoids false coupling: a future change to
 * the aggregate schemas cannot regress this test, and a future change
 * to `computeBookkeepingPeriodRange` cannot mask itself behind
 * row-level filtering.
 *
 * For each iteration:
 *
 *   1. Generate an arbitrary local-time reference instant `t`. We
 *      span a wide calendar window (2020-01-01 .. 2030-12-31) so
 *      `THIS_MONTH` exercises every month length (28-, 29-, 30-,
 *      31-day months — including February in leap years 2020, 2024,
 *      2028) and `THIS_WEEK` exercises every weekday, including the
 *      Sunday edge case (`getDay() = 0`).
 *   2. For `TODAY`, `THIS_WEEK`, `THIS_MONTH`: invoke the service
 *      with that `kind` and assert `period.startAt` /
 *      `period.endAt` equal the canonical local-time `Date`s the
 *      property statement defines, both compared by their numeric
 *      epoch (`getTime()`) so timezone string-formatting drift
 *      cannot mask a real mismatch.
 *   3. For `CUSTOM`: generate an arbitrary `[d1, d2]` `IsoDate` pair
 *      with `d1 <= d2`, invoke the service, and assert the
 *      boundary equals `[localStartOfDay(d1), localEndOfDay(d2)]`.
 *      The `t` reference instant is irrelevant for `CUSTOM` — the
 *      service ignores the clock — but pinning it makes the
 *      test setup uniform across the four cases.
 *
 * The four cases run inside a single `fc.asyncProperty` body so
 * shrinking on a failing iteration produces a single counterexample
 * `(t, d1, d2)` instead of fragmenting across four properties.
 *
 * Iteration count: `numRuns: 100`, the minimum required by the
 * design (`vitest.workspace.ts` — `property` project, design
 * §Testing Strategy). Each iteration runs entirely in memory; the
 * suite finishes well within the 30-second project budget.
 *
 * Generator notes (input space)
 * --------------------------------------------------------------------
 *
 *   - `t` is drawn as a `Date` in `[2020-01-01, 2030-12-31]` and
 *     then re-projected at a random local-time instant within the
 *     calendar day so the property exercises all 24 hours, 60
 *     minutes, 60 seconds, and 1000 milliseconds. The 11-year span
 *     covers every month length plus three leap-year Februarys.
 *   - `IsoDate` arbitraries (`d1`, `d2`) are drawn from a similar
 *     window and ordered so `d1 <= d2`. The boundary mapping is
 *     defined for every calendar-valid pair, so we deliberately do
 *     not exclude same-day ranges (`d1 == d2`) — that's the
 *     minimum-width interval, an edge case the property covers
 *     by definition.
 *   - We do NOT generate calendar-invalid `IsoDate`s here. Property
 *     29 is a "for any custom range with `d1 <= d2`" claim — the
 *     `from > to` and calendar-invalid branches are owned by Req
 *     16.4 and exercised by `bookkeeping.service.integration.test`
 *     directly. A property test for them would shrink toward the
 *     same single counterexamples the integration test already
 *     covers, so we keep the input space focused on the universal
 *     claim Property 29 actually makes.
 */
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import { PeriodKind } from '@shared/domain/enums';

import { BookkeepingService } from './bookkeeping.service';

/* ------------------------------------------------------------------ */
/* PrismaClient fixture                                                */
/* ------------------------------------------------------------------ */

/**
 * Build a fixture-style PrismaClient stand-in that returns the empty
 * shape for every read the service issues. Property 29 is about the
 * `[startAt, endAt]` window the service computes, not about how rows
 * are aggregated into it — so we strip the aggregates down to their
 * canonical "no rows" form. The service's null-guards (`_sum.x ===
 * null`) are exercised on every iteration, but the aggregates do not
 * influence the asserted window.
 */
function makeEmptyClient(): {
  order: { aggregate: ReturnType<typeof vi.fn> };
  expense: {
    aggregate: ReturnType<typeof vi.fn>;
    groupBy: ReturnType<typeof vi.fn>;
  };
  orderItem: { findMany: ReturnType<typeof vi.fn> };
} {
  return {
    order: {
      aggregate: vi.fn(async () => ({ _sum: { final_price: null } })),
    },
    expense: {
      aggregate: vi.fn(async () => ({ _sum: { amount: null } })),
      groupBy: vi.fn(async () => []),
    },
    orderItem: {
      findMany: vi.fn(async () => []),
    },
  };
}

/* ------------------------------------------------------------------ */
/* Canonical boundary helpers (mirror the property statement)          */
/* ------------------------------------------------------------------ */

/**
 * Local-time start of the calendar day containing `t`. The property
 * statement names this as "00:00:00 of the calendar day containing
 * t". We re-derive it here in the test (rather than importing from
 * the service) so the assertion compares against an independent
 * implementation of the same definition — a regression in the
 * service's helper would surface, not be masked.
 */
function expectedStartOfDay(t: Date): Date {
  return new Date(t.getFullYear(), t.getMonth(), t.getDate(), 0, 0, 0, 0);
}

/** Local-time end of the calendar day containing `t` (23:59:59.999). */
function expectedEndOfDay(t: Date): Date {
  return new Date(
    t.getFullYear(),
    t.getMonth(),
    t.getDate(),
    23,
    59,
    59,
    999,
  );
}

/**
 * Local-time Monday of the calendar week containing `t`. JS
 * `getDay()` returns 0 for Sunday … 6 for Saturday, so we shift to
 * Monday=0. Independent re-derivation per the same reasoning as
 * `expectedStartOfDay`.
 */
function expectedStartOfWeek(t: Date): Date {
  const dow = t.getDay();
  const daysSinceMonday = (dow + 6) % 7;
  return new Date(
    t.getFullYear(),
    t.getMonth(),
    t.getDate() - daysSinceMonday,
    0,
    0,
    0,
    0,
  );
}

/** Local-time Sunday end-of-day for the week containing `t`. */
function expectedEndOfWeek(t: Date): Date {
  const monday = expectedStartOfWeek(t);
  return new Date(
    monday.getFullYear(),
    monday.getMonth(),
    monday.getDate() + 6,
    23,
    59,
    59,
    999,
  );
}

/** Local-time first-day midnight of the calendar month containing `t`. */
function expectedStartOfMonth(t: Date): Date {
  return new Date(t.getFullYear(), t.getMonth(), 1, 0, 0, 0, 0);
}

/** Local-time end of the last day of the calendar month containing `t`. */
function expectedEndOfMonth(t: Date): Date {
  // Day 0 of the next month is the last day of this month — the
  // standard idiom for handling 28/29/30/31-day months.
  const lastDay = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  return new Date(
    t.getFullYear(),
    t.getMonth(),
    lastDay,
    23,
    59,
    59,
    999,
  );
}

/** Parse `YYYY-MM-DD` into a local-time start-of-day `Date`. */
function localStartOfDay(iso: string): Date {
  const [y, m, d] = iso.split('-').map((s) => Number(s));
  return new Date(y!, m! - 1, d!, 0, 0, 0, 0);
}

/** Parse `YYYY-MM-DD` into a local-time end-of-day `Date`. */
function localEndOfDay(iso: string): Date {
  const [y, m, d] = iso.split('-').map((s) => Number(s));
  return new Date(y!, m! - 1, d!, 23, 59, 59, 999);
}

/* ------------------------------------------------------------------ */
/* Arbitraries                                                         */
/* ------------------------------------------------------------------ */

/** Calendar-time window the test draws reference instants from. */
const CLOCK_MIN = new Date(2020, 0, 1, 0, 0, 0, 0);
const CLOCK_MAX = new Date(2030, 11, 31, 23, 59, 59, 999);

/**
 * Arbitrary local-time reference instant `t`. We draw a calendar day
 * from the window then attach a uniformly random hh:mm:ss.SSS so the
 * property exercises every intra-day position — including the two
 * boundary instants (00:00:00.000 and 23:59:59.999) where rounding
 * mistakes most often hide.
 */
const referenceInstantArb: fc.Arbitrary<Date> = fc
  .tuple(
    fc.date({ min: CLOCK_MIN, max: CLOCK_MAX, noInvalidDate: true }),
    fc.integer({ min: 0, max: 23 }),
    fc.integer({ min: 0, max: 59 }),
    fc.integer({ min: 0, max: 59 }),
    fc.integer({ min: 0, max: 999 }),
  )
  .map(
    ([d, hh, mm, ss, ms]) =>
      new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm, ss, ms),
  );

/**
 * `IsoDate` (`YYYY-MM-DD`) arbitrary inside the same window. We
 * format the components by hand so the resulting string matches the
 * service's `parseIsoDateParts` expectation (strict `YYYY-MM-DD`
 * with zero-padded month / day).
 */
const isoDateArb: fc.Arbitrary<string> = fc
  .date({ min: CLOCK_MIN, max: CLOCK_MAX, noInvalidDate: true })
  .map((d) => {
    const y = d.getFullYear().toString().padStart(4, '0');
    const m = (d.getMonth() + 1).toString().padStart(2, '0');
    const day = d.getDate().toString().padStart(2, '0');
    return `${y}-${m}-${day}`;
  });

/**
 * `(d1, d2)` `IsoDate` pair with `d1 <= d2`. The statement quantifies
 * over "any custom range `[d1, d2]` with `d1 <= d2`" so we order the
 * generated pair lexicographically — the lex order on `YYYY-MM-DD`
 * matches the calendar order, which is what the service compares.
 */
const customRangeArb: fc.Arbitrary<{ d1: string; d2: string }> = fc
  .tuple(isoDateArb, isoDateArb)
  .map(([a, b]) => (a <= b ? { d1: a, d2: b } : { d1: b, d2: a }));

/* ------------------------------------------------------------------ */
/* Property                                                            */
/* ------------------------------------------------------------------ */

describe('Property 29: Bookkeeping period boundaries', () => {
  it(
    'period boundary equals the canonical local-time window for every PeriodKind and any reference instant',
    async () => {
      await fc.assert(
        fc.asyncProperty(
          referenceInstantArb,
          customRangeArb,
          async (t, range) => {
            const svc = new BookkeepingService(
              makeEmptyClient() as never,
              () => t,
            );

            /* ---- TODAY ---- */
            const today = await svc.aggregate({
              period: { kind: PeriodKind.TODAY },
            });
            expect(new Date(today.period.startAt).getTime()).toBe(
              expectedStartOfDay(t).getTime(),
            );
            expect(new Date(today.period.endAt).getTime()).toBe(
              expectedEndOfDay(t).getTime(),
            );

            /* ---- THIS_WEEK ---- */
            const thisWeek = await svc.aggregate({
              period: { kind: PeriodKind.THIS_WEEK },
            });
            const weekStart = new Date(thisWeek.period.startAt);
            const weekEnd = new Date(thisWeek.period.endAt);
            expect(weekStart.getTime()).toBe(
              expectedStartOfWeek(t).getTime(),
            );
            expect(weekEnd.getTime()).toBe(expectedEndOfWeek(t).getTime());
            // Structural invariants the property statement implies:
            // the start is a Monday at 00:00:00.000 and the end is a
            // Sunday at 23:59:59.999. Asserting them explicitly makes
            // a regression in the day-of-week math surface with a
            // clearer message than the millisecond comparison alone.
            expect(weekStart.getDay()).toBe(1); // Monday
            expect(weekEnd.getDay()).toBe(0); // Sunday

            /* ---- THIS_MONTH ---- */
            const thisMonth = await svc.aggregate({
              period: { kind: PeriodKind.THIS_MONTH },
            });
            const monthStart = new Date(thisMonth.period.startAt);
            const monthEnd = new Date(thisMonth.period.endAt);
            expect(monthStart.getTime()).toBe(
              expectedStartOfMonth(t).getTime(),
            );
            expect(monthEnd.getTime()).toBe(expectedEndOfMonth(t).getTime());
            // Structural invariants: start is day 1 at midnight; end
            // is the last day of the same month at 23:59:59.999.
            expect(monthStart.getDate()).toBe(1);
            expect(monthStart.getMonth()).toBe(t.getMonth());
            expect(monthStart.getFullYear()).toBe(t.getFullYear());
            expect(monthEnd.getMonth()).toBe(t.getMonth());
            expect(monthEnd.getFullYear()).toBe(t.getFullYear());

            /* ---- CUSTOM ---- */
            const custom = await svc.aggregate({
              period: {
                kind: PeriodKind.CUSTOM,
                from: range.d1,
                to: range.d2,
              },
            });
            expect(new Date(custom.period.startAt).getTime()).toBe(
              localStartOfDay(range.d1).getTime(),
            );
            expect(new Date(custom.period.endAt).getTime()).toBe(
              localEndOfDay(range.d2).getTime(),
            );
          },
        ),
        { numRuns: 100 },
      );
    },
    30_000,
  );
});
