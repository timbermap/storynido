import { COLLECTIONS, apiRoutes } from '@storynido/shared';
import type { FastifyInstance } from 'fastify';
import type { z } from 'zod';

import { addRoute } from '../plugins/route';
import {
  campaignKey,
  classifyDevice,
  classifySource,
  cleanCountry,
  cleanLabel,
  cleanPath,
  detailKey,
  looksAutomated,
} from '../traffic/classify';
import { WeeklyFunnelService } from '../metrics/funnel';
import {
  buildReport,
  listVisits,
  recordHit,
  recordVisitStep,
  recordInternal,
  recordRobot,
  type TrafficDay,
} from '../traffic/service';

type HitBody = z.output<(typeof apiRoutes)['trafficHit']['body']>;

const dayOf = (date: Date) => date.toISOString().slice(0, 10);

/**
 * Panel de visitas (DECISIONS 301): contadores diarios propios, sin cookies, sin IP y sin
 * identificadores. El navegador no se guarda: solo se usa para saber si es celular, tableta o
 * computadora, y para no contar robots.
 */
export function registerTrafficRoutes(app: FastifyInstance): void {
  const { db } = app.deps;

  addRoute(app, apiRoutes.trafficHit, {}, async (request) => {
    const body = request.body as HitBody;
    const header = (name: string) => {
      const value = request.headers[name];
      return Array.isArray(value) ? value.join(',') : value;
    };
    const device = classifyDevice(header('user-agent'));
    const robot = looksAutomated({
      userAgent: header('user-agent'),
      acceptLanguage: header('accept-language'),
      secChUa: header('sec-ch-ua'),
      automated: body.automated,
    });
    if (robot || !device) {
      // Los robots se cuentan aparte (cuántos y de qué país) para que no inflen las visitas.
      if (!body.event) await recordRobot(db, dayOf(new Date()), cleanCountry(body.country));
      return { ok: true as const };
    }
    const source = classifySource(body.utmSource, body.referrer, body.clickId);
    if (body.internal) {
      // Tráfico propio (DECISIONS 391): aparte, y sin pasos del embudo.
      if (!body.event) {
        await recordInternal(
          db,
          dayOf(new Date()),
          body.entry ? campaignKey(source, body.utmMedium, body.utmCampaign) : null,
        );
      }
      return { ok: true as const };
    }
    const now = new Date();
    const country = cleanCountry(body.country);
    const campaign = body.entry ? campaignKey(source, body.utmMedium, body.utmCampaign) : null;
    if (body.visit) {
      // Recorrido de la visita (DECISIONS 395): mismos filtros que los contadores.
      await recordVisitStep(db, {
        visit: body.visit,
        start: body.visitStart && !body.event,
        day: dayOf(now),
        at: now,
        path: cleanPath(body.path),
        event: body.event,
        country,
        device,
        locale: body.locale,
        source,
        campaign,
      });
    }
    await recordHit(db, {
      day: dayOf(now),
      path: cleanPath(body.path),
      locale: body.locale,
      entry: body.entry,
      source,
      campaign,
      content: body.entry ? detailKey(source, body.utmContent) : null,
      term: body.entry ? detailKey(source, body.utmTerm) : null,
      country,
      device,
      event: body.event,
      attrSource: cleanLabel(body.attrSource, 50),
      attrCampaign: body.attrCampaign
        ? body.attrCampaign
            .toLowerCase()
            .replace(/[^a-z0-9/_.-]+/g, '-')
            .slice(0, 100)
        : null,
    });
    return { ok: true as const };
  });

  addRoute(app, apiRoutes.adminTraffic, {}, async (request) => {
    const { days, day } = request.query as { days: number; day?: string };
    if (day) {
      // Un solo día (DECISIONS 394): el mismo documento diario, con los mismos filtros.
      const snap = await db.collection(COLLECTIONS.trafficDaily).doc(day).get();
      const docs = snap.exists ? [snap.data() as TrafficDay] : [];
      return { ...buildReport(docs, 1, day), day };
    }
    const now = new Date();
    const refs = Array.from({ length: days }, (_, index) =>
      db
        .collection(COLLECTIONS.trafficDaily)
        .doc(dayOf(new Date(now.getTime() - index * 86_400_000))),
    );
    const snaps = await db.getAll(...refs);
    const docs = snaps.filter((snap) => snap.exists).map((snap) => snap.data() as TrafficDay);
    return {
      ...buildReport(docs, days, dayOf(new Date(now.getTime() - (days - 1) * 86_400_000))),
      day: null,
    };
  });

  // Recorrido de cada visita de un día (DECISIONS 395).
  addRoute(app, apiRoutes.adminTrafficVisits, {}, async (request) => {
    const { day } = request.query as { day: string };
    return { day, visits: await listVisits(db, day) };
  });

  // Embudo semanal limpio (DECISIONS 391).
  const funnel = new WeeklyFunnelService(db);
  addRoute(app, apiRoutes.adminWeeklyFunnel, {}, async (request) => {
    const { weeks } = request.query as { weeks: number };
    return funnel.report(weeks);
  });

  // Sesión del tráfico propio (también la anónima del personaje gratis): fuera del embudo.
  addRoute(app, apiRoutes.markInternal, {}, async (request) => {
    const user = request.user;
    if (!user) return { ok: true as const };
    await db
      .collection(COLLECTIONS.internalUids)
      .doc(user.uid)
      .set({ at: new Date(), anonymous: user.anonymous }, { merge: true });
    return { ok: true as const };
  });
}
