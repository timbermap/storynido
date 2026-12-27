import { createHash } from 'node:crypto';

import { encodeIllustration, watermarkPreview, type ProviderRegistry } from '@storynido/providers';
import {
  withChildName,
  effectiveStoryTone,
  isMischiefStory,
  STORY_TONE_FOR_INVITATION,
  type StoryTone,
  COLLECTIONS,
  CHARACTER_REFERENCE_SCENE,
  ageMismatch,
  bookLayout,
  countWords,
  editorialPlan,
  sceneNoteFor,
  pageLayout,
  textZoneOf,
  artAspectOf,
  type PageLayout,
  scenesFor,
  withEventWordCap,
  nameIssues,
  repairNameAccents,
  storyCraftIssues,
  buildOrderContract,
  checkFormContract,
  checkPlanContract,
  checkTextContract,
  hardViolations,
  hardWeight,
  withRequestedMarks,
  hasTouch,
  TOUCH_FREE_REWRITE,
  type ContractViolation,
  traitsKey,
  type CharacterTraits,
  type MustKeepTrait,
  type QaEvent,
  pagesOutOfRange,
  pagesOverCap,
  fitToCap,
  wordCap,
  wordlessPages,
  spanishVoiceFor,
  storyTypography,
  type BookEvent,
  type BookLength,
  type ContentType,
  type ReadingLevel,
  type TextDensity,
  avatarKey,
  avatarToSheet,
  hasMemories,
  type Avatar,
  type Memories,
  PREVIEW_ILLUSTRATED_PAGES,
  ProviderError,
  artDirection,
  characterSheetDirection,
  withCurrentGuards,
  buildIllustrationPrompt,
  companionNote,
  companionReferenceScene,
  statedAge,
  withStatedAge,
  castMemberSheet,
  castSheetNote,
  coverCastNote,
  coverSecondaryCheck,
  mainCastMember,
  sceneIncludes,
  visualBibleCheck,
  sceneOutfit,
  pageOutfitNote,
  describeLookCharacter,
  lookMustKeep,
  secondaryCheck,
  type CharacterLook,
  coverOutfit,
  coverProps,
  coverScene,
  describeCharacter,
  describeTraits,
  coverSetting,
  ageDirection,
  buildStoryPrompt,
  utcDay,
  utcIsoWeek,
  type AIProvider,
  type BookPreview,
  type Channel,
  type CharacterSheet,
  type GeneratedImage,
  type ImageData,
  type LessonPrompt,
  type Locale,
  type PublicPreview,
  storyGoalOptions,
  validGoal,
  acceptsChildPhotos,
  aiModelSchema,
  type PreviewFeedbackReason,
  mediumFor,
  imageCheckFor,
  onlySoftRejection,
  onlyQualityRejection,
  NO_TEXT_OBJECTS_HINT,
} from '@storynido/shared';

import type { EmailNotifier } from '@storynido/emails';
import type { FastifyBaseLogger } from 'fastify';
import {
  FieldPath,
  FieldValue,
  type DocumentReference,
  type Firestore,
} from 'firebase-admin/firestore';

import { GenerationTimings } from '../generation-times';
import {
  AiBudget,
  budgetExceeded,
  isBudgetExceeded,
  type AiLimits,
  type UsageContext,
} from '../ai/budget';
import type { CatalogRepository } from '../catalog';
import { AppError } from '../errors';

import { withoutUnaskedHug, withTextGoal } from './plan-guards';

const IMAGE_URL_SECONDS = 30 * 60;
/** Una generación "colgada" (instancia reiniciada a mitad de camino) se puede reintentar. */
const STALE_GENERATION_MS = 10 * 60 * 1000;
/** Vistas previas por IP y día: varias personas pueden compartir una IP (casa, oficina). */
const IP_QUOTA_MULTIPLIER = 3;
/**
 * Muestras de la fila que arranca cada pasada del trabajo programado. Van en paralelo y cada
 * una tarda de 1 a 3 minutos: tienen que entrar en los 300 s del request de Cloud Run.
 */
const QUEUE_BATCH = 4;

/** Lo que espera en la fila: crear la muestra (texto y lámina) o ilustrar portada y páginas. */
type QueuedStep = 'preview' | 'illustrations';

const notFound = () => new AppError(404, 'not_found', 'No encontramos ese borrador.');
const generationFailed = (cause?: unknown) =>
  Object.assign(
    new AppError(
      503,
      'ai_unavailable',
      'No pudimos generar la vista previa. Intenta de nuevo en unos minutos; tu borrador queda guardado.',
    ),
    { cause },
  );

type Target = 'cover' | number;

interface BookData {
  ownerUid: string;
  status: string;
  childId: string | null;
  storyId: string | null;
  styleId: string | null;
  lessonIds: string[];
  customLesson: string | null;
  language: Locale;
  photoIds: string[];
  /** Los borradores anteriores al modo sin foto no tienen estos campos. */
  characterMode?: 'photo' | 'avatar';
  avatar?: Avatar | null;
  /** Usar el dibujo aprobado del perfil como lámina (sin generar otra). */
  useDrawing?: boolean;
  memories?: Memories | null;
  /** Tono que eligió el adulto (DECISIONS 401); los libros anteriores no lo tienen. */
  storyTone?: StoryTone;
  /** Eventos (fase 12b). */
  event?: BookEvent | null;
  /** Profesionales (fase 12c): objetivo general de la colección. */
  goal?: string | null;
  /** Profesionales: sonido o palabras para practicar (texto libre, se modera). */
  practice?: string | null;
  dedication?: string | null;
  /** Rasgos confirmados por el adulto (fase 07d). */
  characterTraits?: CharacterTraits | null;
  mustKeep?: MustKeepTrait[];
  /** Foto o rasgos elegidos sobre los que se confirmaron (si cambian, los rasgos no valen). */
  characterBase?: string | null;
  /** Nota de «Ajustar el parecido» con esos rasgos (DECISIONS 288). */
  characterNote?: string | null;
  /** Opciones editoriales (fase 07b); los libros anteriores no las tienen. */
  length?: BookLength | null;
  textDensity?: TextDensity;
  readingLevel?: ReadingLevel;
  contentType?: ContentType;
  /** Línea comercial (los libros anteriores son de Familias). */
  channel?: Channel;
  preview: (Omit<BookPreview, 'generatedAt'> & { generatedAt: unknown }) | null;
  regenerationsUsed: number;
  previewError?: string | null;
  previewStartedAt?: unknown;
  /** Fila sin cupo de IA (status preview_queued). */
  queuedAt?: unknown;
  queuedStep?: QueuedStep | null;
  /** Cupos que reservó la muestra (para devolverlos si falla, aunque haya esperado en la fila). */
  previewQuotaDocs?: string[] | null;
  /** Muestras completas creadas para este libro (DECISIONS 284). */
  previewsUsed?: number;
}

function toDate(value: unknown): Date | null {
  if (value instanceof Date) return value;
  if (value && typeof value === 'object' && 'toDate' in value) {
    return (value as { toDate(): Date }).toDate();
  }
  return null;
}

/** Resultado moderado con un reintento automático si la moderación lo rechaza. */
/** Pedido extra en los reintentos de una ilustración rechazada por el control de calidad. */
const RETRY_HINT =
  'IMPORTANT: draw NO readable text, letters or numbers anywhere (leave calendars, clocks, signs, labels and book covers blank or abstract; clothes, sports jerseys, caps, bags and shoes plain, with NO numbers, prints, logos, slogans or lettering; scoreboards blank, even if the reference photo has them); keep hands simple and natural, partly hidden or in pockets if needed; faces calm and well formed.';

async function withModeratedRetry<T>(
  produce: (attempt: number) => Promise<T>,
  check: (value: T) => Promise<boolean | { allowed: boolean; categories?: string[] }>,
  attempts = 2,
): Promise<T> {
  const rejected = new Set<string>();
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const value = await produce(attempt);
    const verdict = await check(value);
    const allowed = typeof verdict === 'boolean' ? verdict : verdict.allowed;
    if (allowed) return value;
    if (typeof verdict !== 'boolean')
      for (const label of verdict.categories ?? []) rejected.add(label);
  }
  const categories = [...rejected];
  // Los motivos del control (categorías cortas, sin contenido) van a la auditoría y a la web.
  throw Object.assign(
    new AppError(
      422,
      'ai_unavailable',
      'El contenido generado no pasó nuestro control de calidad. Prueba con otra historia o estilo.',
      { reason: 'quality', categories },
    ),
    {
      cause: new Error(
        `quality control rejected ${String(attempts)} attempts: ${categories.join(', ') || 'no categories'}`,
      ),
    },
  );
}

/**
 * Vista previa gratis: escribe el cuento completo, ilustra la portada y las primeras
 * páginas con la foto y la ficha del personaje, modera todo y guarda dos versiones de cada
 * imagen (limpia, para el libro comprado; con marca de agua, la única que ve el cliente).
 */

/** Lo que la biblia visual del plan fija para la escena `index` (vacío en planes anteriores). */
/** La escena del plan de una página (por su índice). */
function sceneFor(plan: BookPreview['plan'] | undefined, index: number) {
  return plan?.scenes.find((scene) => scene.pageIndex === index);
}

function sceneVisuals(plan: BookPreview['plan'] | undefined, index: number): string {
  const note = visualBibleCheck(
    plan,
    plan?.scenes.find((scene) => scene.pageIndex === index),
  );
  return note ? ` ${note}` : '';
}

export class PreviewService {
  private readonly budget: AiBudget;

  constructor(
    private readonly db: Firestore,
    private readonly providers: ProviderRegistry,
    private readonly catalog: CatalogRepository,
    private readonly log: FastifyBaseLogger,
    private readonly notifier: EmailNotifier | null = null,
  ) {
    this.budget = new AiBudget(db, log);
    this.timings = new GenerationTimings(db);
  }

  /** Cuánto tarda cada tipo de generación (para el tiempo estimado de la web). */
  readonly timings: GenerationTimings;

  private bookRef(bookId: string) {
    return this.db.collection(COLLECTIONS.books).doc(bookId);
  }

  private async ownedBook(uid: string, bookId: string) {
    const ref = this.bookRef(bookId);
    const book = (await ref.get()).data() as BookData | undefined;
    if (book?.ownerUid !== uid) throw notFound();
    return { ref, book };
  }

  /**
   * Borra un borrador del usuario: el libro, sus eventos de calidad y las imágenes de la muestra
   * (no se espera a la limpieza de 30 días: son ilustraciones del niño). Lo pedido no se borra.
   */
  async deleteDraft(uid: string, bookId: string): Promise<{ deleted: true }> {
    const { ref, book } = await this.ownedBook(uid, bookId);
    if (book.status === 'preview_generating') {
      throw new AppError(
        409,
        'bad_request',
        'La muestra se está creando. Espera a que termine para borrarla.',
      );
    }
    // Un pago iniciado también bloquea: el cobro todavía puede confirmarse.
    const orders = await this.db.collection(COLLECTIONS.orders).where('bookId', '==', bookId).get();
    const active = orders.docs.some((order) => order.get('status') !== 'cancelled');
    if (book.status === 'ordered' || active) {
      throw new AppError(
        409,
        'bad_request',
        'Este cuento ya tiene un pedido y no se puede borrar.',
      );
    }
    const preview = book.preview;
    const paths = new Set(
      [
        preview?.character?.imagePath,
        preview?.character?.previewImagePath,
        preview?.characterImagePath,
        preview?.companion?.imagePath,
        preview?.cover?.imagePath,
        preview?.cover?.previewImagePath,
        ...(preview?.pages ?? []).flatMap((page) => [page.imagePath, page.previewImagePath]),
      ].filter((path): path is string => typeof path === 'string' && path.length > 0),
    );
    const storage = this.providers.storage();
    await Promise.all([...paths].map((path) => storage.delete({ bucket: 'assets', path })));
    // Las fotos subidas en este cuento se borran también, salvo las que otro cuento sigue usando
    // (un personaje reutilizado): esas quedan y vencen a los 30 días como siempre.
    const photos = await this.db
      .collection(COLLECTIONS.photos)
      .where('ownerUid', '==', uid)
      .where('bookId', '==', bookId)
      .get();
    let photosDeleted = 0;
    for (const photo of photos.docs) {
      // Solo array-contains (índice simple); el dueño se filtra acá.
      const users = await this.db
        .collection(COLLECTIONS.books)
        .where('photoIds', 'array-contains', photo.id)
        .get();
      if (users.docs.some((other) => other.id !== bookId && other.get('ownerUid') === uid)) {
        continue;
      }
      const files = [photo.get('storagePath'), photo.get('processedPath')].filter(
        (path): path is string => typeof path === 'string' && path.length > 0,
      );
      await Promise.all(files.map((path) => storage.delete({ bucket: 'photos', path })));
      await photo.ref.delete();
      photosDeleted += 1;
    }
    await this.db.recursiveDelete(ref);
    this.log.info({ bookId, images: paths.size, photos: photosDeleted }, 'draft deleted');
    return { deleted: true };
  }

  // ---------------------------------------------------------------- lectura

  async get(uid: string, bookId: string): Promise<PublicPreview> {
    const { book } = await this.ownedBook(uid, bookId);
    const limits = await this.budget.limits();
    const quota = await this.db
      .collection(COLLECTIONS.previewQuota)
      .doc(`${uid}_${utcDay()}`)
      .get();
    const used = Number(quota.get('count') ?? 0);
    return {
      ...(await this.toPublic(bookId, book, limits)),
      previewsLeftToday: Math.max(0, limits.maxPreviewsPerUserPerDay - used),
    };
  }

  private async toPublic(bookId: string, book: BookData, limits: AiLimits): Promise<PublicPreview> {
    const regenerationsLeft = Math.max(0, limits.maxRegenerationsPerBook - book.regenerationsUsed);
    const base = {
      bookId,
      status: book.status as PublicPreview['status'],
      error: book.previewError ?? null,
      regenerationsLeft,
    };
    const preview = book.preview;
    if (!preview) return { ...base, preview: null };

    const storage = this.providers.storage();
    const url = async (path: string) =>
      (await storage.signedDownloadUrl({ bucket: 'assets', path }, IMAGE_URL_SECONDS)).url;
    const stage = preview.stage ?? 'complete';
    // Un libro pagado se ve como es: las ilustraciones limpias, sin la marca de agua de la muestra
    // (la portada limpia es la misma que lleva el libro). Sin pagar, siempre la versión marcada.
    const paid = book.status === 'ordered';
    const shown = <P extends string | null>(image: {
      imagePath: string | null;
      previewImagePath: P;
    }) => ((paid ? image.imagePath : null) ?? image.previewImagePath) as P;
    return {
      ...base,
      preview: {
        stage,
        title: preview.title,
        coverUrl: preview.cover ? await url(shown(preview.cover)) : null,
        // La invitación gratis de WhatsApp lleva la portada sin mosaico: la marca va en la franja.
        invitationArtUrl:
          book.channel === 'events' && preview.cover?.imagePath
            ? await url(preview.cover.imagePath)
            : null,
        character: preview.character
          ? {
              imageUrl: await url(shown(preview.character)),
              traits: preview.character.traits,
              mustKeep: preview.character.mustKeep,
              approved: preview.character.approvedAt !== null,
              fromDrawing: preview.character.fromDrawing === true,
              ageMismatch: preview.character.ageMismatch ?? null,
            }
          : null,
        dedication: book.dedication ?? null,
        // Todas las páginas: el visor muestra el libro entero (las no ilustradas, con su texto).
        pages: await Promise.all(
          preview.pages.map(async (page) => ({
            index: page.index,
            text: page.text,
            imageUrl: page.previewImagePath
              ? await url(shown(page) ?? page.previewImagePath)
              : null,
            // Cómo se arma en el libro: el visor la muestra igual que el PDF.
            layout: pageLayout({
              layout: preview.pageLayout ?? null,
              words: countWords(page.text),
              pageIndex: page.index,
              contentType: book.contentType ?? 'story',
              // Se mide el texto con la letra de la edad: zona y tamaño para que no tape (DECISIONS 300).
              text: page.text,
              typography:
                preview.ageBand && preview.textBand
                  ? storyTypography(preview.ageBand, preview.textBand, book.language)
                  : null,
            }),
          })),
        ),
        totalPages: preview.interiorPages ?? preview.pages.length,
        // Tipografía por edad, igual que el PDF (las muestras anteriores no la traen).
        ...(preview.ageBand && preview.textBand
          ? { typography: storyTypography(preview.ageBand, preview.textBand, book.language) }
          : {}),
        stale: isStale(preview, book),
        generatedAt: (toDate(preview.generatedAt) ?? new Date()).toISOString(),
      },
    };
  }

  // ---------------------------------------------------------- generación

  /** Reserva el turno: cuotas del día y estado "generando" en una sola transacción. */
  /**
   * Valida el borrador y reserva el cupo diario. `queue`: no hay presupuesto de IA en este
   * momento, así que en vez de generar ya, la muestra queda en la fila (el cupo cuenta igual).
   */
  private async reserve(
    uid: string,
    ip: string,
    ref: DocumentReference,
    limits: AiLimits,
    queue = false,
  ) {
    limits = await this.limitsFor(uid, limits);
    const day = utcDay();
    const quotas = this.db.collection(COLLECTIONS.previewQuota);
    const userQuota = quotas.doc(`${uid}_${day}`);
    const weekQuota = quotas.doc(`${uid}_${utcIsoWeek()}`);
    // La IP se guarda con un hash corto: alcanza para limitar sin conservar la dirección.
    const ipQuota = quotas.doc(`ip_${hashIp(ip)}_${day}`);
    // Catálogo de modelos: si el modelo de imagen activo no puede recibir fotos de chicos
    // (entrena con los datos, tiene revisión humana o no está permitido), solo modo sin foto.
    const imageModel = (
      await this.db.collection(COLLECTIONS.aiModels).doc(this.providers.aiModels().image).get()
    ).data();
    const entry = imageModel ? aiModelSchema.safeParse(imageModel) : null;
    const photosAllowed = !entry?.success || acceptsChildPhotos(entry.data);

    await this.db.runTransaction(async (tx) => {
      const [bookSnap, userSnap, ipSnap, weekSnap] = await Promise.all([
        tx.get(ref),
        tx.get(userQuota),
        tx.get(ipQuota),
        tx.get(weekQuota),
      ]);
      const book = bookSnap.data() as BookData | undefined;
      if (book?.ownerUid !== uid) throw notFound();

      const startedAt = toDate(book.previewStartedAt);
      const stuck =
        book.status === 'preview_generating' &&
        (!startedAt || Date.now() - startedAt.getTime() > STALE_GENERATION_MS);
      if (book.status === 'preview_generating' && !stuck) {
        throw new AppError(409, 'bad_request', 'Ya estamos generando esta vista previa.');
      }
      if (book.status === 'preview_queued') {
        throw new AppError(
          409,
          'bad_request',
          'Ya estamos preparando esta vista previa. Te avisamos por correo cuando esté lista.',
        );
      }
      if (!['draft', 'preview_ready', 'preview_generating'].includes(book.status)) {
        throw new AppError(409, 'bad_request', 'Este libro ya no se puede modificar.');
      }
      if (!book.childId || !book.storyId || !book.styleId) {
        throw new AppError(
          409,
          'bad_request',
          'Completa el protagonista, la historia y el estilo.',
        );
      }
      if (book.characterMode !== 'avatar' && !photosAllowed) {
        throw new AppError(
          409,
          'bad_request',
          'Por ahora las muestras se crean sin foto: elige los rasgos del protagonista.',
        );
      }
      if (book.characterMode === 'avatar' ? !book.avatar : book.photoIds.length === 0) {
        throw new AppError(
          409,
          'bad_request',
          book.characterMode === 'avatar'
            ? 'Elige los rasgos del protagonista.'
            : 'Sube una foto del protagonista.',
        );
      }

      // Muestras completas por libro (DECISIONS 284): ir y volver sin cambiar nada no regenera;
      // rehacerla al cambiar elecciones sí cuenta. Los libros anteriores cuentan la que tienen.
      const usedByBook = book.previewsUsed ?? (book.preview ? 1 : 0);
      if (usedByBook >= limits.maxPreviewsPerBook) throw bookLimit();
      const usedByUser = Number(userSnap.get('count') ?? 0);
      const usedByIp = Number(ipSnap.get('count') ?? 0);
      if (
        usedByUser >= limits.maxPreviewsPerUserPerDay ||
        usedByIp >= limits.maxPreviewsPerUserPerDay * IP_QUOTA_MULTIPLIER
      ) {
        throw dailyLimit();
      }
      const usedThisWeek = Number(weekSnap.get('count') ?? 0);
      if (usedThisWeek >= limits.maxPreviewsPerUserPerWeek) throw weeklyLimit();

      const expiresAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
      tx.set(userQuota, { count: usedByUser + 1, expiresAt }, { merge: true });
      tx.set(ipQuota, { count: usedByIp + 1, expiresAt }, { merge: true });
      tx.set(
        weekQuota,
        { count: usedThisWeek + 1, expiresAt: new Date(Date.now() + 8 * 24 * 60 * 60 * 1000) },
        { merge: true },
      );
      tx.update(ref, {
        ...(queue
          ? { status: 'preview_queued', queuedAt: new Date(), queuedStep: 'preview' }
          : { status: 'preview_generating', previewStartedAt: new Date() }),
        previewError: null,
        previewQuotaDocs: [userQuota.id, ipQuota.id, weekQuota.id],
        previewsUsed: usedByBook + 1,
        updatedAt: new Date(),
      });
    });
  }

  /**
   * Deja el motivo real de una falla de IA en la auditoría (el cliente solo ve un aviso genérico),
   * para que el admin lo vea en Auditoría sin tener que buscar en los logs. No rompe el flujo.
   */
  private async auditAiError(where: string, bookId: string, error: unknown): Promise<void> {
    if (error instanceof AppError && error.code === 'limit_reached') return;
    // Un error genérico de generación trae el motivo real como causa.
    const real = error instanceof AppError && error.cause ? error.cause : error;
    try {
      await this.db.collection(COLLECTIONS.auditLog).add({
        actorUid: null,
        actorEmail: null,
        action: 'ai.error',
        entity: COLLECTIONS.books,
        entityId: bookId,
        before: null,
        after: {
          where,
          kind: real instanceof Error ? real.name : 'unknown',
          message: (real instanceof Error ? real.message : String(real)).slice(0, 500),
        },
        at: new Date(),
      });
    } catch (recordError) {
      this.log.warn({ err: recordError }, 'could not record AI error');
    }
  }

  /**
   * Devuelve el cupo reservado (la muestra no se llegó a crear). Usa los documentos que guardó
   * la reserva: si la muestra esperó en la fila, el día de la reserva puede ser otro.
   */
  /**
   * Quien ya compró tiene el doble de muestras por libro y de topes por día y por semana
   * (DECISIONS 284; a quien compra no se lo raciona, Sebas 4 nov).
   */
  private async limitsFor(uid: string, limits: AiLimits): Promise<AiLimits> {
    if (!(await this.isBuyer(uid))) return limits;
    return {
      ...limits,
      maxPreviewsPerBook: limits.maxPreviewsPerBook * BUYER_MULTIPLIER,
      maxPreviewsPerUserPerDay: limits.maxPreviewsPerUserPerDay * BUYER_MULTIPLIER,
      maxPreviewsPerUserPerWeek: limits.maxPreviewsPerUserPerWeek * BUYER_MULTIPLIER,
    };
  }

  /** Tiene al menos un pedido pagado. */
  private async isBuyer(uid: string): Promise<boolean> {
    const orders = await this.db
      .collection(COLLECTIONS.orders)
      .where('ownerUid', '==', uid)
      .limit(25)
      .get()
      .catch(() => null);
    return Boolean(
      orders?.docs.some((doc) => PURCHASED_STATUSES.includes(String(doc.get('status')))),
    );
  }

  /**
   * Dibuja la lámina o el dibujo del personaje y controla parecido y edad (DECISIONS 289). Si no
   * pasa, se redibuja una vez con lo que hay que cambiar, y se queda el mejor de los dos.
   */
  private async drawCharacter(
    ai: AIProvider,
    track: <T extends { usage?: GeneratedImage['usage'] }>(
      kind: UsageContext['kind'],
      result: T,
    ) => Promise<T>,
    limits: AiLimits,
    request: Parameters<AIProvider['image']['generateIllustration']>[0],
    check: { age: number; glasses: boolean },
  ): Promise<{ image: ImageData }> {
    const photos = request.character.photo
      ? [request.character.photo, ...(request.character.morePhotos ?? [])]
      : [];
    // La hoja es la base de todo el libro: un intento más antes de rendirse (estaba fallando
    // por texto en la ropa de la foto).
    const first = await this.illustration(ai, track, limits, request, 4);
    // Sin foto (rasgos elegidos) no hay con qué comparar.
    if (photos.length === 0) return first;
    const judge = async (image: ImageData) => {
      try {
        const result = await track(
          'moderation',
          await ai.image.checkLikeness({
            photos,
            drawing: image,
            age: check.age,
            glasses: check.glasses,
          }),
        );
        const ageOff =
          result.apparentAge !== null &&
          Math.abs(result.apparentAge - check.age) > (check.age < 13 ? 2 : 6);
        const problems = [
          result.score < 4 && result.fix ? result.fix : '',
          ageOff
            ? `the character must clearly look ${String(check.age)} years old (now looks about ${String(Math.round(result.apparentAge ?? 0))})`
            : '',
          result.glasses !== check.glasses
            ? check.glasses
              ? 'add clear prescription glasses'
              : 'no glasses at all'
            : '',
        ].filter(Boolean);
        return {
          score: result.score - (ageOff ? 2 : 0) - (result.glasses !== check.glasses ? 2 : 0),
          problems,
        };
      } catch (error) {
        // El control no puede frenar la muestra: si falla, queda el dibujo.
        this.log.warn({ err: error }, 'likeness check failed');
        return { score: 5, problems: [] as string[] };
      }
    };
    const verdict = await judge(first.image);
    // Métrica del parecido (porcentaje que pasa a la primera): en los logs, sin datos del niño.
    this.log.info(
      { likenessScore: verdict.score, likenessRetry: verdict.problems.length > 0 },
      'likeness checked',
    );
    if (verdict.problems.length === 0) return first;
    const correction = [request.correction, ...verdict.problems].filter(Boolean).join('; ');
    const second = await this.illustration(ai, track, limits, {
      ...request,
      correction,
      seed: (request.seed ?? 0) + 1,
    }).catch(() => null);
    if (!second) return first;
    const again = await judge(second.image);
    return again.score >= verdict.score ? second : first;
  }

  private async refundQuota(docs: readonly string[]): Promise<void> {
    const quotas = this.db.collection(COLLECTIONS.previewQuota);
    const back = { count: FieldValue.increment(-1) };
    await Promise.all(docs.map((id) => quotas.doc(id).set(back, { merge: true }))).catch(
      (error: unknown) => {
        this.log.warn({ err: error }, 'could not refund preview quota');
      },
    );
  }

  async generate(
    uid: string,
    bookId: string,
    ip: string,
    anonymous: boolean,
  ): Promise<PublicPreview> {
    // Crear pide cuenta en todas las líneas (DECISIONS 106): sin sesiones anónimas que gasten IA.
    if (anonymous) {
      throw new AppError(
        403,
        'account_required',
        'Inicia sesión para crear la vista previa. Así guardamos tu borrador y protegemos las fotos.',
      );
    }
    const startedAt = Date.now();
    const limits = await this.budget.limits();
    const ref = this.bookRef(bookId);
    // Ir y volver sin cambiar nada no regenera ni gasta una muestra (DECISIONS 284).
    const current = (await ref.get()).data() as BookData | undefined;
    if (
      current?.ownerUid === uid &&
      current.status === 'preview_ready' &&
      current.preview?.inputsKey !== undefined &&
      current.preview.inputsKey === inputsKey(current)
    ) {
      return this.get(uid, bookId);
    }
    // Sin presupuesto de IA hoy: la muestra queda en la fila y la crea el trabajo programado
    // apenas haya cupo (se avisa por correo). El cliente no ve ningún "límite".
    if (!(await this.budget.available(limits))) {
      await this.reserve(uid, ip, ref, limits, true);
      this.log.warn({ bookId }, 'preview queued: AI budget exhausted');
      return this.get(uid, bookId);
    }
    await this.reserve(uid, ip, ref, limits);
    return this.runPreview(uid, bookId, limits, { startedAt, notify: false });
  }

  /**
   * Crea la muestra de un libro ya reservado (status preview_generating). Si el presupuesto se
   * acaba a mitad de camino, vuelve a la fila en vez de fallar (el cupo sigue reservado).
   */
  private async runPreview(
    uid: string,
    bookId: string,
    limits: AiLimits,
    options: { startedAt: number; notify: boolean },
  ): Promise<PublicPreview> {
    const { startedAt } = options;
    const anonymous = false;
    const { ref, book } = await this.ownedBook(uid, bookId);
    try {
      const preview = await this.buildPreview(uid, bookId, book, limits);
      await ref.update({
        status: 'preview_ready',
        preview,
        previewStartedAt: null,
        previewError: null,
        updatedAt: new Date(),
      });
      this.log.info({ bookId }, 'preview ready');
      await this.timings.track(
        preview.character?.fromDrawing ? 'preview_story' : 'preview',
        startedAt,
      );
      // Con su dibujo de siempre no hay nada que aprobar: se ilustran ya la portada y las páginas
      // (no cuenta como regeneración). Si eso falla, queda la lámina para aprobar a mano.
      // Solo si queda tiempo dentro del request (Cloud Run corta a los 300 s): si el texto tardó
      // mucho, la portada y las páginas se ilustran con el botón de siempre.
      if (preview.character?.fromDrawing && Date.now() - startedAt < AUTO_APPROVE_WITHIN_MS) {
        try {
          return await this.approveCharacter(uid, bookId, anonymous);
        } catch (error) {
          this.log.warn({ err: error, bookId }, 'auto-approve of drawing failed');
        }
      }
      // Desde la fila nadie está mirando la pantalla: el correo avisa que la muestra está lista.
      if (options.notify) await this.notifyPreviewReady(uid, bookId);
    } catch (error) {
      if (isBudgetExceeded(error)) {
        this.log.warn({ bookId }, 'preview back to the queue: AI budget exhausted');
        await ref.update({
          status: 'preview_queued',
          queuedAt: new Date(),
          queuedStep: 'preview',
          previewStartedAt: null,
          updatedAt: new Date(),
        });
        return this.get(uid, bookId);
      }
      const appError = error instanceof AppError ? error : generationFailed();
      this.log.error({ err: error, bookId }, 'preview failed');
      await this.auditAiError('preview', bookId, error);
      // Una muestra que falló no gasta el cupo diario de la persona.
      const refund = !(error instanceof AppError && error.code === 'limit_reached');
      if (refund) await this.refundQuota(book.previewQuotaDocs ?? []);
      await ref.update({
        // Tampoco gasta una de las muestras del libro.
        ...(refund && (book.previewsUsed ?? 0) > 0
          ? { previewsUsed: FieldValue.increment(-1) }
          : {}),
        // Si había una vista previa anterior, sigue disponible.
        status: book.preview ? 'preview_ready' : 'draft',
        previewStartedAt: null,
        previewError: appError.message,
        updatedAt: new Date(),
      });
      throw appError;
    }
    return this.get(uid, bookId);
  }

  private async buildPreview(
    uid: string,
    bookId: string,
    book: BookData,
    limits: AiLimits,
  ): Promise<BookPreview> {
    const ai = this.providers.ai();
    const context = (kind: UsageContext['kind']): UsageContext => ({
      kind,
      ownerUid: uid,
      bookId,
    });
    const track = async <T extends { usage?: GeneratedImage['usage'] }>(
      kind: UsageContext['kind'],
      result: T,
    ): Promise<T> => {
      if (result.usage) await this.budget.record(result.usage, context(kind), limits);
      return result;
    };

    const [stories, styles, lessons, childSnap, userSnap, editorial] = await Promise.all([
      this.catalog.stories(),
      this.catalog.styles(),
      this.catalog.lessons(),
      this.db
        .collection(COLLECTIONS.children)
        .doc(book.childId ?? '-')
        .get(),
      this.db.collection(COLLECTIONS.users).doc(uid).get(),
      this.catalog.editorial(),
    ]);
    const story = stories.find((item) => item.slug === book.storyId);
    const choice = editorialChoice(book);
    // Para colorear siempre se usan contornos limpios, aunque el borrador tenga otro estilo.
    const style =
      choice.contentType === 'coloring'
        ? styles.find((item) => item.contentTypes.includes('coloring'))
        : styles.find((item) => item.slug === book.styleId);
    const child = childSnap.data();
    // Edad que dice el cuento: la que cumple en un cumpleaños; si no, la del protagonista. Es la
    // que elige la franja de texto, la tipografía y las reglas de forma.
    const storyAge =
      book.event?.type === 'birthday' && typeof book.event.turningAge === 'number'
        ? book.event.turningAge
        : Number(child?.age);
    const readerAge = Number.isFinite(storyAge) ? storyAge : null;
    // Eventos: el mini cuento no pasa del tope de la edad que celebra (Celebraciones, ola 1).
    const plan = withEventWordCap(
      editorialPlan(choice, editorial, story?.pageCount ?? 12, readerAge),
      Boolean(book.event),
      readerAge,
      editorial,
    );
    // «vos» en Argentina y Uruguay; «tú» en el resto o si no se sabe el país.
    const spanishVoice = spanishVoiceFor(userSnap.data()?.country as string | undefined);
    if (!story || !style || child?.ownerUid !== uid) {
      throw new AppError(
        409,
        'bad_request',
        'La historia o el estilo elegidos ya no están disponibles.',
      );
    }

    // Enseñanzas en orden; el mensaje propio del adulto se modera antes de usarlo.
    const lessonPrompts: LessonPrompt[] = book.lessonIds.flatMap((id) => {
      const lesson = lessons.find((item) => item.slug === id);
      return lesson ? [{ name: lesson.name[book.language], guidance: lesson.promptGuidance }] : [];
    });
    if (book.customLesson) {
      const verdict = await track('moderation', await ai.text.moderateText(book.customLesson));
      if (!verdict.allowed) {
        throw new AppError(
          422,
          'validation_failed',
          'El mensaje propio no se puede usar en un cuento infantil. Edítalo e intenta de nuevo.',
        );
      }
      lessonPrompts.push({
        name: 'Mensaje de la familia',
        guidance: `Integra con naturalidad este mensaje: "${book.customLesson}"`,
      });
    }

    // Recuerdos guiados: se moderan antes de entrar al prompt.
    const memories = hasMemories(book.memories) ? book.memories : null;
    // «El día que…» (DECISIONS 402): sin la travesura no hay cuento; se pide antes de gastar.
    if (isMischiefStory(story) && !memories?.moment?.trim()) {
      throw new AppError(
        422,
        'validation_failed',
        'Para este cuento falta la travesura: cuéntala en el paso «Recuerdos» e intenta de nuevo.',
      );
    }
    if (memories) {
      const verdict = await track(
        'moderation',
        await ai.text.moderateText(Object.values(memories).filter(Boolean).join('\n')),
      );
      if (!verdict.allowed) {
        throw new AppError(
          422,
          'validation_failed',
          'Alguno de los recuerdos no se puede usar en un cuento infantil. Edítalo e intenta de nuevo.',
        );
      }
    }

    // Nombres de los otros chicos de la cuenta (su nombre, mascota y amigo): si aparecen en el
    // texto y este pedido no los trae, el control del oficio pide sacarlos (25 nov 2026: Renata y
    // Mostaza, de Joaquín, en libros de otros chicos). Si la lectura falla, se sigue sin el control.
    const otherNames = await this.db
      .collection(COLLECTIONS.children)
      .where('ownerUid', '==', uid)
      .get()
      .then((snap) =>
        snap.docs
          .filter((doc) => doc.id !== book.childId)
          .flatMap((doc) =>
            ['name', 'petName', 'bestFriendName'].map((field) => doc.get(field) as unknown),
          )
          .filter((value): value is string => typeof value === 'string' && value.trim() !== ''),
      )
      .catch(() => [] as string[]);

    // Profesionales: el objetivo tiene que ser uno de los temas de las colecciones de la
    // historia (así no entra texto libre al prompt).
    const goal = book.goal
      ? validGoal(book.goal, storyGoalOptions(story, await this.catalog.collections()))
      : null;

    // Profesionales: el sonido o las palabras para practicar son texto libre: se moderan.
    const practice =
      book.channel === 'professionals' ? (book.practice?.trim() ?? '') || null : null;
    if (practice) {
      const verdict = await track('moderation', await ai.text.moderateText(practice));
      if (!verdict.allowed) {
        throw new AppError(
          422,
          'validation_failed',
          'El sonido o las palabras para practicar no se pueden usar en un cuento infantil. Edítalos e intenta de nuevo.',
        );
      }
    }

    // Eventos: la temática de la fiesta también se modera antes de entrar al prompt.
    const event = book.event ?? null;
    if (event?.theme) {
      const verdict = await track('moderation', await ai.text.moderateText(event.theme));
      if (!verdict.allowed) {
        throw new AppError(
          422,
          'validation_failed',
          'La temática no se puede usar en un cuento infantil. Edítala e intenta de nuevo.',
        );
      }
    }

    const { photo, sheet, traits, mustKeep, correction, morePhotos } = await this.characterOf(
      uid,
      book,
      Number(child.age),
      ai,
      track,
    );
    // La edad del cuento manda sobre la de la foto (DECISIONS 264): en un cumpleaños, la que cumple.
    const imageAge = readerAge ?? Number(child.age);
    const characterDescription = describeCharacter(
      String(child.name),
      imageAge,
      sheet,
      traits,
      mustKeep,
    );
    // Nombres que tienen que aparecer tal cual: el del protagonista y el apodo de los recuerdos.
    const requiredNames = [String(child.name), memories?.nickname ?? ''].filter(Boolean);

    // Armado por edad (page-layout.ts): se decide con la muestra y queda con ella. Con la misma
    // edad que la cantidad de texto y la letra (en un cumpleaños, la que cumple).
    const layout = bookLayout(readerAge ?? Number(child.age), plan.contentType);
    // Mascota y mejor amigo: solo Familias los pide (sin línea, es Familias).
    const familyFields = book.channel !== 'events' && book.channel !== 'professionals';
    // Tono elegido (DECISIONS 401): solo si la historia y la línea lo aceptan; si no, el de la historia.
    // En Celebraciones lo da el tono de la invitación (dulce → tierno, aventurero → aventura).
    const tone = effectiveStoryTone(
      book.channel === 'events'
        ? STORY_TONE_FOR_INVITATION[book.event?.tone ?? 'fun']
        : book.storyTone,
      story,
      book.channel ?? 'families',
    );
    const request = {
      language: book.language,
      childName: String(child.name),
      age: Number(child.age),
      pronouns: (child.pronouns ?? null) as 'she' | 'he' | 'they' | null,
      // Solo lo que el creador de esta línea pide (25 nov 2026: el amigo, la mascota y los gustos
      // de Joaquín llegaron a libros de Celebraciones y Profesionales, que no los piden): en
      // Celebraciones no hay gustos, mascota ni amigo; en Profesionales, ni mascota ni amigo.
      likes: (book.channel === 'events' ? [] : (child.likes ?? [])) as string[],
      petName: (familyFields ? (child.petName ?? null) : null) as string | null,
      bestFriendName: (familyFields ? (child.bestFriendName ?? null) : null) as string | null,
      dedication: null,
      // El nombre del niño en el título del catálogo ("[Nombre] y el valle…"), no la marca.
      storyTitle: withChildName(story.title[book.language], String(child.name)),
      lessons: lessonPrompts,
      // Libro de actividades: la historia breve que les da contexto. Con páginas enfrentadas
      // (9 años en adelante), cada escena ocupa dos páginas: la mitad de escenas.
      pageCount: Math.max(scenesFor(plan.narrativePages, layout), PREVIEW_ILLUSTRATED_PAGES),
      wordsPerPage: plan.words,
      mustInclude: requiredNames.slice(1),
      spanishVoice,
      // La familia que el adulto no describió se parece al protagonista (DECISIONS 264).
      protagonistLook: describeTraits(traits, []),
      // La ropa de la lámina: el plan y el texto no inventan otra (DECISIONS 347).
      ...(sheet.clothing.trim() ? { protagonistOutfit: sheet.clothing.trim() } : {}),
    };
    const promptInput = {
      ...request,
      template: story.textPromptTemplate,
      // Historia de otra edad (Buenas noches, de 0 a 2, para una nena de 5): se adapta.
      storyAges: { min: story.ageMin, max: story.ageMax },
      // La idea de la ficha manda sobre los gustos del chico (DECISIONS 277).
      premise: story.summary[book.language] || null,
      // «Tranquilo, para dormir» usa las reglas del cuento para dormir (DECISIONS 401).
      bedtime: story.tags.includes('dormir') || tone === 'calm',
      tone,
      // «El día que…» (DECISIONS 402): la travesura del «momento especial» es la trama.
      anecdote: isMischiefStory(story),
      memories,
      event,
      goal,
      practice,
      professional: book.channel === 'professionals',
      levelGuidance: plan.levelGuidance,
      coloring: plan.contentType === 'coloring',
    };
    // Planificador editorial (guía A): arco, escenas y qué se ve en cada página. El redactor lo
    // sigue y el pipeline lo usa para ilustrar y revisar cada página.
    const { usage: planUsage, ...plannedStory } = await ai.text.planStory({
      ...request,
      prompt: buildStoryPrompt(promptInput),
    });
    await track('story', { usage: planUsage });
    // Contrato del pedido (DECISIONS 333): lo que pidió el formulario, lo que promete la plantilla
    // y las reglas fijas. Se controla después del plan, del texto y (en el pedido) de cada imagen.
    const contract = buildOrderContract({
      channel: book.channel ?? 'families',
      language: book.language,
      age: readerAge ?? request.age,
      petName: request.petName,
      bestFriendName: request.bestFriendName,
      likes: request.likes,
      practice,
      storyAges: { min: story.ageMin, max: story.ageMax },
      tags: story.tags,
      requestedText: [
        ...(memories ? Object.values(memories) : []),
        book.customLesson,
        story.textPromptTemplate,
        story.summary[book.language],
        event ? JSON.stringify(event) : null,
        goal,
      ],
    });
    const contractFound = new Map<string, ContractViolation>();
    const noteViolations = (found: readonly ContractViolation[]) => {
      for (const violation of found) {
        const key = `${violation.clause}:${violation.stage}`;
        if (!contractFound.has(key)) contractFound.set(key, violation);
      }
    };
    noteViolations(
      checkFormContract(contract, {
        age: readerAge ?? request.age,
        storyAges: { min: story.ageMin, max: story.ageMax },
      }),
    );
    // Plan: un familiar que nadie pidió se saca acá, gratis, antes de escribir una sola página.
    const planCheck = checkPlanContract(contract, plannedStory);
    noteViolations(planCheck.violations);
    plannedStory.companion = planCheck.plan.companion ?? null;
    plannedStory.cast = planCheck.plan.cast ?? [];
    // Páginas sin texto (3 a 6 años, 1 o 2 en el clímax): se sanean y quedan en el plan.
    // Nunca en el libro mini (10 páginas: una página muda parece un error) ni en los cuentos para
    // dormir, que se leen de corrido en voz baja (Sebas, DECISIONS 278).
    const allowWordless = book.length !== 'mini' && !story.tags.includes('dormir');
    const wordless =
      readerAge === null || !allowWordless ? [] : wordlessPages(plannedStory.scenes, readerAge);
    // Cariño con la familia (DECISIONS 342, Sebas 25 nov 2026): permitido con la familia que nombra
    // el pedido (formulario, recuerdos o plantilla). Sin familia en el pedido, la escena no lo cuenta.
    const familyHug = contract.allowedFamily.length > 0;
    const storyPlan = {
      ...plannedStory,
      scenes: plannedStory.scenes.map((planned) => {
        const scene = withoutUnaskedHug(planned, familyHug);
        const mute = wordless.includes(scene.pageIndex);
        return {
          ...scene,
          // Una página que lleva texto no conserva «Texto: ''» del plan: el redactor la dejaba
          // vacía (libro de Angélica, 25 nov 2026).
          sceneGoal: mute ? scene.sceneGoal : withTextGoal(scene.sceneGoal),
          // Una escena que el planificador dejó muda y acá lleva texto recupera su presupuesto.
          wordBudget: !mute && scene.wordBudget <= 0 ? plan.words.min : scene.wordBudget,
          wordless: mute,
        };
      }),
    };
    const prompt = buildStoryPrompt({ ...promptInput, plan: storyPlan });

    // Texto: cuento, revisión editorial y moderación (un reintento si no pasa).
    const pages = await withModeratedRetry(
      async () => {
        // Si el modelo solo cambió las tildes del nombre, se deja como lo escribió la persona.
        const fix = (text: string) => repairNameAccents(text, requiredNames);
        // Las páginas sin texto del plan quedan vacías aunque una pasada de la IA escriba algo.
        const keepWordless = <T extends { text: string }>(list: T[]) =>
          list.map((page, index) => (wordless.includes(index) ? { ...page, text: '' } : page));
        const write = async () => {
          const draft = await track('story', await ai.text.generateStory({ ...request, prompt }));
          const review = await track(
            'review',
            await ai.text.reviewStory(draft, { ...request, prompt }),
          );
          // Las páginas sin texto del plan quedan vacías aunque el modelo haya escrito algo.
          const pages = review.pages.map((page, index) => ({
            ...page,
            text: wordless.includes(index) ? '' : fix(page.text),
          }));
          // Para los más chicos el exceso de texto es el defecto más visible: la página que pasa
          // el tope de la edad se reescribe (una vez), no solo se avisa.
          const over = pagesOverCap(pages, plan.words);
          if (over.length > 0) {
            await this.qaEvent(bookId, 'length_rewritten', { pages: over.length });
            await Promise.all(
              over.map(async (index) => {
                const page = pages[index];
                if (!page) return;
                const rewrite = await track(
                  'review',
                  await ai.text.rewritePage({
                    language: book.language,
                    spanishVoice,
                    childName: request.childName,
                    age: readerAge ?? request.age,
                    storyTitle: draft.title,
                    pageIndex: index,
                    previous: pages[index - 1]?.text ?? null,
                    next: pages[index + 1]?.text ?? null,
                    text: page.text,
                    words: { min: plan.words.min, max: plan.words.max },
                    mustInclude: requiredNames,
                    refrain: storyPlan.refrain ?? null,
                  }),
                );
                const text = fix(rewrite.text);
                // Se queda con la reescritura solo si es más corta y no perdió texto del todo.
                if (text && countWords(text) < countWords(page.text)) {
                  pages[index] = { ...page, text };
                }
              }),
            );
          }
          if (!review.approved) {
            // El motivo que dio el editor queda en los eventos de calidad (sin esto solo se ve «text»).
            await this.qaEvent(bookId, 'text_review_rejected', {
              issues: review.issues.slice(0, 4).join(' | ').slice(0, 300),
            });
          }
          return { title: fix(draft.title), pages, approved: review.approved };
        };
        // Densidad y nombres exactos: si algo no cumple, 1 reescritura.
        const problems = (draft: { title: string; pages: { text: string }[] }) => ({
          outOfRange: pagesOutOfRange(draft.pages, plan.words, wordless).length,
          names: nameIssues([draft.title, ...draft.pages.map((page) => page.text)], requiredNames)
            .length,
        });
        type Draft = Awaited<ReturnType<typeof write>>;
        const asStory = (draft: Draft) => ({
          title: draft.title,
          pages: draft.pages,
          usage: { provider: 'none', model: 'none', costUsdMicros: 0 },
        });
        // Un cambio de la IA se acepta solo si no rompe los nombres ni empeora la densidad.
        const safe = (before: Draft, after: Draft) => {
          const found = problems(after);
          return found.names === 0 && found.outOfRange <= problems(before).outOfRange;
        };
        // Oficio del texto (PR B): controles deterministas, ortografía aparte y escenas desde el
        // texto final. Si la IA de un paso falla, se sigue con lo que había.
        const polish = async (draft: Draft): Promise<Draft> => {
          let current = draft;
          const craft = storyCraftIssues({
            pages: current.pages,
            age: request.age,
            language: request.language,
            names: [
              ...requiredNames,
              request.petName ?? '',
              request.bestFriendName ?? '',
              storyPlan.companion?.name ?? '',
              ...(storyPlan.cast ?? []).map((member) => member.name ?? ''),
            ],
            refrain: storyPlan.refrain ?? null,
            diary: story.tags.includes('diario'),
            familyHug,
            foreign: {
              candidates: otherNames,
              // Lo que este pedido y su plantilla nombran: ahí un nombre repetido es legítimo.
              allowed: [
                ...requiredNames,
                request.petName ?? '',
                request.bestFriendName ?? '',
                ...request.likes,
                ...Object.values(memories ?? {}).map((value) => value ?? ''),
                book.dedication ?? '',
                storyPlan.companion?.name ?? '',
                ...(storyPlan.cast ?? []).map((member) => member.name ?? ''),
                story.textPromptTemplate,
                story.title[book.language],
                story.summary[book.language],
              ],
            },
          });
          if (craft.issues.length > 0) {
            await this.qaEvent(bookId, 'story_craft', {
              issues: craft.issues.length,
              dialogue: craft.dialogue,
              repeated: craft.repeated,
              morals: craft.morals,
            });
            // Una sola pasada extra con la lista concreta de problemas.
            const rewrite = await track(
              'review',
              await ai.text.reviewStory(
                asStory(current),
                { ...request, prompt },
                { issues: craft.issues },
              ),
            );
            const candidate = {
              title: current.title,
              pages: keepWordless(rewrite.pages.map((page) => ({ ...page, text: fix(page.text) }))),
              approved: current.approved && rewrite.approved,
            };
            if (safe(current, candidate)) current = candidate;
          }
          // Contrato del texto (DECISIONS 333): lo que falla se arregla con una pasada concreta,
          // antes de la ortografía y de las escenas, así el dibujo sale del texto ya arreglado.
          const textCheck = checkTextContract(contract, current.pages, storyPlan);
          noteViolations(textCheck);
          const hard = hardViolations(textCheck);
          if (hard.length > 0) {
            try {
              const rewrite = await track(
                'review',
                await ai.text.reviewStory(
                  asStory(current),
                  { ...request, prompt },
                  { issues: hard.map((violation) => violation.repair) },
                ),
              );
              const candidate = {
                title: current.title,
                pages: keepWordless(
                  rewrite.pages.map((page) => ({ ...page, text: fix(page.text) })),
                ),
                approved: current.approved && rewrite.approved,
              };
              const after = hardWeight(checkTextContract(contract, candidate.pages, storyPlan));
              if (safe(current, candidate) && after < hardWeight(hard)) current = candidate;
            } catch (error) {
              if (!(error instanceof ProviderError)) throw error;
              this.log.warn({ err: error, bookId }, 'contract repair failed; keeping the text');
            }
          }
          // El contacto que la pasada general no sacó (golden set, 25 nov: el dentista y el manga lo
          // dejaban igual) se reescribe página por página, una vez, y solo queda si ya no hay contacto.
          const touchLeft =
            checkTextContract(contract, current.pages, storyPlan).find(
              (violation) => violation.clause === 'no_touch' && violation.severity === 'hard',
            )?.pages ?? [];
          if (touchLeft.length > 0) {
            const pages = current.pages.map((page) => ({ ...page }));
            await Promise.all(
              touchLeft.map(async (number) => {
                const index = number - 1;
                const page = pages[index];
                if (!page?.text) return;
                try {
                  const rewrite = await track(
                    'review',
                    await ai.text.rewritePage({
                      language: book.language,
                      spanishVoice,
                      childName: request.childName,
                      age: readerAge ?? request.age,
                      storyTitle: current.title,
                      pageIndex: index,
                      previous: pages[index - 1]?.text ?? null,
                      next: pages[index + 1]?.text ?? null,
                      text: page.text,
                      words: { min: plan.words.min, max: plan.words.max },
                      mustInclude: requiredNames,
                      refrain: storyPlan.refrain ?? null,
                      avoid: TOUCH_FREE_REWRITE,
                    }),
                  );
                  const text = fix(rewrite.text);
                  if (text && !hasTouch(text)) pages[index] = { ...page, text };
                } catch (error) {
                  if (!(error instanceof ProviderError)) throw error;
                }
              }),
            );
            current = { ...current, pages };
          }
          try {
            const proof = await track(
              'review',
              await ai.text.proofreadStory(asStory(current), { ...request, prompt }),
            );
            const candidate = {
              ...current,
              title: fix(proof.title),
              pages: keepWordless(proof.pages.map((page) => ({ ...page, text: fix(page.text) }))),
            };
            if (safe(current, candidate)) current = candidate;
          } catch (error) {
            if (!(error instanceof ProviderError)) throw error;
            this.log.warn({ err: error, bookId }, 'proofreading failed; keeping the reviewed text');
          }
          try {
            const scenes = await track(
              'story',
              await ai.text.describeScenes({
                childName: request.childName,
                pages: current.pages,
                scenes: storyPlan.scenes,
                recurring: [
                  ...(storyPlan.companion ? [storyPlan.companion.name] : []),
                  ...(storyPlan.cast ?? []).map((member) =>
                    member.name ? `${member.name} (${member.role})` : member.role,
                  ),
                ],
                ...(request.protagonistLook ? { protagonistLook: request.protagonistLook } : {}),
                ...(request.protagonistOutfit
                  ? { protagonistOutfit: request.protagonistOutfit }
                  : {}),
                age: request.age,
              }),
            );
            current = {
              ...current,
              pages: current.pages.map((page, index) => {
                const brief = scenes.prompts[index]?.trim() ?? '';
                return { ...page, illustrationPrompt: brief || page.illustrationPrompt };
              }),
            };
          } catch (error) {
            if (!(error instanceof ProviderError)) throw error;
            this.log.warn({ err: error, bookId }, 'scene briefs failed; keeping the writer ones');
          }
          // Garantía final (DECISIONS 285): ninguna página pasa el tope de su edad o de su tipo
          // de libro, aunque la reescritura o una pasada de revisión lo haya dejado largo.
          const cap = wordCap(plan.words);
          const trimmed = pagesOverCap(current.pages, plan.words);
          if (trimmed.length > 0) {
            await this.qaEvent(bookId, 'length_trimmed', { pages: trimmed.length });
            current = {
              ...current,
              pages: current.pages.map((page, index) =>
                trimmed.includes(index) ? { ...page, text: fitToCap(page.text, cap) } : page,
              ),
            };
          }
          // Registro del contrato: cada cláusula que falló en algún paso, y si quedó reparada.
          const remaining = new Set(
            [
              ...checkFormContract(contract, {
                age: readerAge ?? request.age,
                storyAges: { min: story.ageMin, max: story.ageMax },
              }),
              ...checkTextContract(contract, current.pages, storyPlan),
            ].map((violation) => violation.clause),
          );
          await Promise.all(
            [...contractFound.values()].map((violation) =>
              this.qaEvent(bookId, 'contract_violation', {
                clause: violation.clause,
                stage: violation.stage,
                severity: violation.severity,
                pages: violation.pages.length,
                // En el plan se sanea en código: queda reparada si el texto final ya no la tiene.
                repaired: !remaining.has(violation.clause),
              }),
            ),
          );
          contractFound.clear();
          return current;
        };
        const first = await write();
        const found = problems(first);
        if (found.outOfRange === 0 && found.names === 0) return polish(first);
        if (found.outOfRange > 0) {
          await this.qaEvent(bookId, 'length_out_of_range', { pages: found.outOfRange });
        }
        if (found.names > 0) await this.qaEvent(bookId, 'name_mismatch', { names: found.names });
        const second = await write();
        if (problems(second).names > 0) {
          throw new AppError(
            503,
            'ai_unavailable',
            'No logramos escribir el nombre del protagonista tal cual lo escribiste. Intenta de nuevo en unos minutos.',
          );
        }
        return polish(second);
      },
      async (result) => {
        if (!result.approved) return false;
        const verdict = await track(
          'moderation',
          await ai.text.moderateText(
            [result.title, ...result.pages.map((page) => page.text)].join('\n\n'),
          ),
        );
        return verdict.allowed;
      },
    );

    // Dirección de arte (paleta, edad, encuadre, qué evitar): queda en la muestra y se congela
    // en el pedido, así el libro final se ilustra igual que lo aprobado.
    const direction = artDirection({
      age: imageAge,
      channel: book.channel ?? 'families',
      palette: story.palette,
      coloring: plan.contentType === 'coloring',
      style: style.slug,
      stylePrompt: style.promptModifier,
      contentType: plan.contentType,
    });

    // El dibujo que el adulto aprobó en el perfil del personaje es la referencia de sus rasgos.
    const savedDrawing = child.drawing as StoredDrawing | undefined;
    const approvedDrawing = savedDrawing?.imagePath;
    const drawingBytes = approvedDrawing
      ? await this.providers
          .storage()
          .download({ bucket: 'assets', path: approvedDrawing })
          .catch(() => new Uint8Array())
      : new Uint8Array();
    const sheetBase = `previews/${uid}/${bookId}/character-${Date.now().toString(36)}`;

    let characterPaths: { clean: string; preview: string };
    let fromDrawing = false;
    const useDrawing = book.useDrawing === true && drawingBytes.length > 0;
    // Sin «Usamos el dibujo de…», el dibujo del perfil sirve de referencia solo si salió de la
    // misma foto (o rasgos) que este libro: uno viejo traía anteojos o la edad de otra foto.
    const drawingFits = useDrawing || savedDrawing?.source === drawingSourceOf(book);
    const sheetCorrection = useDrawing ? null : correction;
    const sheetTraits = useDrawing ? (savedDrawing?.traits ?? traits) : traits;
    const sheetMustKeep = useDrawing ? (savedDrawing?.mustKeep ?? mustKeep) : mustKeep;
    // Un solo artista por libro (DECISIONS 264): el dibujo del perfil sirve tal cual solo si ya
    // está en el estilo y la edad del cuento. Si no, la lámina se dibuja en el estilo elegido y el
    // dibujo del perfil queda como referencia solo de rasgos (antes era gouache y adulto, y la
    // portada y las páginas lo copiaban cada una a su manera).
    if (
      useDrawing &&
      (savedDrawing?.styleId ?? PROFILE_DRAWING_STYLE) === style.slug &&
      savedDrawing?.age === imageAge
    ) {
      // «Usamos el dibujo de…»: la lámina es ese dibujo (copiado al libro, por si después se
      // actualiza en el perfil). No se genera otra imagen ni se gasta una generación.
      characterPaths = await this.store(sheetBase, {
        bytes: drawingBytes,
        mimeType: 'image/webp',
      });
      fromDrawing = true;
    } else {
      // Etapa 1: solo la lámina del personaje (1 imagen). La portada y las páginas se ilustran
      // cuando el adulto aprueba al personaje: si no se parece, no se gastan más imágenes.
      const description = useDrawing
        ? describeCharacter(String(child.name), imageAge, sheet, sheetTraits, sheetMustKeep)
        : characterDescription;
      // Con «Usamos el dibujo de…», la lámina en el estilo del cuento sale de ese dibujo ya
      // aprobado: se ilustra directo, como antes.
      fromDrawing = useDrawing;
      characterPaths = await this.styleSheet(uid, book, child, {
        key: styleSheetKey({
          style: style.slug,
          age: imageAge,
          traits: `${traitsKey(sheetTraits, sheetMustKeep)}${sheetCorrection ? `|${sheetCorrection}` : ''}`,
          drawing: drawingFits ? (approvedDrawing ?? null) : null,
          // Las fotos (los rasgos ya van aparte): no cambia al confirmar los rasgos.
          photo: characterBase(book),
          direction,
        }),
        style: style.slug,
        base: sheetBase,
        draw: async () =>
          (
            await this.drawCharacter(
              ai,
              track,
              limits,
              {
                prompt: buildIllustrationPrompt({
                  template: story.imagePromptTemplate,
                  scene: CHARACTER_REFERENCE_SCENE,
                  character: description,
                  style: style.promptModifier,
                  // Sin reglas de página (tercio para el texto, plano general): DECISIONS 288.
                  direction: characterSheetDirection(direction),
                }),
                stylePrompt: style.promptModifier,
                style: style.slug,
                character: { description, photo, morePhotos },
                references: [],
                traitReferences:
                  drawingFits && drawingBytes.length > 0
                    ? [{ bytes: drawingBytes, mimeType: 'image/webp' }]
                    : [],
                correction: sheetCorrection,
                aspectRatio: '3:4',
                seed: 0,
              },
              { age: imageAge, glasses: sheetTraits.glasses },
            )
          ).image,
      });
    }

    return {
      title: pages.title,
      stage: 'character',
      cover: null,
      character: {
        imagePath: characterPaths.clean,
        previewImagePath: characterPaths.preview,
        traits: sheetTraits,
        mustKeep: sheetMustKeep,
        approvedAt: null,
        ...(fromDrawing ? { fromDrawing: true } : {}),
        ...(sheetCorrection ? { correction: sheetCorrection } : {}),
        // La foto parece de otra edad que la del cuento (p. ej. un adulto que «cumple 12»).
        ...(photo && ageMismatch(sheet.apparentAge, storyAge)
          ? { ageMismatch: { apparent: sheet.apparentAge, entered: storyAge } }
          : {}),
      },
      characterImagePath: characterPaths.clean,
      pages: pages.pages.map((page) => ({
        index: page.index,
        text: page.text,
        illustrationPrompt: page.illustrationPrompt,
        imagePath: null,
        previewImagePath: null,
      })),
      storyId: story.slug,
      styleId: style.slug,
      photoId: characterKey(book),
      editorialKey: editorialKey(book),
      inputsKey: inputsKey(book),
      interiorPages: plan.interiorPages,
      artDirection: direction,
      activityPages: plan.activityPages,
      words: plan.words,
      pageLayout: layout,
      ...(plan.ageBand && plan.textBand ? { ageBand: plan.ageBand, textBand: plan.textBand } : {}),
      plan: storyPlan,
      generatedAt: new Date(),
    };
  }

  /** Ficha del personaje: de los rasgos elegidos (sin foto) o de la foto procesada. */
  private async characterOf(
    uid: string,
    book: BookData,
    age: number,
    ai: AIProvider,
    track: <T extends { usage?: GeneratedImage['usage'] }>(
      kind: UsageContext['kind'],
      result: T,
    ) => Promise<T>,
  ): Promise<{
    photo: ImageData | null;
    sheet: CharacterSheet;
    traits: CharacterTraits;
    mustKeep: MustKeepTrait[];
    /** La nota de «Ajustar el parecido» que va con esos rasgos (DECISIONS 288). */
    correction: string | null;
    /** Las otras fotos del libro (hasta 2): más ángulos para el parecido (DECISIONS 289). */
    morePhotos: ImageData[];
  }> {
    // Los rasgos que el adulto confirmó o corrigió tienen prioridad sobre los estimados: los de
    // este libro y, si no, los que corrigió antes para la misma foto (en otro cuento o en su
    // perfil). Antes cada cuento nuevo volvía a lo leído de la foto.
    const confirmed = confirmedTraits(book) ?? (await this.childCorrection(book));
    if (book.characterMode === 'avatar') {
      if (!book.avatar)
        throw new AppError(409, 'bad_request', 'Elige los rasgos del protagonista.');
      const traits = confirmed?.traits ?? { ...book.avatar, distinctive: null };
      return {
        photo: null,
        sheet: avatarToSheet(book.avatar, age),
        traits,
        mustKeep: confirmed?.mustKeep ?? defaultMustKeep(traits),
        correction: confirmed?.note ?? null,
        morePhotos: [],
      };
    }
    const fromPhoto = await this.characterFor(uid, book.photoIds[0] ?? '', ai, track);
    const traits = confirmed?.traits ?? { ...fromPhoto.traits, distinctive: null };
    return {
      ...fromPhoto,
      traits,
      mustKeep: confirmed?.mustKeep ?? defaultMustKeep(traits),
      correction: confirmed?.note ?? null,
      morePhotos: await this.photosById(uid, book.photoIds.slice(1, 3)),
    };
  }

  /** Fotos procesadas vigentes (las que no están se saltean): más ángulos para el parecido. */
  private async photosById(uid: string, photoIds: readonly string[]): Promise<ImageData[]> {
    const storage = this.providers.storage();
    const photos = await Promise.all(
      photoIds.map(async (photoId) => {
        const data = (await this.db.collection(COLLECTIONS.photos).doc(photoId).get()).data();
        if (
          data?.ownerUid !== uid ||
          data.status !== 'valid' ||
          typeof data.processedPath !== 'string'
        ) {
          return null;
        }
        const bytes = await storage
          .download({ bucket: 'photos', path: data.processedPath })
          .catch(() => new Uint8Array());
        return bytes.length > 0 ? { bytes, mimeType: 'image/jpeg' } : null;
      }),
    );
    return photos.filter((photo): photo is ImageData => photo !== null);
  }

  /** Rasgos que el adulto corrigió para esta misma foto (o rasgos) en otro cuento o su perfil. */
  private async childCorrection(
    book: BookData,
  ): Promise<{ traits: CharacterTraits; mustKeep: MustKeepTrait[]; note: string | null } | null> {
    if (!book.childId) return null;
    const child = (await this.db.collection(COLLECTIONS.children).doc(book.childId).get()).data();
    const saved = child?.correctedTraits as
      | {
          base?: string;
          traits?: CharacterTraits;
          mustKeep?: MustKeepTrait[];
          note?: string | null;
        }
      | undefined;
    if (!saved?.traits || saved.base !== characterBase(book)) return null;
    return {
      traits: saved.traits,
      mustKeep: saved.mustKeep ?? defaultMustKeep(saved.traits),
      note: saved.note ?? null,
    };
  }

  /** Foto procesada del protagonista y su ficha (se calcula una vez y se guarda en la foto). */
  private async characterFor(
    uid: string,
    photoId: string,
    ai: AIProvider,
    track: <T extends { usage?: GeneratedImage['usage'] }>(
      kind: UsageContext['kind'],
      result: T,
    ) => Promise<T>,
  ): Promise<{ photo: ImageData; sheet: CharacterSheet; traits: Avatar }> {
    const ref = this.db.collection(COLLECTIONS.photos).doc(photoId);
    const data = (await ref.get()).data();
    if (
      data?.ownerUid !== uid ||
      data.status !== 'valid' ||
      typeof data.processedPath !== 'string'
    ) {
      throw new AppError(
        409,
        'bad_request',
        'La foto del protagonista ya no está disponible. Sube otra.',
      );
    }
    const photo: ImageData = {
      bytes: await this.providers
        .storage()
        .download({ bucket: 'photos', path: data.processedPath }),
      mimeType: 'image/jpeg',
    };
    const saved = data.characterSheet as CharacterSheet | null | undefined;
    const savedTraits = data.characterTraits as Avatar | null | undefined;
    if (saved && savedTraits) return { photo, sheet: saved, traits: savedTraits };
    let described: Awaited<ReturnType<AIProvider['text']['describeCharacter']>>;
    try {
      described = await ai.text.describeCharacter(photo);
    } catch (error) {
      // La IA rechazó la foto: no es una caída del servicio, la persona puede probar otra o elegir rasgos.
      if (error instanceof ProviderError && error.message.includes('bloqueado por seguridad')) {
        throw Object.assign(
          new AppError(
            422,
            'photo_unreadable',
            'No pudimos leer esta foto. Prueba con otra o elige los rasgos del personaje.',
          ),
          { cause: error },
        );
      }
      throw error;
    }
    const { sheet, traits } = await track('character', described);
    // Se guarda en la foto: se borra con ella.
    await ref.update({ characterSheet: sheet, characterTraits: traits, updatedAt: new Date() });
    return { photo, sheet, traits };
  }

  private async illustration(
    ai: AIProvider,
    track: <T extends { usage?: GeneratedImage['usage'] }>(
      kind: UsageContext['kind'],
      result: T,
    ) => Promise<T>,
    limits: AiLimits,
    request: Parameters<AIProvider['image']['generateIllustration']>[0],
    /** Intentos con el control de calidad (la hoja del personaje admite uno más). */
    maxAttempts = 3,
    /**
     * Portada y páginas de la muestra: si ningún intento pasa y todos los rechazos son solo de
     * calidad (letras, zona del título, técnica, manos), se queda con el último intento en vez de
     * tirar la muestra entera; vuelve con `redraw` para que el pedido lo dibuje de nuevo
     * (DECISIONS 382). Los rechazos de seguridad siguen fallando.
     */
    keepBest = false,
  ): Promise<{ image: ImageData; redraw?: boolean }> {
    // Una tapa a color de un libro para colorear no se controla contra la técnica de contornos.
    const coloringCover =
      request.cover === true &&
      imageCheckFor({ style: request.style, stylePrompt: request.stylePrompt }).grayscale === true;
    let checks = 0;
    // El último intento que solo falló por calidad (sin ninguna categoría de seguridad).
    let fallback: { image: ImageData } | null = null;
    const attempt = withModeratedRetry(
      async (attempt) => {
        // Cada imagen es la parte cara: se verifica el tope antes de pedirla.
        await this.budget.ensureAvailable(limits);
        try {
          // El control rechaza sobre todo texto o números legibles (calendarios, carteles, relojes)
          // y manos o caras deformes: en los reintentos se pide evitarlos de forma explícita.
          const generated = await track(
            'illustration',
            await ai.image.generateIllustration(
              attempt === 1
                ? request
                : {
                    ...request,
                    // Tercer intento: sin objetos que llevan letras (un aula con pizarrón y
                    // carteles fallaba los tres intentos por «text»; DECISIONS 323).
                    prompt:
                      attempt === 2
                        ? `${request.prompt} ${RETRY_HINT}`
                        : `${request.prompt} ${RETRY_HINT} ${NO_TEXT_OBJECTS_HINT}`,
                  },
            ),
          );
          return { image: { bytes: generated.bytes, mimeType: generated.mimeType } };
        } catch (error) {
          // El motivo real viaja como causa: la auditoría lo guarda para el admin.
          if (error instanceof ProviderError) throw generationFailed(error);
          throw error;
        }
      },
      async ({ image }) => {
        checks += 1;
        const verdict = await track(
          'moderation',
          await ai.image.moderateImage(image, {
            style: coloringCover
              ? null
              : mediumFor({ style: request.style, stylePrompt: request.stylePrompt }),
            ...(request.cover ? { cover: true } : {}),
            ...(request.textZone ? { textZone: request.textZone } : {}),
          }),
        );
        if (!verdict.allowed) {
          // Diagnóstico: el motivo y, fuera de producción, la imagen rechazada (sin esto la
          // auditoría solo dice «text» y no hay forma de ver qué texto detectó el control).
          const debugPath =
            process.env.APP_ENV !== 'production'
              ? `debug/rejected/${Date.now().toString(36)}-${String(checks)}.webp`
              : null;
          this.log.warn(
            { categories: verdict.categories, attempt: checks, debugPath },
            'image rejected by quality control',
          );
          if (debugPath) {
            await this.providers
              .storage()
              .upload({ bucket: 'assets', path: debugPath }, image.bytes, image.mimeType)
              .catch(() => undefined);
          }
        }
        if (!verdict.allowed && onlyQualityRejection(verdict.categories)) {
          fallback = { image };
        }
        // Estilo o zona del título: se rehace, pero en el último intento se acepta (no se pierde
        // la muestra por una cara un poco alta; DECISIONS 283).
        return checks >= 3 && !verdict.allowed && onlySoftRejection(verdict.categories)
          ? { ...verdict, allowed: true }
          : verdict;
      },
      // Tres intentos: una página que falla el control no tiene que tirar toda la muestra.
      maxAttempts,
    );
    if (!keepBest) return attempt;
    try {
      return await attempt;
    } catch (error) {
      const kept = fallback as { image: ImageData } | null;
      const details =
        error instanceof AppError
          ? (error.details as { reason?: string; categories?: string[] } | undefined)
          : undefined;
      // Conservador: ningún intento tuvo un rechazo que no fuera de calidad.
      const quality =
        details?.reason === 'quality' && onlyQualityRejection(details.categories ?? []);
      if (!kept || !quality) throw error;
      this.log.warn(
        { categories: details.categories },
        'image kept after quality-only rejections (order redraws it)',
      );
      return { image: kept.image, redraw: true };
    }
  }

  /** Guarda la versión limpia y la que tiene marca de agua. */
  private async store(
    base: string,
    image: ImageData,
    /** Marca de agua tenue: páginas para colorear (DECISIONS 283). */
    faint = false,
  ): Promise<{ clean: string; preview: string }> {
    const storage = this.providers.storage();
    const clean = `${base}.webp`;
    const preview = `${base}-preview.webp`;
    const [cleanBytes, previewBytes] = await Promise.all([
      encodeIllustration(image.bytes),
      watermarkPreview(image.bytes, faint ? { faint: true } : {}),
    ]);
    await Promise.all([
      storage.upload({ bucket: 'assets', path: clean }, cleanBytes, 'image/webp'),
      storage.upload({ bucket: 'assets', path: preview }, previewBytes, 'image/webp'),
    ]);
    return { clean, preview };
  }

  /** Registro de control de calidad del libro (sin datos del niño). */
  /** "Tu muestra está lista" (una vez por libro), por si se fue de la página mientras tanto. */
  /**
   * Trabajo programado (cada 5 minutos): arranca las muestras que esperan en la fila, en orden
   * de llegada, mientras haya presupuesto de IA. Cada una se toma con una transacción (dos
   * pasadas simultáneas no generan dos veces) y, al terminar, el correo avisa que está lista.
   */
  async processQueue(max = QUEUE_BATCH): Promise<{ started: number; waiting: number }> {
    const queued = await this.db
      .collection(COLLECTIONS.books)
      .where('status', '==', 'preview_queued')
      .orderBy('queuedAt')
      .limit(max)
      .get();
    if (queued.empty) return { started: 0, waiting: 0 };
    const limits = await this.budget.limits();
    if (!(await this.budget.available(limits, false))) {
      this.log.info({ waiting: queued.size }, 'preview queue waiting for AI budget');
      return { started: 0, waiting: queued.size };
    }

    const claimed: { bookId: string; book: BookData }[] = [];
    for (const doc of queued.docs) {
      const book = await this.db.runTransaction(async (tx) => {
        const current = (await tx.get(doc.ref)).data() as BookData | undefined;
        if (current?.status !== 'preview_queued') return null;
        tx.update(doc.ref, {
          status: 'preview_generating',
          previewStartedAt: new Date(),
          updatedAt: new Date(),
        });
        return current;
      });
      if (book) claimed.push({ bookId: doc.id, book });
    }

    const results = await Promise.allSettled(
      claimed.map(({ bookId, book }) =>
        book.queuedStep === 'illustrations'
          ? this.illustrate(book.ownerUid, bookId, limits, false)
          : this.runPreview(book.ownerUid, bookId, limits, {
              startedAt: Date.now(),
              notify: true,
            }),
      ),
    );
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        // El libro ya volvió a su estado (con el error a la vista) y la falla quedó auditada.
        this.log.error(
          { err: result.reason, bookId: claimed[index]?.bookId },
          'queued preview failed',
        );
      }
    });
    this.log.info({ started: claimed.length }, 'preview queue processed');
    return { started: claimed.length, waiting: queued.size - claimed.length };
  }

  private async notifyPreviewReady(uid: string, bookId: string) {
    if (!this.notifier) return;
    const book = (await this.bookRef(bookId).get()).data() ?? {};
    const childId = typeof book.childId === 'string' ? book.childId : null;
    const child = childId
      ? (await this.db.collection(COLLECTIONS.children).doc(childId).get()).data()
      : undefined;
    const title = (book.preview as { title?: string } | null)?.title;
    const saved: unknown = book.language;
    const language = saved === 'en' || saved === 'pt' ? saved : 'es';
    if (!title || typeof child?.name !== 'string') return;
    await this.notifier.notify({
      key: `book:${bookId}:preview_ready`,
      template: 'preview_ready',
      uid,
      data: {
        childName: child.name,
        bookTitle: title,
        url: this.notifier.createUrl(language, bookId),
      },
    });
  }

  /**
   * "¿Qué mejorarías?" después de la muestra. Un evento por motivo y por libro (repetir la
   * respuesta no suma de nuevo): sale en el panel de Calidad junto a los demás códigos.
   */
  async feedback(uid: string, bookId: string, reasons: readonly PreviewFeedbackReason[]) {
    await this.ownedBook(uid, bookId);
    const events = this.bookRef(bookId).collection(COLLECTIONS.qaEvents);
    await Promise.all(
      [...new Set(reasons)].map((reason) => {
        const event: QaEvent = { code: `feedback_${reason}`, at: new Date(), detail: null };
        return events.doc(`feedback_${reason}`).set(event);
      }),
    );
    return { saved: true as const };
  }

  private async qaEvent(bookId: string, code: QaEvent['code'], detail: QaEvent['detail'] = null) {
    const event: QaEvent = { code, at: new Date(), detail };
    await this.bookRef(bookId).collection(COLLECTIONS.qaEvents).add(event);
  }

  // ------------------------------------------------- aprobación del personaje

  /** "Sí, es así": se ilustran la portada y las primeras páginas con la lámina aprobada. */
  async approveCharacter(uid: string, bookId: string, anonymous: boolean): Promise<PublicPreview> {
    const limits = await this.budget.limits();
    if (anonymous && limits.illustrationsRequireAccount) {
      throw new AppError(
        403,
        'account_required',
        'Crea tu cuenta gratis para ver la portada y las páginas ilustradas.',
      );
    }
    const { ref, book, preview } = await this.readyBook(uid, bookId);
    if ((preview.stage ?? 'complete') !== 'character' || !preview.character) {
      throw new AppError(409, 'bad_request', 'El personaje ya está aprobado.');
    }
    // Aprobar confirma los rasgos para esta foto y estas elecciones: si cambiaron, primero se
    // crea la muestra de nuevo.
    if (isStale(preview, book)) {
      throw new AppError(409, 'bad_request', 'Cambiaste tus elecciones: crea la muestra de nuevo.');
    }
    // Sin presupuesto de IA hoy: las ilustraciones esperan en la fila (se avisa por correo).
    const queue = !(await this.budget.available(limits));
    // Bloqueo: mientras se ilustra, el libro queda "generando" (la web lo sigue en vivo).
    await this.db.runTransaction(async (tx) => {
      const current = (await tx.get(ref)).data() as BookData | undefined;
      if (current?.status !== 'preview_ready') {
        throw new AppError(409, 'bad_request', 'Ya estamos ilustrando esta vista previa.');
      }
      tx.update(
        ref,
        queue
          ? { status: 'preview_queued', queuedAt: new Date(), queuedStep: 'illustrations' }
          : { status: 'preview_generating', previewStartedAt: new Date() },
      );
    });
    if (queue) {
      this.log.warn({ bookId }, 'illustrations queued: AI budget exhausted');
      return this.get(uid, bookId);
    }
    return this.illustrate(uid, bookId, limits, anonymous);
  }

  /**
   * Ilustra la portada y las primeras páginas con la lámina aprobada (el libro ya está en
   * preview_generating). Si el presupuesto se acaba a mitad de camino, vuelve a la fila.
   */
  private async illustrate(
    uid: string,
    bookId: string,
    limits: AiLimits,
    anonymous: boolean,
  ): Promise<PublicPreview> {
    const illustrateStartedAt = Date.now();
    const { ref, book } = await this.ownedBook(uid, bookId);
    const preview = book.preview;
    if (!preview?.character) {
      await ref.update({
        status: book.preview ? 'preview_ready' : 'draft',
        previewStartedAt: null,
      });
      throw new AppError(409, 'bad_request', 'Primero genera la vista previa.');
    }
    try {
      const { story, style, child, imageAge } = await this.context(uid, book, preview);
      const ai = this.providers.ai();
      const track = this.tracker(uid, bookId, limits);
      const { sheet } = await this.characterOf(uid, book, Number(child.age), ai, track);
      const { traits, mustKeep } = preview.character;
      const requested = describeCharacter(String(child.name), imageAge, sheet, traits, mustKeep);
      const storage = this.providers.storage();
      const lamina: ImageData = {
        bytes: await storage.download({ bucket: 'assets', path: preview.character.imagePath }),
        mimeType: 'image/webp',
      };
      // Ficha visual fija (DECISIONS 345): se lee la lámina aprobada una vez y desde ahí la tapa,
      // las páginas, la revisión y el pedido dibujan lo que se ve en la lámina (≈ US$0,003).
      // Si falla, se sigue como antes, con la descripción del pedido.
      const look =
        preview.character.look ?? (await this.lookOf(ai, track, lamina, requested, bookId));
      const description = look
        ? describeLookCharacter(String(child.name), imageAge, look, traits)
        : requested;
      const reviewMustKeep: readonly string[] = look ? lookMustKeep(look, traits) : mustKeep;
      // Acompañante que se repite (abuela, mascota): su lámina, una vez y con el mismo estilo,
      // es la segunda referencia de cada ilustración (DECISIONS 117).
      // Con la edad que dio el pedido («Clara, su hermana de 7»): el plan la dibujaba adolescente.
      const plannedCompanion = preview.plan?.companion ?? null;
      const companionPlan = plannedCompanion
        ? withStatedAge(
            plannedCompanion,
            statedAge(plannedCompanion.name, [
              book.channel === 'events' || book.channel === 'professionals'
                ? null
                : (child.bestFriendName as string | null | undefined),
              book.memories?.companion,
              book.memories?.moment,
            ]),
          )
        : null;
      const companion = companionPlan
        ? {
            ...companionPlan,
            image: (
              await this.illustration(ai, track, limits, {
                prompt: buildIllustrationPrompt({
                  template: story.imagePromptTemplate,
                  scene: companionReferenceScene(companionPlan),
                  character: companionPlan.look,
                  style: style.promptModifier,
                  direction: withCurrentGuards(preview.artDirection),
                }),
                stylePrompt: style.promptModifier,
                style: style.slug,
                character: { description: companionPlan.look, photo: null },
                references: [lamina],
                aspectRatio: '3:4',
                seed: 0,
              })
            ).image,
          }
        : null;
      // La persona del elenco que más se repite (el profe) tiene su lámina, como el acompañante.
      // En la muestra se dibuja solo si aparece en las páginas que se ilustran ahora; si no, la
      // dibuja el pedido (así no se gasta en muestras que no la necesitan).
      const castMember = mainCastMember(preview.plan);
      const sceneOf = (index: number) =>
        preview.plan?.scenes.find((scene) => scene.pageIndex === index);
      const withCast = (index: number) =>
        castMember !== null && sceneIncludes(sceneOf(index), castMember.role);
      const castImage =
        castMember &&
        preview.pages.slice(0, PREVIEW_ILLUSTRATED_PAGES).some((page) => withCast(page.index))
          ? (
              await this.illustration(ai, track, limits, {
                prompt: buildIllustrationPrompt({
                  template: story.imagePromptTemplate,
                  scene: companionReferenceScene(castMemberSheet(castMember)),
                  character: castMemberSheet(castMember).look,
                  style: style.promptModifier,
                  direction: withCurrentGuards(preview.artDirection),
                }),
                stylePrompt: style.promptModifier,
                style: style.slug,
                character: { description: castMemberSheet(castMember).look, photo: null },
                references: [lamina],
                aspectRatio: '3:4',
                seed: 0,
              })
            ).image
          : null;
      const sceneCharacter = companion
        ? `${description}\n${companionNote(companion)}`
        : description;
      const illustrate = (
        scene: string,
        seed: number,
        cast = false,
        cover = false,
        zone: PageLayout | null = null,
      ) =>
        this.illustration(
          ai,
          track,
          limits,
          {
            prompt: buildIllustrationPrompt({
              template: story.imagePromptTemplate,
              scene:
                cast && castMember
                  ? `${scene}${cover ? coverCastNote(castMember) : castSheetNote(castMember)}`
                  : scene,
              character: sceneCharacter,
              style: style.promptModifier,
              direction: withCurrentGuards(preview.artDirection),
            }),
            stylePrompt: style.promptModifier,
            style: style.slug,
            // La lámina aprobada es la única referencia del personaje, como en el libro final: la
            // foto cruda volvía a envejecerlo o a deshacer lo corregido (DECISIONS 288).
            character: { description, photo: null },
            correction: preview.character?.correction ?? null,
            references: [
              lamina,
              ...(companion ? [companion.image] : []),
              ...(cast && castImage ? [castImage] : []),
            ],
            // Dibujo arriba y texto abajo: la ilustración con su forma real (DECISIONS 354).
            aspectRatio: artAspectOf(zone),
            // La portada y las páginas pueden ir a imprenta: 2K (~220 dpi a 21×28; DECISIONS 071).
            resolution: '2K',
            seed,
            ...(cover ? { cover: true } : {}),
            ...textZoneOf(zone),
          },
          3,
          true,
        );
      // Armado de cada página (mide el texto con la letra de la edad): pide la zona libre y después
      // se controla que no haya caras debajo del texto (DECISIONS 300).
      const typographyNow =
        preview.ageBand && preview.textBand
          ? storyTypography(preview.ageBand, preview.textBand, book.language)
          : null;
      const pageLayouts = preview.pages.slice(0, PREVIEW_ILLUSTRATED_PAGES).map((page) =>
        pageLayout({
          layout: preview.pageLayout ?? null,
          words: countWords(page.text),
          pageIndex: page.index,
          contentType: book.contentType ?? 'story',
          text: page.text,
          typography: typographyNow,
        }),
      );
      const pageScenes = [
        coverScene(
          preview.pages[0]?.illustrationPrompt,
          preview.title,
          coverSetting(preview.plan),
          coverOutfit(preview.plan),
          coverProps(preview.plan),
          isMischiefStory(story) ? book.memories?.moment : null,
        ),
        ...preview.pages.slice(0, PREVIEW_ILLUSTRATED_PAGES).map(
          (page, at) =>
            // Biblia visual (objetos, lugar, ropa especial y encuadre de la escena) y el espacio
            // para el texto según el armado (zona calma, papel fundido o entera).
            `${page.illustrationPrompt}${sceneVisuals(preview.plan, page.index)}${
              look && !sceneOutfit(preview.plan, sceneOf(page.index))
                ? pageOutfitNote(preview.plan, sceneOf(page.index), look)
                : ''
            }${pageLayouts[at] ? sceneNoteFor(pageLayouts[at], page.text) : ''}`,
        ),
      ];
      // Índice de cada imagen: 0 la portada, 1.. las páginas (como en el pedido).
      // La tapa lleva la lámina del secundario si ya se dibujó (DECISIONS 387).
      const castOn = (image: number) =>
        image === 0 ? castImage !== null : withCast(preview.pages[image - 1]?.index ?? -1);
      // Todas usan la lámina aprobada como referencia, así que se generan en paralelo.
      const drawn = await Promise.all(
        pageScenes.map((scene, image) =>
          illustrate(
            scene,
            image === 0 ? 1 : (preview.pages[image - 1]?.index ?? 0) + 2,
            castOn(image),
            image === 0,
            image === 0 || !preview.pages[image - 1]?.text.trim()
              ? null
              : (pageLayouts[image - 1] ?? null),
          ),
        ),
      );
      // Revisión automática de la muestra (apagada por defecto, `reviewPreviews`): la misma de
      // cada página del pedido y, si pide reparar el dibujo, una imagen nueva.
      if (limits.reviewPreviews) {
        await Promise.all(
          drawn.map(async (result, image) => {
            const page = image === 0 ? null : preview.pages[image - 1];
            const scene = page ? (sceneOf(page.index) ?? null) : null;
            let review: Awaited<ReturnType<AIProvider['text']['reviewPage']>>;
            try {
              review = await track(
                'review',
                await ai.text.reviewPage({
                  pageIndex: image,
                  text: page?.text ?? null,
                  image: result.image,
                  reference: lamina,
                  character: description,
                  mustKeep: reviewMustKeep,
                  scene,
                  visualBible: scene ? visualBibleCheck(preview.plan, scene) : '',
                  secondaries:
                    image === 0
                      ? coverSecondaryCheck({ companion, cast: preview.plan?.cast ?? null })
                      : secondaryCheck({
                          companion,
                          cast: preview.plan?.cast ?? null,
                          scene,
                        }),
                }),
              );
            } catch (error) {
              this.log.warn({ err: error, bookId, image }, 'preview page review failed');
              return;
            }
            if (review.status !== 'repair' || review.repairTarget !== 'illustration_only') return;
            const expected = review.continuityChecks
              .filter((check) => check.expected !== check.observed)
              .map((check) => `${check.trait} ${check.expected}`);
            const hint = expected.length ? expected.join(', ') : 'the scene matches the page';
            drawn[image] = await illustrate(
              `${pageScenes[image] ?? ''} Make sure that: ${hint}.`,
              100 + image,
              castOn(image),
              image === 0,
              image === 0 || !page?.text.trim() ? null : (pageLayouts[image - 1] ?? null),
            );
            await this.qaEvent(bookId, 'page_repair', {
              pageIndex: image,
              attemptCount: 1,
              finalStatus: 'repaired',
              preview: true,
            });
          }),
        );
      }
      const [cover, ...illustrated] = drawn;
      if (!cover) throw new Error('Falta la portada de la muestra.');

      const folder = `previews/${uid}/${bookId}`;
      const version = Date.now().toString(36);
      const coverPaths = await this.store(`${folder}/cover-${version}`, cover.image);
      // Imágenes que se mostraron sin pasar el control (solo por calidad): el pedido las redibuja.
      const redrawn = drawn.flatMap((result, image) => (result.redraw ? [image] : []));
      if (redrawn.length > 0) {
        await this.qaEvent(bookId, 'preview_quality_fallback', { images: redrawn.join(',') });
      }
      const companionPaths = companion
        ? await this.store(`${folder}/companion-${version}`, companion.image)
        : null;
      const castPaths = castImage ? await this.store(`${folder}/cast-${version}`, castImage) : null;
      const pages = await Promise.all(
        preview.pages.map(async (page, index) => {
          const image = illustrated[index];
          if (!image) return page;
          const paths = await this.store(
            `${folder}/page-${String(index)}-${version}`,
            image.image,
            book.contentType === 'coloring',
          );
          return {
            ...page,
            imagePath: paths.clean,
            previewImagePath: paths.preview,
            ...(image.redraw ? { redraw: true } : {}),
          };
        }),
      );
      await ref.update({
        status: 'preview_ready',
        previewStartedAt: null,
        'preview.stage': 'complete',
        'preview.cover': {
          imagePath: coverPaths.clean,
          previewImagePath: coverPaths.preview,
          ...(cover.redraw ? { redraw: true } : {}),
        },
        'preview.pages': pages,
        'preview.character.approvedAt': new Date(),
        'preview.character.look': look,
        'preview.companion':
          companion && companionPaths
            ? { name: companion.name, look: companion.look, imagePath: companionPaths.clean }
            : null,
        'preview.castSheet':
          castMember && castPaths ? { role: castMember.role, imagePath: castPaths.clean } : null,
        // Los rasgos aprobados sobreviven a una nueva muestra (mientras no cambie la foto o los rasgos).
        'preview.photoId': characterKey({
          ...book,
          characterTraits: traits,
          mustKeep,
          characterBase: characterBase(book),
        }),
        characterTraits: traits,
        mustKeep,
        characterBase: characterBase(book),
        updatedAt: new Date(),
      });
      await this.qaEvent(bookId, 'character_approved', { mustKeep: mustKeep.length });
      await this.timings.track('illustrate', book.previewStartedAt ?? illustrateStartedAt);
      if (!anonymous) await this.notifyPreviewReady(uid, bookId);
    } catch (error) {
      if (isBudgetExceeded(error)) {
        this.log.warn({ bookId }, 'illustrations back to the queue: AI budget exhausted');
        await ref.update({
          status: 'preview_queued',
          queuedAt: new Date(),
          queuedStep: 'illustrations',
          previewStartedAt: null,
        });
        return this.get(uid, bookId);
      }
      await ref.update({ status: 'preview_ready', previewStartedAt: null });
      await this.auditAiError('preview', bookId, error);
      throw error instanceof AppError ? error : generationFailed(error);
    }
    return this.get(uid, bookId);
  }

  /**
   * "Corregir rasgos": guarda los rasgos y los que no pueden cambiar, y vuelve a dibujar la
   * lámina (cuenta como regeneración). Las ilustraciones anteriores dejan de valer.
   */
  async updateCharacter(
    uid: string,
    bookId: string,
    traits: CharacterTraits,
    mustKeep: MustKeepTrait[],
    note: string | null = null,
  ): Promise<PublicPreview> {
    const limits = await this.budget.limits();
    await this.budget.ensureAvailable(limits);
    const { ref, book, preview } = await this.readyBook(uid, bookId);
    const ai = this.providers.ai();
    // El rasgo distintivo y la nota del ajuste son texto libre: se moderan juntos.
    const freeText = [traits.distinctive, note].filter(Boolean).join('\n');
    if (freeText) {
      const verdict = await ai.text.moderateText(freeText, { purpose: 'correction' });
      if (verdict.usage) {
        await this.budget.record(
          verdict.usage,
          { kind: 'moderation', ownerUid: uid, bookId },
          limits,
        );
      }
      if (!verdict.allowed) {
        throw new AppError(
          422,
          'validation_failed',
          'Ese rasgo no se puede usar. Cámbialo e intenta de nuevo.',
        );
      }
    }
    // Un ajuste del parecido usa uno de los del libro y cuenta para los topes por día y semana.
    await this.reserveAdjustment(uid, ref, limits);
    const fixStartedAt = Date.now();

    try {
      const { story, style, child, imageAge } = await this.context(uid, book, preview);
      const track = this.tracker(uid, bookId, limits);
      const { photo, sheet, morePhotos } = await this.characterOf(
        uid,
        book,
        Number(child.age),
        ai,
        track,
      );
      const description = describeCharacter(String(child.name), imageAge, sheet, traits, mustKeep);
      // Las notas se suman: corregir el pelo no deshace «sin anteojos» (DECISIONS 288).
      const correction = joinCorrections(preview.character?.correction, note);
      // Se edita la lámina actual (cambia solo lo pedido) en vez de dibujar otro personaje.
      const current = preview.character?.imagePath
        ? await this.providers
            .storage()
            .download({ bucket: 'assets', path: preview.character.imagePath })
            .catch(() => new Uint8Array())
        : new Uint8Array();
      const { image } = await this.drawCharacter(
        ai,
        track,
        limits,
        {
          prompt: buildIllustrationPrompt({
            template: story.imagePromptTemplate,
            scene: CHARACTER_REFERENCE_SCENE,
            character: description,
            style: style.promptModifier,
            direction: characterSheetDirection(withCurrentGuards(preview.artDirection)),
          }),
          stylePrompt: style.promptModifier,
          style: style.slug,
          character: { description, photo, morePhotos },
          references: [],
          correction,
          editOf: current.length > 0 ? { bytes: current, mimeType: 'image/webp' } : null,
          aspectRatio: '3:4',
          seed: Date.now() % 100_000,
        },
        { age: imageAge, glasses: traits.glasses },
      );
      const paths = await this.store(
        `previews/${uid}/${bookId}/character-${Date.now().toString(36)}`,
        image,
      );
      const storage = this.providers.storage();
      // Lo anterior (lámina e ilustraciones) ya no corresponde a este personaje.
      const stale = [
        preview.character?.imagePath,
        preview.character?.previewImagePath,
        preview.cover?.imagePath,
        preview.cover?.previewImagePath,
        ...preview.pages.flatMap((page) => [page.imagePath, page.previewImagePath]),
      ].filter((path): path is string => typeof path === 'string');
      const updatedBook = {
        ...book,
        characterTraits: traits,
        mustKeep,
        characterBase: characterBase(book),
      };
      await ref.update({
        'preview.stage': 'character',
        'preview.cover': null,
        'preview.character': {
          imagePath: paths.clean,
          previewImagePath: paths.preview,
          traits,
          mustKeep,
          approvedAt: null,
          // Corregir rasgos no cambia la foto: el aviso de edad sigue.
          ...(preview.character?.ageMismatch ? { ageMismatch: preview.character.ageMismatch } : {}),
          ...(correction ? { correction } : {}),
        },
        'preview.characterImagePath': paths.clean,
        'preview.pages': preview.pages.map((page) => ({
          ...page,
          imagePath: null,
          previewImagePath: null,
        })),
        'preview.photoId': characterKey(updatedBook),
        characterTraits: traits,
        mustKeep,
        characterBase: updatedBook.characterBase,
        characterNote: correction,
        updatedAt: new Date(),
      });
      await Promise.all(stale.map((path) => storage.delete({ bucket: 'assets', path })));
      // La corrección sigue en sus próximos cuentos con esta foto (o estos rasgos).
      if (book.childId) {
        await this.db.collection(COLLECTIONS.children).doc(book.childId).update(
          'correctedTraits',
          { base: updatedBook.characterBase, traits, mustKeep, note: correction },
          // La lámina guardada de este estilo ya no corresponde: el próximo cuento la redibuja.
          new FieldPath('styleSheets', style.slug),
          FieldValue.delete(),
          'updatedAt',
          new Date(),
        );
      }
      await this.qaEvent(bookId, 'character_corrected', { mustKeep: mustKeep.length });
      await this.timings.track('character_fix', fixStartedAt);
    } catch (error) {
      await ref.update({ regenerationsUsed: FieldValue.increment(-1) });
      await this.refundUserQuota(uid);
      await this.auditAiError('preview', bookId, error);
      throw error instanceof AppError ? error : generationFailed(error);
    }
    return this.get(uid, bookId);
  }

  // --------------------------------------------- dibujo del personaje (perfil, sin cuento)

  private async ownedChild(uid: string, childId: string) {
    const ref = this.db.collection(COLLECTIONS.children).doc(childId);
    const child = (await ref.get()).data();
    if (child?.ownerUid !== uid) throw notFound();
    return { ref, child };
  }

  /** La foto vigente más reciente del personaje (de cualquier cuento o subida en su perfil). */
  private async latestChildPhoto(uid: string, childId: string) {
    return (await this.childPhotoDocs(uid, childId))[0] ?? null;
  }

  /** Sus fotos vigentes, la más reciente primero. */
  private async childPhotoDocs(uid: string, childId: string) {
    const snapshot = await this.db
      .collection(COLLECTIONS.photos)
      .where('ownerUid', '==', uid)
      .where('childId', '==', childId)
      .get();
    const now = Date.now();
    const time = (value: unknown) => toDate(value)?.getTime() ?? 0;
    return snapshot.docs
      .filter(
        (doc) =>
          doc.get('status') === 'valid' &&
          typeof doc.get('processedPath') === 'string' &&
          (toDate(doc.get('expiresAt'))?.getTime() ?? Infinity) > now,
      )
      .sort((a, b) => time(b.get('createdAt')) - time(a.get('createdAt')));
  }

  /** Estado del dibujo del personaje: el actual, uno nuevo por aprobar y si se puede crear. */
  async childDrawing(uid: string, childId: string, options: { free?: boolean } = {}) {
    const { child } = await this.ownedChild(uid, childId);
    const storage = this.providers.storage();
    const url = async (path: unknown) =>
      typeof path === 'string'
        ? (await storage.signedDownloadUrl({ bucket: 'assets', path }, IMAGE_URL_SECONDS)).url
        : null;
    const drawing = child.drawing as StoredDrawing | undefined;
    const candidate = child.drawingCandidate as StoredDrawing | undefined;
    const photoDoc = await this.latestChildPhoto(uid, childId);
    const avatar = child.avatar as Avatar | undefined;
    const base = drawingBase(photoDoc, avatar);
    // Los rasgos del último dibujo solo si se dibujó con la foto (o los rasgos) de ahora; si no,
    // los que leímos de la foto vigente (p. ej. sin los anteojos de una foto ya borrada).
    const last = [candidate, drawing].find((item) => item?.source === base.source && item.traits);
    const alternatives = candidate ? ((child.drawingAlternatives ?? []) as StoredDrawing[]) : [];
    return {
      imageUrl: await url(drawing?.previewImagePath),
      candidateUrl: await url(candidate?.previewImagePath),
      alternativeUrls: (
        await Promise.all(alternatives.map((item) => url(item.previewImagePath)))
      ).filter((item): item is string => item !== null),
      traits: last?.traits ?? base.traits,
      mustKeep: last?.mustKeep ?? (base.traits ? defaultMustKeep(base.traits) : []),
      canDraw: Boolean(avatar) || photoDoc !== null,
      // Personaje gratis (DECISIONS 379): la franja de marca la pone el navegador.
      shareImageUrl: options.free ? await url(candidate?.imagePath ?? drawing?.imagePath) : null,
    };
  }

  async setChildAvatar(uid: string, childId: string, avatar: Avatar) {
    const { ref } = await this.ownedChild(uid, childId);
    await ref.update({ avatar, updatedAt: new Date() });
    return { saved: true as const };
  }

  /**
   * «Crear su dibujo» / «Actualizar su dibujo»: una lámina nueva con sus fotos vigentes (o sus
   * rasgos), con el mismo proceso que la muestra. Queda por aprobar; cuenta para los topes.
   */
  async generateChildDrawing(
    uid: string,
    childId: string,
    input: { traits: CharacterTraits | null; mustKeep: MustKeepTrait[]; note: string | null },
    access: { anonymous: boolean; ip: string } = { anonymous: false, ip: '' },
  ) {
    const limits = await this.budget.limits();
    await this.budget.ensureAvailable(limits);
    // Personaje gratis de la portada (DECISIONS 379): sin cuenta, con su tope de gasto propio.
    const free = access.anonymous;
    if (free && !(await this.budget.freeAvailable(limits))) throw budgetExceeded();
    const { ref, child } = await this.ownedChild(uid, childId);
    const ai = this.providers.ai();
    const track = async <T extends { usage?: GeneratedImage['usage'] }>(
      kind: UsageContext['kind'],
      result: T,
    ): Promise<T> => {
      if (result.usage) {
        await this.budget.record(result.usage, { kind, ownerUid: uid, bookId: null, free }, limits);
      }
      return result;
    };
    const adjustingRequest =
      input.traits !== null || input.note !== null || input.mustKeep.length > 0;
    const freeText = [input.traits?.distinctive, input.note].filter(Boolean).join('\n');
    if (freeText) {
      const verdict = await track(
        'moderation',
        await ai.text.moderateText(freeText, { purpose: 'correction' }),
      );
      if (!verdict.allowed) {
        throw new AppError(
          422,
          'validation_failed',
          'Ese texto no se puede usar. Cámbialo e intenta de nuevo.',
        );
      }
    }
    const photoDocs = await this.childPhotoDocs(uid, childId);
    const photoDoc = photoDocs[0] ?? null;
    const avatar = child.avatar as Avatar | undefined;
    // El personaje gratis es siempre con foto: sin ella no se comparte (Sebas, 4 dic).
    if (free && !photoDoc) {
      throw new AppError(409, 'bad_request', 'Sube una foto para dibujar su personaje.');
    }
    if (!photoDoc && !avatar) {
      throw new AppError(
        409,
        'bad_request',
        'Sube una foto o elige sus rasgos para crear su dibujo.',
      );
    }
    if (free) await this.reserveFreeCharacter(uid, access.ip, adjustingRequest, limits);
    try {
      await this.reserveUserQuota(uid, limits);
    } catch (error) {
      if (free) await this.refundFreeCharacter(uid, access.ip, adjustingRequest);
      throw error;
    }
    const drawingStartedAt = Date.now();
    try {
      const age = Number(child.age);
      let photo: ImageData | null = null;
      let sheet: CharacterSheet;
      let base: CharacterTraits;
      // Sus otras fotos (hasta 2): más ángulos para el parecido (DECISIONS 289).
      const morePhotos = photoDoc
        ? await this.photosById(
            uid,
            photoDocs.slice(1, 3).map((doc) => doc.id),
          )
        : [];
      if (photoDoc) {
        const read = await this.characterFor(uid, photoDoc.id, ai, track);
        photo = read.photo;
        sheet = read.sheet;
        base = { ...read.traits, distinctive: null };
      } else if (avatar) {
        sheet = avatarToSheet(avatar, age);
        base = { ...avatar, distinctive: null };
      } else {
        throw new AppError(409, 'bad_request', 'Sube una foto o elige sus rasgos.');
      }
      const source = drawingBase(photoDoc, avatar).source;
      // Lo corregido antes vale solo si el dibujo anterior salió de esta misma foto: si la foto
      // se borró o hay otra más nueva, se parte de lo que se ve en la foto de ahora.
      const previous = [
        child.drawingCandidate as StoredDrawing | undefined,
        child.drawing as StoredDrawing | undefined,
      ].find((item) => item?.source === source);
      const traits = input.traits ?? previous?.traits ?? base;
      const mustKeep = [
        ...new Set([...(previous?.mustKeep ?? defaultMustKeep(traits)), ...input.mustKeep]),
      ];
      const description = describeCharacter(String(child.name), age, sheet, traits, mustKeep);
      // «Ajustar el parecido»: se suman las notas y se edita el dibujo anterior de esta misma
      // foto (cambia solo lo pedido); «Actualizar su dibujo» sin ajuste dibuja de nuevo.
      const adjusting = input.traits !== null || input.note !== null || input.mustKeep.length > 0;
      const correction = adjusting ? joinCorrections(previous?.correction, input.note) : null;
      const editBytes =
        adjusting && previous?.imagePath
          ? await this.providers
              .storage()
              .download({ bucket: 'assets', path: previous.imagePath })
              .catch(() => new Uint8Array())
          : new Uint8Array();
      const styles = await this.catalog.styles();
      const style = styles.find((item) => item.slug === PROFILE_DRAWING_STYLE) ?? styles[0];
      if (!style) throw new AppError(503, 'ai_unavailable', 'No pudimos dibujarlo ahora.');
      const { image } = await this.drawCharacter(
        ai,
        track,
        limits,
        {
          prompt: buildIllustrationPrompt({
            template: CHARACTER_DRAWING_TEMPLATE,
            scene: CHARACTER_REFERENCE_SCENE,
            character: description,
            style: style.promptModifier,
            // Las proporciones de su edad, también en el perfil (DECISIONS 264).
            direction: Number.isFinite(age) ? ageDirection(age) : null,
          }),
          stylePrompt: style.promptModifier,
          style: style.slug,
          character: { description, photo, morePhotos },
          references: [],
          correction,
          editOf: editBytes.length > 0 ? { bytes: editBytes, mimeType: 'image/webp' } : null,
          aspectRatio: '3:4',
          seed: Date.now() % 100_000,
        },
        { age: age, glasses: traits.glasses },
      );
      const paths = await this.store(
        `characters/${uid}/${childId}/drawing-${Date.now().toString(36)}`,
        image,
      );
      // Quien ya compró elige entre 3 versiones del dibujo nuevo (Sebas, 19 nov 2026); quien
      // todavía no compró recibe una. Al ajustar se edita una sola.
      const alternatives: StoredDrawing[] = [];
      if (!adjusting && (await this.isBuyer(uid))) {
        const extra = await Promise.all(
          [7, 13].map((offset) =>
            this.illustration(ai, track, limits, {
              prompt: buildIllustrationPrompt({
                template: CHARACTER_DRAWING_TEMPLATE,
                scene: CHARACTER_REFERENCE_SCENE,
                character: description,
                style: style.promptModifier,
                direction: Number.isFinite(age) ? ageDirection(age) : null,
              }),
              stylePrompt: style.promptModifier,
              style: style.slug,
              character: { description, photo, morePhotos },
              references: [],
              aspectRatio: '3:4',
              seed: (Date.now() + offset) % 100_000,
            })
              .then(({ image: other }) =>
                this.store(
                  `characters/${uid}/${childId}/drawing-${(Date.now() + offset).toString(36)}`,
                  other,
                ),
              )
              .catch(() => null),
          ),
        );
        for (const item of extra) {
          if (item) alternatives.push({ imagePath: item.clean, previewImagePath: item.preview });
        }
      }
      const stale = child.drawingCandidate as StoredDrawing | undefined;
      const staleAlternatives = (child.drawingAlternatives ?? []) as StoredDrawing[];
      await ref.update({
        drawingAlternatives: alternatives,
        drawingCandidate: {
          imagePath: paths.clean,
          previewImagePath: paths.preview,
          traits,
          mustKeep,
          styleId: style.slug,
          ...(Number.isFinite(age) ? { age } : {}),
          source,
          ...(correction ? { correction } : {}),
          createdAt: new Date(),
        },
        updatedAt: new Date(),
      });
      await this.deleteDrawing(stale);
      await Promise.all(staleAlternatives.map((item) => this.deleteDrawing(item)));
      await this.timings.track('child_drawing', drawingStartedAt);
    } catch (error) {
      await this.refundUserQuota(uid);
      if (free) await this.refundFreeCharacter(uid, access.ip, adjustingRequest);
      await this.auditAiError('character_drawing', childId, error);
      throw error instanceof AppError ? error : generationFailed(error);
    }
    return this.childDrawing(uid, childId, { free });
  }

  /** «Usar este dibujo»: pasa a ser el del personaje y la referencia de sus próximos cuentos. */
  async acceptChildDrawing(uid: string, childId: string) {
    const { ref, child } = await this.ownedChild(uid, childId);
    const candidate = child.drawingCandidate as StoredDrawing | undefined;
    if (!candidate) throw new AppError(409, 'bad_request', 'No hay un dibujo nuevo para usar.');
    // Lo que se ve en el dibujo aprobado (p. ej. sin anteojos) vale para sus próximos cuentos con
    // la misma foto, aunque no usen el dibujo.
    const base = candidate.source?.replace(/^photo:/, '');
    await ref.update({
      drawing: { ...candidate, approvedAt: new Date() },
      drawingCandidate: FieldValue.delete(),
      drawingAlternatives: FieldValue.delete(),
      ...(base && candidate.traits
        ? {
            correctedTraits: {
              base,
              traits: candidate.traits,
              mustKeep: candidate.mustKeep ?? defaultMustKeep(candidate.traits),
              note: candidate.correction ?? null,
            },
          }
        : {}),
      updatedAt: new Date(),
    });
    await this.deleteDrawing(child.drawing as StoredDrawing | undefined);
    await Promise.all(
      ((child.drawingAlternatives ?? []) as StoredDrawing[]).map((item) =>
        this.deleteDrawing(item),
      ),
    );
    return this.childDrawing(uid, childId);
  }

  /** «Este»: otra de las versiones pasa a ser el dibujo nuevo por aprobar (se intercambian). */
  async chooseChildDrawing(uid: string, childId: string, index: number) {
    const { ref, child } = await this.ownedChild(uid, childId);
    const candidate = child.drawingCandidate as StoredDrawing | undefined;
    const alternatives = [...((child.drawingAlternatives ?? []) as StoredDrawing[])];
    const chosen = alternatives[index];
    if (!candidate || !chosen) throw new AppError(409, 'bad_request', 'Esa versión ya no está.');
    alternatives[index] = {
      imagePath: candidate.imagePath,
      previewImagePath: candidate.previewImagePath,
    };
    await ref.update({
      drawingCandidate: {
        ...candidate,
        imagePath: chosen.imagePath,
        previewImagePath: chosen.previewImagePath,
      },
      drawingAlternatives: alternatives,
      updatedAt: new Date(),
    });
    return this.childDrawing(uid, childId);
  }

  /** «Quedarme con el anterior»: el dibujo nuevo se borra. */
  async discardChildDrawing(uid: string, childId: string) {
    const { ref, child } = await this.ownedChild(uid, childId);
    await ref.update({
      drawingCandidate: FieldValue.delete(),
      drawingAlternatives: FieldValue.delete(),
      updatedAt: new Date(),
    });
    await this.deleteDrawing(child.drawingCandidate as StoredDrawing | undefined);
    await Promise.all(
      ((child.drawingAlternatives ?? []) as StoredDrawing[]).map((item) =>
        this.deleteDrawing(item),
      ),
    );
    return this.childDrawing(uid, childId);
  }

  /**
   * Lámina del personaje en el estilo del libro (DECISIONS 264): se dibuja una vez por personaje,
   * estilo, edad, rasgos y fotos, y se reutiliza en sus próximos cuentos con ese estilo. Siempre se
   * copia al libro (si se borra el libro, el personaje la conserva, y al revés).
   */
  private async styleSheet(
    uid: string,
    book: BookData,
    child: Record<string, unknown>,
    input: { key: string; style: string; base: string; draw: () => Promise<ImageData> },
  ): Promise<{ clean: string; preview: string }> {
    const storage = this.providers.storage();
    const sheets = (child.styleSheets ?? {}) as Record<string, StoredStyleSheet | undefined>;
    const cached = sheets[input.style];
    if (cached?.key === input.key && cached.imagePath) {
      const bytes = await storage
        .download({ bucket: 'assets', path: cached.imagePath })
        .catch(() => new Uint8Array());
      if (bytes.length > 0) return this.store(input.base, { bytes, mimeType: 'image/webp' });
    }
    const image = await input.draw();
    const paths = await this.store(input.base, image);
    if (book.childId) {
      const saved = await this.store(
        `characters/${uid}/${book.childId}/sheet-${input.style}-${Date.now().toString(36)}`,
        image,
      );
      await this.db.collection(COLLECTIONS.children).doc(book.childId).update(
        new FieldPath('styleSheets', input.style),
        {
          key: input.key,
          imagePath: saved.clean,
          previewImagePath: saved.preview,
          createdAt: new Date(),
        },
        'updatedAt',
        new Date(),
      );
      if (cached) await this.deleteDrawing(cached);
    }
    return paths;
  }

  private async deleteDrawing(drawing: StoredDrawing | undefined) {
    const storage = this.providers.storage();
    await Promise.all(
      [drawing?.imagePath, drawing?.previewImagePath]
        .filter((path): path is string => typeof path === 'string')
        .map((path) => storage.delete({ bucket: 'assets', path })),
    );
  }

  /**
   * Topes del personaje gratis sin cuenta (DECISIONS 379): por sesión, un dibujo y un ajuste;
   * por IP y por día, los personajes nuevos que diga aiConfig.
   */
  private async reserveFreeCharacter(
    uid: string,
    ip: string,
    adjusting: boolean,
    limits: AiLimits,
  ): Promise<void> {
    const quotas = this.db.collection(COLLECTIONS.previewQuota);
    const session = quotas.doc(`free_${uid}`);
    const byIp = quotas.doc(`freeip_${hashIp(ip)}_${utcDay()}`);
    await this.db.runTransaction(async (tx) => {
      const [sessionSnap, ipSnap] = await Promise.all([tx.get(session), tx.get(byIp)]);
      const drawings = Number(sessionSnap.get('drawings') ?? 0);
      const adjustments = Number(sessionSnap.get('adjustments') ?? 0);
      const usedByIp = Number(ipSnap.get('count') ?? 0);
      if (adjusting ? adjustments >= FREE_ADJUSTMENTS : drawings >= FREE_DRAWINGS) {
        throw freeLimit();
      }
      if (!adjusting && usedByIp >= limits.freeCharacterPerIpPerDay) throw freeIpLimit();
      const expiresAt = new Date(Date.now() + 31 * 24 * 60 * 60 * 1000);
      tx.set(
        session,
        adjusting
          ? { adjustments: adjustments + 1, count: drawings + adjustments + 1, expiresAt }
          : { drawings: drawings + 1, count: drawings + adjustments + 1, expiresAt },
        { merge: true },
      );
      if (!adjusting) {
        tx.set(
          byIp,
          { count: usedByIp + 1, expiresAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000) },
          { merge: true },
        );
      }
    });
  }

  /** Devuelve el lugar del personaje gratis (el dibujo no se llegó a hacer). */
  private async refundFreeCharacter(uid: string, ip: string, adjusting: boolean) {
    const quotas = this.db.collection(COLLECTIONS.previewQuota);
    const back = FieldValue.increment(-1);
    await Promise.all([
      quotas
        .doc(`free_${uid}`)
        .set({ [adjusting ? 'adjustments' : 'drawings']: back, count: back }, { merge: true }),
      adjusting
        ? Promise.resolve()
        : quotas.doc(`freeip_${hashIp(ip)}_${utcDay()}`).set({ count: back }, { merge: true }),
    ]).catch((error: unknown) => {
      this.log.warn({ err: error }, 'could not refund free character quota');
    });
  }

  /** Reserva un lugar en los topes del usuario por día y por semana (dibujo sin cuento). */
  private async reserveUserQuota(uid: string, limits: AiLimits) {
    limits = await this.limitsFor(uid, limits);
    const quotas = this.db.collection(COLLECTIONS.previewQuota);
    const dayQuota = quotas.doc(`${uid}_${utcDay()}`);
    const weekQuota = quotas.doc(`${uid}_${utcIsoWeek()}`);
    await this.db.runTransaction(async (tx) => {
      const [daySnap, weekSnap] = await Promise.all([tx.get(dayQuota), tx.get(weekQuota)]);
      const usedToday = Number(daySnap.get('count') ?? 0);
      const usedThisWeek = Number(weekSnap.get('count') ?? 0);
      if (usedToday >= limits.maxPreviewsPerUserPerDay) throw dailyLimit();
      if (usedThisWeek >= limits.maxPreviewsPerUserPerWeek) throw weeklyLimit();
      const day = 24 * 60 * 60 * 1000;
      tx.set(
        dayQuota,
        { count: usedToday + 1, expiresAt: new Date(Date.now() + 2 * day) },
        { merge: true },
      );
      tx.set(
        weekQuota,
        { count: usedThisWeek + 1, expiresAt: new Date(Date.now() + 8 * day) },
        { merge: true },
      );
    });
  }

  /** Reserva una regeneración antes de gastar (evita carreras con dos clics). */
  private async reserveRegeneration(ref: DocumentReference, limits: AiLimits) {
    await this.db.runTransaction(async (tx) => {
      const used = Number((await tx.get(ref)).get('regenerationsUsed') ?? 0);
      if (used >= limits.maxRegenerationsPerBook) {
        throw new AppError(
          429,
          'limit_reached',
          'Ya usaste las regeneraciones gratis de esta vista previa.',
        );
      }
      tx.update(ref, { regenerationsUsed: FieldValue.increment(1) });
    });
  }

  /**
   * Reserva un ajuste del personaje: uno de los del libro y uno de los topes del usuario (día y
   * semana), en la misma transacción.
   */
  private async reserveAdjustment(uid: string, ref: DocumentReference, limits: AiLimits) {
    limits = await this.limitsFor(uid, limits);
    const quotas = this.db.collection(COLLECTIONS.previewQuota);
    const dayQuota = quotas.doc(`${uid}_${utcDay()}`);
    const weekQuota = quotas.doc(`${uid}_${utcIsoWeek()}`);
    await this.db.runTransaction(async (tx) => {
      const [bookSnap, daySnap, weekSnap] = await Promise.all([
        tx.get(ref),
        tx.get(dayQuota),
        tx.get(weekQuota),
      ]);
      if (Number(bookSnap.get('regenerationsUsed') ?? 0) >= limits.maxRegenerationsPerBook) {
        throw new AppError(
          429,
          'limit_reached',
          'Ya usaste los ajustes incluidos de esta muestra. Puedes aprobarla o crear una nueva.',
        );
      }
      const usedToday = Number(daySnap.get('count') ?? 0);
      const usedThisWeek = Number(weekSnap.get('count') ?? 0);
      if (usedToday >= limits.maxPreviewsPerUserPerDay) throw dailyLimit();
      if (usedThisWeek >= limits.maxPreviewsPerUserPerWeek) throw weeklyLimit();
      const day = 24 * 60 * 60 * 1000;
      tx.update(ref, { regenerationsUsed: FieldValue.increment(1) });
      tx.set(
        dayQuota,
        { count: usedToday + 1, expiresAt: new Date(Date.now() + 2 * day) },
        { merge: true },
      );
      tx.set(
        weekQuota,
        { count: usedThisWeek + 1, expiresAt: new Date(Date.now() + 8 * day) },
        { merge: true },
      );
    });
  }

  /** Devuelve los topes del usuario (el ajuste no se llegó a hacer). */
  private async refundUserQuota(uid: string): Promise<void> {
    const quotas = this.db.collection(COLLECTIONS.previewQuota);
    const back = { count: FieldValue.increment(-1) };
    await Promise.all([
      quotas.doc(`${uid}_${utcDay()}`).set(back, { merge: true }),
      quotas.doc(`${uid}_${utcIsoWeek()}`).set(back, { merge: true }),
    ]).catch((error: unknown) => {
      this.log.warn({ err: error }, 'could not refund adjustment quota');
    });
  }

  private tracker(uid: string, bookId: string, limits: AiLimits) {
    return async <T extends { usage?: GeneratedImage['usage'] }>(
      kind: UsageContext['kind'],
      result: T,
    ): Promise<T> => {
      if (result.usage) {
        await this.budget.record(result.usage, { kind, ownerUid: uid, bookId }, limits);
      }
      return result;
    };
  }

  /** Ficha visual fija de la lámina aprobada (DECISIONS 345); null si el proveedor no la da o falla. */
  private async lookOf(
    ai: ReturnType<ProviderRegistry['ai']>,
    track: ReturnType<PreviewService['tracker']>,
    sheet: ImageData,
    requested: string,
    bookId: string,
  ): Promise<CharacterLook | null> {
    if (!ai.text.describeLook) return null;
    try {
      const { look } = await track('review', await ai.text.describeLook({ sheet, requested }));
      if (!look.hair || look.outfit.length === 0) return null;
      // La lámina sin una marca pedida (pecas...) no pasa en silencio (DECISIONS 352).
      const marked = withRequestedMarks(look, requested);
      if (marked.missing.length > 0) {
        this.log.warn({ bookId, missing: marked.missing }, 'character sheet lacks requested marks');
      }
      return marked.look;
    } catch (error) {
      this.log.warn({ err: error, bookId }, 'character look failed');
      return null;
    }
  }

  /** Historia, estilo y protagonista con los que se generó la muestra. */
  private async context(
    uid: string,
    book: BookData,
    preview: { storyId: string; styleId: string },
  ) {
    const [stories, styles, childSnap] = await Promise.all([
      this.catalog.stories(),
      this.catalog.styles(),
      this.db
        .collection(COLLECTIONS.children)
        .doc(book.childId ?? '-')
        .get(),
    ]);
    const story = stories.find((item) => item.slug === preview.storyId);
    const style = styles.find((item) => item.slug === preview.styleId);
    const child = childSnap.data();
    if (!story || !style || child?.ownerUid !== uid) throw generationFailed();
    return { story, style, child, imageAge: storyAgeFor(book, child) };
  }

  // ------------------------------------------------------------- edición

  private async readyBook(uid: string, bookId: string) {
    const { ref, book } = await this.ownedBook(uid, bookId);
    if (book.status !== 'preview_ready' || !book.preview) {
      throw new AppError(409, 'bad_request', 'Primero genera la vista previa.');
    }
    return { ref, book, preview: book.preview };
  }

  async updatePageText(uid: string, bookId: string, index: number, text: string) {
    const { ref, preview } = await this.readyBook(uid, bookId);
    if (!preview.pages[index]) throw notFound();
    // El tope de palabras de la página también vale para el texto editado (DECISIONS 285): si no,
    // no entra en su lugar del libro.
    if (preview.words && countWords(text) > wordCap(preview.words)) {
      throw new AppError(
        422,
        'text_too_long',
        `Esta página admite hasta ${String(wordCap(preview.words))} palabras, para que el texto entre en su lugar del libro. Acórtalo un poco e intenta de nuevo.`,
      );
    }
    const limits = await this.budget.limits();
    const verdict = await this.providers.ai().text.moderateText(text);
    if (verdict.usage) {
      await this.budget.record(
        verdict.usage,
        { kind: 'moderation', ownerUid: uid, bookId },
        limits,
      );
    }
    if (!verdict.allowed) {
      throw new AppError(
        422,
        'validation_failed',
        'Ese texto no es apto para un cuento infantil. Cámbialo e intenta de nuevo.',
      );
    }
    const pages = preview.pages.map((page) => (page.index === index ? { ...page, text } : page));
    await ref.update({ 'preview.pages': pages, updatedAt: new Date() });
    // Métrica de calidad (story_edit_rate): sin el texto, solo que se editó una página.
    await this.qaEvent(bookId, 'text_edited', { pageIndex: index });
    return this.get(uid, bookId);
  }

  async regenerate(uid: string, bookId: string, target: Target, ip: string) {
    const limits = await this.budget.limits();
    await this.budget.ensureAvailable(limits);
    const { ref, book, preview } = await this.readyBook(uid, bookId);
    if ((preview.stage ?? 'complete') !== 'complete' || !preview.cover) {
      throw new AppError(409, 'bad_request', 'Primero aprueba al personaje.');
    }
    if (target !== 'cover' && !(target < PREVIEW_ILLUSTRATED_PAGES && preview.pages[target])) {
      throw notFound();
    }
    await this.reserveRegeneration(ref, limits);
    const regenerateStartedAt = Date.now();

    try {
      const { story, style, child, imageAge } = await this.context(uid, book, preview);
      const ai = this.providers.ai();
      const track = this.tracker(uid, bookId, limits);
      const { photo, sheet, traits, mustKeep } = await this.characterOf(
        uid,
        book,
        Number(child.age),
        ai,
        track,
      );
      // Con ficha visual fija, la página rehecha se dibuja con ella, como las demás (DECISIONS 345).
      const look = preview.character?.look ?? null;
      const description = look
        ? describeLookCharacter(String(child.name), imageAge, look, traits)
        : describeCharacter(String(child.name), imageAge, sheet, traits, mustKeep);
      const storage = this.providers.storage();
      // Referencia: la lámina del personaje (las muestras anteriores a ella usan la portada).
      const reference: ImageData = {
        bytes: await storage.download({
          bucket: 'assets',
          path:
            preview.character?.imagePath ?? preview.characterImagePath ?? preview.cover.imagePath,
        }),
        mimeType: 'image/webp',
      };
      const scene =
        target === 'cover'
          ? coverScene(
              preview.pages[0]?.illustrationPrompt,
              preview.title,
              coverSetting(preview.plan),
              coverOutfit(preview.plan),
              coverProps(preview.plan),
              isMischiefStory(story) ? book.memories?.moment : null,
            )
          : `${preview.pages[target]?.illustrationPrompt ?? ''}${
              look
                ? pageOutfitNote(
                    preview.plan,
                    sceneFor(preview.plan, preview.pages[target]?.index ?? -1),
                    look,
                  )
                : ''
            }`;
      // Dibujo arriba y texto abajo (DECISIONS 354): la página rehecha se pide con la misma forma y
      // sin huecos, como las demás. Los armados anteriores siguen como estaban.
      const regenPage = target === 'cover' ? null : (preview.pages[target] ?? null);
      const regenLayout = regenPage?.text.trim()
        ? pageLayout({
            layout: preview.pageLayout ?? null,
            words: countWords(regenPage.text),
            pageIndex: regenPage.index,
            contentType: book.contentType ?? 'story',
            text: regenPage.text,
            typography:
              preview.ageBand && preview.textBand
                ? storyTypography(preview.ageBand, preview.textBand, book.language)
                : null,
          })
        : null;
      const bandLayoutNow = regenLayout?.kind === 'band' ? regenLayout : null;
      const companion = preview.companion ?? null;
      const companionImage: ImageData | null = companion
        ? {
            bytes: await storage.download({ bucket: 'assets', path: companion.imagePath }),
            mimeType: 'image/webp',
          }
        : null;
      const { image, redraw } = await this.illustration(
        ai,
        track,
        limits,
        {
          prompt: buildIllustrationPrompt({
            template: story.imagePromptTemplate,
            scene: bandLayoutNow
              ? `${scene}${sceneNoteFor(bandLayoutNow, regenPage?.text)}`
              : scene,
            character: companion ? `${description}\n${companionNote(companion)}` : description,
            style: style.promptModifier,
            direction: withCurrentGuards(preview.artDirection),
          }),
          stylePrompt: style.promptModifier,
          style: style.slug,
          // Con lámina, ella es la referencia (como en el libro final); la foto solo en las muestras
          // viejas sin lámina (DECISIONS 288).
          character: { description, photo: preview.character ? null : photo },
          correction: preview.character?.correction ?? null,
          references: companionImage ? [reference, companionImage] : [reference],
          aspectRatio: artAspectOf(bandLayoutNow),
          // La portada y las páginas pueden ir a imprenta: 2K (~220 dpi a 21×28; DECISIONS 071).
          resolution: '2K',
          seed: Date.now() % 100_000,
          ...(target === 'cover' ? { cover: true } : {}),
        },
        3,
        true,
      );
      if (redraw) {
        await this.qaEvent(bookId, 'preview_quality_fallback', {
          images: String(target === 'cover' ? 0 : target + 1),
        });
      }

      const version = Date.now().toString(36);
      const folder = `previews/${uid}/${bookId}`;
      const old =
        target === 'cover'
          ? preview.cover
          : {
              imagePath: preview.pages[target]?.imagePath,
              previewImagePath: preview.pages[target]?.previewImagePath,
            };
      const paths = await this.store(
        `${folder}/${target === 'cover' ? 'cover' : `page-${String(target)}`}-${version}`,
        image,
        target !== 'cover' && book.contentType === 'coloring',
      );
      if (target === 'cover') {
        await ref.update({
          'preview.cover': {
            imagePath: paths.clean,
            previewImagePath: paths.preview,
            ...(redraw ? { redraw: true } : {}),
          },
          updatedAt: new Date(),
        });
      } else {
        const pages = preview.pages.map((page) => {
          if (page.index !== target) return page;
          const { redraw: _previous, ...rest } = page as typeof page & { redraw?: boolean };
          return {
            ...rest,
            imagePath: paths.clean,
            previewImagePath: paths.preview,
            ...(redraw ? { redraw: true } : {}),
          };
        });
        await ref.update({ 'preview.pages': pages, updatedAt: new Date() });
      }
      // La versión anterior ya no se usa.
      await Promise.all(
        [old.imagePath, old.previewImagePath]
          .filter((path): path is string => typeof path === 'string')
          .map((path) => storage.delete({ bucket: 'assets', path })),
      );
      this.log.info({ bookId, target, ipHash: hashIp(ip) }, 'preview illustration regenerated');
      await this.timings.track('regenerate', regenerateStartedAt);
    } catch (error) {
      // Si falló, la regeneración no se cuenta.
      await ref.update({ regenerationsUsed: FieldValue.increment(-1) });
      await this.auditAiError('preview', bookId, error);
      throw error instanceof AppError ? error : generationFailed(error);
    }
    return this.get(uid, bookId);
  }
}

/** Opciones editoriales del libro, con los valores por defecto para los libros anteriores. */
function editorialChoice(book: BookData) {
  return {
    length: book.length ?? null,
    textDensity: book.textDensity ?? 'balanced',
    readingLevel: book.readingLevel ?? 'developing',
    contentType: book.contentType ?? 'story',
  } as const;
}

/** Clave estable de las opciones editoriales (para saber si la muestra quedó desactualizada). */
function editorialKey(book: BookData): string {
  const choice = editorialChoice(book);
  return [
    choice.length ?? 'legacy',
    choice.textDensity,
    choice.readingLevel,
    choice.contentType,
  ].join('|');
}

/**
 * Todo lo que el adulto eligió y cambia la muestra (DECISIONS 284). Con la misma clave y la
 * muestra lista, «Crear la muestra» no genera otra: ir y volver sin cambiar nada no gasta.
 */
function inputsKey(book: BookData): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        book.childId,
        book.storyId,
        book.styleId,
        characterKey(book),
        editorialKey(book),
        book.language,
        [...book.lessonIds].sort(),
        book.customLesson ?? null,
        book.memories ?? null,
        book.event ?? null,
        book.goal ?? null,
        book.useDrawing ?? false,
        // Solo si hay: los libros sin práctica conservan su clave (y su muestra).
        ...(book.practice?.trim() ? [book.practice.trim()] : []),
        // Igual con el tono (DECISIONS 401): sin tono elegido, la clave no cambia.
        ...(book.storyTone && book.storyTone !== 'story' ? [`tone:${book.storyTone}`] : []),
      ]),
    )
    .digest('hex')
    .slice(0, 24);
}

/** La muestra ya no corresponde a lo que eligió el adulto en el creador. */
function isStale(preview: NonNullable<BookData['preview']>, book: BookData): boolean {
  return (
    preview.storyId !== book.storyId ||
    preview.styleId !== book.styleId ||
    preview.photoId !== characterKey(book) ||
    (preview.editorialKey ?? editorialKey(book)) !== editorialKey(book)
  );
}

/**
 * De qué sale el dibujo del perfil ahora: la foto vigente más reciente o los rasgos elegidos, con
 * los rasgos que ya leímos de esa foto (si todavía no se leyó, null).
 */
function drawingBase(
  photoDoc: { id: string; get: (field: string) => unknown } | null,
  avatar: Avatar | undefined,
): { source: string; traits: CharacterTraits | null } {
  if (photoDoc) {
    const read = photoDoc.get('characterTraits') as Avatar | undefined;
    return { source: `photo:${photoDoc.id}`, traits: read ? { ...read, distinctive: null } : null };
  }
  if (avatar) return { source: avatarKey(avatar), traits: { ...avatar, distinctive: null } };
  return { source: 'none', traits: null };
}

/** Las notas de «Ajustar el parecido» se suman (la última al final), con un tope de largo. */
function joinCorrections(previous: string | null | undefined, next: string | null): string | null {
  const notes = [previous?.trim(), next?.trim()].filter((item): item is string => Boolean(item));
  if (notes.length === 0) return null;
  const joined = [...new Set(notes)].join('; ');
  return joined.length > 300 ? joined.slice(joined.length - 300) : joined;
}

/** De qué foto o rasgos sale el personaje de este libro, como lo guarda el dibujo del perfil. */
function drawingSourceOf(book: BookData): string {
  const base = characterBase(book);
  return book.characterMode === 'avatar' ? base : `photo:${base}`;
}

/** La foto o los rasgos elegidos en el creador. */
function characterBase(book: BookData): string {
  if (book.characterMode === 'avatar') return book.avatar ? avatarKey(book.avatar) : 'avatar:none';
  return book.photoIds[0] ?? '';
}

/** Rasgos confirmados por el adulto, solo si siguen correspondiendo a la misma foto o rasgos. */
function confirmedTraits(
  book: BookData,
): { traits: CharacterTraits; mustKeep: MustKeepTrait[]; note: string | null } | null {
  if (!book.characterTraits || book.characterBase !== characterBase(book)) return null;
  return {
    traits: book.characterTraits,
    mustKeep: book.mustKeep ?? defaultMustKeep(book.characterTraits),
    note: book.characterNote ?? null,
  };
}

/** Con qué personaje se generó: la foto o los rasgos elegidos, más los rasgos confirmados. */
function characterKey(book: BookData): string {
  const confirmed = confirmedTraits(book);
  // Con el dibujo del perfil la lámina es otra: cambiarlo deja la muestra desactualizada.
  const base = `${book.useDrawing === true ? 'drawing:' : ''}${characterBase(book)}`;
  return confirmed ? `${base}#${traitsKey(confirmed.traits, confirmed.mustKeep)}` : base;
}

/** Rasgos que se fijan por defecto: los que más reclaman las familias (pelo, piel, anteojos). */
function defaultMustKeep(traits: CharacterTraits): MustKeepTrait[] {
  return ['hair', 'skinTone', ...(traits.glasses ? (['glasses'] as const) : [])];
}

/** Descripción del protagonista para los prompts: rasgos confirmados primero. */
/** Hash corto de la IP con el día: limita sin guardar ni registrar la dirección. */
/** Personaje gratis sin cuenta (DECISIONS 379): un dibujo y un ajuste por sesión. */
const FREE_DRAWINGS = 1;
const FREE_ADJUSTMENTS = 1;

/** Tope del personaje gratis: se sigue con una cuenta (sin sonar a error). */
function freeLimit() {
  return new AppError(
    429,
    'account_required',
    'Para seguir con su personaje, guárdalo en tu cuenta: es gratis y lo encuentras siempre.',
  );
}

/** Tope por conexión y día: otro aviso, porque esta sesión todavía no tiene personaje. */
function freeIpLimit() {
  return new AppError(
    429,
    'free_ip_limit',
    'Hoy ya se dibujaron los personajes gratis desde esta conexión. Crea tu cuenta gratis para dibujar el tuyo.',
  );
}

function hashIp(ip: string): string {
  return createHash('sha256').update(`${utcDay()}|${ip}`).digest('hex').slice(0, 16);
}

/** Tope diario: un aviso amable, sin sonar a error (el borrador queda guardado). */
function dailyLimit() {
  return new AppError(
    429,
    'limit_reached',
    'Ya probaste varias versiones hoy. Guardamos todo y mañana sigues.',
  );
}

/** Estados de un pedido ya pagado (cuentan como compra para los topes). */
const PURCHASED_STATUSES: readonly string[] = [
  'paid',
  'generating',
  'qa_failed',
  'ready',
  'sent_to_print',
  'in_production',
  'shipped',
  'delivered',
];
const BUYER_MULTIPLIER = 2;

/** Muestras completas del libro (DECISIONS 284): se puede ajustar esta o empezar otro libro. */
function bookLimit() {
  return new AppError(
    429,
    'limit_reached_book',
    'Ya creaste las muestras incluidas de este libro. Puedes seguir ajustando esta o empezar un libro nuevo con otro estilo o historia.',
  );
}

/** Tope semanal (silencioso hasta alcanzarlo). */
function weeklyLimit() {
  return new AppError(
    429,
    'limit_reached_week',
    'Ya probaste varias versiones esta semana. Guardamos todo y en unos días sigues.',
  );
}

/** Dibujo del personaje guardado en su perfil. */
/** Hasta cuándo la muestra con su dibujo sigue sola a ilustrar (las ilustraciones tardan ~70 s). */
const AUTO_APPROVE_WITHIN_MS = 150_000;

interface StoredDrawing {
  imagePath?: string;
  previewImagePath?: string;
  traits?: CharacterTraits;
  mustKeep?: MustKeepTrait[];
  /** Estilo y edad con que se dibujó (los dibujos anteriores a DECISIONS 264 no los traen). */
  styleId?: string;
  age?: number;
  /**
   * De qué se dibujó: la foto (`photo:<id>`) o los rasgos (`avatar:…`). Si esa foto se borró o hay
   * otra más nueva, sus rasgos ya no valen para el próximo dibujo (anteojos de una foto borrada).
   */
  source?: string;
  /** Notas de «Ajustar el parecido» con las que se dibujó (DECISIONS 288). */
  correction?: string;
}

/** Lámina del personaje en un estilo, guardada en el personaje para reutilizarla. */
interface StoredStyleSheet extends StoredDrawing {
  key?: string;
}

/** Edad con que se dibuja al personaje: la del cuento (en un cumpleaños, la que cumple). */
function storyAgeFor(book: BookData, child: Record<string, unknown> | undefined): number {
  return book.event?.type === 'birthday' && typeof book.event.turningAge === 'number'
    ? book.event.turningAge
    : Number(child?.age);
}

/** Estilo del dibujo del perfil (el de «Crear su dibujo»). */
const PROFILE_DRAWING_STYLE = 'gouache-editorial';

/** Lo que define una lámina: si algo cambia (rasgos, fotos, dibujo, edad o estilo), se redibuja. */
function styleSheetKey(input: {
  style: string;
  age: number;
  traits: string;
  drawing: string | null;
  photo: string;
  direction: string;
}): string {
  return createHash('sha256')
    .update(
      [
        input.style,
        String(input.age),
        input.traits,
        input.drawing ?? '',
        input.photo,
        input.direction,
      ].join('|'),
    )
    .digest('hex')
    .slice(0, 32);
}

/** Plantilla de la lámina del perfil (sin cuento): la misma estructura que la de las historias. */
const CHARACTER_DRAWING_TEMPLATE = `Children's picture book illustration: {{scene}}. Main character: {{character}}. Art style: {{style}}. Clear composition, warm light, no text in the image.`;
