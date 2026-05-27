/**
 * Per-channel Zod schemas.
 *
 * `SCHEMAS` maps every allow-listed channel to a Zod schema used by the
 * router to validate incoming payloads (Req 29.1, 29.2). Every channel
 * has a real schema; the corresponding service is required to
 * re-validate against the same schema (Req 29.3, 29.4) — the typical
 * pattern is to import the schema from this module on both sides so the
 * source of truth never diverges.
 *
 * @see ./router.ts — central registration loop
 * @see design.md §IPC Boundary, §Security
 */
import { z } from 'zod';

import { ALLOWED_CHANNELS, type IpcChannel } from '@shared/ipc/channels';
import {
  EXPENSE_CATEGORY_VALUES,
  PAYMENT_METHOD_VALUES,
  RECEIPT_PAPER_SIZE_VALUES,
  REPORT_TYPE_VALUES,
} from '@shared/domain/enums';

import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
} from '../services/auth.service';
import {
  AMOUNT_RANGE_MESSAGE,
  DATE_FORMAT_MESSAGE as EXPENSE_DATE_FORMAT_MESSAGE,
  INVALID_CATEGORY_MESSAGE,
  NOTE_LENGTH_MESSAGE as EXPENSE_NOTE_LENGTH_MESSAGE,
} from '../services/expense.service';
import { QRIS_REFERENCE_NOTE_MAX_LENGTH } from '../services/payment/qris.handler';

/* ------------------------------------------------------------------ */
/* Auth schemas (Req 2.1–2.5, 3.1–3.5)                                 */
/* ------------------------------------------------------------------ */

/**
 * Trimmed username in `[USERNAME_MIN_LENGTH, USERNAME_MAX_LENGTH]`.
 * Used by `setup.createOwner`. We intentionally trim before checking
 * length so whitespace-only inputs are rejected as
 * "Username is required" rather than "too long" (Req 2.3, 2.4).
 */
const usernameForCreateSchema = z
  .string({ required_error: 'Username is required' })
  .transform((s) => s.trim())
  .pipe(
    z
      .string()
      .min(1, 'Username is required')
      .min(
        USERNAME_MIN_LENGTH,
        `Username must be ${USERNAME_MIN_LENGTH} to ${USERNAME_MAX_LENGTH} characters`,
      )
      .max(
        USERNAME_MAX_LENGTH,
        `Username must be ${USERNAME_MIN_LENGTH} to ${USERNAME_MAX_LENGTH} characters`,
      ),
  );

/**
 * Password length-checked but **not trimmed**. Req 3.1 explicitly
 * requires the password to be left unmodified — leading/trailing spaces
 * are valid characters in a passphrase. The Zod `.min(1)` runs before
 * the length range check so an empty submission yields the dedicated
 * "Password is required" message rather than the range message.
 */
const passwordForCreateSchema = z
  .string({ required_error: 'Password is required' })
  .min(1, 'Password is required')
  .min(
    PASSWORD_MIN_LENGTH,
    `Password must be ${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters`,
  )
  .max(
    PASSWORD_MAX_LENGTH,
    `Password must be ${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters`,
  );

/**
 * Schema for `setup.createOwner` — strict username/password validation
 * at the IPC boundary (Req 2.2, 2.4, 2.5).
 */
const setupCreateOwnerSchema = z
  .object({
    username: usernameForCreateSchema,
    password: passwordForCreateSchema,
  })
  .strict();

/**
 * Schema for `auth.login`. Lenient at the boundary so the service can
 * collapse all "bad credentials" cases (empty, too short, unknown user,
 * bad password) into the same generic error (Req 3.2, 3.3, 3.4).
 *
 * Specifically:
 *   - Both fields must be strings; non-string types are a developer
 *     error and the router maps them to `VALIDATION` with a generic
 *     credentials message.
 *   - Empty / whitespace-only username is allowed through; the service
 *     rejects it without a DB lookup (Req 3.2).
 *   - No length range is enforced here so that a stale stored user with
 *     an out-of-range username (e.g. created before length rules
 *     tightened) can still attempt to log in. The service performs the
 *     authoritative empty-vs-non-empty check.
 */
const authLoginSchema = z
  .object({
    username: z.string({ required_error: 'Username is required' }),
    password: z.string({ required_error: 'Password is required' }),
  })
  .strict();

/** Schema for `auth.logout` — empty payload. */
const authLogoutSchema = z.object({}).strict();

/** Schema for `auth.getSession` — empty payload. */
const authGetSessionSchema = z.object({}).strict();

/* ------------------------------------------------------------------ */
/* Category schemas (Req 6.1, 6.2)                                     */
/* ------------------------------------------------------------------ */

/**
 * Trimmed name in `[1, 50]` characters. We intentionally apply
 * `.transform(s => s.trim())` so downstream services receive the
 * canonical value; the length refinement runs on the trimmed string
 * so whitespace-only inputs are rejected as required by Req 6.2.
 */
const categoryNameSchema = z
  .string({ required_error: 'Name is required' })
  .transform((s) => s.trim())
  .pipe(
    z
      .string()
      .min(1, 'Name is required')
      .max(50, 'Name must be 50 characters or fewer'),
  );

/** Non-negative integer. `0` is allowed because that is the default. */
const sortOrderSchema = z
  .number({ invalid_type_error: 'Sort order must be a non-negative integer' })
  .int('Sort order must be a non-negative integer')
  .min(0, 'Sort order must be a non-negative integer');

/**
 * Loose cuid-shaped id. Prisma `cuid()` ids are 25 characters of
 * lowercase letters and digits, but other id generators (e.g. test
 * fixtures) may emit shorter strings. We require non-empty so the
 * router does not pass empty-string ids to Prisma.
 */
const cuidLikeSchema = z
  .string({ required_error: 'Id is required' })
  .min(1, 'Id is required');

/** `category.create` — `{ name, sortOrder? }`. */
const categoryCreateSchema = z
  .object({
    name: categoryNameSchema,
    sortOrder: sortOrderSchema.optional(),
  })
  .strict();

/**
 * `category.update` — `{ id, patch: { name?, sortOrder? } }`.
 *
 * The patch object is allowed to be empty so the renderer can submit
 * "no fields changed" without the service having to special-case it
 * — the service returns the existing row unchanged in that case.
 */
const categoryUpdateSchema = z
  .object({
    id: cuidLikeSchema,
    patch: z
      .object({
        name: categoryNameSchema.optional(),
        sortOrder: sortOrderSchema.optional(),
      })
      .strict(),
  })
  .strict();

/** `category.delete` — `{ id }`. */
const categoryDeleteSchema = z
  .object({ id: cuidLikeSchema })
  .strict();

/** `category.list` — empty payload. */
const categoryListSchema = z.object({}).strict();

/* ------------------------------------------------------------------ */
/* Menu schemas (Req 6.3, 6.4, 6.5, 6.9, 6.10)                         */
/* ------------------------------------------------------------------ */

/** Trimmed name in `[1, 80]` characters. */
const menuNameSchema = z
  .string({ required_error: 'Name is required' })
  .transform((s) => s.trim())
  .pipe(
    z
      .string()
      .min(1, 'Name is required')
      .max(80, 'Name must be 80 characters or fewer'),
  );

/**
 * Money string in `[0, 999_999_999.99]` with at most two fractional
 * digits. The error message matches Req 6.5 verbatim so the renderer
 * can surface it as the inline error.
 */
const moneyPriceSchema = z
  .string({ required_error: 'Price must be between 0 and 999,999,999.99' })
  .regex(
    /^(?:0|[1-9][0-9]*)(?:\.[0-9]{1,2})?$/,
    'Price must be between 0 and 999,999,999.99',
  )
  .refine(
    (v) => {
      // Lexicographic compare against the cap. For the regex above the
      // integer parts are unsigned and have no leading zeros, so
      // length-then-string comparison is exact.
      const [intPart, fracPart = ''] = v.split('.');
      const intLen = (intPart ?? '').length;
      if (intLen < 9) return true;
      if (intLen > 9) return false;
      // intLen === 9: max integer is 999_999_999. Prefix compare.
      if ((intPart ?? '') !== '999999999') return (intPart ?? '') < '999999999';
      // Fractional part must be ≤ 99.
      const padded = fracPart.padEnd(2, '0');
      return padded <= '99';
    },
    'Price must be between 0 and 999,999,999.99',
  );

/** Allowed image MIME types (Req 6.9). */
const imageMimeSchema = z.enum(['image/jpeg', 'image/png']);

/**
 * Image bytes, validated as a `Uint8Array` (or anything Zod can identify
 * via `z.instanceof`) of at most 5 MB. Buffer also passes `instanceof
 * Uint8Array` because Node's Buffer extends Uint8Array.
 */
const imageBytesSchema = z
  .instanceof(Uint8Array, { message: 'Image bytes must be a Uint8Array' })
  .refine(
    (b) => b.byteLength <= 5 * 1024 * 1024,
    'Invalid image format or size',
  );

/** `menu.create` — `{ name, price, categoryId, imageBytes?, imageMimeType? }`. */
const menuCreateSchema = z
  .object({
    name: menuNameSchema,
    price: moneyPriceSchema,
    categoryId: cuidLikeSchema,
    imageBytes: imageBytesSchema.optional(),
    imageMimeType: imageMimeSchema.optional(),
  })
  .strict()
  .refine(
    (v) =>
      (v.imageBytes === undefined && v.imageMimeType === undefined) ||
      (v.imageBytes !== undefined && v.imageMimeType !== undefined),
    {
      message: 'imageBytes and imageMimeType must be provided together',
      path: ['imageMimeType'],
    },
  );

/**
 * `menu.update` — `{ id, patch }`. `patch.imagePath` is restricted to
 * literal `null` (the only legal non-uploading value, used to clear
 * the image association). Setting it to a string would let the
 * renderer write any path into the database — that path is then
 * read back unchanged by `menu.list`, so the only safe path-setting
 * vector is an upload through `imageBytes` / `imageMimeType`.
 */
const menuUpdateSchema = z
  .object({
    id: cuidLikeSchema,
    patch: z
      .object({
        name: menuNameSchema.optional(),
        price: moneyPriceSchema.optional(),
        categoryId: cuidLikeSchema.optional(),
        active: z.boolean().optional(),
        imagePath: z.literal(null).optional(),
        imageBytes: imageBytesSchema.optional(),
        imageMimeType: imageMimeSchema.optional(),
      })
      .strict()
      .refine(
        (v) =>
          (v.imageBytes === undefined && v.imageMimeType === undefined) ||
          (v.imageBytes !== undefined && v.imageMimeType !== undefined),
        {
          message: 'imageBytes and imageMimeType must be provided together',
          path: ['imageMimeType'],
        },
      )
      .refine(
        (v) =>
          !(v.imageBytes !== undefined && v.imagePath === null),
        {
          message:
            'Cannot upload bytes and clear image at the same time',
          path: ['imagePath'],
        },
      ),
  })
  .strict();

/** `menu.delete` — `{ id, mode }`. */
const menuDeleteSchema = z
  .object({
    id: cuidLikeSchema,
    mode: z.enum(['deactivate', 'hardDelete']),
  })
  .strict();

/** `menu.list` — optional filters. */
const menuListSchema = z
  .object({
    categoryId: cuidLikeSchema.optional(),
    search: z.string().max(200, 'Search must be 200 characters or fewer').optional(),
    includeInactive: z.boolean().optional(),
  })
  .strict();

/* ------------------------------------------------------------------ */
/* Cart and payment schemas (Req 7, 8, 9, 10, 11)                     */
/* ------------------------------------------------------------------ */

/**
 * Money string shared by every cart-related field. Matches the
 * `MoneyString` predicate in `@shared/domain/money`: non-negative
 * decimal with no leading zeros (other than `0` itself), at most two
 * fractional digits, and value `<= 999_999_999.99`.
 */
const moneyStringSchema = z
  .string({ required_error: 'Invalid money amount' })
  .regex(
    /^(?:0|[1-9][0-9]*)(?:\.[0-9]{1,2})?$/,
    'Invalid money amount',
  )
  .refine(
    (v) => {
      const [intPart = '0', fracPart = ''] = v.split('.');
      const intLen = intPart.length;
      if (intLen < 9) return true;
      if (intLen > 9) return false;
      if (intPart !== '999999999') return intPart < '999999999';
      const padded = fracPart.padEnd(2, '0');
      return padded <= '99';
    },
    'Invalid money amount',
  );

/**
 * Cart entry as it crosses the IPC boundary at checkout. Mirrors
 * `CartEntry` in `@shared/domain/types`: `unitPrice` and `menuName`
 * are frozen at add-time (Req 7.1, 8.1) and `quantity` is bounded at
 * 999 (Req 7.11). The optional item-level note is bounded at 200
 * characters (Req 7.7).
 */
const cartEntrySchema = z
  .object({
    menuItemId: cuidLikeSchema,
    menuName: z
      .string()
      .min(1, 'Menu name is required')
      .max(80, 'Menu name must be 80 characters or fewer'),
    unitPrice: moneyStringSchema,
    quantity: z
      .number()
      .int('Quantity must be an integer in [1, 999]')
      .min(1, 'Quantity must be an integer in [1, 999]')
      .max(999, 'Quantity must be an integer in [1, 999]'),
    note: z
      .string()
      .max(200, 'Note must be 200 characters or fewer')
      .optional(),
  })
  .strict();

/**
 * `CartSnapshot` as it crosses the IPC boundary. The Zod schema only
 * enforces shape and individual field bounds; the cross-field math
 * checks (`subtotal == sum(entries)`, `finalPrice == max(subtotal -
 * discount, 0)`) are enforced by `assertCartConsistent` at the
 * service boundary so a single error surface covers both checks
 * (Req 8.4, 9.3, 29.3).
 */
const cartSnapshotSchema = z
  .object({
    entries: z
      .array(cartEntrySchema)
      .min(1, 'Cart is empty'),
    discount: moneyStringSchema,
    subtotal: moneyStringSchema,
    finalPrice: moneyStringSchema,
  })
  .strict();

/**
 * `payment.confirmCash` — `{ cart, cashReceived }`. The
 * `cashReceived` field is bounded by the same `moneyStringSchema`,
 * which caps at `999_999_999.99` (Req 10.1, 10.3). The
 * `cashReceived >= finalPrice` check happens at the service
 * boundary (Req 10.1) — schemas only see one field at a time.
 */
const paymentConfirmCashSchema = z
  .object({
    cart: cartSnapshotSchema,
    cashReceived: moneyStringSchema,
  })
  .strict();

/**
 * `payment.confirmQris` — `{ cart, qrisReferenceNote? }`. The note
 * is bounded at 200 characters (Req 11.4); empty string and
 * whitespace-only values are normalised to `null` by the handler
 * (Req 11.3) so the schema accepts any string up to the cap.
 */
const paymentConfirmQrisSchema = z
  .object({
    cart: cartSnapshotSchema,
    qrisReferenceNote: z
      .string()
      .max(
        QRIS_REFERENCE_NOTE_MAX_LENGTH,
        'Reference note must be at most 200 characters',
      )
      .optional(),
  })
  .strict();

/**
 * `order.create` — `{ cart, payment }`. v1 routes every order
 * confirmation through the dedicated payment channels above; this
 * channel is reserved for a future payment method that delegates
 * persistence (design §Order Creation and Payment Flow). The
 * router's bound handler returns `PERMISSION` so the schema is
 * mostly cosmetic, but it still validates the payload shape so a
 * malformed call fails with `VALIDATION` rather than reaching the
 * handler.
 */
const paymentInputSchema = z.discriminatedUnion('method', [
  z
    .object({
      method: z.literal(PAYMENT_METHOD_VALUES[0]), // 'CASH'
      cashReceived: moneyStringSchema,
    })
    .strict(),
  z
    .object({
      method: z.literal(PAYMENT_METHOD_VALUES[1]), // 'QRIS'
      qrisReferenceNote: z
        .string()
        .max(
          QRIS_REFERENCE_NOTE_MAX_LENGTH,
          'Reference note must be at most 200 characters',
        )
        .optional(),
    })
    .strict(),
]);

const orderCreateSchema = z
  .object({
    cart: cartSnapshotSchema,
    payment: paymentInputSchema,
  })
  .strict();

/* ------------------------------------------------------------------ */
/* Expense schemas (Req 14.1, 14.2, 14.3, 14.4, 14.5, 14.9)            */
/* ------------------------------------------------------------------ */

/**
 * `ExpenseCategory` enum schema (Req 14.2, 14.4). Built from the
 * tuple in `@shared/domain/enums` so the schema and the Prisma enum
 * cannot drift. The shared `INVALID_CATEGORY_MESSAGE` is reused so
 * the renderer surfaces one inline error regardless of which side
 * fired first.
 */
const expenseCategorySchema = z.enum(EXPENSE_CATEGORY_VALUES, {
  errorMap: () => ({ message: INVALID_CATEGORY_MESSAGE }),
});

/**
 * Expense amount as a money string. Strictly greater than zero and
 * at most `999_999_999.99` with at most two fractional digits
 * (Req 14.3). Note: the menu price schema admits `0`; expenses do
 * not, so we keep the rules separate even though the upper bound is
 * shared.
 */
const expenseAmountSchema = z
  .string({ required_error: AMOUNT_RANGE_MESSAGE })
  .regex(/^(?:0|[1-9][0-9]*)(?:\.[0-9]{1,2})?$/, AMOUNT_RANGE_MESSAGE)
  .refine((v) => {
    // Strictly positive: a value lexicographically equal to `0`
    // (or `0.0` / `0.00`) fails. The regex already guarantees
    // canonical form so a simple prefix-match works.
    if (v === '0' || v === '0.0' || v === '0.00') return false;
    return true;
  }, AMOUNT_RANGE_MESSAGE)
  .refine((v) => {
    const [intPart = '0', fracPart = ''] = v.split('.');
    const intLen = intPart.length;
    if (intLen < 9) return true;
    if (intLen > 9) return false;
    if (intPart !== '999999999') return intPart < '999999999';
    const padded = fracPart.padEnd(2, '0');
    return padded <= '99';
  }, AMOUNT_RANGE_MESSAGE);

/**
 * Calendar-strict `IsoDate` (`YYYY-MM-DD`) for the `date` column. A
 * format match alone is not enough — `new Date('2025-02-30')`
 * silently rolls forward, so the `.refine` round-trip parse rejects
 * calendar-invalid dates. Same shape as `isoDateSchema` above but
 * the message wording matches `EXPENSE_DATE_FORMAT_MESSAGE` so the
 * service and IPC surfaces use identical text.
 */
const expenseDateSchema = z
  .string({ required_error: EXPENSE_DATE_FORMAT_MESSAGE })
  .regex(/^\d{4}-\d{2}-\d{2}$/, EXPENSE_DATE_FORMAT_MESSAGE)
  .refine((v) => {
    const parsed = new Date(`${v}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime())) return false;
    return parsed.toISOString().slice(0, 10) === v;
  }, EXPENSE_DATE_FORMAT_MESSAGE);

/**
 * Optional expense note. Length-bounded to 500 characters
 * (Req 14.1); the schema accepts `string`, `null`, or `undefined`
 * so callers can either omit the field, send `null` to clear it, or
 * supply a string. Trimming / empty-collapse happens in the service
 * so the database stores `NULL` consistently for "no note".
 */
const expenseNoteSchema = z
  .string()
  .max(500, EXPENSE_NOTE_LENGTH_MESSAGE);

/** `expense.create` — `{ category, amount, date, note? }`. */
const expenseCreateSchema = z
  .object({
    category: expenseCategorySchema,
    amount: expenseAmountSchema,
    date: expenseDateSchema,
    note: z.union([expenseNoteSchema, z.null()]).optional(),
  })
  .strict();

/**
 * `expense.update` — `{ id, patch }`. Patch fields are independently
 * optional; the service treats an empty patch as a no-op. `note`
 * may be `null` to clear the value.
 */
const expenseUpdateSchema = z
  .object({
    id: cuidLikeSchema,
    patch: z
      .object({
        category: expenseCategorySchema.optional(),
        amount: expenseAmountSchema.optional(),
        date: expenseDateSchema.optional(),
        note: z.union([expenseNoteSchema, z.null()]).optional(),
      })
      .strict(),
  })
  .strict();

/** `expense.delete` — `{ id }`. */
const expenseDeleteSchema = z
  .object({ id: cuidLikeSchema })
  .strict();

/**
 * `expense.list` — `{ from?, to?, category? }`. Filters combine with
 * AND semantics (Req 14.9). The `from > to` cross-field check is
 * performed at the service boundary because schemas only see one
 * field at a time.
 */
const expenseListSchema = z
  .object({
    from: expenseDateSchema.optional(),
    to: expenseDateSchema.optional(),
    category: expenseCategorySchema.optional(),
  })
  .strict();

/* ------------------------------------------------------------------ */
/* Cafe event schemas (Req 19.1, 19.2, 19.3, 19.5, 19.6)               */
/* ------------------------------------------------------------------ */

/**
 * Trimmed `CafeEvent` title in `[1, 100]` characters (Req 19.1, 19.2).
 * The single error message matches Req 19.2 verbatim so the renderer
 * surfaces one inline message regardless of which length boundary
 * fired (empty / whitespace / too long).
 */
const eventTitleSchema = z
  .string({ required_error: 'Title is required and must be 1 to 100 characters' })
  .transform((s) => s.trim())
  .pipe(
    z
      .string()
      .min(1, 'Title is required and must be 1 to 100 characters')
      .max(100, 'Title is required and must be 1 to 100 characters'),
  );

/**
 * Calendar-strict `IsoDate` (`YYYY-MM-DD`) (Req 19.3). The format
 * regex rules out free-form strings; the `.refine` performs a
 * round-trip parse to reject calendar-invalid dates such as
 * `2024-02-30` that JavaScript's `Date` would silently roll over.
 */
const isoDateSchema = z
  .string({ required_error: 'Date must be in YYYY-MM-DD format' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
  .refine(
    (v) => {
      const parsed = new Date(`${v}T00:00:00.000Z`);
      if (Number.isNaN(parsed.getTime())) return false;
      return parsed.toISOString().slice(0, 10) === v;
    },
    'Date must be in YYYY-MM-DD format',
  );

/**
 * Optional `CafeEvent` description (Req 19.1, 19.3). Length-bounded
 * to 500 characters; the schema accepts `string`, `null`, or
 * `undefined` so callers can either omit the field, send `null` to
 * clear it, or supply a string. Trimming happens in the service so
 * that empty strings collapse to `NULL` consistently.
 */
const eventDescriptionSchema = z
  .string()
  .max(500, 'Description must be 500 characters or fewer');

/** `event.create` — `{ title, date, description? }`. */
const eventCreateSchema = z
  .object({
    title: eventTitleSchema,
    date: isoDateSchema,
    description: z.union([eventDescriptionSchema, z.null()]).optional(),
  })
  .strict();

/**
 * `event.update` — `{ id, patch }`. Patch fields are independently
 * optional; the service treats an empty patch as a no-op.
 * `description` may be `null` to clear the value (parity with the
 * `EventPatch` contract type in `src/shared/ipc/contracts.ts`).
 */
const eventUpdateSchema = z
  .object({
    id: cuidLikeSchema,
    patch: z
      .object({
        title: eventTitleSchema.optional(),
        date: isoDateSchema.optional(),
        description: z.union([eventDescriptionSchema, z.null()]).optional(),
      })
      .strict(),
  })
  .strict();

/** `event.delete` — `{ id }`. */
const eventDeleteSchema = z
  .object({ id: cuidLikeSchema })
  .strict();

/** `event.list` — empty payload. */
const eventListSchema = z.object({}).strict();

/* ------------------------------------------------------------------ */
/* Dashboard schema (Req 20.1, 20.6)                                   */
/* ------------------------------------------------------------------ */

/**
 * `dashboard.get` — empty payload. The service derives every
 * metric and chart window from the local-time clock (Req 20.2).
 * The role guard in `ROLE_MATRIX` enforces Owner-only access at
 * the IPC boundary (Req 20.6); the schema only validates that no
 * unexpected fields are smuggled through.
 */
const dashboardGetSchema = z.object({}).strict();

/* ------------------------------------------------------------------ */
/* Bookkeeping schema (Req 15, 16.2, 16.3, 16.4)                       */
/* ------------------------------------------------------------------ */

/**
 * `bookkeeping.get` — `{ period }`. The `period` shape mirrors
 * `PeriodInput` from `src/shared/ipc/contracts.ts`; only `custom`
 * carries `from` / `to`. The service computes local-time boundaries
 * per Property 29 (Req 16.2) and rejects `from > to` with the
 * "Invalid date range" message (Req 16.4).
 *
 * The cross-field `from <= to` invariant is enforced both here and
 * in the service so a malformed payload is rejected at the boundary
 * with the canonical message (Req 29.3, 29.4).
 */
const bookkeepingPeriodSchema = z
  .union([
    z.object({ kind: z.literal('today') }).strict(),
    z.object({ kind: z.literal('this_week') }).strict(),
    z.object({ kind: z.literal('this_month') }).strict(),
    z
      .object({
        kind: z.literal('custom'),
        from: isoDateSchema,
        to: isoDateSchema,
      })
      .strict(),
  ])
  .refine((v) => v.kind !== 'custom' || v.from <= v.to, {
    message: 'Invalid date range',
    path: ['to'],
  });

const bookkeepingGetSchema = z
  .object({ period: bookkeepingPeriodSchema })
  .strict();

/* ------------------------------------------------------------------ */
/* Shift schemas (Req 18.1, 18.2, 18.3, 18.4, 18.7, 18.8)              */
/* ------------------------------------------------------------------ */

/**
 * `Shift` notes are bounded at 200 characters after trim (Req 18.1).
 * The schema accepts `string`, `null`, or `undefined`; trimming /
 * empty-collapse happens in the service so the database stores
 * `NULL` consistently for "no note".
 */
const shiftNoteSchema = z
  .string()
  .max(200, 'Note must be 200 characters or fewer');

/**
 * Strict `HH:mm` (24h) matcher used for `start_time` and `end_time`
 * (Req 18.3). Calendar-validity is enforced by the regex itself —
 * `"23:59"` is the latest legal value.
 */
const hhMmSchema = z
  .string({ required_error: 'Time must be in HH:mm format' })
  .regex(
    /^(?:[01]\d|2[0-3]):[0-5]\d$/,
    'Time must be in HH:mm format',
  );

/** `shift.create` — `{ userId, date, startTime, endTime, note? }`. */
const shiftCreateSchema = z
  .object({
    userId: cuidLikeSchema,
    date: isoDateSchema,
    startTime: hhMmSchema,
    endTime: hhMmSchema,
    note: z.union([shiftNoteSchema, z.null()]).optional(),
  })
  .strict()
  // End-after-start is checked here too so a malformed payload is
  // rejected at the IPC boundary with the canonical message; the
  // service repeats the check defensively (Req 29.3, 29.4).
  .refine((v) => v.endTime > v.startTime, {
    message: 'End time must be after start time',
    path: ['endTime'],
  });

/**
 * `shift.update` — `{ id, patch }`. Patch fields are independently
 * optional; the cross-field end-after-start check happens in the
 * service against the merged state (only the boundary that was
 * patched is visible here).
 */
const shiftUpdateSchema = z
  .object({
    id: cuidLikeSchema,
    patch: z
      .object({
        userId: cuidLikeSchema.optional(),
        date: isoDateSchema.optional(),
        startTime: hhMmSchema.optional(),
        endTime: hhMmSchema.optional(),
        note: z.union([shiftNoteSchema, z.null()]).optional(),
      })
      .strict()
      // When both boundaries are present in the patch, enforce the
      // ordering at the boundary too. Single-sided patches go to
      // the service which knows the existing other boundary.
      .refine(
        (v) =>
          v.startTime === undefined ||
          v.endTime === undefined ||
          v.endTime > v.startTime,
        {
          message: 'End time must be after start time',
          path: ['endTime'],
        },
      ),
  })
  .strict();

/** `shift.delete` — `{ id }`. */
const shiftDeleteSchema = z
  .object({ id: cuidLikeSchema })
  .strict();

/**
 * `shift.list` — `{ scope, period }`. The `period` shape mirrors
 * `PeriodInput` from `src/shared/ipc/contracts.ts`; only `custom`
 * carries `from` / `to`. The service enforces role-based scoping
 * (Req 18.8).
 */
const shiftPeriodSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('today') }).strict(),
  z.object({ kind: z.literal('this_week') }).strict(),
  z.object({ kind: z.literal('this_month') }).strict(),
  z
    .object({
      kind: z.literal('custom'),
      from: isoDateSchema,
      to: isoDateSchema,
    })
    .strict(),
]);

const shiftListSchema = z
  .object({
    scope: z.enum(['mine', 'all']),
    period: shiftPeriodSchema,
  })
  .strict();

/* ------------------------------------------------------------------ */
/* Sales history schemas (Req 12.1–12.4, 12.6–12.10, 13.1–13.3)        */
/* ------------------------------------------------------------------ */

/**
 * Maximum length accepted for the `sales.list` `search` filter.
 * Mirrors `SEARCH_MAX_LENGTH` in `sales.service.ts` so the service's
 * defensive re-check matches the IPC schema verbatim (Req 29.3, 29.4).
 * The matched column (`order_number`) follows the `YYYYMMDD-NNNN`
 * format (13 characters); 50 leaves headroom for a future format
 * while bounding the renderer's payload.
 */
const SALES_SEARCH_MAX_LENGTH = 50;

/**
 * `sales.list` — every filter is optional; when present, filters
 * combine with AND semantics (Req 12.2). The cross-field
 * `from <= to` invariant (Req 12.10) is enforced both here and in
 * the service so a malformed payload is rejected at the boundary
 * with the canonical message.
 *
 * `cashierId` is intentionally permissive at the boundary — the
 * service overrides the value with `session.userId` for Staff
 * sessions (Req 4.4, Property 19), so a Staff caller cannot widen
 * scope by sending another user's id even when the schema accepts
 * it.
 */
const salesListSchema = z
  .object({
    from: isoDateSchema.optional(),
    to: isoDateSchema.optional(),
    paymentMethod: z.enum(PAYMENT_METHOD_VALUES).optional(),
    cashierId: cuidLikeSchema.optional(),
    search: z
      .string()
      .max(
        SALES_SEARCH_MAX_LENGTH,
        `Search must be ${SALES_SEARCH_MAX_LENGTH} characters or fewer`,
      )
      .optional(),
  })
  .strict()
  .refine(
    (v) => v.from === undefined || v.to === undefined || v.from <= v.to,
    {
      message: 'Invalid date range',
      path: ['to'],
    },
  );

/** `sales.detail` — `{ id }`. */
const salesDetailSchema = z
  .object({ id: cuidLikeSchema })
  .strict();

/** `sales.cancel` — `{ id }`. */
const salesCancelSchema = z
  .object({ id: cuidLikeSchema })
  .strict();

/** `sales.refund` — `{ id }`. */
const salesRefundSchema = z
  .object({ id: cuidLikeSchema })
  .strict();

/* ------------------------------------------------------------------ */
/* Staff schemas (Req 5.1–5.4, 5.5, 5.6, 5.7, 5.8, 5.9)                */
/* ------------------------------------------------------------------ */

/**
 * Staff username. Same length rules as the auth username (3..32 after
 * trim) but the message wording is shared so the renderer can render
 * one inline error for both surfaces.
 */
const staffUsernameSchema = z
  .string({ required_error: 'Username is required' })
  .transform((s) => s.trim())
  .pipe(
    z
      .string()
      .min(1, 'Username is required')
      .min(
        USERNAME_MIN_LENGTH,
        `Username must be ${USERNAME_MIN_LENGTH} to ${USERNAME_MAX_LENGTH} characters`,
      )
      .max(
        USERNAME_MAX_LENGTH,
        `Username must be ${USERNAME_MIN_LENGTH} to ${USERNAME_MAX_LENGTH} characters`,
      ),
  );

/**
 * Staff password. Length-checked but not trimmed (Req 3.1). Re-uses
 * the same Auth_Service constants so the error wording stays in sync
 * with the login surface.
 */
const staffPasswordSchema = z
  .string({ required_error: 'Password is required' })
  .min(1, 'Password is required')
  .min(
    PASSWORD_MIN_LENGTH,
    `Password must be ${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters`,
  )
  .max(
    PASSWORD_MAX_LENGTH,
    `Password must be ${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters`,
  );

/**
 * Optional display name. Trimmed; an empty trimmed string is
 * accepted and treated as "no display name" (the service stores
 * `NULL`). Zod's `optional()` allows `undefined`; an explicit `null`
 * would be rejected, but the contract type is `string | undefined`
 * so that path is unreachable from a well-typed caller.
 */
const staffDisplayNameSchema = z
  .string()
  .max(64, 'Display name must be 64 characters or fewer');

/** `staff.create` — `{ username, password, displayName? }`. */
const staffCreateSchema = z
  .object({
    username: staffUsernameSchema,
    password: staffPasswordSchema,
    displayName: staffDisplayNameSchema.optional(),
  })
  .strict();

/** `staff.update` — `{ id, patch: { username?, displayName? } }`. */
const staffUpdateSchema = z
  .object({
    id: cuidLikeSchema,
    patch: z
      .object({
        username: staffUsernameSchema.optional(),
        // `displayName` may be set to `null` to clear the value; the
        // contract type allows `string | null` per `StaffPatch` in
        // `src/shared/ipc/contracts.ts`.
        displayName: z.union([staffDisplayNameSchema, z.null()]).optional(),
      })
      .strict(),
  })
  .strict();

/** `staff.resetPassword` — `{ id, password }`. */
const staffResetPasswordSchema = z
  .object({
    id: cuidLikeSchema,
    password: staffPasswordSchema,
  })
  .strict();

/** `staff.deactivate` — `{ id }`. */
const staffDeactivateSchema = z
  .object({ id: cuidLikeSchema })
  .strict();

/** `staff.delete` — `{ id }`. */
const staffDeleteSchema = z
  .object({ id: cuidLikeSchema })
  .strict();

/** `staff.list` — empty payload. */
const staffListSchema = z.object({}).strict();

/* ------------------------------------------------------------------ */
/* Settings schemas (Req 21.2-21.7, 23)                              */
/* ------------------------------------------------------------------ */

const settingsKeySchema = z.enum([
  'cafeName',
  'cafeAddress',
  'cafePhone',
  'qrisImagePath',
  'defaultPrinterName',
  'receiptPaperSize',
  'autoPrintAfterPayment',
  'receiptCopyCount',
  'enableInteractionSounds',
  'updatedAt',
]);

const settingsGetSchema = z
  .object({
    keys: z.array(settingsKeySchema).optional(),
  })
  .strict();

const settingsUpdateSchema = z
  .object({
    patch: z
      .object({
        cafeName: z.string().optional(),
        cafeAddress: z.string().optional(),
        cafePhone: z.string().optional(),
        defaultPrinterName: z.union([z.string(), z.null()]).optional(),
        receiptPaperSize: z.enum(RECEIPT_PAPER_SIZE_VALUES).optional(),
        autoPrintAfterPayment: z.boolean().optional(),
        receiptCopyCount: z.number().int('Copy count must be an integer between 1 and 5').min(1, 'Copy count must be an integer between 1 and 5').max(5, 'Copy count must be an integer between 1 and 5').optional(),
        enableInteractionSounds: z.boolean().optional(),
      })
      .strict(),
    qrisImageBytes: imageBytesSchema
      .refine((b) => b.byteLength <= 2 * 1024 * 1024, 'Invalid QRIS image format or size')
      .optional(),
  })
  .strict();

/* ------------------------------------------------------------------ */
/* Report schemas (Req 17.1, 17.3, 17.6, 17.7)                         */
/* ------------------------------------------------------------------ */

/**
 * Calendar-strict period schema for `report.generatePdf`. Mirrors the
 * `bookkeeping.get` period schema so the two surfaces never drift
 * (Req 17.5 — data consistency invariant). The cross-field
 * `from <= to` invariant is enforced both here and in the
 * Report_Generator (Req 17.7); the canonical message wording is
 * "Invalid date range" so the renderer can surface a single inline
 * error regardless of which boundary fired first.
 */
const reportPeriodSchema = z
  .union([
    z.object({ kind: z.literal('today') }).strict(),
    z.object({ kind: z.literal('this_week') }).strict(),
    z.object({ kind: z.literal('this_month') }).strict(),
    z
      .object({
        kind: z.literal('custom'),
        from: isoDateSchema,
        to: isoDateSchema,
      })
      .strict(),
  ])
  .refine((v) => v.kind !== 'custom' || v.from <= v.to, {
    message: 'Invalid date range',
    path: ['to'],
  });

/**
 * `report.generatePdf` — `{ reportType, period, savePath }`. The
 * `reportType` enum is built from the tuple in
 * `@shared/domain/enums` so the schema and the dispatch table cannot
 * drift (Req 17.2). `savePath` is bounded so a malformed value is
 * rejected at the boundary; the Report_Generator additionally
 * confirms the parent directory is writable before any Bookkeeping
 * query runs (Req 17.4).
 */
const reportGeneratePdfSchema = z
  .object({
    reportType: z.enum(REPORT_TYPE_VALUES, {
      errorMap: () => ({ message: 'Invalid report type' }),
    }),
    period: reportPeriodSchema,
    savePath: z
      .string({ required_error: 'Save path must end with .pdf' })
      .min(1, 'Save path must end with .pdf')
      .max(4096, 'Save path is too long')
      .refine(
        (v) => v.toLowerCase().endsWith('.pdf'),
        'Save path must end with .pdf',
      ),
  })
  .strict();

/* ------------------------------------------------------------------ */
/* Printer schemas (Req 21.1, 21.8, 22.4)                              */
/* ------------------------------------------------------------------ */

/** `printer.list` — empty payload (Req 21.1). */
const printerListSchema = z.object({}).strict();

/** `printer.test` — empty payload (Req 21.8). */
const printerTestSchema = z.object({}).strict();

/**
 * `printer.printReceipt` — `{ orderId, copies? }`. `copies` is
 * bounded at the IPC boundary so a malformed value is rejected
 * before reaching `Printer_Service`. The service repeats the same
 * `[1, 5]` check defensively (Req 29.3, 29.4); the handler default
 * (`copies` omitted) is `1`, matching Req 22.4 (reprint always
 * prints exactly one copy).
 */
const printerPrintReceiptSchema = z
  .object({
    orderId: cuidLikeSchema,
    copies: z
      .number({ invalid_type_error: 'Copies must be an integer between 1 and 5' })
      .int('Copies must be an integer between 1 and 5')
      .min(1, 'Copies must be an integer between 1 and 5')
      .max(5, 'Copies must be an integer between 1 and 5')
      .optional(),
  })
  .strict();

/* ------------------------------------------------------------------ */
/* Database backup / restore schemas (Req 30.1, 30.2, 30.3, 30.5)      */
/* ------------------------------------------------------------------ */

/**
 * `database.backup` — `{ targetDir }`. The renderer obtains
 * `targetDir` from a native directory-picker dialog, so it is always
 * an absolute path on the local file system. We bound the length at
 * 4096 (POSIX `PATH_MAX`) and reject empty / whitespace-only strings
 * with the same wording `Database_Service` uses for its defensive
 * re-check (Req 29.3, 29.4). The directory-existence check is
 * deferred to the service so a stale dialog selection produces the
 * "directory does not exist" message rather than "validation
 * failed".
 */
const databaseBackupSchema = z
  .object({
    targetDir: z
      .string({ required_error: 'Backup target directory is required' })
      .min(1, 'Backup target directory is required')
      .max(4096, 'Backup target directory is too long'),
  })
  .strict();

/**
 * `database.restore` — `{ srcPath }`. Same length bound as
 * `databaseBackupSchema`. Magic-byte and integrity checks happen in
 * the service (Req 30.5) because the file content cannot be
 * inspected from a synchronous Zod refinement without blocking the
 * router thread.
 */
const databaseRestoreSchema = z
  .object({
    srcPath: z
      .string({ required_error: 'Backup file is required' })
      .min(1, 'Backup file is required')
      .max(4096, 'Backup file path is too long'),
  })
  .strict();

/* ------------------------------------------------------------------ */
/* Authoritative SCHEMAS map                                           */
/* ------------------------------------------------------------------ */

/**
 * Authoritative map of channel name → Zod schema. Keys MUST match
 * `ALLOWED_CHANNELS` exactly; the compile-time assertion below catches
 * drift. The `Record<IpcChannel, ...>` type means TypeScript also
 * complains if a real schema's key is misspelled.
 */
export const SCHEMAS: Readonly<Record<IpcChannel, z.ZodTypeAny>> = {
  // Initial setup
  'setup.createOwner': setupCreateOwnerSchema,

  // Authentication and session
  'auth.login': authLoginSchema,
  'auth.logout': authLogoutSchema,
  'auth.getSession': authGetSessionSchema,

  // Menu items
  'menu.create': menuCreateSchema,
  'menu.update': menuUpdateSchema,
  'menu.delete': menuDeleteSchema,
  'menu.list': menuListSchema,

  // Menu categories
  'category.create': categoryCreateSchema,
  'category.update': categoryUpdateSchema,
  'category.delete': categoryDeleteSchema,
  'category.list': categoryListSchema,

  // POS order creation
  'order.create': orderCreateSchema,
  'payment.confirmCash': paymentConfirmCashSchema,
  'payment.confirmQris': paymentConfirmQrisSchema,

  // PDF reports
  'report.generatePdf': reportGeneratePdfSchema,

  // Printers
  'printer.list': printerListSchema,
  'printer.test': printerTestSchema,
  'printer.printReceipt': printerPrintReceiptSchema,

  // Expenses
  'expense.create': expenseCreateSchema,
  'expense.update': expenseUpdateSchema,
  'expense.delete': expenseDeleteSchema,
  'expense.list': expenseListSchema,

  // Shifts
  'shift.create': shiftCreateSchema,
  'shift.update': shiftUpdateSchema,
  'shift.delete': shiftDeleteSchema,
  'shift.list': shiftListSchema,

  // Cafe events
  'event.create': eventCreateSchema,
  'event.update': eventUpdateSchema,
  'event.delete': eventDeleteSchema,
  'event.list': eventListSchema,

  // Staff management
  'staff.create': staffCreateSchema,
  'staff.update': staffUpdateSchema,
  'staff.resetPassword': staffResetPasswordSchema,
  'staff.deactivate': staffDeactivateSchema,
  'staff.delete': staffDeleteSchema,
  'staff.list': staffListSchema,

  // App settings
  'settings.get': settingsGetSchema,
  'settings.update': settingsUpdateSchema,

  // Dashboard / bookkeeping
  'dashboard.get': dashboardGetSchema,
  'bookkeeping.get': bookkeepingGetSchema,

  // Sales history
  'sales.list': salesListSchema,
  'sales.detail': salesDetailSchema,
  'sales.cancel': salesCancelSchema,
  'sales.refund': salesRefundSchema,

  // Backup / restore
  'database.backup': databaseBackupSchema,
  'database.restore': databaseRestoreSchema,
};

/**
 * Compile-time guard: every channel in `ALLOWED_CHANNELS` MUST appear
 * as a key in `SCHEMAS`. If a channel is added to `channels.ts` but not
 * here, this assertion fails to compile.
 */
type _AssertSchemasCover =
  (typeof ALLOWED_CHANNELS)[number] extends keyof typeof SCHEMAS
    ? true
    : never;
export const __ASSERT_SCHEMAS_COMPLETE: _AssertSchemasCover = true;
