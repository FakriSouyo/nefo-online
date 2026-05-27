/**
 * Unit tests: pathGuard.
 *
 * Covers the path-traversal guard behaviours required by Req 6.9 and
 * Req 23.6 (design §Property 25):
 *
 *   - Acceptance of a relative path under the root.
 *   - Acceptance of an absolute path that is already under the root.
 *   - Rejection of `..` traversal.
 *   - Rejection of an absolute path outside the root.
 *   - Rejection of a path that resolves through a symlink to outside
 *     the root. (Skipped on platforms without symlink permission.)
 *   - Rejection of empty / non-string inputs.
 *   - Magic-number sniffing for JPEG / PNG.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  ensureInsideRoot,
  extensionForMimeType,
  MAX_IMAGE_BYTES,
  sniffImageMimeType,
} from './pathGuard';
import { IoError } from '../ipc/errors';

let root: string;

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'nefo-pathguard-'));
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

describe('ensureInsideRoot', () => {
  it('accepts a relative path under the root', () => {
    const result = ensureInsideRoot(root, 'images/menu/cake.png');
    expect(result.absolutePath).toBe(
      path.join(root, 'images', 'menu', 'cake.png'),
    );
    expect(result.relativePath).toBe('images/menu/cake.png');
  });

  it('accepts an absolute path that is already inside the root', () => {
    const target = path.join(root, 'sub', 'file.txt');
    const result = ensureInsideRoot(root, target);
    expect(result.absolutePath).toBe(target);
    expect(result.relativePath).toBe('sub/file.txt');
  });

  it('rejects a `..` traversal attempt', () => {
    expect(() =>
      ensureInsideRoot(root, '../escaped.txt'),
    ).toThrow(IoError);
    expect(() =>
      ensureInsideRoot(root, 'images/../../escaped.txt'),
    ).toThrow(IoError);
  });

  it('rejects an absolute path outside the root', () => {
    const outside = path.join(os.tmpdir(), 'unsafe.txt');
    expect(() => ensureInsideRoot(root, outside)).toThrow(IoError);
  });

  it('rejects an empty or non-string path', () => {
    expect(() => ensureInsideRoot(root, '')).toThrow(IoError);
    // @ts-expect-error — runtime rejection of bad type.
    expect(() => ensureInsideRoot(root, undefined)).toThrow(IoError);
    // @ts-expect-error — runtime rejection of bad type.
    expect(() => ensureInsideRoot(root, null)).toThrow(IoError);
  });

  it('rejects the root itself', () => {
    expect(() => ensureInsideRoot(root, root)).toThrow(IoError);
  });

  it('rejects a path that resolves through a symlink to outside the root', () => {
    // Create a directory outside the root and symlink to it from
    // inside. Skipping on platforms where symlinks need elevated
    // privileges.
    const outsideDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nefo-evil-'));
    try {
      const insideLink = path.join(root, 'evil');
      try {
        fs.symlinkSync(outsideDir, insideLink, 'dir');
      } catch {
        return; // platform doesn't allow symlinks for the test user
      }

      expect(() =>
        ensureInsideRoot(root, path.join(insideLink, 'pwned.txt')),
      ).toThrow(IoError);
    } finally {
      try {
        fs.unlinkSync(path.join(root, 'evil'));
      } catch {
        /* swallow */
      }
      fs.rmSync(outsideDir, { recursive: true, force: true });
    }
  });
});

describe('sniffImageMimeType', () => {
  it('detects JPEG bytes', () => {
    expect(sniffImageMimeType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(
      'image/jpeg',
    );
  });

  it('detects PNG bytes', () => {
    expect(
      sniffImageMimeType(
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]),
      ),
    ).toBe('image/png');
  });

  it('returns undefined for unknown bytes', () => {
    expect(
      sniffImageMimeType(new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0])),
    ).toBeUndefined();
  });

  it('returns undefined for short inputs', () => {
    expect(sniffImageMimeType(new Uint8Array([0xff, 0xd8]))).toBeUndefined();
  });
});

describe('extensionForMimeType', () => {
  it('returns .jpg for image/jpeg', () => {
    expect(extensionForMimeType('image/jpeg')).toBe('.jpg');
  });
  it('returns .png for image/png', () => {
    expect(extensionForMimeType('image/png')).toBe('.png');
  });
});

describe('constants', () => {
  it('caps image size at 5 MB', () => {
    expect(MAX_IMAGE_BYTES).toBe(5 * 1024 * 1024);
  });
});
