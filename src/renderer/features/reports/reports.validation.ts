/**
 * Renderer-side validators and labels for the Reports page.
 *
 * Mirrors the rules enforced by `Report_Generator.generatePdf`
 * (`src/main/services/report.service.ts`) and the corresponding Zod
 * schema (`reportGeneratePdfSchema`) so the user gets inline feedback
 * before the IPC round-trip. See Req 17.1, 17.2, 17.3 for the data
 * rules and Req 27.6 / 27.7 for the inline-error UX.
 *
 * Keeping validators in their own module (rather than inlining inside
 * `ReportsPage.tsx`) follows the same pattern as
 * `features/bookkeeping/bookkeeping.validation.ts` and
 * `features/expenses/expenses.validation.ts`: pure functions are easy
 * to unit-test and call sites stay terse.
 */
import {
  REPORT_TYPE_VALUES,
  ReportType,
} from '@shared';

/**
 * Human-friendly labels for each `ReportType`. The enum string itself
 * (`Profit_Loss`) flows into PDF headers verbatim per Req 17.2; this
 * label is the friendly form shown in the dropdown only.
 */
export const REPORT_TYPE_LABELS: Readonly<Record<ReportType, string>> = {
  Daily: 'Daily',
  Weekly: 'Weekly',
  Monthly: 'Monthly',
  Sales: 'Sales',
  Expense: 'Expense',
  Profit_Loss: 'Profit / Loss',
  Shift: 'Shift',
};

/**
 * Stable iteration tuple for rendering the selector. Matches the
 * tuple in `@shared/domain/enums` (`REPORT_TYPE_VALUES`) one-for-one
 * so the dropdown order tracks the source of truth.
 */
export const REPORT_TYPE_ORDER: ReadonlyArray<ReportType> = REPORT_TYPE_VALUES;

/** Unified error message for empty / missing save paths (Req 17.3). */
export const SAVE_PATH_REQUIRED_MESSAGE = 'Save path is required.';

/**
 * Unified error message for paths that do not end with `.pdf`. Matches
 * the server-side `INVALID_SAVE_PATH_MESSAGE` literal so a single
 * inline error surfaces regardless of which boundary fires first
 * (Req 17.3).
 */
export const SAVE_PATH_EXTENSION_MESSAGE = 'Save path must end with .pdf';

/** PDF extension expected on `savePath`. Match is case-insensitive. */
const PDF_EXTENSION = '.pdf';

/**
 * Validate the typed save path. Returns a single message string when
 * invalid (suitable for an inline alert), or `undefined` on success.
 *
 *   - Required, non-empty after trimming (Req 17.3).
 *   - Must end with `.pdf` (case-insensitive — `.PDF` is accepted by
 *     the server-side `path.extname(input).toLowerCase()` check).
 *
 * Writability is not checked client-side — the service performs the
 * authoritative `fs.accessSync` probe and returns
 * `Cannot write to selected location` (Req 17.4) when the directory
 * is missing or read-only. The renderer surfaces that message
 * verbatim from the IPC error envelope.
 */
export function validateSavePath(input: string): string | undefined {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return SAVE_PATH_REQUIRED_MESSAGE;
  }
  const lowered = trimmed.toLowerCase();
  if (!lowered.endsWith(PDF_EXTENSION)) {
    return SAVE_PATH_EXTENSION_MESSAGE;
  }
  // A bare `.pdf` (no basename) is technically a hidden file on POSIX
  // and not what the user meant — reject so they get a clear nudge.
  if (lowered === PDF_EXTENSION) {
    return SAVE_PATH_EXTENSION_MESSAGE;
  }
  return undefined;
}
