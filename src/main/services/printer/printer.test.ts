/**
 * Unit tests for the v1 printer backends and the
 * `PrinterBackendRegistry` (task 5.1; Req 31.3).
 *
 * Task 5.1 fixes the structural shape of the `PrinterBackend`
 * interface and a registry pattern that mirrors
 * `services/payment/registry.ts` so future backends can be added
 * without touching `Printer_Service` (which lands in task 5.5).
 *
 * The three concrete backends in this phase are skeletal — they
 * conform to the interface and document where the live wiring will
 * land. The tests therefore focus on:
 *
 *   - Interface conformance (id, displayName, list shape).
 *   - The skeletal `print()` raises `IoError` (clear failure rather
 *     than silent no-op while the production wiring is still pending).
 *   - Registry round-trips, replacement, clear, list, and the
 *     `registerBuiltInBackends` helper.
 */
import { describe, expect, it } from 'vitest';

import { IoError, ValidationError } from '../../ipc/errors';

import { electronPosPrinterBackend } from './electronPosPrinter.backend';
import { escposBackend } from './escpos.backend';
import {
  DEFAULT_PRINTER_BACKEND_ID,
  PrinterBackendId,
  PRINTER_BACKEND_ID_VALUES,
  type PrinterBackend,
  type PrintRequest,
} from './PrinterBackend';
import {
  PrinterBackendRegistry,
  printerBackendRegistry,
  registerBuiltInBackends,
} from './registry';
import { webcontentsBackend } from './webcontents.backend';

/* ------------------------------------------------------------------ */
/* Fixtures                                                            */
/* ------------------------------------------------------------------ */

/** Sample request matching the shape produced by the receipt formatter (task 5.2). */
const sampleRequest: PrintRequest = {
  printerName: 'Receipt Printer',
  paperSize: '80mm',
  bytes: new Uint8Array([0x1b, 0x40]), // ESC @
};

/* ------------------------------------------------------------------ */
/* PrinterBackendId                                                     */
/* ------------------------------------------------------------------ */

describe('PrinterBackendId', () => {
  it('exposes the three v1 backend ids', () => {
    expect(PRINTER_BACKEND_ID_VALUES).toEqual([
      'escpos',
      'electron-pos-printer',
      'webcontents',
    ]);
  });

  it('defaults to escpos for app_settings.printer_backend', () => {
    expect(DEFAULT_PRINTER_BACKEND_ID).toBe(PrinterBackendId.ESCPOS);
  });
});

/* ------------------------------------------------------------------ */
/* Backend conformance                                                  */
/* ------------------------------------------------------------------ */

describe.each<{ name: string; backend: PrinterBackend; id: PrinterBackendId }>([
  { name: 'escposBackend', backend: escposBackend, id: PrinterBackendId.ESCPOS },
  {
    name: 'electronPosPrinterBackend',
    backend: electronPosPrinterBackend,
    id: PrinterBackendId.ELECTRON_POS_PRINTER,
  },
  {
    name: 'webcontentsBackend',
    backend: webcontentsBackend,
    id: PrinterBackendId.WEBCONTENTS,
  },
])('$name', ({ backend, id }) => {
  it('exposes the matching id and a display name', () => {
    expect(backend.id).toBe(id);
    expect(typeof backend.displayName).toBe('string');
    expect(backend.displayName.length).toBeGreaterThan(0);
  });

  it('list() resolves to an array (empty in v1)', async () => {
    const printers = await backend.list();
    expect(Array.isArray(printers)).toBe(true);
  });

  it('print() rejects with IoError while the wiring is pending (task 5.5)', async () => {
    await expect(backend.print(sampleRequest)).rejects.toBeInstanceOf(IoError);
  });
});

/* ------------------------------------------------------------------ */
/* PrinterBackendRegistry                                              */
/* ------------------------------------------------------------------ */

describe('PrinterBackendRegistry', () => {
  it('register() + get() round-trips a backend', () => {
    const r = new PrinterBackendRegistry();
    r.register(escposBackend);
    expect(r.get(PrinterBackendId.ESCPOS)).toBe(escposBackend);
    expect(r.has(PrinterBackendId.ESCPOS)).toBe(true);
  });

  it('get() throws ValidationError for an unknown id', () => {
    const r = new PrinterBackendRegistry();
    expect(() => r.get(PrinterBackendId.ESCPOS)).toThrow(ValidationError);
  });

  it('register() replaces an existing backend with the same id', () => {
    const r = new PrinterBackendRegistry();
    r.register(escposBackend);
    const replacement: PrinterBackend = {
      ...escposBackend,
      displayName: 'ESC/POS v2',
    };
    r.register(replacement);
    expect(r.get(PrinterBackendId.ESCPOS).displayName).toBe('ESC/POS v2');
  });

  it('clear() drops every registration', () => {
    const r = new PrinterBackendRegistry();
    r.register(escposBackend);
    r.register(webcontentsBackend);
    r.clear();
    expect(r.has(PrinterBackendId.ESCPOS)).toBe(false);
    expect(r.has(PrinterBackendId.WEBCONTENTS)).toBe(false);
    expect(r.list()).toEqual([]);
  });

  it('list() preserves insertion order', () => {
    const r = new PrinterBackendRegistry();
    r.register(webcontentsBackend);
    r.register(escposBackend);
    r.register(electronPosPrinterBackend);
    expect(r.list().map((b) => b.id)).toEqual([
      PrinterBackendId.WEBCONTENTS,
      PrinterBackendId.ESCPOS,
      PrinterBackendId.ELECTRON_POS_PRINTER,
    ]);
  });
});

describe('registerBuiltInBackends', () => {
  it('registers all three v1 backends on a fresh registry', () => {
    const r = new PrinterBackendRegistry();
    registerBuiltInBackends(r);
    expect(r.get(PrinterBackendId.ESCPOS)).toBe(escposBackend);
    expect(r.get(PrinterBackendId.ELECTRON_POS_PRINTER)).toBe(
      electronPosPrinterBackend,
    );
    expect(r.get(PrinterBackendId.WEBCONTENTS)).toBe(webcontentsBackend);
  });

  it('is idempotent — calling twice replaces in place', () => {
    const r = new PrinterBackendRegistry();
    registerBuiltInBackends(r);
    registerBuiltInBackends(r);
    expect(r.list()).toHaveLength(3);
  });
});

describe('printerBackendRegistry singleton', () => {
  it('provides a process-wide registry that registerBuiltInBackends can target', () => {
    printerBackendRegistry.clear();
    registerBuiltInBackends(printerBackendRegistry);
    expect(printerBackendRegistry.get(DEFAULT_PRINTER_BACKEND_ID)).toBe(
      escposBackend,
    );
  });
});
