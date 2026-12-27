import {
  COLLECTIONS,
  REVENUE_ORDER_STATUSES,
  toUsd,
  utcDay,
  type Currency,
  type OrderStatus,
} from '@storynido/shared';
import type { Firestore } from 'firebase-admin/firestore';

import type { MetricsService } from './service';

const DAY_MS = 24 * 3600 * 1000;
const round = (value: number) => Math.round(value * 100) / 100;
const rate = (numerator: number, denominator: number) =>
  denominator ? round((numerator / denominator) * 100) : null;
const bump = (record: Record<string, number>, key: string, by = 1) => {
  record[key] = (record[key] ?? 0) + by;
};

/** Pedidos que llegaron a generarse (para las tasas de calidad del libro final). */
const GENERATED: readonly OrderStatus[] = [...REVENUE_ORDER_STATUSES, 'refunded'];

/**
 * Operación (fase 15): calidad (informe §10), imprenta por proveedor, formato y país, y ventas
 * por canal. Solo cuenta códigos y totales: ningún dato del niño.
 */
export class InsightsService {
  constructor(
    private readonly db: Firestore,
    private readonly metrics: MetricsService,
  ) {}

  async report(days: number) {
    const since = new Date(Date.now() - days * DAY_MS);
    const [ordersSnap, qaSnap, usageSnap, fx, usersAudit, drawingsSnap] = await Promise.all([
      this.db.collection(COLLECTIONS.orders).where('createdAt', '>=', since).get(),
      this.db.collectionGroup(COLLECTIONS.qaEvents).where('at', '>=', since).get(),
      this.db
        .collection(COLLECTIONS.aiUsage)
        .where('at', '>=', since)
        .where('kind', '==', 'character')
        .get(),
      this.metrics.fx(utcDay()),
      // Sesiones sin cuenta que después entraron con su cuenta (DECISIONS 388).
      this.db
        .collection(COLLECTIONS.auditLog)
        .where('entity', '==', 'users')
        .where('at', '>=', since)
        .get(),
      // El dibujo del personaje gratis se anota como ilustración (con `free`).
      this.db
        .collection(COLLECTIONS.aiUsage)
        .where('at', '>=', since)
        .where('kind', '==', 'illustration')
        .get(),
    ]);

    // Códigos de QA por libro (la ruta es books/{bookId}/qaEvents/{id}).
    const qaCodes: Record<string, number> = {};
    const booksWith = new Map<string, Set<string>>();
    for (const doc of qaSnap.docs) {
      const code = String(doc.get('code'));
      bump(qaCodes, code);
      const bookId = doc.ref.parent.parent?.id;
      if (!bookId) continue;
      if (!booksWith.has(code)) booksWith.set(code, new Set());
      booksWith.get(code)?.add(bookId);
    }
    // Contrato del pedido por cláusula (DECISIONS 333).
    const contract = new Map<string, { found: number; repaired: number; reported: number }>();
    for (const doc of qaSnap.docs) {
      const code = String(doc.get('code'));
      if (code !== 'contract_violation' && code !== 'contract_report') continue;
      const clause = String(doc.get('detail.clause') ?? 'desconocida');
      const entry = contract.get(clause) ?? { found: 0, repaired: 0, reported: 0 };
      if (code === 'contract_report') entry.reported += 1;
      else {
        entry.found += 1;
        if (doc.get('detail.repaired') === true) entry.repaired += 1;
      }
      contract.set(clause, entry);
    }
    const withCode = (...codes: string[]) =>
      new Set(codes.flatMap((code) => [...(booksWith.get(code) ?? [])]));

    const approved = withCode('character_approved');
    // Muestras creadas: libros con personaje dibujado para la muestra en el período, más los que
    // terminaron su muestra en el período. Una muestra puede reusar el personaje aprobado antes
    // (sin dibujo nuevo) o tener el dibujo antes del período: sin sumarlas, la aprobación pasaba
    // del 100 %.
    const previews = new Set([
      ...usageSnap.docs
        .filter((doc) => !doc.get('orderId') && doc.get('bookId'))
        .map((doc) => String(doc.get('bookId'))),
      ...approved,
    ]);
    const orders = ordersSnap.docs.map((doc) => ({ id: doc.id, data: doc.data() }));
    const generated = orders.filter((order) =>
      GENERATED.includes(order.data.status as OrderStatus),
    );
    const orderedBooks = new Set(generated.map((order) => String(order.data.bookId)));
    const inOrdered = (books: Set<string>) =>
      [...books].filter((bookId) => orderedBooks.has(bookId)).length;

    const visual = withCode('page_human_review', 'page_needs_reference');
    const narrative = withCode('name_mismatch', 'length_out_of_range', 'layout_blocked');
    const mismatch = withCode('snapshot_mismatch');
    const edited = withCode('text_edited');
    const contractOpen = new Set(
      qaSnap.docs
        .filter(
          (doc) =>
            doc.get('code') === 'contract_violation' &&
            doc.get('detail.severity') === 'hard' &&
            doc.get('detail.repaired') !== true,
        )
        .map((doc) => doc.ref.parent.parent?.id)
        .filter((id): id is string => Boolean(id)),
    );
    const contractAny = withCode('contract_violation');
    const reported = withCode('contract_report');
    // Embudo del personaje gratis (DECISIONS 388): sesiones sin cuenta que lo hicieron, cuántas
    // entraron con su cuenta, cuántas de esas empezaron una muestra y cuántas compraron.
    const freeUids = new Set(
      [...usageSnap.docs, ...drawingsSnap.docs]
        .filter((doc) => doc.get('free') === true)
        .map((doc) => String(doc.get('ownerUid'))),
    );
    const signedFrom = new Map<string, string>();
    for (const doc of usersAudit.docs) {
      if (doc.get('action') !== 'account.merge_anonymous') continue;
      const from = String(doc.get('before.uid') ?? '');
      if (freeUids.has(from)) signedFrom.set(from, String(doc.get('after.uid') ?? ''));
    }
    const freeAccounts = new Set(signedFrom.values());
    const freeSampled = new Set(
      usageSnap.docs
        .filter((doc) => doc.get('bookId') && freeAccounts.has(String(doc.get('ownerUid'))))
        .map((doc) => String(doc.get('ownerUid'))),
    );
    const freeBought = new Set(
      ordersSnap.docs
        .filter(
          (doc) =>
            REVENUE_ORDER_STATUSES.includes(doc.get('status') as OrderStatus) &&
            freeAccounts.has(String(doc.get('ownerUid'))),
        )
        .map((doc) => String(doc.get('ownerUid'))),
    );
    const quality = [
      {
        metric: 'free_character_signup_rate',
        value: rate(freeAccounts.size, freeUids.size),
        numerator: freeAccounts.size,
        denominator: freeUids.size,
        note: 'Personajes gratis sin cuenta que después entraron con su cuenta (abajo: personajes gratis hechos).',
      },
      {
        metric: 'free_character_sample_rate',
        value: rate(freeSampled.size, freeUids.size),
        numerator: freeSampled.size,
        denominator: freeUids.size,
        note: 'Personajes gratis que llegaron a empezar una muestra de libro.',
      },
      {
        metric: 'free_character_order_rate',
        value: rate(freeBought.size, freeUids.size),
        numerator: freeBought.size,
        denominator: freeUids.size,
        note: 'Personajes gratis que terminaron en una compra.',
      },
      {
        metric: 'preview_character_approval_rate',
        value: rate(approved.size, previews.size),
        numerator: approved.size,
        denominator: previews.size,
        note: 'Muestras con el personaje aprobado ÷ muestras creadas.',
      },
      {
        metric: 'character_regenerations_per_book',
        value: previews.size ? round((qaCodes.character_corrected ?? 0) / previews.size) : null,
        numerator: qaCodes.character_corrected ?? 0,
        denominator: previews.size,
        note: 'Correcciones del personaje por muestra (no es porcentaje).',
      },
      {
        metric: 'preview_feedback_likeness_rate',
        value: rate(withCode('feedback_likeness').size, previews.size),
        numerator: withCode('feedback_likeness').size,
        denominator: previews.size,
        note: 'Muestras en las que respondieron "No se parece" en "¿Qué mejorarías?".',
      },
      {
        metric: 'story_edit_rate',
        value: rate(edited.size, approved.size),
        numerator: edited.size,
        denominator: approved.size,
        note: 'Muestras completas en las que el adulto editó al menos una página.',
      },
      {
        metric: 'contract_clean_first_rate',
        value: rate(
          previews.size - [...contractAny].filter((id) => previews.has(id)).length,
          previews.size,
        ),
        numerator: previews.size - [...contractAny].filter((id) => previews.has(id)).length,
        denominator: previews.size,
        note: 'Muestras que cumplieron el contrato del pedido a la primera (sin reparar nada).',
      },
      {
        metric: 'contract_open_rate',
        value: rate([...contractOpen].filter((id) => previews.has(id)).length, previews.size),
        numerator: [...contractOpen].filter((id) => previews.has(id)).length,
        denominator: previews.size,
        note: 'Muestras con una cláusula dura del contrato que quedó sin reparar.',
      },
      {
        metric: 'contract_escape_rate',
        value: rate(inOrdered(reported), orderedBooks.size),
        numerator: inOrdered(reported),
        denominator: orderedBooks.size,
        note: 'Libros pedidos con un fallo contra el pedido reportado a mano (se escapó).',
      },
      {
        metric: 'critical_visual_issue_rate',
        value: rate(inOrdered(visual), orderedBooks.size),
        numerator: inOrdered(visual),
        denominator: orderedBooks.size,
        note: 'Libros pedidos con una página que fue a revisión humana.',
      },
      {
        metric: 'critical_narrative_issue_rate',
        value: rate(inOrdered(narrative), orderedBooks.size),
        numerator: inOrdered(narrative),
        denominator: orderedBooks.size,
        note: 'Libros pedidos con nombre mal escrito, largo fuera de rango o maqueta bloqueada.',
      },
      {
        metric: 'preview_final_mismatch_rate',
        value: rate(inOrdered(mismatch), orderedBooks.size),
        numerator: inOrdered(mismatch),
        denominator: orderedBooks.size,
        note: 'Objetivo 0: lo pagado distinto de lo aprobado.',
      },
      {
        metric: 'support_case_rate',
        value: null,
        numerator: 0,
        denominator: generated.length,
        note: 'Sin sistema de soporte conectado todavía.',
      },
    ];

    // Imprenta: por proveedor, formato y país.
    const print = new Map<
      string,
      {
        provider: string;
        format: string;
        country: string;
        orders: number;
        failed: number;
        cancelled: number;
      }
    >();
    for (const { data } of orders) {
      const routing = data.printRouting as { provider?: string } | undefined;
      const provider =
        (data.print as { provider?: string } | null | undefined)?.provider ?? routing?.provider;
      if (!provider) continue;
      for (const item of (data.items ?? []) as { format: string }[]) {
        if (item.format === 'digital') continue;
        const key = `${provider}|${item.format}|${String(data.country)}`;
        const entry = print.get(key) ?? {
          provider,
          format: item.format,
          country: String(data.country),
          orders: 0,
          failed: 0,
          cancelled: 0,
        };
        entry.orders += 1;
        const failedStep = (data.pipeline as { failedStep?: string } | undefined)?.failedStep;
        if (data.status === 'qa_failed' && failedStep === 'deliver') entry.failed += 1;
        if (data.status === 'cancelled') entry.cancelled += 1;
        print.set(key, entry);
      }
    }

    // Canales: ventas, ticket y clientes que repiten (las compras recurrentes Pro).
    const channels = new Map<
      string,
      { orders: number; revenueUsd: number; owners: Map<string, number> }
    >();
    const formats: Record<string, number> = {};
    const soldBooks: string[] = [];
    for (const { data } of orders) {
      if (!REVENUE_ORDER_STATUSES.includes(data.status as OrderStatus)) continue;
      const channel = typeof data.channel === 'string' ? data.channel : 'families';
      const entry = channels.get(channel) ?? {
        orders: 0,
        revenueUsd: 0,
        owners: new Map<string, number>(),
      };
      entry.orders += 1;
      const amounts = (data.amounts ?? {}) as { totalMinor?: number };
      entry.revenueUsd += toUsd(amounts.totalMinor ?? 0, data.currency as Currency, fx);
      const owner = String(data.ownerUid);
      entry.owners.set(owner, (entry.owners.get(owner) ?? 0) + 1);
      channels.set(channel, entry);
      for (const item of (data.items ?? []) as { format: string }[]) bump(formats, item.format);
      soldBooks.push(String(data.bookId));
    }
    const lengths: Record<string, number> = {};
    const densities: Record<string, number> = {};
    const books = soldBooks.length
      ? await this.db.getAll(
          ...soldBooks.map((id) => this.db.collection(COLLECTIONS.books).doc(id)),
        )
      : [];
    for (const book of books) {
      if (!book.exists) continue;
      bump(lengths, String(book.get('length') ?? 'historia'));
      bump(densities, String(book.get('textDensity') ?? 'balanced'));
    }

    return {
      quality,
      qaCodes,
      contract: [...contract]
        .map(([clause, entry]) => ({ clause, ...entry }))
        .sort((a, b) => b.found + b.reported - (a.found + a.reported)),
      print: [...print.values()]
        .map((entry) => ({ ...entry, failureRate: rate(entry.failed, entry.orders) ?? 0 }))
        .sort((a, b) => b.orders - a.orders),
      channels: [...channels].map(([channel, entry]) => ({
        channel,
        orders: entry.orders,
        revenueUsd: round(entry.revenueUsd),
        avgTicketUsd: entry.orders ? round(entry.revenueUsd / entry.orders) : 0,
        repeatCustomers: [...entry.owners.values()].filter((count) => count > 1).length,
      })),
      choices: { formats, lengths, densities },
    };
  }
}
