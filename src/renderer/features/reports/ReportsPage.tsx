/**
 * ReportsPage — Owner-only PDF report generator.
 *
 * Mounted at `/reports` by `nav.tsx`. Owner-only on every layer:
 *
 *   - `nav.tsx` lists the path in `OWNER_ONLY` so Staff cannot see the
 *     entry and the route loader attaches `requireOwner`.
 *   - `ROLE_MATRIX` in `src/main/ipc/guard.ts` rejects the IPC channel
 *     for any non-Owner session (Req 17.6) — the renderer never has to
 *     repeat the role check.
 *
 * Surface (Req 17.1, 17.2, 17.3):
 *
 *   - **Report-type selector** — one option per entry in
 *     `REPORT_TYPE_VALUES`, defaulting to `Daily`. Friendly labels come
 *     from `REPORT_TYPE_LABELS`; the underlying enum string flows into
 *     the PDF header verbatim per Req 17.2.
 *
 *   - **Period selector** — same pattern as `BookkeepingPage`: `Today`,
 *     `This Week`, `This Month`, `Custom Range` with inline custom-
 *     range validation reusing `bookkeeping.validation.ts` so the two
 *     surfaces never drift.
 *
 *   - **Save-path picker** — typed `.pdf` path. The Owner enters an
 *     absolute path the file should be written to; `validateSavePath`
 *     mirrors the server-side `INVALID_SAVE_PATH_MESSAGE` literal so a
 *     single inline error surfaces regardless of which boundary fires
 *     first (Req 17.3). Writability is checked authoritatively by the
 *     service; the resulting `Cannot write to selected location`
 *     message (Req 17.4) is rendered verbatim from the IPC envelope.
 *
 *   - **"Generate PDF" button** — fires `report.generatePdf` with
 *     `{ reportType, period, savePath }` and surfaces success or error
 *     state inline. The button is disabled while a custom range is
 *     invalid, while the save path is invalid, and while a generation
 *     is in flight.
 *
 * The Bookkeeping page's `buildPeriod` and `validateCustomRange`
 * helpers are reused so the two pages stay in sync — Bookkeeping is
 * the canonical math (Req 17.5) and a Report whose period matches a
 * Bookkeeping period must produce identical totals.
 *
 * @see design.md §Service Catalogue (Report_Generator), §PDF Report Layouts
 * @see Requirements 17.1, 17.2, 17.3, 17.4, 17.6
 */
import { useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';

import {
  PeriodKind,
  REPORT_TYPE_VALUES,
  ReportType,
  type PeriodInput,
} from '@shared';

import { IpcCallError, invokeIpc } from '../../hooks/useIpc';
import {
  buildPeriod,
  todayIsoDate,
  validateCustomRange,
  type PeriodChoice,
} from '../bookkeeping/bookkeeping.validation';
import {
  REPORT_TYPE_LABELS,
  REPORT_TYPE_ORDER,
  validateSavePath,
} from './reports.validation';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

const PERIOD_OPTIONS: ReadonlyArray<{ label: string; value: PeriodChoice }> = [
  { label: 'Today', value: PeriodKind.TODAY },
  { label: 'This Week', value: PeriodKind.THIS_WEEK },
  { label: 'This Month', value: PeriodKind.THIS_MONTH },
  { label: 'Custom Range', value: PeriodKind.CUSTOM },
];

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function ReportsPage(): JSX.Element {
  const today = useMemo(() => todayIsoDate(), []);
  const [reportType, setReportType] = useState<ReportType>(ReportType.Daily);
  const [periodChoice, setPeriodChoice] = useState<PeriodChoice>(
    PeriodKind.TODAY,
  );
  const [fromDate, setFromDate] = useState<string>(today);
  const [toDate, setToDate] = useState<string>(today);
  const [savePath, setSavePath] = useState<string>('');
  const [generatedFilePath, setGeneratedFilePath] = useState<string | null>(
    null,
  );

  const customRangeError =
    periodChoice === PeriodKind.CUSTOM
      ? validateCustomRange(fromDate, toDate)
      : undefined;
  const savePathError = validateSavePath(savePath);

  const period = useMemo(
    () => buildPeriod(periodChoice, fromDate, toDate),
    [fromDate, periodChoice, toDate],
  );

  const generateMutation = useMutation({
    mutationFn: (input: {
      reportType: ReportType;
      period: PeriodInput;
      savePath: string;
    }) =>
      invokeIpc(
        'report.generatePdf',
        {
          reportType: input.reportType,
          period: input.period,
          savePath: input.savePath,
        },
        // The page renders the error inline next to the button so the
        // toast host stays quiet — same pattern as the auth pages.
        { swallow: true },
      ),
    onSuccess: (data) => {
      setGeneratedFilePath(data.filePath);
    },
  });

  const submitError =
    generateMutation.error instanceof IpcCallError
      ? generateMutation.error.message
      : generateMutation.error instanceof Error
        ? generateMutation.error.message
        : null;

  // The button is disabled when any input is invalid or a generation
  // is in flight. We do NOT block on `savePathError` while the field
  // is empty so the page does not flash an error before the user has
  // typed anything — `savePathError` is rendered only after a submit
  // attempt or once the user has typed something into the field.
  const canSubmit =
    period !== null &&
    savePathError === undefined &&
    !generateMutation.isPending;

  function handleGenerate(): void {
    setGeneratedFilePath(null);
    generateMutation.reset();
    if (period === null || savePathError !== undefined) {
      return;
    }
    generateMutation.mutate({
      reportType,
      period,
      savePath: savePath.trim(),
    });
  }

  return (
    <section className="space-y-5">
      <header>
        <h1 className="text-2xl font-semibold text-base-content">Reports</h1>
        <p className="text-sm opacity-70">
          Export a PDF report for the chosen type and period.
        </p>
      </header>

      <div className="space-y-5 rounded-lg border border-base-300 bg-base-100 p-5 shadow-sm">
        {/* Report type ------------------------------------------------ */}
        <label className="form-control max-w-md">
          <div className="label">
            <span className="label-text font-medium">Report type</span>
          </div>
          <select
            className="select select-bordered"
            value={reportType}
            onChange={(event) => {
              const next = event.target.value;
              if (REPORT_TYPE_VALUES.includes(next as ReportType)) {
                setReportType(next as ReportType);
              }
            }}
          >
            {REPORT_TYPE_ORDER.map((value) => (
              <option key={value} value={value}>
                {REPORT_TYPE_LABELS[value]}
              </option>
            ))}
          </select>
        </label>

        {/* Period ---------------------------------------------------- */}
        <div className="space-y-2">
          <span className="label-text font-medium">Period</span>
          <div className="join" role="tablist" aria-label="Period selector">
            {PERIOD_OPTIONS.map((option) => {
              const selected = periodChoice === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={`btn join-item btn-sm ${
                    selected ? 'btn-primary' : 'btn-outline'
                  }`}
                  onClick={() => setPeriodChoice(option.value)}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          {periodChoice === PeriodKind.CUSTOM ? (
            <div className="flex flex-wrap items-end gap-2 pt-2">
              <label className="form-control w-40">
                <span className="label-text">From</span>
                <input
                  className="input input-bordered input-sm"
                  type="date"
                  value={fromDate}
                  onChange={(event) => setFromDate(event.target.value)}
                />
              </label>
              <label className="form-control w-40">
                <span className="label-text">To</span>
                <input
                  className="input input-bordered input-sm"
                  type="date"
                  value={toDate}
                  onChange={(event) => setToDate(event.target.value)}
                />
              </label>
            </div>
          ) : null}
          {customRangeError !== undefined ? (
            <div
              role="alert"
              className="alert alert-warning text-sm"
              aria-live="polite"
            >
              {customRangeError}
            </div>
          ) : null}
        </div>

        {/* Save path ------------------------------------------------- */}
        <label className="form-control max-w-2xl">
          <div className="label">
            <span className="label-text font-medium">Save to</span>
            <span className="label-text-alt opacity-60">
              Absolute path ending in <code>.pdf</code>
            </span>
          </div>
          <input
            className="input input-bordered"
            type="text"
            placeholder="/Users/owner/Reports/daily-2025-10-20.pdf"
            value={savePath}
            onChange={(event) => {
              setSavePath(event.target.value);
              if (generatedFilePath !== null) setGeneratedFilePath(null);
              if (generateMutation.error) generateMutation.reset();
            }}
          />
          {savePath.length > 0 && savePathError !== undefined ? (
            <div className="label" role="alert" aria-live="polite">
              <span className="label-text-alt text-error">{savePathError}</span>
            </div>
          ) : null}
        </label>

        {/* Submit ---------------------------------------------------- */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            className="btn btn-primary"
            type="button"
            onClick={handleGenerate}
            disabled={!canSubmit}
          >
            {generateMutation.isPending ? 'Generating…' : 'Generate PDF'}
          </button>
          {generateMutation.isSuccess && generatedFilePath !== null ? (
            <div role="status" className="alert alert-success text-sm">
              <span>
                PDF written to <code>{generatedFilePath}</code>.
              </span>
            </div>
          ) : null}
          {submitError !== null ? (
            <div role="alert" className="alert alert-error text-sm">
              <span>{submitError}</span>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
