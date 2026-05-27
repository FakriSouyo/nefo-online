/**
 * Unit tests for the receipt formatter (task 5.2; Req 22.2, 22.6).
 *
 * The formatter is pure and synchronous so these tests run as plain
 * unit tests — no fast-check, no Prisma. The matching property tests
 * (`Property 26 — Receipt line-width bound`, `Property 27 — Receipt
 * content completeness`) live in tasks 5.3 / 5.4 and will reuse the
 * arbitraries in `src/test/arbs.ts`.
 *
 * The cases below exercise:
 *
 *   - `paper_size` → width mapping (32 chars for 58mm, 48 chars for
 *     80mm). Every emitted line is verified to satisfy the bound, on
 *     both the canonical fixture and on adversarial edge cases (very
 *     long item name, very long note, very long cafe name).
 *   - Required content for both payment branches (CASH renders Cash /
 *     Change rows; QRIS renders Status and an optional Note row).
 *   - Discount-row suppression when the discount is zero.
 *   - ESC/POS framing — `formatReceiptBytes` must start with the
 *     `ESC @` initialiser and end with the `GS V 0x42 0x00` cut.
 */
import { describe, expect, it } from 'vitest';

import type { MoneyString } from '@shared/domain/money';
import type { Order, OrderItem, Payment } from '@shared/domain/types';

import {
  formatReceiptBytes,
  formatReceiptText,
  PAPER_WIDTH,
  type ReceiptSettings,
} from './receipt.formatter';

/* ------------------------------------------------------------------ */
/* Fixtures                                                            */
/* ------------------------------------------------------------------ */

const settings80: ReceiptSettings = {
  cafe_name: 'NEFO Cafe',
  cafe_address: 'Jl. Contoh No. 1, Kota',
  cafe_phone: '+62 812 0000 0000',
  paper_size: '80mm',
};

const settings58: ReceiptSettings = { ...settings80, paper_size: '58mm' };

const order: Order = {
  id: 'order-1',
  orderNumber: '20251020-0042',
  cashierId: 'rina',
  status: 'PAID',
  subtotal: '68000' as MoneyString,
  discount: '5000' as MoneyString,
  finalPrice: '63000' as MoneyString,
  paymentMethod: 'CASH',
  createdAt: '2025-10-20T07:32:00.000Z', // exact display depends on TZ
  cancelledBy: null,
  cancelledAt: null,
  refundedBy: null,
  refundedAt: null,
};

const items: OrderItem[] = [
  {
    id: 'i1',
    orderId: 'order-1',
    menuItemId: 'm1',
    menuNameSnapshot: 'Espresso',
    priceSnapshot: '25000' as MoneyString,
    quantity: 2,
    note: null,
  },
  {
    id: 'i2',
    orderId: 'order-1',
    menuItemId: 'm2',
    menuNameSnapshot: 'Croissant',
    priceSnapshot: '18000' as MoneyString,
    quantity: 1,
    note: 'no butter',
  },
];

const cashPayment: Payment = {
  id: 'p1',
  orderId: 'order-1',
  method: 'CASH',
  cashReceived: '70000' as MoneyString,
  changeAmount: '7000' as MoneyString,
  qrisReferenceNote: null,
  confirmedBy: 'rina',
  confirmedAt: '2025-10-20T07:32:10.000Z',
};

const qrisPayment: Payment = {
  id: 'p2',
  orderId: 'order-1',
  method: 'QRIS',
  cashReceived: null,
  changeAmount: null,
  qrisReferenceNote: 'trx-ref-1234',
  confirmedBy: 'rina',
  confirmedAt: '2025-10-20T07:32:10.000Z',
};

/* ------------------------------------------------------------------ */
/* Width constants                                                     */
/* ------------------------------------------------------------------ */

describe('PAPER_WIDTH', () => {
  it('maps 58mm → 32 and 80mm → 48 (Req 22.6)', () => {
    expect(PAPER_WIDTH['58mm']).toBe(32);
    expect(PAPER_WIDTH['80mm']).toBe(48);
  });
});

/* ------------------------------------------------------------------ */
/* formatReceiptText — line-width invariant                             */
/* ------------------------------------------------------------------ */

describe('formatReceiptText line-width invariant (Req 22.6)', () => {
  it('every line ≤ 48 chars on 80mm', () => {
    const lines = formatReceiptText(order, items, cashPayment, settings80);
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(48);
    }
  });

  it('every line ≤ 32 chars on 58mm', () => {
    const lines = formatReceiptText(order, items, cashPayment, settings58);
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(32);
    }
  });

  it('handles a long item name on 58mm by wrapping (still ≤ 32)', () => {
    const longItem: OrderItem = {
      ...items[0]!,
      menuNameSnapshot:
        'Iced Caramel Macchiato with Extra Shot and Oat Milk Substitution',
      quantity: 12,
      note: 'less ice, no whipped cream please, very long note that wraps',
    };
    const lines = formatReceiptText(
      order,
      [longItem],
      cashPayment,
      settings58,
    );
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(32);
    }
  });

  it('handles a very long cafe name without exceeding the column', () => {
    const wideSettings: ReceiptSettings = {
      ...settings58,
      cafe_name:
        'NEFO Cafe & Bakery — Specialty Coffee Roastery and Patisserie',
    };
    const lines = formatReceiptText(order, items, cashPayment, wideSettings);
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(32);
    }
  });
});

/* ------------------------------------------------------------------ */
/* formatReceiptText — content completeness                             */
/* ------------------------------------------------------------------ */

describe('formatReceiptText content (Req 22.2)', () => {
  it('includes cafe identity header lines', () => {
    const text = formatReceiptText(order, items, cashPayment, settings80).join(
      '\n',
    );
    expect(text).toContain('NEFO Cafe');
    expect(text).toContain('Jl. Contoh No. 1, Kota');
    expect(text).toContain('+62 812 0000 0000');
  });

  it('includes order number, cashier, and a Date row', () => {
    const text = formatReceiptText(order, items, cashPayment, settings80).join(
      '\n',
    );
    expect(text).toContain('Order #');
    expect(text).toContain('20251020-0042');
    expect(text).toContain('Cashier');
    expect(text).toContain('rina');
    expect(text).toContain('Date');
  });

  it('renders items with quantity marker, unit price, and line total', () => {
    const text = formatReceiptText(order, items, cashPayment, settings80).join(
      '\n',
    );
    expect(text).toContain('Espresso');
    expect(text).toContain('x2');
    expect(text).toContain('25,000');
    expect(text).toContain('50,000'); // 25,000 * 2
    expect(text).toContain('Croissant');
    expect(text).toContain('x1');
    expect(text).toContain('18,000');
    expect(text).toContain('*no butter*');
  });

  it('renders Subtotal / Discount / TOTAL block', () => {
    const text = formatReceiptText(order, items, cashPayment, settings80).join(
      '\n',
    );
    expect(text).toContain('Subtotal');
    expect(text).toContain('68,000');
    expect(text).toContain('Discount');
    expect(text).toContain('-5,000');
    expect(text).toContain('TOTAL');
    expect(text).toContain('63,000');
  });

  it('omits the Discount row when discount is zero', () => {
    const noDiscount: Order = {
      ...order,
      discount: '0' as MoneyString,
      subtotal: '63000' as MoneyString,
      finalPrice: '63000' as MoneyString,
    };
    const text = formatReceiptText(
      noDiscount,
      items,
      cashPayment,
      settings80,
    ).join('\n');
    expect(text).not.toContain('Discount');
    expect(text).toContain('TOTAL');
  });

  it('CASH branch renders Cash and Change rows', () => {
    const text = formatReceiptText(order, items, cashPayment, settings80).join(
      '\n',
    );
    expect(text).toContain('Payment');
    expect(text).toContain('CASH');
    expect(text).toContain('Cash');
    expect(text).toContain('70,000');
    expect(text).toContain('Change');
    expect(text).toContain('7,000');
  });

  it('QRIS branch renders Status Confirmed and the optional Note', () => {
    const text = formatReceiptText(order, items, qrisPayment, settings80).join(
      '\n',
    );
    expect(text).toContain('QRIS');
    expect(text).toContain('Status');
    expect(text).toContain('Confirmed');
    expect(text).toContain('Note');
    expect(text).toContain('trx-ref-1234');
  });

  it('QRIS branch omits the Note row when the reference note is empty', () => {
    const text = formatReceiptText(
      order,
      items,
      { ...qrisPayment, qrisReferenceNote: null },
      settings80,
    ).join('\n');
    expect(text).toContain('QRIS');
    expect(text).toContain('Confirmed');
    // The label "Note" must not appear as a kv label when the field is empty.
    expect(text.split('\n').some((l) => l.startsWith('Note'))).toBe(false);
  });

  it('renders a thank-you footer line', () => {
    const text = formatReceiptText(order, items, cashPayment, settings80).join(
      '\n',
    );
    expect(text).toContain('Terima kasih');
  });
});

/* ------------------------------------------------------------------ */
/* formatReceiptBytes — ESC/POS framing                                 */
/* ------------------------------------------------------------------ */

describe('formatReceiptBytes', () => {
  it('starts with the ESC @ initialiser', () => {
    const bytes = formatReceiptBytes(order, items, cashPayment, settings80);
    expect(bytes[0]).toBe(0x1b);
    expect(bytes[1]).toBe(0x40);
  });

  it('ends with the GS V 0x42 0x00 full-cut command', () => {
    const bytes = formatReceiptBytes(order, items, cashPayment, settings80);
    const len = bytes.length;
    expect(bytes[len - 4]).toBe(0x1d);
    expect(bytes[len - 3]).toBe(0x56);
    expect(bytes[len - 2]).toBe(0x42);
    expect(bytes[len - 1]).toBe(0x00);
  });

  it('encodes every text line followed by LF (0x0a)', () => {
    const lines = formatReceiptText(order, items, cashPayment, settings80);
    const bytes = formatReceiptBytes(order, items, cashPayment, settings80);
    // Strip ESC @ at the start; the ASCII content of each line should
    // appear verbatim, separated by LF bytes.
    let cursor = 2;
    for (const line of lines) {
      const ascii = new TextEncoder().encode(line);
      for (let i = 0; i < ascii.length; i++) {
        // Only printable-ASCII bytes from the source line are
        // guaranteed verbatim; for our fixtures every char is in
        // [0x20, 0x7e].
        expect(bytes[cursor + i]).toBe(ascii[i]);
      }
      cursor += ascii.length;
      expect(bytes[cursor]).toBe(0x0a);
      cursor += 1;
    }
    // After the last line + LF, expect the trailing feed LF + cut.
    expect(bytes[cursor]).toBe(0x0a);
    expect(bytes[cursor + 1]).toBe(0x1d);
  });

  it('produces deterministic output for the same input', () => {
    const a = formatReceiptBytes(order, items, cashPayment, settings80);
    const b = formatReceiptBytes(order, items, cashPayment, settings80);
    expect(a).toEqual(b);
  });
});
