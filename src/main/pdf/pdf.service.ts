/**
 * `pdf.service.ts` — thin, side-effect-free wrapper around `pdf-lib`
 * (task 7.1, design §PDF Report Layouts, Req 17.1).
 *
 * The Report_Generator (task 7.3) and the seven report templates
 * (task 7.2) never reach for `pdf-lib` directly. Instead they ask
 * `createPdfBuilder(...)` for a `PdfBuilder` — a small façade carrying
 * the document, the standard fonts, an A4-portrait page, page-relative
 * margins, and a top-down "cursor" that advances as content is drawn.
 *
 * Centralising the wrapper buys us three things:
 *
 *   1. **A single page model.** `pdf-lib` reports coordinates from the
 *      bottom-left corner. Templates always think in top-down "y from
 *      the top of the content area" terms, which matches the receipt
 *      formatter's mental model and the design's example diagrams.
 *      The builder hides the flip and the margin maths so a template
 *      just calls `drawText(...)` and trusts the cursor to advance.
 *
 *   2. **Pagination.** `ensureSpace(h)` allocates a fresh page (with
 *      its own header band — re-rendered by templates that opt in) as
 *      soon as a row would overflow the bottom margin. Without this
 *      every template would re-implement the same overflow logic.
 *
 *   3. **Helpers for the common shapes.** Reports use a small
 *      vocabulary: a centred title line, a left/right key-value row,
 *      a horizontal rule, and a fixed-column table. Each helper
 *      returns to the same column model (margin-bounded width) so
 *      templates compose them without juggling pixel coordinates.
 *
 * The wrapper deliberately does NOT write files; `report.service.ts`
 * (task 7.3) owns disk I/O and `savePath` validation (Req 17.4). The
 * builder's `save()` method returns a `Uint8Array` of the rendered
 * PDF bytes, leaving file-system concerns to the caller.
 *
 * @see ./templates/_header.ts
 * @see design.md §PDF Report Layouts
 * @see Requirements 17.1, 17.5
 */
import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
  type RGB,
} from 'pdf-lib';

/* ------------------------------------------------------------------ */
/* Page geometry                                                       */
/* ------------------------------------------------------------------ */

/**
 * A4 portrait page size in PDF user-space units (1 unit = 1/72 inch).
 * 595.28 × 841.89 matches the value `pdf-lib` ships in `PageSizes.A4`
 * but spelt out here so the wrapper stays self-contained and the
 * templates can read the constant from a single place.
 */
export const A4_PORTRAIT_SIZE: readonly [number, number] = [595.28, 841.89];

/** Page-relative margins in user-space units. */
export interface PdfMargin {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

/** Default margin: 48 units ≈ 17 mm — comfortable for archival reports. */
export const DEFAULT_PDF_MARGIN: PdfMargin = {
  top: 48,
  right: 48,
  bottom: 48,
  left: 48,
} as const;

/** Default body-text size used by the helpers when none is supplied. */
export const DEFAULT_FONT_SIZE = 10;

/** Default leading multiplier (line height) applied after `drawText`. */
export const DEFAULT_LINE_HEIGHT = 1.25;

/* ------------------------------------------------------------------ */
/* Public option types                                                 */
/* ------------------------------------------------------------------ */

/** Options accepted by `createPdfBuilder`. */
export interface CreatePdfBuilderOptions {
  /** `[width, height]` of every page; defaults to A4 portrait. */
  pageSize?: readonly [number, number];
  /** Margins applied to every page. Partial overrides merge into defaults. */
  margin?: Partial<PdfMargin>;
  /** Optional metadata stamped into the PDF document dictionary. */
  metadata?: {
    title?: string;
    author?: string;
    subject?: string;
    creator?: string;
    producer?: string;
  };
}

/** Options accepted by the text-drawing helpers. */
export interface DrawTextOptions {
  /** Font face. Defaults to `fonts.regular`. */
  font?: PDFFont;
  /** Font size in user-space units. Defaults to `DEFAULT_FONT_SIZE`. */
  size?: number;
  /** RGB ink. Defaults to opaque black. */
  color?: RGB;
  /**
   * Vertical space added after the line, expressed as a multiplier of
   * `size`. Defaults to `DEFAULT_LINE_HEIGHT`. Set to `0` to keep the
   * cursor on the current baseline (used by `drawKeyValueRow` to draw
   * two strings on the same line before advancing).
   */
  lineHeight?: number;
}

/** Per-column specification for `drawTable`. */
export interface PdfTableColumn {
  /** Column width as a fraction of the content area (must sum to 1). */
  readonly width: number;
  /** Cell text alignment within the column. Defaults to `'left'`. */
  readonly align?: 'left' | 'right' | 'center';
  /** Optional header label rendered in bold above the data rows. */
  readonly header?: string;
}

/** Options accepted by `drawTable`. */
export interface PdfTableOptions {
  /** Font size used by both header and body cells. Defaults to body size. */
  size?: number;
  /** Vertical padding around every row in user-space units. */
  rowPadding?: number;
}

/* ------------------------------------------------------------------ */
/* Public builder interface                                            */
/* ------------------------------------------------------------------ */

/** The standard fonts every template can reach without re-embedding. */
export interface PdfFonts {
  readonly regular: PDFFont;
  readonly bold: PDFFont;
  readonly mono: PDFFont;
  readonly monoBold: PDFFont;
}

/**
 * Top-level façade returned by `createPdfBuilder`. Templates receive a
 * builder, draw their content top-down, and call `save()` to obtain
 * the final byte stream. The cursor model is "y measured from the top
 * of the content area"; the builder converts to `pdf-lib`'s
 * bottom-origin coordinates internally.
 */
export interface PdfBuilder {
  /** Underlying document. Exposed so advanced templates (e.g. embed
   *  a QRIS preview image) can drop down to `pdf-lib` if needed. */
  readonly doc: PDFDocument;
  /** Embedded standard fonts. */
  readonly fonts: PdfFonts;
  /** Active page; reassigned whenever `addPage()` runs. */
  page: PDFPage;
  /** Width and height of every page in user-space units. */
  readonly pageWidth: number;
  readonly pageHeight: number;
  /** Page margins (read-only — set at construction time). */
  readonly margin: PdfMargin;
  /** `pageWidth - margin.left - margin.right`. */
  readonly contentWidth: number;
  /** `pageHeight - margin.top - margin.bottom`. */
  readonly contentHeight: number;

  /**
   * Distance from the top margin to the current insertion point. `0`
   * means "the cursor is on the first body line of the page". The
   * value is monotonically non-decreasing within a page; a new page
   * resets it to `0`.
   */
  cursorY: number;

  /** Append a fresh blank page and reset `cursorY` to `0`. */
  addPage(): PDFPage;
  /** Move the cursor down by `units`. Negative deltas are clamped to 0. */
  moveDown(units: number): void;
  /**
   * Make sure at least `height` user-space units of vertical room
   * remain on the current page. If not, allocate a new page (header
   * bands are NOT auto-rendered — a template that wants a repeated
   * header must register an `onPageBreak` callback when it is added,
   * which we leave to a later iteration).
   */
  ensureSpace(height: number): void;

  /** Draw a single text line at the current cursor and advance it. */
  drawText(text: string, options?: DrawTextOptions): void;
  /** Draw text right-aligned to the right content edge. */
  drawTextRight(text: string, options?: DrawTextOptions): void;
  /** Draw text horizontally centred within the content column. */
  drawTextCentered(text: string, options?: DrawTextOptions): void;
  /**
   * Draw a left label and a right value on the same baseline, then
   * advance the cursor. Wraps the label across multiple lines if
   * `label.width + value.width + minGap > contentWidth`; the value
   * always ends pinned to the right content edge.
   */
  drawKeyValueRow(label: string, value: string, options?: DrawTextOptions): void;

  /**
   * Stroke a horizontal line spanning the content area at the current
   * cursor. Advances the cursor by `thickness + 4` units of leading
   * so callers do not have to maintain spacing manually.
   */
  drawHorizontalRule(thickness?: number, color?: RGB): void;

  /**
   * Render a table with fixed column widths. Column widths are
   * expressed as fractions of `contentWidth` and must sum to `1`
   * (within a small floating-point tolerance). Headers are drawn
   * bold; rows are drawn with the regular font. The cursor advances
   * past the bottom of the table when the call returns.
   */
  drawTable(
    columns: readonly PdfTableColumn[],
    rows: readonly (readonly string[])[],
    options?: PdfTableOptions,
  ): void;

  /** Render the document and return its raw bytes. */
  save(): Promise<Uint8Array>;
}

/* ------------------------------------------------------------------ */
/* Internal helpers                                                    */
/* ------------------------------------------------------------------ */

/** Opaque black, used as the default ink. */
const BLACK: RGB = rgb(0, 0, 0);

/** Default rule colour (mid-grey) for `drawHorizontalRule`. */
const RULE_COLOR: RGB = rgb(0.6, 0.6, 0.6);

/**
 * Wrap a single string so each produced segment fits within
 * `maxWidth` user-space units when rendered with `font` at `size`.
 * Splits on whitespace; falls back to a hard split when a single
 * token exceeds the width (matches the receipt formatter's strategy).
 */
function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string[] {
  if (text.length === 0) return [''];
  if (maxWidth <= 0) return [text];

  const words = text.split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return [''];

  const out: string[] = [];
  let line = '';
  const widthOf = (s: string): number => font.widthOfTextAtSize(s, size);

  for (const word of words) {
    const candidate = line.length === 0 ? word : `${line} ${word}`;
    if (widthOf(candidate) <= maxWidth) {
      line = candidate;
      continue;
    }
    if (line.length > 0) {
      out.push(line);
      line = '';
    }
    // Word alone is wider than the column — hard-split character by
    // character so the invariant `widthOf(segment) <= maxWidth` holds.
    if (widthOf(word) > maxWidth) {
      let current = '';
      for (const ch of word) {
        const next = current + ch;
        if (widthOf(next) > maxWidth && current.length > 0) {
          out.push(current);
          current = ch;
        } else {
          current = next;
        }
      }
      if (current.length > 0) line = current;
    } else {
      line = word;
    }
  }
  if (line.length > 0) out.push(line);
  return out.length > 0 ? out : [''];
}

/**
 * Replace ASCII characters that the standard 14 PDF fonts can render
 * directly and substitute every other code point with `?`. The
 * standard fonts use WinAnsi / MacRoman encodings and will throw on
 * unsupported runes (`encodeUnsupportedCodePoint`); v1 reports stay
 * ASCII-safe for the same reason the receipt formatter does — until
 * a font-fallback story lands we substitute rather than crash.
 */
function sanitiseAscii(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    out += code >= 0x20 && code <= 0x7e ? text[i] : '?';
  }
  return out;
}

/**
 * Convert a top-down `cursorY` (distance from the top margin) into a
 * baseline `y` in `pdf-lib`'s bottom-origin coordinate system.
 *
 * The text baseline sits at `topMargin + cursorY + textHeight` from
 * the top of the page. We approximate `textHeight` with the font's
 * ascent at `size` so the visible glyph top aligns with `cursorY`.
 */
function baselineY(
  builder: InternalPdfBuilder,
  size: number,
  font: PDFFont,
): number {
  const ascent = font.heightAtSize(size, { descender: false });
  return (
    builder.pageHeight - builder.margin.top - builder.cursorY - ascent
  );
}

/* ------------------------------------------------------------------ */
/* Concrete builder                                                    */
/* ------------------------------------------------------------------ */

/**
 * Internal builder type. The class implements `PdfBuilder` but keeps
 * its constructor private; consumers must go through
 * `createPdfBuilder(...)`. The split exists so `baselineY` (a
 * file-private helper) can read margins / page geometry from a
 * structurally-typed reference rather than depending on the class.
 */
interface InternalPdfBuilder extends PdfBuilder {
  /** Active page reference; tracked alongside `cursorY`. */
  page: PDFPage;
}

class PdfBuilderImpl implements InternalPdfBuilder {
  public readonly margin: PdfMargin;
  public readonly pageWidth: number;
  public readonly pageHeight: number;
  public readonly contentWidth: number;
  public readonly contentHeight: number;
  public page: PDFPage;
  public cursorY = 0;

  constructor(
    public readonly doc: PDFDocument,
    public readonly fonts: PdfFonts,
    pageSize: readonly [number, number],
    margin: PdfMargin,
  ) {
    this.pageWidth = pageSize[0];
    this.pageHeight = pageSize[1];
    this.margin = margin;
    this.contentWidth = this.pageWidth - margin.left - margin.right;
    this.contentHeight = this.pageHeight - margin.top - margin.bottom;
    this.page = doc.addPage([this.pageWidth, this.pageHeight]);
  }

  public addPage(): PDFPage {
    this.page = this.doc.addPage([this.pageWidth, this.pageHeight]);
    this.cursorY = 0;
    return this.page;
  }

  public moveDown(units: number): void {
    if (units <= 0) return;
    this.cursorY += units;
  }

  public ensureSpace(height: number): void {
    if (this.cursorY + height <= this.contentHeight) return;
    this.addPage();
  }

  public drawText(text: string, options: DrawTextOptions = {}): void {
    const font = options.font ?? this.fonts.regular;
    const size = options.size ?? DEFAULT_FONT_SIZE;
    const color = options.color ?? BLACK;
    const lineHeight = options.lineHeight ?? DEFAULT_LINE_HEIGHT;
    const safe = sanitiseAscii(text);

    const lines = wrapText(safe, font, size, this.contentWidth);
    const lineAdvance = size * lineHeight;
    for (const line of lines) {
      this.ensureSpace(lineAdvance);
      this.page.drawText(line, {
        x: this.margin.left,
        y: baselineY(this, size, font),
        size,
        font,
        color,
      });
      this.cursorY += lineAdvance;
    }
  }

  public drawTextRight(text: string, options: DrawTextOptions = {}): void {
    const font = options.font ?? this.fonts.regular;
    const size = options.size ?? DEFAULT_FONT_SIZE;
    const color = options.color ?? BLACK;
    const lineHeight = options.lineHeight ?? DEFAULT_LINE_HEIGHT;
    const safe = sanitiseAscii(text);

    const lines = wrapText(safe, font, size, this.contentWidth);
    const lineAdvance = size * lineHeight;
    const rightEdge = this.pageWidth - this.margin.right;
    for (const line of lines) {
      this.ensureSpace(lineAdvance);
      const w = font.widthOfTextAtSize(line, size);
      this.page.drawText(line, {
        x: rightEdge - w,
        y: baselineY(this, size, font),
        size,
        font,
        color,
      });
      this.cursorY += lineAdvance;
    }
  }

  public drawTextCentered(
    text: string,
    options: DrawTextOptions = {},
  ): void {
    const font = options.font ?? this.fonts.regular;
    const size = options.size ?? DEFAULT_FONT_SIZE;
    const color = options.color ?? BLACK;
    const lineHeight = options.lineHeight ?? DEFAULT_LINE_HEIGHT;
    const safe = sanitiseAscii(text);

    const lines = wrapText(safe, font, size, this.contentWidth);
    const lineAdvance = size * lineHeight;
    const centerX = this.margin.left + this.contentWidth / 2;
    for (const line of lines) {
      this.ensureSpace(lineAdvance);
      const w = font.widthOfTextAtSize(line, size);
      this.page.drawText(line, {
        x: centerX - w / 2,
        y: baselineY(this, size, font),
        size,
        font,
        color,
      });
      this.cursorY += lineAdvance;
    }
  }

  public drawKeyValueRow(
    label: string,
    value: string,
    options: DrawTextOptions = {},
  ): void {
    const font = options.font ?? this.fonts.regular;
    const size = options.size ?? DEFAULT_FONT_SIZE;
    const color = options.color ?? BLACK;
    const lineHeight = options.lineHeight ?? DEFAULT_LINE_HEIGHT;
    const safeLabel = sanitiseAscii(label);
    const safeValue = sanitiseAscii(value);
    const lineAdvance = size * lineHeight;
    const rightEdge = this.pageWidth - this.margin.right;

    const labelWidth = font.widthOfTextAtSize(safeLabel, size);
    const valueWidth = font.widthOfTextAtSize(safeValue, size);
    const minGap = size * 0.5;

    if (labelWidth + minGap + valueWidth <= this.contentWidth) {
      this.ensureSpace(lineAdvance);
      const baseline = baselineY(this, size, font);
      this.page.drawText(safeLabel, {
        x: this.margin.left,
        y: baseline,
        size,
        font,
        color,
      });
      this.page.drawText(safeValue, {
        x: rightEdge - valueWidth,
        y: baseline,
        size,
        font,
        color,
      });
      this.cursorY += lineAdvance;
      return;
    }

    // Fall back: label wraps onto its own line(s), value lands on a
    // fresh line right-aligned to the column edge. Keeps the helper
    // honest when label + value can't share a row.
    this.drawText(safeLabel, options);
    this.drawTextRight(safeValue, options);
  }

  public drawHorizontalRule(
    thickness = 0.5,
    color: RGB = RULE_COLOR,
  ): void {
    const advance = thickness + 4;
    this.ensureSpace(advance);
    const y =
      this.pageHeight -
      this.margin.top -
      this.cursorY -
      thickness / 2;
    this.page.drawLine({
      start: { x: this.margin.left, y },
      end: { x: this.pageWidth - this.margin.right, y },
      thickness,
      color,
    });
    this.cursorY += advance;
  }

  public drawTable(
    columns: readonly PdfTableColumn[],
    rows: readonly (readonly string[])[],
    options: PdfTableOptions = {},
  ): void {
    if (columns.length === 0) return;
    const totalFraction = columns.reduce((sum, c) => sum + c.width, 0);
    if (Math.abs(totalFraction - 1) > 0.01) {
      throw new Error(
        `drawTable: column widths must sum to 1 (got ${totalFraction.toFixed(3)})`,
      );
    }

    const size = options.size ?? DEFAULT_FONT_SIZE;
    const rowPadding = options.rowPadding ?? 4;
    const lineAdvance = size * DEFAULT_LINE_HEIGHT;

    const drawRow = (cells: readonly string[], font: PDFFont): void => {
      // Pre-wrap every cell so we know how tall the row must be.
      const wrappedPerCell: string[][] = [];
      for (let i = 0; i < columns.length; i++) {
        const colWidth = (columns[i]?.width ?? 0) * this.contentWidth;
        const text = sanitiseAscii(cells[i] ?? '');
        wrappedPerCell.push(
          wrapText(text, font, size, Math.max(0, colWidth - rowPadding)),
        );
      }
      const maxLines = wrappedPerCell.reduce(
        (m, lines) => Math.max(m, lines.length),
        1,
      );
      const rowHeight = maxLines * lineAdvance + rowPadding;
      this.ensureSpace(rowHeight);
      const rowTopCursor = this.cursorY;

      let xCursor = this.margin.left;
      for (let i = 0; i < columns.length; i++) {
        const col = columns[i];
        if (col === undefined) continue;
        const colWidth = col.width * this.contentWidth;
        const align = col.align ?? 'left';
        const lines = wrappedPerCell[i] ?? [''];
        for (let li = 0; li < lines.length; li++) {
          const line = lines[li] ?? '';
          const lineCursor = rowTopCursor + li * lineAdvance;
          const baseline =
            this.pageHeight -
            this.margin.top -
            lineCursor -
            font.heightAtSize(size, { descender: false });
          let drawX = xCursor;
          const w = font.widthOfTextAtSize(line, size);
          if (align === 'right') {
            drawX = xCursor + colWidth - w - rowPadding / 2;
          } else if (align === 'center') {
            drawX = xCursor + (colWidth - w) / 2;
          } else {
            drawX = xCursor + rowPadding / 2;
          }
          this.page.drawText(line, {
            x: drawX,
            y: baseline,
            size,
            font,
            color: BLACK,
          });
        }
        xCursor += colWidth;
      }
      this.cursorY = rowTopCursor + rowHeight;
    };

    const hasHeader = columns.some((c) => c.header !== undefined);
    if (hasHeader) {
      drawRow(
        columns.map((c) => c.header ?? ''),
        this.fonts.bold,
      );
      this.drawHorizontalRule(0.5);
    }
    for (const row of rows) {
      drawRow(row, this.fonts.regular);
    }
  }

  public async save(): Promise<Uint8Array> {
    return this.doc.save();
  }
}

/* ------------------------------------------------------------------ */
/* Factory                                                             */
/* ------------------------------------------------------------------ */

/**
 * Build a fresh `PdfBuilder` ready for templates to draw into. The
 * factory is async because `pdf-lib` returns promises for both
 * `PDFDocument.create()` and `embedFont(...)`. The first page is
 * appended eagerly so templates can call `drawText(...)` without
 * checking whether a page exists yet.
 */
export async function createPdfBuilder(
  options: CreatePdfBuilderOptions = {},
): Promise<PdfBuilder> {
  const doc = await PDFDocument.create();

  if (options.metadata) {
    const m = options.metadata;
    if (m.title !== undefined) doc.setTitle(m.title);
    if (m.author !== undefined) doc.setAuthor(m.author);
    if (m.subject !== undefined) doc.setSubject(m.subject);
    if (m.creator !== undefined) doc.setCreator(m.creator);
    if (m.producer !== undefined) doc.setProducer(m.producer);
  }

  const [regular, bold, mono, monoBold] = await Promise.all([
    doc.embedFont(StandardFonts.Helvetica),
    doc.embedFont(StandardFonts.HelveticaBold),
    doc.embedFont(StandardFonts.Courier),
    doc.embedFont(StandardFonts.CourierBold),
  ]);

  const fonts: PdfFonts = { regular, bold, mono, monoBold };
  const margin: PdfMargin = {
    ...DEFAULT_PDF_MARGIN,
    ...(options.margin ?? {}),
  };
  const pageSize = options.pageSize ?? A4_PORTRAIT_SIZE;

  return new PdfBuilderImpl(doc, fonts, pageSize, margin);
}

/* ------------------------------------------------------------------ */
/* Re-exports                                                          */
/* ------------------------------------------------------------------ */

/** Re-exported so templates can construct colours without a second
 *  `pdf-lib` import. Mirrors `pdf-lib`'s `rgb` helper exactly. */
export { rgb } from 'pdf-lib';
export type { PDFFont, PDFPage, RGB } from 'pdf-lib';
