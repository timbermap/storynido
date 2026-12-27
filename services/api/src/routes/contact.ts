import { createHash } from 'node:crypto';

import { COLLECTIONS, apiRoutes } from '@storynido/shared';
import { FieldValue } from 'firebase-admin/firestore';
import type { FastifyInstance } from 'fastify';
import type { z } from 'zod';

import { AppError } from '../errors';
import { addRoute } from '../plugins/route';

/** Mensajes por conexión y por día: suficiente para una persona, poco para un bot. */
export const CONTACT_DAILY_LIMIT = 5;

type ContactBody = z.output<(typeof apiRoutes)['contact']['body']>;
type PrintWaitlistBody = z.output<(typeof apiRoutes)['printWaitlist']['body']>;
type LoginEventBody = z.output<(typeof apiRoutes)['loginEvent']['body']>;
type ClientErrorBody = z.output<(typeof apiRoutes)['clientError']['body']>;

/**
 * Formulario de contacto (sin el mail del equipo a la vista) y contadores del login. El mensaje queda guardado y llega
 * al equipo; nunca se manda nada a la dirección que escribió la persona.
 */
export function registerContactRoutes(app: FastifyInstance): void {
  const { deps } = app;

  // Login por navegador: solo contadores del día (en el login no corre Google Analytics).
  addRoute(app, apiRoutes.loginEvent, {}, async (request) => {
    const { stage, method, via, browser } = request.body as LoginEventBody;
    const day = new Date().toISOString().slice(0, 10);
    await deps.db
      .collection(COLLECTIONS.loginMetrics)
      .doc(day)
      .set(
        { day, counts: { [`${browser}_${method}_${via}_${stage}`]: FieldValue.increment(1) } },
        { merge: true },
      );
    return { ok: true as const };
  });

  // Errores del navegador (el asistente, el pago): al log del servidor con severidad de error, donde
  // los ve Error Reporting y las alertas. Sin usuario ni IP en el registro, y acotado por el límite
  // de solicitudes por minuto de la API.
  addRoute(app, apiRoutes.clientError, {}, (request) => {
    const body = request.body as ClientErrorBody;
    request.log.error(
      {
        clientError: {
          message: body.message,
          stack: body.stack,
          path: body.path,
          source: body.source,
          locale: body.locale,
        },
      },
      `Error del navegador: ${body.message}`,
    );
    return { ok: true as const };
  });

  addRoute(app, apiRoutes.contact, {}, async (request) => {
    const body = request.body as ContactBody;
    // Trampa para bots: se responde como si nada, sin guardar ni mandar.
    if (body.website) return { sent: true as const };

    const day = new Date().toISOString().slice(0, 10);
    const ipHash = createHash('sha256').update(`${request.ip}|${day}`).digest('hex').slice(0, 32);
    const limitRef = deps.db.collection(COLLECTIONS.contactLimits).doc(`${day}_${ipHash}`);
    await deps.db.runTransaction(async (tx) => {
      const count = Number((await tx.get(limitRef)).get('count') ?? 0);
      if (count >= CONTACT_DAILY_LIMIT) {
        throw new AppError(
          429,
          'rate_limited',
          'Recibimos varios mensajes desde tu conexión hoy. Inténtalo de nuevo mañana.',
        );
      }
      tx.set(limitRef, { count: count + 1, day, updatedAt: new Date() }, { merge: true });
    });

    const ref = deps.db.collection(COLLECTIONS.contactMessages).doc();
    const message = {
      name: body.name,
      email: body.email.toLowerCase(),
      topic: body.topic,
      message: body.message,
      locale: body.locale,
      page: body.page,
      phone: body.phone === '' ? null : body.phone,
      uid: request.user?.uid ?? null,
      createdAt: new Date(),
    };
    await ref.set(message);
    await deps.notifier.contactMessage(`contact:${ref.id}`, {
      name: message.name,
      email: message.email,
      topic: message.topic,
      message: message.message,
      locale: message.locale,
      page: message.page,
      phone: message.phone,
    });
    // Aviso al WhatsApp del equipo: el número vive en el servidor y nunca llega a la web.
    // Si falla, el mail y el mensaje guardado alcanzan.
    if (deps.contactAlert) {
      await deps.contactAlert({
        name: message.name,
        topic: message.topic,
        message: message.message,
        phone: message.phone,
        page: message.page,
      });
    }
    return { sent: true as const };
  });

  // «Avisame cuando salga el impreso» (DECISIONS 386): un documento por correo (repetir no duplica),
  // con el mismo tope diario por conexión que el contacto. No manda mails: la lista se usa una sola
  // vez, cuando el impreso salga a la venta en el país.
  addRoute(app, apiRoutes.printWaitlist, {}, async (request) => {
    const body = request.body as PrintWaitlistBody;
    if (body.website) return { saved: true as const };

    const day = new Date().toISOString().slice(0, 10);
    const ipHash = createHash('sha256').update(`${request.ip}|${day}`).digest('hex').slice(0, 32);
    const limitRef = deps.db.collection(COLLECTIONS.contactLimits).doc(`${day}_${ipHash}`);
    const email = body.email.toLowerCase();
    const ref = deps.db
      .collection(COLLECTIONS.printWaitlist)
      .doc(createHash('sha256').update(email).digest('hex').slice(0, 32));
    await deps.db.runTransaction(async (tx) => {
      const count = Number((await tx.get(limitRef)).get('count') ?? 0);
      if (count >= CONTACT_DAILY_LIMIT) {
        throw new AppError(
          429,
          'rate_limited',
          'Recibimos varios pedidos desde tu conexión hoy. Inténtalo de nuevo mañana.',
        );
      }
      const existing = await tx.get(ref);
      tx.set(limitRef, { count: count + 1, day, updatedAt: new Date() }, { merge: true });
      tx.set(
        ref,
        {
          email,
          locale: body.locale,
          country: body.country,
          page: body.page,
          uid: request.user?.uid ?? null,
          updatedAt: new Date(),
          ...(existing.exists ? {} : { createdAt: new Date(), notifiedAt: null }),
        },
        { merge: true },
      );
    });
    return { saved: true as const };
  });
}
