// Feature: nefo-pos, Property 28: Receipt copy count fidelity
/**
 * Property test for receipt copy count fidelity
 * (design §Correctness Properties — Property 28, task 5.6).
 *
 * Property statement (design.md §Property 28):
 *
 *   *For any* `auto_print_after_payment` invocation with
 *   `receipt_copy_count = n in [1, 5]`, the `PrinterBackend.print`
 *   method is invoked exactly `n` times for that Order. *For any*
 *   reprint triggered from Sales History, `PrinterBackend.print` is
 *   invoked exactly once regardless of `receipt_copy_count`.
 *
 * Validates: Requirements 22.3, 22.4
 *
 * Why this test exists alongside the unit suite
 * --------------------------------------------------------------------
 * `printer.service.test.ts` covers the canonical copy-count fixtures
 * (default = 1 for reprint, copies = 3 for auto-print) with a
 * hand-rolled fake backend. Property 28 pins the *universal* claim:
 * for *every* `n in [1, 5]` and *every* reprint regardless of
 * `receipt_copy_count`, the call count to `PrinterBackend.print`
 * matches the expected total. A regression that, for example,
 * forgets to clamp the auto-print loop to `receipt_copy_count`,
 * silently double-prints on reprint, or off-by-ones at the loop
 * boundary would slip past a single-fixture suite but is exactly the
 * kind of bug fast-check should surface here.
 *
 * Test strategy
 * --------------------------------------------------------------------
 * The property is exercised through `PrinterServiceImpl` directly
 * with all dependencies stubbed:
 *
 *   1. **Backend stub** — a `PrinterBackend` whose `print(...)` is a
 *      `vi.fn()`. Every invocation is captured so we can assert on
 *      `print.mock.calls.length`. The stub resolves successfully on
 *      every call so the loop never aborts mid-flight (Req 22.5
 *      abort behaviour is covered by the unit suite — Property 28
 *      is about the happy-path call count).
 *   2. **Settings reader injection** — `PrinterServiceImpl` accepts a
 *      `readSettings` option that returns a fixed
 *      `PrinterSettingsView`. Each iteration builds a fresh view
 *      with `receipt_copy_count = n` (drawn from `copyCountArb`,
 *      `[1, 5]` with the boundaries `1` and `5` emitted explicitly)
 *      so no Prisma row needs to be seeded.
 *   3. **Order fixture** — a single canonical Order with `items` and
 *      `payment` shaped like the projection in `printer.service.ts`.
 *      The Order content is irrelevant to Property 28; the formatter
 *      only contributes the `bytes` argument that the stub backend
 *      ignores. Holding the Order fixed across iterations isolates
 *      the property to "how many times does the loop call
 *      `print`?" without coupling the iteration to receipt-content
 *      generation (already covered by Property 27).
 *
 * For each iteration:
 *
 *   - **Auto-print branch** — call `svc.autoPrintIfEnabled(orderId)`
 *     and assert `print.mock.calls.length === n`. The auto-print
 *     hook reads `receipt_copy_count` from settings and forwards it
 *     to `printReceipt`, so the call count must match `n` exactly
 *     (Req 22.3).
 *   - **Reprint branch** — call `svc.printReceipt({ orderId })`
 *     (with `copies` omitted to match the Sales History reprint
 *     contract) and assert `print.mock.calls.length === 1`,
 *     regardless of the `receipt_copy_count` configured for the
 *     same iteration (Req 22.4).
 *
 * Each `it` block uses a separate `fc.assert` so a counter-example
 * for one branch is unambiguously attributed to that branch. Both
 * branches reuse `copyCountArb` from `src/test/arbs.ts` so the
 * iteration space is identical.
 *
 * `numRuns` is set to 200. Each iteration is synchronous validation
 * plus three `vi.fn` pushes, so the suite runs in well under the
 * `property` project's 30-second budget while letting fast-check
 * cycle multiple times across the five-element `copyCountArb`
 * domain (boundaries `1` and `5` are emitted explicitly so each run
 * exercises them).
 *
 * Edge cases intentionally NOT covered here
 * --------------------------------------------------------------------
 *   - Backend failure mid-loop (Req 22.5 abort) — covered by the
 *     unit suite. Property 28 is about the universal call-count
 *     claim under a healthy backend.
 *   - Persisted `receipt_copy_count` outside `[1, 5]` (clamping in
 *     `clampCopyCount`) — covered by the unit suite ("clamps an
 *     out-of-range stored copy count into [1, 5]"). Property 28
 *     uses `copyCountArb` which is already constrained to the valid
 *     domain.
 *   - `auto_print_after_payment === false` (no print at all) —
 *     covered by the unit suite. Property 28's universally-quantified
 *     claim is over invocations where auto-print *is* enabled, so
 *     `auto_print_after_payment` is fixed to `true` here.
 */
import fc from 'fast-check';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';

import { ReceiptPaperSize } from '@shared/domain/enums';

import { copyCountArb } from '../../../test/arbs';

import {
  DEFAULT_PRINTER_BACKEND_ID,
  PrinterBackendId,
  type PrinterBackend,
  type PrintRequest,
} from './PrinterBackend';
import {
  PrinterServiceImpl,
  type PrinterSettingsView,
} from './printer.service';
import { PrinterBackendRegistry } from './registry';

/* ------------------------------------------------------------------ */
/* Fixtures                                                            */
/* ------------------------------------------------------------------ */

/**
 * Build a stub `PrinterBackend` whose `print` is a vi.fn that resolves
 * successfully on every call. The mock instance is returned alongside
 * the backend so the property body can assert on `print.mock.calls`.
 */
function makeStubBackend(): {
  readonly backend: PrinterBackend;
  readonly print: ReturnType<typeof vi.fn>;
} {
  const print = vi.fn(async (_req: PrintRequest) => {
    /* resolve successfully — Property 28 covers the happy path */
  });
  const backend: PrinterBackend = {
    id: PrinterBackendId.ESCPOS,
    displayName: 'stub',
    list: async () => [{ name: 'Stub Printer', isDefault: true }],
    print,
  };
  return { backend, print };
}

/** Build a registry pre-populated with `backend`. */
function makeRegistry(backend: PrinterBackend): PrinterBackendRegistry {
  const r = new PrinterBackendRegistry();
  r.register(backend);
  return r;
}

/**
 * Canonical Prisma stand-in. The Order projection mirrors the shape
 * `printer.service.ts.projectOrder` reads. The contents are
 * deliberately fixed across iterations because Property 28 is about
 * call counts, not about the formatted-byte content (Property 27
 * covers that).
 */
function makeDb(): unknown {
  const baseDate = new Date('2024-05-12T10:30:00.000Z');
  const orderRow = {
    id: 'o_1',
    order_number: '20240512-0001',
    cashier_id: 'u_1',
    status: 'PAID',
    subtotal: { toString: () => '25000' },
    discount: { toString: () => '0' },
    final_price: { toString: () => '25000' },
    payment_method: 'CASH',
    created_at: baseDate,
    cancelled_by: null,
    cancelled_at: null,
    refunded_by: null,
    refunded_at: null,
    items: [
      {
        id: 'oi_1',
        order_id: 'o_1',
        menu_item_id: 'm_1',
        menu_name_snapshot: 'Espresso',
        price_snapshot: { toString: () => '25000' },
        quantity: 1,
        note: null,
      },
    ],
    payment: {
      id: 'p_1',
      order_id: 'o_1',
      method: 'CASH',
      cash_received: { toString: () => '30000' },
      change_amount: { toString: () => '5000' },
      qris_reference_note: null,
      confirmed_by: 'u_1',
      confirmed_at: baseDate,
    },
  };
  return {
    appSettings: { findUnique: vi.fn() },
    order: { findUnique: vi.fn(async () => orderRow) },
  };
}

/**
 * Build a `PrinterSettingsView` with `receipt_copy_count = n` and
 * `auto_print_after_payment = true`. All other fields are
 * deterministic — Property 28 is invariant to cafe identity, paper
 * size, and the printer backend id.
 */
function makeSettings(n: number): PrinterSettingsView {
  return {
    cafe_name: 'NEFO Cafe',
    cafe_address: 'Jalan Mawar 1',
    cafe_phone: '0800-555-0100',
    default_printer_name: 'Stub Printer',
    receipt_paper_size: ReceiptPaperSize.MM_80,
    auto_print_after_payment: true,
    receipt_copy_count: n,
    printer_backend: DEFAULT_PRINTER_BACKEND_ID,
  };
}

/**
 * Silence the `console.error` calls that `autoPrintIfEnabled` emits on
 * unexpected failures so the test output stays clean. Property 28
 * never triggers that branch (the stub backend always resolves) but
 * the spy is cheap insurance against a regression that would
 * otherwise pollute CI logs.
 */
let consoleErrorSpy: ReturnType<typeof vi.spyOn> | null = null;

beforeEach(() => {
  consoleErrorSpy = vi
    .spyOn(console, 'error')
    .mockImplementation(() => undefined);
});

afterEach(() => {
  consoleErrorSpy?.mockRestore();
  consoleErrorSpy = null;
  vi.restoreAllMocks();
});

/* ------------------------------------------------------------------ */
/* Property 28                                                         */
/* ------------------------------------------------------------------ */

describe('Property 28: Receipt copy count fidelity', () => {
  it('autoPrintIfEnabled invokes PrinterBackend.print exactly receipt_copy_count times for any n in [1, 5] (Req 22.3)', async () => {
    await fc.assert(
      fc.asyncProperty(copyCountArb, async (n) => {
        const { backend, print } = makeStubBackend();
        const svc = new PrinterServiceImpl(
          makeDb() as never,
          makeRegistry(backend),
          { readSettings: async () => makeSettings(n) },
        );

        await svc.autoPrintIfEnabled('o_1');

        expect(print).toHaveBeenCalledTimes(n);
      }),
      { numRuns: 200 },
    );
  });

  it('printReceipt without copies invokes PrinterBackend.print exactly once regardless of receipt_copy_count (Req 22.4)', async () => {
    await fc.assert(
      fc.asyncProperty(copyCountArb, async (n) => {
        const { backend, print } = makeStubBackend();
        const svc = new PrinterServiceImpl(
          makeDb() as never,
          makeRegistry(backend),
          { readSettings: async () => makeSettings(n) },
        );

        // Sales History reprint: `copies` omitted ⇒ defaults to 1.
        await svc.printReceipt({ orderId: 'o_1' });

        expect(print).toHaveBeenCalledTimes(1);
      }),
      { numRuns: 200 },
    );
  });
});
