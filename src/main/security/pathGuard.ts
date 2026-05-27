/**
 * Path-traversal guard.
 *
 * Several services (Menu_Service in Phase 3, Settings_Service in
 * Phase 9, Database_Service backups in Phase 10) need to write or
 * resolve files under the Electron `userData` directory. This module
 * is the single funnel that:
 *
 *   - rejects any candidate path whose **resolved** form (after
 *     `path.resolve` and after symlink resolution when the parent
 *     exists) escapes the root directory; and
 *   - normalises the accepted path to a forward-slash relative form
 *     suitable for persisting in the database (Req 6.9 stores a
 *     relative path; Req 23.6 forbids any value that would resolve
 *     outside `userData`).
 *
 * The requirement (design §Property 25 — "Path-Traversal Protection")
 * is `path.resolve(root, p)` (after symlink resolution where
 * applicable) starts with `root + path.sep`. We implement that exactly,
 * so the same helper backs both the menu image upload and the QRIS
 * image setting.
 *
 * Symlink semantics:
 * --------------------------------------------------------------------
 * Resolving symlinks of a path that does not yet exist (the common
 * case for an image we're about to write) throws `ENOENT`. We walk up
 * the path until the first ancestor that exists, resolve symlinks on
 * that ancestor, then re-attach the missing tail. This catches the
 * "symlinked images directory pointing outside userData" attack while
 * still allowing the first-time upload case.
 *
 * @see design.md §Property 25 — Path-Traversal Protection
 * @see Requirements 6.9, 23.6
 */
import fs from 'node:fs';
import path from 'node:path';

import { IoError } from '../ipc/errors';

/**
 * Result of a successful guard: both the absolute path inside the root
 * and the relative path that should be persisted (forward-slash form
 * so it survives Windows ↔ POSIX round-trips).
 */
export interface GuardedPath {
  /** Absolute path inside `root`, with symlinks resolved where possible. */
  absolutePath: string;
  /** Relative path under `root`, forward-slash separated. */
  relativePath: string;
}

/**
 * Resolve symlinks on the closest existing ancestor of `target` and
 * re-attach the missing tail. Returns `target` unchanged when no
 * ancestor exists (which only happens when the root itself is missing
 * — a higher-level error caught by `mkdirSync({recursive:true})`).
 */
function realpathOfClosestExistingAncestor(target: string): string {
  let cursor = target;
  const tail: string[] = [];
  // Ascend until either we hit an existing ancestor or we run out of
  // path. `path.dirname('/')` is `/` and `path.dirname('C:\\')` is
  // `C:\\`, so the loop terminates either way.
  for (;;) {
    if (fs.existsSync(cursor)) {
      let real: string;
      try {
        real = fs.realpathSync(cursor);
      } catch {
        // Race: the file disappeared between existsSync and realpathSync.
        // Fall back to the lexical path for this segment.
        real = cursor;
      }
      return tail.length === 0 ? real : path.join(real, ...tail.reverse());
    }
    const parent = path.dirname(cursor);
    if (parent === cursor) {
      // Reached the filesystem root — nothing on this path exists.
      return target;
    }
    tail.push(path.basename(cursor));
    cursor = parent;
  }
}

/**
 * Verify that `candidate` resolves inside `root`. Throws `IoError`
 * when it does not. Returns the absolute and relative forms of the
 * accepted path.
 *
 * `candidate` may be either:
 *   - an absolute path that is already inside `root` (used when the
 *     service has already chosen a target directory under `root`); or
 *   - a relative path, which is interpreted relative to `root`.
 *
 * The check is the one from design §Property 25:
 *
 *   resolved = realpath(path.resolve(root, candidate))
 *   accept iff resolved === root  ||  resolved.startsWith(root + sep)
 *
 * `realpath` semantics for missing files are described in the file
 * docstring above.
 */
export function ensureInsideRoot(
  root: string,
  candidate: string,
): GuardedPath {
  if (typeof candidate !== 'string' || candidate.length === 0) {
    throw new IoError('Invalid file path');
  }

  // `path.resolve(root, candidate)` normalises `..` and absolute
  // components per Node.js semantics. If `candidate` is itself
  // absolute, the result is `path.resolve(candidate)` and `root` is
  // ignored — that is exactly the case we need to police.
  const lexical = path.resolve(root, candidate);

  // Resolve symlinks on the closest existing ancestor so a malicious
  // symlink pointing outside `root` is caught even when the final
  // component does not yet exist.
  const realRoot = fs.existsSync(root)
    ? safeRealpathSync(root)
    : root;
  const realCandidate = realpathOfClosestExistingAncestor(lexical);

  // Match: `realCandidate` either equals the root (rare; a service
  // might pass `''` to mean "the root itself" — we still reject it
  // below as not a file path) or is strictly inside it.
  const sep = path.sep;
  const rootWithSep = realRoot.endsWith(sep) ? realRoot : realRoot + sep;
  if (
    realCandidate !== realRoot &&
    !realCandidate.startsWith(rootWithSep)
  ) {
    throw new IoError('Path escapes the application data directory');
  }

  // Reject the root itself — services always need a file or a
  // sub-path, never the root directory itself.
  if (realCandidate === realRoot) {
    throw new IoError('Path must point to a file inside the application data directory');
  }

  const relative = path
    .relative(realRoot, realCandidate)
    .split(path.sep)
    .join('/');

  return {
    absolutePath: realCandidate,
    relativePath: relative,
  };
}

/** `fs.realpathSync` that swallows `ENOENT` and falls back to lexical. */
function safeRealpathSync(target: string): string {
  try {
    return fs.realpathSync(target);
  } catch {
    return target;
  }
}

/** Allowed image MIME types for menu image uploads (Req 6.9, 6.10). */
export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png'] as const;
export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

/** Maximum image size in bytes (5 MB, Req 6.9, 6.10). */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/**
 * Magic-number sniff for JPEG/PNG so a renderer cannot lie about the
 * MIME type to bypass the format check (Req 6.10). The first 8 bytes
 * are enough for both:
 *
 *   - JPEG  starts with `FF D8 FF`
 *   - PNG   starts with `89 50 4E 47 0D 0A 1A 0A`
 *
 * Returns the MIME type when the bytes match exactly one of the
 * allowed signatures; returns `undefined` otherwise.
 */
export function sniffImageMimeType(
  bytes: Uint8Array,
): AllowedImageMimeType | undefined {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  return undefined;
}

/** File extension for the given allowed MIME type. */
export function extensionForMimeType(mime: AllowedImageMimeType): string {
  return mime === 'image/jpeg' ? '.jpg' : '.png';
}
