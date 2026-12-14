import { COLLECTIONS, REVENUE_ORDER_STATUSES, type OrderStatus } from '@storynido/shared';
import type { Firestore } from 'firebase-admin/firestore';

import { decodeKey } from '../traffic/classify';
import type { TrafficDay } from '../traffic/service';

const DAY_MS = 24 * 3600 * 1000;
const dayOf = (date: Date) => date.toISOString().slice(0, 10);

/** Campañas de lo que se comparte gratis (apps/web/src/lib/share-links.ts, DECISIONS 391). */
export const SHARED_CAMPAIGNS = ['personaje', 'invitacion-gratis', 'carta-reyes'] as const;
/** Canales del enlace compartido (utm_content). */
const SHARED_CHANNELS = ['whatsapp-web', 'menu', 'enlace'] as const;

/** Lunes (UTC) de la semana de `date`. */
export function mondayOf(date: Date): Date {
  const day = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const offset = (day.getUTCDay() + 6) % 7;
  return new Date(day.getTime() - offset * DAY_MS);
}

const toDate = (value: unknown): Date | null => {
  if (value instanceof Date) return value;
  if (value && typeof (value as { toDate?: unknown }).toDate === 'function') {
    return (value as { toDate(): Date }).toDate();
  }
  return null;
};

export interface FunnelInputs {
  now: Date;
  weeks: number;
  days: TrafficDay[];
  /** Sesiones marcadas como tráfico propio y cuentas del panel. */
  internalUids: Set<string>;
  /** Sesión anónima → cuenta en la que entró (registro `account.merge_anonymous`). */
  merges: Map<string, string>;
  /** Gastos de IA: personaje gratis (`free`) y vistas previas (con libro, sin pedido). */
  usage: { ownerUid: string; at: Date; free: boolean; preview: boolean }[];
  /** Cuentas nuevas (con email). */
  signups: { uid: string; at: Date }[];
  /** Pedidos cobrados (sin los simulados). */
  orders: { ownerUid: string; at: Date }[];
}

/**
 * Embudo semanal limpio (DECISIONS 391). Cada paso cuenta personas distintas en la semana: la
 * sesión anónima del personaje gratis y la cuenta en la que después entró son la misma persona.
 * Fuera: tráfico propio (navegador marcado, cuentas del panel y sus sesiones anónimas), robots
 * y pedidos simulados. Las visitas salen de los contadores diarios, que ya separan a robots y
 * tráfico propio al contarlos.
 */
export function buildWeeklyFunnel(input: FunnelInputs) {
  const person = (uid: string) => input.merges.get(uid) ?? uid;
  // Lo interno pasa de la sesión anónima a la cuenta y al revés.
  const internal = new Set<string>();
  for (const uid of input.internalUids) internal.add(person(uid));
  for (const [anon, account] of input.merges) {
    if (input.internalUids.has(account) || input.internalUids.has(anon)) internal.add(account);
  }
  const isInternal = (uid: string) => internal.has(person(uid));

  const firstMonday = new Date(mondayOf(input.now).getTime() - (input.weeks - 1) * 7 * DAY_MS);
  const byDay = new Map(input.days.map((doc) => [doc.day, doc]));
  const weekIndex = (at: Date) => Math.floor((at.getTime() - firstMonday.getTime()) / (7 * DAY_MS));
  const people = () => Array.from({ length: input.weeks }, () => new Set<string>());
  const free = people();
  const previews = people();
  const signups = people();
  const excludedPeople = people();
  const purchases = Array.from({ length: input.weeks }, () => 0);
  const place = (sets: Set<string>[], uid: string, at: Date) => {
    const index = weekIndex(at);
    if (index < 0 || index >= input.weeks) return;
    if (isInternal(uid)) excludedPeople[index]?.add(person(uid));
    else sets[index]?.add(person(uid));
  };
  for (const use of input.usage) {
    if (use.free) place(free, use.ownerUid, use.at);
    else if (use.preview) place(previews, use.ownerUid, use.at);
  }
  for (const signup of input.signups) place(signups, signup.uid, signup.at);
  for (const order of input.orders) {
    const index = weekIndex(order.at);
    if (index < 0 || index >= input.weeks) continue;
    if (isInternal(order.ownerUid)) excludedPeople[index]?.add(person(order.ownerUid));
    else purchases[index] = (purchases[index] ?? 0) + 1;
  }

  const shared = new Map<string, number>();
  const weeks = Array.from({ length: input.weeks }, (_, index) => {
    const start = new Date(firstMonday.getTime() + index * 7 * DAY_MS);
    let visits = 0;
    let sharedVisits = 0;
    let robots = 0;
    let internalViews = 0;
    for (let offset = 0; offset < 7; offset++) {
      const doc = byDay.get(dayOf(new Date(start.getTime() + offset * DAY_MS)));
      if (!doc) continue;
      visits += doc.entries ?? 0;
      robots += doc.robots ?? 0;
      internalViews += doc.internal ?? 0;
      for (const [key, count] of Object.entries(doc.campaigns ?? {})) {
        const [source, medium, campaign] = decodeKey(key).split('/');
        if (medium !== 'share' || !SHARED_CAMPAIGNS.some((name) => name === campaign)) continue;
        sharedVisits += count;
        const label = `${campaign ?? ''} · ${source ?? ''}`;
        shared.set(label, (shared.get(label) ?? 0) + count);
      }
      for (const [key, count] of Object.entries(doc.contents ?? {})) {
        const [source, channel] = decodeKey(key).split('/');
        if (source !== 'whatsapp' || !SHARED_CHANNELS.some((name) => name === channel)) continue;
        const label = `canal · ${channel ?? ''}`;
        shared.set(label, (shared.get(label) ?? 0) + count);
      }
    }
    const end = new Date(start.getTime() + 6 * DAY_MS);
    return {
      start: dayOf(start),
      end: dayOf(end),
      partial: input.now.getTime() < end.getTime() + DAY_MS,
      visits,
      sharedVisits,
      freeCharacters: free[index]?.size ?? 0,
      signups: signups[index]?.size ?? 0,
      previews: previews[index]?.size ?? 0,
      purchases: purchases[index] ?? 0,
      excluded: { robots, internalViews, internalPeople: excludedPeople[index]?.size ?? 0 },
    };
  });
  return {
    weeks: weeks.reverse(),
    shared: [...shared.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([key, entries]) => ({ key, entries })),
  };
}

export class WeeklyFunnelService {
  constructor(private readonly db: Firestore) {}

  async report(weeks: number, now = new Date()) {
    const since = new Date(mondayOf(now).getTime() - (weeks - 1) * 7 * DAY_MS);
    const dayRefs = Array.from({ length: weeks * 7 }, (_, index) =>
      this.db
        .collection(COLLECTIONS.trafficDaily)
        .doc(dayOf(new Date(since.getTime() + index * DAY_MS))),
    );
    const [
      daySnaps,
      internalSnap,
      staffSnap,
      auditSnap,
      characterSnap,
      drawingSnap,
      usersSnap,
      ordersSnap,
    ] = await Promise.all([
      this.db.getAll(...dayRefs),
      this.db.collection(COLLECTIONS.internalUids).get(),
      this.db.collection(COLLECTIONS.users).where('role', 'in', ['admin', 'superadmin']).get(),
      this.db
        .collection(COLLECTIONS.auditLog)
        .where('entity', '==', 'users')
        .where('at', '>=', since)
        .get(),
      // Las mismas consultas que Calidad y canales (DECISIONS 388).
      this.db
        .collection(COLLECTIONS.aiUsage)
        .where('at', '>=', since)
        .where('kind', '==', 'character')
        .get(),
      this.db
        .collection(COLLECTIONS.aiUsage)
        .where('at', '>=', since)
        .where('kind', '==', 'illustration')
        .get(),
      this.db.collection(COLLECTIONS.users).where('createdAt', '>=', since).get(),
      this.db.collection(COLLECTIONS.orders).where('createdAt', '>=', since).get(),
    ]);

    const internalUids = new Set([
      ...internalSnap.docs.map((doc) => doc.id),
      ...staffSnap.docs.map((doc) => doc.id),
    ]);
    const merges = new Map<string, string>();
    for (const doc of auditSnap.docs) {
      if (doc.get('action') !== 'account.merge_anonymous') continue;
      const from = String(doc.get('before.uid') ?? '');
      const to = String(doc.get('after.uid') ?? '');
      if (from && to) merges.set(from, to);
    }
    const usage = [...characterSnap.docs, ...drawingSnap.docs].flatMap((doc) => {
      const at = toDate(doc.get('at'));
      const ownerUid = doc.get('ownerUid') as string | undefined;
      if (!at || !ownerUid) return [];
      const isFree = doc.get('free') === true;
      const preview =
        !isFree &&
        doc.get('kind') === 'character' &&
        Boolean(doc.get('bookId')) &&
        !doc.get('orderId');
      return [{ ownerUid, at, free: isFree, preview }];
    });
    const signups = usersSnap.docs.flatMap((doc) => {
      const at = toDate(doc.get('createdAt'));
      return at && doc.get('email') ? [{ uid: doc.id, at }] : [];
    });
    const orders = ordersSnap.docs.flatMap((doc) => {
      const at = toDate(doc.get('createdAt'));
      const ownerUid = doc.get('ownerUid') as string | undefined;
      if (!at || !ownerUid) return [];
      if (!REVENUE_ORDER_STATUSES.includes(doc.get('status') as OrderStatus)) return [];
      if (doc.get('payment.provider') === 'mock') return [];
      return [{ ownerUid, at }];
    });
    return buildWeeklyFunnel({
      now,
      weeks,
      days: daySnaps.filter((snap) => snap.exists).map((snap) => snap.data() as TrafficDay),
      internalUids,
      merges,
      usage,
      signups,
      orders,
    });
  }
}
