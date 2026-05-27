/**
 * `PrinterBackendRegistry` — runtime registration point for printer
 * backends (Req 31.3, design §PrinterBackend Interface).
 *
 * Mirrors `services/payment/registry.ts`. `Printer_Service` (task 5.5)
 * resolves the active backend by reading
 * `app_settings.printer_backend` and calling `registry.get(id)`. The
 * three v1 backends (`escpos`, `electron-pos-printer`, `webcontents`)
 * register themselves through `registerBuiltInBackends(registry)` at
 * module init — adding a future backend (e.g. a network-only model)
 * requires only a new strategy file and one `register(...)` call,
 * with no `Printer_Service` edits (Req 31.3).
 *
 * The registry is constructed once per process and shared by
 * `Printer_Service` through dependency injection (`registerServices()`
 * wires it up in task 5.5). Tests can build a fresh registry to drive
 * isolated scenarios — design §Test Strategy describes a "printer
 * backend swap" integration test that installs a fake backend, runs
 * `printer.printReceipt`, and asserts the formatted bytes match the
 * expected ESC/POS sequence.
 *
 * @see ./PrinterBackend.ts
 * @see ./escpos.backend.ts
 * @see ./electronPosPrinter.backend.ts
 * @see ./webcontents.backend.ts
 * @see design.md §PrinterBackend Interface (Req 31.3)
 * @see Requirements 31.3
 */
import { ValidationError } from '../../ipc/errors';

import { electronPosPrinterBackend } from './electronPosPrinter.backend';
import { escposBackend } from './escpos.backend';
import type { PrinterBackend, PrinterBackendId } from './PrinterBackend';
import { webcontentsBackend } from './webcontents.backend';

/**
 * Registry of printer backends keyed by `PrinterBackendId`.
 *
 * Tiny by design — adding lifecycle hooks later (probe/health check,
 * enabled flag) keeps the call sites unchanged.
 */
export class PrinterBackendRegistry {
  private readonly backends = new Map<PrinterBackendId, PrinterBackend>();

  /**
   * Register a backend. Replaces any existing registration with the
   * same `id`, which is the expected behaviour when tests swap a
   * fixture backend in for the production one.
   */
  public register(backend: PrinterBackend): void {
    this.backends.set(backend.id, backend);
  }

  /**
   * Resolve a registered backend by id. Throws `ValidationError` when
   * no backend matches so the IPC envelope surfaces a `VALIDATION`
   * code with `field: 'printerBackend'` (Req 29.2). The settings
   * service (task 5.7) re-validates the persisted value before
   * calling this; the explicit error here keeps the registry honest
   * for the test harness too.
   */
  public get(id: PrinterBackendId): PrinterBackend {
    const backend = this.backends.get(id);
    if (!backend) {
      throw new ValidationError(
        'printerBackend',
        `Unknown printer backend: ${id}`,
      );
    }
    return backend;
  }

  /**
   * True when a backend is registered for `id`. Useful for the
   * Settings page to grey out unsupported options without throwing.
   */
  public has(id: PrinterBackendId): boolean {
    return this.backends.has(id);
  }

  /**
   * Drop every registration. Tests use this to start from a clean
   * slate; production code never calls it.
   */
  public clear(): void {
    this.backends.clear();
  }

  /** Stable list of registered backends, in insertion order. */
  public list(): ReadonlyArray<PrinterBackend> {
    return Array.from(this.backends.values());
  }
}

/**
 * Process-wide registry instance shared by `Printer_Service` and the
 * Settings page. `registerServices()` (task 5.5) calls
 * `registerBuiltInBackends` against this instance once at startup;
 * tests should construct their own `PrinterBackendRegistry` rather
 * than mutating this one.
 */
export const printerBackendRegistry = new PrinterBackendRegistry();

/**
 * Register all v1 printer backends on a registry instance. Called
 * from `registerServices()` so the registry is ready before any
 * `printer.list` / `printer.test` / `printer.printReceipt` IPC call
 * can run.
 *
 * Idempotent: registering twice replaces the existing entries, which
 * is the intended behaviour when tests re-invoke `registerServices`
 * against a fixture client.
 *
 * The backend modules export their strategies as singletons. They
 * depend only on the `PrinterBackend` interface and `IoError`, so
 * importing them here introduces no cycle (they do not import the
 * registry).
 */
export function registerBuiltInBackends(
  registry: PrinterBackendRegistry,
): void {
  registry.register(escposBackend);
  registry.register(electronPosPrinterBackend);
  registry.register(webcontentsBackend);
}
