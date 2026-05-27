/**
 * `electronPosPrinter.backend.ts` — `electron-pos-printer` backend
 * (Req 31.3, design §Printer Backends).
 *
 * `electron-pos-printer` drives printers that expose a CUPS / Windows
 * spooler driver — useful for shops that already have a non-thermal
 * receipt printer configured at the OS level. The backend renders the
 * formatted receipt as styled HTML rather than raw bytes; the bytes
 * supplied to `print()` are therefore retained for parity with the
 * ESC/POS path but the v1 wiring (task 5.5) will pass the original
 * `Order` through the formatter's HTML renderer.
 *
 * In task 5.1 the implementation is structural only: it conforms to
 * the `PrinterBackend` interface and throws `IoError('not
 * implemented')` from `print()`. The live wiring lands in task 5.5
 * alongside `Printer_Service` and the printer IPC channels.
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
 * Singleton `electron-pos-printer` backend registered at startup.
 * `list()` returns an empty array in v1; task 5.5 will populate it
 * from `electron.app.getPrinters` (or the `Electron.WebContents`
 * `getPrintersAsync` replacement on Electron ≥30).
 */
export const electronPosPrinterBackend: PrinterBackend = {
  id: PrinterBackendId.ELECTRON_POS_PRINTER,
  displayName: 'electron-pos-printer (OS spooler)',

  async list(): Promise<PrinterInfo[]> {
    return [];
  },

  async print(_request: PrintRequest): Promise<void> {
    throw new IoError(
      'electron-pos-printer backend is not implemented yet (task 5.5 wires electron-pos-printer)',
    );
  },
};
