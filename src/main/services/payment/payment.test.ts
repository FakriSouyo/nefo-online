/**
 * Unit tests for the payment-method strategies, registry, and handler
 * classes (task 4.7; Req 10.1, 10.3, 10.4, 11.3, 11.4, 31.1).
 *
 * The handlers receive an injected `PosService` stub so the tests
 * stay in pure-function territory (no Prisma, no electron). The
 * stub captures the input passed to `createOrderWithPayment` and
 * returns a synthetic `OrderConfirmation` so the call shape can be
 * asserted.
 *
 * These tests intentionally focus on the handler's own contract:
 * input validation, change calculation for cash, note normalisation
 * for qris, and the exact arguments forwarded to `POS_Service`.
 * Order/payment persistence is out of scope here — task 4.8 owns
 * that surface and tests it against Prisma directly.
 */
import { describe, expect, it, vi } from 'vitest';

import { PaymentMethod as PaymentMethodEnum } from '@shared/domain/enums';
import type { MoneyString } from '@shared/domain/money';
import type {
  CartSnapshot,
  Order,
  OrderItem,
  Payment,
  SessionInfo,
} from '@shared/domain/types';
import type { OrderConfirmation } from '@shared/ipc/contracts';

import { ValidationError } from '../../ipc/errors';

import { CashPaymentHandler, cashPaymentStrategy } from './cash.handler';
import type {
  CreateOrderInput,
  CreateOrderInputCash,
  CreateOrderInputQris,
  PosService,
} from './PaymentMethod';
import {
  PaymentMethodRegistry,
  paymentMethodRegistry,
  registerBuiltInHandlers,
} from './registry';
import {
  QrisPaymentHandler,
  qrisPaymentStrategy,
  normalizeQrisReferenceNote,
  QRIS_REFERENCE_NOTE_MAX_LENGTH,
} from './qris.handler';

/* ------------------------------------------------------------------ */
/* Fixtures                                                            */
/* ------------------------------------------------------------------ */

const session: SessionInfo = {
  userId: 'u_cashier_1',
  username: 'cashier',
  role: 'STAFF',
};

/** Build a consistent `CartSnapshot` for the supplied entries / discount. */
function makeCart(
  entries: Array<{
    menuItemId: string;
    menuName: string;
    unitPrice: string;
    quantity: number;
    note?: string;
  }>,
  discount = '0',
): CartSnapshot {
  const subtotalCents = entries.reduce((acc, e) => {
    const [intPart = '0', fracPart = ''] = e.unitPrice.split('.');
    const cents =
      Number(intPart) * 100 + Number((fracPart + '00').slice(0, 2));
    return acc + cents * e.quantity;
  }, 0);
  const [dInt = '0', dFrac = ''] = discount.split('.');
  const discountCents = Number(dInt) * 100 + Number((dFrac + '00').slice(0, 2));
  const finalCents = Math.max(subtotalCents - discountCents, 0);

  function toMoney(c: number): string {
    if (c <= 0) return '0';
    const w = Math.floor(c / 100);
    const f = c % 100;
    return f === 0 ? String(w) : `${w}.${f.toString().padStart(2, '0')}`;
  }

  return {
    entries: entries.map((e) => ({
      menuItemId: e.menuItemId,
      menuName: e.menuName,
      unitPrice: e.unitPrice as MoneyString,
      quantity: e.quantity,
      ...(e.note !== undefined ? { note: e.note } : {}),
    })),
    discount: toMoney(discountCents) as MoneyString,
    subtotal: toMoney(subtotalCents) as MoneyString,
    finalPrice: toMoney(finalCents) as MoneyString,
  };
}

const sampleCart = makeCart([
  {
    menuItemId: 'm_coffee',
    menuName: 'Coffee',
    unitPrice: '25000',
    quantity: 2,
  },
  {
    menuItemId: 'm_cake',
    menuName: 'Cake',
    unitPrice: '15000.50',
    quantity: 1,
  },
]); // subtotal = 65000.50, finalPrice = 65000.50

/** Build a stub `PosService` that captures the input and returns a fake confirmation. */
function makePosStub(): {
  pos: PosService;
  calls: CreateOrderInput[];
} {
  const calls: CreateOrderInput[] = [];
  const order: Order = {
    id: 'o_1',
    orderNumber: '20240101-0001',
    cashierId: session.userId,
    status: 'PAID',
    subtotal: '0' as MoneyString,
    discount: '0' as MoneyString,
    finalPrice: '0' as MoneyString,
    paymentMethod: 'CASH',
    createdAt: new Date(0).toISOString(),
    cancelledBy: null,
    cancelledAt: null,
    refundedBy: null,
    refundedAt: null,
  };
  const items: OrderItem[] = [];
  const payment: Payment = {
    id: 'p_1',
    orderId: 'o_1',
    method: 'CASH',
    cashReceived: null,
    changeAmount: null,
    qrisReferenceNote: null,
    confirmedBy: session.userId,
    confirmedAt: new Date(0).toISOString(),
  };
  const confirmation: OrderConfirmation = {
    order,
    orderItems: items,
    payment,
  };
  const pos: PosService = {
    createOrderWithPayment: vi.fn(async (input: CreateOrderInput) => {
      calls.push(input);
      return confirmation;
    }),
  };
  return { pos, calls };
}

/* ------------------------------------------------------------------ */
/* CashPaymentHandler                                                   */
/* ------------------------------------------------------------------ */

describe('CashPaymentHandler.confirm', () => {
  it('forwards the cart, session, cashReceived, and computed change to POS_Service', async () => {
    const { pos, calls } = makePosStub();
    const handler = new CashPaymentHandler(pos);

    await handler.confirm(
      { cart: sampleCart, cashReceived: '70000' as MoneyString },
      session,
    );

    expect(calls).toHaveLength(1);
    const call = calls[0] as CreateOrderInputCash;
    expect(call.paymentMethod).toBe('CASH');
    expect(call.cashReceived).toBe('70000');
    // 70000.00 - 65000.50 = 4999.50
    expect(call.changeAmount).toBe('4999.50');
    expect(call.session).toBe(session);
    expect(call.cart).toBe(sampleCart);
  });

  it('returns 0 change when cashReceived equals finalPrice exactly', async () => {
    const { pos, calls } = makePosStub();
    const handler = new CashPaymentHandler(pos);

    await handler.confirm(
      { cart: sampleCart, cashReceived: '65000.50' as MoneyString },
      session,
    );

    expect((calls[0] as CreateOrderInputCash).changeAmount).toBe('0');
  });

  it('rejects when cashReceived is below finalPrice (Req 10.1, 10.2)', async () => {
    const { pos } = makePosStub();
    const handler = new CashPaymentHandler(pos);

    await expect(
      handler.confirm(
        { cart: sampleCart, cashReceived: '60000' as MoneyString },
        session,
      ),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(pos.createOrderWithPayment).not.toHaveBeenCalled();
  });

  it('rejects when cashReceived is malformed (Req 10.3)', async () => {
    const { pos } = makePosStub();
    const handler = new CashPaymentHandler(pos);

    await expect(
      handler.confirm(
        { cart: sampleCart, cashReceived: 'not-a-number' as MoneyString },
        session,
      ),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(pos.createOrderWithPayment).not.toHaveBeenCalled();
  });

  it('rejects when cashReceived exceeds the money cap (Req 10.3)', async () => {
    const { pos } = makePosStub();
    const handler = new CashPaymentHandler(pos);

    await expect(
      handler.confirm(
        { cart: sampleCart, cashReceived: '1000000000' as MoneyString },
        session,
      ),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(pos.createOrderWithPayment).not.toHaveBeenCalled();
  });

  it('accepts cashReceived equal to MAX money (boundary)', async () => {
    const tinyCart = makeCart([
      {
        menuItemId: 'm_x',
        menuName: 'X',
        unitPrice: '1',
        quantity: 1,
      },
    ]);
    const { pos, calls } = makePosStub();
    const handler = new CashPaymentHandler(pos);

    await handler.confirm(
      { cart: tinyCart, cashReceived: '999999999.99' as MoneyString },
      session,
    );
    expect(calls[0]).toBeDefined();
  });

  it('rejects when the cart subtotal does not match its entries (tampered cart)', async () => {
    const tampered: CartSnapshot = {
      ...sampleCart,
      subtotal: '99999' as MoneyString,
    };
    const { pos } = makePosStub();
    const handler = new CashPaymentHandler(pos);

    await expect(
      handler.confirm(
        { cart: tampered, cashReceived: '100000' as MoneyString },
        session,
      ),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(pos.createOrderWithPayment).not.toHaveBeenCalled();
  });

  it('rejects when the cart finalPrice does not match subtotal - discount', async () => {
    const tampered: CartSnapshot = {
      ...sampleCart,
      finalPrice: '0' as MoneyString,
    };
    const { pos } = makePosStub();
    const handler = new CashPaymentHandler(pos);

    await expect(
      handler.confirm(
        { cart: tampered, cashReceived: '65000.50' as MoneyString },
        session,
      ),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(pos.createOrderWithPayment).not.toHaveBeenCalled();
  });

  it('rejects when the cart is empty (no entries)', async () => {
    const empty = makeCart([]);
    const { pos } = makePosStub();
    const handler = new CashPaymentHandler(pos);

    await expect(
      handler.confirm(
        { cart: empty, cashReceived: '0' as MoneyString },
        session,
      ),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(pos.createOrderWithPayment).not.toHaveBeenCalled();
  });
});

/* ------------------------------------------------------------------ */
/* cashPaymentStrategy                                                  */
/* ------------------------------------------------------------------ */

describe('cashPaymentStrategy', () => {
  it('exposes the CASH id and a display name', () => {
    expect(cashPaymentStrategy.id).toBe(PaymentMethodEnum.CASH);
    expect(cashPaymentStrategy.displayName).toBe('Cash');
  });

  it('validate() accepts a consistent input with matching change', () => {
    const input: CreateOrderInputCash = {
      paymentMethod: 'CASH',
      cart: sampleCart,
      session,
      cashReceived: '70000' as MoneyString,
      changeAmount: '4999.50' as MoneyString,
    };
    expect(() => cashPaymentStrategy.validate(input)).not.toThrow();
  });

  it('validate() rejects a stale changeAmount (defence in depth)', () => {
    const input: CreateOrderInputCash = {
      paymentMethod: 'CASH',
      cart: sampleCart,
      session,
      cashReceived: '70000' as MoneyString,
      changeAmount: '0' as MoneyString,
    };
    expect(() => cashPaymentStrategy.validate(input)).toThrow(ValidationError);
  });

  it('buildPaymentRecord() produces the seed for prisma.payment.create', () => {
    const input: CreateOrderInputCash = {
      paymentMethod: 'CASH',
      cart: sampleCart,
      session,
      cashReceived: '70000' as MoneyString,
      changeAmount: '4999.50' as MoneyString,
    };
    const seed = cashPaymentStrategy.buildPaymentRecord('o_42', input);
    expect(seed).toEqual({
      order_id: 'o_42',
      method: 'CASH',
      cash_received: '70000',
      change_amount: '4999.50',
      qris_reference_note: null,
      confirmed_by: session.userId,
    });
  });
});

/* ------------------------------------------------------------------ */
/* QrisPaymentHandler                                                   */
/* ------------------------------------------------------------------ */

describe('QrisPaymentHandler.confirm', () => {
  it('forwards the cart and a normalised note to POS_Service', async () => {
    const { pos, calls } = makePosStub();
    const handler = new QrisPaymentHandler(pos);

    await handler.confirm(
      { cart: sampleCart, qrisReferenceNote: '  ref-123  ' },
      session,
    );

    const call = calls[0] as CreateOrderInputQris;
    expect(call.paymentMethod).toBe('QRIS');
    expect(call.qrisReferenceNote).toBe('ref-123');
    expect(call.session).toBe(session);
    expect(call.cart).toBe(sampleCart);
  });

  it('treats an empty string note as no note (Req 11.3)', async () => {
    const { pos, calls } = makePosStub();
    const handler = new QrisPaymentHandler(pos);

    await handler.confirm(
      { cart: sampleCart, qrisReferenceNote: '' },
      session,
    );
    expect((calls[0] as CreateOrderInputQris).qrisReferenceNote).toBeNull();
  });

  it('treats a whitespace-only note as no note (Req 11.3)', async () => {
    const { pos, calls } = makePosStub();
    const handler = new QrisPaymentHandler(pos);

    await handler.confirm(
      { cart: sampleCart, qrisReferenceNote: '   \t\n' },
      session,
    );
    expect((calls[0] as CreateOrderInputQris).qrisReferenceNote).toBeNull();
  });

  it('treats an omitted note as no note', async () => {
    const { pos, calls } = makePosStub();
    const handler = new QrisPaymentHandler(pos);

    await handler.confirm({ cart: sampleCart }, session);
    expect((calls[0] as CreateOrderInputQris).qrisReferenceNote).toBeNull();
  });

  it('accepts a note of exactly 200 characters (boundary, Req 11.4)', async () => {
    const exact = 'a'.repeat(QRIS_REFERENCE_NOTE_MAX_LENGTH);
    const { pos, calls } = makePosStub();
    const handler = new QrisPaymentHandler(pos);

    await handler.confirm(
      { cart: sampleCart, qrisReferenceNote: exact },
      session,
    );
    expect((calls[0] as CreateOrderInputQris).qrisReferenceNote).toBe(exact);
  });

  it('rejects a note longer than 200 characters (Req 11.4)', async () => {
    const tooLong = 'a'.repeat(QRIS_REFERENCE_NOTE_MAX_LENGTH + 1);
    const { pos } = makePosStub();
    const handler = new QrisPaymentHandler(pos);

    await expect(
      handler.confirm(
        { cart: sampleCart, qrisReferenceNote: tooLong },
        session,
      ),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(pos.createOrderWithPayment).not.toHaveBeenCalled();
  });

  it('rejects when the cart math is inconsistent', async () => {
    const tampered: CartSnapshot = {
      ...sampleCart,
      finalPrice: '0' as MoneyString,
    };
    const { pos } = makePosStub();
    const handler = new QrisPaymentHandler(pos);

    await expect(
      handler.confirm({ cart: tampered }, session),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(pos.createOrderWithPayment).not.toHaveBeenCalled();
  });
});

describe('normalizeQrisReferenceNote', () => {
  it('returns null for undefined / null / empty / whitespace', () => {
    expect(normalizeQrisReferenceNote(undefined)).toBeNull();
    expect(normalizeQrisReferenceNote(null)).toBeNull();
    expect(normalizeQrisReferenceNote('')).toBeNull();
    expect(normalizeQrisReferenceNote('   ')).toBeNull();
  });

  it('trims surrounding whitespace and returns the value', () => {
    expect(normalizeQrisReferenceNote('  hi  ')).toBe('hi');
  });

  it('throws ValidationError on a non-string', () => {
    expect(() => normalizeQrisReferenceNote(42)).toThrow(ValidationError);
  });

  it('throws ValidationError on a too-long string', () => {
    const tooLong = 'a'.repeat(QRIS_REFERENCE_NOTE_MAX_LENGTH + 1);
    expect(() => normalizeQrisReferenceNote(tooLong)).toThrow(ValidationError);
  });
});

/* ------------------------------------------------------------------ */
/* qrisPaymentStrategy                                                  */
/* ------------------------------------------------------------------ */

describe('qrisPaymentStrategy', () => {
  it('exposes the QRIS id and a display name', () => {
    expect(qrisPaymentStrategy.id).toBe(PaymentMethodEnum.QRIS);
    expect(qrisPaymentStrategy.displayName).toBe('QRIS');
  });

  it('validate() accepts a null note and a consistent cart', () => {
    const input: CreateOrderInputQris = {
      paymentMethod: 'QRIS',
      cart: sampleCart,
      session,
      qrisReferenceNote: null,
    };
    expect(() => qrisPaymentStrategy.validate(input)).not.toThrow();
  });

  it('validate() accepts a 200-char note', () => {
    const exact = 'a'.repeat(QRIS_REFERENCE_NOTE_MAX_LENGTH);
    const input: CreateOrderInputQris = {
      paymentMethod: 'QRIS',
      cart: sampleCart,
      session,
      qrisReferenceNote: exact,
    };
    expect(() => qrisPaymentStrategy.validate(input)).not.toThrow();
  });

  it('validate() rejects a too-long note (defence in depth)', () => {
    const input: CreateOrderInputQris = {
      paymentMethod: 'QRIS',
      cart: sampleCart,
      session,
      qrisReferenceNote: 'a'.repeat(QRIS_REFERENCE_NOTE_MAX_LENGTH + 1),
    };
    expect(() => qrisPaymentStrategy.validate(input)).toThrow(ValidationError);
  });

  it('buildPaymentRecord() produces the seed for prisma.payment.create', () => {
    const input: CreateOrderInputQris = {
      paymentMethod: 'QRIS',
      cart: sampleCart,
      session,
      qrisReferenceNote: 'ref-123',
    };
    const seed = qrisPaymentStrategy.buildPaymentRecord('o_99', input);
    expect(seed).toEqual({
      order_id: 'o_99',
      method: 'QRIS',
      cash_received: null,
      change_amount: null,
      qris_reference_note: 'ref-123',
      confirmed_by: session.userId,
    });
  });
});

/* ------------------------------------------------------------------ */
/* PaymentMethodRegistry                                                */
/* ------------------------------------------------------------------ */

describe('PaymentMethodRegistry', () => {
  it('register() + get() round-trips a strategy', () => {
    const r = new PaymentMethodRegistry();
    r.register(cashPaymentStrategy);
    expect(r.get('CASH')).toBe(cashPaymentStrategy);
    expect(r.has('CASH')).toBe(true);
  });

  it('get() throws ValidationError for an unknown id', () => {
    const r = new PaymentMethodRegistry();
    expect(() => r.get('CASH')).toThrow(ValidationError);
  });

  it('register() replaces an existing strategy with the same id', () => {
    const r = new PaymentMethodRegistry();
    r.register(cashPaymentStrategy);
    const replacement = { ...cashPaymentStrategy, displayName: 'Cash v2' };
    r.register(replacement);
    expect(r.get('CASH').displayName).toBe('Cash v2');
  });

  it('clear() drops every registration', () => {
    const r = new PaymentMethodRegistry();
    r.register(cashPaymentStrategy);
    r.register(qrisPaymentStrategy);
    r.clear();
    expect(r.has('CASH')).toBe(false);
    expect(r.has('QRIS')).toBe(false);
    expect(r.list()).toEqual([]);
  });
});

describe('registerBuiltInHandlers', () => {
  it('registers both CASH and QRIS strategies on the registry', () => {
    const r = new PaymentMethodRegistry();
    registerBuiltInHandlers(r);
    expect(r.get('CASH')).toBe(cashPaymentStrategy);
    expect(r.get('QRIS')).toBe(qrisPaymentStrategy);
  });

  it('is idempotent — calling twice replaces in place', () => {
    const r = new PaymentMethodRegistry();
    registerBuiltInHandlers(r);
    registerBuiltInHandlers(r);
    expect(r.list()).toHaveLength(2);
  });
});

describe('paymentMethodRegistry singleton', () => {
  it('provides a process-wide registry that registerBuiltInHandlers can target', () => {
    paymentMethodRegistry.clear();
    registerBuiltInHandlers(paymentMethodRegistry);
    expect(paymentMethodRegistry.get('CASH')).toBe(cashPaymentStrategy);
    expect(paymentMethodRegistry.get('QRIS')).toBe(qrisPaymentStrategy);
  });
});
