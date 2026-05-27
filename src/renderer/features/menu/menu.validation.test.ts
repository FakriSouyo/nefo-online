/**
 * Unit tests for `validateMenuForm` and `validateMenuImageFile`.
 *
 * Mirrors the rules enforced by `Menu_Service` and the Zod schema in
 * `src/main/ipc/schemas.ts` (Req 6.3, 6.4, 6.5, 6.9, 6.10) and the
 * inline-error UX from `MenuPage` (Req 27.6, 27.7). Pure functions, so
 * these run in the unit suite without a renderer environment.
 */
import { describe, expect, it } from 'vitest';

import {
  MENU_IMAGE_MAX_BYTES,
  MENU_NAME_MAX_LENGTH,
  validateMenuForm,
  validateMenuImageFile,
} from './menu.validation';

/* ------------------------------------------------------------------ */
/* validateMenuForm                                                    */
/* ------------------------------------------------------------------ */

describe('validateMenuForm', () => {
  const baseValid = { name: 'Latte', price: '15000', categoryId: 'cat-1' };

  it('accepts a fully valid form', () => {
    expect(validateMenuForm(baseValid)).toEqual({});
  });

  it('accepts a price of 0', () => {
    expect(validateMenuForm({ ...baseValid, price: '0' })).toEqual({});
  });

  it('accepts the maximum price 999999999.99', () => {
    expect(
      validateMenuForm({ ...baseValid, price: '999999999.99' }),
    ).toEqual({});
  });

  it('rejects a missing name (Req 27.6)', () => {
    expect(validateMenuForm({ ...baseValid, name: '' })).toEqual({
      name: 'This field is required',
    });
  });

  it('rejects whitespace-only name', () => {
    expect(validateMenuForm({ ...baseValid, name: '   ' })).toEqual({
      name: 'This field is required',
    });
  });

  it('rejects names longer than 80 characters after trimming', () => {
    const long = 'x'.repeat(MENU_NAME_MAX_LENGTH + 1);
    expect(validateMenuForm({ ...baseValid, name: long })).toEqual({
      name: `Name must be ${MENU_NAME_MAX_LENGTH} characters or fewer`,
    });
  });

  it('rejects a missing price', () => {
    expect(validateMenuForm({ ...baseValid, price: '' })).toEqual({
      price: 'This field is required',
    });
  });

  it('rejects a non-numeric price', () => {
    expect(validateMenuForm({ ...baseValid, price: 'abc' })).toEqual({
      price: 'Price must be between 0 and 999,999,999.99',
    });
  });

  it('rejects a negative price', () => {
    expect(validateMenuForm({ ...baseValid, price: '-1' })).toEqual({
      price: 'Price must be between 0 and 999,999,999.99',
    });
  });

  it('rejects a price with three fractional digits', () => {
    expect(validateMenuForm({ ...baseValid, price: '1.234' })).toEqual({
      price: 'Price must be between 0 and 999,999,999.99',
    });
  });

  it('rejects a price with a leading zero', () => {
    expect(validateMenuForm({ ...baseValid, price: '01' })).toEqual({
      price: 'Price must be between 0 and 999,999,999.99',
    });
  });

  it('rejects a price exceeding 999999999.99', () => {
    expect(
      validateMenuForm({ ...baseValid, price: '1000000000' }),
    ).toEqual({ price: 'Price must be between 0 and 999,999,999.99' });
    expect(
      validateMenuForm({ ...baseValid, price: '999999999.999' }),
    ).toEqual({ price: 'Price must be between 0 and 999,999,999.99' });
  });

  it('rejects a missing categoryId', () => {
    expect(validateMenuForm({ ...baseValid, categoryId: '' })).toEqual({
      categoryId: 'This field is required',
    });
  });

  it('reports every failed field at once (Req 27.6)', () => {
    expect(
      validateMenuForm({ name: '', price: '', categoryId: '' }),
    ).toEqual({
      name: 'This field is required',
      price: 'This field is required',
      categoryId: 'This field is required',
    });
  });
});

/* ------------------------------------------------------------------ */
/* validateMenuImageFile                                               */
/* ------------------------------------------------------------------ */

/**
 * Synthetic `File` factory that accepts an explicit `size` so we can
 * test the upper bound without allocating 5 MB of memory.
 *
 * The `size` getter override is required because constructing a real
 * `File` larger than the host's allocation budget would slow the test
 * suite. Setting the size by `Object.defineProperty` matches what the
 * browser actually exposes for an upload.
 */
function makeFakeFile({
  type,
  size,
  name = 'image',
}: {
  type: string;
  size: number;
  name?: string;
}): File {
  // Use a single zero-length blob and override `size`. `File` extends
  // `Blob`, and `size` is a read-only property — defineProperty bypasses.
  const file = new File([new Uint8Array(0)], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

describe('validateMenuImageFile', () => {
  it('accepts a JPEG under the size cap', () => {
    const file = makeFakeFile({
      type: 'image/jpeg',
      size: 1024,
      name: 'a.jpg',
    });
    expect(validateMenuImageFile(file)).toBeUndefined();
  });

  it('accepts a PNG under the size cap', () => {
    const file = makeFakeFile({
      type: 'image/png',
      size: 1024,
      name: 'a.png',
    });
    expect(validateMenuImageFile(file)).toBeUndefined();
  });

  it('accepts a file at exactly the 5 MB cap', () => {
    const file = makeFakeFile({
      type: 'image/png',
      size: MENU_IMAGE_MAX_BYTES,
      name: 'big.png',
    });
    expect(validateMenuImageFile(file)).toBeUndefined();
  });

  it('rejects a file just over 5 MB (Req 6.10)', () => {
    const file = makeFakeFile({
      type: 'image/png',
      size: MENU_IMAGE_MAX_BYTES + 1,
      name: 'too-big.png',
    });
    expect(validateMenuImageFile(file)).toBe('Invalid image format or size');
  });

  it('rejects a non-image MIME type (Req 6.10)', () => {
    const file = makeFakeFile({
      type: 'image/gif',
      size: 1024,
      name: 'a.gif',
    });
    expect(validateMenuImageFile(file)).toBe('Invalid image format or size');
  });

  it('rejects a file with no MIME type', () => {
    const file = makeFakeFile({ type: '', size: 1024, name: 'unknown' });
    expect(validateMenuImageFile(file)).toBe('Invalid image format or size');
  });
});
