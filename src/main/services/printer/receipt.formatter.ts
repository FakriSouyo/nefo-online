/**
 * `receipt.formatter.ts` — paper-size-aware receipt layout (task 5.2,
 * design §Receipt Format Spec, Req 22.2 / 22.6).
 *
 * The formatter is a pure, synchronous module. Given a persisted Order,
 * its OrderItems, the matching Payment, and the cafe-identity slice of
 * `app_settings`, it produces:
 *
 *   - `formatReceiptText(...)`  → an array of fixed-width text lines.
 *     Every line is guaranteed to satisfy `line.length <= width` where
 *     `width === 32` for `58mm` paper and `width === 48` for `80mm`
 *     (Req 22.6). This is the invariant exercised by Property 26 in
 *     task 5.3.
 *   - `formatReceiptBytes(...)` → a `Uint8Array` carrying the same
 *     content as ASCII bytes, framed by the minimal ESC/POS commands
 *     needed to print and cut the receipt (init + line feeds + cut).
 *     Richer command sequences (centered/bold for the cafe name,
 *     double-height title, etc.) land in task 5.5 alongside the
 *     `node-thermal-printer` wiring; v1 emits plain ASCII so the
 *     formatter stays independent of any native module.
 *
 * The layout primitives mirror design §Receipt Format Spec:
 *
 *   - `header`        — centered cafe name / address / phone.
 *   - `kv`            — left-aligned label, right-aligned value on the
 *                        same line when both fit; otherwise the value
 *                        wraps onto a new right-aligned line.
 *   - `divider`       — full-width row of `=` (section break) or `-`
 *                        (sub-section break, currently used between the
 *                        item list and the totals block).
 *   - `item`          — line 1: item name + `xN` quantity marker
 *                        right-aligned to the column edge. Optional
 *                        line 2: indented `*note*`. Final line: unit
 *                        price and line subtotal right-aligned.
 *   - `total`         — section footer with subtotal / discount / TOTAL.
 *   - `payment block` — CASH carries `Cash` / `Change`; QRIS carries
 *                        `Status` and an optional `Note`.
 *   - `footer`        — centered "Terima kasih, sampai jumpa!" tagline.
 *
 * The line-width invariant is enforced internally: every helper that
 * produces lines (`center`, `right`, `kv`, `wrap`, `formatItem`) emits
 * strings whose `.length` is at most `width`. The top-level builder
 * concatenates these primitives directly without any further string
 * manipulation, so the invariant lifts to the whole receipt.
 *
 * @see ./PrinterBackend.ts
 * @see design.md §Receipt Format Spec
 * @see Requirements 22.2, 22.6
 */
import type { ReceiptPaperSize } from '@shared/domain/enums';
import type {
  Order,
  OrderItem,
  Payment,
} from '@shared/domain/types';

/* ------------------------------------------------------------------ */
/* Public types                                                        */
/* ------------------------------------------------------------------ */

/**
 * Cafe-identity slice of `app_settings` plus the paper-size selector
 * needed by the formatter. Pulled out into its own type so callers
 * (`Printer_Service`, the test harness, the `printer.test` IPC handler)
 * can build the input from `AppSettings` directly without forwarding
 * unrelated fields like `qrisImagePath` or `enableInteractionSounds`.
 */
export interface ReceiptSettings {
  readonly cafe_name: string;
  readonly cafe_address: string;
  readonly cafe_phone: string;
  readonly paper_size: ReceiptPaperSize;
}

/** Resolved column width per paper size (Req 22.6). */
export const PAPER_WIDTH: Record<ReceiptPaperSize, 32 | 48> = {
  '58mm': 32,
  '80mm': 48,
} as const;

/* ------------------------------------------------------------------ */
/* Primitive helpers                                                   */
/* ------------------------------------------------------------------ */

/**
 * Hard-truncate `text` to at most `width` characters. Used as a last
 * resort by `center`, `right`, and `wrap` so the line-width invariant
 * holds even for pathological inputs (e.g. an 80-character item name
 * on a 32-char roll).
 */
function clip(text: string, width: number): string {
  if (width <= 0) return '';
  return text.length <= width ? text : text.slice(0, width);
}

/** Right-pad with spaces to exactly `width`; truncates if `text` is longer. */
function padRight(text: string, width: number): string {
  const t = clip(text, width);
  return t + ' '.repeat(Math.max(0, width - t.length));
}

/**
 * Right-align `text` within `width` columns. When `text` already
 * exceeds `width` the trailing slice is kept (so currency totals
 * remain readable rather than losing their leading digits).
 */
function right(text: string, width: number): string {
  if (width <= 0) return '';
  const t =
    text.length <= width ? text : text.slice(text.length - width);
  return ' '.repeat(Math.max(0, width - t.length)) + t;
}

/**
 * Centre `text` within `width` columns. Hard-truncates if longer.
 * The padding bias on odd width/length goes to the left so the visual
 * column matches the example in design §Receipt Format Spec.
 */
function center(text: string, width: number): string {
  const t = clip(text, width);
  if (t.length === width) return t;
  const padTotal = width - t.length;
  const padLeft = Math.floor(padTotal / 2);
  return ' '.repeat(padLeft) + t + ' '.repeat(padTotal - padLeft);
}

/**
 * Word-wrap `text` so every produced line satisfies `line.length <=
 * width`. Lines are broken on the rightmost space at or before `width`
 * when one exists; long single tokens are hard-split (`clip`-style) so
 * the invariant always holds.
 */
function wrap(text: string, width: number): string[] {
  if (width <= 0) return [];
  if (text.length === 0) return [''];
  const out: string[] = [];
  let rest = text;
  while (rest.length > width) {
    // Prefer breaking at a space within [1, width].
    const space = rest.lastIndexOf(' ', width);
    let cut: number;
    if (space > 0) {
      cut = space;
    } else {
      cut = width; // hard split inside a long token
    }
    out.push(rest.slice(0, cut).trimEnd());
    rest = rest.slice(cut).replace(/^\s+/, '');
  }
  if (rest.length > 0 || out.length === 0) out.push(rest);
  return out;
}

/** Full-width divider row: `'='.repeat(width)` or `'-'.repeat(width)`. */
function divider(width: number, char: '=' | '-' = '='): string {
  return char.repeat(width);
}

/**
 * Render a key-value pair within `width` columns.
 *
 *   - When `label + ' ' + value` fits, return a single line with the
 *     value right-aligned to the column edge.
 *   - Otherwise put the (possibly wrapped) label on its own lines and
 *     the value right-aligned on the next line.
 *
 * Both arguments are coerced via `clip` so an enormous value never
 * blows past the column width.
 */
function kv(label: string, value: string, width: number): string[] {
  const v = clip(value, width);
  const l = clip(label, width);
  // Single-line layout requires at least one space between the two.
  if (l.length + 1 + v.length <= width) {
    const gap = width - l.length - v.length;
    return [l + ' '.repeat(gap) + v];
  }
  return [...wrap(l, width), right(v, width)];
}

/* ------------------------------------------------------------------ */
/* Money + date rendering                                              */
/* ------------------------------------------------------------------ */

/**
 * Render a `MoneyString` for the receipt column. Receipts in Indonesia
 * commonly use the comma-grouped form shown in design §Receipt Format
 * Spec ("25,000"); fractional cents are kept when non-zero so a
 * Rp 12.50 line still reads truthfully (not rounded).
 */
function formatMoney(money: string, opts: { signed?: boolean } = {}): string {
  const negative = opts.signed === true;
  const [intPart = '0', fracPart = ''] = money.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const trimmedFrac = fracPart.replace(/0+$/, '');
  const body = trimmedFrac.length > 0 ? `${grouped}.${trimmedFrac}` : grouped;
  return negative ? `-${body}` : body;
}

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

/**
 * Format an ISO-8601 timestamp as `DD Mon YYYY HH:mm` in the host's
 * local time zone (Req 22.2). The formatter is intentionally locale-
 * independent: it uses the JS `Date` object's local accessors but
 * formats the parts itself so unit tests get a stable string regardless
 * of the host's `LANG` / `LC_TIME` configuration.
 */
function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dd = String(d.getDate()).padStart(2, '0');
  const mon = MONTHS[d.getMonth()] ?? '???';
  const yyyy = String(d.getFullYear());
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${dd} ${mon} ${yyyy} ${hh}:${mm}`;
}

/* ------------------------------------------------------------------ */
/* Layout primitives                                                   */
/* ------------------------------------------------------------------ */

/**
 * Header block: cafe name, then the optional address and phone lines.
 * Lines are centred to the column. Empty strings (after `.trim()`) are
 * skipped so the cafe-identity defaults from task 5.7 don't render
 * blank centred rows.
 */
function buildHeader(s: ReceiptSettings, width: number): string[] {
  const lines: string[] = [];
  for (const raw of [s.cafe_name, s.cafe_address, s.cafe_phone]) {
    const t = (raw ?? '').trim();
    if (t.length === 0) continue;
    for (const w of wrap(t, width)) lines.push(center(w, width));
  }
  return lines;
}

/**
 * Item rows: one line for `<name> ... xN`, optional `*note*` line(s),
 * one line for the right-aligned `<unitPrice>  <lineTotal>` column.
 *
 * Long names wrap before the quantity marker; the `xN` marker is
 * always pinned to the rightmost column of the last name line so the
 * receipt reads top-to-bottom without an extra scan.
 */
function buildItem(item: OrderItem, width: number): string[] {
  const out: string[] = [];
  const qtyMarker = `x${item.quantity}`;
  // At least one space between the name and the qty marker; clamp to 1.
  const nameRoom = Math.max(1, width - qtyMarker.length - 1);

  const name = item.menuNameSnapshot.trim().length > 0
    ? item.menuNameSnapshot.trim()
    : '(item)';

  const wrapped = wrap(name, nameRoom);
  const last = wrapped.pop() ?? '';
  for (const w of wrapped) out.push(padRight(w, width));
  // Last name segment + qty marker on the same line.
  const gap = Math.max(1, width - last.length - qtyMarker.length);
  out.push(last + ' '.repeat(gap) + qtyMarker);

  if (item.note !== null && item.note.trim().length > 0) {
    const noteText = `  *${item.note.trim()}*`;
    for (const w of wrap(noteText, width)) out.push(w);
  }

  // line subtotal = quantity * priceSnapshot, computed exactly as
  // integer cents to match the rest of the money pipeline.
  const lineTotalMoney = multiplyMoneyByQty(item.priceSnapshot, item.quantity);
  const priceLine = `${formatMoney(item.priceSnapshot)}  ${formatMoney(lineTotalMoney)}`;
  out.push(right(priceLine, width));
  return out;
}

/**
 * Multiply a `MoneyString` by a non-negative integer quantity. Carried
 * out in integer cents to avoid IEEE-754 drift; the result is returned
 * in the same canonical money-string shape (`'12345'` or `'12345.67'`).
 */
function multiplyMoneyByQty(money: string, qty: number): string {
  const [intPart = '0', fracPart = ''] = money.split('.');
  const cents =
    BigInt(intPart) * 100n + BigInt((fracPart + '00').slice(0, 2));
  const product = cents * BigInt(Math.max(0, qty));
  const whole = product / 100n;
  const frac = product % 100n;
  if (frac === 0n) return whole.toString();
  return `${whole.toString()}.${frac.toString().padStart(2, '0')}`;
}

/**
 * Totals block: `Subtotal`, `Discount` (only when > 0), `TOTAL`. The
 * discount line is rendered with a leading minus so the visual column
 * matches the example in design §Receipt Format Spec.
 */
function buildTotals(order: Order, width: number): string[] {
  const lines: string[] = [];
  lines.push(...kv('Subtotal', formatMoney(order.subtotal), width));
  if (order.discount !== '0' && order.discount !== '0.00') {
    lines.push(
      ...kv('Discount', formatMoney(order.discount, { signed: true }), width),
    );
  }
  lines.push(...kv('TOTAL', formatMoney(order.finalPrice), width));
  return lines;
}

/**
 * Payment block: method line plus the method-specific rows
 * (`Cash` / `Change` for CASH, `Status` / optional `Note` for QRIS).
 * Mirrors the two variants illustrated in design §Receipt Format Spec.
 */
function buildPayment(payment: Payment, width: number): string[] {
  const lines: string[] = [];
  lines.push(...kv('Payment', payment.method, width));
  if (payment.method === 'CASH') {
    if (payment.cashReceived !== null) {
      lines.push(...kv('Cash', formatMoney(payment.cashReceived), width));
    }
    if (payment.changeAmount !== null) {
      lines.push(...kv('Change', formatMoney(payment.changeAmount), width));
    }
  } else {
    lines.push(...kv('Status', 'Confirmed', width));
    if (
      payment.qrisReferenceNote !== null &&
      payment.qrisReferenceNote.trim().length > 0
    ) {
      lines.push(...kv('Note', payment.qrisReferenceNote.trim(), width));
    }
  }
  return lines;
}

/** Footer: centred thank-you tagline. */
function buildFooter(width: number): string[] {
  return [center('Terima kasih, sampai jumpa!', width)];
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

/**
 * Render a receipt as a sequence of fixed-width text lines.
 *
 * Every returned string satisfies `line.length <= width` where `width`
 * is `32` for `58mm` paper and `48` for `80mm` (Req 22.6). The
 * function is pure and synchronous so the property test
 * (`Property 26 — Receipt line-width bound`, task 5.3) can run it in
 * a tight `fast-check` loop.
 *
 * The line ordering matches design §Receipt Format Spec:
 *
 *   1. Header (cafe name / address / phone, centred).
 *   2. Section divider (`=`).
 *   3. KV block (Order #, Cashier, Date).
 *   4. Section divider (`=`).
 *   5. Item list (name + qty, optional note, unit + line total).
 *   6. Sub-section divider (`-`).
 *   7. Totals (Subtotal, Discount?, TOTAL).
 *   8. Section divider (`=`).
 *   9. Payment block.
 *   10. Section divider (`=`).
 *   11. Footer.
 */
export function formatReceiptText(
  order: Order,
  items: OrderItem[],
  payment: Payment,
  settings: ReceiptSettings,
): string[] {
  const width = PAPER_WIDTH[settings.paper_size];
  const lines: string[] = [];

  lines.push(...buildHeader(settings, width));
  lines.push(divider(width, '='));
  lines.push(...kv('Order #', order.orderNumber, width));
  lines.push(...kv('Cashier', order.cashierId, width));
  lines.push(...kv('Date', formatDateTime(order.createdAt), width));
  lines.push(divider(width, '='));

  for (const item of items) {
    lines.push(...buildItem(item, width));
  }

  lines.push(divider(width, '-'));
  lines.push(...buildTotals(order, width));
  lines.push(divider(width, '='));
  lines.push(...buildPayment(payment, width));
  lines.push(divider(width, '='));
  lines.push(...buildFooter(width));

  return lines;
}

/* ------------------------------------------------------------------ */
/* ESC/POS byte rendering                                              */
/* ------------------------------------------------------------------ */

/**
 * Minimal ESC/POS byte sequences used by the v1 formatter. Richer
 * commands (alignment, bold, double-height, partial cut) are emitted
 * by the backend in task 5.5; the formatter limits itself to init,
 * line feeds, and a full cut so the bytes round-trip cleanly through
 * any backend that accepts raw ESC/POS.
 */
const ESCPOS = {
  /** `ESC @` — initialise printer (clear styles, reset buffer). */
  INIT: Uint8Array.of(0x1b, 0x40),
  /** `LF`   — newline. */
  LF: Uint8Array.of(0x0a),
  /** `GS V 0x42 0x00` — full cut (with optional feed-then-cut variant). */
  CUT: Uint8Array.of(0x1d, 0x56, 0x42, 0x00),
} as const;

/**
 * Encode `text` as ASCII bytes. Code points outside `[0x20, 0x7e]`
 * (plus `LF` / `CR`) are replaced by `?` so a stray UTF-8 character
 * in a cafe name or item note never produces invalid bytes — ESC/POS
 * thermal printers without a code-page set would otherwise print
 * garbled output. Internationalised receipts will be revisited when
 * the backend wires `node-thermal-printer` (task 5.5) and a code-page
 * setting lands in `app_settings`.
 */
function encodeAscii(text: string): Uint8Array {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    out[i] = code >= 0x20 && code <= 0x7e ? code : 0x3f /* '?' */;
  }
  return out;
}

/** Concatenate any number of `Uint8Array`s into a single buffer. */
function concatBytes(parts: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

/**
 * Render a receipt as an ESC/POS byte buffer.
 *
 * Layout:
 *
 *   - `ESC @` initialiser
 *   - For each text line: ASCII bytes + `LF`
 *   - A trailing `LF` (paper feed before cut)
 *   - `GS V 0x42 0x00` full cut
 *
 * The text content is identical to `formatReceiptText(...)`, so the
 * line-width invariant carried by that function transfers directly to
 * the byte stream. Backends are free to post-process the buffer (e.g.
 * insert centred / bold escape codes around the cafe-name line) once
 * the wiring lands in task 5.5.
 */
export function formatReceiptBytes(
  order: Order,
  items: OrderItem[],
  payment: Payment,
  settings: ReceiptSettings,
): Uint8Array {
  const lines = formatReceiptText(order, items, payment, settings);
  const parts: Uint8Array[] = [ESCPOS.INIT];
  for (const line of lines) {
    parts.push(encodeAscii(line));
    parts.push(ESCPOS.LF);
  }
  // Feed once before cutting so the full receipt clears the cutter blade.
  parts.push(ESCPOS.LF);
  parts.push(ESCPOS.CUT);
  return concatBytes(parts);
}
