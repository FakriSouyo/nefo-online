/**
 * Unit tests for `Printer_Service` (task 5.5; Req 21.1, 21.8, 21.9,
 * 21.10, 22.1, 22.3, 22.4, 22.5, 22.7).
 *
 * The service is exercised against a hand-rolled fixture
 * `PrinterBackend` that records every `print(...)` call, plus a
 * fake settings reader and a minimal Prisma fixture. This keeps each
 * test deterministic and millisecond-fast — the integration suite
 * (design §Test Strategy → "Printer backend swap") covers the live
 * SQLite path separately.
 *
 * Coverage:
 *
 *   - `list({})` resolves through the configured backend
 *     (Req 21.1, 31.3).
 *   - `test({})` rejects with `IoError('No printer configured')`
 *     when `default_printer_name` is missing (Req 21.9), prints a
 *     test receipt otherwise (Req 21.8), and propagates backend
 *     `IoError` for "Printer not found or offline" (Req 21.10).
 *   - `printReceipt({ orderId, copies? })` enforces copy count
 *     fidelity (Req 22.3, 22.4 — 1 copy default for reprint, N
 *     copies for auto-print), validates the orderId / copies
 *     bounds, returns `NotFoundError` for missing rows, and aborts
 *     the loop the moment one copy fails (Req 22.5).
 *   - The 30s timeout (`Req 22.7`) is verified by configuring a
 *     1ms budget and asserting the wrapper raises
 *     `TimeoutError('Print timed out')`.
 *   - The auto-print hook (`autoPrintIfEnabled`) honours
 *     `auto_print_after_payment` (Req 22.1), forwards
 *     `receipt_copy_count` (Req 22.3), and SWALLOWS print failures
 *     so the just-persisted Order / Payment are never altered
 *     (Req 22.5).
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';

import {
  IoError,
  NotFoundError,
  TimeoutError,
  ValidationError,
} from '../../ipc/errors';

import {
  DEFAULT_PRINTER_BACKEND_ID,
  PrinterBackendId,
  type PrinterBackend,
  type PrintRequest,
} from './PrinterBackend';
import {
  buildTestPrintBytes,
  PrinterServiceImpl,
  type PrinterSettingsView,
} from './printer.service';
import { PrinterBackendRegistry } from './registry';

/* ------------------------------------------------------------------ */
/* Fixtures                                                            */
/* ------------------------------------------------------------------ */

interface FakeBackend extends PrinterBackend {
  readonly calls: PrintRequest[];
  failOnAttempt: number | null;
  failError: Error | null;
  printDelayMs: number;
}

function makeFakeBackend(
  overrides: Partial<FakeBackend> = {},
): FakeBackend {
  const calls: PrintRequest[] = [];
  const fake: FakeBackend = {
    id: PrinterBackendId.ESCPOS,
    displayName: 'fake',
    calls,
    failOnAttempt: null,
    failError: null,
    printDelayMs: 0,
    list: async () => [
      { name: 'Test Printer', isDefault: true },
      { name: 'Other Printer', isDefault: false },
    ],
    print: async (req: PrintRequest) => {
      calls.push(req);
      const idx = calls.length - 1;
      if (fake.printDelayMs > 0) {
        await new Promise((r) => setTimeout(r, fake.printDelayMs));
      }
      if (fake.failOnAttempt === idx && fake.failError) {
        throw fake.failError;
      }
    },
    ...overrides,
  };
  return fake;
}

function makeRegistry(backend: PrinterBackend): PrinterBackendRegistry {
  const r = new PrinterBackendRegistry();
  r.register(backend);
  return r;
}

const baseSettings: PrinterSettingsView = {
  cafe_name: 'NEFO Cafe',
  cafe_address: 'Jalan Mawar 1',
  cafe_phone: '0800-555-0100',
  default_printer_name: 'Test Printer',
  receipt_paper_size: '80mm',
  auto_print_after_payment: true,
  receipt_copy_count: 2,
  printer_backend: DEFAULT_PRINTER_BACKEND_ID,
};

/** Build a minimal Prisma stand-in used by the service for `findUnique`. */
function makeDb(orderRow: unknown = makeOrderRow()): unknown {
  const db = {
    appSettings: {
      findUnique: vi.fn(),
    },
    order: {
      findUnique: vi.fn(async () => orderRow),
    },
  };
  return db;
}

function makeOrderRow(overrides: Record<string, unknown> = {}): unknown {
  const baseDate = new Date('2024-05-12T10:30:00.000Z');
  return {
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
    ...overrides,
  };
}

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
/* buildTestPrintBytes                                                  */
/* ------------------------------------------------------------------ */

describe('buildTestPrintBytes', () => {
  it('produces ESC/POS bytes starting with init and ending with cut', () => {
    const bytes = buildTestPrintBytes(baseSettings);
    expect(bytes[0]).toBe(0x1b);
    expect(bytes[1]).toBe(0x40);
    // GS V 0x42 0x00 — full cut sequence at end
    expect(bytes.slice(-4)).toEqual(Uint8Array.of(0x1d, 0x56, 0x42, 0x00));
  });
});

/* ------------------------------------------------------------------ */
/* list                                                                 */
/* ------------------------------------------------------------------ */

describe('PrinterServiceImpl.list', () => {
  it('returns printers from the configured backend (Req 21.1)', async () => {
    const backend = makeFakeBackend();
    const svc = new PrinterServiceImpl(
      makeDb() as never,
      makeRegistry(backend),
      { readSettings: async () => baseSettings },
    );
    const result = await svc.list({});
    expect(result.printers).toEqual([
      { name: 'Test Printer', isDefault: true },
      { name: 'Other Printer', isDefault: false },
    ]);
  });

  it('returns an empty list when the backend reports none (Req 21.1)', async () => {
    const backend = makeFakeBackend({ list: async () => [] });
    const svc = new PrinterServiceImpl(
      makeDb() as never,
      makeRegistry(backend),
      { readSettings: async () => baseSettings },
    );
    const result = await svc.list({});
    expect(result.printers).toEqual([]);
  });
});

/* ------------------------------------------------------------------ */
/* test                                                                 */
/* ------------------------------------------------------------------ */

describe('PrinterServiceImpl.test', () => {
  it('rejects with IoError when no default printer is set (Req 21.9)', async () => {
    const backend = makeFakeBackend();
    const svc = new PrinterServiceImpl(
      makeDb() as never,
      makeRegistry(backend),
      {
        readSettings: async () => ({
          ...baseSettings,
          default_printer_name: null,
        }),
      },
    );
    await expect(svc.test({})).rejects.toBeInstanceOf(IoError);
    await expect(svc.test({})).rejects.toThrow(/No printer configured/);
    expect(backend.calls.length).toBe(0);
  });

  it('also rejects when the configured name is whitespace-only', async () => {
    const backend = makeFakeBackend();
    const svc = new PrinterServiceImpl(
      makeDb() as never,
      makeRegistry(backend),
      {
        readSettings: async () => ({
          ...baseSettings,
          default_printer_name: '   ',
        }),
      },
    );
    await expect(svc.test({})).rejects.toThrow(/No printer configured/);
    expect(backend.calls.length).toBe(0);
  });

  it('prints a test receipt when configured (Req 21.8)', async () => {
    const backend = makeFakeBackend();
    const svc = new PrinterServiceImpl(
      makeDb() as never,
      makeRegistry(backend),
      { readSettings: async () => baseSettings },
    );
    await svc.test({});
    expect(backend.calls.length).toBe(1);
    expect(backend.calls[0]?.printerName).toBe('Test Printer');
    expect(backend.calls[0]?.paperSize).toBe('80mm');
    expect(backend.calls[0]?.bytes.length).toBeGreaterThan(0);
  });

  it('propagates backend IoError as "Printer not found or offline" (Req 21.10)', async () => {
    const backend = makeFakeBackend({
      failOnAttempt: 0,
      failError: new IoError('Printer not found or offline'),
    });
    const svc = new PrinterServiceImpl(
      makeDb() as never,
      makeRegistry(backend),
      { readSettings: async () => baseSettings },
    );
    let caught: unknown;
    try {
      await svc.test({});
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(IoError);
    expect((caught as Error).message).toMatch(/Printer not found or offline/);
  });

  it('aborts with TimeoutError when the backend exceeds the budget (Req 22.7)', async () => {
    const backend = makeFakeBackend({ printDelayMs: 50 });
    const svc = new PrinterServiceImpl(
      makeDb() as never,
      makeRegistry(backend),
      {
        readSettings: async () => baseSettings,
        printTimeoutMs: 5,
      },
    );
    let caught: unknown;
    try {
      await svc.test({});
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(TimeoutError);
    expect((caught as Error).message).toMatch(/Print timed out/);
  });
});

/* ------------------------------------------------------------------ */
/* printReceipt                                                         */
/* ------------------------------------------------------------------ */

describe('PrinterServiceImpl.printReceipt', () => {
  it('rejects when orderId is empty (Req 29.3)', async () => {
    const backend = makeFakeBackend();
    const svc = new PrinterServiceImpl(
      makeDb() as never,
      makeRegistry(backend),
      { readSettings: async () => baseSettings },
    );
    await expect(svc.printReceipt({ orderId: '' })).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(backend.calls.length).toBe(0);
  });

  it('rejects copies outside [1, 5] (Req 21.6)', async () => {
    const backend = makeFakeBackend();
    const svc = new PrinterServiceImpl(
      makeDb() as never,
      makeRegistry(backend),
      { readSettings: async () => baseSettings },
    );
    await expect(
      svc.printReceipt({ orderId: 'o_1', copies: 0 }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      svc.printReceipt({ orderId: 'o_1', copies: 6 }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      svc.printReceipt({ orderId: 'o_1', copies: 1.5 }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(backend.calls.length).toBe(0);
  });

  it('rejects when no default printer is set (Req 21.9 / 22.5)', async () => {
    const backend = makeFakeBackend();
    const svc = new PrinterServiceImpl(
      makeDb() as never,
      makeRegistry(backend),
      {
        readSettings: async () => ({
          ...baseSettings,
          default_printer_name: null,
        }),
      },
    );
    await expect(
      svc.printReceipt({ orderId: 'o_1' }),
    ).rejects.toBeInstanceOf(IoError);
    expect(backend.calls.length).toBe(0);
  });

  it('returns NotFoundError when the order does not exist (Req 29.3)', async () => {
    const db = makeDb(null);
    const backend = makeFakeBackend();
    const svc = new PrinterServiceImpl(db as never, makeRegistry(backend), {
      readSettings: async () => baseSettings,
    });
    await expect(
      svc.printReceipt({ orderId: 'missing' }),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(backend.calls.length).toBe(0);
  });

  it('returns NotFoundError when the order has no Payment row', async () => {
    const orderRow = makeOrderRow({ payment: null });
    const db = makeDb(orderRow);
    const backend = makeFakeBackend();
    const svc = new PrinterServiceImpl(db as never, makeRegistry(backend), {
      readSettings: async () => baseSettings,
    });
    await expect(
      svc.printReceipt({ orderId: 'o_1' }),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(backend.calls.length).toBe(0);
  });

  it('prints exactly 1 copy by default (reprint contract — Req 22.4)', async () => {
    const backend = makeFakeBackend();
    const svc = new PrinterServiceImpl(
      makeDb() as never,
      makeRegistry(backend),
      { readSettings: async () => baseSettings },
    );
    await svc.printReceipt({ orderId: 'o_1' });
    expect(backend.calls.length).toBe(1);
  });

  it('prints exactly N copies when copies = N (Req 22.3)', async () => {
    const backend = makeFakeBackend();
    const svc = new PrinterServiceImpl(
      makeDb() as never,
      makeRegistry(backend),
      { readSettings: async () => baseSettings },
    );
    await svc.printReceipt({ orderId: 'o_1', copies: 3 });
    expect(backend.calls.length).toBe(3);
    // Every call should target the configured printer + paper size.
    for (const call of backend.calls) {
      expect(call.printerName).toBe('Test Printer');
      expect(call.paperSize).toBe('80mm');
      expect(call.bytes.length).toBeGreaterThan(0);
    }
  });

  it('aborts the remaining copies when one copy fails (Req 22.5)', async () => {
    const backend = makeFakeBackend({
      failOnAttempt: 1,
      failError: new IoError('Failed to print receipt'),
    });
    const svc = new PrinterServiceImpl(
      makeDb() as never,
      makeRegistry(backend),
      { readSettings: async () => baseSettings },
    );
    await expect(
      svc.printReceipt({ orderId: 'o_1', copies: 5 }),
    ).rejects.toBeInstanceOf(IoError);
    // First copy succeeds, second fails, remaining three are not attempted.
    expect(backend.calls.length).toBe(2);
  });

  it('raises TimeoutError when a copy exceeds the budget (Req 22.7)', async () => {
    const backend = makeFakeBackend({ printDelayMs: 50 });
    const svc = new PrinterServiceImpl(
      makeDb() as never,
      makeRegistry(backend),
      {
        readSettings: async () => baseSettings,
        printTimeoutMs: 5,
      },
    );
    await expect(
      svc.printReceipt({ orderId: 'o_1' }),
    ).rejects.toBeInstanceOf(TimeoutError);
  });
});

/* ------------------------------------------------------------------ */
/* autoPrintIfEnabled                                                   */
/* ------------------------------------------------------------------ */

describe('PrinterServiceImpl.autoPrintIfEnabled', () => {
  it('does nothing when auto_print_after_payment is false (Req 22.1)', async () => {
    const backend = makeFakeBackend();
    const svc = new PrinterServiceImpl(
      makeDb() as never,
      makeRegistry(backend),
      {
        readSettings: async () => ({
          ...baseSettings,
          auto_print_after_payment: false,
        }),
      },
    );
    await svc.autoPrintIfEnabled('o_1');
    expect(backend.calls.length).toBe(0);
  });

  it('prints receipt_copy_count copies when enabled (Req 22.1, 22.3)', async () => {
    const backend = makeFakeBackend();
    const svc = new PrinterServiceImpl(
      makeDb() as never,
      makeRegistry(backend),
      {
        readSettings: async () => ({
          ...baseSettings,
          receipt_copy_count: 3,
        }),
      },
    );
    await svc.autoPrintIfEnabled('o_1');
    expect(backend.calls.length).toBe(3);
  });

  it('clamps an out-of-range stored copy count into [1, 5]', async () => {
    const backend = makeFakeBackend();
    const svc = new PrinterServiceImpl(
      makeDb() as never,
      makeRegistry(backend),
      {
        readSettings: async () => ({
          ...baseSettings,
          receipt_copy_count: 99,
        }),
      },
    );
    await svc.autoPrintIfEnabled('o_1');
    expect(backend.calls.length).toBe(5);
  });

  it('swallows print failures so the just-persisted Order is preserved (Req 22.5)', async () => {
    const backend = makeFakeBackend({
      failOnAttempt: 0,
      failError: new IoError('Failed to print receipt'),
    });
    const svc = new PrinterServiceImpl(
      makeDb() as never,
      makeRegistry(backend),
      { readSettings: async () => baseSettings },
    );
    // MUST resolve, never throw. The cashier sees the success
    // envelope from the payment IPC; the print error is logged.
    await expect(svc.autoPrintIfEnabled('o_1')).resolves.toBeUndefined();
  });

  it('swallows missing-default-printer errors (Req 22.5)', async () => {
    const backend = makeFakeBackend();
    const svc = new PrinterServiceImpl(
      makeDb() as never,
      makeRegistry(backend),
      {
        readSettings: async () => ({
          ...baseSettings,
          default_printer_name: null,
        }),
      },
    );
    await expect(svc.autoPrintIfEnabled('o_1')).resolves.toBeUndefined();
    expect(backend.calls.length).toBe(0);
  });
});
