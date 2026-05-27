/**
 * Unit tests for `validateCategoryForm`.
 *
 * Mirrors the rules enforced by `Category_Service` (Req 6.1, 6.2) and
 * the inline-error UX from `CategoryPage` (Req 27.6, 27.7). These run
 * in the unit suite without a renderer environment because the
 * validator is a pure function.
 */
import { describe, expect, it } from 'vitest';

import {
  CATEGORY_NAME_MAX_LENGTH,
  validateCategoryForm,
} from './category.validation';

describe('validateCategoryForm', () => {
  it('accepts a valid name with no sort order', () => {
    expect(validateCategoryForm({ name: 'Coffee', sortOrder: '' })).toEqual({});
  });

  it('accepts a valid name with a non-negative integer sort order', () => {
    expect(validateCategoryForm({ name: 'Coffee', sortOrder: '3' })).toEqual(
      {},
    );
    expect(validateCategoryForm({ name: 'Coffee', sortOrder: '0' })).toEqual(
      {},
    );
  });

  it('trims whitespace before checking length', () => {
    // Name with surrounding whitespace under 50 chars is accepted.
    expect(
      validateCategoryForm({ name: '  Coffee  ', sortOrder: '' }),
    ).toEqual({});
    // Whitespace-only name is rejected as required.
    expect(validateCategoryForm({ name: '   ', sortOrder: '' })).toEqual({
      name: 'This field is required',
    });
  });

  it('rejects an empty name (Req 27.6)', () => {
    expect(validateCategoryForm({ name: '', sortOrder: '' })).toEqual({
      name: 'This field is required',
    });
  });

  it('rejects a name longer than 50 characters after trimming', () => {
    const long = 'x'.repeat(CATEGORY_NAME_MAX_LENGTH + 1);
    expect(validateCategoryForm({ name: long, sortOrder: '' })).toEqual({
      name: `Name must be ${CATEGORY_NAME_MAX_LENGTH} characters or fewer`,
    });
  });

  it('accepts a name of exactly 50 characters', () => {
    const exact = 'x'.repeat(CATEGORY_NAME_MAX_LENGTH);
    expect(validateCategoryForm({ name: exact, sortOrder: '' })).toEqual({});
  });

  it('rejects a non-integer sort order', () => {
    expect(validateCategoryForm({ name: 'Coffee', sortOrder: '1.5' })).toEqual(
      { sortOrder: 'Sort order must be a non-negative integer' },
    );
  });

  it('rejects a negative sort order', () => {
    expect(validateCategoryForm({ name: 'Coffee', sortOrder: '-1' })).toEqual({
      sortOrder: 'Sort order must be a non-negative integer',
    });
  });

  it('rejects a non-numeric sort order', () => {
    expect(validateCategoryForm({ name: 'Coffee', sortOrder: 'abc' })).toEqual(
      { sortOrder: 'Sort order must be a non-negative integer' },
    );
  });

  it('reports both errors when both fields fail', () => {
    expect(validateCategoryForm({ name: '', sortOrder: '-1' })).toEqual({
      name: 'This field is required',
      sortOrder: 'Sort order must be a non-negative integer',
    });
  });

  it('treats whitespace-only sort order as no sort order', () => {
    // Whitespace-only sortOrder is treated the same as omitted.
    expect(
      validateCategoryForm({ name: 'Coffee', sortOrder: '   ' }),
    ).toEqual({});
  });
});
