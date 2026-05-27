// Feature: nefo-pos, Property 32: For any current local time t, the resulting backup file name contains t formatted as YYYYMMDD-HHMMSS.
/**
 * Property test for the backup file name format
 * (design §Correctness Properties — Property 32, task 10.2).
 *
 * Property statement (design.md §Property 32):
 *
 *   *For any* current local time `t`, the resulting backup file name
 *   contains `t` formatted as `YYYYMMDD-HHMMSS`.
 *
 * Validates: Requirements 30.1
 *
 * Why this test exists
 * --------------------------------------------------------------------
 * `Database_Service.backup()` composes its output file name from the
 * pure helper `formatTimestamp(this.clock())` and pins the canonical
 * shape `nefo-YYYYMMDD-HHMMSS.db` (Req 30.1). The unit suite
 * (`database.service.test`) covers the formatter on a handful of
 * fixtures, and the integration test (`database.service.integration`)
 * covers a single round-trip with a pinned clock — but neither
 * exercises the full Date domain. A regression that, for example,
 * forgot to zero-pad a single-digit month, used UTC instead of local
 * time, or dropped the leading `nefo-` prefix would slip past those
 * checks. fast-check sweeps the clock domain so any such bug surfaces
 * as a failing iteration rather than a silent contract drift.
 *
 * Test strategy
 * --------------------------------------------------------------------
 *   1. Bring up a single `DatabaseService` against an on-disk SQLite
 *      under a temp directory (the same harness pattern as
 *      `menu.service.property.test`). Migrations run once in
 *      `beforeAll` so the per-iteration cost is just a `VACUUM INTO`
 *      against an essentially-empty schema (microseconds).
 *   2. Inject the clock through the documented constructor option
 *      (`clock: () => Date`). The implementation reads the clock once
 *      per `backup()` call, so we point it at a mutable holder
 *      (`currentClock`) we can update between iterations without
 *      rebuilding the service.
 *   3. Generate an arbitrary local-time `Date` covering a wide
 *      calendar window (1970-01-01 .. 2099-12-31) and stress the
 *      boundary instants (00:00:00 / 23:59:59) where padding bugs
 *      most often hide.
 *   4. For each iteration:
 *        a. Update `currentClock` so the next `backup()` reads it.
 *        b. Call `svc.backup(targetDir)` and capture the resulting
 *           absolute path.
 *        c. Assert the file name matches the canonical regex
 *           `^nefo-\d{8}-\d{6}\.db$` (Req 30.1 shape).
 *        d. Assert the embedded timestamp equals the date formatted
 *           with `YYYYMMDD-HHMMSS` from the *local-time* components
 *           of `t` (Property 32 — "contains `t` formatted as ...").
 *           We build the expected string by hand so this test is
 *           independent of the `formatTimestamp` helper it nominally
 *           validates; if the helper or the file-name composition
 *           diverges from the spec, the assertion catches it.
 *        e. Delete the output file so the next iteration's clock can
 *           freely overlap (the production code refuses to clobber an
 *           existing file at the same one-second granularity, which
 *           is a defensive check unrelated to Property 32).
 *
 * `numRuns` is set to 100 — the design's minimum for property tests
 * (`tasks.md` §Notes). Each iteration is a single `VACUUM INTO`
 * against an empty SQLite, so 100 runs amortise to well under the
 * property project's 30-second budget.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import fc from 'fast-check';
import { afterAll, afterEach, beforeAll, describe, it } from 'vitest';

import { setUserDataOverride } from '../db/paths';

import { DatabaseService } from './database.service';

/* ------------------------------------------------------------------ */
/* Bootstrap                                                           */
/* ------------------------------------------------------------------ */

const SCHEMA_PATH = path.resolve(process.cwd(), 'prisma', 'schema.prisma');

let tempDir: string;
let backupTargetDir: string;
let svc: DatabaseService;

/**
 * Mutable clock holder. The `DatabaseService` constructor reads the
 * function reference once and stores it; the function itself reads
 * `currentClock` on every call, so we can swap the underlying `Date`
 * between iterations without rebuilding the service. This keeps the
 * per-iteration cost down to a single `VACUUM INTO` against an
 * already-migrated SQLite.
 */
let currentClock: Date = new Date(2024, 0, 1, 0, 0, 0);

beforeAll(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nefo-prop32-'));
  setUserDataOverride(tempDir);
  backupTargetDir = fs.mkdtempSync(
    path.join(os.tmpdir(), 'nefo-prop32-target-'),
  );
  delete process.env['DATABASE_URL'];

  svc = new DatabaseService({
    schemaPath: SCHEMA_PATH,
    clock: () => currentClock,
  });
  await svc.init();
}, 60_000);

afterAll(async () => {
  await svc.dispose();
  setUserDataOverride(undefined);
  delete process.env['DATABASE_URL'];
  fs.rmSync(tempDir, { recursive: true, force: true });
  fs.rmSync(backupTargetDir, { recursive: true, force: true });
}, 60_000);

afterEach(() => {
  // Defensive — even if an iteration aborts mid-way, scrub any file
  // that landed in the target directory so the next describe block
  // (or test run) starts clean.
  for (const entry of fs.readdirSync(backupTargetDir)) {
    try {
      fs.unlinkSync(path.join(backupTargetDir, entry));
    } catch {
      /* swallow */
    }
  }
});

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/**
 * Format a `Date` as `YYYYMMDD-HHMMSS` from its local-time components.
 * Re-implemented locally so the test is independent of the
 * `formatTimestamp` helper it validates — a bug in either the helper
 * or the file-name composition will surface as a mismatch here.
 */
function expectedTimestamp(d: Date): string {
  const pad2 = (n: number): string => n.toString().padStart(2, '0');
  const y = d.getFullYear().toString().padStart(4, '0');
  const m = pad2(d.getMonth() + 1);
  const day = pad2(d.getDate());
  const hh = pad2(d.getHours());
  const mm = pad2(d.getMinutes());
  const ss = pad2(d.getSeconds());
  return `${y}${m}${day}-${hh}${mm}${ss}`;
}

/* ------------------------------------------------------------------ */
/* Arbitraries                                                         */
/* ------------------------------------------------------------------ */

/** Calendar-time window the test draws clock instants from. Covers
 *  every realistic POS deployment year while still pinning the
 *  generator to valid `Date` values. */
const CLOCK_MIN = new Date(1970, 0, 1, 0, 0, 0, 0);
const CLOCK_MAX = new Date(2099, 11, 31, 23, 59, 59, 0);

/**
 * Arbitrary local-time clock instant `t`. We draw a calendar day
 * from the window then attach a uniformly random `hh:mm:ss` so the
 * property exercises every intra-day position — including the two
 * boundary instants (00:00:00 and 23:59:59) where zero-padding bugs
 * most often hide.
 *
 * Milliseconds are pinned to `0` because the file-name format has
 * one-second granularity (`YYYYMMDD-HHMMSS`); injecting sub-second
 * jitter would not stress any new code path.
 */
const clockInstantArb: fc.Arbitrary<Date> = fc
  .tuple(
    fc.date({ min: CLOCK_MIN, max: CLOCK_MAX, noInvalidDate: true }),
    fc.integer({ min: 0, max: 23 }),
    fc.integer({ min: 0, max: 59 }),
    fc.integer({ min: 0, max: 59 }),
  )
  .map(
    ([d, hh, mm, ss]) =>
      new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm, ss, 0),
  );

/* ------------------------------------------------------------------ */
/* Property 32                                                         */
/* ------------------------------------------------------------------ */

describe('Property 32: Backup file name format', () => {
  it('Database_Service.backup(targetDir) writes <targetDir>/nefo-YYYYMMDD-HHMMSS.db where YYYYMMDD-HHMMSS are the local-time components of the injected clock', async () => {
    await fc.assert(
      fc.asyncProperty(clockInstantArb, async (t) => {
        // Drive the documented clock injection point. The service
        // reads `currentClock` lazily on each backup() call, so the
        // mutation here is picked up by the next call without
        // re-constructing the service.
        currentClock = t;

        const result = await svc.backup(backupTargetDir);

        // 1) The file lives under the requested target directory.
        if (path.dirname(result.filePath) !== backupTargetDir) {
          return false;
        }

        // 2) The file name matches the canonical Req 30.1 regex.
        const fileName = path.basename(result.filePath);
        if (!/^nefo-\d{8}-\d{6}\.db$/.test(fileName)) {
          return false;
        }

        // 3) The embedded timestamp equals the local-time components
        //    of `t` formatted as `YYYYMMDD-HHMMSS`. This is the core
        //    of Property 32 — the file name "contains `t` formatted
        //    as ...".
        const expectedName = `nefo-${expectedTimestamp(t)}.db`;
        if (fileName !== expectedName) {
          return false;
        }

        // 4) The file actually landed on disk. A path that matches
        //    the regex but points at nothing would silently satisfy
        //    the contract surface; guard against it.
        if (!fs.existsSync(result.filePath)) {
          return false;
        }

        // 5) Clean up so the next iteration's clock can freely
        //    overlap. The production code refuses to clobber an
        //    existing same-second file (a defensive check unrelated
        //    to Property 32), so leaving the output behind would
        //    spuriously fail subsequent iterations on duplicate
        //    clocks.
        fs.unlinkSync(result.filePath);

        return true;
      }),
      { numRuns: 100 },
    );
  });
});
