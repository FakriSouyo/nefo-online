/**
 * Password hashing wrapper around argon2id (design §Password Hashing,
 * Req 3.7).
 *
 * The application persists only salted hashes (`User.password_hash` in
 * `prisma/schema.prisma`); plaintext passwords never leave this module.
 * Hashes are produced with the parameters from design §Password
 * Hashing — `argon2id`, `memoryCost = 2^16`, `timeCost = 3`,
 * `parallelism = 1` — and the encoded `$argon2id$…` format carries those
 * parameters inline so future tuning is non-destructive.
 *
 * Argon2 also salts every hash internally, so two calls to `hashPassword`
 * for the same password produce different hashes (Property 24 — every
 * persisted hash differs from the plaintext password).
 *
 * This module is deliberately tiny: it exists so `Auth_Service` and
 * `Staff_Management_Service` (Phase 2) can hash and verify passwords
 * without depending on `argon2` directly. That keeps the option open of
 * swapping the hash backend without touching service code.
 */
import argon2 from 'argon2';

/**
 * Argon2 parameters from design §Password Hashing. These are baked into
 * the encoded hash output so a stored hash remains valid even if the
 * defaults change in the future.
 */
const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  /** 2^16 KiB ≈ 64 MiB. */
  memoryCost: 2 ** 16,
  timeCost: 3,
  parallelism: 1,
} as const;

/**
 * Hash a plaintext password and return the encoded `$argon2id$…` string
 * to persist in `User.password_hash`. The promise resolves with the
 * encoded form; it is safe to discard `password` immediately after the
 * call (this module never retains it).
 */
export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, ARGON2_OPTIONS);
}

/**
 * Verify a plaintext password against a previously-encoded argon2 hash.
 * Returns `true` on match, `false` otherwise. Any malformed hash or
 * underlying argon2 failure resolves to `false` so callers can surface a
 * generic "Invalid username or password" message without leaking detail
 * (Req 3.3, 3.4).
 */
export async function verifyPassword(
  hash: string,
  password: string,
): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}
