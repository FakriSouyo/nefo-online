/**
 * PrinterSettingsPage — Owner-only printer configuration
 * (Req 21.1–21.10).
 *
 * Mounted at `/printer` and wired to the `printer.list`,
 * `printer.test`, `settings.get`, and `settings.update` IPC
 * channels. Owner-only enforcement happens at three layers:
 *
 *   1. The route loader `requireOwner` (`guards.ts`) redirects Staff
 *      sessions to `/pos` (Req 4.2).
 *   2. The IPC `ROLE_MATRIX` rejects Staff/anonymous calls with
 *      `PERMISSION` for `settings.update`, `printer.list`, and
 *      `printer.test` (Req 4.3, 4.7).
 *   3. The service revalidates inputs (Req 29.3, 29.4).
 *
 * Surface (Req 21.2–21.7, 21.8):
 *   - **Printer dropdown** populated from `printer.list`. When the
 *     active session has not configured a default and the OS
 *     reports zero printers, the select is rendered disabled with
 *     a "No printers detected" hint. Selecting a printer issues
 *     `settings.update({ defaultPrinterName })` (Req 21.2).
 *   - **Paper-size toggle** (58mm / 80mm) backed by `receiptPaperSize`
 *     (Req 21.3, 21.4). Rendered as a `join` of two pill buttons so
 *     the active size is unambiguous at a glance.
 *   - **Auto-print toggle** backed by `autoPrintAfterPayment`
 *     (Req 21.5).
 *   - **Copy-count input** validated via `validateCopyCount`
 *     (Req 21.6, 21.7) and persisted via `settings.update` on blur.
 *   - **Test print button** that fires `printer.test` (Req 21.8). On
 *     success the page surfaces a transient confirmation; on failure
 *     ("No printer configured" — Req 21.9, "Printer not found or
 *     offline" — Req 21.10, "Print timed out" — Req 22.7) the error
 *     message reaches the cashier via the standard IPC envelope and
 *     is surfaced as an inline alert near the button.
 *
 * @see design.md §Service Catalogue (Settings_Service, Printer_Service)
 * @see Requirements 21.1–21.10
 */
import {
  useEffect,
  useId,
  useMemo,
  useState,
  type ChangeEvent,
  type FocusEvent,
} from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import {
  ReceiptPaperSize,
  RECEIPT_PAPER_SIZE_VALUES,
  type AppSettings,
} from '@shared';

import { IpcCallError, invokeIpc } from '../../hooks/useIpc';

import {
  COPY_COUNT_MAX,
  COPY_COUNT_MIN,
  validateCopyCount,
} from './printer.validation';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

const SETTINGS_QUERY_KEY = ['settings.get', 'printer'] as const;
const PRINTER_LIST_KEY = ['printer.list'] as const;

const PRINTER_KEYS = [
  'defaultPrinterName',
  'receiptPaperSize',
  'autoPrintAfterPayment',
  'receiptCopyCount',
] as const;

const PAPER_SIZE_LABELS: Record<ReceiptPaperSize, string> = {
  '58mm': '58 mm',
  '80mm': '80 mm',
};

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function PrinterSettingsPage(): JSX.Element {
  const queryClient = useQueryClient();

  const settingsQuery = useQuery({
    queryKey: SETTINGS_QUERY_KEY,
    queryFn: () =>
      invokeIpc('settings.get', { keys: [...PRINTER_KEYS] }, { swallow: true }),
  });

  const printersQuery = useQuery({
    queryKey: PRINTER_LIST_KEY,
    queryFn: () => invokeIpc('printer.list', {}, { swallow: true }),
  });

  const updateMutation = useMutation({
    mutationFn: (patch: Partial<AppSettings>) =>
      invokeIpc(
        'settings.update',
        { patch: patch as never },
        { swallow: true },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SETTINGS_QUERY_KEY });
    },
  });

  const testPrintMutation = useMutation({
    mutationFn: () => invokeIpc('printer.test', {}, { swallow: true }),
  });

  /* ---- form-state mirrored from the loaded settings -------------- */

  const settings = settingsQuery.data?.settings;

  const [paperSize, setPaperSize] = useState<ReceiptPaperSize>(
    ReceiptPaperSize.MM_80,
  );
  const [autoPrint, setAutoPrint] = useState<boolean>(true);
  const [defaultPrinter, setDefaultPrinter] = useState<string | null>(null);
  const [copyCountInput, setCopyCountInput] = useState<string>('1');
  const [copyCountError, setCopyCountError] = useState<string | null>(null);

  // Keep the local form state in sync with the loaded settings the
  // first time they arrive, and any time the query refetches.
  useEffect(() => {
    if (!settings) return;
    if (settings.receiptPaperSize !== undefined) {
      setPaperSize(settings.receiptPaperSize);
    }
    if (settings.autoPrintAfterPayment !== undefined) {
      setAutoPrint(settings.autoPrintAfterPayment);
    }
    if (settings.defaultPrinterName !== undefined) {
      setDefaultPrinter(settings.defaultPrinterName);
    }
    if (settings.receiptCopyCount !== undefined) {
      setCopyCountInput(String(settings.receiptCopyCount));
      setCopyCountError(null);
    }
  }, [settings]);

  const printers = useMemo(
    () => printersQuery.data?.printers ?? [],
    [printersQuery.data],
  );

  /* ---- field-level handlers ------------------------------------- */

  function handlePrinterChange(event: ChangeEvent<HTMLSelectElement>): void {
    const next = event.target.value;
    const value = next.length === 0 ? null : next;
    setDefaultPrinter(value);
    updateMutation.mutate({ defaultPrinterName: value });
  }

  function handlePaperSizeChange(next: ReceiptPaperSize): void {
    if (next === paperSize) return;
    setPaperSize(next);
    updateMutation.mutate({ receiptPaperSize: next });
  }

  function handleAutoPrintToggle(event: ChangeEvent<HTMLInputElement>): void {
    const next = event.target.checked;
    setAutoPrint(next);
    updateMutation.mutate({ autoPrintAfterPayment: next });
  }

  function handleCopyCountChange(event: ChangeEvent<HTMLInputElement>): void {
    const raw = event.target.value;
    setCopyCountInput(raw);
    if (copyCountError !== null) {
      setCopyCountError(null);
    }
  }

  function handleCopyCountBlur(_event: FocusEvent<HTMLInputElement>): void {
    const result = validateCopyCount(copyCountInput);
    if (result.kind === 'error') {
      setCopyCountError(result.message);
      return;
    }
    setCopyCountError(null);
    if (
      settings?.receiptCopyCount !== undefined &&
      settings.receiptCopyCount === result.value
    ) {
      // No-op when the parsed value matches what's already persisted.
      return;
    }
    updateMutation.mutate({ receiptCopyCount: result.value });
  }

  function handleTestPrint(): void {
    testPrintMutation.reset();
    testPrintMutation.mutate();
  }

  /* ---- render ---------------------------------------------------- */

  const printerSelectId = useId();
  const paperSizeLabelId = useId();
  const autoPrintId = useId();
  const copyCountId = useId();
  const copyCountErrorId = `${copyCountId}-error`;

  if (settingsQuery.isLoading) {
    return (
      <section
        className="rounded-lg bg-base-100 p-6 shadow-sm"
        aria-busy="true"
      >
        <h1 className="text-2xl font-semibold text-primary">Printer Settings</h1>
        <p className="mt-2 text-sm opacity-70">Loading settings…</p>
      </section>
    );
  }

  if (settingsQuery.isError) {
    return (
      <section className="rounded-lg bg-base-100 p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-primary">Printer Settings</h1>
        <div role="alert" className="alert alert-error mt-4">
          <span>
            {settingsQuery.error instanceof Error
              ? settingsQuery.error.message
              : 'Failed to load printer settings'}
          </span>
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => void settingsQuery.refetch()}
          >
            Retry
          </button>
        </div>
      </section>
    );
  }

  const persistedPrinterAvailable =
    defaultPrinter !== null &&
    defaultPrinter.length > 0 &&
    !printers.some((p) => p.name === defaultPrinter);

  const updateError =
    updateMutation.error instanceof IpcCallError
      ? updateMutation.error.message
      : updateMutation.error instanceof Error
        ? updateMutation.error.message
        : null;

  const testPrintError =
    testPrintMutation.error instanceof IpcCallError
      ? testPrintMutation.error.message
      : testPrintMutation.error instanceof Error
        ? testPrintMutation.error.message
        : null;

  return (
    <section className="rounded-lg bg-base-100 p-6 shadow-sm">
      <header className="mb-4">
        <h1 className="text-2xl font-semibold text-primary">Printer Settings</h1>
        <p className="mt-1 text-sm opacity-70">
          Choose the receipt printer, paper size, and how many copies to print
          after each payment.
        </p>
      </header>

      <div className="flex flex-col gap-6">
        {/* ----- Printer dropdown (Req 21.1, 21.2) --------------------- */}
        <div className="form-control">
          <label className="label" htmlFor={printerSelectId}>
            <span className="label-text font-medium">Default printer</span>
          </label>
          <select
            id={printerSelectId}
            className="select select-bordered max-w-md"
            value={defaultPrinter ?? ''}
            onChange={handlePrinterChange}
            disabled={
              printersQuery.isLoading || updateMutation.isPending
            }
          >
            <option value="">— Not configured —</option>
            {printers.map((printer) => (
              <option key={printer.name} value={printer.name}>
                {printer.name}
                {printer.isDefault ? ' (system default)' : ''}
              </option>
            ))}
            {persistedPrinterAvailable ? (
              <option value={defaultPrinter ?? ''} disabled>
                {defaultPrinter} (offline)
              </option>
            ) : null}
          </select>
          <div className="label">
            <span className="label-text-alt opacity-70">
              {printersQuery.isLoading
                ? 'Detecting printers…'
                : printers.length === 0
                  ? 'No printers detected by the operating system.'
                  : `${printers.length} printer${printers.length === 1 ? '' : 's'} detected.`}
            </span>
          </div>
          {printersQuery.isError ? (
            <div role="alert" className="alert alert-warning mt-1 text-sm">
              <span>
                Could not list printers:{' '}
                {printersQuery.error instanceof Error
                  ? printersQuery.error.message
                  : 'unknown error'}
              </span>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => void printersQuery.refetch()}
              >
                Retry
              </button>
            </div>
          ) : null}
        </div>

        {/* ----- Paper-size toggle (Req 21.3, 21.4) -------------------- */}
        <div className="form-control">
          <span id={paperSizeLabelId} className="label-text font-medium">
            Receipt paper size
          </span>
          <div
            role="radiogroup"
            aria-labelledby={paperSizeLabelId}
            className="join mt-2"
          >
            {RECEIPT_PAPER_SIZE_VALUES.map((size) => {
              const isActive = paperSize === size;
              return (
                <button
                  key={size}
                  type="button"
                  role="radio"
                  aria-checked={isActive}
                  className={
                    isActive
                      ? 'btn join-item btn-primary'
                      : 'btn join-item btn-outline'
                  }
                  onClick={() => handlePaperSizeChange(size)}
                  disabled={updateMutation.isPending}
                >
                  {PAPER_SIZE_LABELS[size]}
                </button>
              );
            })}
          </div>
          <div className="label">
            <span className="label-text-alt opacity-70">
              58 mm prints 32-character lines; 80 mm prints 48-character lines.
            </span>
          </div>
        </div>

        {/* ----- Auto-print toggle (Req 21.5) -------------------------- */}
        <div className="form-control">
          <label
            className="label cursor-pointer justify-start gap-3"
            htmlFor={autoPrintId}
          >
            <input
              id={autoPrintId}
              type="checkbox"
              className="toggle toggle-primary"
              checked={autoPrint}
              onChange={handleAutoPrintToggle}
              disabled={updateMutation.isPending}
            />
            <span className="label-text font-medium">
              Auto-print receipt after payment
            </span>
          </label>
          <div className="label">
            <span className="label-text-alt opacity-70">
              When enabled, a receipt prints automatically after every cash or
              QRIS payment.
            </span>
          </div>
        </div>

        {/* ----- Copy count (Req 21.6, 21.7) --------------------------- */}
        <div className="form-control max-w-xs">
          <label className="label" htmlFor={copyCountId}>
            <span className="label-text font-medium">Receipt copies</span>
          </label>
          <input
            id={copyCountId}
            type="number"
            inputMode="numeric"
            className={
              copyCountError !== null
                ? 'input input-bordered input-error'
                : 'input input-bordered'
            }
            value={copyCountInput}
            min={COPY_COUNT_MIN}
            max={COPY_COUNT_MAX}
            step={1}
            onChange={handleCopyCountChange}
            onBlur={handleCopyCountBlur}
            aria-invalid={copyCountError !== null}
            aria-describedby={
              copyCountError !== null ? copyCountErrorId : undefined
            }
            disabled={updateMutation.isPending}
          />
          {copyCountError !== null ? (
            <span
              id={copyCountErrorId}
              role="alert"
              className="label-text-alt mt-1 text-error"
            >
              {copyCountError}
            </span>
          ) : (
            <div className="label">
              <span className="label-text-alt opacity-70">
                Number of copies printed after each payment ({COPY_COUNT_MIN}
                –{COPY_COUNT_MAX}).
              </span>
            </div>
          )}
        </div>

        {/* ----- Test print (Req 21.8, 21.9, 21.10) -------------------- */}
        <div className="rounded-lg border border-base-300 bg-base-200 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-medium">Send a test page</p>
              <p className="text-sm opacity-70">
                Prints a short page to confirm the configured printer is
                working.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleTestPrint}
              disabled={
                testPrintMutation.isPending ||
                defaultPrinter === null ||
                defaultPrinter.length === 0
              }
            >
              {testPrintMutation.isPending ? 'Printing…' : 'Test print'}
            </button>
          </div>
          {testPrintMutation.isSuccess ? (
            <div role="status" className="alert alert-success mt-3 text-sm">
              <span>Test page sent to the printer.</span>
            </div>
          ) : null}
          {testPrintError !== null ? (
            <div role="alert" className="alert alert-error mt-3 text-sm">
              <span>{testPrintError}</span>
            </div>
          ) : null}
          {defaultPrinter === null || defaultPrinter.length === 0 ? (
            <p className="mt-3 text-xs opacity-70">
              Select a default printer above to enable test printing.
            </p>
          ) : null}
        </div>

        {/* ----- Save error surface ------------------------------------ */}
        {updateError !== null ? (
          <div role="alert" className="alert alert-error text-sm">
            <span>{updateError}</span>
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => updateMutation.reset()}
            >
              Dismiss
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
