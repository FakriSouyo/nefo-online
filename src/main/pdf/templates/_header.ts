/**
 * `_header.ts` — the shared header band used by every PDF report
 * (task 7.1, design §PDF Report Layouts, Req 17.1).
 *
 * Every template (Daily, Weekly, Monthly, Sales, Expense, Profit_Loss,
 * Shift) opens with the same six lines:
 *
 *   ```
 *   NEFO POS — {report_type}                    Generated: 20 Oct 2025 14:32
 *   {cafe_name}
 *   {cafe_address}
 *   {cafe_phone}
 *   Period: {period_label} ({start_date} – {end_date})
 *   ─────────────────────────────────────────────────────────────────
 *   ```
 *
 * The band reads cafe identity (name / address / phone) from
 * `app_settings` (Req 17.1), the `ReportType` from the request, the
 * resolved `[startAt, endAt]` window from `Bookkeeping_Service`'s
 * canonical period maths (Req 17.5), and a `generatedAt` instant
 * captured by the Report_Generator at the top of the request.
 *
 * The function is pure: it only writes into the supplied
 * `PdfBuilder`. No I/O, no clock reads — the timestamp is supplied so
 * the caller (and the Property 17 test in task 7.4) can pin it.
 *
 * @see ../pdf.service.ts
 * @see design.md §PDF Report Layouts
 * @see Requirements 17.1
 */
import type { ReportType } from '@shared/domain/enums';
import type { IsoDate, IsoDateTime } from '@shared/domain/types';

import type { PdfBuilder } from '../pdf.service';

/* ------------------------------------------------------------------ */
/* Public types                                                        */
/* ------------------------------------------------------------------ */

/**
 * Cafe-identity slice of `AppSettings` consumed by the header. Pulled
 * out into its own type so the Report_Generator (task 7.3) can build
 * the input from the full `AppSettings` record without forwarding
 * unrelated fields like `qrisImagePath` or `enableInteractionSounds`.
 */
export interface ReportHeaderIdentity {
  readonly cafeName: string;
  readonly cafeAddress: string;
  readonly cafePhone: string;
}

/**
 * Resolved period window. The Report_Generator turns the requested
 * `PeriodInput` into this shape via `Bookkeeping_Service`'s
 * `computeBookkeepingPeriodRange`-equivalent maths so the header
 * always shows the same calendar bounds the totals were computed
 * against (the data-consistency invariant from Req 17.5).
 */
export interface ReportHeaderPeriod {
  /** Human-readable label, e.g. `'Today'`, `'This Week'`, `'Custom'`. */
  readonly label: string;
  /** Inclusive start date in `YYYY-MM-DD`. */
  readonly startDate: IsoDate;
  /** Inclusive end date in `YYYY-MM-DD`. */
  readonly endDate: IsoDate;
}

/** Full set of inputs accepted by `drawReportHeader`. */
export interface ReportHeaderInput {
  readonly reportType: ReportType;
  readonly identity: ReportHeaderIdentity;
  readonly period: ReportHeaderPeriod;
  /** ISO-8601 instant captured by the Report_Generator at request-start. */
  readonly generatedAt: IsoDateTime;
}

/* ------------------------------------------------------------------ */
/* Internal formatting helpers                                         */
/* ------------------------------------------------------------------ */

const MONTH_LABELS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

/**
 * Format a calendar date `YYYY-MM-DD` as `DD MMM YYYY` (e.g.
 * `2025-10-20` → `20 Oct 2025`). Returns the input unchanged when it
 * does not match the expected shape so the header still renders even
 * if a malformed string slips through validation upstream.
 */
export function formatDisplayDate(date: IsoDate): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (m === null) return date;
  const year = m[1] ?? '';
  const monthIdx = Number(m[2]) - 1;
  const day = m[3] ?? '';
  const monthLabel = MONTH_LABELS[monthIdx] ?? '???';
  // Strip a leading zero from the day for visual symmetry with the
  // example in design.md ("20 Oct 2025"), but keep the four-digit year.
  const dayNum = Number(day);
  const dayLabel = Number.isFinite(dayNum) ? String(dayNum) : day;
  return `${dayLabel} ${monthLabel} ${year}`;
}

/**
 * Format an ISO-8601 instant as `DD MMM YYYY HH:mm` in the host's
 * local time zone (Req 17.1: "generated-at timestamp in local time").
 *
 * The function mirrors the receipt formatter's `formatDateTime` so
 * the two surfaces line up visually for cafés that print receipts
 * and archive PDFs side by side. We format the parts ourselves
 * (rather than relying on `Intl.DateTimeFormat`) so unit tests get a
 * stable string regardless of the host's `LANG` / `LC_TIME` config.
 *
 * Returns the raw input when the timestamp cannot be parsed —
 * defensive, matching the receipt formatter's policy.
 */
export function formatGeneratedAt(iso: IsoDateTime): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const day = String(d.getDate());
  const mon = MONTH_LABELS[d.getMonth()] ?? '???';
  const year = String(d.getFullYear());
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${day} ${mon} ${year} ${hh}:${mm}`;
}

/**
 * Period summary string used as the fifth header line. Keeps the
 * layout deterministic — same string regardless of `PeriodKind` —
 * so the Property 17 consistency test can assert content without
 * branching on the period kind.
 */
export function formatPeriodLine(period: ReportHeaderPeriod): string {
  const start = formatDisplayDate(period.startDate);
  const end = formatDisplayDate(period.endDate);
  if (start === end) {
    return `Period: ${period.label} (${start})`;
  }
  return `Period: ${period.label} (${start} - ${end})`;
}

/* ------------------------------------------------------------------ */
/* Public renderer                                                     */
/* ------------------------------------------------------------------ */

/** Title-row font size — visually distinct from body text. */
const TITLE_SIZE = 14;
/** Identity-row font size. */
const IDENTITY_SIZE = 10;
/** Generated-at marker size — slightly smaller than the title. */
const META_SIZE = 9;
/** Vertical breathing room added after the header band. */
const HEADER_TRAILING_GAP = 8;

/**
 * Draw the shared header band onto `builder` at the current cursor
 * position. After the call the cursor sits below the trailing rule,
 * ready for the template-specific body sections to render.
 *
 * Layout (top-to-bottom):
 *
 *   1. Title row: `NEFO POS — {report_type}` left, `Generated: …`
 *      right, on the same baseline.
 *   2. Cafe name (bold).
 *   3. Cafe address (regular). Skipped when blank.
 *   4. Cafe phone (regular). Skipped when blank.
 *   5. Period summary (regular).
 *   6. Horizontal rule spanning the content area.
 */
export function drawReportHeader(
  builder: PdfBuilder,
  input: ReportHeaderInput,
): void {
  const { reportType, identity, period, generatedAt } = input;

  // 1. Title + generated-at marker on the same baseline.
  const titleLine = `NEFO POS - ${reportType}`;
  const generatedLine = `Generated: ${formatGeneratedAt(generatedAt)}`;
  builder.drawKeyValueRow(titleLine, generatedLine, {
    font: builder.fonts.bold,
    size: TITLE_SIZE,
  });

  // 2. Cafe name in bold.
  if (identity.cafeName.trim().length > 0) {
    builder.drawText(identity.cafeName.trim(), {
      font: builder.fonts.bold,
      size: IDENTITY_SIZE,
    });
  }

  // 3 & 4. Address and phone — both optional, both render only when
  // a non-empty value is present so the band stays compact for cafes
  // that haven't filled in every Settings field yet.
  if (identity.cafeAddress.trim().length > 0) {
    builder.drawText(identity.cafeAddress.trim(), {
      font: builder.fonts.regular,
      size: IDENTITY_SIZE,
    });
  }
  if (identity.cafePhone.trim().length > 0) {
    builder.drawText(identity.cafePhone.trim(), {
      font: builder.fonts.regular,
      size: IDENTITY_SIZE,
    });
  }

  // 5. Period summary line.
  builder.drawText(formatPeriodLine(period), {
    font: builder.fonts.regular,
    size: META_SIZE,
  });

  // 6. Trailing rule + breathing room.
  builder.drawHorizontalRule(0.75);
  builder.moveDown(HEADER_TRAILING_GAP);
}
