/**
 * `Printer_Service` — IPC entry point for printer enumeration, the
 * "Test print" Settings action, and Receipt printing (Req 21.1, 21.8,
 * 21.9, 21.10, 22.1, 22.3, 22.4, 22.5, 22.7; design §Service Catalogue,
 * §Printer Backends, §IPC Channel Contracts).
 *
 * Method surface mirrors the table in design §IPC Channel Contracts:
 *
 *   - `list({})`                              → `printer.list`
 *   - `test({})`                              → `printer.test`
 *   - `printReceipt({ orderId, copies? })`    → `printer.printReceipt`
 *
 * Plus an internal entry-point used by the auto-print hook from the
 * payment handlers:
 *
 *   - `autoPrintIfEnabled(orderId)` — read `app_settings`, check the
 *     `auto_print_after_payment` flag, and dispatch
 *     `printReceipt(orderId, receipt_copy_count)` when enabled
 *     (Req 22.1, 22.3). The hook never alters the Order / Payment
 *     rows (Req 22.5) — it is invoked *after* the payment
 *     transaction has committed, and any failure is logged for the
 *     cashier through the standard IPC error envelope on the
 *     subsequent `printer.printReceipt` retry.
 *
 * Backend selection (Req 31.3, design §PrinterBackend Interface):
 *   - The active backend is chosen by `app_settings.printer_backend`.
 *     The schema currently exposes the four core printer-settings
 *     columns (`default_printer_name`, `receipt_paper_size`,
 *     `auto_print_after_payment`, `receipt_copy_count`); a future
 *     `printer_backend` column is anticipated by the design but not
 *     yet present in `prisma/schema.prisma`. Until it lands the
 *     service falls back to `DEFAULT_PRINTER_BACKEND_ID` (`escpos`).
 *     The settings reader is a single hook (`readPrinterSettings`)
 *     so adding the column later is a one-line change.
 *
 * Timeout (Req 22.7):
 *   - Each `backend.print(...)` call is wrapped in a 30-second
 *     budget. A `TimeoutError('Print timed out')` is raised when the
 *     budget elapses; the timeout is per *copy*, not per
 *     `printReceipt` invocation, so a 3-copy auto-print never
 *     accumulates a 90-second wait — the first copy that exceeds 30s
 *     aborts the whole operation and the remaining copies are not
 *     attempted.
 *
 * Copy counting (Req 22.3, 22.4):
 *   - `printReceipt({ orderId, copies })` calls `backend.print(...)`
 *     exactly `copies` times. Auto-print passes
 *     `app_settings.receipt_copy_count` (1..5); reprint from Sales
 *     History always passes `1`. The renderer is the source of truth
 *     for which surface drives the call — `Printer_Service` only
 *     loops the requested number of times.
 *   - The default (`copies` omitted) is `1`, matching the Sales
 *     History reprint contract.
 *
 * Error mapping (Req 21.9, 21.10, 22.5, 22.7):
 *   - "No printer configured"     — `IoError`, raised when
 *     `app_settings.default_printer_name` is missing for `test()` or
 *     `printReceipt()`. Surfaces as `{ ok: false, code: 'IO',
 *     message: 'No printer configured' }`.
 *   - "Printer not found or offline" / "Failed to print receipt"
 *                                  — propagated from the backend as
 *     `IoError`. The backend wording is preserved so platform-
 *     specific diagnostics ("ENOENT", spool rejected, USB
 *     disconnect) reach the cashier; the renderer surfaces a
 *     localised summary.
 *   - "Print timed out"            — `TimeoutError`, raised by the
 *     30s budget wrapper.
 *   - The service NEVER touches the persisted Order / Payment rows
 *     on a print failure (Req 22.5).
 *
 * Backend injection for tests:
 *   - The constructor accepts a `PrinterBackendRegistry`, so test
 *     suites can build a dedicated registry, register a fake
 *     backend, and pass it in. The `printTimeoutMs` constructor
 *     option likewise lets tests collapse the budget so a
 *     timeout-triggered failure case runs in single digit
 *     milliseconds. Settings readers are pluggable for the same
 *     reason — the integration "printer backend swap" test
 *     (design §Test Strategy) builds a minimal one in-memory.
 *
 * @see ./PrinterBackend.ts
 * @see ./registry.ts
 * @see ./receipt.formatter.ts
 * @see design.md §Service Catalogue, §Printer Backends, §IPC Channel Contracts
 * @see Requirements 21.1, 21.8, 21.9, 21.10, 22.1, 22.3, 22.4, 22.5, 22.7
 */
import type { PrismaClient } from '@prisma/client';

import {
  ReceiptPaperSize,
  type PaymentMethod as PaymentMethodEnum,
} from '@shared/domain/enums';
import { parseMoneyString } from '@shared/domain/money';
import type {
  Order,
  OrderItem,
  Payment,
} from '@shared/domain/types';
import type { IpcRequest, IpcResponse } from '@shared/ipc/contracts';

import { IoError, NotFoundError, TimeoutError, ValidationError } from '../../ipc/errors';

import {
  DEFAULT_PRINTER_BACKEND_ID,
  PrinterBackendId,
  type PrinterBackend,
  type PrintRequest,
} from './PrinterBackend';
import {
  formatReceiptBytes,
  PAPER_WIDTH,
  type ReceiptSettings,
} from './receipt.formatter';
import type { PrinterBackendRegistry } from './registry';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

/** 30-second timeout per print operation (Req 22.7). */
export const DEFAULT_PRINT_TIMEOUT_MS = 30_000;

/** Lower / upper bounds on `copies` accepted by `printReceipt` (Req 21.6). */
export const COPIES_MIN = 1;
export const COPIES_MAX = 5;

/* ------------------------------------------------------------------ */
/* Settings projection                                                  */
/* ------------------------------------------------------------------ */

/**
 * Subset of `app_settings` that drives `Printer_Service`. Pulled into
 * its own type so the settings reader can be swapped in tests without
 * having to fake every unrelated column (qris image, sound flag, etc.).
 *
 * `printer_backend` is anticipated by design §PrinterBackend Interface
 * but not yet present in `prisma/schema.prisma`. Until the column
 * lands the value defaults to `DEFAULT_PRINTER_BACKEND_ID` (`escpos`)
 * — the service treats the field as optional so adding the column
 * later is a one-line change in `readPrinterSettings`.
 */
export interface PrinterSettingsView {
  readonly cafe_name: string;
  readonly cafe_address: string;
  readonly cafe_phone: string;
  readonly default_printer_name: string | null;
  readonly receipt_paper_size: ReceiptPaperSize;
  readonly auto_print_after_payment: boolean;
  readonly receipt_copy_count: number;
  readonly printer_backend: PrinterBackendId;
}

/** Defaults used when no `app_settings` row has been persisted yet. */
const DEFAULT_PRINTER_SETTINGS: PrinterSettingsView = {
  cafe_name: 'NEFO Cafe',
  cafe_address: '',
  cafe_phone: '',
  default_printer_name: null,
  receipt_paper_size: ReceiptPaperSize.MM_80,
  auto_print_after_payment: true,
  receipt_copy_count: 1,
  printer_backend: DEFAULT_PRINTER_BACKEND_ID,
};

/**
 * Read the printer-relevant settings. Falls back to
 * `DEFAULT_PRINTER_SETTINGS` when the singleton row is absent (e.g.
 * fresh database, integration test fixture). Mirrors the row defaults
 * declared in `prisma/schema.prisma → AppSettings`.
 *
 * The function is exported so test harnesses can build their own
 * settings reader from the same projection without re-implementing
 * the schema mapping.
 */
export async function readPrinterSettings(
  db: PrismaClient,
): Promise<PrinterSettingsView> {
  const row = await db.appSettings.findUnique({ where: { id: 1 } });
  if (!row) return DEFAULT_PRINTER_SETTINGS;

  // `printer_backend` is not yet a column. The cast tolerates a
  // future migration that adds it without forcing this file to
  // change shape twice.
  const persistedBackend = (row as unknown as { printer_backend?: unknown })
    .printer_backend;
  const backendId =
    typeof persistedBackend === 'string' &&
    isPrinterBackendId(persistedBackend)
      ? persistedBackend
      : DEFAULT_PRINTER_BACKEND_ID;

  return {
    cafe_name: row.cafe_name,
    cafe_address: row.cafe_address,
    cafe_phone: row.cafe_phone,
    default_printer_name: row.default_printer_name,
    receipt_paper_size: normalisePaperSize(row.receipt_paper_size),
    auto_print_after_payment: row.auto_print_after_payment,
    receipt_copy_count: clampCopyCount(row.receipt_copy_count),
    printer_backend: backendId,
  };
}

/** True when `value` matches one of the registered backend ids. */
function isPrinterBackendId(value: string): value is PrinterBackendId {
  return (
    value === PrinterBackendId.ESCPOS ||
    value === PrinterBackendId.ELECTRON_POS_PRINTER ||
    value === PrinterBackendId.WEBCONTENTS
  );
}

/**
 * Coerce a stored paper-size string into the typed enum. Falls back
 * to `80mm` for any legacy / corrupted value rather than throwing —
 * misconfiguration MUST NOT prevent a receipt from rendering when the
 * cashier is mid-transaction (Req 22.1).
 */
function normalisePaperSize(value: string): ReceiptPaperSize {
  return value === ReceiptPaperSize.MM_58
    ? ReceiptPaperSize.MM_58
    : ReceiptPaperSize.MM_80;
}

/** Clamp `receipt_copy_count` to `[1, 5]` (Req 21.6, 21.7). */
function clampCopyCount(value: number): number {
  if (!Number.isFinite(value)) return 1;
  const int = Math.trunc(value);
  if (int < COPIES_MIN) return COPIES_MIN;
  if (int > COPIES_MAX) return COPIES_MAX;
  return int;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/**
 * Validate the `copies` argument supplied by the renderer. Defaults
 * to `1` when omitted (matching the Sales History reprint contract,
 * Req 22.4). Rejects non-integer / out-of-range values with
 * `ValidationError` so the renderer's cart UI can surface the same
 * inline error wording as the Settings page.
 *
 * Mirrors `clampCopyCount` but is strict — the IPC boundary should
 * never silently round a malformed value, only the persisted setting
 * is auto-clamped (defensive against legacy rows).
 */
function validateCopies(input: unknown): number {
  if (input === undefined) return 1;
  if (
    typeof input !== 'number' ||
    !Number.isInteger(input) ||
    input < COPIES_MIN ||
    input > COPIES_MAX
  ) {
    throw new ValidationError(
      'copies',
      `Copies must be an integer between ${COPIES_MIN} and ${COPIES_MAX}`,
    );
  }
  return input;
}

/** Validate a non-empty cuid-shaped order id. */
function validateOrderId(input: unknown): string {
  if (typeof input !== 'string' || input.length === 0) {
    throw new ValidationError('orderId', 'orderId is required');
  }
  return input;
}

/**
 * Wrap `task` in a hard time budget. Resolves with the task's value
 * when the task completes first; rejects with `TimeoutError(message)`
 * when `ms` elapses first.
 *
 * The pending timer is always cleared in the `finally` block so this
 * helper does not keep the Node event loop alive after the operation
 * completes (important for unit tests that exit immediately after the
 * happy path).
 */
async function withTimeout<T>(
  task: Promise<T>,
  ms: number,
  message: string,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TimeoutError(message)), ms);
    // `unref` so a pending timer never keeps a unit-test process
    // alive past the resolved race. Available on Node's
    // `Timeout`; guarded for environments where `unref` is missing.
    if (timer !== undefined && typeof timer.unref === 'function') {
      timer.unref();
    }
  });
  try {
    return await Promise.race([task, timeoutPromise]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/* ------------------------------------------------------------------ */
/* Order projection                                                    */
/* ------------------------------------------------------------------ */

/**
 * Shape returned by `prisma.order.findUnique` with `items` and
 * `payment` included. Decimal columns expose `toString()` returning
 * the canonical decimal string used as a `MoneyString` across the
 * IPC boundary (mirrors the projections in `pos.service.ts` and
 * `sales.service.ts`).
 */
interface OrderWithRelations {
  id: string;
  order_number: string;
  cashier_id: string;
  status: string;
  subtotal: { toString(): string };
  discount: { toString(): string };
  final_price: { toString(): string };
  payment_method: string;
  created_at: Date;
  cancelled_by: string | null;
  cancelled_at: Date | null;
  refunded_by: string | null;
  refunded_at: Date | null;
  items: Array<{
    id: string;
    order_id: string;
    menu_item_id: string;
    menu_name_snapshot: string;
    price_snapshot: { toString(): string };
    quantity: number;
    note: string | null;
  }>;
  payment: {
    id: string;
    order_id: string;
    method: string;
    cash_received: { toString(): string } | null;
    change_amount: { toString(): string } | null;
    qris_reference_note: string | null;
    confirmed_by: string;
    confirmed_at: Date;
  } | null;
}

/** Project an Order row for the receipt formatter. */
function projectOrder(row: OrderWithRelations): Order {
  return {
    id: row.id,
    orderNumber: row.order_number,
    cashierId: row.cashier_id,
    status: row.status as Order['status'],
    subtotal: parseMoneyString(row.subtotal.toString()),
    discount: parseMoneyString(row.discount.toString()),
    finalPrice: parseMoneyString(row.final_price.toString()),
    paymentMethod: row.payment_method as PaymentMethodEnum,
    createdAt: row.created_at.toISOString(),
    cancelledBy: row.cancelled_by,
    cancelledAt: row.cancelled_at ? row.cancelled_at.toISOString() : null,
    refundedBy: row.refunded_by,
    refundedAt: row.refunded_at ? row.refunded_at.toISOString() : null,
  };
}

/** Project the Order's `items` array for the receipt formatter. */
function projectOrderItems(row: OrderWithRelations): OrderItem[] {
  return row.items.map((item) => ({
    id: item.id,
    orderId: item.order_id,
    menuItemId: item.menu_item_id,
    menuNameSnapshot: item.menu_name_snapshot,
    priceSnapshot: parseMoneyString(item.price_snapshot.toString()),
    quantity: item.quantity,
    note: item.note,
  }));
}

/** Project the Order's Payment for the receipt formatter. */
function projectPayment(row: OrderWithRelations): Payment {
  if (!row.payment) {
    // Defensive — `printReceipt` rejects rows without a Payment up
    // front, so this branch is unreachable in normal flow.
    throw new IoError('Order has no associated Payment record');
  }
  const p = row.payment;
  return {
    id: p.id,
    orderId: p.order_id,
    method: p.method as PaymentMethodEnum,
    cashReceived:
      p.cash_received !== null
        ? parseMoneyString(p.cash_received.toString())
        : null,
    changeAmount:
      p.change_amount !== null
        ? parseMoneyString(p.change_amount.toString())
        : null,
    qrisReferenceNote: p.qris_reference_note,
    confirmedBy: p.confirmed_by,
    confirmedAt: p.confirmed_at.toISOString(),
  };
}

/* ------------------------------------------------------------------ */
/* Test-print byte builder                                             */
/* ------------------------------------------------------------------ */

/**
 * Build the bytes for the "Test print" Settings action (Req 21.8).
 *
 * The test receipt is intentionally short so it exercises the
 * end-to-end path (settings → backend → printer) without consuming
 * a meaningful amount of paper. It carries enough identity (cafe
 * name + paper size hint) for the cashier to confirm the intended
 * printer is the one that produced the output.
 *
 * Bytes:
 *
 *   - `ESC @`                            — initialise printer
 *   - centred text rows + `LF`           — content
 *   - three trailing `LF`                — feed past the cutter
 *   - `GS V 0x42 0x00`                   — full cut
 *
 * The width is taken from `PAPER_WIDTH[paperSize]` so the centred
 * rows match the configured paper.
 */
export function buildTestPrintBytes(settings: PrinterSettingsView): Uint8Array {
  const width = PAPER_WIDTH[settings.receipt_paper_size];
  const lines: string[] = [];
  lines.push(centreLine('*** TEST PRINT ***', width));
  lines.push('');
  if (settings.cafe_name.trim().length > 0) {
    lines.push(centreLine(clipLine(settings.cafe_name.trim(), width), width));
  }
  lines.push(centreLine(`Paper: ${settings.receipt_paper_size}`, width));
  lines.push('');
  lines.push(centreLine('If you can read this,', width));
  lines.push(centreLine('the printer is working.', width));

  const parts: Uint8Array[] = [];
  parts.push(Uint8Array.of(0x1b, 0x40)); // ESC @
  for (const line of lines) {
    parts.push(encodeAsciiLine(line));
    parts.push(Uint8Array.of(0x0a)); // LF
  }
  parts.push(Uint8Array.of(0x0a, 0x0a, 0x0a)); // feed past cutter
  parts.push(Uint8Array.of(0x1d, 0x56, 0x42, 0x00)); // GS V 0x42 0x00
  return concatBytes(parts);
}

/** Centre `text` in a `width`-column row; truncates if longer. */
function centreLine(text: string, width: number): string {
  const t = clipLine(text, width);
  if (t.length === width) return t;
  const pad = width - t.length;
  const left = Math.floor(pad / 2);
  return ' '.repeat(left) + t + ' '.repeat(pad - left);
}

/** Hard-truncate `text` to `width` characters. */
function clipLine(text: string, width: number): string {
  if (width <= 0) return '';
  return text.length <= width ? text : text.slice(0, width);
}

/**
 * Encode `text` as ASCII bytes. Code points outside `[0x20, 0x7e]`
 * are replaced with `?` so a stray UTF-8 character in the cafe name
 * never produces invalid bytes (mirrors the formatter's encoder).
 */
function encodeAsciiLine(text: string): Uint8Array {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    out[i] = code >= 0x20 && code <= 0x7e ? code : 0x3f;
  }
  return out;
}

/** Concatenate any number of `Uint8Array`s into a single buffer. */
function concatBytes(parts: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Service                                                             */
/* ------------------------------------------------------------------ */

/**
 * Public surface used by `registerServices` and by the payment
 * handlers' auto-print hook. Defining the interface alongside the
 * implementation keeps the handler code free of any dependency on
 * the Prisma client / registry it doesn't itself need.
 */
export interface PrinterService {
  list(input: IpcRequest<'printer.list'>): Promise<IpcResponse<'printer.list'>>;
  test(input: IpcRequest<'printer.test'>): Promise<IpcResponse<'printer.test'>>;
  printReceipt(
    input: IpcRequest<'printer.printReceipt'>,
  ): Promise<IpcResponse<'printer.printReceipt'>>;
  /**
   * Auto-print hook fired by `Cash_Payment_Handler` /
   * `Qris_Payment_Handler` after a successful confirmation. Reads
   * `app_settings.auto_print_after_payment`; when `true`, dispatches
   * `printReceipt(orderId, receipt_copy_count)`. Failures are
   * non-blocking — the order has already committed (Req 22.5) and
   * any I/O error is recorded for the cashier through standard
   * logging so the renderer's "Reprint" path remains the recovery.
   */
  autoPrintIfEnabled(orderId: string): Promise<void>;
}

/**
 * Optional dependency injection points. Defaults satisfy the
 * production wiring; tests override them for determinism.
 */
export interface PrinterServiceOptions {
  /**
   * Pluggable settings reader. Defaults to `readPrinterSettings`.
   * Tests pass a fixed view so they don't need to seed
   * `app_settings`.
   */
  readonly readSettings?: (db: PrismaClient) => Promise<PrinterSettingsView>;
  /**
   * Per-print timeout in milliseconds (Req 22.7, default 30_000).
   * Tests override with a tiny value to verify the timeout branch
   * without a 30-second wait.
   */
  readonly printTimeoutMs?: number;
}

/**
 * `Printer_Service` implementation. Bound to the `printer.*` IPC
 * channels in `registerServices` and to the auto-print hook on the
 * payment handlers.
 */
export class PrinterServiceImpl implements PrinterService {
  private readonly readSettings: (
    db: PrismaClient,
  ) => Promise<PrinterSettingsView>;
  private readonly printTimeoutMs: number;

  public constructor(
    private readonly db: PrismaClient,
    private readonly registry: PrinterBackendRegistry,
    options: PrinterServiceOptions = {},
  ) {
    this.readSettings = options.readSettings ?? readPrinterSettings;
    this.printTimeoutMs = options.printTimeoutMs ?? DEFAULT_PRINT_TIMEOUT_MS;
  }

  /**
   * Enumerate printers visible through the configured backend
   * (Req 21.1). Returns an empty list when no printers are visible
   * — the renderer renders an empty Settings dropdown.
   */
  public async list(
    _input: IpcRequest<'printer.list'>,
  ): Promise<IpcResponse<'printer.list'>> {
    const settings = await this.readSettings(this.db);
    const backend = this.resolveBackend(settings.printer_backend);
    const printers = await backend.list();
    return {
      printers: printers.map((p) => ({
        name: p.name,
        isDefault: p.isDefault,
      })),
    };
  }

  /**
   * Print a one-page test Receipt to `default_printer_name` (Req
   * 21.8). Rejects with `IoError('No printer configured')` when no
   * default is set (Req 21.9).
   */
  public async test(
    _input: IpcRequest<'printer.test'>,
  ): Promise<IpcResponse<'printer.test'>> {
    const settings = await this.readSettings(this.db);
    const printerName = settings.default_printer_name;
    if (printerName === null || printerName.trim().length === 0) {
      throw new IoError('No printer configured');
    }
    const backend = this.resolveBackend(settings.printer_backend);
    const bytes = buildTestPrintBytes(settings);
    await this.printOnce(backend, {
      printerName,
      paperSize: settings.receipt_paper_size,
      bytes,
    });
    return {};
  }

  /**
   * Print a Receipt for the supplied `orderId` exactly `copies`
   * times (Req 22.3, 22.4). Each copy is sent through `backend.print`
   * with its own 30s timeout (Req 22.7). On any failure (timeout,
   * I/O, missing default printer) the surrounding IPC envelope
   * surfaces the error and the persisted Order / Payment rows are
   * untouched (Req 22.5).
   *
   * @throws ValidationError when `orderId` is empty or `copies` is
   *   out of `[1, 5]`.
   * @throws NotFoundError when no Order matches `orderId`, or the
   *   Order is missing its Payment row (the latter is unreachable
   *   in normal flow because Order + Payment commit in one
   *   transaction, but defensive against partial test fixtures).
   * @throws IoError when no default printer is configured, or when
   *   the backend reports a print failure.
   * @throws TimeoutError when a single copy exceeds 30s.
   */
  public async printReceipt(
    input: IpcRequest<'printer.printReceipt'>,
  ): Promise<IpcResponse<'printer.printReceipt'>> {
    const orderId = validateOrderId(input.orderId);
    const copies = validateCopies(input.copies);

    const settings = await this.readSettings(this.db);
    const printerName = settings.default_printer_name;
    if (printerName === null || printerName.trim().length === 0) {
      throw new IoError('No printer configured');
    }

    const row = (await this.db.order.findUnique({
      where: { id: orderId },
      include: {
        items: { orderBy: { id: 'asc' } },
        payment: true,
      },
    })) as OrderWithRelations | null;
    if (!row) {
      throw new NotFoundError('Order not found');
    }
    if (!row.payment) {
      throw new NotFoundError('Order has no Payment record');
    }

    const order = projectOrder(row);
    const items = projectOrderItems(row);
    const payment = projectPayment(row);

    const receiptSettings: ReceiptSettings = {
      cafe_name: settings.cafe_name,
      cafe_address: settings.cafe_address,
      cafe_phone: settings.cafe_phone,
      paper_size: settings.receipt_paper_size,
    };
    const bytes = formatReceiptBytes(order, items, payment, receiptSettings);

    const backend = this.resolveBackend(settings.printer_backend);
    const request: PrintRequest = {
      printerName,
      paperSize: settings.receipt_paper_size,
      bytes,
    };

    // Sequential loop: if any copy times out or errors, abort the
    // remaining copies. The cashier sees a single failure rather
    // than partial-success (Req 22.5, 22.7) and can retry after
    // resolving the underlying issue.
    for (let i = 0; i < copies; i += 1) {
      await this.printOnce(backend, request);
    }
    return {};
  }

  /**
   * Auto-print hook (Req 22.1, 22.3). Fired by the payment
   * handlers after a successful order commit. Reads
   * `auto_print_after_payment`; when `true`, dispatches
   * `printReceipt(orderId, receipt_copy_count)`.
   *
   * Failures are caught and logged here so the calling handler can
   * resolve the IPC envelope with the persisted `OrderConfirmation`
   * — Req 22.5 forbids altering the Order or Payment when print
   * fails. The cashier sees the order succeed and can use the Sales
   * History reprint path to retry once the printer is back online.
   */
  public async autoPrintIfEnabled(orderId: string): Promise<void> {
    let settings: PrinterSettingsView;
    try {
      settings = await this.readSettings(this.db);
    } catch (err) {
      // Reading settings should never fail in a healthy install —
      // the singleton row is seeded by the Phase 1 migration. Log
      // and bail rather than letting a settings-read error surface
      // through the just-confirmed payment response.
      // eslint-disable-next-line no-console
      console.error('[printer] auto-print: failed to read settings', err);
      return;
    }
    if (!settings.auto_print_after_payment) return;

    try {
      await this.printReceipt({
        orderId,
        copies: clampCopyCount(settings.receipt_copy_count),
      });
    } catch (err) {
      // Logged for diagnostics; the standard `printer.printReceipt`
      // surface remains available to the cashier as the explicit
      // recovery path.
      // eslint-disable-next-line no-console
      console.error('[printer] auto-print failed:', err);
    }
  }

  /* ---------------------------------------------------------------- */
  /* Internal helpers                                                  */
  /* ---------------------------------------------------------------- */

  /**
   * Resolve a backend by id, defaulting to `escpos` when the
   * configured value is unknown (the registry would otherwise throw
   * `ValidationError`, which is the wrong surface for "Settings
   * persisted a value that's no longer compiled in").
   */
  private resolveBackend(id: PrinterBackendId): PrinterBackend {
    if (this.registry.has(id)) return this.registry.get(id);
    return this.registry.get(DEFAULT_PRINTER_BACKEND_ID);
  }

  /**
   * Send a single print request to the backend with the configured
   * timeout. Maps a `TimeoutError` to the canonical "Print timed
   * out" message (Req 22.7) so the renderer's inline error text is
   * deterministic. Backend-thrown `IoError` values propagate
   * verbatim so the cashier sees the platform-specific diagnostic.
   */
  private async printOnce(
    backend: PrinterBackend,
    request: PrintRequest,
  ): Promise<void> {
    await withTimeout(
      backend.print(request),
      this.printTimeoutMs,
      'Print timed out',
    );
  }
}
