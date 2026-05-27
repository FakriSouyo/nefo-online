/**
 * `escpos.backend.ts` — raw ESC/POS backend (Req 31.3, design §Printer
 * Backends, §ESC/POS Command Structure).
 *
 * This backend is the v1 default. It targets thermal receipt printers
 * that accept ESC/POS bytes directly over USB or network and is wired
 * to `node-thermal-printer` (the package is already declared in
 * `package.json` and externalised in `scripts/build-main.mjs`).
 *
 * In task 5.1 the implementation is intentionally skeletal: it
 * conforms to the `PrinterBackend` interface and documents the
 * delivery mechanism, but defers the live wiring to task 5.5 where
 * `Printer_Service` lands together with the timeout budget (Req 22.7),
 * the `printer.list` / `printer.test` / `printer.printReceipt` IPC
 * channels, and the integration tests against a fake backend
 * (design §Test Strategy → "Printer backend swap").
 *
 * Calling `list()` returns an empty array (no native enumeration is
 * available in unit tests) and `print()` throws `IoError('not
 * implemented')` so any accidental wiring inside the test harness
 * surfaces as a clear failure rather than a silent no-op.
 *
 * @see ./PrinterBackend.ts
 * @see ./registry.ts
 * @see Requirements 31.3, 22.7
 */
import { IoError } from '../../ipc/errors';

import type {
  PrinterBackend,
  PrinterInfo,
  PrintRequest,
} from './PrinterBackend';
import { PrinterBackendId } from './PrinterBackend';

/**
 * Singleton ESC/POS backend registered at startup. Construction is
 * trivial because the production wiring is performed lazily inside
 * `print()` (so the `node-thermal-printer` import only executes when
 * a print actually happens — important for unit tests, which never
 * touch the native module).
 */
export const escposBackend: PrinterBackend = {
  id: PrinterBackendId.ESCPOS,
  displayName: 'ESC/POS (raw thermal)',

  /**
   * Enumerate printers visible to `node-thermal-printer`. v1 returns
   * an empty list; task 5.5 will read the configured printer from
   * `app_settings.default_printer_name` and probe it via
   * `printer.isPrinterConnected()`.
   */
  async list(): Promise<PrinterInfo[]> {
    return [];
  },

  /**
   * Push raw bytes to the configured printer. v1 throws `IoError`
   * with a descriptive message so the call site (and any future
   * regression test) sees the unimplemented surface explicitly.
   * Task 5.5 will replace the body with the real
   * `node-thermal-printer` wiring and a 30-second timeout (Req 22.7).
   */
  async print(_request: PrintRequest): Promise<void> {
    throw new IoError(
      'escpos backend is not implemented yet (task 5.5 wires node-thermal-printer)',
    );
  },
};
