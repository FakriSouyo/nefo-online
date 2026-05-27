/**
 * `PrinterBackend` — strategy interface for the physical print abstraction
 * (Req 31.3, design §Service Catalogue, §Printer Backends, §PrinterBackend
 * Interface).
 *
 * `Printer_Service` (task 5.5) routes every print request through a
 * `PrinterBackend` chosen at startup from `app_settings.printer_backend`.
 * The receipt formatter (task 5.2) produces a single `Uint8Array` of
 * ESC/POS bytes; the backend is responsible for getting those bytes onto
 * the configured printer (USB/network for `escpos`, the OS spooler for
 * `electron-pos-printer`, the renderer's `webContents.print` for
 * `webcontents`). Switching backends is a settings change — no UI or
 * service change is required (Req 31.3).
 *
 * The interface intentionally mirrors `PaymentMethod` (Req 31.1):
 *
 *   - A stable `id` discriminator.
 *   - A pure `list()` enumerating the printers visible to the backend.
 *   - A `print(input)` that performs the I/O.
 *
 * Adding a future backend (e.g. a network-only model) requires only a
 * new file implementing this interface plus one `register(...)` call
 * against `printerBackendRegistry`. `Printer_Service` itself is
 * unaffected (Req 31.3).
 *
 * The v1 implementations (`escpos.backend.ts`,
 * `electronPosPrinter.backend.ts`, `webcontents.backend.ts`) are
 * skeletal in this phase: they conform structurally, document the
 * delivery mechanism, and throw `IoError('not implemented')` when
 * invoked. The wiring for `node-thermal-printer`, `electron-pos-printer`,
 * and `BrowserWindow.webContents.print` lands in task 5.5 alongside the
 * `Printer_Service` IPC channels.
 *
 * @see ./registry.ts
 * @see ./escpos.backend.ts
 * @see ./electronPosPrinter.backend.ts
 * @see ./webcontents.backend.ts
 * @see design.md §PrinterBackend Interface (Req 31.3)
 * @see Requirements 31.3
 */
import type { ReceiptPaperSize } from '@shared/domain/enums';

/* ------------------------------------------------------------------ */
/* Backend identifiers                                                  */
/* ------------------------------------------------------------------ */

/**
 * Stable identifier for each built-in backend. The string values match
 * `app_settings.printer_backend` (design §PrinterBackend Interface) so
 * the persisted setting can be used directly to look up a backend in
 * the registry.
 */
export const PrinterBackendId = {
  ESCPOS: 'escpos',
  ELECTRON_POS_PRINTER: 'electron-pos-printer',
  WEBCONTENTS: 'webcontents',
} as const;
export type PrinterBackendId =
  (typeof PrinterBackendId)[keyof typeof PrinterBackendId];

export const PRINTER_BACKEND_ID_VALUES = [
  PrinterBackendId.ESCPOS,
  PrinterBackendId.ELECTRON_POS_PRINTER,
  PrinterBackendId.WEBCONTENTS,
] as const;

/** Default backend used when `app_settings.printer_backend` is unset. */
export const DEFAULT_PRINTER_BACKEND_ID: PrinterBackendId =
  PrinterBackendId.ESCPOS;

/* ------------------------------------------------------------------ */
/* Discoverable printer descriptor                                      */
/* ------------------------------------------------------------------ */

/**
 * Metadata about a printer the backend can address. `name` matches the
 * value persisted in `app_settings.default_printer_name` and is what
 * the renderer surfaces in the Printer Settings dropdown (task 5.7,
 * Req 21.2).
 *
 * `isDefault` is best-effort — backends that cannot determine the OS
 * default printer should leave it `false`.
 */
export interface PrinterInfo {
  /** Stable name passed back to `print({ printerName })`. */
  readonly name: string;
  /** Optional human-readable display name; falls back to `name`. */
  readonly displayName?: string;
  /** True when the OS reports this printer as the system default. */
  readonly isDefault: boolean;
}

/* ------------------------------------------------------------------ */
/* Print request                                                        */
/* ------------------------------------------------------------------ */

/**
 * Argument bag passed to `PrinterBackend.print`. Mirrors the design
 * sketch: the formatter has already produced ESC/POS bytes for the
 * configured paper size, so the backend only needs to choose how to
 * deliver them. Backends that drive non-ESC/POS spoolers (e.g.
 * `webcontents`) are free to ignore the bytes and re-render the
 * receipt from the original Order — the contract in v1 is "print one
 * receipt for the supplied Order" rather than "print exactly these
 * bytes".
 */
export interface PrintRequest {
  /** Printer name as reported by `list()`. */
  readonly printerName: string;
  /** Paper width selected in settings (32-char or 48-char layout). */
  readonly paperSize: ReceiptPaperSize;
  /** ESC/POS bytes produced by the receipt formatter (task 5.2). */
  readonly bytes: Uint8Array;
}

/* ------------------------------------------------------------------ */
/* Strategy interface                                                   */
/* ------------------------------------------------------------------ */

/**
 * Strategy interface implemented by every concrete backend.
 *
 * Implementations MUST:
 *
 *   - Set `id` to a value from `PRINTER_BACKEND_ID_VALUES` so the
 *     registry can resolve them by the persisted setting.
 *   - Treat `list()` as a read-only operation safe to call from the
 *     Settings page on every render.
 *   - Throw `TimeoutError` from `print()` after the per-print
 *     budget elapses (Req 22.7 — 30s); higher layers (`Printer_Service`)
 *     enforce the timer and surface the error through the IPC envelope.
 *   - Throw `IoError` for any other failure (printer offline, spooler
 *     rejection, USB disconnect). Never swallow errors — auto-print
 *     failures must reach the UI so the cashier can retry (Req 21.10).
 */
export interface PrinterBackend {
  /** Stable identifier used by the registry and the settings record. */
  readonly id: PrinterBackendId;
  /** Human-readable name surfaced in the Settings page. */
  readonly displayName: string;

  /**
   * Enumerate printers reachable through this backend. The returned
   * array MAY be empty (no printers connected, no driver installed).
   * Order is implementation-defined; the renderer sorts by
   * `displayName` before rendering the dropdown.
   */
  list(): Promise<PrinterInfo[]>;

  /**
   * Send a single receipt to the configured printer. Resolves on a
   * successful spool, rejects with an `AppError` subclass otherwise.
   * Concurrent invocations are not supported in v1 — callers
   * (`Printer_Service.printReceipt`) serialise prints per Order.
   */
  print(request: PrintRequest): Promise<void>;
}
