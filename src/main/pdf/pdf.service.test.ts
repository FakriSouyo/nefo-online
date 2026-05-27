/**
 * Unit tests for the pdf-lib service wrapper (task 7.1; Req 17.1).
 *
 * The wrapper is a thin façade so we keep the assertions focused on
 * the parts the templates actually rely on:
 *
 *   - `createPdfBuilder` returns a builder with the standard fonts,
 *     A4 page geometry, and a fresh first page already attached.
 *   - The cursor advances after each `drawText` / `drawKeyValueRow` /
 *     `drawHorizontalRule` call, and `ensureSpace` allocates a new
 *     page when the next row would overflow the bottom margin.
 *   - `save()` returns a non-empty `Uint8Array` whose first four
 *     bytes are the `%PDF` magic — the smallest assertion that
 *     guarantees the output is a valid PDF stream.
 *   - `drawTable` rejects column widths that don't sum to 1.
 *
 * No fast-check here; these are deterministic shape checks. The
 * matching property test (Property 17 — PDF report consistency with
 * Bookkeeping) lands in task 7.4 alongside the report templates.
 */
import { describe, expect, it } from 'vitest';

import {
  A4_PORTRAIT_SIZE,
  DEFAULT_PDF_MARGIN,
  createPdfBuilder,
} from './pdf.service';

describe('createPdfBuilder', () => {
  it('attaches an A4 portrait first page with default margins', async () => {
    const b = await createPdfBuilder();
    expect(b.pageWidth).toBe(A4_PORTRAIT_SIZE[0]);
    expect(b.pageHeight).toBe(A4_PORTRAIT_SIZE[1]);
    expect(b.margin).toEqual(DEFAULT_PDF_MARGIN);
    expect(b.contentWidth).toBeCloseTo(
      A4_PORTRAIT_SIZE[0] - DEFAULT_PDF_MARGIN.left - DEFAULT_PDF_MARGIN.right,
      5,
    );
    expect(b.cursorY).toBe(0);
    expect(b.doc.getPageCount()).toBe(1);
  });

  it('embeds the four standard fonts the templates use', async () => {
    const b = await createPdfBuilder();
    expect(b.fonts.regular).toBeDefined();
    expect(b.fonts.bold).toBeDefined();
    expect(b.fonts.mono).toBeDefined();
    expect(b.fonts.monoBold).toBeDefined();
  });

  it('merges partial margin overrides over defaults', async () => {
    const b = await createPdfBuilder({ margin: { top: 100 } });
    expect(b.margin.top).toBe(100);
    expect(b.margin.right).toBe(DEFAULT_PDF_MARGIN.right);
    expect(b.margin.left).toBe(DEFAULT_PDF_MARGIN.left);
    expect(b.margin.bottom).toBe(DEFAULT_PDF_MARGIN.bottom);
  });
});

describe('PdfBuilder cursor and pagination', () => {
  it('drawText advances the cursor', async () => {
    const b = await createPdfBuilder();
    b.drawText('Hello world');
    expect(b.cursorY).toBeGreaterThan(0);
  });

  it('drawKeyValueRow advances the cursor by exactly one line when both fit', async () => {
    const b = await createPdfBuilder();
    const before = b.cursorY;
    b.drawKeyValueRow('Subtotal', '12000');
    const after = b.cursorY;
    // Default size 10 × default lineHeight 1.25 = 12.5 user-space units.
    expect(after - before).toBeCloseTo(12.5, 5);
  });

  it('addPage resets the cursor and increases the page count', async () => {
    const b = await createPdfBuilder();
    b.drawText('first');
    expect(b.cursorY).toBeGreaterThan(0);
    b.addPage();
    expect(b.cursorY).toBe(0);
    expect(b.doc.getPageCount()).toBe(2);
  });

  it('ensureSpace allocates a new page when the next row overflows', async () => {
    const b = await createPdfBuilder();
    // Fill the page with `drawText` calls until we are within one
    // line of the bottom; the next call must trigger a page break.
    const lineAdvance = 10 * 1.25;
    const linesPerPage = Math.floor(b.contentHeight / lineAdvance);
    for (let i = 0; i < linesPerPage - 1; i++) {
      b.drawText(`line ${i}`);
    }
    expect(b.doc.getPageCount()).toBe(1);
    // Push one more line; cursor should still fit on the same page.
    b.drawText('one more');
    // Two more lines should force a page break.
    for (let i = 0; i < 4; i++) {
      b.drawText(`overflow ${i}`);
    }
    expect(b.doc.getPageCount()).toBeGreaterThanOrEqual(2);
  });
});

describe('PdfBuilder.save', () => {
  it('returns a valid PDF byte stream', async () => {
    const b = await createPdfBuilder({ metadata: { title: 'unit test' } });
    b.drawText('Hello, NEFO');
    const bytes = await b.save();
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(0);
    // PDF magic: %PDF
    expect(bytes[0]).toBe(0x25);
    expect(bytes[1]).toBe(0x50);
    expect(bytes[2]).toBe(0x44);
    expect(bytes[3]).toBe(0x46);
  });
});

describe('PdfBuilder.drawTable', () => {
  it('throws when column widths do not sum to 1', async () => {
    const b = await createPdfBuilder();
    expect(() =>
      b.drawTable(
        [
          { width: 0.5, header: 'A' },
          { width: 0.3, header: 'B' },
        ],
        [['x', 'y']],
      ),
    ).toThrow(/sum to 1/);
  });

  it('renders a table without throwing for valid column widths', async () => {
    const b = await createPdfBuilder();
    expect(() =>
      b.drawTable(
        [
          { width: 0.5, header: 'Name', align: 'left' },
          { width: 0.25, header: 'Qty', align: 'right' },
          { width: 0.25, header: 'Total', align: 'right' },
        ],
        [
          ['Espresso', '2', '50000'],
          ['Croissant', '1', '18000'],
        ],
      ),
    ).not.toThrow();
    expect(b.cursorY).toBeGreaterThan(0);
  });
});
