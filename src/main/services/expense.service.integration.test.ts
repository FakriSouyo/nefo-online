/**
 * Integration test: Expense_Service.
 *
 * Drives the service end-to-end against a real, on-disk SQLite
 * database under a temp directory. Covers the cases that unit tests
 * cannot exercise:
 *
 *   - `create` happy path + projection shape (Req 14.1)
 *   - `create` validation: category, amount range, date format,
 *     note bounds (Req 14.1, 14.2, 14.3, 14.4)
 *   - `update` patch semantics: single-field, multi-field, empty
 *     patch, note clearing, preserves id and created_at (Req 14.5)
 *   - `update` rejects unknown id with NotFound (Req 14.7)
 *   - `delete` happy path + NotFound for unknown id (Req 14.6, 14.7)
 *   - `list` ordering by `(date DESC, created_at DESC)` (Req 14.9)
 *   - `list` filters by date range and category with AND semantics
 *     (Req 14.9)
 *   - `list` returns empty list for empty table (Req 27.3)
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import { ExpenseCategory } from '@shared/domain/enums';

import { setUserDataOverride } from '../db/paths';
import { NotFoundError, ValidationError } from '../ipc/errors';

import { DatabaseService } from './database.service';
import { ExpenseService } from './expense.service';

/* ------------------------------------------------------------------ */
/* Shared bootstrap                                                    */
/* ------------------------------------------------------------------ */

let tempDir: string;
let dbService: DatabaseService;
let svc: ExpenseService;

beforeAll(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nefo-expense-'));
  setUserDataOverride(tempDir);
  delete process.env['DATABASE_URL'];

  dbService = new DatabaseService({
    schemaPath: path.resolve(process.cwd(), 'prisma', 'schema.prisma'),
  });
  await dbService.init();
  svc = new ExpenseService(dbService.getClient());
});

afterAll(async () => {
  await dbService.dispose();
  setUserDataOverride(undefined);
  delete process.env['DATABASE_URL'];
  fs.rmSync(tempDir, { recursive: true, force: true });
});

beforeEach(async () => {
  await dbService.getClient().expense.deleteMany({});
});

afterEach(async () => {
  await dbService.getClient().expense.deleteMany({});
});

/* ------------------------------------------------------------------ */
/* create                                                              */
/* ------------------------------------------------------------------ */

describe('ExpenseService.create', () => {
  it('persists an expense and returns the renderer projection', async () => {
    const { expense } = await svc.create({
      category: ExpenseCategory.INGREDIENTS,
      amount: '25000',
      date: '2025-05-10',
      note: 'rice 25kg',
    });

    expect(expense.category).toBe(ExpenseCategory.INGREDIENTS);
    expect(expense.amount).toBe('25000');
    expect(expense.date).toBe('2025-05-10');
    expect(expense.note).toBe('rice 25kg');
    expect(expense.id).toMatch(/^[a-z0-9]{8,}$/i);
    expect(typeof expense.createdAt).toBe('string');
    expect(typeof expense.updatedAt).toBe('string');
    expect(Number.isNaN(new Date(expense.createdAt).getTime())).toBe(false);
  });

  it('treats a missing note as null', async () => {
    const { expense } = await svc.create({
      category: ExpenseCategory.RENT,
      amount: '5000000',
      date: '2025-05-01',
    });
    expect(expense.note).toBeNull();
  });

  it('treats an explicit null note as null', async () => {
    const { expense } = await svc.create({
      category: ExpenseCategory.SALARY,
      amount: '3000000',
      date: '2025-05-25',
      note: null,
    });
    expect(expense.note).toBeNull();
  });

  it('treats a whitespace-only note as null', async () => {
    const { expense } = await svc.create({
      category: ExpenseCategory.OTHER,
      amount: '50000',
      date: '2025-06-01',
      note: '   ',
    });
    expect(expense.note).toBeNull();
  });

  it('preserves fractional amounts with up to two digits', async () => {
    const { expense } = await svc.create({
      category: ExpenseCategory.WATER,
      amount: '123.45',
      date: '2025-05-10',
    });
    expect(expense.amount).toBe('123.45');
  });

  it('serialises whole amounts without trailing zeros', async () => {
    const { expense } = await svc.create({
      category: ExpenseCategory.WATER,
      amount: '100',
      date: '2025-05-10',
    });
    expect(expense.amount).toBe('100');
  });

  it('rejects an unknown category with VALIDATION (Req 14.4)', async () => {
    await expect(
      svc.create({
        // Force the bad value through the type system to confirm the
        // service guards against a stale Zod schema or a direct call.
        category: 'NOT_A_CATEGORY' as unknown as ExpenseCategory,
        amount: '100',
        date: '2025-05-10',
      }),
    ).rejects.toMatchObject({
      code: 'VALIDATION',
      field: 'category',
    });
  });

  it('rejects amount equal to zero (Req 14.3)', async () => {
    await expect(
      svc.create({
        category: ExpenseCategory.OTHER,
        amount: '0',
        date: '2025-05-10',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      svc.create({
        category: ExpenseCategory.OTHER,
        amount: '0.00',
        date: '2025-05-10',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects amount above the upper bound (Req 14.3)', async () => {
    await expect(
      svc.create({
        category: ExpenseCategory.OTHER,
        amount: '1000000000',
        date: '2025-05-10',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('accepts amount at exactly the upper bound (Req 14.3)', async () => {
    const { expense } = await svc.create({
      category: ExpenseCategory.OTHER,
      amount: '999999999.99',
      date: '2025-05-10',
    });
    expect(expense.amount).toBe('999999999.99');
  });

  it('rejects malformed amount strings', async () => {
    for (const bad of ['', '-1', '1.234', 'abc', '1e2']) {
      await expect(
        svc.create({
          category: ExpenseCategory.OTHER,
          amount: bad,
          date: '2025-05-10',
        }),
      ).rejects.toBeInstanceOf(ValidationError);
    }
  });

  it('rejects malformed dates with VALIDATION (Req 14.1)', async () => {
    for (const bad of ['', 'not-a-date', '2025-5-1']) {
      await expect(
        svc.create({
          category: ExpenseCategory.OTHER,
          amount: '100',
          date: bad,
        }),
      ).rejects.toBeInstanceOf(ValidationError);
    }
  });

  it('rejects calendar-invalid dates such as 2025-02-30', async () => {
    await expect(
      svc.create({
        category: ExpenseCategory.OTHER,
        amount: '100',
        date: '2025-02-30',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      svc.create({
        category: ExpenseCategory.OTHER,
        amount: '100',
        date: '2025-13-01',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects a note longer than 500 characters (Req 14.1)', async () => {
    await expect(
      svc.create({
        category: ExpenseCategory.OTHER,
        amount: '100',
        date: '2025-05-10',
        note: 'x'.repeat(501),
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

/* ------------------------------------------------------------------ */
/* update                                                              */
/* ------------------------------------------------------------------ */

describe('ExpenseService.update', () => {
  it('updates a single field when only one is patched (Req 14.5)', async () => {
    const created = await svc.create({
      category: ExpenseCategory.INGREDIENTS,
      amount: '100',
      date: '2025-05-10',
      note: 'rice',
    });

    const { expense } = await svc.update({
      id: created.expense.id,
      patch: { amount: '150' },
    });

    expect(expense.id).toBe(created.expense.id);
    expect(expense.amount).toBe('150');
    expect(expense.category).toBe(ExpenseCategory.INGREDIENTS);
    expect(expense.date).toBe('2025-05-10');
    expect(expense.note).toBe('rice');
  });

  it('updates multiple fields atomically', async () => {
    const created = await svc.create({
      category: ExpenseCategory.INGREDIENTS,
      amount: '100',
      date: '2025-05-10',
    });

    const { expense } = await svc.update({
      id: created.expense.id,
      patch: {
        category: ExpenseCategory.SALARY,
        amount: '3000000',
        date: '2025-05-25',
        note: 'May payroll',
      },
    });

    expect(expense.category).toBe(ExpenseCategory.SALARY);
    expect(expense.amount).toBe('3000000');
    expect(expense.date).toBe('2025-05-25');
    expect(expense.note).toBe('May payroll');
  });

  it('preserves id and created_at across an update (Req 14.5)', async () => {
    const created = await svc.create({
      category: ExpenseCategory.WATER,
      amount: '100',
      date: '2025-05-10',
    });

    const { expense } = await svc.update({
      id: created.expense.id,
      patch: { amount: '200' },
    });

    expect(expense.id).toBe(created.expense.id);
    expect(expense.createdAt).toBe(created.expense.createdAt);
  });

  it('clears the note when patch.note is null', async () => {
    const created = await svc.create({
      category: ExpenseCategory.WATER,
      amount: '100',
      date: '2025-05-10',
      note: 'initial',
    });

    const { expense } = await svc.update({
      id: created.expense.id,
      patch: { note: null },
    });
    expect(expense.note).toBeNull();
  });

  it('returns the row unchanged when patch is empty', async () => {
    const created = await svc.create({
      category: ExpenseCategory.RENT,
      amount: '5000000',
      date: '2025-05-01',
      note: 'May rent',
    });
    const { expense } = await svc.update({
      id: created.expense.id,
      patch: {},
    });
    expect(expense.amount).toBe('5000000');
    expect(expense.category).toBe(ExpenseCategory.RENT);
    expect(expense.note).toBe('May rent');
  });

  it('throws NotFoundError for an unknown id (Req 14.7)', async () => {
    await expect(
      svc.update({
        id: 'does-not-exist',
        patch: { amount: '100' },
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('rejects out-of-range amount in patch with VALIDATION (Req 14.5)', async () => {
    const created = await svc.create({
      category: ExpenseCategory.WATER,
      amount: '100',
      date: '2025-05-10',
    });
    await expect(
      svc.update({
        id: created.expense.id,
        patch: { amount: '0' },
      }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      svc.update({
        id: created.expense.id,
        patch: { amount: '1000000000' },
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects unknown category in patch with VALIDATION (Req 14.4)', async () => {
    const created = await svc.create({
      category: ExpenseCategory.WATER,
      amount: '100',
      date: '2025-05-10',
    });
    await expect(
      svc.update({
        id: created.expense.id,
        patch: {
          category: 'NOT_A_CATEGORY' as unknown as ExpenseCategory,
        },
      }),
    ).rejects.toMatchObject({
      code: 'VALIDATION',
      field: 'category',
    });
  });
});

/* ------------------------------------------------------------------ */
/* delete                                                              */
/* ------------------------------------------------------------------ */

describe('ExpenseService.delete', () => {
  it('removes the row and returns the id (Req 14.6)', async () => {
    const created = await svc.create({
      category: ExpenseCategory.OTHER,
      amount: '100',
      date: '2025-05-10',
    });

    const result = await svc.delete({ id: created.expense.id });
    expect(result.id).toBe(created.expense.id);

    const { expenses } = await svc.list({});
    expect(expenses).toEqual([]);
  });

  it('throws NotFoundError for an unknown id (Req 14.7)', async () => {
    await expect(svc.delete({ id: 'missing' })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('rejects a missing id with VALIDATION', async () => {
    await expect(
      svc.delete({ id: '' as unknown as string }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

/* ------------------------------------------------------------------ */
/* list                                                                */
/* ------------------------------------------------------------------ */

describe('ExpenseService.list', () => {
  it('returns an empty list when no expenses exist (Req 27.3)', async () => {
    const { expenses } = await svc.list({});
    expect(expenses).toEqual([]);
  });

  it('orders by (date DESC, created_at DESC) (Req 14.9)', async () => {
    // Create out-of-order rows. The `created_at` tie-breaker is
    // exercised by two rows on the same date.
    const a = await svc.create({
      category: ExpenseCategory.OTHER,
      amount: '100',
      date: '2025-05-01',
    });
    await new Promise((r) => setTimeout(r, 5));
    const b = await svc.create({
      category: ExpenseCategory.OTHER,
      amount: '200',
      date: '2025-05-10',
    });
    await new Promise((r) => setTimeout(r, 5));
    const c = await svc.create({
      category: ExpenseCategory.OTHER,
      amount: '300',
      date: '2025-05-10',
    });
    await new Promise((r) => setTimeout(r, 5));
    const d = await svc.create({
      category: ExpenseCategory.OTHER,
      amount: '400',
      date: '2025-04-15',
    });

    const { expenses } = await svc.list({});

    // Expected order:
    //   2025-05-10 (c, created_at later than b)
    //   2025-05-10 (b)
    //   2025-05-01 (a)
    //   2025-04-15 (d)
    expect(expenses.map((e) => e.id)).toEqual([
      c.expense.id,
      b.expense.id,
      a.expense.id,
      d.expense.id,
    ]);
  });

  it('filters by inclusive date range (Req 14.9)', async () => {
    await svc.create({
      category: ExpenseCategory.OTHER,
      amount: '1',
      date: '2025-04-30',
    });
    const inLow = await svc.create({
      category: ExpenseCategory.OTHER,
      amount: '2',
      date: '2025-05-01',
    });
    const inMid = await svc.create({
      category: ExpenseCategory.OTHER,
      amount: '3',
      date: '2025-05-15',
    });
    const inHigh = await svc.create({
      category: ExpenseCategory.OTHER,
      amount: '4',
      date: '2025-05-31',
    });
    await svc.create({
      category: ExpenseCategory.OTHER,
      amount: '5',
      date: '2025-06-01',
    });

    const { expenses } = await svc.list({
      from: '2025-05-01',
      to: '2025-05-31',
    });

    const ids = expenses.map((e) => e.id);
    expect(ids).toContain(inLow.expense.id);
    expect(ids).toContain(inMid.expense.id);
    expect(ids).toContain(inHigh.expense.id);
    expect(ids).toHaveLength(3);
  });

  it('supports a from-only date range', async () => {
    await svc.create({
      category: ExpenseCategory.OTHER,
      amount: '1',
      date: '2025-04-30',
    });
    const inRange = await svc.create({
      category: ExpenseCategory.OTHER,
      amount: '2',
      date: '2025-05-15',
    });

    const { expenses } = await svc.list({ from: '2025-05-01' });
    expect(expenses.map((e) => e.id)).toEqual([inRange.expense.id]);
  });

  it('supports a to-only date range', async () => {
    const inRange = await svc.create({
      category: ExpenseCategory.OTHER,
      amount: '1',
      date: '2025-04-30',
    });
    await svc.create({
      category: ExpenseCategory.OTHER,
      amount: '2',
      date: '2025-05-15',
    });

    const { expenses } = await svc.list({ to: '2025-05-01' });
    expect(expenses.map((e) => e.id)).toEqual([inRange.expense.id]);
  });

  it('filters by category (Req 14.9)', async () => {
    await svc.create({
      category: ExpenseCategory.SALARY,
      amount: '1000',
      date: '2025-05-25',
    });
    const ingredients = await svc.create({
      category: ExpenseCategory.INGREDIENTS,
      amount: '500',
      date: '2025-05-10',
    });
    await svc.create({
      category: ExpenseCategory.RENT,
      amount: '5000',
      date: '2025-05-01',
    });

    const { expenses } = await svc.list({
      category: ExpenseCategory.INGREDIENTS,
    });
    expect(expenses.map((e) => e.id)).toEqual([ingredients.expense.id]);
  });

  it('combines date-range and category filters with AND semantics (Req 14.9)', async () => {
    // Expect: only rows that match BOTH category AND date range.
    await svc.create({
      category: ExpenseCategory.INGREDIENTS,
      amount: '1',
      date: '2025-04-30',
    }); // wrong date
    await svc.create({
      category: ExpenseCategory.OTHER,
      amount: '2',
      date: '2025-05-15',
    }); // wrong category
    const match = await svc.create({
      category: ExpenseCategory.INGREDIENTS,
      amount: '3',
      date: '2025-05-15',
    }); // correct

    const { expenses } = await svc.list({
      from: '2025-05-01',
      to: '2025-05-31',
      category: ExpenseCategory.INGREDIENTS,
    });
    expect(expenses.map((e) => e.id)).toEqual([match.expense.id]);
  });

  it('rejects from > to with VALIDATION', async () => {
    await expect(
      svc.list({ from: '2025-05-31', to: '2025-05-01' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects malformed range bounds with VALIDATION', async () => {
    await expect(
      svc.list({ from: 'not-a-date' }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      svc.list({ to: '2025-02-30' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects unknown category with VALIDATION', async () => {
    await expect(
      svc.list({
        category: 'NOT_A_CATEGORY' as unknown as ExpenseCategory,
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});
