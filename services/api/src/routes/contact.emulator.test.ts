import { COLLECTIONS } from '@storynido/shared';
import { getFirestore } from 'firebase-admin/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { initFirebaseAdmin } from '../firebase';
import { auth, createTestApp } from '../test-helpers';

import { CONTACT_DAILY_LIMIT } from './contact';

const db = getFirestore(initFirebaseAdmin('demo-storynido-test'));

type Created = Awaited<ReturnType<typeof createTestApp>>;

const body = (overrides: Record<string, unknown> = {}) => ({
  name: 'Laura',
  email: 'Laura@Example.com',
  topic: 'order',
  message: '¿Puedo cambiar la dirección de envío de mi pedido?',
  locale: 'es',
  page: '/es',
  ...overrides,
});

describe('formulario de contacto', () => {
  let created: Created;

  beforeAll(async () => {
    created = await createTestApp();
  });

  afterAll(async () => {
    await created.app.close();
  });

  beforeEach(async () => {
    for (const name of [
      COLLECTIONS.contactMessages,
      COLLECTIONS.contactLimits,
      COLLECTIONS.emailLog,
    ]) {
      await db.recursiveDelete(db.collection(name));
    }
  });

  const post = (payload: Record<string, unknown>) =>
    created.app.inject({ method: 'POST', url: '/v1/contact', payload });

  it('guarda el mensaje y lo manda al equipo, con Responder a quien escribió', async () => {
    const send = vi.spyOn(created.providers.email(), 'send');
    const res = await post(body());
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ sent: true });
    const saved = await db.collection(COLLECTIONS.contactMessages).get();
    expect(saved.size).toBe(1);
    expect(saved.docs[0]?.data()).toMatchObject({ email: 'laura@example.com', topic: 'order' });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0]).toMatchObject({
      to: 'equipo@storynido.test',
      template: 'contact_message',
      replyTo: 'laura@example.com',
    });
    send.mockRestore();
  });

  it('avisa al WhatsApp del equipo con el teléfono que dejó la persona', async () => {
    const contactAlert = vi.fn().mockResolvedValue(true);
    const withAlert = await createTestApp({ contactAlert });
    const res = await withAlert.app.inject({
      method: 'POST',
      url: '/v1/contact',
      payload: body({ phone: '+54 9 11 5555-0000' }),
    });
    expect(res.statusCode).toBe(200);
    expect(contactAlert).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Laura', topic: 'order', phone: '+54 9 11 5555-0000' }),
    );
    const saved = await db.collection(COLLECTIONS.contactMessages).get();
    expect(saved.docs[0]?.get('phone')).toBe('+54 9 11 5555-0000');
    expect((await post(body({ phone: 'llamame <script>' }))).statusCode).toBe(400);
    await withAlert.app.close();
  });

  it('un bot que completa el campo oculto no guarda ni manda nada', async () => {
    const send = vi.spyOn(created.providers.email(), 'send');
    expect((await post(body({ website: 'https://spam.example' }))).statusCode).toBe(200);
    expect((await db.collection(COLLECTIONS.contactMessages).get()).size).toBe(0);
    expect(send).not.toHaveBeenCalled();
    send.mockRestore();
  });

  it('valida los datos y corta después del tope diario por conexión', async () => {
    expect((await post(body({ email: 'no-es-un-mail' }))).statusCode).toBe(400);
    expect((await post(body({ message: 'corto' }))).statusCode).toBe(400);
    for (let i = 0; i < CONTACT_DAILY_LIMIT; i += 1) {
      expect((await post(body())).statusCode).toBe(200);
    }
    expect((await post(body())).statusCode).toBe(429);
  });

  it('el login se cuenta por navegador, método y vía, y suma en el panel', async () => {
    const event = (stage: string) =>
      created.app.inject({
        method: 'POST',
        url: '/v1/events/login',
        payload: { stage, method: 'google', via: 'redirect', browser: 'embedded' },
      });
    expect((await event('started')).statusCode).toBe(200);
    expect((await event('started')).statusCode).toBe(200);
    expect((await event('succeeded')).statusCode).toBe(200);
    expect(
      (
        await created.app.inject({
          method: 'POST',
          url: '/v1/events/login',
          payload: { stage: 'started', method: 'fax', via: 'redirect', browser: 'embedded' },
        })
      ).statusCode,
    ).toBe(400);
    const metrics = await created.app.inject({
      method: 'GET',
      url: '/v1/admin/metrics?days=1',
      headers: auth('token-admin:admin'),
    });
    expect(metrics.json<{ totals: { logins: Record<string, number> } }>().totals.logins).toEqual({
      embedded_google_redirect_started: 2,
      embedded_google_redirect_succeeded: 1,
    });
  });

  it('registra un error del navegador sin pedir sesión y rechaza uno inválido', async () => {
    const send = (payload: object) =>
      created.app.inject({ method: 'POST', url: '/v1/events/client-error', payload });
    expect(
      (
        await send({
          message: 'x is not a function',
          stack: 'at foo (app.js:1:1)',
          path: '/es/crear/:id',
          source: 'window',
          locale: 'es',
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (await send({ message: '', path: '/', source: 'window', locale: 'es' })).statusCode,
    ).toBe(400);
  });
});

describe('aviso del libro impreso', () => {
  let created: Created;

  beforeAll(async () => {
    created = await createTestApp();
  });

  afterAll(async () => {
    await created.app.close();
  });

  beforeEach(async () => {
    for (const name of [COLLECTIONS.printWaitlist, COLLECTIONS.contactLimits]) {
      await db.recursiveDelete(db.collection(name));
    }
  });

  const post = (payload: Record<string, unknown>) =>
    created.app.inject({ method: 'POST', url: '/v1/print-waitlist', payload });

  it('guarda el correo una sola vez, sin mandar mails', async () => {
    const send = vi.spyOn(created.providers.email(), 'send');
    const first = await post({
      email: 'Laura@Example.com',
      locale: 'es',
      country: 'MX',
      page: '/es',
    });
    expect(first.statusCode).toBe(200);
    expect(first.json()).toEqual({ saved: true });
    await post({ email: 'laura@example.com', locale: 'es', country: 'MX', page: '/es/familias' });
    const saved = await db.collection(COLLECTIONS.printWaitlist).get();
    expect(saved.size).toBe(1);
    expect(saved.docs[0]?.data()).toMatchObject({
      email: 'laura@example.com',
      country: 'MX',
      page: '/es/familias',
      notifiedAt: null,
    });
    expect(send).not.toHaveBeenCalled();
  });

  it('un bot que llena el campo oculto no queda guardado', async () => {
    const res = await post({ email: 'bot@example.com', locale: 'es', website: 'http://spam' });
    expect(res.statusCode).toBe(200);
    expect((await db.collection(COLLECTIONS.printWaitlist).get()).size).toBe(0);
  });
});
