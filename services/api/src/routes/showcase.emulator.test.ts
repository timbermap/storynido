import {
  COLLECTIONS,
  SHOWCASE_MIN_BOOKS,
  showcaseFilePath,
  type ShowcaseBook,
} from '@storynido/shared';
import type { ProviderRegistry } from '@storynido/providers';
import { getFirestore } from 'firebase-admin/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { initFirebaseAdmin } from '../firebase';
import { auth, createTestApp } from '../test-helpers';

const db = getFirestore(initFirebaseAdmin('demo-storynido-test'));
const ADMIN = 'token-admin:admin';

type App = Awaited<ReturnType<typeof createTestApp>>['app'];

const book = (overrides: Partial<ShowcaseBook> = {}): ShowcaseBook => ({
  kind: 'book',
  storySlug: 'el-sonido-escondido',
  channel: 'professionals',
  locale: 'es',
  title: 'Abril y el sonido escondido',
  childName: 'Abril',
  age: 3,
  styleSlug: 'cuento-clasico',
  cover: 'tapa.webp',
  pages: [{ file: 'pagina-1.webp', text: 'Abril escucha.' }],
  panel: { score: 4, weakest: 'chico', verdict: 'compra', buy: 5, judges: {}, loved: [] },
  source: { report: 'pedidos-test', caseId: 'pro-sonido-3', run: 1, arm: null },
  eligible: true,
  reasons: [],
  status: 'pending',
  reviewedBy: null,
  reviewedAt: null,
  createdAt: new Date(),
  ...overrides,
});

describe('ejemplos de la mesa (DECISIONS 348)', () => {
  let app: App;
  let providers: ProviderRegistry;

  beforeAll(async () => {
    ({ app, providers } = await createTestApp());
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    for (const name of [COLLECTIONS.showcaseBooks, COLLECTIONS.auditLog]) {
      await db.recursiveDelete(db.collection(name));
    }
  });

  const setStatus = (id: string, status: string) =>
    app.inject({
      method: 'PUT',
      url: `/v1/admin/showcase/${id}/status`,
      headers: auth(ADMIN),
      payload: { status },
    });

  it('la sección queda cerrada hasta tener el mínimo aprobado en el idioma', async () => {
    for (let index = 0; index < SHOWCASE_MIN_BOOKS; index += 1) {
      await db.doc(`showcaseBooks/b${String(index)}`).set(book());
    }
    await db.doc('showcaseBooks/en').set(book({ locale: 'en', status: 'approved' }));
    const closed = await app.inject({ method: 'GET', url: '/v1/catalog/showcase?locale=es' });
    expect(closed.json()).toEqual({ open: false, books: [] });

    for (let index = 0; index < SHOWCASE_MIN_BOOKS; index += 1) {
      expect((await setStatus(`b${String(index)}`, 'approved')).statusCode).toBe(200);
    }
    const open = (await app.inject({ method: 'GET', url: '/v1/catalog/showcase?locale=es' })).json<{
      open: boolean;
      books: { id: string; cover: string }[];
    }>();
    expect(open.open).toBe(true);
    expect(open.books).toHaveLength(SHOWCASE_MIN_BOOKS);
    expect(open.books[0]?.cover).toBe('/v1/catalog/showcase/b0/tapa.webp');
    // Un idioma con un solo libro sigue cerrado.
    expect(
      (await app.inject({ method: 'GET', url: '/v1/catalog/showcase?locale=en' })).json(),
    ).toEqual({ open: false, books: [] });

    const audit = await db
      .collection(COLLECTIONS.auditLog)
      .where('action', '==', 'showcase.status')
      .get();
    expect(audit.size).toBe(SHOWCASE_MIN_BOOKS);
  });

  it('no deja aprobar un libro que no califica', async () => {
    await db
      .doc('showcaseBooks/flojo')
      .set(book({ eligible: false, reasons: ['nota de la mesa 3 (mínimo 4)'] }));
    const res = await setStatus('flojo', 'approved');
    expect(res.statusCode).toBe(400);
    expect((await db.doc('showcaseBooks/flojo').get()).get('status')).toBe('pending');
  });

  it('las imágenes solo se sirven aprobadas y de los archivos del libro', async () => {
    await db.doc('showcaseBooks/b1').set(book());
    await providers
      .storage()
      .upload(
        { bucket: 'assets', path: showcaseFilePath('b1', 'tapa.webp') },
        new Uint8Array([1, 2, 3]),
        'image/webp',
      );
    const image = () => app.inject({ method: 'GET', url: '/v1/catalog/showcase/b1/tapa.webp' });
    expect((await image()).statusCode).toBe(404);
    await setStatus('b1', 'approved');
    const served = await image();
    expect(served.statusCode).toBe(200);
    expect(served.headers['content-type']).toBe('image/webp');
    expect(
      (await app.inject({ method: 'GET', url: '/v1/catalog/showcase/b1/pagina-9.webp' }))
        .statusCode,
    ).toBe(404);
    await setStatus('b1', 'rejected');
    expect((await image()).statusCode).toBe(404);
  });

  it('el admin lista los libros y cuántos hay aprobados', async () => {
    await db.doc('showcaseBooks/b1').set(book({ status: 'approved', reviewedAt: new Date() }));
    await db.doc('showcaseBooks/b2').set(book());
    const res = await app.inject({
      method: 'GET',
      url: '/v1/admin/showcase',
      headers: auth(ADMIN),
    });
    expect(res.statusCode).toBe(200);
    const body = res.json<{ minBooks: number; approvedByLocale: object; books: unknown[] }>();
    expect(body.minBooks).toBe(SHOWCASE_MIN_BOOKS);
    expect(body.approvedByLocale).toEqual({ es: 1 });
    expect(body.books).toHaveLength(2);
    expect((await app.inject({ method: 'GET', url: '/v1/admin/showcase' })).statusCode).toBe(401);
  });

  it('las primeras páginas se ven por cuento, varias por cuento, sin abrir la sección (DECISIONS 405)', async () => {
    const preview = (overrides: Partial<ShowcaseBook> = {}) =>
      book({
        kind: 'preview',
        storySlug: 'mi-visita-al-dentista',
        pages: [1, 2, 3, 4].map((n) => ({
          file: `pagina-${String(n)}.webp`,
          text: `Página ${String(n)}`,
        })),
        totalPages: 10,
        anecdote: 'Pintó un sol en la pared',
        ...overrides,
      });
    await db
      .doc('showcaseBooks/vieja')
      .set(preview({ status: 'approved', reviewedAt: new Date(Date.now() - 60_000) }));
    await db.doc('showcaseBooks/nueva').set(preview());
    await db.doc('showcaseBooks/otra').set(preview({ storySlug: 'chau-panal' }));
    await db.doc('showcaseBooks/ingles').set(preview({ locale: 'en' }));
    await db.doc('showcaseBooks/pendiente').set(preview({ storySlug: 'hermano-mayor' }));
    // Un libro viejo sin tipo es un libro completo: sale entero en la ficha de su cuento.
    const legacy: Partial<ShowcaseBook> = book({ storySlug: 'te-quiero-siempre' });
    delete legacy.kind;
    await db.doc('showcaseBooks/sin-tipo').set(legacy);
    for (const id of ['nueva', 'otra', 'ingles', 'sin-tipo']) {
      expect((await setStatus(id, 'approved')).statusCode).toBe(200);
    }

    const res = await app.inject({ method: 'GET', url: '/v1/catalog/previews?locale=es' });
    expect(res.statusCode).toBe(200);
    const { previews } = res.json<{
      previews: {
        id: string;
        storySlug: string;
        totalPages: number;
        pages: unknown[];
        anecdote: string | null;
      }[];
    }>();
    // Las dos del dentista (la aprobada primero va primero), la de chau pañal y el libro completo
    // (sin tipo) en la ficha de su cuento (DECISIONS 406); nunca la pendiente ni la de otro idioma.
    expect(previews.map((item) => item.id)).toEqual(['vieja', 'nueva', 'otra', 'sin-tipo']);
    expect(previews.find((item) => item.id === 'sin-tipo')?.totalPages).toBe(
      previews.find((item) => item.id === 'sin-tipo')?.pages.length,
    );
    const dentista = previews.find((item) => item.id === 'nueva');
    expect(dentista?.totalPages).toBe(10);
    expect(dentista?.pages).toHaveLength(4);
    expect(dentista).toMatchObject({ anecdote: 'Pintó un sol en la pared' });

    // Las primeras páginas no cuentan para abrir «Así queda un libro real».
    expect(
      (await app.inject({ method: 'GET', url: '/v1/catalog/showcase?locale=es' })).json(),
    ).toEqual({ open: false, books: [] });
    const admin = (
      await app.inject({ method: 'GET', url: '/v1/admin/showcase', headers: auth(ADMIN) })
    ).json<{
      approvedByLocale: object;
      books: { id: string; kind: string; totalPages: number | null }[];
    }>();
    expect(admin.approvedByLocale).toEqual({ es: 1 });
    expect(admin.books.find((item) => item.id === 'sin-tipo')?.kind).toBe('book');
    expect(admin.books.find((item) => item.id === 'nueva')).toMatchObject({
      kind: 'preview',
      totalPages: 10,
    });

    // Las imágenes de unas primeras páginas aprobadas se sirven como las de un libro.
    await providers
      .storage()
      .upload(
        { bucket: 'assets', path: showcaseFilePath('nueva', 'pagina-4.webp') },
        new Uint8Array([1, 2, 3]),
        'image/webp',
      );
    expect(
      (await app.inject({ method: 'GET', url: '/v1/catalog/showcase/nueva/pagina-4.webp' }))
        .statusCode,
    ).toBe(200);
  });
});
