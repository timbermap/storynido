import { describe, expect, it } from 'vitest';

import {
  PACK_OFFERS,
  packCovers,
  packIdFromReference,
  packOffer,
  packPaymentReference,
  packUnitMinor,
  packUsable,
  packValidUntil,
  withPack,
} from './packs';
import type { PriceSnapshot } from './pricing';

describe('pack de cuentos (DECISIONS 404)', () => {
  it('10 cuentos por US$ 99: US$ 9,90 cada uno', () => {
    const offer = packOffer('consultorio-10');
    expect(offer).toMatchObject({ size: 10, priceMinor: 9900, validityDays: 365, refundDays: 14 });
    expect(packUnitMinor(PACK_OFFERS[0])).toBe(990);
    expect(packOffer('otro')).toBeNull();
  });

  it('la referencia del pago distingue un pack de un pedido', () => {
    expect(packPaymentReference('abc')).toBe('pack_abc');
    expect(packIdFromReference('pack_abc')).toBe('abc');
    expect(packIdFromReference('pack_')).toBeNull();
    expect(packIdFromReference('order123')).toBeNull();
  });

  it('se usa si está pagado, con cuentos y sin vencer', () => {
    const now = new Date('2026-12-14T12:00:00Z');
    const validUntil = packValidUntil(now, PACK_OFFERS[0]);
    expect(validUntil.toISOString()).toBe('2027-12-14T12:00:00.000Z');
    expect(packUsable({ status: 'active', remaining: 3, validUntil }, now)).toBe(true);
    expect(packUsable({ status: 'active', remaining: 0, validUntil }, now)).toBe(false);
    expect(packUsable({ status: 'pending_payment', remaining: 10, validUntil: null }, now)).toBe(
      false,
    );
    expect(packUsable({ status: 'refunded', remaining: 10, validUntil }, now)).toBe(false);
    expect(packUsable({ status: 'active', remaining: 3, validUntil }, new Date('2028-01-01'))).toBe(
      false,
    );
  });

  it('cubre solo cuentos en PDF: ni kit, ni impreso, ni otra copia', () => {
    const book = { channel: 'professionals', format: 'digital', kit: false, reorder: false };
    expect(packCovers(book)).toBe(true);
    expect(packCovers({ ...book, channel: 'families' })).toBe(true);
    expect(packCovers({ ...book, channel: 'events' })).toBe(false);
    expect(packCovers({ ...book, format: 'hardcover' })).toBe(false);
    expect(packCovers({ ...book, kit: true })).toBe(false);
    expect(packCovers({ ...book, reorder: true })).toBe(false);
  });

  it('el pedido con el pack queda en cero, con el libro descontado', () => {
    const snapshot: PriceSnapshot = {
      currency: 'USD',
      components: [{ code: 'book', unitMinor: 1499, quantity: 1, totalMinor: 1499 }],
      subtotalMinor: 1499,
      discount: { minor: 150, reason: 'pro', label: '10 %' },
      shipping: { minor: 0, etaDaysMin: 0, etaDaysMax: 0, pending: false },
      tax: { minor: 186, basisPoints: 1600, included: true },
      totalMinor: 1349,
    };
    expect(withPack(snapshot)).toEqual({
      ...snapshot,
      discount: { minor: 1499, reason: 'pack', label: 'Pack' },
      tax: { minor: 0, basisPoints: 1600, included: true },
      totalMinor: 0,
    });
  });
});
