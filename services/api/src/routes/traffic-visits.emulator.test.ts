import { COLLECTIONS } from '@storynido/shared';
import { getFirestore } from 'firebase-admin/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { initFirebaseAdmin } from '../firebase';
import { auth, createTestApp } from '../test-helpers';

const db = getFirestore(initFirebaseAdmin('demo-storynido-test'));
const ADMIN = 'token-admin:admin:mfa';
const PERSON = {
  'user-agent':
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
  'accept-language': 'es-AR,es;q=0.9',
};

type App = Awaited<ReturnType<typeof createTestApp>>['app'];

describe('recorrido de cada visita (DECISIONS 395)', () => {
  let app: App;

  beforeAll(async () => {
    app = (await createTestApp({}, { ADMIN_MFA_REQUIRED: 'true' })).app;
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await db.recursiveDelete(db.collection(COLLECTIONS.trafficVisits));
    await db.recursiveDelete(db.collection(COLLECTIONS.trafficDaily));
  });

  const hit = (payload: Record<string, unknown>, headers = PERSON) =>
    app.inject({ method: 'POST', url: '/v1/events/traffic', headers, payload });

  it('anota la entrada y las páginas en orden; robots y tráfico propio no', async () => {
    const visit = 'abc123def456';
    await hit({
      path: '/',
      locale: 'es',
      entry: true,
      utmSource: 'instagram',
      country: 'MX',
      visit,
      visitStart: true,
    });
    await hit({ path: '/como-funciona', locale: 'es', country: 'MX', visit });
    await hit({ path: '/', locale: 'es', internal: true, visit: 'propio000000', visitStart: true });
    await hit(
      { path: '/', locale: 'es', visit: 'robot0000000', visitStart: true },
      { ...PERSON, 'user-agent': 'Googlebot/2.1' },
    );

    const day = new Date().toISOString().slice(0, 10);
    const res = await app.inject({
      method: 'GET',
      url: `/v1/admin/traffic/visits?day=${day}`,
      headers: auth(ADMIN),
    });
    expect(res.statusCode).toBe(200);
    const { visits } = res.json<{
      visits: { country: string; device: string; source: string; steps: { path: string }[] }[];
    }>();
    expect(visits).toHaveLength(1);
    expect(visits[0]).toMatchObject({ country: 'MX', device: 'mobile', source: 'instagram' });
    expect(visits[0]?.steps.map((step) => step.path)).toEqual(['/', '/como-funciona']);

    const single = await app.inject({
      method: 'GET',
      url: `/v1/admin/traffic?day=${day}`,
      headers: auth(ADMIN),
    });
    expect(single.json()).toMatchObject({ day, days: 1, totals: { views: 2, entries: 1 } });
  });
});
