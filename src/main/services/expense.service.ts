/**
 * Expense_Service — Owner-only CRUD for `Expense` rows
 * (Req 14; design §Service Catalogue).
 *
 * Method surface mirrors the IPC channels in design §IPC Channel
 * Contracts:
 *
 *   - `create({ category, amount, date, note? })` → `expense.create`
 *   - `update({ id, patch })`                     → `expense.update`
 *   - `delete({ id })`                            → `expense.delete`
 *   - `list({ from?, to?, category? })`           → `expense.list`
 *
 * Role surface (Req 14.8, 4.7):
 *   - Every channel is Owner-only. The `ROLE_MATRIX` entries in
 *     `src/main/ipc/guard.ts` enforce that at the IPC boundary; this
 *     service does not re-check the role because the router has
 *     already done so by the time the handler runs.
 *
 * Validation rules (Req 14.1, 14.2, 14.3, 14.4):
 *   - `category` must be one of the eight values in `ExpenseCategory`
 *     (`SALARY`, `INGREDIENTS`, `MAINTENANCE`, `ELECTRICITY`,
 *     `WATER`, `RENT`, `EVENT`, `OTHER`). Anything else is rejected
 *     with the canonical "Invalid expense category" message.
 *   - `amount` is a `MoneyString` (decimal with at most two
 *     fractional digits) STRICTLY greater than zero and at most
 *     `999_999_999.99` (Req 14.3). Note that menu prices admit `0`
 *     while expenses do not — a "free" expense is meaningless.
 *   - `date` is an `IsoDate` (`YYYY-MM-DD`). The service parses it
 *     into a UTC-midnight `Date` and rejects calendar-invalid dates
 *     such as `2025-02-30` via the round-trip check used by
 *     `event.service.ts` and `shift.service.ts` so all three date
 *     surfaces fail the same way.
 *   - `note` is optional. When provided it is trimmed; an empty
 *     trimmed string is stored as `NULL` so the renderer never has
 *     to special-case "empty string vs null". A non-empty trimmed
 *     value is bounded at 500 characters (Req 14.1).
 *
 * Why we re-validate here even though Zod runs at the IPC boundary:
 * --------------------------------------------------------------------
 * Req 29.3 / 29.4 require service-level totality — the service must
 * reject invalid inputs even when called directly (e.g. from tests
 * or another service in a future phase). Both surfaces share message
 * wording so the renderer can render one inline error per field
 * regardless of which boundary fired.
 *
 * `update` semantics (Req 14.5):
 *   - Each field in `patch` is independently optional. An empty patch
 *     returns the existing row unchanged so the renderer can submit a
 *     "no fields changed" save without a special case.
 *   - `category`, `amount`, and `date` re-run the same validators as
 *     `create` so an out-of-range value is rejected with `VALIDATION`
 *     and the row is preserved.
 *   - `note` may be `null` to clear the value; a trimmed empty string
 *     in the patch is also treated as "clear" for parity with
 *     `create`.
 *   - The service preserves `id` and `created_at` implicitly because
 *     Prisma only writes the columns named in `data`.
 *
 * `list` ordering and filtering (Req 14.9):
 *   - Returns rows ordered by `(date DESC, created_at DESC)`. The
 *     `created_at` tie-breaker keeps multiple expenses on the same
 *     calendar day ordered by entry time, latest first, which is the
 *     same convention used by Sales History.
 *   - Filters are applied with AND semantics:
 *       · `from` / `to` form an inclusive `IsoDate` range against the
 *         stored UTC-midnight `date`. Either bound is optional; when
 *         only one is provided the other side of the range is open.
 *       · `category` restricts the result set to a single
 *         `ExpenseCategory`.
 *
 * @see design.md §Service Catalogue, §IPC Channel Contracts
 * @see Requirements 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 14.8, 14.9
 */
import type { PrismaClient } from '@prisma/client';

import {
  ExpenseCategory,
  EXPENSE_CATEGORY_VALUES,
} from '@shared/domain/enums';
import {
  compareMoney,
  parseMoneyString,
  type MoneyString,
} from '@shared/domain/money';
import type { Expense } from '@shared/domain/types';
import type { IpcRequest, IpcResponse } from '@shared/ipc/contracts';

import { NotFoundError, ValidationError } from '../ipc/errors';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

/** Maximum allowed note length after trimming (Req 14.1). */
const NOTE_MAX_LENGTH = 500;

/** Strict `YYYY-MM-DD` matcher. Round-trip parse confirms calendar validity. */
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** Money-string regex (mirrors `@shared/domain/money` and Zod schema). */
const MONEY_REGEX = /^(?:0|[1-9][0-9]*)(?:\.[0-9]{1,2})?$/;

/** Upper bound on the amount as a money string (Req 14.3). */
const MAX_AMOUNT = '999999999.99';

/** Unified error message for category rejections (Req 14.4). */
export const INVALID_CATEGORY_MESSAGE = 'Invalid expense category';

/** Unified error message for amount rejections (Req 14.3). */
export const AMOUNT_RANGE_MESSAGE =
  'Amount must be greater than zero and at most 999,999,999.99';

/** Unified error message for note-length rejections (Req 14.1). */
export const NOTE_LENGTH_MESSAGE = `Note must be ${NOTE_MAX_LENGTH} characters or fewer`;

/** Unified error message for malformed date rejections (Req 14.1). */
export const DATE_FORMAT_MESSAGE = 'Date must be in YYYY-MM-DD format';

/* ------------------------------------------------------------------ */
/* Validation helpers                                                  */
/* ------------------------------------------------------------------ */

/**
 * Confirm `input` is one of the eight `ExpenseCategory` values
 * (Req 14.2, 14.4). Returns the value typed as `ExpenseCategory` on
 * success.
 */
function validateCategory(input: unknown): ExpenseCategory {
  if (typeof input !== 'string') {
    throw new ValidationError('category', INVALID_CATEGORY_MESSAGE);
  }
  if (!EXPENSE_CATEGORY_VALUES.includes(input as ExpenseCategory)) {
    throw new ValidationError('category', INVALID_CATEGORY_MESSAGE);
  }
  return input as ExpenseCategory;
}

/**
 * Confirm `input` is a `MoneyString` strictly greater than `0` and
 * at most `999_999_999.99` (Req 14.3). The strict-positive check is
 * what distinguishes expense amounts from menu prices, which allow
 * `0`. Returns the value typed as `MoneyString` on success.
 */
function validateAmount(input: unknown): MoneyString {
  if (typeof input !== 'string' || !MONEY_REGEX.test(input)) {
    throw new ValidationError('amount', AMOUNT_RANGE_MESSAGE);
  }
  // Strictly positive: '0' or any zero-padded variant fails.
  if (compareMoney(input, '0') <= 0) {
    throw new ValidationError('amount', AMOUNT_RANGE_MESSAGE);
  }
  if (compareMoney(input, MAX_AMOUNT) > 0) {
    throw new ValidationError('amount', AMOUNT_RANGE_MESSAGE);
  }
  return input as MoneyString;
}

/**
 * Parse an `IsoDate` (`YYYY-MM-DD`) into a UTC-midnight `Date`. A
 * format match alone is not enough — `new Date('2025-02-30')`
 * silently rolls forward, so we round-trip through
 * `toISOString().slice(0, 10)` to confirm calendar validity.
 */
function validateDate(input: unknown): Date {
  if (typeof input !== 'string' || !ISO_DATE_REGEX.test(input)) {
    throw new ValidationError('date', DATE_FORMAT_MESSAGE);
  }
  const parsed = new Date(`${input}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    throw new ValidationError('date', DATE_FORMAT_MESSAGE);
  }
  if (parsed.toISOString().slice(0, 10) !== input) {
    throw new ValidationError('date', DATE_FORMAT_MESSAGE);
  }
  return parsed;
}

/**
 * Validate optional note. Returns `null` for `undefined`, `null`, or
 * a whitespace-only value so the database stores `NULL`.
 */
function validateNote(input: unknown): string | null {
  if (input === undefined || input === null) return null;
  if (typeof input !== 'string') {
    throw new ValidationError('note', NOTE_LENGTH_MESSAGE);
  }
  const trimmed = input.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > NOTE_MAX_LENGTH) {
    throw new ValidationError('note', NOTE_LENGTH_MESSAGE);
  }
  return trimmed;
}

/** Validate a non-empty cuid-shaped id. */
function validateId(input: unknown, field: string): string {
  if (typeof input !== 'string' || input.length === 0) {
    throw new ValidationError(field, `${field} is required`);
  }
  return input;
}

/* ------------------------------------------------------------------ */
/* Row → projection                                                    */
/* ------------------------------------------------------------------ */

/** Shape returned by `prisma.expense.*`. */
interface ExpenseRow {
  id: string;
  category: ExpenseCategory;
  amount: { toString(): string };
  date: Date;
  note: string | null;
  created_at: Date;
  updated_at: Date;
}


type ExpenseCreateInput = Omit<IpcRequest<'expense.create'>, 'amount'> & {
  amount: unknown;
};

type ExpenseUpdateInput = Omit<IpcRequest<'expense.update'>, 'patch'> & {
  patch: Omit<IpcRequest<'expense.update'>['patch'], 'amount'> & {
    amount?: unknown;
  };
};

/**
 * Project a Prisma row to the renderer-facing `Expense` shape. The
 * `amount` column is a Prisma `Decimal`; we serialise it through
 * `parseMoneyString` so it crosses the IPC bridge as the
 * `MoneyString` brand (mirrors `mapMenu` in `menu.service.ts`).
 *
 * The `date` column is stored as a UTC-midnight `Date`; we serialise
 * it back to `YYYY-MM-DD` so it survives the IPC bridge as the
 * `IsoDate` brand. `created_at` / `updated_at` are full ISO-8601
 * timestamps.
 */
function mapExpense(row: ExpenseRow): Expense {
  return {
    id: row.id,
    category: row.category,
    amount: parseMoneyString(row.amount.toString()),
    date: row.date.toISOString().slice(0, 10),
    note: row.note,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

/** Returns true when `err` looks like a Prisma error with `code === target`. */
function isPrismaErrorCode(err: unknown, target: string): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === target
  );
}

/* ------------------------------------------------------------------ */
/* Service                                                             */
/* ------------------------------------------------------------------ */

/**
 * Owner-only CRUD service for `Expense`. Bound to the `expense.*`
 * IPC channels in `registerServices`. Construction takes the
 * PrismaClient explicitly so tests can pass an isolated client
 * pointed at a temporary database file.
 */
export class ExpenseService {
  public constructor(private readonly db: PrismaClient) {}

  /**
   * Create a new Expense (Req 14.1, 14.2, 14.3, 14.4). Validates
   * inputs, persists the row, and returns the renderer projection.
   *
   * @throws ValidationError when category / amount / date / note
   *   fails validation.
   */
  public async create(
    input: ExpenseCreateInput,
  ): Promise<IpcResponse<'expense.create'>> {
    const category = validateCategory(input.category);
    const amount = validateAmount(input.amount);
    const date = validateDate(input.date);
    const note = validateNote(input.note);

    const row = await this.db.expense.create({
      data: { category, amount, date, note },
    });
    return { expense: mapExpense(row as unknown as ExpenseRow) };
  }

  /**
   * Update an existing Expense (Req 14.5). Each field in `patch` is
   * independently optional; an empty patch returns the row unchanged
   * so the renderer can submit a "no fields changed" save without a
   * special case. The original `id` and `created_at` are preserved
   * because Prisma only writes the columns named in `data`.
   *
   * @throws NotFoundError when no row exists for `id` (Req 14.7).
   * @throws ValidationError when a patched value fails validation.
   */
  public async update(
    input: ExpenseUpdateInput,
  ): Promise<IpcResponse<'expense.update'>> {
    const id = validateId(input.id, 'id');

    const existing = await this.db.expense.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Expense not found');
    }

    const data: {
      category?: ExpenseCategory;
      amount?: MoneyString;
      date?: Date;
      note?: string | null;
    } = {};

    if (input.patch.category !== undefined) {
      data.category = validateCategory(input.patch.category);
    }
    if (input.patch.amount !== undefined) {
      data.amount = validateAmount(input.patch.amount);
    }
    if (input.patch.date !== undefined) {
      data.date = validateDate(input.patch.date);
    }
    if (input.patch.note !== undefined) {
      // `null` clears the value; an empty / whitespace-only string is
      // also treated as "clear" for parity with `create`.
      data.note =
        input.patch.note === null ? null : validateNote(input.patch.note);
    }

    if (Object.keys(data).length === 0) {
      return { expense: mapExpense(existing as unknown as ExpenseRow) };
    }

    const updated = await this.db.expense.update({
      where: { id },
      data,
    });
    return { expense: mapExpense(updated as unknown as ExpenseRow) };
  }

  /**
   * Permanently delete an Expense (Req 14.6). Surfaces missing-row
   * errors as `NotFoundError` (Req 14.7) so the renderer can render
   * an actionable inline error.
   *
   * @throws NotFoundError when no row exists for `id` (`P2025`).
   */
  public async delete(
    input: IpcRequest<'expense.delete'>,
  ): Promise<IpcResponse<'expense.delete'>> {
    const id = validateId(input.id, 'id');

    try {
      await this.db.expense.delete({ where: { id } });
      return { id };
    } catch (err) {
      if (isPrismaErrorCode(err, 'P2025')) {
        throw new NotFoundError('Expense not found');
      }
      throw err;
    }
  }

  /**
   * List Expenses with optional filters (Req 14.9). Filters are
   * combined with AND semantics:
   *
   *   - `from` / `to` form an inclusive `IsoDate` range against the
   *     stored UTC-midnight `date`.
   *   - `category` restricts the result set to a single
   *     `ExpenseCategory`.
   *
   * Ordered by `(date DESC, created_at DESC)`. Returns an empty list
   * when no expenses match — the renderer's role-aware empty state
   * handles that case (Req 27.3).
   *
   * @throws ValidationError when `from` / `to` are malformed, or
   *   when `from` is after `to` (a self-empty range is more useful
   *   surfaced as an explicit error than as a silently empty list).
   */
  public async list(
    input: IpcRequest<'expense.list'>,
  ): Promise<IpcResponse<'expense.list'>> {
    const where: {
      category?: ExpenseCategory;
      date?: { gte?: Date; lte?: Date };
    } = {};

    if (input.category !== undefined) {
      where.category = validateCategory(input.category);
    }

    if (input.from !== undefined || input.to !== undefined) {
      const range: { gte?: Date; lte?: Date } = {};
      let fromDate: Date | undefined;
      let toDate: Date | undefined;
      if (input.from !== undefined) {
        fromDate = validateDate(input.from);
        range.gte = fromDate;
      }
      if (input.to !== undefined) {
        toDate = validateDate(input.to);
        range.lte = toDate;
      }
      if (
        fromDate !== undefined &&
        toDate !== undefined &&
        fromDate.getTime() > toDate.getTime()
      ) {
        throw new ValidationError(
          'from',
          'Start date must be on or before end date',
        );
      }
      where.date = range;
    }

    const rows = await this.db.expense.findMany({
      where,
      orderBy: [{ date: 'desc' }, { created_at: 'desc' }],
    });
    return {
      expenses: rows.map((row) => mapExpense(row as unknown as ExpenseRow)),
    };
  }
}
