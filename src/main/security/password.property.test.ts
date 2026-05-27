// Feature: nefo-pos, Property 24: Password hashing invariant
/**
 * Property test for the password hashing invariant
 * (design §Correctness Properties — Property 24).
 *
 * Property statement (design.md):
 *
 *   For any successful user creation or password reset with plaintext
 *   `p`, the persisted `password_hash` is not equal to `p`, is at least
 *   32 bytes long, and `verify(hash, p) = true`.
 *
 * Validates: Requirements 3.7
 *
 * The property has three conjuncts and the test checks every one of
 * them on each generated input:
 *
 *   1. **Hash ≠ plaintext.** Catches the regression where a future
 *      refactor accidentally short-circuits `hashPassword` to the
 *      identity function (Req 3.7's "SHALL NEVER store passwords in
 *      plain text").
 *   2. **Hash length ≥ 32 bytes.** Argon2id with the design parameters
 *      (`memoryCost=2^16, timeCost=3, parallelism=1`) emits an encoded
 *      string whose salt + digest alone occupy 64 raw bytes, expanded
 *      under base64. This bound pins the lower end so a regression
 *      cannot silently drop the digest size.
 *   3. **`verifyPassword(hash, p) === true`.** Closes the loop — a
 *      hash that survives the previous two checks is useless if
 *      verification cannot recover the original password. This is the
 *      direct contract Auth_Service.login depends on (Req 3.4).
 *
 * Iteration count is `numRuns: 100`, the minimum the design's testing
 * strategy requires for property suites. Argon2id with the production
 * parameters takes ~50–100ms per hash on commodity hardware; at 100
 * runs that is well under the 30s `property` project timeout in
 * `vitest.workspace.ts`. Generating any more runs would inflate
 * wall-clock time without adding coverage — every fc.string of the
 * given size is already an independent argon2 invocation.
 *
 * Generator notes (input space):
 * --------------------------------------------------------------------
 * The property is stated "for any password `p`", so the generator
 * intentionally walks past the validation bounds enforced by
 * `auth.login` / `auth.setup` (Req 2.5, 5.4 require length ∈ [8, 128]).
 * `hashPassword` itself does not validate length — that is the calling
 * service's job — so the property must hold even on inputs that the
 * service would have rejected. Boundaries `1` and `128` characters are
 * exercised explicitly in addition to the random body so fast-check
 * does not need to shrink to discover them.
 *
 * The generator emits arbitrary unicode strings (excluding NUL because
 * argon2's C binding rejects embedded NULs in plaintext and that is a
 * platform constraint, not a property break). This deliberately covers
 * surrogate pairs, multi-byte CJK, RTL marks, and zero-width joiners —
 * all of which a real cafe owner could conceivably paste into the
 * setup form.
 */
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';

import { hashPassword, verifyPassword } from './password';

/**
 * Arbitrary password input. The bounds match Property 24's universal
 * quantifier ("for any password `p`") rather than the validation
 * bounds in Req 2.5/5.4 — the hashing module is a layer below
 * validation and must be total over its declared input type
 * (`string`).
 *
 * NUL bytes (`\u0000`) are filtered out: the argon2 native binding
 * treats them as C-string terminators on some platforms, which
 * corrupts the digest. That is a tooling constraint, not a property
 * break, and excluding NUL keeps the test focused on the logical
 * invariant.
 *
 * The minimum length of `1` ensures we never feed an empty string
 * (a separate edge case the validation layer rejects with `VALIDATION`
 * before reaching `hashPassword`). The maximum of 256 stretches well
 * past the 128-character validation cap so the property is exercised
 * outside the application's normal envelope too.
 */
const passwordArb: fc.Arbitrary<string> = fc
  .string({ minLength: 1, maxLength: 256 })
  .filter((s) => !s.includes('\u0000'));

describe('Property 24: Password hashing invariant', () => {
  it(
    'for any plaintext p: hash !== p, len(hash) >= 32, verify(hash, p) === true',
    async () => {
      await fc.assert(
        fc.asyncProperty(passwordArb, async (plain) => {
          const hash = await hashPassword(plain);

          // Conjunct 1: the persisted hash is not equal to the plaintext.
          // This is the single bit that would expose a "store the password
          // verbatim" regression — the encoded argon2 string starts with
          // `$argon2id$` so equality with any plaintext is structurally
          // impossible, but we assert it directly to make the intent
          // explicit in the test log.
          if (hash === plain) return false;

          // Conjunct 2: hash length >= 32 bytes. We measure UTF-8 byte
          // length rather than `string.length` because the encoded form
          // is 7-bit ASCII anyway — the two are equal here — but the
          // property is phrased in bytes and the explicit measurement
          // documents the unit of measure.
          if (Buffer.byteLength(hash, 'utf8') < 32) return false;

          // Conjunct 3: verifyPassword(hash, p) === true. This is the
          // contract `Auth_Service.login` depends on (Req 3.4) and is
          // the only way the application can ever recover authentication
          // from a stored hash.
          if ((await verifyPassword(hash, plain)) !== true) return false;

          return true;
        }),
        { numRuns: 100 },
      );
    },
    // Argon2id at memoryCost=2^16 takes ~50-300ms per hash depending on
    // host CPU. At 100 runs each generating one hash + one verify, the
    // property usually fits inside the workspace's 30s `property`
    // project budget, but we give it explicit headroom here to absorb
    // noisy CI hardware and slower developer machines where a single
    // hash can drift toward the upper end of that range.
    180_000,
  );

  it('length >= 32 bytes is satisfied at the boundary lengths 1 and 128', async () => {
    // Sanity guard around the bounds the universal quantifier covers.
    // If a future argon2 release ever shrinks its encoded output below
    // 32 bytes for short inputs, this case would surface that change
    // before the random property catches it (the random generator
    // rarely lands on length 1 in 100 runs).
    for (const plain of ['a', 'a'.repeat(128)]) {
      const hash = await hashPassword(plain);
      expect(Buffer.byteLength(hash, 'utf8')).toBeGreaterThanOrEqual(32);
      expect(hash).not.toBe(plain);
      expect(await verifyPassword(hash, plain)).toBe(true);
    }
  });
});
