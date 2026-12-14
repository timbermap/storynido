import { z } from 'zod';

import { uidSchema } from './common';
import type { PriceSnapshot } from './pricing';

/**
 * Pack de cuentos prepagos (DECISIONS 404): 10 cuentos en PDF por US$ 99 (US$ 9,90 cada uno). Es
 * la única excepción al piso de 13,99 por ebook, aprobada por Sebastián el 14 dic 2026. Pensado
 * para consultorios, pero lo puede comprar cualquier cuenta. Cada cuento se descuenta al confirmar
 * el pedido (sin pasar por el cobrador) y vuelve si ese pedido se cancela o se reembolsa.
 */
export const PACK_OFFERS = [
  {
    id: 'consultorio-10',
    size: 10,
    /** Precio en centavos de dólar (todo se cobra en USD, DECISIONS 097). */
    priceMinor: 9900,
    /** Vence a los 12 meses de la compra. */
    validityDays: 365,
    /** Devolución completa si no se usó ningún cuento, dentro de estos días. */
    refundDays: 14,
  },
] as const;

export type PackOffer = (typeof PACK_OFFERS)[number];
export type PackOfferId = PackOffer['id'];

export const PACK_OFFER_IDS = PACK_OFFERS.map((offer) => offer.id) as [
  PackOfferId,
  ...PackOfferId[],
];

export function packOffer(id: string): PackOffer | null {
  return PACK_OFFERS.find((offer) => offer.id === id) ?? null;
}

/** Valor de cada cuento del pack (para el margen del pedido que lo usa). */
export function packUnitMinor(pack: { priceMinor: number; size: number }): number {
  return Math.round(pack.priceMinor / pack.size);
}

/**
 * El pago del pack viaja por el mismo cobrador que los pedidos: la referencia lleva este prefijo
 * para que el webhook sepa que es un pack y no un pedido.
 */
export const PACK_PAYMENT_PREFIX = 'pack_';

export function packPaymentReference(packId: string): string {
  return `${PACK_PAYMENT_PREFIX}${packId}`;
}

export function packIdFromReference(reference: string): string | null {
  return reference.startsWith(PACK_PAYMENT_PREFIX)
    ? reference.slice(PACK_PAYMENT_PREFIX.length) || null
    : null;
}

/** El pedido se paga con un cuento del pack (proveedor del pedido). */
export const PACK_PROVIDER = 'pack';

export const PACK_STATUSES = ['pending_payment', 'active', 'refunded', 'cancelled'] as const;

export const packStatusSchema = z.enum(PACK_STATUSES);

export type PackStatus = z.infer<typeof packStatusSchema>;

/** packs/{packId}: solo servidor (el cliente lo ve por la API). */
export const packSchema = z.object({
  ownerUid: uidSchema,
  offerId: z.enum(PACK_OFFER_IDS),
  size: z.number().int().positive(),
  /** Cuentos que quedan. Baja al confirmar un pedido y vuelve si ese pedido se cancela. */
  remaining: z.number().int().nonnegative(),
  priceMinor: z.number().int().positive(),
  currency: z.literal('USD'),
  status: packStatusSchema,
  payment: z.object({
    provider: z.string(),
    checkoutSessionId: z.string().nullable(),
    paymentId: z.string().nullable(),
    feeMinor: z.number().int().nullable().default(null),
    netMinor: z.number().int().nullable().default(null),
  }),
  analyticsConsent: z.boolean().default(false),
  paidAt: z.date().nullable(),
  validUntil: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type Pack = z.infer<typeof packSchema>;

/** ¿Se puede usar hoy? Pagado, con cuentos y sin vencer. */
export function packUsable(
  pack: Pick<Pack, 'status' | 'remaining' | 'validUntil'>,
  now = new Date(),
): boolean {
  return (
    pack.status === 'active' &&
    pack.remaining > 0 &&
    pack.validUntil !== null &&
    pack.validUntil.getTime() > now.getTime()
  );
}

/**
 * ¿Este libro se puede pagar con el pack? Solo cuentos en PDF (Familias o Profesionales): ni el
 * kit de Celebraciones ni los impresos, ni otra copia de un libro ya comprado.
 */
export function packCovers(input: {
  channel: string | null | undefined;
  format: string;
  kit: boolean;
  reorder: boolean;
}): boolean {
  return input.format === 'digital' && !input.kit && !input.reorder && input.channel !== 'events';
}

/** El vencimiento: a los `validityDays` de la compra. */
export function packValidUntil(paidAt: Date, offer: Pick<PackOffer, 'validityDays'>): Date {
  return new Date(paidAt.getTime() + offer.validityDays * 24 * 3600 * 1000);
}

/**
 * El precio de un pedido pagado con un cuento del pack: el mismo resumen, con el libro entero
 * descontado («Cuento de tu pack») y total cero. Sin cupón ni otros descuentos encima.
 */
export function withPack(snapshot: PriceSnapshot): PriceSnapshot {
  return {
    ...snapshot,
    discount: { minor: snapshot.subtotalMinor, reason: 'pack', label: 'Pack' },
    shipping: { ...snapshot.shipping, minor: 0 },
    tax: { ...snapshot.tax, minor: 0 },
    totalMinor: 0,
  };
}
