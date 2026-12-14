import {
  COLLECTIONS,
  PACK_OFFERS,
  normalizeFirestoreData,
  packOffer,
  packUnitMinor,
  packUsable,
  packValidUntil,
  type AuditLogEntry,
  type PackStatus,
  type PaymentEvent,
  type PublicPack,
} from '@storynido/shared';
import type { DocumentReference, Firestore, Transaction } from 'firebase-admin/firestore';

import { AppError } from '../errors';

/** El pack tal como se guarda (fechas ya convertidas). */
interface PackDoc {
  ownerUid: string;
  offerId: string;
  size: number;
  remaining: number;
  priceMinor: number;
  currency: 'USD';
  status: PackStatus;
  payment: {
    provider: string;
    checkoutSessionId: string | null;
    paymentId: string | null;
    feeMinor?: number | null;
    netMinor?: number | null;
  };
  analyticsConsent?: boolean;
  paidAt: Date | null;
  validUntil: Date | null;
  createdAt: Date;
}

/** Lo que queda en el pedido pagado con el pack: de qué pack salió y cuánto vale ese cuento. */
export interface PackRedemption {
  packId: string;
  unitMinor: number;
  /** Parte de la comisión del cobro del pack que le toca a este cuento (si se conoce). */
  feeMinor: number | null;
}

function read(data: unknown): PackDoc {
  return normalizeFirestoreData(data) as PackDoc;
}

/**
 * Packs de cuentos prepagos (DECISIONS 404). El pago pasa por el mismo cobrador que los pedidos
 * (el checkout lo orquesta); acá vive el saldo: alta, uso, devolución de un cuento y reembolso.
 */
export class PackService {
  constructor(private readonly db: Firestore) {}

  private get collection() {
    return this.db.collection(COLLECTIONS.packs);
  }

  offers() {
    return {
      offers: PACK_OFFERS.map((offer) => ({
        id: offer.id,
        size: offer.size,
        priceMinor: offer.priceMinor,
        unitMinor: packUnitMinor(offer),
        currency: 'USD' as const,
        validityDays: offer.validityDays,
        refundDays: offer.refundDays,
      })),
    };
  }

  toPublic(id: string, pack: PackDoc, now = new Date()): PublicPack {
    return {
      id,
      offerId: pack.offerId as PublicPack['offerId'],
      status: pack.status,
      size: pack.size,
      remaining: pack.remaining,
      priceMinor: pack.priceMinor,
      paidAt: pack.paidAt ? pack.paidAt.toISOString() : null,
      validUntil: pack.validUntil ? pack.validUntil.toISOString() : null,
      usable: packUsable(pack, now),
    };
  }

  /** Packs de la cuenta (los pendientes que nunca se pagaron no se muestran). */
  async mine(uid: string) {
    const snap = await this.collection.where('ownerUid', '==', uid).get();
    const now = new Date();
    const packs = snap.docs
      .map((doc) => ({ id: doc.id, pack: read(doc.data()) }))
      .filter(({ pack }) => pack.status !== 'pending_payment' && pack.status !== 'cancelled')
      .sort((a, b) => b.pack.createdAt.getTime() - a.pack.createdAt.getTime())
      .map(({ id, pack }) => this.toPublic(id, pack, now));
    return { packs };
  }

  /** El pack que se usa primero: el que vence antes, entre los que se pueden usar hoy. */
  async usable(uid: string, now = new Date()) {
    const snap = await this.collection
      .where('ownerUid', '==', uid)
      .where('status', '==', 'active')
      .get();
    return this.pick(
      snap.docs.map((doc) => ({ ref: doc.ref, pack: read(doc.data()) })),
      now,
    );
  }

  private pick(candidates: { ref: DocumentReference; pack: PackDoc }[], now: Date) {
    return (
      candidates
        .filter(({ pack }) => packUsable(pack, now))
        .sort(
          (a, b) => (a.pack.validUntil?.getTime() ?? 0) - (b.pack.validUntil?.getTime() ?? 0),
        )[0] ?? null
    );
  }

  async get(uid: string, packId: string) {
    const ref = this.collection.doc(packId);
    const snap = await ref.get();
    const pack = snap.exists ? read(snap.data()) : null;
    if (pack?.ownerUid !== uid) throw new AppError(404, 'not_found', 'Pack inexistente.');
    return { ref, pack };
  }

  /** Alta pendiente de pago, con el precio congelado de la oferta. */
  async createPending(uid: string, offerId: string, input: { provider: string; consent: boolean }) {
    const offer = packOffer(offerId);
    if (!offer) throw new AppError(400, 'bad_request', 'Ese pack no existe.');
    const ref = this.collection.doc();
    const now = new Date();
    await ref.set({
      ownerUid: uid,
      offerId: offer.id,
      size: offer.size,
      remaining: offer.size,
      priceMinor: offer.priceMinor,
      currency: 'USD',
      status: 'pending_payment',
      payment: {
        provider: input.provider,
        checkoutSessionId: null,
        paymentId: null,
        feeMinor: null,
        netMinor: null,
      },
      analyticsConsent: input.consent,
      paidAt: null,
      validUntil: null,
      createdAt: now,
      updatedAt: now,
    });
    return { id: ref.id, offer };
  }

  async setSession(packId: string, sessionId: string) {
    await this.collection
      .doc(packId)
      .update({ 'payment.checkoutSessionId': sessionId, updatedAt: new Date() });
  }

  /**
   * Pago confirmado: monto y moneda tienen que coincidir con el precio congelado. Devuelve
   * `mismatch` para que el checkout avise al admin (no se activa nada).
   */
  async paid(
    packId: string,
    event: Extract<PaymentEvent, { type: 'checkout.completed' }>,
  ): Promise<{ kind: 'paid' | 'ignored' | 'mismatch'; pack: PackDoc | null }> {
    const ref = this.collection.doc(packId);
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return { kind: 'ignored' as const, pack: null };
      const pack = read(snap.data());
      if (pack.status !== 'pending_payment') return { kind: 'ignored' as const, pack };
      if (pack.priceMinor !== event.amountMinor || event.currency !== 'USD') {
        return { kind: 'mismatch' as const, pack };
      }
      const offer = packOffer(pack.offerId);
      const paidAt = new Date();
      tx.update(ref, {
        status: 'active',
        paidAt,
        validUntil: packValidUntil(paidAt, offer ?? { validityDays: 365 }),
        'payment.paymentId': event.paymentId,
        'payment.checkoutSessionId': event.sessionId,
        ...(typeof event.feeMinor === 'number' ? { 'payment.feeMinor': event.feeMinor } : {}),
        ...(typeof event.netMinor === 'number' ? { 'payment.netMinor': event.netMinor } : {}),
        updatedAt: paidAt,
      });
      return { kind: 'paid' as const, pack };
    });
  }

  async cancelPending(packId: string) {
    const ref = this.collection.doc(packId);
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists || snap.get('status') !== 'pending_payment') return 'ignored' as const;
      tx.update(ref, { status: 'cancelled', updatedAt: new Date() });
      return 'processed' as const;
    });
  }

  /** Reembolso del pack (webhook del cobrador): no se puede usar más. */
  async refundedByPayment(paymentId: string) {
    const snap = await this.collection.where('payment.paymentId', '==', paymentId).limit(1).get();
    const doc = snap.docs[0];
    if (!doc) return null;
    const pack = read(doc.data());
    if (pack.status === 'refunded') return { id: doc.id, pack, changed: false };
    await doc.ref.update({ status: 'refunded', remaining: 0, updatedAt: new Date() });
    return { id: doc.id, pack, changed: true };
  }

  /**
   * Usa un cuento dentro de la transacción del pedido: el pack que vence antes. Sin pack
   * utilizable, el pedido no se crea.
   */
  async redeemIn(tx: Transaction, uid: string, now = new Date()): Promise<PackRedemption> {
    const snap = await tx.get(
      this.collection.where('ownerUid', '==', uid).where('status', '==', 'active'),
    );
    const chosen = this.pick(
      snap.docs.map((doc) => ({ ref: doc.ref, pack: read(doc.data()) })),
      now,
    );
    if (!chosen) {
      throw new AppError(409, 'bad_request', 'No te quedan cuentos en el pack.');
    }
    tx.update(chosen.ref, { remaining: chosen.pack.remaining - 1, updatedAt: now });
    const fee = chosen.pack.payment.feeMinor;
    return {
      packId: chosen.ref.id,
      unitMinor: packUnitMinor(chosen.pack),
      feeMinor: typeof fee === 'number' ? Math.round(fee / chosen.pack.size) : null,
    };
  }

  /**
   * Devuelve el cuento al pack (pedido pagado con el pack que se reembolsa o cancela). Se
   * devuelve aunque el pack haya vencido: no extiende el vencimiento.
   */
  async release(
    actor: { uid: string; email: string | null },
    orderId: string,
    packId: string,
    reason: string,
  ) {
    const ref = this.collection.doc(packId);
    await this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return;
      const pack = read(snap.data());
      if (pack.status !== 'active') return;
      tx.update(ref, { remaining: Math.min(pack.size, pack.remaining + 1), updatedAt: new Date() });
    });
    const audit: AuditLogEntry = {
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'pack.release',
      entity: COLLECTIONS.packs,
      entityId: packId,
      before: { orderId },
      after: { reason },
      at: new Date(),
    };
    await this.db.collection(COLLECTIONS.auditLog).add(audit);
  }
}
