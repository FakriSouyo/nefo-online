/**
 * Unit tests for the shared PDF report header template (task 7.1;
 * Req 17.1).
 *
 * The header is pure rendering: given a `PdfBuilder` and an input
 * record, it draws the band and advances the cursor. We assert:
 *
 *   - The cursor moves down (i.e. content was rendered).
 *   - The format helpers produce stable strings:
 *       · `formatDisplayDate('2025-10-20')` → `'20 Oct 2025'`
 *       · `formatGeneratedAt(...)` matches `DD MMM YYYY HH:mm`
 *       · `formatPeriodLine` produces a single-date form when start
 *          and end dates collapse, otherwise the dash-joined form.
 *   - Empty cafe-identity fields are skipped (no rows are drawn for
 *     blank address / phone), which is detectable as a smaller cursor
 *     advance than the populated case.
 *
 * The output PDF bytes themselves are checked at the integration
 * level (Property 17 in task 7.4); here we limit ourselves to
 * structural assertions on the helpers.
 */
import { describe, expect, it } from 'vitest';

import { ReportType } from '@shared/domain/enums';

import { createPdfBuilder } from '../pdf.service';

import {
  drawReportHeader,
  formatDisplayDate,
  formatGeneratedAt,
  formatPeriodLine,
  type ReportHeaderInput,
} from './_header';

const baseInput: ReportHeaderInput = {
  reportType: ReportType.Daily,
  identity: {
    cafeName: 'NEFO Cafe',
    cafeAddress: 'Jl. Contoh No. 1, Kota',
    cafePhone: '+62 812 0000 0000',
  },
  period: {
    label: 'Today',
    startDate: '2025-10-20',
    endDate: '2025-10-20',
  },
  generatedAt: '2025-10-20T07:32:00.000Z',
};

describe('formatDisplayDate', () => {
  it('renders YYYY-MM-DD as DD Mon YYYY', () => {
    expect(formatDisplayDate('2025-10-20')).toBe('20 Oct 2025');
    expect(formatDisplayDate('2025-01-05')).toBe('5 Jan 2025');
  });

  it('returns the input unchanged when not parseable', () => {
    expect(formatDisplayDate('not-a-date')).toBe('not-a-date');
    expect(formatDisplayDate('2025/10/20')).toBe('2025/10/20');
  });
});

describe('formatGeneratedAt', () => {
  it('formats a valid ISO instant as DD MMM YYYY HH:mm in local time', () => {
    const out = formatGeneratedAt('2025-10-20T07:32:00.000Z');
    expect(out).toMatch(/^\d{1,2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}$/);
  });

  it('returns the raw input when the timestamp is unparseable', () => {
    expect(formatGeneratedAt('garbage')).toBe('garbage');
  });
});

describe('formatPeriodLine', () => {
  it('collapses to a single date when start === end', () => {
    expect(
      formatPeriodLine({
        label: 'Today',
        startDate: '2025-10-20',
        endDate: '2025-10-20',
      }),
    ).toBe('Period: Today (20 Oct 2025)');
  });

  it('renders a hyphen-joined range when start !== end', () => {
    expect(
      formatPeriodLine({
        label: 'This Week',
        startDate: '2025-10-20',
        endDate: '2025-10-26',
      }),
    ).toBe('Period: This Week (20 Oct 2025 - 26 Oct 2025)');
  });
});

describe('drawReportHeader', () => {
  it('advances the cursor when rendered onto a fresh page', async () => {
    const builder = await createPdfBuilder();
    const before = builder.cursorY;
    drawReportHeader(builder, baseInput);
    expect(builder.cursorY).toBeGreaterThan(before);
  });

  it('produces a valid PDF when followed by save()', async () => {
    const builder = await createPdfBuilder({
      metadata: { title: 'header smoke test' },
    });
    drawReportHeader(builder, baseInput);
    const bytes = await builder.save();
    expect(bytes.length).toBeGreaterThan(0);
    // %PDF magic
    expect(bytes[0]).toBe(0x25);
    expect(bytes[1]).toBe(0x50);
    expect(bytes[2]).toBe(0x44);
    expect(bytes[3]).toBe(0x46);
  });

  it('skips blank identity rows so the band shrinks accordingly', async () => {
    const fullBuilder = await createPdfBuilder();
    drawReportHeader(fullBuilder, baseInput);
    const fullCursor = fullBuilder.cursorY;

    const sparseBuilder = await createPdfBuilder();
    drawReportHeader(sparseBuilder, {
      ...baseInput,
      identity: {
        cafeName: 'NEFO Cafe',
        cafeAddress: '',
        cafePhone: '',
      },
    });
    const sparseCursor = sparseBuilder.cursorY;

    expect(sparseCursor).toBeLessThan(fullCursor);
  });
});
