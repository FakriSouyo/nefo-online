/**
 * `shift.template.ts` — render the **Shift** PDF report
 * (task 7.2; design §PDF Report Layouts; Req 17.2, 17.5, 17.8).
 *
 * Body sections (per design):
 *
 *   - Date range (already shown in the header band, but echoed in
 *     the body so the page reads naturally without scrolling back).
 *   - Shift list (date, staff, start, end, hours).
 *   - Per-staff totals.
 *   - Total scheduled hours.
 *
 * The Shift report does not pull anything from
 * `Bookkeeping_Service.aggregate(period)` — it is a scheduling
 * archive, not a sales summary. To keep every template signature
 * uniform (so the Report_Generator dispatch table can switch on
 * `reportType` without per-arm contortion), the function still
 * accepts `aggregates`, but ignores it.
 *
 * Empty-dataset behaviour (Req 17.8):
 *   - Shift list shows a single `-- No data --` row.
 *   - Per-staff totals show a single `-- No data --` row.
 *   - Total scheduled hours renders as `0`.
 */
import type { IsoDate, HhMm } from '@shared/domain/types';
import type { BookkeepingAggregates } from '@shared/ipc/contracts';

import type { PdfBuilder } from '../pdf.service';

import { drawReportHeader, type ReportHeaderInput } from './_header';
import { NO_DATA_PLACEHOLDER, formatIsoDate } from './_format';

/* ------------------------------------------------------------------ */
/* Public input shape                                                  */
/* ------------------------------------------------------------------ */

/**
 * Display-projection of a Shift row enriched with the staff
 * member's username so the body table can show a human-readable
 * name. The Report_Generator joins `Shift.user_id` against `User`
 * once and forwards the records here.
 */
export interface ShiftReportRow {
  readonly id: string;
  readonly date: IsoDate;
  readonly username: string;
  readonly startTime: HhMm;
  readonly endTime: HhMm;
  readonly note: string | null;
}

/** Per-staff totals row. `hours` carries hours as a decimal. */
export interface ShiftReportStaffTotal {
  readonly username: string;
  readonly shiftCount: number;
  /** Hours in decimal form (e.g. `7.5`); rendered with one fractional digit. */
  readonly hours: number;
}

/** Extras the Shift template needs. */
export interface ShiftReportExtras {
  readonly shifts: readonly ShiftReportRow[];
  readonly perStaff: readonly ShiftReportStaffTotal[];
  /** Total scheduled hours across every shift in the period. */
  readonly totalHours: number;
}

/** Full input accepted by `renderShiftReport`. */
export interface ShiftReportInput {
  readonly header: ReportHeaderInput;
  /**
   * Bookkeeping aggregates for the same period. The Shift report
   * does not consume them but we keep the field for signature
   * uniformity with the other six templates so the Report_Generator
   * dispatch table stays simple.
   */
  readonly aggregates: BookkeepingAggregates;
  readonly extras: ShiftReportExtras;
}

/* ------------------------------------------------------------------ */
/* Layout constants                                                    */
/* ------------------------------------------------------------------ */

const SECTION_GAP = 12;
const HEADING_SIZE = 11;

/* ------------------------------------------------------------------ */
/* Section renderers                                                   */
/* ------------------------------------------------------------------ */

function drawSectionHeading(builder: PdfBuilder, text: string): void {
  builder.moveDown(SECTION_GAP);
  builder.drawText(text, {
    font: builder.fonts.bold,
    size: HEADING_SIZE,
  });
  builder.drawHorizontalRule(0.5);
}

/**
 * Compute the duration in fractional hours given two `HH:mm`
 * strings. Mirrors `Shift_Service.list`'s storage convention; the
 * Report_Generator pre-computes per-row hours, but we use the same
 * helper here when displaying the per-row "Hours" column so the
 * arithmetic stays in the template (no one-off field per row).
 */
function computeShiftHours(start: HhMm, end: HhMm): number {
  const re = /^(\d{2}):(\d{2})$/;
  const sm = re.exec(start);
  const em = re.exec(end);
  if (sm === null || em === null) return 0;
  const startMinutes = Number(sm[1]) * 60 + Number(sm[2]);
  const endMinutes = Number(em[1]) * 60 + Number(em[2]);
  if (!Number.isFinite(startMinutes) || !Number.isFinite(endMinutes)) {
    return 0;
  }
  // `Shift_Service` rejects `end <= start`, so the difference is
  // always positive in well-formed data; clamp defensively just in
  // case a malformed row slips through.
  return Math.max(0, (endMinutes - startMinutes) / 60);
}

/** Format a decimal hours value as `H.h` (one fractional digit). */
function formatHours(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) return '0';
  return hours.toFixed(1);
}

function drawDateRangeSection(
  builder: PdfBuilder,
  header: ReportHeaderInput,
): void {
  drawSectionHeading(builder, 'Date range');
  builder.drawKeyValueRow('From', formatIsoDate(header.period.startDate));
  builder.drawKeyValueRow('To', formatIsoDate(header.period.endDate));
}

function drawShiftListSection(
  builder: PdfBuilder,
  shifts: readonly ShiftReportRow[],
): void {
  drawSectionHeading(builder, 'Shifts');

  if (shifts.length === 0) {
    builder.drawText(NO_DATA_PLACEHOLDER);
    return;
  }

  builder.drawTable(
    [
      { width: 0.2, header: 'Date', align: 'left' },
      { width: 0.25, header: 'Staff', align: 'left' },
      { width: 0.15, header: 'Start', align: 'left' },
      { width: 0.15, header: 'End', align: 'left' },
      { width: 0.25, header: 'Hours', align: 'right' },
    ],
    shifts.map((s) => [
      formatIsoDate(s.date),
      s.username,
      s.startTime,
      s.endTime,
      formatHours(computeShiftHours(s.startTime, s.endTime)),
    ]),
  );
}

function drawPerStaffSection(
  builder: PdfBuilder,
  perStaff: readonly ShiftReportStaffTotal[],
): void {
  drawSectionHeading(builder, 'Per-staff totals');

  if (perStaff.length === 0) {
    builder.drawText(NO_DATA_PLACEHOLDER);
    return;
  }

  builder.drawTable(
    [
      { width: 0.5, header: 'Staff', align: 'left' },
      { width: 0.25, header: 'Shifts', align: 'right' },
      { width: 0.25, header: 'Hours', align: 'right' },
    ],
    perStaff.map((s) => [
      s.username,
      String(s.shiftCount),
      formatHours(s.hours),
    ]),
  );
}

function drawTotalHoursSection(
  builder: PdfBuilder,
  totalHours: number,
): void {
  drawSectionHeading(builder, 'Total scheduled hours');
  builder.drawKeyValueRow('Total hours', formatHours(totalHours), {
    font: builder.fonts.bold,
  });
}

/* ------------------------------------------------------------------ */
/* Public renderer                                                     */
/* ------------------------------------------------------------------ */

export function renderShiftReport(
  builder: PdfBuilder,
  input: ShiftReportInput,
): void {
  drawReportHeader(builder, input.header);
  drawDateRangeSection(builder, input.header);
  drawShiftListSection(builder, input.extras.shifts);
  drawPerStaffSection(builder, input.extras.perStaff);
  drawTotalHoursSection(builder, input.extras.totalHours);
}
