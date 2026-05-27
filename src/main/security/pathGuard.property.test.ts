// Feature: nefo-pos, Property 25: Path-traversal protection
/**
 * Property test for the path-traversal protection invariant
 * (design §Correctness Properties — Property 25).
 *
 * Property statement (design.md):
 *
 *   For any file path string `p`, `Settings_Service` accepts `p` iff
 *   `path.resolve(appDataPath, p)` (after symlink resolution) starts
 *   with `appDataPath + path.sep`. Inputs failing this check are
 *   rejected with an `IO`/`VALIDATION` error and `app_settings` is
 *   preserved.
 *
 * Validates: Requirements 23.6
 *
 * The single bottleneck for Req 23.6 (and Req 6.9 for menu image
 * uploads) is `pathGuard.ensureInsideRoot`. Every persistent path
 * write — Settings_Service.setQrisImage, Menu_Service image storage,
 * Database_Service.backup — funnels through it, so a property test
 * here pins the contract for all three. The property is
 * bidirectional, so each generated input is checked against **both**
 * branches of the iff:
 *
 *   1. **Acceptance.** When the lexical oracle says the resolved
 *      candidate lies strictly inside the root, `ensureInsideRoot`
 *      MUST return a `{absolutePath, relativePath}` pair where:
 *        - `absolutePath` is strictly inside `root + path.sep`; and
 *        - `path.resolve(root, relativePath)` round-trips back to
 *          `absolutePath` (so the persisted relative form is safe to
 *          rehydrate later).
 *   2. **Rejection.** When the lexical oracle says the resolved
 *      candidate is the root itself or escapes the root,
 *      `ensureInsideRoot` MUST throw `IoError`.
 *
 * Generators (input space):
 * --------------------------------------------------------------------
 *   - **Relative safe paths** (`images/menu/cake.png`) — always
 *     resolve inside root, so always accepted.
 *   - **Relative `..` traversal** (`../escaped`,
 *     `images/../../etc/passwd`) — may or may not escape depending
 *     on the count of `..` versus leading safe segments; the oracle
 *     decides per-instance.
 *   - **Absolute paths inside root** (`<root>/sub/file`) — always
 *     accepted.
 *   - **Absolute paths outside root** (`<sibling>/file`) — always
 *     rejected.
 *   - **Percent-encoded `..`** (`%2e%2e/foo`, `..%2f`) — pathGuard
 *     does NOT URL-decode candidates. Encoded sequences are treated
 *     as literal directory names and resolve inside root, so they
 *     must be accepted. This pins the "no over-eager decoding"
 *     behaviour that would otherwise be a regression vector.
 *
 * Symlinked names are handled by a separate, deterministic test
 * below: fast-check generators cannot reliably create filesystem
 * state, so we install one symlink inside the root pointing outside
 * it and assert every traversal through that symlink is rejected
 * regardless of the random tail.
 *
 * Iteration count: 200 runs for the main property (each of the five
 * candidate shapes gets ~40 hits) plus 100 runs for the symlink
 * suffix property — well over the 100-run minimum required by the
 * design's testing strategy.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import fc from 'fast-check';
import { afterEach, beforeEach, describe, it } from 'vitest';

import { ensureInsideRoot } from './pathGuard';
import { IoError } from '../ipc/errors';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

/**
 * Realpath of the test root. We canonicalise with `realpathSync`
 * because on macOS the default tmpdir (`/tmp`) is itself a symlink to
 * `/private/tmp`; without canonicalisation the root we hand to
 * `ensureInsideRoot` and the root our oracle uses can disagree, which
 * would fail acceptance checks for legitimately in-root paths.
 */
let root: string;

/**
 * Realpath of a sibling directory outside the root, used to build
 * "absolute outside" candidates and as the target of the symlink in
 * the symlink-suffix test below.
 */
let outsideDir: string;

/**
 * Whether the test platform allows the current user to create
 * symlinks. On Windows without developer mode (and on locked-down
 * CI) `symlinkSync` may throw `EPERM`; we skip the symlink-suffix
 * test rather than fail.
 */
let symlinkSupported: boolean;

/** Name used for the in-root symlink that points outside the root. */
const SYMLINK_NAME = 'nefo-evil-link';

beforeEach(() => {
  root = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), 'nefo-pg-prop-')),
  );
  outsideDir = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), 'nefo-pg-evil-')),
  );
  try {
    fs.symlinkSync(outsideDir, path.join(root, SYMLINK_NAME), 'dir');
    symlinkSupported = true;
  } catch {
    symlinkSupported = false;
  }
});

afterEach(() => {
  // Remove the symlink first so the recursive rmSync doesn't try to
  // descend into the outside directory through it.
  try {
    const link = path.join(root, SYMLINK_NAME);
    if (fs.existsSync(link)) fs.unlinkSync(link);
  } catch {
    /* swallow */
  }
  fs.rmSync(root, { recursive: true, force: true });
  fs.rmSync(outsideDir, { recursive: true, force: true });
});

// ---------------------------------------------------------------------------
// Path-component arbitraries
// ---------------------------------------------------------------------------

/**
 * "Safe" path segment: alphanumerics, underscore, hyphen, length
 * 1..12. Crucially excludes the path separator, drive letters, and
 * the reserved `.` / `..` literals so segments compose predictably
 * with `path.join`. The constraint also keeps shrinking output
 * readable.
 */
const safeSegmentArb: fc.Arbitrary<string> = fc.stringMatching(
  /^[A-Za-z0-9_-]{1,12}$/,
);

/**
 * Filenames with realistic extensions plus an "extension-less" branch.
 * Boundary checks (length 1, longest segment) are inherited from
 * `safeSegmentArb`.
 */
const filenameArb: fc.Arbitrary<string> = fc
  .tuple(safeSegmentArb, fc.constantFrom('.png', '.jpg', '.txt', '.bin', ''))
  .map(([base, ext]) => `${base}${ext}`);

/**
 * Filter to ensure no candidate path name matches the symlink we
 * install in `beforeEach`. The probability of `safeSegmentArb`
 * generating exactly `SYMLINK_NAME` is astronomically small, but the
 * filter keeps the lexical oracle below sound for 100% of inputs.
 */
function withoutSymlinkName(parts: string[]): boolean {
  return parts.every((p) => p !== SYMLINK_NAME);
}

/**
 * Relative safe path: zero or more directory segments plus a
 * filename. Joined with forward slash so the same string parses
 * identically on POSIX and Windows once `path.resolve` normalises
 * separators.
 */
const relativeSafeArb: fc.Arbitrary<string> = fc
  .tuple(fc.array(safeSegmentArb, { minLength: 0, maxLength: 4 }), filenameArb)
  .filter(([dirs, file]) => withoutSymlinkName([...dirs, file]))
  .map(([dirs, file]) => [...dirs, file].join('/'));

/**
 * Relative path with one or more `..` segments interleaved among
 * safe segments. Whether the resolved path stays inside root depends
 * on the segment ordering and counts; the oracle decides per-input.
 */
const relativeDotDotArb: fc.Arbitrary<string> = fc
  .tuple(
    fc.array(safeSegmentArb, { minLength: 0, maxLength: 3 }),
    fc.array(fc.constant('..'), { minLength: 1, maxLength: 5 }),
    fc.array(safeSegmentArb, { minLength: 0, maxLength: 3 }),
    filenameArb,
  )
  .filter(([pre, , post, file]) => withoutSymlinkName([...pre, ...post, file]))
  .map(([pre, dots, post, file]) =>
    [...pre, ...dots, ...post, file].join('/'),
  );

/**
 * Percent-encoded traversal sequences. `pathGuard` is intentionally
 * **not** URL-decoding, so these stay literal directory names that
 * resolve inside root. The property pins this so a future refactor
 * cannot silently start decoding (which would over-accept) or
 * blacklist the literal bytes (which would over-reject).
 */
const encodedTokenArb: fc.Arbitrary<string> = fc.constantFrom(
  '%2e%2e',
  '%2E%2E',
  '%2e%2e%2f',
  '..%2f',
  '%2f%2e%2e%2f',
  '%252e%252e',
);

const encodedRelativeArb: fc.Arbitrary<string> = fc
  .tuple(encodedTokenArb, filenameArb)
  .map(([token, file]) => `${token}/${file}`);

/**
 * Absolute path inside the root, built by joining root with safe
 * segments. Always resolves inside root, so always accepted.
 */
const absoluteInsideArb: fc.Arbitrary<string> = fc
  .array(safeSegmentArb, { minLength: 1, maxLength: 5 })
  .filter(withoutSymlinkName)
  .map((parts) => path.join(root, ...parts));

/**
 * Absolute path outside the root, built by joining the sibling temp
 * directory with safe segments. Always escapes, so always rejected.
 */
const absoluteOutsideArb: fc.Arbitrary<string> = fc
  .array(safeSegmentArb, { minLength: 1, maxLength: 5 })
  .map((parts) => path.join(outsideDir, ...parts));

/** Union of all candidate shapes. */
const candidateArb: fc.Arbitrary<string> = fc.oneof(
  relativeSafeArb,
  relativeDotDotArb,
  encodedRelativeArb,
  absoluteInsideArb,
  absoluteOutsideArb,
);

// ---------------------------------------------------------------------------
// Lexical oracle (no symlinks — we filter SYMLINK_NAME out of every
// generator above so the oracle's symlink-free model is sound)
// ---------------------------------------------------------------------------

/**
 * Returns `true` iff `path.resolve(root, candidate)` lies strictly
 * inside `root` (not equal to root itself, not escaping the root).
 * This is the predicate from design §Property 25 evaluated on the
 * lexical resolution; for candidates that don't traverse symlinks,
 * the realpath-aware check inside `ensureInsideRoot` produces the
 * same verdict.
 */
function lexicallyInsideRoot(rootDir: string, candidate: string): boolean {
  const resolved = path.resolve(rootDir, candidate);
  if (resolved === rootDir) return false;
  const sep = path.sep;
  const rootWithSep = rootDir.endsWith(sep) ? rootDir : rootDir + sep;
  return resolved.startsWith(rootWithSep);
}

// ---------------------------------------------------------------------------
// Properties
// ---------------------------------------------------------------------------

describe('Property 25: Path-traversal protection', () => {
  it(
    'accepts iff the candidate resolves inside the root, otherwise rejects with IoError',
    () => {
      fc.assert(
        fc.property(candidateArb, (candidate) => {
          const expected = lexicallyInsideRoot(root, candidate);

          let result: ReturnType<typeof ensureInsideRoot> | undefined;
          let thrown: unknown;
          try {
            result = ensureInsideRoot(root, candidate);
          } catch (err) {
            thrown = err;
          }

          if (expected) {
            // Acceptance branch: the helper must succeed and the
            // returned path must genuinely live inside the root.
            if (thrown !== undefined) return false;
            if (!result) return false;

            const sep = path.sep;
            const rootWithSep = root.endsWith(sep) ? root : root + sep;
            if (!result.absolutePath.startsWith(rootWithSep)) return false;

            // Relative path round-trips: persisting `relativePath`
            // and rehydrating with `path.resolve(root, _)` must yield
            // the same absolute path. This is the contract that the
            // database column relies on (Req 6.9, 23.4).
            const rehydrated = path.resolve(root, result.relativePath);
            if (rehydrated !== result.absolutePath) return false;

            // The relative form must be forward-slash separated
            // (Req 23.4 — survives Windows ↔ POSIX round-trips).
            if (result.relativePath.includes('\\')) return false;

            return true;
          }

          // Rejection branch: must throw IoError. Any other
          // error (or no error) breaks the property.
          return thrown instanceof IoError;
        }),
        { numRuns: 200 },
      );
    },
    30_000,
  );

  it(
    'rejects every path that traverses through a symlink pointing outside the root',
    () => {
      // Skip on platforms where the test runner can't create
      // symlinks. The unit test in `pathGuard.test.ts` already
      // documents the expected behaviour for the deterministic
      // case, so the property check is supplementary.
      if (!symlinkSupported) return;

      fc.assert(
        fc.property(
          fc.tuple(
            fc.array(safeSegmentArb, { minLength: 0, maxLength: 5 }),
            filenameArb,
          ),
          ([dirs, file]) => {
            const candidate = [SYMLINK_NAME, ...dirs, file].join('/');
            try {
              ensureInsideRoot(root, candidate);
              // Reaching this line means the helper accepted a path
              // whose realpath lies in `outsideDir` — a property
              // violation.
              return false;
            } catch (err) {
              return err instanceof IoError;
            }
          },
        ),
        { numRuns: 100 },
      );
    },
    30_000,
  );
});
