// Feature: nefo-pos, Property 21: IPC and service-level validation parity
/**
 * Property test for IPC and service-level validation parity
 * (design §Correctness Properties — Property 21).
 *
 * Property statement (design.md):
 *
 *   For any channel `c` and any payload `p` that fails the channel's
 *   Zod schema, both the IPC router and the underlying service SHALL
 *   reject `p` with `error.code = 'VALIDATION'` and the failing field
 *   name in `error.field`, and no persisted row SHALL be modified.
 *
 * Validates: Requirements 29.1, 29.2, 29.3, 29.4
 *
 * Test strategy
 * --------------------------------------------------------------------
 * The property concerns parity of acceptance: a payload that fails the
 * IPC layer's Zod schema MUST also fail the service's defensive
 * re-validation, and vice versa (Req 29.3 / 29.4). We exercise this on
 * three representative Owner-only channels that have both a Zod schema
 * in `src/main/ipc/schemas.ts` AND a hand-written validator inside the
 * service:
 *
 *   - `category.create` — name (1..50 trimmed) + optional sortOrder
 *   - `event.create`    — title (1..100 trimmed), date (`IsoDate`),
 *                         optional description (≤500 chars)
 *   - `expense.create`  — category enum, amount (`MoneyString` > 0,
 *                         ≤ 999,999,999.99), date (`IsoDate`),
 *                         optional note (≤500 chars)
 *
 * For every iteration we:
 *
 *   1. Generate a payload that is either fully valid OR malformed in
 *      exactly one field. Single-field malformation lets us assert
 *      both layers agree on the SAME failing field — the property
 *      says "the failing field name", so a multi-field counter-example
 *      could mask a real divergence behind differing field-priority
 *      orders between Zod and the hand-written validators.
 *   2. Run the payload through the IPC router via `dispatch(channel,
 *      payload)`. The router guards against role first (Owner session
 *      is installed for the suite), then runs the Zod schema, then
 *      invokes the bound handler. The bound handler delegates to the
 *      service's method on the same in-memory Prisma stub used by the
 *      direct path.
 *   3. Call the same service method DIRECTLY with the same payload.
 *      This bypasses the IPC layer entirely so the service's
 *      defensive validators get exercised on the path Req 29.3
 *      describes ("SHALL each re-validate their inputs against the
 *      same constraints enforced at the IPC_Bridge layer").
 *   4. Assert one of two outcomes:
 *        - Both accept: IPC envelope is `{ ok: true }` AND the service
 *          method resolves without throwing.
 *        - Both reject: IPC envelope is
 *          `{ ok: false, error: { code: 'VALIDATION', field } }` AND
 *          the service throws a `ValidationError` whose `field`
 *          matches. Anything else (one accepts and the other rejects;
 *          one rejects with a different code; field names disagree)
 *          is a Property 21 counter-example.
 *   5. Assert no row was persisted by either side when the payload is
 *      rejected — Req 29.2 / 29.4 explicitly require "SHALL NOT
 *      modify any persisted data" on rejection.
 *
 * Why these channels
 * --------------------------------------------------------------------
 * The three picks cover the three fundamental validator shapes:
 *
 *   - Trimmed-string length bounds (`category.create`,
 *     `event.create`).
 *   - Strict `IsoDate` matching with calendar round-trip
 *     (`event.create`, `expense.create`).
 *   - `MoneyString` parsing with strict positivity and a 999,999,999.99
 *     cap (`expense.create`).
 *
 * Together they exercise the full surface of validators that gate the
 * write path — anything else (`menu.create`, `staff.create`,
 * `shift.create`, ...) reuses the same primitive validators internally,
 * so a parity bug in one of those primitives surfaces here regardless
 * of which channel it actually came from.
 *
 * Iteration count: `numRuns: 100`, the design's testing-strategy
 * minimum. Each iteration runs two synchronous validators plus a
 * single in-memory Prisma stub call, well within the `property`
 * project's 30-second budget.
 */
import fc from 'fast-check';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// `electron` is mocked because `router.ts` imports `ipcMain` at module
// load time. The dispatch function we test does not touch `ipcMain`
// (it is exported for unit tests, see `router.ts` docstring), but the
// import would fail in Node's vitest environment without this stub.
vi.mock('electron', () => ({
  ipcMain: {
    handle: vi.fn(),
    removeHandler: vi.fn(),
  },
}));

import { ALLOWED_CHANNELS, type IpcChannel } from '@shared/ipc/channels';
import { Role } from '@shared/domain/enums';
import type { SessionInfo } from '@shared/domain/types';

import {
  bindHandler,
  dispatch,
  setSessionProvider,
  unbindHandler,
} from './router';
import { ValidationError } from './errors';

import { CategoryService } from '../services/category.service';
import { EventService } from '../services/event.service';
import { ExpenseService } from '../services/expense.service';

/* ------------------------------------------------------------------ */
/* Prisma stub                                                         */
/* ------------------------------------------------------------------ */

/**
 * Single record kept by the in-memory Prisma stub. Every successful
 * service call appends one row to `mutationLog` so the property's
 * "no persisted row SHALL be modified on rejection" postcondition is
 * directly assertable.
 *
 * `model` matches the Prisma model name (`'menuCategory'`,
 * `'cafeEvent'`, `'expense'`); `method` is the mutating method
 * (`'create'` for these channels). The IPC role guard is bypassed by
 * installing an Owner session, so any mutation we see on a rejected
 * payload is a true parity violation, not a guard slip.
 */
interface MutationRecord {
  model: string;
  method: string;
}

/** Shared mutation log across both the dispatch and direct paths. */
const mutationLog: MutationRecord[] = [];

/**
 * Build the in-memory PrismaClient stub. We do NOT use a Proxy here
 * because the services this test targets touch a small, well-known
 * surface — explicit stubs make divergences obvious if a service
 * starts calling a method we don't model. The stub:
 *
 *   - returns `[]` from `findMany` so `ensureUniqueName` in
 *     `CategoryService` always passes (uniqueness is unrelated to
 *     Property 21 — it would be a `CONFLICT`, not `VALIDATION`).
 *   - records every successful `create` call in `mutationLog` so the
 *     property's "no row modified on rejection" postcondition is
 *     direct.
 *   - returns a row-shaped object so the service's projection
 *     (`mapCategory` / `mapEvent` / `mapExpense`) does not throw on a
 *     successful path.
 */
function makeClient(): unknown {
  const now = new Date('2025-05-10T12:00:00.000Z');
  const baseRow = {
    id: 'row_1',
    created_at: now,
    updated_at: now,
  };

  return {
    menuCategory: {
      findMany: vi.fn(async () => []),
      findFirst: vi.fn(async () => null),
      create: vi.fn(async ({ data }: { data: { name: string; sort_order: number } }) => {
        mutationLog.push({ model: 'menuCategory', method: 'create' });
        return { ...baseRow, ...data };
      }),
    },
    cafeEvent: {
      create: vi.fn(
        async ({
          data,
        }: {
          data: { title: string; date: Date; description: string | null };
        }) => {
          mutationLog.push({ model: 'cafeEvent', method: 'create' });
          return { ...baseRow, ...data };
        },
      ),
    },
    expense: {
      create: vi.fn(
        async ({
          data,
        }: {
          data: {
            category: string;
            amount: { toString(): string } | string;
            date: Date;
            note: string | null;
          };
        }) => {
          mutationLog.push({ model: 'expense', method: 'create' });
          // The service's `mapExpense` calls `row.amount.toString()`, so
          // the returned amount must respond to `.toString()`. A string
          // already satisfies that.
          const amountValue =
            typeof data.amount === 'string'
              ? data.amount
              : data.amount.toString();
          return {
            ...baseRow,
            ...data,
            amount: amountValue,
          };
        },
      ),
    },
  };
}

/* ------------------------------------------------------------------ */
/* Service instances + handler bindings                                */
/* ------------------------------------------------------------------ */

let client: ReturnType<typeof makeClient>;
let categoryService: CategoryService;
let eventService: EventService;
let expenseService: ExpenseService;

/**
 * Bind the three channels under test to the live service methods. The
 * router's `dispatch` then runs `guard → schema → handler`; the
 * handler simply forwards the parsed payload to the service so we
 * exercise the exact production path (the same wiring lives in
 * `registerServices.ts`).
 */
function bindServiceHandlers(): void {
  bindHandler('category.create', (payload) => categoryService.create(payload));
  bindHandler('event.create', (payload) => eventService.create(payload));
  bindHandler('expense.create', (payload) => expenseService.create(payload));
}

/* ------------------------------------------------------------------ */
/* Verdict comparison                                                  */
/* ------------------------------------------------------------------ */

/** Layer-agnostic verdict for a single payload. */
type Verdict =
  | { kind: 'accept' }
  | { kind: 'validation-reject'; field: string | undefined }
  | { kind: 'other-reject'; detail: string };

async function ipcVerdict(
  channel: IpcChannel,
  payload: unknown,
): Promise<Verdict> {
  const result = await dispatch(channel, payload);
  if (result.ok) return { kind: 'accept' };
  if (result.error.code === 'VALIDATION') {
    return { kind: 'validation-reject', field: result.error.field };
  }
  return {
    kind: 'other-reject',
    detail: `${result.error.code}: ${result.error.message}`,
  };
}

async function serviceVerdict(
  channel: IpcChannel,
  payload: unknown,
): Promise<Verdict> {
  try {
    switch (channel) {
      case 'category.create':
        await categoryService.create(payload as never);
        break;
      case 'event.create':
        await eventService.create(payload as never);
        break;
      case 'expense.create':
        await expenseService.create(payload as never);
        break;
      default:
        throw new Error(`Unsupported channel for parity test: ${channel}`);
    }
    return { kind: 'accept' };
  } catch (err) {
    if (err instanceof ValidationError) {
      return { kind: 'validation-reject', field: err.field };
    }
    return {
      kind: 'other-reject',
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Compare two verdicts and return a human-readable explanation when
 * they disagree, or `null` when parity holds. We treat
 * `'other-reject'` as a parity violation — the property requires both
 * layers to agree on `VALIDATION`, so a Prisma error or any other
 * code is, for the purpose of Property 21, a divergence the test
 * surfaces explicitly rather than swallows.
 */
function compareVerdicts(
  ipc: Verdict,
  service: Verdict,
): string | null {
  if (ipc.kind === 'accept' && service.kind === 'accept') return null;

  if (ipc.kind === 'validation-reject' && service.kind === 'validation-reject') {
    // Both reject with VALIDATION — parity at the code level. The
    // property additionally requires the failing field name to match.
    if (ipc.field !== service.field) {
      return `field mismatch: ipc=${ipc.field ?? 'undefined'} service=${service.field ?? 'undefined'}`;
    }
    return null;
  }

  return `verdict mismatch: ipc=${JSON.stringify(ipc)} service=${JSON.stringify(service)}`;
}

/* ------------------------------------------------------------------ */
/* Per-channel arbitraries                                            */
/* ------------------------------------------------------------------ */

/**
 * A tagged payload arbitrary. The tag tells the test-driver which
 * single field is expected to fail validation (or `'valid'` when the
 * payload is fully well-formed). Tags are not asserted directly — the
 * verdict comparison is the source of truth — but they make the
 * iteration count balance evident: every (channel, field) pair is
 * exercised on roughly equal weight.
 */
type TaggedPayload = { payload: unknown; tag: string };

/* ----- Shared building blocks ------------------------------------- */

/** Whitespace string of length 0..4. */
const whitespaceArb = fc.stringOf(
  fc.constantFrom(' ', '\t', '\n', '\r'),
  { minLength: 0, maxLength: 4 },
);

/** Calendar-valid `YYYY-MM-DD` (round-trip checked by both layers). */
const validIsoDateArb = fc
  .date({
    min: new Date('2020-01-01T00:00:00Z'),
    max: new Date('2030-12-31T23:59:59Z'),
    noInvalidDate: true,
  })
  .map((d) => d.toISOString().slice(0, 10));

/**
 * Calendar-INVALID date. The two layers reject:
 *   - non-strings,
 *   - mis-formatted strings (`'05/10/2025'`, `'2025-1-1'`, …),
 *   - calendar-invalid `YYYY-MM-DD` (`'2024-02-30'`, `'2025-13-40'`).
 * The `'2024-02-30'` style passes the regex but fails the round-trip
 * because `new Date('2024-02-30')` rolls forward into March.
 */
const invalidIsoDateArb = fc.oneof(
  fc.constantFrom('2024-02-30', '2025-13-01', '2025-00-15', '2025-04-31'),
  fc.constantFrom('05/10/2025', '2025/05/10', '2025-1-1', '2025-05', ''),
  fc.string({ minLength: 1, maxLength: 9 }).filter((s) => !/^\d{4}-\d{2}-\d{2}$/.test(s)),
);

/** Money string in `[0, 999_999_999.99]` accepted by both layers. */
const validMoneyArb = fc.constantFrom(
  '0.01',
  '1',
  '1.50',
  '99.99',
  '100.00',
  '999999999.99',
  '500000000',
);

/**
 * Money string accepted by `moneyStringSchema` and `validateAmount`'s
 * regex BUT strictly equal to zero — these are valid "money strings"
 * but invalid expense amounts (Req 14.3 requires strictly positive).
 * Both layers must reject equally, with `field = 'amount'`.
 */
const zeroMoneyArb = fc.constantFrom('0', '0.0', '0.00');

/**
 * Malformed money string: bad regex shape, leading zeros, more than
 * two decimals, negative, non-numeric, etc. Both layers reject these
 * with `field = 'amount'`.
 */
const malformedMoneyArb = fc.oneof(
  fc.constantFrom('-1', '-0.50', '01', '1.', '1.234', 'abc', '1e5', '', ' '),
  fc.constantFrom('1000000000', '999999999.999', '99999999999'),
);

/** Note string of bounded length the service trims to NULL on empty. */
const validNoteArb = fc.option(
  fc.string({ minLength: 0, maxLength: 500 }),
  { nil: null },
);

/** Note that exceeds the 500-character cap (Req 14.1, 19.3). */
const tooLongNoteArb = fc
  .string({ minLength: 501, maxLength: 600 })
  // Pad with non-whitespace so trim() doesn't reduce length below 500.
  .map((s) => s.replace(/\s/g, 'x'));

/** Description bounds shared between event/description and expense/note. */
const validDescriptionArb = validNoteArb;
const tooLongDescriptionArb = tooLongNoteArb;

/* ----- category.create -------------------------------------------- */

const validCategoryNameArb = fc
  .stringMatching(/^[A-Za-z][A-Za-z0-9 _.-]{0,40}$/)
  .filter((s) => s.trim().length >= 1 && s.trim().length <= 50);

/**
 * Names that fail validation: empty, whitespace-only, or > 50
 * characters after trim. The 50-cap branch is built by padding with a
 * non-whitespace tail so `trim()` does not collapse the input back
 * inside the bound.
 */
const invalidCategoryNameArb = fc.oneof(
  fc.constant(''),
  whitespaceArb,
  fc
    .stringOf(fc.constantFrom('a', 'B', '1', '_'), { minLength: 51, maxLength: 80 }),
);

const validSortOrderArb = fc.oneof(
  fc.constant(undefined),
  fc.integer({ min: 0, max: 100 }),
);

/** sortOrder that fails: negative, non-integer, or non-number. */
const invalidSortOrderArb = fc.oneof(
  fc.integer({ min: -100, max: -1 }),
  fc.double({ min: 0.01, max: 9.99, noNaN: true, noDefaultInfinity: true }),
);

const categoryCreateArb: fc.Arbitrary<TaggedPayload> = fc.oneof(
  // Valid payload — both layers must accept.
  fc.record({ name: validCategoryNameArb, sortOrder: validSortOrderArb })
    .map((p) => ({ payload: p, tag: 'valid' })),
  // Invalid name, valid sortOrder — both layers reject with `field = 'name'`.
  fc.record({ name: invalidCategoryNameArb, sortOrder: validSortOrderArb })
    .map((p) => ({ payload: p, tag: 'invalid-name' })),
  // Valid name, invalid sortOrder — both layers reject with `field = 'sortOrder'`.
  fc.record({ name: validCategoryNameArb, sortOrder: invalidSortOrderArb })
    .map((p) => ({ payload: p, tag: 'invalid-sortOrder' })),
);

/* ----- event.create ----------------------------------------------- */

const validEventTitleArb = fc
  .stringMatching(/^[A-Za-z][A-Za-z0-9 _.-]{0,80}$/)
  .filter((s) => s.trim().length >= 1 && s.trim().length <= 100);

const invalidEventTitleArb = fc.oneof(
  fc.constant(''),
  whitespaceArb,
  fc
    .stringOf(fc.constantFrom('a', 'B', '1', '_'), { minLength: 101, maxLength: 150 }),
);

const eventCreateArb: fc.Arbitrary<TaggedPayload> = fc.oneof(
  // Valid — both accept.
  fc.record({
    title: validEventTitleArb,
    date: validIsoDateArb,
    description: validDescriptionArb,
  }).map((p) => ({ payload: p, tag: 'valid' })),
  // Invalid title — `field = 'title'`.
  fc.record({
    title: invalidEventTitleArb,
    date: validIsoDateArb,
    description: validDescriptionArb,
  }).map((p) => ({ payload: p, tag: 'invalid-title' })),
  // Invalid date — `field = 'date'`.
  fc.record({
    title: validEventTitleArb,
    date: invalidIsoDateArb,
    description: validDescriptionArb,
  }).map((p) => ({ payload: p, tag: 'invalid-date' })),
  // Description too long — `field = 'description'`.
  fc.record({
    title: validEventTitleArb,
    date: validIsoDateArb,
    description: tooLongDescriptionArb,
  }).map((p) => ({ payload: p, tag: 'invalid-description' })),
);

/* ----- expense.create --------------------------------------------- */

/** Allowed `ExpenseCategory` values (must match the Prisma + shared enum). */
const validExpenseCategoryArb = fc.constantFrom(
  'SALARY',
  'INGREDIENTS',
  'MAINTENANCE',
  'ELECTRICITY',
  'WATER',
  'RENT',
  'EVENT',
  'OTHER',
);

/** Anything that is NOT one of the eight valid categories. */
const invalidExpenseCategoryArb = fc.oneof(
  fc.constant(''),
  fc.constantFrom('salary', 'ingredients', 'FOOD', 'TAX', 'UNKNOWN'),
  fc
    .stringMatching(/^[A-Z]{2,16}$/)
    .filter(
      (s) =>
        ![
          'SALARY',
          'INGREDIENTS',
          'MAINTENANCE',
          'ELECTRICITY',
          'WATER',
          'RENT',
          'EVENT',
          'OTHER',
        ].includes(s),
    ),
);

const expenseCreateArb: fc.Arbitrary<TaggedPayload> = fc.oneof(
  // Valid payload — both accept.
  fc.record({
    category: validExpenseCategoryArb,
    amount: validMoneyArb,
    date: validIsoDateArb,
    note: validNoteArb,
  }).map((p) => ({ payload: p, tag: 'valid' })),
  // Invalid category — `field = 'category'`.
  fc.record({
    category: invalidExpenseCategoryArb,
    amount: validMoneyArb,
    date: validIsoDateArb,
    note: validNoteArb,
  }).map((p) => ({ payload: p, tag: 'invalid-category' })),
  // Zero amount — passes regex but fails strict-positivity. Both
  // layers must reject with `field = 'amount'`.
  fc.record({
    category: validExpenseCategoryArb,
    amount: zeroMoneyArb,
    date: validIsoDateArb,
    note: validNoteArb,
  }).map((p) => ({ payload: p, tag: 'zero-amount' })),
  // Malformed amount — `field = 'amount'`.
  fc.record({
    category: validExpenseCategoryArb,
    amount: malformedMoneyArb,
    date: validIsoDateArb,
    note: validNoteArb,
  }).map((p) => ({ payload: p, tag: 'malformed-amount' })),
  // Invalid date — `field = 'date'`.
  fc.record({
    category: validExpenseCategoryArb,
    amount: validMoneyArb,
    date: invalidIsoDateArb,
    note: validNoteArb,
  }).map((p) => ({ payload: p, tag: 'invalid-date' })),
  // Note too long — `field = 'note'`.
  fc.record({
    category: validExpenseCategoryArb,
    amount: validMoneyArb,
    date: validIsoDateArb,
    note: tooLongNoteArb,
  }).map((p) => ({ payload: p, tag: 'invalid-note' })),
);

/* ------------------------------------------------------------------ */
/* Lifecycle                                                          */
/* ------------------------------------------------------------------ */

const ownerSession: SessionInfo = {
  userId: 'owner_1',
  username: 'owner',
  role: Role.OWNER,
};

beforeAll(() => {
  // Owner session for every iteration — the channels under test are
  // Owner-only at the role-guard layer, but the property is about
  // validation parity, not RBAC. Setting Owner once means the role
  // guard never short-circuits and we always reach the schema layer.
  setSessionProvider(() => ownerSession);
});

beforeEach(() => {
  client = makeClient();
  categoryService = new CategoryService(client as never);
  eventService = new EventService(client as never);
  expenseService = new ExpenseService(client as never);
  bindServiceHandlers();
  mutationLog.length = 0;
});

afterEach(() => {
  for (const channel of ALLOWED_CHANNELS) {
    unbindHandler(channel);
  }
});

/* ------------------------------------------------------------------ */
/* Property 21                                                         */
/* ------------------------------------------------------------------ */

/**
 * Helper used by every property body: drive a single tagged payload
 * through both layers, compare verdicts, and assert the rejection
 * postcondition (no row mutated). Returns `true` on parity, `false`
 * (with a helpful annotation in the failure message) otherwise.
 */
async function assertParity(
  channel: IpcChannel,
  tagged: TaggedPayload,
): Promise<boolean> {
  // Reset the mutation log between IPC and direct passes so the
  // "no row modified on rejection" check on each path is independent.
  mutationLog.length = 0;
  const ipc = await ipcVerdict(channel, tagged.payload);
  const ipcMutations = mutationLog.length;

  mutationLog.length = 0;
  const service = await serviceVerdict(channel, tagged.payload);
  const serviceMutations = mutationLog.length;

  const mismatch = compareVerdicts(ipc, service);
  if (mismatch !== null) {
    // `expect.fail` is unavailable in `fc.asyncProperty` — return false
    // so fast-check captures the counter-example with the tagged input.
    // The helper returns false; the caller's outer assertion produces
    // the failure message including the offending payload + tag.
    return false;
  }

  // Postcondition for rejection branches: no row may persist. The
  // mutation log is reset above, so a non-zero count proves the
  // service reached its Prisma stub even though it should have thrown.
  if (ipc.kind !== 'accept' && ipcMutations !== 0) return false;
  if (service.kind !== 'accept' && serviceMutations !== 0) return false;

  return true;
}

describe('Property 21: IPC and service-level validation parity', () => {
  it(
    'category.create: IPC schema and service validator reject the same payloads with the same field name',
    async () => {
      await fc.assert(
        fc.asyncProperty(categoryCreateArb, async (tagged) =>
          assertParity('category.create', tagged),
        ),
        { numRuns: 100 },
      );
    },
    30_000,
  );

  it(
    'event.create: IPC schema and service validator reject the same payloads with the same field name',
    async () => {
      await fc.assert(
        fc.asyncProperty(eventCreateArb, async (tagged) =>
          assertParity('event.create', tagged),
        ),
        { numRuns: 100 },
      );
    },
    30_000,
  );

  it(
    'expense.create: IPC schema and service validator reject the same payloads with the same field name',
    async () => {
      await fc.assert(
        fc.asyncProperty(expenseCreateArb, async (tagged) =>
          assertParity('expense.create', tagged),
        ),
        { numRuns: 100 },
      );
    },
    30_000,
  );

  /**
   * Boundary regression: deterministic walks at the exact edges of the
   * length and value bounds. fast-check rarely lands on these inputs
   * by chance in 100 iterations (e.g. trim().length === 50 requires
   * exact length plus optional whitespace), so we drive them directly.
   * A regression that flips a `<= MAX` comparison to `< MAX` would
   * survive the random property but fail here.
   */
  it('boundary regressions: shared edge cases match between IPC and service', async () => {
    const cases: Array<{
      channel: IpcChannel;
      payload: unknown;
      shouldAccept: boolean;
      expectedField?: string;
      label: string;
    }> = [
      // category.create — name boundaries
      {
        channel: 'category.create',
        payload: { name: 'a' },
        shouldAccept: true,
        label: 'category name 1 char',
      },
      {
        channel: 'category.create',
        payload: { name: 'a'.repeat(50) },
        shouldAccept: true,
        label: 'category name 50 chars (== max)',
      },
      {
        channel: 'category.create',
        payload: { name: 'a'.repeat(51) },
        shouldAccept: false,
        expectedField: 'name',
        label: 'category name 51 chars (> max)',
      },
      {
        channel: 'category.create',
        payload: { name: '   ' },
        shouldAccept: false,
        expectedField: 'name',
        label: 'category name whitespace-only',
      },
      // event.create — title boundaries
      {
        channel: 'event.create',
        payload: { title: 'a', date: '2025-05-10' },
        shouldAccept: true,
        label: 'event title 1 char',
      },
      {
        channel: 'event.create',
        payload: { title: 'a'.repeat(100), date: '2025-05-10' },
        shouldAccept: true,
        label: 'event title 100 chars (== max)',
      },
      {
        channel: 'event.create',
        payload: { title: 'a'.repeat(101), date: '2025-05-10' },
        shouldAccept: false,
        expectedField: 'title',
        label: 'event title 101 chars (> max)',
      },
      // event.create — calendar-invalid date that passes regex but
      // fails round-trip on both layers.
      {
        channel: 'event.create',
        payload: { title: 'concert', date: '2024-02-30' },
        shouldAccept: false,
        expectedField: 'date',
        label: 'event date Feb 30 rolls forward',
      },
      // expense.create — amount boundaries
      {
        channel: 'expense.create',
        payload: {
          category: 'OTHER',
          amount: '0.01',
          date: '2025-05-10',
        },
        shouldAccept: true,
        label: 'expense amount 0.01 (just above zero)',
      },
      {
        channel: 'expense.create',
        payload: {
          category: 'OTHER',
          amount: '999999999.99',
          date: '2025-05-10',
        },
        shouldAccept: true,
        label: 'expense amount at max',
      },
      {
        channel: 'expense.create',
        payload: {
          category: 'OTHER',
          amount: '0',
          date: '2025-05-10',
        },
        shouldAccept: false,
        expectedField: 'amount',
        label: 'expense amount exactly zero',
      },
      {
        channel: 'expense.create',
        payload: {
          category: 'OTHER',
          amount: '1000000000',
          date: '2025-05-10',
        },
        shouldAccept: false,
        expectedField: 'amount',
        label: 'expense amount above max',
      },
      {
        channel: 'expense.create',
        payload: {
          category: 'INVALID_CATEGORY',
          amount: '10',
          date: '2025-05-10',
        },
        shouldAccept: false,
        expectedField: 'category',
        label: 'expense category not in enum',
      },
    ];

    for (const c of cases) {
      mutationLog.length = 0;
      const ipc = await ipcVerdict(c.channel, c.payload);
      const ipcMutations = mutationLog.length;

      mutationLog.length = 0;
      const service = await serviceVerdict(c.channel, c.payload);
      const serviceMutations = mutationLog.length;

      if (c.shouldAccept) {
        expect(ipc.kind, c.label).toBe('accept');
        expect(service.kind, c.label).toBe('accept');
      } else {
        expect(ipc.kind, c.label).toBe('validation-reject');
        expect(service.kind, c.label).toBe('validation-reject');
        if (
          ipc.kind === 'validation-reject' &&
          service.kind === 'validation-reject'
        ) {
          expect(ipc.field, c.label).toBe(c.expectedField);
          expect(service.field, c.label).toBe(c.expectedField);
        }
        // Both layers must leave the database untouched on rejection.
        expect(ipcMutations, c.label).toBe(0);
        expect(serviceMutations, c.label).toBe(0);
      }
    }
  });
});
