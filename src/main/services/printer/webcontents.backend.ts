/**
 * `webcontents.backend.ts` — `BrowserWindow.webContents.print` backend
 * (Req 31.3, design §Printer Backends).
 *
 * `webContents.print` is the fallback for non-thermal printers that
 * only accept rendered pages (e.g. a regular A4 inkjet temporarily
 * pressed into receipt duty, or a shop running on Linux without an
 * ESC/POS driver). The renderer-side route renders the receipt as
 * HTML; the Main process then uses `webContents.print` with
 * `silent: true` so no system dialog appears (Req 22.1 — auto-print
 * is non-interactive).
 *
 * In task 5.1 the implementation is structural only: it conforms to
 * the `PrinterBackend` interface and throws `IoError('not
 * implemented')` from `print()`. The live wiring lands in task 5.5
 * alongside `Printer_Service` and the printer IPC channels (which
 * own the hidden BrowserWindow used for the print job).
 *
 * @see ./PrinterBackend.ts
 * @see ./registry.ts
 * @see Requirements 31.3
 */
import { IoError } from '../../ipc/errors';

import type {
  PrinterBackend,
  PrinterInfo,
  PrintRequest,
} from './PrinterBackend';
import { PrinterBackendId } from './PrinterBackend';

/**
 * Singleton `webContents.print` backend registered at startup.
 * `list()` returns an empty array in v1; task 5.5 will pull printers
 * from the active `BrowserWindow.webContents.getPrintersAsync()`.
 */
export const webcontentsBackend: PrinterBackend = {
  id: PrinterBackendId.WEBCONTENTS,
  displayName: 'webContents.print (browser-rendered)',

  async list(): Promise<PrinterInfo[]> {
    return [];
  },

  async print(_request: PrintRequest): Promise<void> {
    throw new IoError(
      'webcontents backend is not implemented yet (task 5.5 wires webContents.print)',
    );
  },
};
