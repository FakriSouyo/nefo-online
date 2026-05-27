// Feature: nefo-pos, Property 22: Username/password validation totality
/**
 * Property test for username/password validation totality
 * (design §Correctness Properties — Property 22).
 *
 * Property statement (design.md):
 *
 *   For any string `s`, the validation result of `username(s)` is
 *   determined exclusively by: trimmed length in `[3, 32]`,
 *   non-whitespace presence. For any string `p`, the validation result
 *   of `password(p)` is determined exclusively by: length in
 *   `[8, 128]`. Inputs failing either rule are rejected with the
 *   corresponding error and no user row is created or modified.
 *
 * Validates: Requirements 2.2, 2.3, 2.4, 2.5, 5.1, 5.3, 5.4
 *
 * Why exercise the property through `Auth_Service.createInitialOwner`:
 * --------------------------------------------------------------------
 * The username (3..32 trimmed, non-whitespace) and password (8..128)
 * rules are shared verbatim between Initial_Setup_Flow (Req 2) and
 * Staff_Management_Service (Req 5). `Staff_Management_Service` is
 * scheduled for task 2.9; the validation predicates and constants
 * (`USERNAME_MIN_LENGTH`, ...) live on `auth.service.ts` already and
 * staff create will import them, so driving the property here covers
 * both sides of the design without duplicating tests once 2.9 lands.
 *
 * Test strategy:
 * --------------------------------------------------------------------
 *   1. Generate arbitrary `(username, password)` string pairs spanning
 *      the boundaries (whitespace-only usernames, lengths 0..64 for
 *      username and 0..256 for password). The bounds reach well past
 *      the validation cap so the universal quantifier ("for any
 *      string") gets real coverage on both sides of every threshold.
 *   2. Compute the expected outcome from the predicates alone — the
 *      property says outcome is "determined exclusively by" these
 *      rules, so the test's expectation must reference nothing else.
 *   3. Run `createInitialOwner` against an isolated in-memory Prisma
 *      stub that records every call. The argon2 cost (~50–100ms) is
 *      bypassed by stubbing `hashPassword` because the property is
 *      about validation, not hashing (Property 24 covers hashing).
 *   4. Assert:
 *        - acceptance iff predicate(username) ∧ predicate(password)
 *        - on rejection, the error is a `ValidationError`
 *        - on rejection, `user.create` is never invoked (Req 2.3,
 *          2.4, 2.5, 5.3, 5.4: "SHALL NOT create any user record")
 *        - on rejection, no row is mutated (`user.update` /
 *          `user.delete*` also untouched)
 *
 * Iteration count is `numRuns: 100`, the minimum the design's testing
 * strategy requires for property suites. Each iteration is essentially
 * a synchronous validation pass plus a single stubbed insert, so the
 * suite finishes well within the `property` project's 30-second budget.
 */
import fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Role } from '@shared/domain/enums';

import { ValidationError } from '../ipc/errors';
import * as passwordModule from '../security/password';
import { clearSession, getSession as readSession } from '../security/session';

import {
  AuthService,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
} from './auth.service';

/* ------------------------------------------------------------------ */
/* Prisma fixture                                                      */
/* ------------------------------------------------------------------ */

type UserRow = {
  id: string;
  username: string;
  password_hash: string;
  role: 'OWNER' | 'STAFF';
  active: boolean;
};

interface FixtureClient {
  user: {
    count: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
    deleteMany: ReturnType<typeof vi.fn>;
    updateMany: ReturnType<typeof vi.fn>;
    findUnique: ReturnType<typeof vi.fn>;
  };
  $transaction: ReturnType<typeof vi.fn>;
}

/**
 * Build a fresh in-memory PrismaClient stand-in for each property
 * iteration. The store starts empty so `createInitialOwner` is never
 * blocked by the "an Owner already exists" guard (that branch is
 * Property 18 / unit-test territory).
 *
 * We track every mutation method the service might touch on `user` so
 * the property's "no user row is created or modified" assertion is
 * total — not just "create was not called".
 */
function makeClient(): { client: FixtureClient; rows: UserRow[] } {
  const rows: UserRow[] = [];
  const client: FixtureClient = {
    user: {
      count: vi.fn(async ({ where }: { where?: { role?: string } }) => {
        if (where?.role) {
          return rows.filter((r) => r.role === where.role).length;
        }
        return rows.length;
      }),
      create: vi.fn(
        async ({ data }: { data: Omit<UserRow, 'id'> }) => {
          const row: UserRow = { id: `u_${rows.length + 1}`, ...data };
          rows.push(row);
          return { id: row.id, username: row.username, role: row.role };
        },
      ),
      update: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
      updateMany: vi.fn(),
      findUnique: vi.fn(),
    },
    $transaction: vi.fn(async (cb: (tx: FixtureClient) => Promise<unknown>) => {
      return cb(client);
    }),
  };
  return { client, rows };
}

/* ------------------------------------------------------------------ */
/* Reference predicates                                                */
/* ------------------------------------------------------------------ */

/**
 * Reference encoding of the username rule (Req 2.4, 5.3). The property
 * says the validation outcome is determined "exclusively by" trimmed
 * length in `[USERNAME_MIN_LENGTH, USERNAME_MAX_LENGTH]` and
 * non-whitespace presence. The non-whitespace presence clause is
 * implied by `trim().length >= 3` so a single length comparison is
 * sufficient.
 */
function usernameAccepts(s: string): boolean {
  const t = s.trim();
  return t.length >= USERNAME_MIN_LENGTH && t.length <= USERNAME_MAX_LENGTH;
}

/**
 * Reference encoding of the password rule (Req 2.5, 5.4). Passwords are
 * not trimmed — leading/trailing whitespace is a valid character in a
 * passphrase (Req 3.1).
 */
function passwordAccepts(s: string): boolean {
  return s.length >= PASSWORD_MIN_LENGTH && s.length <= PASSWORD_MAX_LENGTH;
}

/* ------------------------------------------------------------------ */
/* Lifecycle                                                           */
/* ------------------------------------------------------------------ */

beforeEach(() => {
  clearSession();
  // Stub argon2 — Property 24 already covers hashing semantics. Here we
  // only care that validation rejects/accepts the input; running argon2
  // 100 times would inflate wall-clock time without improving coverage.
  vi.spyOn(passwordModule, 'hashPassword').mockResolvedValue(
    '$argon2id$v=19$stub',
  );
});

afterEach(() => {
  clearSession();
  vi.restoreAllMocks();
});

/* ------------------------------------------------------------------ */
/* Property 22                                                         */
/* ------------------------------------------------------------------ */

describe('Property 22: Username/password validation totality', () => {
  it(
    'createInitialOwner outcome is determined exclusively by trimmed-username and password length rules; rejection persists no user row',
    async () => {
      await fc.assert(
        fc.asyncProperty(
          // Username generator spans 0..64 characters so it crosses both
          // length boundaries (3, 32) and includes whitespace-only and
          // empty strings. fast-check's shrinker can land on the
          // smallest counter-example — typically a single space or a
          // 2-character string — without us needing custom shrinkers.
          fc.string({ minLength: 0, maxLength: 64 }),
          // Password generator spans 0..256 to cross the 8 and 128
          // bounds with margin. We intentionally do NOT filter NULs:
          // the validation rule is total over `string`, and argon2 is
          // stubbed so platform NUL handling cannot bite this test.
          fc.string({ minLength: 0, maxLength: 256 }),
          async (rawUsername, password) => {
            const { client, rows } = makeClient();
            const svc = new AuthService(client as never);

            const expectAccept =
              usernameAccepts(rawUsername) && passwordAccepts(password);

            try {
              const result = await svc.createInitialOwner({
                username: rawUsername,
                password,
              });

              // Acceptance branch ----------------------------------
              // Property says: if both predicates pass, the call MUST
              // accept and create exactly one user. If we reach here
              // but the predicates would have rejected the input, the
              // rule encoded in the service drifts from the rule
              // stated in the property — counter-example.
              if (!expectAccept) return false;

              if (rows.length !== 1) return false;
              const persisted = rows[0]!;
              if (persisted.role !== Role.OWNER) return false;
              if (persisted.active !== true) return false;
              // Username is trimmed before persistence (Req 2.2) — the
              // returned shape exposes the canonical form.
              if (result.user.username !== rawUsername.trim()) return false;
              if (result.user.role !== Role.OWNER) return false;
              // Plaintext never persists (Req 3.7). Hashing is stubbed
              // here, but we still pin "stored value !== plaintext"
              // because Property 22 explicitly says the outcome of a
              // valid input is a created row — so the row must be
              // sane, not just present.
              if (persisted.password_hash === password) return false;
              return true;
            } catch (err) {
              // Rejection branch -----------------------------------
              // Property says: if either predicate fails, the call
              // MUST reject with VALIDATION and create / modify zero
              // user rows.
              if (expectAccept) return false;
              if (!(err instanceof ValidationError)) return false;
              if (err.code !== 'VALIDATION') return false;

              // No row was created or modified.
              if (rows.length !== 0) return false;
              if (client.user.create.mock.calls.length !== 0) return false;
              if (client.user.update.mock.calls.length !== 0) return false;
              if (client.user.delete.mock.calls.length !== 0) return false;
              if (client.user.deleteMany.mock.calls.length !== 0) return false;
              if (client.user.updateMany.mock.calls.length !== 0) return false;

              // Field hint must match the failing rule so the renderer
              // can surface the inline error (Req 27.6, 27.7).
              if (!usernameAccepts(rawUsername)) {
                if (err.field !== 'username') return false;
              } else {
                // Username passed → password must have failed.
                if (err.field !== 'password') return false;
              }

              // Rejection MUST NOT establish a session (Req 2.7
              // already says successful creation does not auto-login;
              // a fortiori a failed creation must not).
              if (readSession() !== null) return false;
              return true;
            }
          },
        ),
        { numRuns: 100 },
      );
    },
    30_000,
  );

  /**
   * Boundary-explicit cases. fast-check rarely lands on exact-length
   * boundary inputs in 100 random runs (e.g. trim().length === 32 or
   * password.length === 128 require precise lengths), so we walk the
   * four critical boundaries directly. A regression that off-by-ones
   * the comparison from `<= MAX` to `< MAX` would survive the random
   * property but fail here.
   */
  it('exact-boundary cases match the predicate (3, 32 trimmed username; 8, 128 password)', async () => {
    const cases: Array<{
      username: string;
      password: string;
      shouldAccept: boolean;
      label: string;
    }> = [
      // username trim length boundary
      { username: 'a'.repeat(2), password: 'p'.repeat(8), shouldAccept: false, label: 'username 2 < min' },
      { username: 'a'.repeat(3), password: 'p'.repeat(8), shouldAccept: true, label: 'username 3 == min' },
      { username: 'a'.repeat(32), password: 'p'.repeat(8), shouldAccept: true, label: 'username 32 == max' },
      { username: 'a'.repeat(33), password: 'p'.repeat(8), shouldAccept: false, label: 'username 33 > max' },
      // password length boundary
      { username: 'owner', password: 'p'.repeat(7), shouldAccept: false, label: 'password 7 < min' },
      { username: 'owner', password: 'p'.repeat(8), shouldAccept: true, label: 'password 8 == min' },
      { username: 'owner', password: 'p'.repeat(128), shouldAccept: true, label: 'password 128 == max' },
      { username: 'owner', password: 'p'.repeat(129), shouldAccept: false, label: 'password 129 > max' },
      // whitespace cases (Req 2.3)
      { username: '   ', password: 'p'.repeat(8), shouldAccept: false, label: 'username whitespace-only' },
      { username: '', password: 'p'.repeat(8), shouldAccept: false, label: 'username empty' },
      // trimming brings a 35-char input down to 31, which is valid
      { username: '  ' + 'a'.repeat(31) + '  ', password: 'p'.repeat(8), shouldAccept: true, label: 'username 31 after trim' },
    ];

    for (const c of cases) {
      const { client, rows } = makeClient();
      const svc = new AuthService(client as never);
      if (c.shouldAccept) {
        const result = await svc.createInitialOwner({
          username: c.username,
          password: c.password,
        });
        expect(result.user.username, c.label).toBe(c.username.trim());
        expect(rows.length, c.label).toBe(1);
      } else {
        await expect(
          svc.createInitialOwner({
            username: c.username,
            password: c.password,
          }),
          c.label,
        ).rejects.toBeInstanceOf(ValidationError);
        expect(rows.length, c.label).toBe(0);
        expect(client.user.create.mock.calls.length, c.label).toBe(0);
      }
    }
  });
});
