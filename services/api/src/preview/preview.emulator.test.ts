/**
 * Vista previa de punta a punta con emuladores (Firestore), storage local e IA simulada:
 * generación, cuotas, presupuesto, regeneraciones, edición moderada y configuración de IA.
 */
import type { EmailNotifier } from '@storynido/emails';
import {
  MOCK_UNSAFE_MARKER,
  signMockPaymentWebhook,
  type MockEmailProvider,
  type ProviderRegistry,
} from '@storynido/providers';
import {
  countWords,
  TOUCH_FREE_REWRITE,
  utcDay,
  type CharacterTraits,
  type CountryConfig,
  type EmailMessage,
  type IllustrationStyle,
  type Lesson,
  type PriceSnapshot,
  type PublicOrder,
  type PublicPreview,
  type Story,
} from '@storynido/shared';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { InMemoryCatalog } from '../catalog';
import { RecordingConversions } from '../checkout/conversions';
import { AppError } from '../errors';
import { RecordingPublisher } from '../orders/events';
import { initFirebaseAdmin } from '../firebase';
import { auth, createTestApp } from '../test-helpers';

const db = getFirestore(initFirebaseAdmin('demo-storynido-test'));
const t = (es: string) => ({ es, en: `${es} (en)`, pt: `${es} (pt)` });
const now = new Date();

const story: Story = {
  slug: 'aventura-espacial',
  coverTitleOverlay: false,
  coverInk: 'dark',
  coverLayout: 'A',
  active: true,
  order: 1,
  ageMin: 3,
  ageMax: 8,
  tags: [],
  pageCount: 4,
  title: t('La gran aventura espacial'),
  summary: t('Resumen'),
  excerpt: t('Fragmento'),
  coverImage: '/samples/aventura-espacial.webp',
  samplePages: [],
  textPromptTemplate: 'Cuento de {{pageCount}} páginas para {{childName}}. Enseñanzas: {{lessons}}',
  imagePromptTemplate: 'Scene: {{scene}}. Character: {{character}}. Style: {{style}}.',
  lengths: ['mini', 'short', 'classic', 'epic'],
  textDensities: ['visual', 'balanced', 'rich'],
  readingLevels: ['beginner', 'developing', 'advanced'],
  contentTypes: ['story', 'coloring', 'story_activities'],
  channels: ['families'],
  collectionIds: [],
  personalization: { photo: true, avatar: true, memories: true, lessons: true },
  createdAt: now,
  updatedAt: now,
};

const style: IllustrationStyle = {
  slug: 'acuarela',
  active: true,
  order: 1,
  name: t('Acuarela'),
  promptModifier: 'soft watercolor',
  sampleImage: null,
  contentTypes: ['story', 'story_activities'],
  createdAt: now,
  updatedAt: now,
};

const lineArt: IllustrationStyle = {
  ...style,
  slug: 'para-colorear',
  order: 9,
  name: t('Para colorear'),
  promptModifier: 'coloring book line art',
  contentTypes: ['coloring'],
};

const lesson: Lesson = {
  slug: 'compartir',
  active: true,
  order: 1,
  group: 'values',
  ageMin: 2,
  ageMax: 10,
  name: t('Compartir'),
  headline: t('Compartir'),
  description: t('Compartir'),
  promptGuidance: 'Descubre que compartir multiplica la diversión.',
  sensitive: false,
  createdAt: now,
  updatedAt: now,
};

type App = Awaited<ReturnType<typeof createTestApp>>['app'];

const UID = 'ana';
const TOKEN = `token-${UID}`;

async function seedBook(
  providers: ProviderRegistry,
  bookId: string,
  overrides: Record<string, unknown> = {},
) {
  const portrait = await sharp({
    create: { width: 256, height: 256, channels: 3, background: '#c9a27e' },
  })
    .jpeg()
    .toBuffer();
  const processedPath = `${UID}/${bookId}/photo-1/portrait.jpg`;
  await providers
    .storage()
    .upload({ bucket: 'photos', path: processedPath }, new Uint8Array(portrait), 'image/jpeg');
  await db.doc(`photos/${bookId}-photo`).set({
    ownerUid: UID,
    bookId,
    childId: `${bookId}-child`,
    status: 'valid',
    processedPath,
  });
  await db.doc(`children/${bookId}-child`).set({
    ownerUid: UID,
    name: 'Martina',
    age: 5,
    pronouns: 'she',
    likes: ['dinosaurios'],
    petName: null,
    bestFriendName: null,
  });
  await db.doc(`books/${bookId}`).set({
    ownerUid: UID,
    status: 'draft',
    childId: `${bookId}-child`,
    storyId: 'aventura-espacial',
    styleId: 'acuarela',
    lessonIds: ['compartir'],
    customLesson: null,
    language: 'es',
    dedication: null,
    wizardStep: 5,
    photoIds: [`${bookId}-photo`],
    preview: null,
    regenerationsUsed: 0,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });
}

async function setAiConfig(values: Record<string, unknown>) {
  await db.doc('aiConfig/global').set(
    {
      textProvider: 'mock',
      textModel: 'mock-text',
      imageProvider: 'mock',
      imageModel: 'mock-image',
      maxRegenerationsPerBook: 1,
      maxPreviewsPerUserPerDay: 5,
      dailyBudgetUsd: 5,
      budgetAlertPercent: 80,
      updatedAt: now,
      updatedBy: 'test',
      ...values,
    },
    { merge: false },
  );
}

describe('vista previa', () => {
  let app: App;
  let providers: ProviderRegistry;

  beforeAll(async () => {
    const created = await createTestApp({
      catalog: new InMemoryCatalog({
        stories: [story],
        styles: [style, lineArt],
        lessons: [lesson],
      }),
      // Cloud Scheduler: solo este token llama a la fila.
      jobCaller: { verify: (token) => Promise.resolve(token === 'job-ok') },
    });
    app = created.app;
    providers = created.providers;
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    for (const name of [
      'photos',
      'books',
      'children',
      'aiUsage',
      'aiBudget',
      'aiConfig',
      'previewQuota',
      'auditLog',
      'generationTimings',
    ]) {
      const docs = await db.collection(name).listDocuments();
      await Promise.all(docs.map((doc) => doc.delete()));
    }
    await setAiConfig({});
  });

  const generate = (bookId: string, token = TOKEN) =>
    app.inject({ method: 'POST', url: `/v1/books/${bookId}/preview`, headers: auth(token) });
  const approve = (bookId: string, token = TOKEN) =>
    app.inject({
      method: 'POST',
      url: `/v1/books/${bookId}/preview/character/approve`,
      headers: auth(token),
    });
  /** Muestra completa: etapa 1 (texto + personaje) y aprobación (portada + páginas). */
  const generateAndApprove = async (bookId: string) => {
    await generate(bookId);
    return approve(bookId);
  };

  it('etapa 1: texto completo y lámina del personaje, sin portada ni páginas ilustradas', async () => {
    await seedBook(providers, 'book-1');
    const res = await generate('book-1');
    expect(res.statusCode).toBe(200);
    const body = res.json<PublicPreview>();
    expect(body.status).toBe('preview_ready');
    expect(body.preview?.stage).toBe('character');
    expect(body.preview?.coverUrl).toBeNull();
    expect(body.preview?.character?.imageUrl).toContain('-preview.webp');
    expect(body.preview?.character?.approved).toBe(false);
    // Recién generada, la muestra no está desactualizada (los rasgos aún no están confirmados).
    expect(body.preview?.stale).toBe(false);
    // El visor recibe todas las páginas del cuento, todavía sin ilustrar.
    expect(body.preview?.pages).toHaveLength(4);
    expect(body.preview?.pages.every((page) => page.imageUrl === null)).toBe(true);
    // Rasgos estimados de la foto, con pelo y piel fijados por defecto.
    expect(body.preview?.character?.mustKeep).toEqual(['hair', 'skinTone']);

    // La enseñanza llega a la historia (el mock la nombra en la página 2).
    expect(body.preview?.pages[1]?.text).toContain('Compartir');

    // La ficha y los rasgos quedan guardados en la foto (se borran con ella).
    const photo = await db.doc('photos/book-1-photo').get();
    expect(photo.get('characterSheet.hair')).toBeTruthy();
    expect(photo.get('characterTraits.hairType')).toBeTruthy();

    // Solo 1 imagen en esta etapa.
    const usage = await db.collection('aiUsage').where('bookId', '==', 'book-1').get();
    expect(usage.docs.filter((doc) => doc.get('kind') === 'illustration')).toHaveLength(1);
  });

  it('oficio del texto: reescribe con la lista de problemas, corrige la ortografía y escribe las escenas del texto final', async () => {
    const text = providers.ai().text;
    const original = text.generateStory.bind(text);
    // Una moraleja explícita: el control determinista la detecta y pide una reescritura.
    vi.spyOn(text, 'generateStory').mockImplementation(async (request) => {
      const story = await original(request);
      return {
        ...story,
        pages: story.pages.map((page, index) =>
          index === story.pages.length - 1
            ? { ...page, text: `${page.text} Y aprendió que compartir es lo mejor.` }
            : page,
        ),
      };
    });
    const review = vi.spyOn(text, 'reviewStory');
    const proofread = vi.spyOn(text, 'proofreadStory');
    vi.spyOn(text, 'describeScenes').mockImplementation((request) =>
      Promise.resolve({
        prompts: request.pages.map((_, index) => `final brief ${String(index + 1)}`),
        usage: { provider: 'mock', model: 'mock-text', costUsdMicros: 0 },
      }),
    );
    await seedBook(providers, 'book-1');
    const res = await generate('book-1');
    expect(res.statusCode).toBe(200);

    const rewrite = review.mock.calls.find((call) => call[2]?.issues?.length);
    expect(rewrite?.[2]?.issues?.join('\n')).toContain('«aprendio que»');
    expect(proofread).toHaveBeenCalledTimes(1);
    const pages = (await db.doc('books/book-1').get()).get('preview.pages') as {
      illustrationPrompt: string;
    }[];
    expect(pages.map((page) => page.illustrationPrompt)).toEqual([
      'final brief 1',
      'final brief 2',
      'final brief 3',
      'final brief 4',
    ]);
    const codes = (await db.collection('books/book-1/qaEvents').get()).docs.map(
      (doc) => doc.get('code') as string,
    );
    expect(codes).toContain('story_craft');
    vi.restoreAllMocks();
  });

  it('la lámina va en 1K; la portada y las páginas aprobadas, en 2K (pueden ir a imprenta)', async () => {
    await seedBook(providers, 'book-1');
    const paint = vi.spyOn(providers.ai().image, 'generateIllustration');
    await generate('book-1');
    expect(paint.mock.calls.map(([request]) => request.resolution ?? '1K')).toEqual(['1K']);
    await approve('book-1');
    expect(paint.mock.calls.slice(1).map(([request]) => request.resolution)).toEqual([
      '2K',
      '2K',
      '2K',
    ]);
    paint.mockRestore();
  });

  it('con un acompañante que se repite, su lámina es la segunda referencia de cada ilustración', async () => {
    await seedBook(providers, 'book-1');
    // El planificador simulado elige a la mascota como acompañante.
    await db.doc('children/book-1-child').update({ petName: 'Toby' });
    const paint = vi.spyOn(providers.ai().image, 'generateIllustration');
    await generate('book-1');
    expect((await approve('book-1')).statusCode).toBe(200);
    const [companionSheet, ...illustrated] = paint.mock.calls.slice(1).map(([request]) => request);
    expect(companionSheet?.prompt).toContain('Character reference sheet of Toby');
    expect(companionSheet?.references).toHaveLength(1);
    expect(illustrated).toHaveLength(3);
    for (const request of illustrated) {
      expect(request.references).toHaveLength(2);
      expect(request.prompt).toContain('Recurring companion Toby');
    }
    const book = await db.doc('books/book-1').get();
    expect(book.get('preview.companion.name')).toBe('Toby');
    const path = book.get('preview.companion.imagePath') as string;
    expect(await providers.storage().exists({ bucket: 'assets', path })).toBe(true);
    paint.mockRestore();
  });

  it('la persona del elenco que más se repite tiene su lámina si aparece en las páginas de la muestra', async () => {
    vi.restoreAllMocks();
    const text = providers.ai().text;
    const plan = text.planStory.bind(text);
    vi.spyOn(text, 'planStory').mockImplementation(async (request) => {
      const result = await plan(request);
      return {
        ...result,
        cast: [{ role: 'the teacher', gender: 'male', look: 'tall, grey beard' }],
        scenes: result.scenes.map((scene) => ({
          ...scene,
          mustBeVisible: scene.pageIndex <= 1 ? [...scene.mustBeVisible, 'the male teacher'] : [],
        })),
      };
    });
    await seedBook(providers, 'book-1');
    const paint = vi.spyOn(providers.ai().image, 'generateIllustration');
    const review = vi.spyOn(text, 'reviewPage');
    await generate('book-1');
    expect((await approve('book-1')).statusCode).toBe(200);
    // La portada y las páginas se pintan en paralelo: se buscan por su escena.
    const [castSheet, ...rest] = paint.mock.calls.slice(1).map(([request]) => request);
    expect(castSheet?.prompt).toContain('Character reference sheet of the teacher');
    const cover = rest.find((request) => request.prompt.includes('Book cover'));
    const pages = rest.filter((request) => request !== cover);
    // La tapa lleva la lámina del secundario como referencia opcional (DECISIONS 387).
    expect(cover?.references).toHaveLength(2);
    expect(cover?.prompt).toContain('If the teacher appears on the cover');
    expect(pages).toHaveLength(2);
    for (const request of pages) {
      expect(request.references).toHaveLength(2);
      expect(request.prompt).toContain('the teacher looks exactly like the last reference image');
    }
    const book = await db.doc('books/book-1').get();
    expect(book.get('preview.castSheet.role')).toBe('the teacher');
    // Sin la bandera, la muestra no se revisa (es el pedido el que revisa cada página).
    expect(review).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it('con reviewPreviews, revisa la portada y las páginas de la muestra y repara la que lo pide', async () => {
    vi.restoreAllMocks();
    await setAiConfig({ reviewPreviews: true });
    await seedBook(providers, 'book-1');
    const text = providers.ai().text;
    const original = text.reviewPage.bind(text);
    const review = vi.spyOn(text, 'reviewPage').mockImplementation(async (request) => {
      const result = await original(request);
      return request.pageIndex === 1
        ? {
            ...result,
            status: 'repair',
            repairTarget: 'illustration_only',
            continuityChecks: [
              { trait: 'glasses', expected: 'present', observed: 'absent', confidence: 'high' },
            ],
          }
        : result;
    });
    await generate('book-1');
    const paint = vi.spyOn(providers.ai().image, 'generateIllustration');
    expect((await approve('book-1')).statusCode).toBe(200);
    expect(review).toHaveBeenCalledTimes(3);
    // Portada + 2 páginas + 1 reparación.
    expect(paint).toHaveBeenCalledTimes(4);
    expect(paint.mock.calls[3]?.[0].prompt).toContain('Make sure that: glasses present');
    const codes = (await db.collection('books/book-1/qaEvents').get()).docs.map(
      (doc) => doc.get('code') as string,
    );
    expect(codes).toContain('page_repair');
    vi.restoreAllMocks();
  });

  it('un libro pagado muestra la portada y las páginas limpias, sin marca de agua', async () => {
    await seedBook(providers, 'book-1');
    await generate('book-1');
    await approve('book-1');
    await db.doc('books/book-1').update({ status: 'ordered' });
    const res = await app.inject({
      method: 'GET',
      url: '/v1/books/book-1/preview',
      headers: auth(TOKEN),
    });
    const body = res.json<PublicPreview>();
    expect(body.preview?.coverUrl).toContain('.webp');
    expect(body.preview?.coverUrl).not.toContain('-preview.webp');
    const pages = body.preview?.pages.filter((page) => page.imageUrl) ?? [];
    expect(pages).toHaveLength(2);
    for (const page of pages) expect(page.imageUrl).not.toContain('-preview.webp');
  });

  it('aprobar al personaje ilustra la portada y 2 páginas con marca de agua, y registra el uso', async () => {
    await seedBook(providers, 'book-1');
    await generate('book-1');
    const res = await approve('book-1');
    expect(res.statusCode).toBe(200);
    const body = res.json<PublicPreview>();
    expect(body.preview?.stage).toBe('complete');
    expect(body.preview?.coverUrl).toContain('-preview.webp');
    expect(body.preview?.character?.approved).toBe(true);
    expect(body.preview?.pages.filter((page) => page.imageUrl)).toHaveLength(2);
    expect(body.preview?.stale).toBe(false);
    // Volver a aprobar no ilustra de nuevo.
    expect((await approve('book-1')).statusCode).toBe(409);

    const usage = await db.collection('aiUsage').where('bookId', '==', 'book-1').get();
    const kinds = new Set(usage.docs.map((doc) => doc.get('kind') as string));
    expect([...kinds].sort()).toEqual([
      'character',
      'illustration',
      'moderation',
      'review',
      'story',
    ]);
    expect((await db.doc(`aiBudget/${utcDay()}`).get()).get('calls')).toBe(usage.size);

    // Las versiones limpias existen pero el cliente solo recibe las de marca de agua.
    const book = await db.doc('books/book-1').get();
    const cleanPath = book.get('preview.cover.imagePath') as string;
    expect(await providers.storage().exists({ bucket: 'assets', path: cleanPath })).toBe(true);
    expect(JSON.stringify(body)).not.toContain(cleanPath);
    // Los rasgos aprobados quedan en el libro y hay un registro de calidad sin datos del niño.
    expect(book.get('characterTraits.hairType')).toBeTruthy();
    const qa = await db.collection('books/book-1/qaEvents').get();
    expect(qa.docs.map((doc) => doc.get('code') as string)).toContain('character_approved');
  });

  it('registra cuánto tarda cada generación y publica la mediana (con pocas, el valor de partida)', async () => {
    const times = async () =>
      (await app.inject({ method: 'GET', url: '/v1/generation-times' })).json<{
        times: Record<string, { typicalSeconds: number; slowSeconds: number; samples: number }>;
      }>().times;
    expect((await times()).illustrate).toEqual({ typicalSeconds: 55, slowSeconds: 75, samples: 0 });
    for (const seconds of [40, 50, 60, 70, 300]) {
      await app.deps.previews.timings.record('illustrate', seconds * 1000);
    }
    // Menos de un segundo no es una generación real: no cuenta.
    await app.deps.previews.timings.record('illustrate', 200);
    const doc = await db.doc('generationTimings/illustrate').get();
    expect(doc.get('samples')).toEqual([40, 50, 60, 70, 300]);
    expect((await times()).illustrate).toEqual({
      typicalSeconds: 60,
      slowSeconds: 116,
      samples: 5,
    });
    expect((await times()).book?.samples).toBe(0);
  });

  it('no aprueba una muestra desactualizada (los rasgos no se confirman para otra foto)', async () => {
    await seedBook(providers, 'book-1');
    await generate('book-1');
    await db.doc('books/book-1').update({ styleId: 'otro-estilo' });
    expect((await approve('book-1')).statusCode).toBe(409);
    expect((await db.doc('books/book-1').get()).get('characterTraits')).toBeUndefined();
  });

  it('el usuario borra su borrador con la muestra y sus imágenes; con pedido, no', async () => {
    await seedBook(providers, 'book-1');
    await generateAndApprove('book-1');
    const preview = (await db.doc('books/book-1').get()).get('preview') as {
      cover: { imagePath: string };
    };
    const del = (bookId: string, token = TOKEN) =>
      app.inject({ method: 'DELETE', url: `/v1/books/${bookId}`, headers: auth(token) });
    // De otro usuario: no existe.
    expect((await del('book-1', 'token-otro')).statusCode).toBe(404);
    // Con un pedido activo, no se borra.
    await db.doc('orders/o-1').set({ bookId: 'book-1', status: 'pending_payment' });
    expect((await del('book-1')).statusCode).toBe(409);
    await db.doc('orders/o-1').update({ status: 'cancelled' });
    expect((await del('book-1')).statusCode).toBe(200);
    expect((await db.doc('books/book-1').get()).exists).toBe(false);
    expect(
      await providers.storage().exists({ bucket: 'assets', path: preview.cover.imagePath }),
    ).toBe(false);
    await db.doc('orders/o-1').delete();
    // Su foto propia también se borra (archivo y datos).
    expect((await db.doc('photos/book-1-photo').get()).exists).toBe(false);
    expect(
      await providers
        .storage()
        .exists({ bucket: 'photos', path: `${UID}/book-1/photo-1/portrait.jpg` }),
    ).toBe(false);
  });

  it('descartar un borrador no borra la foto que otro cuento sigue usando (personaje reutilizado)', async () => {
    await seedBook(providers, 'book-1');
    await seedBook(providers, 'book-2');
    // book-2 reutilizó al personaje: usa la foto subida en book-1.
    await db.doc('books/book-2').update({ photoIds: ['book-1-photo'] });
    const del = await app.inject({
      method: 'DELETE',
      url: '/v1/books/book-1',
      headers: auth(TOKEN),
    });
    expect(del.statusCode).toBe(200);
    expect((await db.doc('books/book-1').get()).exists).toBe(false);
    expect((await db.doc('photos/book-1-photo').get()).exists).toBe(true);
  });

  it('con una sesión anónima no se genera la muestra: crear pide cuenta', async () => {
    await seedBook(providers, 'book-1');
    const blocked = await generate('book-1', `${TOKEN}:anonymous`);
    expect(blocked.statusCode).toBe(403);
    expect(blocked.json<{ error: { code: string } }>().error.code).toBe('account_required');
    expect((await db.doc('books/book-1').get()).get('preview')).toBeFalsy();
  });

  it('corregir rasgos vuelve a dibujar la lámina, cuenta como regeneración y queda en el libro', async () => {
    await seedBook(providers, 'book-1');
    const first = (await generate('book-1')).json<PublicPreview>();
    const traits = { ...first.preview?.character?.traits, glasses: true, distinctive: 'pecas' };
    const res = await app.inject({
      method: 'PUT',
      url: '/v1/books/book-1/preview/character',
      headers: auth(TOKEN),
      payload: { traits, mustKeep: ['glasses', 'hair'] },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json<PublicPreview>();
    expect(body.preview?.stage).toBe('character');
    expect(body.preview?.character?.imageUrl).not.toBe(first.preview?.character?.imageUrl);
    expect(body.preview?.character?.traits.glasses).toBe(true);
    expect(body.preview?.character?.mustKeep).toEqual(['glasses', 'hair']);
    expect(body.regenerationsLeft).toBe(0);
    expect(body.preview?.stale).toBe(false);
    expect((await db.doc('books/book-1').get()).get('mustKeep')).toEqual(['glasses', 'hair']);

    // Un rasgo distintivo no apto se rechaza.
    const unsafe = await app.inject({
      method: 'PUT',
      url: '/v1/books/book-1/preview/character',
      headers: auth(TOKEN),
      payload: { traits: { ...traits, distinctive: MOCK_UNSAFE_MARKER }, mustKeep: [] },
    });
    expect(unsafe.statusCode).toBe(422);
    // Aprobar después de corregir funciona.
    expect((await approve('book-1')).statusCode).toBe(200);
  });

  it('la extensión y la cantidad de texto son independientes (28 páginas, visual o más lectura)', async () => {
    await seedBook(providers, 'book-visual', { length: 'classic', textDensity: 'visual' });
    await seedBook(providers, 'book-rich', { length: 'classic', textDensity: 'rich' });
    const visual = (await generateAndApprove('book-visual')).json<PublicPreview>();
    const rich = (await generateAndApprove('book-rich')).json<PublicPreview>();
    expect(visual.preview?.totalPages).toBe(28);
    expect(rich.preview?.totalPages).toBe(28);
    const words = (text: string) => countWords(text);
    // 5 años (franja 5-6): «muy visual» baja a la de 3-4 y «más lectura» sube a la de 7-8.
    for (const page of visual.preview?.pages ?? []) {
      expect(words(page.text)).toBeGreaterThanOrEqual(10);
      expect(words(page.text)).toBeLessThanOrEqual(25);
    }
    for (const page of rich.preview?.pages ?? []) {
      expect(words(page.text)).toBeGreaterThanOrEqual(40);
      expect(words(page.text)).toBeLessThanOrEqual(70);
    }
    // La letra de la edad (Quicksand en mayúsculas) con el tamaño de la cantidad de texto.
    expect(visual.preview?.typography).toEqual({
      font: 'quicksand',
      minPt: 22,
      maxPt: 26,
      uppercase: true,
    });
    expect(rich.preview?.typography).toMatchObject({ font: 'quicksand', maxPt: 17 });
    // El cuento completo tiene las páginas narrativas de la extensión (28 - 2 fijas).
    const book = await db.doc('books/book-rich').get();
    expect((book.get('preview.pages') as unknown[]).length).toBe(26);
  });

  it('español: «vos» si la cuenta es de Argentina o Uruguay, «tú» en el resto', async () => {
    const write = vi.spyOn(providers.ai().text, 'generateStory');
    await seedBook(providers, 'book-1');
    await db.doc(`users/${UID}`).set({ country: 'AR' }, { merge: true });
    await generate('book-1');
    expect(write.mock.calls.at(-1)?.[0].prompt).toContain('español rioplatense (usa "vos"');
    expect(write.mock.calls.at(-1)?.[0].spanishVoice).toBe('vos');
    await db.doc(`users/${UID}`).set({ country: 'MX' }, { merge: true });
    await seedBook(providers, 'book-2');
    await generate('book-2');
    expect(write.mock.calls.at(-1)?.[0].prompt).toContain('usa "tú", nunca "vos"');
    await db.doc(`users/${UID}`).delete();
    write.mockRestore();
  });

  it('una página que pasa el tope de la edad se reescribe, no solo se avisa', async () => {
    const text = providers.ai().text;
    const original = text.generateStory.bind(text);
    const write = vi.spyOn(text, 'generateStory').mockImplementation(async (request) => {
      const story = await original(request);
      const first = story.pages[0];
      if (first) first.text = `${first.text} ${'muy muy largo '.repeat(40)}`;
      return story;
    });
    const rewrite = vi.spyOn(text, 'rewritePage');
    await seedBook(providers, 'book-1', { length: 'short', textDensity: 'balanced' });
    expect((await generate('book-1')).statusCode).toBe(200);
    expect(rewrite).toHaveBeenCalled();
    expect(rewrite.mock.calls[0]?.[0]).toMatchObject({ pageIndex: 0, words: { min: 18, max: 32 } });
    const pages = (await db.doc('books/book-1').get()).get('preview.pages') as { text: string }[];
    // 5 años: tope de 38 palabras.
    expect(countWords(pages[0]?.text ?? '')).toBeLessThanOrEqual(38);
    expect((await db.doc('books/book-1').get()).get('preview.words')).toEqual({
      min: 18,
      max: 32,
      cap: 38,
    });
    const qa = await db.collection('books/book-1/qaEvents').get();
    expect(qa.docs.map((doc) => String(doc.get('code')))).toContain('length_rewritten');
    write.mockRestore();
    rewrite.mockRestore();
  });

  it('el contacto que la pasada general no saca se reescribe en esa página (golden set, 25 nov)', async () => {
    const text = providers.ai().text;
    const original = text.generateStory.bind(text);
    const touch = 'La dentista le pone la mano en el hombro.';
    const write = vi.spyOn(text, 'generateStory').mockImplementation(async (request) => {
      const story = await original(request);
      const second = story.pages[1];
      if (second) second.text = touch;
      return story;
    });
    const reviewOriginal = text.reviewStory.bind(text);
    const review = vi
      .spyOn(text, 'reviewStory')
      .mockImplementation(async (draft, request, extra) => {
        const reviewed = await reviewOriginal(draft, request, extra);
        // La pasada general deja el contacto igual, como pasó con el dentista.
        return {
          ...reviewed,
          pages: reviewed.pages.map((page, index) =>
            index === 1 ? { ...page, text: touch } : page,
          ),
        };
      });
    const rewrite = vi.spyOn(text, 'rewritePage').mockResolvedValue({
      text: 'La dentista le muestra el espejito.',
      usage: { provider: 'mock', model: 'mock', costUsdMicros: 0 },
    });
    await seedBook(providers, 'book-1');
    expect((await generate('book-1')).statusCode).toBe(200);
    const call = rewrite.mock.calls.find(([request]) => request.avoid === TOUCH_FREE_REWRITE);
    expect(call?.[0].pageIndex).toBe(1);
    const pages = (await db.doc('books/book-1').get()).get('preview.pages') as { text: string }[];
    expect(pages[1]?.text).toBe('La dentista le muestra el espejito.');
    write.mockRestore();
    review.mockRestore();
    rewrite.mockRestore();
  });

  it('un libro anterior (sin extensión) conserva las páginas de su historia', async () => {
    await seedBook(providers, 'book-1');
    const res = (await generate('book-1')).json<PublicPreview>();
    expect(res.preview?.totalPages).toBe(story.pageCount);
  });

  it('un libro para colorear usa el estilo de contornos aunque el borrador tenga otro', async () => {
    await seedBook(providers, 'book-1', { length: 'mini', contentType: 'coloring' });
    expect((await generate('book-1')).statusCode).toBe(200);
    expect((await db.doc('books/book-1').get()).get('preview.styleId')).toBe('para-colorear');
  });

  it('cambiar la densidad o el nivel deja la muestra desactualizada', async () => {
    await seedBook(providers, 'book-1', { length: 'short', textDensity: 'balanced' });
    await generate('book-1');
    await db.doc('books/book-1').update({ readingLevel: 'advanced' });
    const res = await app.inject({
      method: 'GET',
      url: '/v1/books/book-1/preview',
      headers: auth(TOKEN),
    });
    expect(res.json<PublicPreview>().preview?.stale).toBe(true);
  });

  it('otra persona no puede ver ni generar la vista previa', async () => {
    await seedBook(providers, 'book-1');
    expect((await generate('book-1', 'token-otro')).statusCode).toBe(404);
    const res = await app.inject({
      method: 'GET',
      url: '/v1/books/book-1/preview',
      headers: auth('token-otro'),
    });
    expect(res.statusCode).toBe(404);
  });

  it('respeta la cuota diaria de vistas previas por usuario', async () => {
    await setAiConfig({ maxPreviewsPerUserPerDay: 1 });
    await seedBook(providers, 'book-1');
    await seedBook(providers, 'book-2');
    expect((await generate('book-1')).statusCode).toBe(200);
    const second = await generate('book-2');
    expect(second.statusCode).toBe(429);
    expect(second.json<{ error: { code: string } }>().error.code).toBe('limit_reached');
  });

  it('muestras por libro: ir y volver no gasta; dos por libro y el doble con compras (DECISIONS 284)', async () => {
    await setAiConfig({ maxPreviewsPerUserPerDay: 20, maxPreviewsPerUserPerWeek: 50 });
    await seedBook(providers, 'book-1');
    const paint = vi.spyOn(providers.ai().image, 'generateIllustration');
    expect((await generate('book-1')).statusCode).toBe(200);
    const drawn = paint.mock.calls.length;
    // Sin cambios: devuelve la misma muestra, sin dibujar ni contar.
    expect((await generate('book-1')).statusCode).toBe(200);
    expect(paint.mock.calls.length).toBe(drawn);
    paint.mockRestore();
    // Cambia una elección: la segunda muestra sí se crea.
    await db.doc('books/book-1').update({ language: 'en' });
    expect((await generate('book-1')).statusCode).toBe(200);
    // La tercera ya no.
    await db.doc('books/book-1').update({ language: 'pt' });
    const third = await generate('book-1');
    expect(third.statusCode).toBe(429);
    expect(third.json<{ error: { code: string } }>().error.code).toBe('limit_reached_book');
    // Quien ya compró tiene el doble.
    await db.doc('orders/order-1').set({ ownerUid: UID, status: 'delivered' });
    try {
      expect((await generate('book-1')).statusCode).toBe(200);
    } finally {
      await db.doc('orders/order-1').delete();
    }
  });

  it('ajustar el parecido edita la lámina actual, suma las notas y las lleva a las páginas', async () => {
    await setAiConfig({ maxPreviewsPerUserPerDay: 10, maxRegenerationsPerBook: 5 });
    await seedBook(providers, 'book-1');
    const first = (await generate('book-1')).json<PublicPreview>();
    const paint = vi.spyOn(providers.ai().image, 'generateIllustration');
    const adjust = (note: string) =>
      app.inject({
        method: 'PUT',
        url: '/v1/books/book-1/preview/character',
        headers: auth(TOKEN),
        payload: { traits: first.preview?.character?.traits, mustKeep: [], note },
      });
    expect((await adjust('sin anteojos')).statusCode).toBe(200);
    expect((await adjust('saca la mano de la cara')).statusCode).toBe(200);
    const last = paint.mock.calls.at(-1)?.[0];
    expect(last?.editOf?.bytes.length).toBeGreaterThan(0);
    expect(last?.correction).toBe('sin anteojos; saca la mano de la cara');
    // La lámina no lleva las reglas de página (tercio para el texto).
    expect(last?.prompt).not.toContain('the text is printed over one third');
    // Aprobado: las páginas usan solo la lámina (sin la foto cruda) y la nota sigue.
    paint.mockClear();
    const approved = await app.inject({
      method: 'POST',
      url: '/v1/books/book-1/preview/character/approve',
      headers: auth(TOKEN),
    });
    expect(approved.statusCode).toBe(200);
    expect(paint.mock.calls.length).toBeGreaterThan(0);
    for (const [request] of paint.mock.calls.filter(([r]) => r.resolution === '2K')) {
      if (request.character.description.startsWith('Martina')) {
        expect(request.character.photo).toBeNull();
        expect(request.correction).toBe('sin anteojos; saca la mano de la cara');
      }
    }
    // Y queda en el personaje para su próximo cuento con esa foto.
    const child = (await db.doc('children/book-1-child').get()).data() as {
      correctedTraits?: { note?: string };
    };
    expect(child.correctedTraits?.note).toBe('sin anteojos; saca la mano de la cara');
    paint.mockRestore();
  });

  it('control de parecido: si la lámina no se parece o no tiene la edad, se redibuja una vez con lo que falta', async () => {
    await seedBook(providers, 'book-1');
    const check = vi
      .spyOn(providers.ai().image, 'checkLikeness')
      .mockResolvedValueOnce({ score: 2, apparentAge: 30, glasses: false, fix: 'rounder face' })
      .mockResolvedValueOnce({ score: 4, apparentAge: 5, glasses: false, fix: '' });
    const paint = vi.spyOn(providers.ai().image, 'generateIllustration');
    expect((await generate('book-1')).statusCode).toBe(200);
    expect(check).toHaveBeenCalledTimes(2);
    expect(check.mock.calls[0]?.[0].age).toBe(5);
    const retry = paint.mock.calls[1]?.[0];
    expect(retry?.correction).toContain('rounder face');
    expect(retry?.correction).toContain('look 5 years old');
    check.mockRestore();
    paint.mockRestore();
  });

  it('respeta el tope semanal con un aviso propio', async () => {
    await setAiConfig({ maxPreviewsPerUserPerDay: 5, maxPreviewsPerUserPerWeek: 1 });
    await seedBook(providers, 'book-1');
    await seedBook(providers, 'book-2');
    expect((await generate('book-1')).statusCode).toBe(200);
    const second = await generate('book-2');
    expect(second.statusCode).toBe(429);
    expect(second.json<{ error: { code: string } }>().error.code).toBe('limit_reached_week');
  });

  it('ajustar el parecido cuenta para el tope del día y manda la nota al dibujo', async () => {
    await setAiConfig({ maxPreviewsPerUserPerDay: 2, maxRegenerationsPerBook: 3 });
    await seedBook(providers, 'book-1');
    await seedBook(providers, 'book-2');
    const first = (await generate('book-1')).json<PublicPreview>();
    const paint = vi.spyOn(providers.ai().image, 'generateIllustration');
    const adjust = () =>
      app.inject({
        method: 'PUT',
        url: '/v1/books/book-1/preview/character',
        headers: auth(TOKEN),
        payload: {
          traits: first.preview?.character?.traits,
          mustKeep: [],
          note: 'que se vea más chico',
        },
      });
    // La muestra (1) más un ajuste (2) llegan al tope del día.
    expect((await adjust()).statusCode).toBe(200);
    expect(JSON.stringify(paint.mock.calls.at(-1))).toContain('que se vea más chico');
    paint.mockRestore();
    const again = await adjust();
    expect(again.statusCode).toBe(429);
    expect(again.json<{ error: { code: string } }>().error.code).toBe('limit_reached');
    // Y una muestra nueva tampoco entra hoy.
    expect((await generate('book-2')).statusCode).toBe(429);
  });

  it('personaje gratis sin cuenta: tope de gasto propio, un dibujo y un ajuste por sesión (DECISIONS 379)', async () => {
    await seedBook(providers, 'book-1');
    const call = (payload: object) =>
      app.inject({
        method: 'POST',
        url: '/v1/me/children/book-1-child/drawing',
        headers: auth(`${TOKEN}:anonymous`),
        payload,
      });
    // Con el tope del personaje gratis en 0 está apagado: nunca gasta.
    await setAiConfig({ freeCharacterDailyBudgetUsd: 0 });
    const off = await call({});
    expect(off.statusCode).toBe(503);
    expect(off.json<{ error: { code: string } }>().error.code).toBe('ai_budget_exhausted');
    // Encendido: su dibujo y un ajuste; después pide guardarlo en una cuenta.
    await setAiConfig({ freeCharacterDailyBudgetUsd: 3 });
    const drawn = await call({});
    expect(drawn.statusCode).toBe(200);
    // Sin la marca en mosaico: la franja de StoryNido la pone el navegador.
    expect(drawn.json<{ shareImageUrl: string | null }>().shareImageUrl).toEqual(
      expect.any(String),
    );
    expect((await call({ note: 'que se vea más chico' })).statusCode).toBe(200);
    const more = await call({});
    expect(more.statusCode).toBe(429);
    expect(more.json<{ error: { code: string } }>().error.code).toBe('account_required');
    // Si recarga la página, vuelve a ver su personaje sin gastar otro dibujo.
    const back = await app.inject({
      method: 'GET',
      url: '/v1/me/children/book-1-child/drawing',
      headers: auth(`${TOKEN}:anonymous`),
    });
    expect(back.statusCode).toBe(200);
    expect(back.json<{ shareImageUrl: string | null }>().shareImageUrl).toEqual(expect.any(String));
    const session = await db.doc(`previewQuota/free_${UID}`).get();
    expect(session.get('drawings')).toBe(1);
    expect(session.get('adjustments')).toBe(1);
    // Otra sesión desde la misma conexión, con el tope por IP lleno: un aviso propio.
    await db.doc(`previewQuota/free_${UID}`).delete();
    await setAiConfig({ freeCharacterDailyBudgetUsd: 3, freeCharacterPerIpPerDay: 1 });
    const sameIp = await call({});
    expect(sameIp.statusCode).toBe(429);
    expect(sameIp.json<{ error: { code: string } }>().error.code).toBe('free_ip_limit');
  });

  it('dibujo del personaje en su perfil: nuevo, usarlo, ajustar y descartar; cuenta para el tope', async () => {
    await setAiConfig({ maxPreviewsPerUserPerDay: 3 });
    await seedBook(providers, 'book-1');
    const call = (method: 'POST' | 'DELETE', path: string, payload?: object) =>
      app.inject({
        method,
        url: `/v1/me/children/book-1-child/drawing${path}`,
        headers: auth(TOKEN),
        ...(payload ? { payload } : {}),
      });
    interface Drawing {
      imageUrl: string | null;
      candidateUrl: string | null;
      canDraw: boolean;
    }
    const first = await call('POST', '', {});
    expect(first.statusCode).toBe(200);
    expect(first.json<Drawing>()).toMatchObject({ imageUrl: null, canDraw: true });
    expect(first.json<Drawing>().candidateUrl).toEqual(expect.any(String));
    // «Usar este dibujo»: pasa a ser el del personaje.
    const used = (await call('POST', '/accept')).json<Drawing>();
    expect(used.imageUrl).toEqual(expect.any(String));
    expect(used.candidateUrl).toBeNull();
    expect((await db.doc('children/book-1-child').get()).get('drawing.imagePath')).toEqual(
      expect.any(String),
    );
    // «Ajustar el parecido» con una nota; «Quedarme con el anterior» lo descarta.
    const adjusted = await call('POST', '', { note: 'que se vea más chica' });
    expect(adjusted.statusCode).toBe(200);
    const kept = (await call('DELETE', '/candidate')).json<Drawing>();
    expect(kept.candidateUrl).toBeNull();
    expect(kept.imageUrl).toEqual(expect.any(String));
    // Dos dibujos usaron el tope del día (3): el tercero entra, el cuarto no.
    expect((await call('POST', '', {})).statusCode).toBe(200);
    const blocked = await call('POST', '', {});
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json<{ error: { code: string } }>().error.code).toBe('limit_reached');
    // Otro usuario no lo ve.
    const other = await app.inject({
      method: 'POST',
      url: '/v1/me/children/book-1-child/drawing',
      headers: auth('token-otro'),
      payload: {},
    });
    expect(other.statusCode).toBe(404);
  });

  it('perfil: un dibujo nuevo no hereda rasgos de una foto borrada y «Ajustar» corrige, no fija lo que estaba mal', async () => {
    await setAiConfig({ maxPreviewsPerUserPerDay: 10 });
    await seedBook(providers, 'book-1');
    const call = (path: string, payload?: object) =>
      app.inject({
        method: 'POST',
        url: `/v1/me/children/book-1-child/drawing${path}`,
        headers: auth(TOKEN),
        ...(payload ? { payload } : {}),
      });
    await call('', {});
    await call('/accept');
    // Como el de Lu: dibujado con otra foto (ya borrada) que tenía anteojos.
    await db.doc('children/book-1-child').update({
      'drawing.traits.glasses': true,
      'drawing.mustKeep': ['hair', 'skinTone', 'glasses'],
      'drawing.source': 'photo:borrada',
    });
    const paint = vi.spyOn(providers.ai().image, 'generateIllustration');
    // «Actualizar su dibujo»: sale de la foto de ahora, sin los anteojos de la foto borrada.
    expect((await call('', {})).statusCode).toBe(200);
    const fresh = paint.mock.calls.at(-1)?.[0].character.description ?? '';
    expect(fresh).toContain('no glasses');
    expect(fresh).not.toContain('prescription glasses');
    // «Ajustar el parecido»: los rasgos corregidos y la nota van aparte, con prioridad.
    const traits = (await call('', {})).json<{ traits: CharacterTraits }>().traits;
    expect(traits.glasses).toBe(false);
    expect(
      (
        await call('', {
          traits: { ...traits, glasses: true },
          mustKeep: ['glasses'],
          note: 'pelo más corto',
        })
      ).statusCode,
    ).toBe(200);
    const adjusted = paint.mock.calls.at(-1)?.[0];
    expect(adjusted?.character.description).toContain('prescription glasses');
    expect(adjusted?.correction).toBe('pelo más corto');
    // Aprobado, lo corregido sigue en su próximo cuento con esa foto.
    await call('/accept');
    paint.mockClear();
    expect((await generate('book-1')).statusCode).toBe(200);
    expect(paint.mock.calls[0]?.[0].character.description).toContain('prescription glasses');
    paint.mockRestore();
  });

  it('perfil: quien ya compró elige entre 3 versiones del dibujo; quien no, recibe una', async () => {
    await setAiConfig({ maxPreviewsPerUserPerDay: 10 });
    await seedBook(providers, 'book-1');
    const call = (path: string, payload?: object) =>
      app.inject({
        method: 'POST',
        url: `/v1/me/children/book-1-child/drawing${path}`,
        headers: auth(TOKEN),
        ...(payload ? { payload } : {}),
      });
    interface Drawing {
      candidateUrl: string | null;
      alternativeUrls: string[];
    }
    expect((await call('', {})).json<Drawing>().alternativeUrls).toHaveLength(0);
    await db.doc('orders/order-1').set({ ownerUid: UID, status: 'delivered' });
    try {
      const three = (await call('', {})).json<Drawing>();
      expect(three.alternativeUrls).toHaveLength(2);
      const before = (
        (await db.doc('children/book-1-child').get()).get('drawingAlternatives') as {
          imagePath: string;
        }[]
      )[0]?.imagePath;
      const chosen = await call('/choose', { index: 0 });
      expect(chosen.statusCode).toBe(200);
      expect((await db.doc('children/book-1-child').get()).get('drawingCandidate.imagePath')).toBe(
        before,
      );
      // Al ajustar se edita una sola versión.
      const adjusted = (await call('', { note: 'pelo más corto' })).json<Drawing>();
      expect(adjusted.alternativeUrls).toHaveLength(0);
    } finally {
      await db.doc('orders/order-1').delete();
    }
  });

  it('el dibujo aprobado del perfil es la referencia de la lámina de su próximo cuento', async () => {
    await seedBook(providers, 'book-1');
    await app.inject({
      method: 'POST',
      url: '/v1/me/children/book-1-child/drawing',
      headers: auth(TOKEN),
      payload: {},
    });
    await app.inject({
      method: 'POST',
      url: '/v1/me/children/book-1-child/drawing/accept',
      headers: auth(TOKEN),
    });
    const paint = vi.spyOn(providers.ai().image, 'generateIllustration');
    expect((await generate('book-1')).statusCode).toBe(200);
    // Solo rasgos: su técnica no se copia (DECISIONS 264).
    expect(paint.mock.calls[0]?.[0].traitReferences).toHaveLength(1);
    expect(paint.mock.calls[0]?.[0].references).toHaveLength(0);
    paint.mockRestore();
  });

  it('el dibujo del perfil en otro estilo o sin edad: lámina nueva en el estilo del cuento, reutilizable', async () => {
    await seedBook(providers, 'book-1');
    await app.inject({
      method: 'POST',
      url: '/v1/me/children/book-1-child/drawing',
      headers: auth(TOKEN),
      payload: {},
    });
    await app.inject({
      method: 'POST',
      url: '/v1/me/children/book-1-child/drawing/accept',
      headers: auth(TOKEN),
    });
    const drawing = (await db.doc('children/book-1-child').get()).get('drawing') as {
      styleId: string;
      age: number;
    };
    // El dibujo nuevo guarda su estilo y su edad.
    expect(drawing.age).toBe(5);
    expect(drawing.styleId).toBe('acuarela');
    // Como los de antes: gouache, sin edad.
    await db.doc('children/book-1-child').update({
      'drawing.styleId': 'gouache-editorial',
      'drawing.age': FieldValue.delete(),
    });
    await db.doc('books/book-1').update({ useDrawing: true });
    const paint = vi.spyOn(providers.ai().image, 'generateIllustration');
    expect((await generate('book-1')).statusCode).toBe(200);
    // La lámina en acuarela (con el dibujo solo como rasgos) y después portada y páginas.
    expect(paint.mock.calls.map(([request]) => request.resolution ?? '1K')).toEqual([
      '1K',
      '2K',
      '2K',
      '2K',
    ]);
    expect(paint.mock.calls[0]?.[0].stylePrompt).toBe('soft watercolor');
    expect(paint.mock.calls[0]?.[0].traitReferences).toHaveLength(1);
    expect(paint.mock.calls[0]?.[0].references).toHaveLength(0);
    expect(paint.mock.calls[0]?.[0].character.description).toContain('a 5-year-old child');
    const child = (await db.doc('children/book-1-child').get()).data() as {
      styleSheets?: Record<string, { imagePath: string }>;
    };
    expect(child.styleSheets?.acuarela?.imagePath).toMatch(
      /^characters\/ana\/book-1-child\/sheet-acuarela-/,
    );

    // Otro cuento del mismo personaje y estilo: reutiliza la lámina, no la vuelve a dibujar.
    const { previewQuotaDocs: _quota, ...book } = (await db.doc('books/book-1').get()).data() ?? {};
    await db
      .doc('books/book-2')
      .set({ ...book, status: 'draft', preview: null, regenerationsUsed: 0 });
    paint.mockClear();
    expect((await generate('book-2')).statusCode).toBe(200);
    expect(paint.mock.calls.map(([request]) => request.resolution ?? '1K')).toEqual([
      '2K',
      '2K',
      '2K',
    ]);
    paint.mockRestore();
  });

  it('«Usamos el dibujo de…»: la lámina es ese dibujo, queda aprobada y se ilustra directo', async () => {
    await seedBook(providers, 'book-1');
    await app.inject({
      method: 'POST',
      url: '/v1/me/children/book-1-child/drawing',
      headers: auth(TOKEN),
      payload: {},
    });
    await app.inject({
      method: 'POST',
      url: '/v1/me/children/book-1-child/drawing/accept',
      headers: auth(TOKEN),
    });
    await db.doc('books/book-1').update({ useDrawing: true });
    const paint = vi.spyOn(providers.ai().image, 'generateIllustration');
    const response = await generate('book-1');
    expect(response.statusCode).toBe(200);
    // Sin lámina nueva: solo la portada y las páginas de la muestra, en 2K.
    expect(paint.mock.calls.map(([request]) => request.resolution)).toEqual(['2K', '2K', '2K']);
    const book = (await db.doc('books/book-1').get()).data() as {
      status: string;
      regenerationsUsed: number;
      preview: {
        stage: string;
        character: {
          imagePath: string;
          approvedAt: unknown;
          fromDrawing?: boolean;
          look?: { hair: string; outfit: string[] } | null;
        };
      };
    };
    // Ficha visual fija leída de la lámina aprobada (DECISIONS 345): el pedido dibuja con ella.
    expect(book.preview.character.look?.outfit).toEqual([
      'yellow t-shirt',
      'blue shorts',
      'red sneakers',
    ]);
    const pagePrompt = paint.mock.calls[1]?.[0].prompt ?? '';
    expect(pagePrompt).toContain('hair: short brown hair, loose');
    // Copiada al libro: si después se actualiza el dibujo del perfil, el cuento no cambia.
    expect(book.preview.character.imagePath).toMatch(/^previews\/.+\/book-1\/character-/);
    expect(book.preview.character.fromDrawing).toBe(true);
    expect(book.preview.character.approvedAt).not.toBeNull();
    expect(book.preview.stage).toBe('complete');
    expect(book.status).toBe('preview_ready');
    expect(book.regenerationsUsed).toBe(0);
    expect(response.json()).toMatchObject({
      preview: { stage: 'complete', character: { approved: true, fromDrawing: true } },
    });
    paint.mockRestore();
  });

  it('avisa cuántas muestras gratis le quedan hoy, antes de bloquear', async () => {
    await setAiConfig({ maxPreviewsPerUserPerDay: 2 });
    await seedBook(providers, 'book-1');
    const left = async () =>
      (
        await app.inject({
          method: 'GET',
          url: '/v1/books/book-1/preview',
          headers: auth('token-ana'),
        })
      ).json<{ previewsLeftToday: number }>().previewsLeftToday;
    expect(await left()).toBe(2);
    expect((await generate('book-1')).statusCode).toBe(200);
    expect(await left()).toBe(1);
  });

  it('una muestra que falla no gasta el cupo diario: se puede volver a intentar', async () => {
    await setAiConfig({ maxPreviewsPerUserPerDay: 1 });
    await seedBook(providers, 'book-1');
    const paint = vi
      .spyOn(providers.ai().image, 'generateIllustration')
      .mockRejectedValueOnce(new Error('cuota de Vertex agotada'));
    const failed = await generate('book-1');
    expect(failed.statusCode).toBe(503);
    // El motivo real queda en la auditoría para el admin (el cliente solo ve el aviso genérico).
    const audit = await db.collection('auditLog').where('action', '==', 'ai.error').get();
    expect(JSON.stringify(audit.docs.map((doc) => doc.data().after as unknown))).toContain(
      'cuota de Vertex',
    );
    paint.mockRestore();
    const retry = await generate('book-1');
    expect(retry.statusCode).toBe(200);
  });

  describe('fila sin presupuesto de IA', () => {
    const runQueue = (token = 'job-ok') =>
      app.inject({
        method: 'POST',
        url: '/jobs/preview-queue',
        headers: { authorization: `Bearer ${token}` },
      });
    const exhaustBudget = async () => {
      await setAiConfig({ dailyBudgetUsd: 1 });
      await db.doc(`aiBudget/${utcDay()}`).set({ spentUsdMicros: 1_000_000, calls: 10 });
    };
    const book1 = async () => (await db.doc('books/book-1').get()).data();
    const readyMails = () =>
      (providers.email() as MockEmailProvider).sent.filter(
        (message) => message.idempotencyKey === 'book:book-1:preview_ready',
      );

    it('sin presupuesto, la muestra queda en la fila en vez de mostrar un límite', async () => {
      await exhaustBudget();
      await seedBook(providers, 'book-1');
      const res = await generate('book-1');
      expect(res.statusCode).toBe(200);
      expect(res.json<PublicPreview>().status).toBe('preview_queued');
      expect((await book1())?.queuedStep).toBe('preview');
      // Ya está pedida: un segundo clic no la vuelve a encolar.
      expect((await generate('book-1')).statusCode).toBe(409);
    });

    it('el trabajo espera mientras no hay presupuesto y la crea (con correo) cuando vuelve', async () => {
      await db.doc(`users/${UID}`).set({ email: `${UID}@storynido.test`, locale: 'es' });
      // Los mails son idempotentes por libro: otros tests ya avisaron por "book-1".
      const logged = await db.collection('emailLog').listDocuments();
      await Promise.all(logged.map((doc) => doc.delete()));
      const before = readyMails().length;
      await exhaustBudget();
      await seedBook(providers, 'book-1');
      await generate('book-1');
      expect((await runQueue()).json()).toEqual({ started: 0, waiting: 1 });
      expect((await book1())?.status).toBe('preview_queued');

      await setAiConfig({ dailyBudgetUsd: 5 });
      expect((await runQueue()).json()).toEqual({ started: 1, waiting: 0 });
      const book = await book1();
      expect(book?.status).toBe('preview_ready');
      expect((book?.preview as { stage?: string } | undefined)?.stage).toBe('character');
      expect(readyMails().length).toBe(before + 1);
      // Ya no queda nada en la fila.
      expect((await runQueue()).json()).toEqual({ started: 0, waiting: 0 });
    });

    it('aprobar el personaje sin presupuesto deja las ilustraciones en la fila', async () => {
      await seedBook(providers, 'book-1');
      await generate('book-1');
      await exhaustBudget();
      const res = await approve('book-1');
      expect(res.statusCode).toBe(200);
      expect(res.json<PublicPreview>().status).toBe('preview_queued');
      expect((await book1())?.queuedStep).toBe('illustrations');

      await setAiConfig({ dailyBudgetUsd: 5 });
      expect((await runQueue()).json()).toEqual({ started: 1, waiting: 0 });
      const book = await book1();
      expect(book?.status).toBe('preview_ready');
      expect((book?.preview as { stage?: string } | undefined)?.stage).toBe('complete');
    });

    it('si el presupuesto se acaba a mitad de camino, vuelve a la fila', async () => {
      await seedBook(providers, 'book-1');
      const paint = vi
        .spyOn(providers.ai().image, 'generateIllustration')
        .mockRejectedValueOnce(
          new AppError(503, 'ai_budget_exhausted', 'Hay mucha demanda en este momento.'),
        );
      const res = await generate('book-1');
      paint.mockRestore();
      expect(res.statusCode).toBe(200);
      expect(res.json<PublicPreview>().status).toBe('preview_queued');
      expect((await runQueue()).json()).toEqual({ started: 1, waiting: 0 });
      expect((await book1())?.status).toBe('preview_ready');
    });

    it('la ruta de la fila solo acepta a Cloud Scheduler', async () => {
      expect((await runQueue('otro')).statusCode).toBe(401);
      const noToken = await app.inject({ method: 'POST', url: '/jobs/preview-queue' });
      expect(noToken.statusCode).toBe(401);
    });
  });

  it('si el mensaje propio no es apto, informa y vuelve a borrador', async () => {
    await seedBook(providers, 'book-1', { customLesson: `Hola ${MOCK_UNSAFE_MARKER}` });
    const res = await generate('book-1');
    expect(res.statusCode).toBe(422);
    const book = (await db.doc('books/book-1').get()).data();
    expect(book?.status).toBe('draft');
    expect(book?.previewError).toMatch(/mensaje propio/);
  });

  it('si el modelo de imagen no puede recibir fotos de chicos, solo se crea sin foto', async () => {
    const model = providers.aiModels().image;
    await db.doc(`aiModels/${model}`).set({
      provider: 'mock',
      model,
      kind: 'image',
      price: null,
      dataPolicy: {
        trainsOnData: true,
        humanReview: false,
        regions: [],
        enterpriseAgreement: false,
      },
      allowedEnvironments: ['local', 'staging'],
      childPhotosAllowed: false,
      lastEval: null,
      notes: null,
    });
    try {
      await seedBook(providers, 'book-1');
      const res = await generate('book-1');
      expect(res.statusCode).toBe(409);
      expect(res.json()).toMatchObject({ error: { message: /sin foto/ } });
    } finally {
      await db.doc(`aiModels/${model}`).delete();
    }
  });

  it('modo sin foto: genera con los rasgos elegidos, sin foto ni ficha por IA', async () => {
    const avatar = {
      skinTone: 'brown',
      hairColor: 'dark-brown',
      hairLength: 'medium',
      hairType: 'curly',
      eyeColor: 'hazel',
      glasses: true,
    };
    await seedBook(providers, 'book-1', { characterMode: 'avatar', avatar, photoIds: [] });
    expect((await generate('book-1')).json<PublicPreview>().preview?.stale).toBe(false);
    const res = await approve('book-1');
    expect(res.statusCode).toBe(200);
    expect(res.json<PublicPreview>().preview?.pages.filter((page) => page.imageUrl)).toHaveLength(
      2,
    );
    // Sin foto, los rasgos elegidos son los del personaje (y los anteojos quedan fijados).
    expect(res.json<PublicPreview>().preview?.character?.mustKeep).toContain('glasses');
    const usage = await db.collection('aiUsage').where('bookId', '==', 'book-1').get();
    expect(usage.docs.some((doc) => doc.get('kind') === 'character')).toBe(false);

    // Cambiar un rasgo deja la muestra desactualizada.
    await db.doc('books/book-1').update({ avatar: { ...avatar, glasses: false } });
    const after = await app.inject({
      method: 'GET',
      url: '/v1/books/book-1/preview',
      headers: auth(TOKEN),
    });
    expect(after.json<PublicPreview>().preview?.stale).toBe(true);

    // Los rasgos aprobados eran para los rasgos anteriores: la nueva muestra usa los nuevos.
    const again = (await generate('book-1')).json<PublicPreview>();
    expect(again.preview?.character?.traits.glasses).toBe(false);
    expect(again.preview?.character?.mustKeep).not.toContain('glasses');
    expect(again.preview?.stale).toBe(false);
  });

  it('modo sin foto sin rasgos elegidos: pide completarlos', async () => {
    await seedBook(providers, 'book-1', { characterMode: 'avatar', avatar: null, photoIds: [] });
    expect((await generate('book-1')).statusCode).toBe(409);
  });

  it('modera los recuerdos antes de usarlos', async () => {
    await seedBook(providers, 'book-1', {
      memories: {
        moment: null,
        companion: 'Su abuela Rosa',
        nickname: `Tini ${MOCK_UNSAFE_MARKER}`,
        favorite: null,
      },
    });
    const res = await generate('book-1');
    expect(res.statusCode).toBe(422);
    expect((await db.doc('books/book-1').get()).get('previewError')).toMatch(/recuerdos/);
  });

  it('pide completar el borrador antes de generar', async () => {
    await seedBook(providers, 'book-1', { styleId: null });
    expect((await generate('book-1')).statusCode).toBe(409);
  });

  it('candado de estilo: la lámina, el acompañante, la portada, las páginas, el ajuste y cada «Probar otra» usan el estilo elegido', async () => {
    await setAiConfig({ maxRegenerationsPerBook: 3 });
    await seedBook(providers, 'book-1');
    // Con acompañante, para cubrir también su lámina.
    await db.doc('children/book-1-child').update({ petName: 'Toby' });
    const paint = vi.spyOn(providers.ai().image, 'generateIllustration');
    const first = (await generate('book-1')).json<PublicPreview>();
    const adjusted = await app.inject({
      method: 'PUT',
      url: '/v1/books/book-1/preview/character',
      headers: auth(TOKEN),
      payload: { traits: first.preview?.character?.traits, mustKeep: [], note: 'pelo más corto' },
    });
    expect(adjusted.statusCode).toBe(200);
    expect((await approve('book-1')).statusCode).toBe(200);
    for (const target of ['cover', '0']) {
      const redo = await app.inject({
        method: 'POST',
        url: `/v1/books/book-1/preview/illustrations/${target}/regenerate`,
        headers: auth(TOKEN),
      });
      expect(redo.statusCode).toBe(200);
    }
    // Lámina, ajuste, acompañante, portada, páginas y dos «Probar otra».
    expect(paint.mock.calls.length).toBeGreaterThanOrEqual(7);
    for (const [request] of paint.mock.calls) {
      expect(request.stylePrompt).toBe(style.promptModifier);
      expect(request.prompt).toContain(style.promptModifier);
      expect(request.prompt).toContain('Style lock: the chosen art style is the only technique');
      expect(request.prompt).toContain('traditional watercolor');
      expect(request.prompt).not.toMatch(/gouache|comic-book touches|textured brush work/);
    }
    paint.mockRestore();
  });

  it('regenera una ilustración hasta el límite y descuenta solo si sale bien', async () => {
    await seedBook(providers, 'book-1');
    const first = (await generateAndApprove('book-1')).json<PublicPreview>();
    const regenerate = (target: string) =>
      app.inject({
        method: 'POST',
        url: `/v1/books/book-1/preview/illustrations/${target}/regenerate`,
        headers: auth(TOKEN),
      });

    expect((await regenerate('5')).statusCode).toBe(404);
    const ok = await regenerate('0');
    expect(ok.statusCode).toBe(200);
    const after = ok.json<PublicPreview>();
    expect(after.regenerationsLeft).toBe(0);
    expect(after.preview?.pages[0]?.imageUrl).not.toBe(first.preview?.pages[0]?.imageUrl);

    const limited = await regenerate('cover');
    expect(limited.statusCode).toBe(429);
    expect((await db.doc('books/book-1').get()).get('regenerationsUsed')).toBe(1);
  });

  it('edita el texto de una página y modera lo que escribe el adulto', async () => {
    await seedBook(providers, 'book-1');
    await generate('book-1');
    const edit = (text: string) =>
      app.inject({
        method: 'PATCH',
        url: '/v1/books/book-1/preview/pages/1',
        headers: auth(TOKEN),
        payload: { text },
      });
    const ok = await edit('Martina saluda a la Luna con su perro Rocco.');
    expect(ok.statusCode).toBe(200);
    expect(ok.json<PublicPreview>().preview?.pages[1]?.text).toBe(
      'Martina saluda a la Luna con su perro Rocco.',
    );
    expect((await edit(`Texto ${MOCK_UNSAFE_MARKER}`)).statusCode).toBe(422);
    // Un texto más largo que el tope de la página no entra en su lugar (DECISIONS 285).
    const long = await edit(Array.from({ length: 150 }, () => 'sol').join(' '));
    expect(long.statusCode).toBe(422);
    expect(long.json<{ error: { code: string } }>().error.code).toBe('text_too_long');
  });

  it('marca la vista previa como desactualizada si cambia el estilo', async () => {
    await seedBook(providers, 'book-1');
    await generate('book-1');
    await db.doc('books/book-1').update({ styleId: 'cartoon-3d' });
    const res = await app.inject({
      method: 'GET',
      url: '/v1/books/book-1/preview',
      headers: auth(TOKEN),
    });
    expect(res.json<PublicPreview>().preview?.stale).toBe(true);
  });
});

describe('configuración de IA', () => {
  let app: App;

  beforeAll(async () => {
    app = (await createTestApp()).app;
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    for (const name of ['aiConfig', 'auditLog']) {
      const docs = await db.collection(name).listDocuments();
      await Promise.all(docs.map((doc) => doc.delete()));
    }
    await setAiConfig({});
  });

  const patch = (token: string, payload: Record<string, unknown>) =>
    app.inject({ method: 'PATCH', url: '/v1/admin/ai-config', headers: auth(token), payload });

  it('los admins la ven; solo el superadmin la cambia, y queda en auditoría', async () => {
    const view = await app.inject({
      method: 'GET',
      url: '/v1/admin/ai-config',
      headers: auth('token-admin:admin'),
    });
    expect(view.statusCode).toBe(200);
    expect(view.json<{ available: { text: string[] } }>().available.text).toContain('mock');

    expect((await patch('token-ana', { dailyBudgetUsd: 2 })).statusCode).toBe(403);
    expect((await patch('token-admin:admin', { dailyBudgetUsd: 2 })).statusCode).toBe(403);

    const ok = await patch('token-root:superadmin', { dailyBudgetUsd: 2 });
    expect(ok.statusCode).toBe(200);
    expect(ok.json<{ config: { dailyBudgetUsd: number } }>().config.dailyBudgetUsd).toBe(2);
    const audit = await db.collection('auditLog').where('action', '==', 'ai_config.update').get();
    expect(audit.size).toBe(1);
    expect(audit.docs[0]?.get('before.dailyBudgetUsd')).toBe(5);
  });

  it('rechaza proveedores no disponibles en el ambiente', async () => {
    // Sin proyecto de Google Cloud (tests y local) Vertex no se registra.
    const res = await patch('token-root:superadmin', {
      textProvider: 'vertex',
      textModel: 'gemini-3.5-flash',
    });
    expect(res.statusCode).toBe(400);
  });
});

describe('"¿Qué mejorarías?" después de la muestra', () => {
  let app: App;
  let providers: ProviderRegistry;

  beforeAll(async () => {
    const created = await createTestApp({
      catalog: new InMemoryCatalog({
        stories: [story],
        styles: [style, lineArt],
        lessons: [lesson],
      }),
    });
    app = created.app;
    providers = created.providers;
  });

  afterAll(async () => {
    await app.close();
  });

  it('guarda un código por motivo (sin texto libre) y solo para el dueño del libro', async () => {
    await db.recursiveDelete(db.collection('books'));
    await seedBook(providers, 'book-fb');
    const send = (reasons: string[], token = TOKEN) =>
      app.inject({
        method: 'POST',
        url: '/v1/books/book-fb/preview/feedback',
        headers: auth(token),
        payload: { reasons },
      });
    expect((await send(['likeness', 'story'])).json()).toEqual({ saved: true });
    // Repetir la respuesta no suma de nuevo.
    await send(['likeness']);
    const codes = (await db.collection('books/book-fb/qaEvents').get()).docs
      .map((doc) => doc.get('code') as string)
      .sort();
    expect(codes).toEqual(['feedback_likeness', 'feedback_story']);
    expect((await send(['inventado'])).statusCode).toBe(400);
    expect((await send([], TOKEN)).statusCode).toBe(400);
    expect((await send(['story'], 'token-luis')).statusCode).toBe(404);
  });
});

describe('checkout y pagos (fase 11)', () => {
  let app: App;
  let providers: ProviderRegistry;
  let events: RecordingPublisher;
  let conversions: RecordingConversions;
  let notifier: EmailNotifier;

  const mexico: CountryConfig = {
    code: 'MX',
    active: true,
    formats: { digital: true, softcover: true, hardcover: true, booklet: true },
    currency: 'MXN',
    defaultLocale: 'es',
    taxBasisPoints: 1600,
    taxIncludedInPrice: true,
    shipping: { costMinor: 14900, etaDaysMin: 5, etaDaysMax: 9 },
    updatedAt: now,
  };
  const ADDRESS = {
    name: 'Ana Pérez',
    line1: 'Av. Reforma 123',
    line2: null,
    city: 'Ciudad de México',
    state: 'CDMX',
    postalCode: '06600',
    country: 'MX',
    phone: '+52 55 1234 5678',
    // RFC genérico: México pide el documento de quien recibe (aduana).
    taxId: 'XAXX010101000',
  };

  beforeAll(async () => {
    events = new RecordingPublisher();
    conversions = new RecordingConversions();
    const created = await createTestApp(
      {
        catalog: new InMemoryCatalog({
          stories: [story],
          styles: [style, lineArt],
          lessons: [lesson],
          countries: [mexico],
          printOptions: [
            {
              country: 'MX',
              format: 'hardcover',
              provider: 'mock',
              sku: 'photobook-hardcover-210x280',
              enabled: true,
              qaSamplePassed: true,
              pages: { min: 4, max: 120, multipleOf: 2 },
              maxQuantity: 50,
              etaDaysMin: 6,
              etaDaysMax: 10,
              productionCostUsdMinor: 1400,
              updatedAt: now,
            },
            {
              country: 'MX',
              format: 'hardcover',
              provider: 'mock_alt',
              sku: 'photobook-hardcover-210x280',
              enabled: true,
              qaSamplePassed: true,
              pages: { min: 4, max: 120, multipleOf: 2 },
              maxQuantity: 50,
              etaDaysMin: 5,
              etaDaysMax: 9,
              productionCostUsdMinor: 1550,
              updatedAt: now,
            },
            ...['mock', 'mock_alt'].map((provider) => ({
              country: 'MX' as const,
              format: 'card' as const,
              provider,
              sku: 'card-5x7',
              enabled: true,
              qaSamplePassed: true,
              pages: { min: 1, max: 1, multipleOf: 1 },
              maxQuantity: 500,
              etaDaysMin: 5,
              etaDaysMax: 9,
              productionCostUsdMinor: 25,
              updatedAt: now,
            })),
          ],
          eventPricing: [
            {
              // Kit en dólares para todo el mundo (DECISIONS 097).
              country: 'US',
              currency: 'USD',
              active: true,
              designMinor: 24900,
              pieces: { invitation: 6900, stickers: 5900 },
              updatedAt: now,
            },
          ],
        }),
        pipelineEvents: events,
        conversions,
      },
      // Dos imprentas simuladas: se cotiza con las dos y gana la más barata.
      { PRINT_PROVIDERS: 'mock,mock_alt' },
    );
    app = created.app;
    providers = created.providers;
    notifier = created.deps.notifier;
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    events.events.length = 0;
    conversions.purchases.length = 0;
    for (const name of [
      'photos',
      'books',
      'children',
      'orders',
      'coupons',
      'promotions',
      'paymentEvents',
      'adminAlerts',
      'auditLog',
      'aiUsage',
      'aiBudget',
      'previewQuota',
      'emailLog',
      'reviews',
      'users',
      'printQuoteRequests',
      'packs',
    ]) {
      await db.recursiveDelete(db.collection(name));
    }
    await setAiConfig({});
  });

  /** Libro con la muestra completa y el personaje aprobado. */
  async function approvedBook(bookId = 'book-1') {
    await seedBook(providers, bookId);
    await app.inject({ method: 'POST', url: `/v1/books/${bookId}/preview`, headers: auth(TOKEN) });
    await app.inject({
      method: 'POST',
      url: `/v1/books/${bookId}/preview/character/approve`,
      headers: auth(TOKEN),
    });
  }

  const post = (url: string, payload: unknown, token = TOKEN) =>
    app.inject({ method: 'POST', url, headers: auth(token), payload: payload as object });
  const webhook = (
    payload: Parameters<typeof signMockPaymentWebhook>[1],
    secret = 'test-webhook-secret',
  ) => {
    const signed = signMockPaymentWebhook(secret, payload);
    return app.inject({
      method: 'POST',
      url: '/v1/webhooks/payments/mock',
      headers: { 'content-type': 'application/json', ...signed.headers },
      payload: signed.rawBody,
    });
  };
  const checkout = async (body: Record<string, unknown> = {}) => {
    const res = await post('/v1/checkout', {
      bookId: 'book-1',
      format: 'digital',
      country: 'MX',
      analyticsConsent: true,
      ...body,
    });
    return res;
  };
  const completed = (orderId: string, amountMinor: number, id = 'evt_1') => ({
    id,
    type: 'checkout.completed',
    data: { orderId, sessionId: 'cs_1', paymentId: 'pay_1', amountMinor, currency: 'USD' },
  });

  it('cotiza en el servidor: envío, IVA incluido y cupón (o su error)', async () => {
    await approvedBook();
    await db.doc('coupons/BIENVENIDA').set({
      code: 'BIENVENIDA',
      type: 'percent',
      value: 10,
      currency: null,
      countries: [],
      validFrom: new Date('2026-01-01'),
      validUntil: null,
      maxRedemptions: null,
      redemptions: 0,
      active: true,
      createdAt: now,
      updatedAt: now,
    });
    const res = await post('/v1/checkout/quote', {
      bookId: 'book-1',
      format: 'hardcover',
      country: 'MX',
      couponCode: 'bienvenida',
    });
    expect(res.statusCode).toBe(200);
    const body = res.json<{ snapshot: PriceSnapshot; couponError: string | null }>();
    expect(body.couponError).toBeNull();
    // Libro de prueba de 4 páginas generadas: se cobra como el cuento mini, 10 (DECISIONS 241 y
    // 242). Creación: IA 0,15 × 10 + 11,50 = 13. Tapa dura: + imprenta 14 + 10 (mínimo de
    // impresión) = 37, ÷ 0,965 de comisión = 38,34 → 38,99 (todo en dólares). Sin dirección, el
    // envío queda pendiente (fuera del total).
    expect(body.snapshot.discount).toEqual({ minor: 390, reason: 'coupon', label: 'BIENVENIDA' });
    expect(body.snapshot.shipping).toMatchObject({ minor: 0, pending: true });
    expect(body.snapshot.totalMinor).toBe(3899 - 390);

    // Con la dirección: se cotiza con las imprentas y el envío (USD 5,50 al costo, más su parte de
    // la comisión: 5,70) se suma.
    const withAddress = await post('/v1/checkout/quote', {
      bookId: 'book-1',
      format: 'hardcover',
      country: 'MX',
      couponCode: 'bienvenida',
      shippingAddress: ADDRESS,
    });
    const quoted = withAddress.json<{ snapshot: PriceSnapshot }>().snapshot;
    expect(quoted.shipping).toEqual({
      minor: 570,
      etaDaysMin: 5,
      etaDaysMax: 10,
      pending: false,
    });
    expect(quoted.totalMinor).toBe(3899 - 390 + 570);

    const bad = await post('/v1/checkout/quote', {
      bookId: 'book-1',
      format: 'digital',
      country: 'MX',
      couponCode: 'NOEXISTE',
    });
    expect(bad.json<{ couponError: string }>().couponError).toBe('coupon_invalid');
  });

  it('envío estimado a un país antes de pedir la dirección (pública, con la misma cotización)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/v1/catalog/shipping-estimate?country=MX&format=hardcover',
    });
    expect(res.statusCode).toBe(200);
    expect(res.json<{ estimate: { shippingUsdMinor: number } | null }>().estimate).toMatchObject({
      shippingUsdMinor: 570,
    });
    // Un país sin dirección de ejemplo no se puede estimar.
    const none = await app.inject({
      method: 'GET',
      url: '/v1/catalog/shipping-estimate?country=JP&format=hardcover',
    });
    expect(none.json<{ estimate: unknown }>().estimate).toBeNull();
  });

  it('Profesionales: solo la API activa la cuenta; precio Pro y escalón por compras elegibles', async () => {
    await approvedBook();
    const quoteDigital = async (extra: Record<string, unknown> = {}) => {
      const res = await post('/v1/checkout/quote', {
        bookId: 'book-1',
        format: 'digital',
        country: 'MX',
        ...extra,
      });
      return res.json<{ snapshot: PriceSnapshot }>().snapshot;
    };
    const status = async () =>
      (await app.inject({ method: 'GET', url: '/v1/me/professional', headers: auth(TOKEN) })).json<{
        accountType: string;
        discount: { purchases: number; next: unknown } | null;
      }>();

    // Familia: aunque la petición diga que es Pro, paga el precio de Familias.
    const family = await quoteDigital({ pro: { purchases: 50 }, accountType: 'professional' });
    expect(family.subtotalMinor).toBe(1399);
    expect(family.discount.reason).toBeNull();
    expect((await status()).accountType).toBe('family');

    const activated = await post('/v1/me/professional', {
      profession: 'teacher',
      professionOther: 'no se guarda',
      practiceName: 'Escuela Arcoíris',
      country: 'MX',
    });
    expect(activated.statusCode).toBe(200);
    expect((await db.doc(`users/${UID}`).get()).get('proProfile')).toMatchObject({
      profession: 'teacher',
      professionOther: null,
    });
    expect(await status()).toMatchObject({
      accountType: 'professional',
      discount: { purchases: 0, next: { purchases: 5, percent: 10 } },
    });
    // Precio Pro base: 10 % menos, pero ningún ebook baja del mini (13,99; DECISIONS 246).
    expect((await quoteDigital()).subtotalMinor).toBe(1399);

    // 5 compras elegibles en 90 días → 10 %. No cuentan: reembolsadas, canceladas, pendientes,
    // las de otra cuenta ni las anteriores a la ventana.
    const day = 24 * 3600 * 1000;
    const orders: [string, string, number, string][] = [
      ['o1', 'paid', 1, UID],
      ['o2', 'delivered', 10, UID],
      ['o3', 'shipped', 20, UID],
      ['o4', 'ready', 30, UID],
      ['o5', 'qa_failed', 40, UID],
      ['o6', 'refunded', 5, UID],
      ['o7', 'cancelled', 5, UID],
      ['o8', 'pending_payment', 5, UID],
      ['o9', 'paid', 100, UID],
      ['o10', 'paid', 5, 'otra-cuenta'],
    ];
    for (const [id, orderStatus, daysAgo, ownerUid] of orders) {
      await db
        .doc(`orders/${id}`)
        .set({ ownerUid, status: orderStatus, createdAt: new Date(Date.now() - daysAgo * day) });
    }
    expect((await status()).discount?.purchases).toBe(5);
    // El escalón del 10 % no deja el ebook mini por debajo de 13,99 (DECISIONS 246).
    const tier = await quoteDigital();
    expect(tier.discount.reason).toBeNull();
    expect(tier.totalMinor).toBe(1399);

    // Un reembolso posterior baja el escalón para las compras siguientes.
    await db.doc('orders/o2').update({ status: 'refunded' });
    expect((await status()).discount?.purchases).toBe(4);
    expect((await quoteDigital()).discount.reason).toBeNull();
  });

  it('sin muestra aprobada, sin cuenta o sin dirección válida no se puede pagar', async () => {
    await seedBook(providers, 'book-1');
    expect((await checkout()).statusCode).toBe(409);
    await approvedBook('book-2');
    expect((await checkout({ bookId: 'book-2', format: 'hardcover' })).statusCode).toBe(400);
    const badZip = await checkout({
      bookId: 'book-2',
      format: 'hardcover',
      shippingAddress: { ...ADDRESS, postalCode: '123' },
    });
    expect(badZip.statusCode).toBe(400);
    expect(badZip.json<{ error: { code: string } }>().error.code).toBe('validation_failed');
    expect(badZip.json<{ error: { message: string } }>().error.message).toContain('postalCode');
    const anonymous = await post(
      '/v1/checkout',
      { bookId: 'book-2', format: 'digital', country: 'MX' },
      `${TOKEN}:anonymous`,
    );
    expect(anonymous.json<{ error: { code: string } }>().error.code).toBe('account_required');
  });

  it('si la imprenta más barata no responde, gana la siguiente; si ninguna, solo digital', async () => {
    await approvedBook();
    const quote = (id: string) => {
      const printer = providers.printer(id);
      if (!printer) throw new Error(`Imprenta ${id} inactiva`);
      return vi.spyOn(printer, 'quote');
    };
    quote('mock').mockRejectedValue(new Error('503'));
    const res = await checkout({ format: 'hardcover', shippingAddress: ADDRESS });
    expect(res.statusCode).toBe(200);
    const { orderId } = res.json<{ orderId: string }>();
    const routing = (await db.doc(`orders/${orderId}`).get()).get('printRouting') as {
      provider: string;
      quotes: { provider: string; error: string | null }[];
    };
    expect(routing.provider).toBe('mock_alt');
    expect(routing.quotes.find((quoted) => quoted.provider === 'mock')?.error).toBe('503');

    quote('mock_alt').mockRejectedValue(new Error('timeout'));
    const none = await checkout({ format: 'hardcover', shippingAddress: ADDRESS });
    expect(none.json<{ error: { code: string } }>().error.code).toBe('print_unavailable');
    vi.restoreAllMocks();
  });

  it('pago confirmado por el webhook: pedido pagado, pipeline en marcha y libro cerrado', async () => {
    await approvedBook();
    const res = await checkout({ format: 'hardcover', shippingAddress: ADDRESS });
    expect(res.statusCode).toBe(200);
    const { orderId, checkoutUrl } = res.json<{ orderId: string; checkoutUrl: string }>();
    expect(checkoutUrl).toContain(`/es/pedido/${orderId}`);
    const stored = (await db.doc(`orders/${orderId}`).get()).data() as
      | { status: string; approval: { fingerprint: string }; priceSnapshot: PriceSnapshot }
      | undefined;
    expect(stored?.status).toBe('pending_payment');
    expect(stored?.approval.fingerprint).toMatch(/^[0-9a-f]{64}$/);
    expect(stored?.priceSnapshot.totalMinor).toBe(4469);
    // A México la imprenta simulada principal sale más barata (mismo envío, menos impresión).
    const routing = (await db.doc(`orders/${orderId}`).get()).get('printRouting') as {
      provider: string;
      quotes: { provider: string; totalCostUsdMinor: number; error: null }[];
    };
    expect(routing.provider).toBe('mock');
    expect(routing.quotes.map((quoted) => [quoted.provider, quoted.totalCostUsdMinor])).toEqual([
      ['mock', 1950],
      ['mock_alt', 2100],
    ]);

    // Firma inválida: se rechaza y no cambia nada.
    expect((await webhook(completed(orderId, 4469), 'otro-secreto')).statusCode).toBe(400);
    expect((await db.doc(`orders/${orderId}`).get()).get('status')).toBe('pending_payment');

    const ok = await webhook(completed(orderId, 4469));
    expect(ok.json<{ outcome: string }>().outcome).toBe('processed');
    // El mismo evento otra vez no duplica nada.
    const again = await webhook(completed(orderId, 4469));
    expect(again.json<{ outcome: string }>().outcome).toBe('duplicate');

    expect((await db.doc(`orders/${orderId}`).get()).get('status')).toBe('paid');
    expect((await db.doc('books/book-1').get()).get('status')).toBe('ordered');
    expect(events.events).toEqual([
      { type: 'order.paid', orderId, requestId: `paid:${orderId}:pay_1` },
    ]);
    expect(conversions.purchases).toEqual([{ orderId, valueMinor: 4469, currency: 'USD' }]);
  });

  it('si lo cobrado no coincide con lo congelado, no se fabrica y se avisa al admin', async () => {
    await approvedBook();
    const { orderId } = (await checkout()).json<{ orderId: string }>();
    await webhook(completed(orderId, 100));
    expect((await db.doc(`orders/${orderId}`).get()).get('status')).toBe('pending_payment');
    expect(events.events).toEqual([]);
    const alerts = await db.collection('adminAlerts').get();
    expect(alerts.docs.map((doc) => doc.get('kind') as unknown)).toEqual(['payment_mismatch']);
  });

  it('checkout vencido → cancelado; reembolso desde el admin → reembolsado y auditado', async () => {
    await approvedBook();
    const first = (await checkout()).json<{ orderId: string }>().orderId;
    await webhook({
      id: 'evt_exp',
      type: 'checkout.expired',
      data: { orderId: first, sessionId: 'cs_1' },
    });
    expect((await db.doc(`orders/${first}`).get()).get('status')).toBe('cancelled');

    const second = (await checkout()).json<{ orderId: string }>().orderId;
    await webhook(completed(second, 1399, 'evt_2'));
    const refund = await post(
      `/v1/admin/orders/${second}/refund`,
      { reason: 'No le gustó' },
      'token-admin:admin',
    );
    expect(refund.statusCode).toBe(200);
    expect(refund.json<{ status: string }>().status).toBe('refunded');
    const audit = await db.collection('auditLog').where('action', '==', 'order.refund').get();
    expect(audit.size).toBe(1);
    const twice = await post(
      `/v1/admin/orders/${second}/refund`,
      { reason: 'Otra vez' },
      'token-admin:admin',
    );
    expect(twice.statusCode).toBe(409);
  });

  it('pack de 10 cuentos: se compra, paga un cuento en PDF y el cuento vuelve si se reembolsa (DECISIONS 404)', async () => {
    await approvedBook();
    const get = (url: string, token = TOKEN) =>
      app.inject({ method: 'GET', url, headers: auth(token) });
    const offer = await app.inject({ method: 'GET', url: '/v1/packs/offer' });
    expect(offer.statusCode).toBe(200);
    expect(offer.json()).toMatchObject({
      offers: [{ id: 'consultorio-10', size: 10, priceMinor: 9900, unitMinor: 990 }],
    });

    // Sin pack: el checkout no lo ofrece y no se puede usar.
    const before = await post('/v1/checkout/quote', {
      bookId: 'book-1',
      format: 'digital',
      country: 'MX',
    });
    expect(before.json<{ pack: unknown }>().pack).toBeNull();
    expect((await checkout({ usePack: true })).statusCode).toBe(409);

    const bought = await post('/v1/packs', { analyticsConsent: true });
    expect(bought.statusCode).toBe(200);
    const { packId, checkoutUrl } = bought.json<{ packId: string; checkoutUrl: string }>();
    expect(checkoutUrl).toContain(`/es/pack-consultorio?pack=${packId}`);
    // Pendiente de pago: todavía no aparece.
    expect((await get('/v1/me/packs')).json<{ packs: unknown[] }>().packs).toEqual([]);

    const paid = (id: string, amountMinor: number) => ({
      id,
      type: 'checkout.completed',
      data: {
        orderId: `pack_${packId}`,
        sessionId: 'cs_pack',
        paymentId: 'pay_pack',
        amountMinor,
        currency: 'USD',
      },
    });
    // Lo cobrado no coincide: no se activa y avisa al admin.
    await webhook(paid('evt_pack_bad', 100));
    expect((await db.doc(`packs/${packId}`).get()).get('status')).toBe('pending_payment');
    expect((await db.collection('adminAlerts').get()).size).toBe(1);

    await webhook(paid('evt_pack', 9900));
    const packs = (await get('/v1/me/packs')).json<{ packs: Record<string, unknown>[] }>().packs;
    expect(packs).toMatchObject([{ id: packId, status: 'active', remaining: 10, usable: true }]);
    expect(conversions.purchases).toContainEqual(
      expect.objectContaining({ orderId: `pack_${packId}`, valueMinor: 9900 }),
    );
    // Otra cuenta no lo ve ni lo confirma.
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `/v1/packs/${packId}/confirm-payment`,
          headers: auth('token-otra'),
        })
      ).statusCode,
    ).toBe(404);

    // El checkout lo ofrece y, usado, el cuento queda en cero.
    const quote = await post('/v1/checkout/quote', {
      bookId: 'book-1',
      format: 'digital',
      country: 'MX',
      usePack: true,
    });
    expect(quote.json()).toMatchObject({
      pack: { remaining: 10, size: 10 },
      snapshot: { totalMinor: 0, discount: { reason: 'pack' } },
    });
    // El impreso no entra en el pack.
    const print = await post('/v1/checkout/quote', {
      bookId: 'book-1',
      format: 'hardcover',
      country: 'MX',
      usePack: true,
    });
    expect(print.json<{ pack: unknown; snapshot: { totalMinor: number } }>()).toMatchObject({
      pack: null,
    });
    expect(print.json<{ snapshot: { totalMinor: number } }>().snapshot.totalMinor).toBeGreaterThan(
      0,
    );

    const res = await checkout({ usePack: true });
    expect(res.statusCode).toBe(200);
    const { orderId, checkoutUrl: orderUrl } = res.json<{ orderId: string; checkoutUrl: string }>();
    expect(orderUrl).toContain(`/es/pedido/${orderId}`);
    expect((await db.doc(`orders/${orderId}`).get()).data()).toMatchObject({
      status: 'paid',
      payment: { provider: 'pack' },
      amounts: { totalMinor: 0 },
      pack: { packId, unitMinor: 990 },
    });
    expect(events.events).toContainEqual(expect.objectContaining({ type: 'order.paid', orderId }));
    expect((await db.doc(`packs/${packId}`).get()).get('remaining')).toBe(9);

    // Reembolso del pedido desde el admin: no hay cobro, el cuento vuelve al pack.
    const refund = await post(
      `/v1/admin/orders/${orderId}/refund`,
      { reason: 'Se equivocó de nombre' },
      'token-admin:admin',
    );
    expect(refund.statusCode).toBe(200);
    expect(refund.json<{ status: string }>().status).toBe('refunded');
    expect((await db.doc(`packs/${packId}`).get()).get('remaining')).toBe(10);
    expect(
      (
        await post(
          `/v1/admin/orders/${orderId}/refund`,
          { reason: 'Otra vez' },
          'token-admin:admin',
        )
      ).statusCode,
    ).toBe(409);
    expect((await db.collection('auditLog').where('action', '==', 'pack.release').get()).size).toBe(
      1,
    );

    // Reembolso del pack en PayPal: no se puede usar más.
    await webhook({
      id: 'evt_pack_refund',
      type: 'refund.succeeded',
      data: { paymentId: 'pay_pack', amountMinor: 9900 },
    });
    expect((await db.doc(`packs/${packId}`).get()).data()).toMatchObject({
      status: 'refunded',
      remaining: 0,
    });
    expect((await get('/v1/me/packs')).json<{ packs: unknown[] }>().packs).toMatchObject([
      { id: packId, status: 'refunded', remaining: 0, usable: false },
    ]);
    // Otro libro ya no puede usarlo.
    await approvedBook('book-2');
    expect((await checkout({ bookId: 'book-2', usePack: true })).statusCode).toBe(409);
  });

  it('otra copia: mismo libro sin muestra nueva, solo impresa; un libro creado en digital no se reimprime', async () => {
    await approvedBook();
    const { orderId } = (await checkout()).json<{ orderId: string }>();
    await webhook(completed(orderId, 1399, 'evt_src'));
    // El libro ya se generó (lo haría el worker).
    await db.doc(`orders/${orderId}`).update({
      status: 'ready',
      snapshot: { title: 'La aventura de Martina', hash: 'h' },
      snapshotHash: 'h',
    });
    await db.doc(`orders/${orderId}/steps/layout_pdf`).set({
      output: { files: [{ format: 'digital', kind: 'book', pages: 20 }] },
    });
    await db.doc(`books/book-1`).update({ status: 'ordered' });
    const quote = (format: string) =>
      post('/v1/checkout/quote', {
        bookId: 'book-1',
        format,
        country: 'MX',
        sourceOrderId: orderId,
      });

    // Creado en digital (ilustraciones de pantalla): ni en papel ni otro PDF.
    for (const format of ['digital', 'hardcover']) {
      const refused = await quote(format);
      expect(refused.statusCode).toBe(409);
      expect(refused.json<{ error: { code: string; message: string } }>().error).toMatchObject({
        code: 'print_unavailable',
        message: 'Este libro se creó en digital y no se puede imprimir.',
      });
    }
    const digitalAgain = await post(`/v1/orders/${orderId}/reorder`, {
      format: 'digital',
      country: 'MX',
    });
    expect(digitalAgain.json<{ error: { code: string } }>().error.code).toBe('print_unavailable');

    // Creado para imprimir: la otra copia es impresa (el PDF ya lo tiene y se descarga gratis).
    await db.doc(`orders/${orderId}`).update({ items: [{ format: 'hardcover', quantity: 1 }] });
    const quoted = await quote('hardcover');
    expect(quoted.statusCode).toBe(200);
    expect(quoted.json<{ snapshot: { totalMinor: number } }>().snapshot.totalMinor).toBeGreaterThan(
      0,
    );
    expect(quoted.json<{ availableFormats: string[] }>().availableFormats).toEqual(['hardcover']);
    const pdf = await quote('digital');
    expect(pdf.statusCode).toBe(400);
    expect(pdf.json<{ error: { message: string } }>().error.message).toContain(
      'El PDF ya lo tienes',
    );
    expect(
      (await post(`/v1/orders/${orderId}/reorder`, { format: 'digital', country: 'MX' }))
        .statusCode,
    ).toBe(400);

    const again = await post(`/v1/orders/${orderId}/reorder`, {
      format: 'hardcover',
      country: 'MX',
      shippingAddress: ADDRESS,
      gift: { isGift: true, message: 'Para la prima' },
    });
    expect(again.statusCode).toBe(200);
    const created = (
      await db.doc(`orders/${again.json<{ orderId: string }>().orderId}`).get()
    ).data() as
      | {
          sourceOrderId: string;
          status: string;
          snapshot: { title: string };
          bookTitle: string;
          items: { format: string }[];
        }
      | undefined;
    expect(created?.sourceOrderId).toBe(orderId);
    expect(created?.status).toBe('pending_payment');
    expect(created?.items[0]?.format).toBe('hardcover');
    expect(created?.snapshot.title).toBe('La aventura de Martina');
    expect(created?.bookTitle).toBe('La aventura de Martina');

    const notMine = await post(
      `/v1/orders/${orderId}/reorder`,
      { format: 'hardcover', country: 'MX', shippingAddress: ADDRESS },
      'token-luis',
    );
    expect(notMine.statusCode).toBe(404);
  });

  /** Mails que mandó el proveedor simulado (filtrados por su clave). */
  const mails = (filter: (message: EmailMessage) => boolean) =>
    (providers.email() as MockEmailProvider).sent.filter(filter);

  it('mails del pedido: en el idioma del cliente y una sola vez por estado', async () => {
    await db
      .doc(`users/${UID}`)
      .set({ email: `${UID}@storynido.test`, locale: 'en', marketingOptIn: false });
    await approvedBook();
    const { orderId } = (await checkout({ format: 'hardcover', shippingAddress: ADDRESS })).json<{
      orderId: string;
    }>();
    // El webhook duplicado no repite el mail.
    await webhook(completed(orderId, 4469, 'evt_mail'));
    await webhook(completed(orderId, 4469, 'evt_mail_2'));
    const ofOrder = () =>
      mails((message) => message.idempotencyKey.startsWith(`order:${orderId}:`));
    expect(ofOrder().map((message) => message.template)).toEqual(['payment_confirmed']);
    expect(ofOrder()[0]).toMatchObject({
      to: `${UID}@storynido.test`,
      locale: 'en',
      data: { format: 'hardcover', total: expect.stringContaining('USD') as string },
    });
    expect((await db.collection('emailLog').where('orderId', '==', orderId).get()).size).toBe(1);

    // La imprenta (simulada): en producción → despachado (con seguimiento) → entregado.
    await db.doc(`orders/${orderId}`).update({
      status: 'sent_to_print',
      print: {
        provider: 'mock',
        externalOrderId: 'mock_po_mail',
        trackingNumber: null,
        trackingUrl: null,
      },
    });
    for (let step = 0; step < 3; step += 1) {
      await post(`/v1/dev/orders/${orderId}/simulate-print`, {});
    }
    expect(ofOrder().map((message) => message.template)).toEqual([
      'payment_confirmed',
      'print_in_production',
      'shipped',
      'delivered',
    ]);
    const shipped = ofOrder().find((message) => message.template === 'shipped');
    expect(String(shipped?.data.trackingNumber)).toMatch(/^MOCK/);
    expect((await db.doc(`orders/${orderId}`).get()).get('deliveredAt')).toBeTruthy();
  });

  it('marketing: solo con consentimiento y con baja firmada que se respeta', async () => {
    const send = (key: string) =>
      notifier.notify({
        key,
        template: 'review_request',
        uid: UID,
        data: { bookTitle: 'La aventura', url: 'https://storynido.test/es/pedido/o1#opinion' },
      });
    await db
      .doc(`users/${UID}`)
      .set({ email: `${UID}@storynido.test`, locale: 'es', marketingOptIn: false });
    expect(await send('m1')).toBe('skipped');
    await db.doc(`users/${UID}`).update({ marketingOptIn: true });
    expect(await send('m2')).toBe('sent');
    expect(await send('m2')).toBe('duplicate');
    const sent = mails((message) => message.idempotencyKey === 'm2')[0];
    const link = new URL(String(sent?.data.unsubscribeUrl));
    expect(link.pathname).toBe('/v1/email/unsubscribe');

    const forged = await app.inject({
      method: 'GET',
      url: `/v1/email/unsubscribe?u=${UID}&t=nope`,
    });
    expect(forged.statusCode).toBe(400);
    const done = await app.inject({ method: 'GET', url: `/v1/email/unsubscribe${link.search}` });
    expect(done.statusCode).toBe(200);
    expect(done.body).toContain('No vas a recibir más correos de novedades');
    expect((await db.doc(`users/${UID}`).get()).get('marketingOptIn')).toBe(false);
    expect(await send('m3')).toBe('skipped');
    // Los avisos del pedido siguen llegando: no son marketing.
    expect(
      await notifier.notify({
        key: 'm4',
        template: 'delivered',
        uid: UID,
        data: { bookTitle: 'La aventura', url: 'https://storynido.test/es/pedido/o1' },
      }),
    ).toBe('sent');
  });

  it('bienvenida al iniciar sesión, una sola vez por cuenta', async () => {
    await db.doc(`users/${UID}`).set({
      email: `${UID}@storynido.test`,
      locale: 'pt',
      displayName: 'Ana',
      marketingOptIn: false,
    });
    for (let call = 0; call < 2; call += 1) {
      await app.inject({ method: 'GET', url: '/v1/me', headers: auth(TOKEN) });
    }
    await app.inject({ method: 'GET', url: '/v1/me', headers: auth('token-anon:anonymous') });
    const welcome = mails((message) => message.idempotencyKey.startsWith('welcome:'));
    expect(welcome).toHaveLength(1);
    expect(welcome[0]).toMatchObject({ locale: 'pt', data: { name: 'Ana' } });
  });

  it('opinión del cliente: recién con el libro recibido, privada y editable', async () => {
    await approvedBook();
    const { orderId } = (await checkout()).json<{ orderId: string }>();
    const review = (rating: number, comment: string | null) =>
      post(`/v1/orders/${orderId}/review`, { rating, comment });
    expect((await review(5, 'Hermoso')).statusCode).toBe(409);
    await db.doc(`orders/${orderId}`).update({ status: 'ready' });
    expect((await review(4, 'Muy lindo')).statusCode).toBe(200);
    expect((await review(5, '  Hermoso  ')).statusCode).toBe(200);
    const view = await app.inject({
      method: 'GET',
      url: `/v1/orders/${orderId}`,
      headers: auth(TOKEN),
    });
    expect(view.json<PublicOrder>()).toMatchObject({
      canReview: true,
      review: { rating: 5, comment: 'Hermoso' },
    });
    expect((await db.doc(`reviews/${orderId}`).get()).get('published')).toBe(false);
    const other = await post(`/v1/orders/${orderId}/review`, { rating: 1 }, 'token-luis');
    expect(other.statusCode).toBe(404);
  });

  it('kit de Eventos: diseño + licencia por pieza, una línea por pieza y solo para Eventos', async () => {
    await approvedBook();
    const kit = {
      pieces: [
        { piece: 'mini_book', copies: 30 },
        { piece: 'stickers', copies: 30 },
      ],
      invitation: { time: '16:00', place: 'Salón Arcoíris' },
    };
    const body = { bookId: 'book-1', format: 'digital', country: 'MX', kit };
    // Un libro de Familias no lleva kit.
    expect((await post('/v1/checkout/quote', body)).statusCode).toBe(400);
    await db.doc('books/book-1').update({ channel: 'events' });
    const quoted = await post('/v1/checkout/quote', body);
    expect(quoted.statusCode).toBe(200);
    const snapshot = quoted.json<{ snapshot: PriceSnapshot }>().snapshot;
    expect(
      snapshot.components.map((item) => [item.code, item.piece ?? null, item.totalMinor]),
    ).toEqual([
      ['design', null, 24900],
      ['piece', 'stickers', 5900],
    ]);
    expect(snapshot.totalMinor).toBe(30800);
    // Una pieza sin precio en el país no se vende; impreso, tampoco (se pide cotización).
    const tags = await post('/v1/checkout/quote', {
      ...body,
      kit: { ...kit, pieces: [...kit.pieces, { piece: 'favor_tags', copies: 30 }] },
    });
    expect(tags.statusCode).toBe(409);
    const printed = await post('/v1/checkout/quote', { ...body, format: 'hardcover' });
    expect(printed.json<{ error: { code: string } }>().error.code).toBe('print_unavailable');

    const res = await checkout({ kit });
    expect(res.statusCode).toBe(200);
    const order = (await db.doc(`orders/${res.json<{ orderId: string }>().orderId}`).get()).data();
    expect(order?.items).toEqual([
      { piece: 'mini_book', format: 'digital', quantity: 30 },
      { piece: 'stickers', format: 'digital', quantity: 30 },
    ]);
    expect(order?.kit).toMatchObject({ paper: 'a4', invitation: { place: 'Salón Arcoíris' } });
    expect((order?.priceSnapshot as PriceSnapshot).totalMinor).toBe(30800);
  });

  it('kit: no se vuelve a pedir (ya tiene sus archivos); los impresos se piden por cotización', async () => {
    await approvedBook();
    await db.doc('books/book-1').update({ channel: 'events' });
    const kit = {
      pieces: [
        { piece: 'mini_book', copies: 1 },
        { piece: 'invitation', copies: 1 },
      ],
      invitation: null,
    };
    const { orderId } = (await checkout({ kit })).json<{ orderId: string }>();
    await db.doc(`orders/${orderId}`).update({
      status: 'ready',
      snapshot: { title: 'El cumple de Martina', hash: 'h' },
    });
    const quoted = await post('/v1/checkout/quote', {
      bookId: 'book-1',
      format: 'digital',
      country: 'MX',
      kit,
      sourceOrderId: orderId,
    });
    expect(quoted.statusCode).toBe(409);
    const again = await post(`/v1/orders/${orderId}/reorder`, {
      format: 'digital',
      country: 'MX',
      kit,
    });
    expect(again.statusCode).toBe(409);
    // Tampoco como «otra copia impresa» del librito.
    const printed = await post(`/v1/orders/${orderId}/reorder`, {
      format: 'softcover',
      country: 'MX',
      kit: null,
      shippingAddress: ADDRESS,
    });
    expect(printed.statusCode).toBe(409);

    const request = await post('/v1/events/print-quote', {
      bookId: 'book-1',
      country: 'MX',
      pieces: ['mini_book', 'stickers'],
      copies: 30,
      message: 'Para el 5 de diciembre',
    });
    expect(request.statusCode).toBe(200);
    expect((await db.collection('printQuoteRequests').get()).size).toBe(1);
    const alerts = mails((message) => message.template === 'admin_alert');
    expect(alerts.at(-1)?.data.message).toContain('mini_book, stickers × 30 copias');
  });

  it('tarjetas impresas: pedido aparte de un kit terminado, con su imprenta y su precio', async () => {
    await approvedBook();
    await db.doc('books/book-1').update({ channel: 'events' });
    const kit = {
      pieces: [
        { piece: 'mini_book', copies: 20 },
        { piece: 'invitation', copies: 20 },
      ],
      invitation: null,
    };
    const { orderId } = (await checkout({ kit })).json<{ orderId: string }>();
    const body = {
      sourceOrderId: orderId,
      cards: [{ piece: 'invitation', copies: 30 }],
      country: 'MX',
      shippingAddress: ADDRESS,
    };
    // El kit todavía no está terminado.
    expect((await post('/v1/cards/quote', body)).statusCode).toBe(409);
    await db.doc(`orders/${orderId}`).update({
      status: 'ready',
      snapshot: { title: 'El cumple de Martina', hash: 'h' },
    });

    // Con la dirección se cotiza con las imprentas: gana la más barata.
    const quoted = await post('/v1/cards/quote', body);
    expect(quoted.statusCode).toBe(200);
    const snapshot = quoted.json<{ snapshot: PriceSnapshot }>().snapshot;
    expect(snapshot.components.map((item) => [item.code, item.quantity])).toEqual([['cards', 1]]);
    // 30 tarjetas a 25 centavos más el margen mínimo de impresión (USD 8,00): USD 15,99.
    expect(snapshot.components[0]?.totalMinor).toBe(1599);
    expect(snapshot.shipping.pending).toBe(false);

    // Una pieza que el kit no incluye no se imprime; menos de 10 copias, tampoco.
    const missing = await post('/v1/cards/quote', {
      ...body,
      cards: [{ piece: 'thank_you', copies: 30 }],
    });
    expect(missing.statusCode).toBe(409);
    const few = await post('/v1/cards/quote', {
      ...body,
      cards: [{ piece: 'invitation', copies: 5 }],
    });
    expect(few.statusCode).toBe(400);

    const created = await post('/v1/cards', body);
    expect(created.statusCode).toBe(200);
    const order = (
      await db.doc(`orders/${created.json<{ orderId: string }>().orderId}`).get()
    ).data();
    expect(order?.sourceOrderId).toBe(orderId);
    expect(order?.items).toEqual([{ piece: 'invitation', format: 'card', quantity: 30 }]);
    expect(order?.cards).toEqual([{ piece: 'invitation', copies: 30 }]);
    expect(order?.kit).toBeNull();
    expect((order?.printRouting as { provider: string }).provider).toBe('mock');
    expect((order?.shippingAddress as { country: string }).country).toBe('MX');
  });

  it('Profesionales: precio Pro y descuento por compras elegibles; Familia no los obtiene', async () => {
    await approvedBook();
    const quoted = async () =>
      (
        await post('/v1/checkout/quote', {
          bookId: 'book-1',
          format: 'hardcover',
          country: 'MX',
        })
      ).json<{ snapshot: PriceSnapshot }>().snapshot;
    // Familia: precio de siempre, aunque la petición traiga cosas raras.
    const family = await quoted();
    expect(family.components[0]?.unitMinor).toBe(3899);
    const status = () =>
      app.inject({ method: 'GET', url: '/v1/me/professional', headers: auth(TOKEN) });
    expect((await status()).json<{ accountType: string }>().accountType).toBe('family');

    const activated = await post('/v1/me/professional', {
      profession: 'psychopedagogue',
      professionOther: null,
      practiceName: 'Espacio Aprender',
      country: 'MX',
    });
    expect(activated.statusCode).toBe(200);
    // Sin descuento base: el profesional paga lo mismo que Familia.
    expect((await quoted()).components[0]?.unitMinor).toBe(3899);

    // 5 compras elegibles en 90 días → 10 %. No cuentan: reembolsado, cancelado,
    // pendiente de pago ni una de hace 100 días.
    const day = 24 * 3600 * 1000;
    const seed = (id: string, status: string, daysAgo: number) =>
      db.doc(`orders/${id}`).set({
        ownerUid: UID,
        status,
        items: [{ format: 'digital', quantity: 1 }],
        createdAt: new Date(Date.now() - daysAgo * day),
      });
    for (const [index, status] of [
      'paid',
      'ready',
      'delivered',
      'shipped',
      'generating',
    ].entries()) {
      await seed(`pro-${String(index)}`, status, 10 + index);
    }
    await seed('pro-refunded', 'refunded', 5);
    await seed('pro-cancelled', 'cancelled', 5);
    await seed('pro-pending', 'pending_payment', 1);
    await seed('pro-old', 'delivered', 100);
    const discount = (await status()).json<{
      discount: { purchases: number; digitalPercent: number; next: { purchases: number } };
    }>().discount;
    expect(discount).toMatchObject({ purchases: 5, digitalPercent: 10, next: { purchases: 10 } });
    const pro = await quoted();
    expect(pro.discount).toEqual({ minor: 390, reason: 'pro', label: '10 %' });

    // Otra cuenta (Familia) no ve el precio Pro.
    const other = await post(
      '/v1/checkout/quote',
      { bookId: 'book-1', format: 'hardcover', country: 'MX' },
      'token-luis',
    );
    expect(other.statusCode).toBe(404);
  });

  it('desarrollo: el pago simulado pasa por el mismo webhook firmado', async () => {
    await approvedBook();
    const { orderId } = (await checkout({ analyticsConsent: false })).json<{ orderId: string }>();
    const view = await app.inject({
      method: 'GET',
      url: `/v1/orders/${orderId}`,
      headers: auth(TOKEN),
    });
    expect(view.json<PublicOrder>().canSimulatePayment).toBe(true);
    const paid = await post(`/v1/dev/orders/${orderId}/simulate-payment`, {});
    expect(paid.json<PublicOrder>().status).toBe('paid');
    expect(conversions.purchases).toEqual([]);
    // Otra persona no ve el pedido.
    const other = await app.inject({
      method: 'GET',
      url: `/v1/orders/${orderId}`,
      headers: auth('token-luis'),
    });
    expect(other.statusCode).toBe(404);
  });
});
