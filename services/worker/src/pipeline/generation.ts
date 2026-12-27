import { createHash } from 'node:crypto';

import { zipSync } from 'fflate';

import {
  composePage,
  encodeIllustration,
  type AddressValidator,
  type ProviderRegistry,
} from '@storynido/providers';
import QRCode from 'qrcode';
import sharp from 'sharp';
import {
  formatEventTime,
  hasJudgePanel,
  runPanel,
  storedPanel,
  judgeGate,
  judgeGateMessage,
  type StoredJudgePanel,
  ANY_COUNTRY,
  COLLECTIONS,
  GLOBAL_DOC_ID,
  avatarToSheet,
  buildIllustrationPrompt,
  castNote,
  companionNote,
  countWords,
  normalizeFirestoreData,
  ContentBlockedError,
  ImageNotReturnedError,
  ProviderError,
  bookEventSchema,
  kitSelectionSchema,
  printCandidates,
  printPageCount,
  printRoutingSchema,
  printOptionSchema,
  coverOutfit,
  coverProps,
  fillOutfitGaps,
  coverScene,
  coverSetting,
  describeCharacter,
  withRequestedMarks,
  nameIssues,
  pagesOutOfRange,
  hasTouch,
  riskyPose,
  spanishVoiceFor,
  storyTypography,
  utcDay,
  type AgeBand,
  type AIProvider,
  type ActivitySpec,
  type BookFormat,
  type Currency,
  type PrintAddress,
  type PrintFormat,
  type AiUsage,
  type Avatar,
  type CharacterLook,
  type CharacterSheet,
  type CharacterTraits,
  type ImageData,
  type MustKeepTrait,
  imageContractNote,
  type ImageContractClause,
  type PageReview,
  type QaCode,
  type BookDeviation,
  type CastMember,
  bookBibleSummary,
  castMemberSheet,
  castSheetNote,
  coverCastNote,
  coverSecondaryCheck,
  companionReferenceScene,
  mainCastMember,
  sceneIncludes,
  type OutfitPlan,
  type ScenePlan,
  type VisualBibleItem,
  pageOutfitNote,
  describeLookCharacter,
  lookMustKeep,
  secondaryCheck,
  visualBibleCheck,
  visualBibleNote,
  catalogPrices,
  calmSideFor,
  sceneNoteFor,
  textZoneOf,
  pageLayout,
  artAspectOf,
  pagesPerScene,
  type BookLayout,
  type PageLayout,
  withCurrentGuards,
  mediumFor,
  onlySoftRejection,
  NO_TEXT_OBJECTS_HINT,
  textOwnBandLayout,
} from '@storynido/shared';
import { previewFingerprint } from '@storynido/shared/server';
import type { FastifyBaseLogger } from 'fastify';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { z } from 'zod';

import { assembleSinglePdf } from '../pdf/assemble';
import {
  CARD_PRINT_SIZE,
  INVITATION_IMAGE_SIZE,
  invitationImageHtml,
  kitCardPrintDocument,
  kitPieceDocument,
  type KitBook,
} from '../pdf/kit';
import { storyWords } from '../pdf/puzzles';
import { launchBrowser, renderPdf, renderPng } from '../pdf/render';
import {
  textPlacements,
  type CalmSide,
  type PlacementPage,
  type TextPlacement,
} from '../pdf/placement';
import { FORMAT_SPECS, pageSizeMm, printablePages, type FormatSpec } from '../pdf/spec';
import {
  DENSITY_LAYOUT,
  defaultCoverGeometry,
  digitalHtml,
  needsEndpaper,
  interiorPages,
  printCoverHtml,
  printInteriorHtml,
  type Density,
  type Lang,
  type LayoutBook,
} from '../pdf/templates';
import { effectiveDpi, validatePdf } from '../pdf/validate';
import {
  HumanReviewError,
  type PageContext,
  type PipelineHandlers,
  type StepContext,
  type StepResult,
} from './handlers';

/** Ninguno de los intentos de una ilustración pasó la moderación (con lo que se gastó). */
export class IllustrationRejectedError extends Error {
  constructor(
    readonly index: number,
    readonly costUsdMicros: number,
  ) {
    super(`La ilustración ${String(index)} no pasó la moderación.`);
    this.name = 'IllustrationRejectedError';
  }
}

/** Letra del cuento por edad (null en los libros anteriores a las franjas: se arman como siempre). */
export function typographyOf(snapshot: Pick<BookSnapshot, 'ageBand' | 'textBand' | 'language'>) {
  return snapshot.ageBand && snapshot.textBand
    ? storyTypography(snapshot.ageBand, snapshot.textBand, snapshot.language as Lang)
    : null;
}

/** Libro aprobado y congelado al empezar el pedido. El texto ya no cambia sin el adulto. */
export interface BookSnapshot {
  hash: string;
  bookId: string;
  language: string;
  title: string;
  childName: string;
  age: number;
  /** Nombres que tienen que aparecer tal cual (protagonista y apodo). */
  requiredNames: string[];
  dedication: string | null;
  contentType: string;
  readingLevel: string;
  textDensity: string;
  /** Sinopsis para la contratapa (descripción de la historia en el idioma del libro). */
  synopsis?: string | null;
  words: { min: number; max: number; cap?: number } | null;
  /** Franjas de edad del lector y del texto (tipografía por edad); faltan en libros anteriores. */
  ageBand?: AgeBand;
  textBand?: AgeBand;
  activityPages: number;
  pages: { index: number; text: string; illustrationPrompt: string }[];
  scenes: ScenePlan[] | null;
  /** Personas secundarias con género y aspecto fijos (muestras nuevas; ausente en las anteriores). */
  cast?: CastMember[];
  /** Biblia visual: objetos, lugares y ropa con aspecto fijo (ausente en las muestras anteriores). */
  props?: VisualBibleItem[];
  places?: VisualBibleItem[];
  outfits?: OutfitPlan[];
  imagePromptTemplate: string;
  stylePrompt: string;
  /** Dirección de arte de la muestra (null en muestras anteriores a ella). */
  artDirection?: string | null;
  character: {
    description: string;
    mustKeep: string[];
    sheetPath: string;
    /** Nota de «Ajustar el parecido» de la muestra: vale en cada página (DECISIONS 288). */
    correction?: string | null;
    /** Ficha visual fija de la lámina aprobada (DECISIONS 345); ausente en los pedidos anteriores. */
    look?: CharacterLook | null;
  };
  /** Acompañante que se repite, con su lámina aprobada en la muestra (DECISIONS 117). */
  companion?: { name: string; look: string; sheetPath: string } | null;
  /** Lámina de la persona del elenco que más se repite (ausente en los pedidos anteriores). */
  castSheet?: { role: string; sheetPath: string } | null;
  /** Ilustraciones aprobadas en la vista previa, copiadas al pedido: índice -> ruta. */
  approved: Record<string, string>;
  /** Armado por edad (page-layout.ts); ausente en los pedidos anteriores: panel de siempre. */
  pageLayout?: BookLayout | null;
}

export interface QaLimits {
  /** Reparaciones por página antes de derivar a una persona. */
  repairsPerPage: number;
  /** Reparaciones por libro: mínimo, o esta fracción de las páginas. */
  minRepairsPerBook: number;
  repairShare: number;
  /** Tope de gasto en reparaciones por libro, en millonésimas de dólar. */
  repairBudgetUsdMicros: number;
  /** Páginas revisadas en paralelo. */
  concurrency: number;
  /** Revisión del libro entero después de la de cada página (miniaturas contra la biblia visual). */
  bookReview: boolean;
  /** Mesa de jueces al entregar (26 nov): mide y queda en el pedido. */
  judgePanel: boolean;
  /**
   * Freno de la mesa (DECISIONS 353): con nota menor a 4 el libro no se entrega y va a revisión
   * (tope de 24 h). Encendido por ambiente; `aiConfig.judgeGate` ('on' | 'off') lo pisa.
   */
  judgeGate: boolean;
}

export const DEFAULT_QA_LIMITS: QaLimits = {
  repairsPerPage: 2,
  minRepairsPerBook: 3,
  // La mitad de las páginas (DECISIONS 407; antes 0,3): en un libro de 10 páginas alcanzaba para
  // redibujar una vez 4 de 11 imágenes, y la ropa, la gente de más o las letras quedaban.
  repairShare: 0.5,
  repairBudgetUsdMicros: 1_500_000,
  concurrency: 4,
  bookReview: true,
  judgePanel: true,
  judgeGate: false,
};

/** Páginas armadas que mira la mesa de jueces (todas cuestan más y no cambian el veredicto). */
const JUDGE_PANEL_PAGES = 8;
/** La mesa tiene este tiempo; si no llega, el libro se entrega igual y queda sin mesa. */
const JUDGE_PANEL_TIMEOUT_MS = 120_000;

/** Lado mayor de las miniaturas de la revisión del libro entero (todas entran en una llamada). */
const BOOK_REVIEW_THUMB_PX = 384;

/**
 * Dominio del QR de la contratapa: siempre el público de la marca. El libro se queda con la familia
 * (y se imprime): un QR a staging.storynido.com dejaba de servir.
 */
export const PUBLIC_BRAND_DOMAIN = 'storynido.com';

const ASSETS = 'assets' as const;
const WEBP = 'image/webp';

interface Deps {
  db: Firestore;
  providers: ProviderRegistry;
  log: FastifyBaseLogger;
  qa?: Partial<QaLimits>;
  /** Solo en local y en tests: permite los proveedores simulados. */
  allowSimulated?: boolean;
  /** Google Address Validation antes de la imprenta (sin él, no se valida). */
  addressValidator?: AddressValidator;
}

/** Más lejos que esto entre el pin de quien compra y la dirección escrita, se revisa a mano. */
const PIN_TOLERANCE_METERS = 300;

function metersBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** Un PDF maquetado y validado (lo usa la entrega). */
/** Resolución mínima de la portada en una tarjeta impresa. */
const CARD_MIN_DPI = 150;

export interface LayoutFile {
  format: BookFormat | 'card';
  kind: string;
  path: string;
  pages: number;
  bytes: number;
  sha256: string;
  /** Imprenta para la que se maquetó; null o ausente: archivos genéricos. */
  printer?: string | null;
}

/** El pedido tiene al menos un libro impreso. */
export function isPrint(order: { items: { format: string }[] }): boolean {
  return order.items.some((item) => item.format !== 'digital');
}

/** Rasgos esenciales en frases, para la revisión de cada página. */
export function mustKeepLabels(traits: CharacterTraits, mustKeep: readonly MustKeepTrait[]) {
  return mustKeep.flatMap((trait) => {
    switch (trait) {
      case 'hair':
        return [
          `hair: ${traits.hairLength} ${traits.hairType} ${traits.hairColor.replace('-', ' ')}`,
        ];
      case 'skinTone':
        return [`skin tone: ${traits.skinTone}`];
      case 'eyeColor':
        return [`eyes: ${traits.eyeColor}`];
      case 'glasses':
        return [`glasses: ${traits.glasses ? 'present' : 'absent'}`];
      case 'distinctive':
        return traits.distinctive ? [`distinctive: ${traits.distinctive}`] : [];
    }
  });
}

/**
 * Lado que la escena pide dejar calmo para el texto: arriba en las páginas impares del plan, abajo en
 * las pares. La maquetación prefiere ese mismo lado (antes lo ignoraba y a veces tapaba caras).
 */
export function calmSideOf(scene: ScenePlan | null | undefined): CalmSide | null {
  return scene ? calmSideFor(scene.pageIndex) : null;
}

/** Armado de la escena `index` (0 = primera) del libro congelado. */
export function layoutOf(
  snapshot: Pick<
    BookSnapshot,
    'pageLayout' | 'pages' | 'scenes' | 'contentType' | 'ageBand' | 'textBand' | 'language'
  >,
  index: number,
): PageLayout {
  return pageLayout({
    layout: snapshot.pageLayout,
    words: countWords(snapshot.pages[index]?.text ?? ''),
    // Mide el texto con la letra de la edad (zona y tamaño, DECISIONS 300): igual que la muestra.
    text: snapshot.pages[index]?.text ?? '',
    typography: typographyOf(snapshot),
    pageIndex: snapshot.scenes?.[index]?.pageIndex ?? snapshot.pages[index]?.index ?? index + 1,
    contentType: snapshot.contentType,
  });
}

/**
 * Armado con el lado que eligió la maquetación (el pedido en el prompt, salvo que tape una cara).
 * Sin armado por edad (pedidos anteriores) queda el panel de siempre: null.
 */
export function placedLayout(
  snapshot: Pick<
    BookSnapshot,
    'pageLayout' | 'pages' | 'scenes' | 'contentType' | 'ageBand' | 'textBand' | 'language'
  >,
  index: number,
  placement: TextPlacement | undefined,
): PageLayout | null {
  if (!snapshot.pageLayout) return null;
  const layout = layoutOf(snapshot, index);
  if (layout.kind !== 'calm' && layout.kind !== 'vignette') return layout;
  return { ...layout, side: placement?.startsWith('top') ? 'top' : 'bottom' };
}

/** Quiénes se dibujan en una página del plan (DECISIONS 407). */
export const ONLY_SCENE_PEOPLE =
  'People: draw only the people this scene names (the main character and those in "Must be visible"); add no other clearly visible adult or child, not even in a doorway or behind a window. In a busy place (a school, a park, a party) everyone else stays small, far in the background and without detail.';

/**
 * Escena de una página con lo que el plan pide ver y evitar. `layout`: el armado de la página
 * (pide la zona calma, el tercio que se funde en el papel o la ilustración entera).
 */
function pageScene(
  prompt: string,
  scene: ScenePlan | null | undefined,
  hint?: string,
  layout?: PageLayout,
  bible?: Pick<BookSnapshot, 'props' | 'places' | 'outfits'>,
  /** El texto de la página: sin texto la ilustración va entera (sin franja calma). */
  text?: string | null,
  /** Ficha visual fija de la lámina aprobada (DECISIONS 345); null en los pedidos anteriores. */
  look?: CharacterLook | null,
): string {
  const visible = scene?.mustBeVisible.length
    ? ` Must be visible: ${scene.mustBeVisible.join(', ')}.`
    : '';
  const hidden = scene?.notVisible.length ? ` Do not show: ${scene.notVisible.join(', ')}.` : '';
  // La gente justa (DECISIONS 407, Sofi entera: el redibujo de una página sumó un adulto que nadie
  // pidió). Si el lugar está lleno de gente, el resto queda chico y lejos.
  const people = scene ? ` ${ONLY_SCENE_PEOPLE}` : '';
  // Lo que no cambia entre páginas (objetos que se repiten, lugar) va en todas, con las mismas palabras.
  const continuity = scene?.continuityFacts.length
    ? ` Keep consistent with the other pages, drawn exactly the same way: ${scene.continuityFacts.join('; ')}.`
    : '';
  // Ropa especial del plan (en el agua, de noche) o la de la lámina, en una sola frase (DECISIONS 345).
  const outfit = scene ? pageOutfitNote(bible, scene, look) : '';
  // Objetos, lugar y encuadre con el aspecto fijo de la biblia visual (solo los de la escena).
  const visuals = visualBibleNote(bible, scene);
  const fix = hint
    ? ` Make sure that: ${hint}. Draw exactly this scene, with the protagonist clearly visible.`
    : '';
  // Espacio para el texto según el armado: se alterna arriba y abajo para que las páginas no
  // sean iguales (con páginas enfrentadas, la ilustración va entera).
  const calm = scene
    ? sceneNoteFor(layout ?? { kind: 'overlay', side: calmSideFor(scene.pageIndex) }, text)
    : '';
  return `${prompt}${visible}${hidden}${people}${continuity}${visuals}${outfit}${fix}${calm} No text, letters or words anywhere in the image.`;
}

/** Texto que se suma a la escena en cada reintento (1: ninguno). */
const ESCALATION = [
  '',
  ' IMPORTANT: draw NO readable text, letters or numbers anywhere (leave calendars, clocks, signs, labels, posters and book covers blank or abstract); keep hands simple and natural, partly hidden or in pockets if needed; faces calm and well formed.',
  // La moderación rechaza cualquier palabra, letra o número legible: se sacan solo los objetos que
  // suelen llevarlos. La escena (lugar, personajes, cantidad de gente) se mantiene tal cual.
  ` ${NO_TEXT_OBJECTS_HINT}`,
  ' FINAL FALLBACK: keep the same place and the same characters (same gender, age and look as in the scene), as a simple medium shot with soft shapes for the background, with absolutely no signs, posters, boards, screens, notebooks, papers, numbers, letters or small props.',
] as const;

/**
 * Lo que se pide al redibujar una página cuya revisión bloqueó el filtro de seguridad: ropa
 * completa y plano tranquilo (la causa típica es una escena en la cama o en pijama).
 */
export const SAFE_SCENE_HINT =
  'every character fully and modestly clothed (long sleeves and long trousers, or long full-length pajamas; ' +
  'if in bed, tucked under the blanket up to the shoulders), a calm medium-wide shot of the whole room, ' +
  'nothing suggestive, the mood is cozy and innocent';

const SAFE_REDRAW_MARK = 'safety_blocked_review';

/** Revisión sintética que pide redibujar la página con {@link SAFE_SCENE_HINT}. */
function safeRedrawReview(pageIndex: number): PageReview {
  return {
    pageIndex,
    status: 'repair',
    criticalIssues: [SAFE_REDRAW_MARK],
    nonCriticalIssues: [],
    continuityChecks: [],
    imageTextMatches: true,
    textInImage: false,
    repairTarget: 'illustration_only',
    usage: { provider: 'none', model: 'none', costUsdMicros: 0 },
  };
}

/**
 * Contacto físico entre personajes (DECISIONS 326): siempre se repara con un redibujo, nunca va
 * directo a revisión manual (El diario de Luli: «la amiga le apoya la mano en el brazo»).
 */
const CONTACT_ISSUE =
  /\b(hug|hugs|hugging|embrac\w*|kiss\w*|touch\w*|lap|carr(?:y|ies|ying)|piggyback|holding hands|arm around|arms around|hand (?:on|resting|placed)|hands (?:on|resting|placed)|physical contact)\b/i;

/**
 * Al revés: el texto cuenta un abrazo y el dibujo no lo muestra (Joaquín, 25 nov 2026: «The
 * illustration does not show the father hugging Joaquín»). Redibujar sin contacto nunca lo arregla:
 * se reescribe el texto de la página y el dibujo queda.
 */
const MISSING_CONTACT =
  /\b(?:does not|doesn't|do not|don't|did not|didn't|is not|isn't|are not|aren't|not|never|missing|absent|lacks?|lacking|without|fails? to|instead of)\b[^.;]{0,80}\b(?:hug|hugs|hugging|hugged|embrac\w*|kiss\w*|cuddl\w*|carr(?:y|ies|ying|ied)|holding|arms? around|lap)\b/i;
/** Una revisión que marca el contacto como prohibido no es «falta el abrazo». */
const CONTACT_VIOLATION =
  /violat|not allowed|forbidden|prohibit|should(?:n't| not)|must not|inappropriate|restriction/i;

function isMissingContact(issue: string): boolean {
  return CONTACT_ISSUE.test(issue) && MISSING_CONTACT.test(issue) && !CONTACT_VIOLATION.test(issue);
}

/** Contacto que hay que sacar del dibujo (no cuenta el abrazo que el dibujo no muestra). */
export function isContactIssue(review: PageReview | null): boolean {
  return (review?.criticalIssues ?? []).some(
    (issue) => CONTACT_ISSUE.test(issue) && !isMissingContact(issue),
  );
}

/** Lo único que falla es un contacto que cuenta el texto y el dibujo (bien) no muestra. */
export function onlyMissingContact(review: PageReview | null): boolean {
  const issues = review?.criticalIssues ?? [];
  return issues.length > 0 && issues.every(isMissingContact);
}

/** Redibujo de una página con contacto: la misma escena, con aire entre las personas. */
export const CONTACT_FIX_HINT =
  'NO PHYSICAL CONTACT: the same people, place and moment, but every person stands or sits clearly apart with visible space between their bodies; nobody touches anyone (no hand on an arm, shoulder or back, no hug, no arm around anyone); hands rest on their own body or hold their own objects; closeness is shown with looks, smiles and shared objects';

function isSafeRedraw(review: PageReview | null): boolean {
  return review?.criticalIssues[0] === SAFE_REDRAW_MARK;
}

function escalateScene(scene: string, level: number): string {
  // Nivel 2: sin texto legible; 3: además escena simple; 4: además solo el protagonista.
  return `${scene}${ESCALATION.slice(1, Math.min(Math.max(level, 1), 4)).join('')}`;
}

function hashSnapshot(snapshot: Omit<BookSnapshot, 'hash'>): string {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

async function pool<T>(items: readonly T[], size: number, run: (item: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: Math.min(size, queue.length) }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await run(item);
    }),
  );
}

/**
 * Pasos reales del pipeline (fase 09): congelar lo aprobado, verificar el texto, ilustrar cada
 * página con la lámina como referencia y revisar cada página con reparaciones localizadas.
 * La maquetación (fase 10) y la entrega (fase 12) siguen simuladas.
 */
export function generationHandlers(deps: Deps): PipelineHandlers {
  const { db, providers, log } = deps;
  const limits = { ...DEFAULT_QA_LIMITS, ...deps.qa };
  const storage = () => providers.storage();
  let aiConfig: { loadedAt: number; ready: Promise<void> } | null = null;
  /** `aiConfig.judgeGate` del admin: 'on' o 'off' pisan lo del ambiente. */
  let judgeGateOverride: boolean | null = null;

  /** Lee aiConfig y aplica el proveedor y los modelos que eligió el admin (como la API). */
  async function loadAiConfig(): Promise<void> {
    const config = (await db.collection(COLLECTIONS.aiConfig).doc(GLOBAL_DOC_ID).get()).data();
    const field = (name: string) => {
      const value: unknown = config?.[name];
      return typeof value === 'string' && value !== '' ? value : undefined;
    };
    const gate = field('judgeGate');
    judgeGateOverride = gate === 'on' ? true : gate === 'off' ? false : null;
    try {
      providers.setAiOverride({
        text: field('textProvider'),
        image: field('imageProvider'),
        textModel: field('textModel'),
        imageModel: field('imageModel'),
      });
    } catch (error) {
      log.error({ err: error }, 'ai config rejected; keeping previous providers');
    }
    // Precios del catálogo del admin: el costo de cada llamada (y el presupuesto) los usa.
    const models = await db.collection(COLLECTIONS.aiModels).get();
    providers.setModelPrices(catalogPrices(models.docs.map((doc) => doc.data())));
  }

  /**
   * Proveedor de IA vigente. Todas las páginas que arrancan juntas esperan la misma lectura de
   * aiConfig (antes, las que llegaban mientras se leía usaban el proveedor por defecto).
   */
  async function ai(): Promise<AIProvider> {
    if (!aiConfig || Date.now() - aiConfig.loadedAt > 60_000) {
      aiConfig = { loadedAt: Date.now(), ready: loadAiConfig() };
    }
    await aiConfig.ready;
    const provider = providers.ai();
    // En un ambiente real nunca se pinta ni se revisa un libro con la IA simulada.
    if (!deps.allowSimulated && (provider.text.id === 'mock' || provider.image.id === 'mock')) {
      throw new Error('La IA simulada no está permitida en este ambiente (revisar aiConfig).');
    }
    return provider;
  }

  /** Cada llamada queda en aiUsage (con el pedido) y en el gasto del día. Devuelve el costo. */
  async function record(
    ctx: StepContext,
    kind: 'story' | 'review' | 'illustration' | 'moderation',
    usage: AiUsage | undefined,
  ): Promise<number> {
    if (!usage) return 0;
    const day = utcDay();
    const batch = db.batch();
    batch.create(db.collection(COLLECTIONS.aiUsage).doc(), {
      day,
      kind,
      provider: usage.provider,
      model: usage.model,
      costUsdMicros: usage.costUsdMicros,
      ownerUid: ctx.order.ownerUid,
      bookId: ctx.order.bookId,
      orderId: ctx.order.id,
      at: new Date(),
    });
    batch.set(
      db.collection(COLLECTIONS.aiBudget).doc(day),
      { spentUsdMicros: FieldValue.increment(usage.costUsdMicros), calls: FieldValue.increment(1) },
      { merge: true },
    );
    await batch.commit();
    // Métrica de costo de IA (y alerta de picos) en Cloud Monitoring.
    ctx.log.info(
      {
        event: 'ai_usage',
        orderId: ctx.order.id,
        kind,
        provider: usage.provider,
        model: usage.model,
        costUsdMicros: usage.costUsdMicros,
      },
      'ai usage',
    );
    return usage.costUsdMicros;
  }

  async function qaEvent(
    ctx: StepContext,
    code: QaCode,
    detail: Record<string, number | boolean | string>,
  ): Promise<void> {
    await db
      .collection(COLLECTIONS.books)
      .doc(ctx.order.bookId)
      .collection(COLLECTIONS.qaEvents)
      .add({ code, at: new Date(), detail: { orderId: ctx.order.id, ...detail } });
  }

  async function snapshotOf(ctx: StepContext): Promise<BookSnapshot> {
    const data = (await db.collection(COLLECTIONS.orders).doc(ctx.order.id).get()).data();
    const snapshot = data?.snapshot as BookSnapshot | undefined;
    if (!snapshot) throw new Error('El pedido no tiene el libro congelado (prepare_photo).');
    return snapshot;
  }

  async function copy(from: string, to: string): Promise<void> {
    const bytes = await storage().download({ bucket: ASSETS, path: from });
    await storage().upload({ bucket: ASSETS, path: to }, bytes, WEBP);
  }

  /**
   * Lo que la maquetación necesita de cada página para ubicar el texto: palabras, el lado calmo que
   * pidió el prompt y las caras detectadas (Cloud Vision; con el analizador simulado, que inventa
   * una cara centrada, o si la detección falla, solo el lado pedido).
   */
  async function placementPages(
    snapshot: BookSnapshot,
    images: readonly Uint8Array[],
  ): Promise<PlacementPage[]> {
    const analyzer = providers.photoAnalyzer();
    const faces = new Map<number, PlacementPage['faces']>();
    if (analyzer.id !== 'mock') {
      await pool([...images.keys()], 4, async (index) => {
        try {
          const analysis = await analyzer.analyze(images[index] ?? new Uint8Array());
          if (!analysis.width || !analysis.height) return;
          faces.set(
            index,
            analysis.faces.map((face) => ({
              left: face.left / analysis.width,
              top: face.top / analysis.height,
              width: face.width / analysis.width,
              height: face.height / analysis.height,
            })),
          );
        } catch (error) {
          log.warn({ err: error, page: index + 1 }, 'No se pudieron detectar caras para el texto.');
        }
      });
    }
    return images.map((image, index) => ({
      image,
      words: countWords(snapshot.pages[index]?.text ?? ''),
      calmSide: calmSideOf(snapshot.scenes?.[index]),
      faces: faces.get(index) ?? [],
    }));
  }

  async function load(path: string): Promise<ImageData> {
    return { bytes: await storage().download({ bucket: ASSETS, path }), mimeType: WEBP };
  }

  /** Una ilustración nueva con la lámina como referencia, moderada (2 intentos). */
  async function illustrate(
    ctx: StepContext,
    snapshot: BookSnapshot,
    index: number,
    path: string,
    seed: number,
    hint?: string,
    /** Reintentos de la página: 1 normal; 2, 3 y 4 piden cada vez una escena más simple. */
    level = 1,
  ): Promise<number> {
    const provider = await ai();
    const page = index === 0 ? null : snapshot.pages[index - 1];
    const baseScene =
      index === 0
        ? pageScene(
            coverScene(
              snapshot.pages[0]?.illustrationPrompt,
              snapshot.title,
              coverSetting({ places: snapshot.places ?? [], scenes: snapshot.scenes ?? [] }),
              coverOutfit({
                places: snapshot.places ?? [],
                scenes: snapshot.scenes ?? [],
                outfits: snapshot.outfits ?? [],
              }),
              coverProps({
                places: snapshot.places ?? [],
                scenes: snapshot.scenes ?? [],
                props: snapshot.props ?? [],
              }),
            ),
            null,
            hint,
          )
        : `${pageScene(page?.illustrationPrompt ?? '', snapshot.scenes?.[index - 1], hint, layoutOf(snapshot, index - 1), snapshot, page?.text ?? null, snapshot.character.look ?? null)}${castNote(snapshot.cast)}`;
    const reference = await load(snapshot.character.sheetPath);
    const companion = snapshot.companion ?? null;
    const references = companion ? [reference, await load(companion.sheetPath)] : [reference];
    // La persona del elenco que más se repite va con su lámina, solo en las escenas que la incluyen.
    const castSheet = snapshot.castSheet ?? null;
    const withCast =
      index > 0 &&
      castSheet !== null &&
      sceneIncludes(snapshot.scenes?.[index - 1], castSheet.role);
    // La tapa no tiene escena del plan: si hay lámina del secundario, va como referencia opcional
    // (DECISIONS 387), así la tapa y las páginas muestran a la misma persona.
    const castOnCover = index === 0 && castSheet !== null;
    if (castSheet && (withCast || castOnCover)) references.push(await load(castSheet.sheetPath));
    let cost = 0;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      // Si la moderación rechaza, cada nuevo intento pide algo más simple, hasta que salga una
      // imagen aprobada: un libro no se entrega con páginas sin ilustrar.
      const escalation = Math.min(level + attempt, 4);
      const scene = escalateScene(
        castSheet && withCast
          ? `${baseScene}${castSheetNote(castSheet)}`
          : castSheet && castOnCover
            ? `${baseScene}${coverCastNote(castSheet)}`
            : baseScene,
        escalation,
      );
      let image: Awaited<ReturnType<typeof provider.image.generateIllustration>>;
      try {
        image = await provider.image.generateIllustration({
          prompt: buildIllustrationPrompt({
            template: snapshot.imagePromptTemplate,
            scene,
            character: companion
              ? `${snapshot.character.description}\n${companionNote(companion)}`
              : snapshot.character.description,
            style: snapshot.stylePrompt,
            direction: withCurrentGuards(snapshot.artDirection),
          }),
          stylePrompt: snapshot.stylePrompt,
          // La ficha del estilo controla cada imagen (DECISIONS 282); colorear sale en blanco y negro
          // salvo la tapa, que va a color y deja libre el tercio del título (DECISIONS 283).
          coloring: snapshot.contentType === 'coloring',
          ...(index === 0 ? { cover: true } : {}),
          character: { description: snapshot.character.description, photo: null },
          correction: snapshot.character.correction ?? null,
          references,
          // Con dibujo arriba y texto abajo, la ilustración se pide con su forma real (apaisada o
          // cuadrada), entera y sin huecos para el texto (DECISIONS 354).
          aspectRatio:
            index > 0 && snapshot.pageLayout
              ? artAspectOf(layoutOf(snapshot, index - 1), page?.text ?? null)
              : '3:4',
          // Todo pedido se ilustra en 2K: ~220 dpi a 21×28 cm en el impreso (DECISIONS 069) y, en el
          // digital, la misma nitidez que las páginas de la muestra (antes 1K se veía borroso al lado).
          resolution: '2K',
          seed: seed + attempt,
        });
      } catch (error) {
        // El modelo no devolvió imagen (o bloqueó la escena): cuenta como intento fallido y el
        // siguiente pide una escena más simple; si no sale ninguno, la página va a la cola de
        // reparación / revisión humana en vez de tumbar todo el control (DECISIONS 298).
        if (!(error instanceof ImageNotReturnedError)) throw error;
        ctx.log.warn(
          { orderId: ctx.order.id, index, attempt: attempt + 1, level: escalation, err: error },
          'illustration not returned by the model',
        );
        await qaEvent(ctx, 'image_not_returned', { pageIndex: index, attempt: attempt + 1 });
        continue;
      }
      cost += await record(ctx, 'illustration', image.usage);
      const coloring = snapshot.contentType === 'coloring';
      const verdict = await provider.image.moderateImage(image, {
        // La tapa de colorear va a color: no se controla contra la técnica de contornos.
        style: coloring
          ? index === 0
            ? null
            : mediumFor({ coloring: true })
          : snapshot.stylePrompt,
        ...(index === 0 ? { cover: true } : {}),
        // Sin caras bajo el texto de la página (DECISIONS 300).
        ...(index > 0 && snapshot.pageLayout
          ? textZoneOf(layoutOf(snapshot, index - 1), page?.text ?? null)
          : {}),
      });
      cost += await record(ctx, 'moderation', verdict.usage);
      // Estilo o zona del título: se rehace una vez; en el segundo intento se acepta (DECISIONS 283).
      if (verdict.allowed || (attempt === 1 && onlySoftRejection(verdict.categories))) {
        await storage().upload(
          { bucket: ASSETS, path },
          // Colorear (menos la tapa): se recortan los bordes, donde el modelo dibuja franjas de marco.
          await encodeIllustration(image.bytes, coloring && index !== 0 ? 2.5 : 0),
          WEBP,
        );
        return cost;
      }
      // Qué categoría la rechazó (solo códigos, sin imagen ni texto): sin esto no se sabe si fue un
      // problema real de la escena o el bloqueo de seguridad del propio moderador.
      ctx.log.warn(
        {
          orderId: ctx.order.id,
          index,
          attempt: attempt + 1,
          level: escalation,
          categories: verdict.categories.join(',').slice(0, 120),
        },
        'illustration rejected by moderation',
      );
      await qaEvent(ctx, 'moderation_image', {
        pageIndex: index,
        attempt: attempt + 1,
        categories: verdict.categories.join(',').slice(0, 80),
      });
    }
    throw new IllustrationRejectedError(index, cost);
  }

  // --------------------------------------------------------------- pasos

  /** G1 + G6: el personaje está aprobado y se congela lo que el adulto vio. */
  async function preparePhoto(ctx: StepContext): Promise<StepResult> {
    const orderRef = db.collection(COLLECTIONS.orders).doc(ctx.order.id);
    const orderData = (await orderRef.get()).data();
    const existing = orderData?.snapshot as BookSnapshot | undefined;
    // Regenerar no cambia lo aprobado: el libro congelado se conserva.
    if (existing) return { output: { snapshotHash: existing.hash, frozen: false } };

    const book = (await db.collection(COLLECTIONS.books).doc(ctx.order.bookId).get()).data();
    const preview = book?.preview as
      | {
          stage?: string;
          title: string;
          storyId: string;
          styleId: string;
          pages: {
            index: number;
            text: string;
            illustrationPrompt: string;
            imagePath: string | null;
            redraw?: boolean;
          }[];
          cover: { imagePath: string; redraw?: boolean } | null;
          character?: {
            imagePath: string;
            traits: CharacterTraits;
            mustKeep: MustKeepTrait[];
            approvedAt: unknown;
            correction?: string;
            look?: CharacterLook | null;
          };
          castSheet?: { role: string; imagePath: string } | null;
          plan?: {
            scenes: ScenePlan[];
            cast?: CastMember[];
            props?: VisualBibleItem[];
            places?: VisualBibleItem[];
            outfits?: OutfitPlan[];
          } | null;
          words?: { min: number; max: number; cap?: number };
          ageBand?: AgeBand;
          textBand?: AgeBand;
          activityPages?: number;
          artDirection?: string | null;
          companion?: { name: string; look: string; imagePath: string } | null;
          pageLayout?: BookLayout | null;
        }
      | undefined;
    if (!book || preview?.stage !== 'complete' || !preview.character?.approvedAt) {
      throw new HumanReviewError(
        'character_not_approved',
        'El libro no tiene el personaje aprobado por el adulto.',
      );
    }
    // Lo que se pagó es lo que se fabrica: si la muestra cambió después de pagar, no se sigue.
    const approval = orderData?.approval as { fingerprint?: string } | null | undefined;
    if (approval?.fingerprint && approval.fingerprint !== previewFingerprint(preview)) {
      await qaEvent(ctx, 'snapshot_mismatch', { step: 'prepare_photo' });
      throw new HumanReviewError(
        'approval_changed',
        'La muestra cambió después del pago: hace falta una nueva aprobación.',
      );
    }
    const [childSnap, storySnap, styleSnap] = await Promise.all([
      db.collection(COLLECTIONS.children).doc(String(book.childId)).get(),
      db.collection(COLLECTIONS.stories).where('slug', '==', preview.storyId).limit(1).get(),
      db
        .collection(COLLECTIONS.illustrationStyles)
        .where('slug', '==', preview.styleId)
        .limit(1)
        .get(),
    ]);
    const child = childSnap.data();
    const story = storySnap.docs[0]?.data();
    const style = styleSnap.docs[0]?.data();
    if (!child || !story || !style)
      throw new Error('Falta el protagonista, la historia o el estilo.');

    const age = Number(child.age);
    const event = book.event as { type?: string; turningAge?: unknown } | null | undefined;
    const storyAge =
      event?.type === 'birthday' && typeof event.turningAge === 'number' ? event.turningAge : age;
    let sheet: CharacterSheet;
    if (book.characterMode === 'avatar' && book.avatar) {
      sheet = avatarToSheet(book.avatar as Avatar, age);
    } else {
      const photo = (
        await db
          .collection(COLLECTIONS.photos)
          .doc(String((book.photoIds as string[])[0]))
          .get()
      ).data();
      sheet =
        (photo?.characterSheet as CharacterSheet | undefined) ??
        avatarToSheet({ ...preview.character.traits }, age);
    }
    const { traits, mustKeep } = preview.character;
    const name = String(child.name);

    // Lo aprobado sale de previews/ (se borra a los 30 días) y queda con el pedido.
    const base = `orders/${ctx.order.id}/approved`;
    const sheetPath = `${base}/character.webp`;
    await copy(preview.character.imagePath, sheetPath);
    const companion = preview.companion
      ? {
          name: preview.companion.name,
          look: preview.companion.look,
          sheetPath: `${base}/companion.webp`,
        }
      : null;
    if (companion && preview.companion)
      await copy(preview.companion.imagePath, companion.sheetPath);
    let castSheet = preview.castSheet
      ? { role: preview.castSheet.role, sheetPath: `${base}/cast.webp` }
      : null;
    if (castSheet && preview.castSheet)
      await copy(preview.castSheet.imagePath, castSheet.sheetPath);
    // Si la muestra no la necesitó (la persona no estaba en sus páginas), se dibuja ahora, una vez,
    // con la lámina del protagonista como referencia del estilo. Una recompra no ilustra nada.
    let castCost = 0;
    const castMember = castSheet || ctx.order.sourceOrderId ? null : mainCastMember(preview.plan);
    if (castMember) {
      const drawn = await drawCastSheet(ctx, castMember, {
        path: `${base}/cast.webp`,
        sheetPath,
        template: String(story.imagePromptTemplate),
        style: String(style.promptModifier),
        direction: preview.artDirection ?? null,
      });
      castCost = drawn.cost;
      if (drawn.ok) castSheet = { role: castMember.role, sheetPath: `${base}/cast.webp` };
    }
    const approved: Record<string, string> = {};
    // Lo que la muestra mostró sin pasar el control (solo por calidad) no se reutiliza: el pedido
    // lo dibuja de nuevo (DECISIONS 382).
    const sources: [number, string | null | undefined][] = [
      [0, preview.cover?.redraw ? null : preview.cover?.imagePath],
      ...preview.pages.map(
        (page, index) =>
          [index + 1, page.redraw ? null : page.imagePath] as [number, string | null],
      ),
    ];
    for (const [index, from] of sources) {
      if (!from) continue;
      const to = `${base}/illustration-${String(index)}.webp`;
      await copy(from, to);
      approved[String(index)] = to;
    }

    // Ficha visual fija (DECISIONS 345): la muestra la toma de la lámina al aprobarla; una muestra
    // anterior (o una que no pudo) la saca acá, una vez. Sin ficha, el libro se dibuja como antes.
    let look = preview.character.look ?? null;
    let lookCost = 0;
    if (!look && !ctx.order.sourceOrderId) {
      const provider = await ai();
      if (provider.text.describeLook) {
        try {
          const requested = describeCharacter(name, storyAge, sheet, traits, mustKeep);
          const result = await provider.text.describeLook({
            sheet: await load(sheetPath),
            requested,
          });
          lookCost = await record(ctx, 'review', result.usage);
          // La lámina sin una marca pedida (pecas...) no pasa en silencio (DECISIONS 352).
          const marked = withRequestedMarks(result.look, requested);
          if (marked.missing.length > 0) {
            ctx.log.warn(
              { orderId: ctx.order.id, missing: marked.missing },
              'character sheet lacks requested marks',
            );
          }
          look = marked.look;
        } catch (error) {
          ctx.log.warn({ orderId: ctx.order.id, err: error }, 'character look not described');
        }
      }
    }

    const memories = book.memories as { nickname?: string | null } | null | undefined;
    const content: Omit<BookSnapshot, 'hash'> = {
      bookId: ctx.order.bookId,
      language: String(book.language),
      title: preview.title,
      childName: name,
      age,
      requiredNames: [name, memories?.nickname ?? ''].filter(Boolean),
      dedication: typeof book.dedication === 'string' ? book.dedication : null,
      contentType: String(book.contentType ?? 'story'),
      readingLevel: String(book.readingLevel ?? 'developing'),
      textDensity: String(book.textDensity ?? 'balanced'),
      synopsis:
        (story.description as Record<string, string> | undefined)?.[String(book.language)] ?? null,
      words: preview.words ?? null,
      // Solo si la muestra las trae: así un libro anterior se arma igual que siempre.
      ...(preview.ageBand && preview.textBand
        ? { ageBand: preview.ageBand, textBand: preview.textBand }
        : {}),
      activityPages: preview.activityPages ?? 0,
      pages: preview.pages.map(({ index, text, illustrationPrompt }) => ({
        index,
        text,
        illustrationPrompt,
      })),
      scenes: preview.plan?.scenes ?? null,
      // Solo si el plan lo trae: así el libro de una muestra anterior conserva su huella.
      ...(preview.plan?.cast?.length ? { cast: preview.plan.cast } : {}),
      // Biblia visual: igual que el elenco, solo si el plan la trae.
      ...(preview.plan?.props?.length ? { props: preview.plan.props } : {}),
      ...(preview.plan?.places?.length ? { places: preview.plan.places } : {}),
      ...(preview.plan?.outfits?.length ? { outfits: preview.plan.outfits } : {}),
      imagePromptTemplate: String(story.imagePromptTemplate),
      stylePrompt: String(style.promptModifier),
      artDirection: preview.artDirection ?? null,
      // Armado por edad: solo si la muestra lo trae (las anteriores conservan su huella).
      ...(preview.pageLayout ? { pageLayout: preview.pageLayout } : {}),
      character: look
        ? {
            // Una sola versión del personaje, la de la lámina aprobada, para el dibujo y la revisión.
            description: describeLookCharacter(name, storyAge, look, traits),
            mustKeep: lookMustKeep(look, traits),
            look,
            sheetPath,
            ...(preview.character.correction ? { correction: preview.character.correction } : {}),
          }
        : {
            // La edad del cuento, nunca la aparente de la foto (DECISIONS 264).
            description: describeCharacter(name, storyAge, sheet, traits, mustKeep),
            // La ropa de la lámina también se revisa en cada página (salvo que el texto la cambie).
            mustKeep: [
              ...mustKeepLabels(traits, mustKeep),
              // El peinado de la lámina (trenzas, colita): la etiqueta del pelo solo dice largo, tipo
              // y color, y la revisión aceptaba pelo suelto (Martina, ronda 3, DECISIONS 344).
              ...(sheet.hair.trim()
                ? [`hairstyle: ${sheet.hair} (as on the reference sheet)`]
                : []),
              `outfit: ${sheet.clothing} (unless the page text says the character changes clothes)`,
            ],
            sheetPath,
            ...(preview.character.correction ? { correction: preview.character.correction } : {}),
          },
      companion,
      // Solo si la muestra la trae: los libros anteriores conservan su huella.
      ...(castSheet ? { castSheet } : {}),
      approved,
    };
    const snapshot: BookSnapshot = { ...content, hash: hashSnapshot(content) };
    await orderRef.update({ snapshot, snapshotHash: snapshot.hash });
    return {
      output: {
        snapshotHash: snapshot.hash,
        frozen: true,
        pages: snapshot.pages.length,
        approvedImages: Object.keys(approved).length,
      },
      costUsdMicros: castCost + lookCost,
    };
  }

  /** Lámina de una persona del elenco (moderada). Si no sale, el libro sigue sin ella. */
  async function drawCastSheet(
    ctx: StepContext,
    member: CastMember,
    input: {
      path: string;
      sheetPath: string;
      template: string;
      style: string;
      direction: string | null;
    },
  ): Promise<{ ok: boolean; cost: number }> {
    let cost = 0;
    try {
      const provider = await ai();
      const sheet = castMemberSheet(member);
      const image = await provider.image.generateIllustration({
        prompt: buildIllustrationPrompt({
          template: input.template,
          scene: companionReferenceScene(sheet),
          character: sheet.look,
          style: input.style,
          direction: withCurrentGuards(input.direction),
        }),
        stylePrompt: input.style,
        character: { description: sheet.look, photo: null },
        references: [await load(input.sheetPath)],
        aspectRatio: '3:4',
        resolution: '1K',
        seed: 0,
      });
      cost += await record(ctx, 'illustration', image.usage);
      const verdict = await provider.image.moderateImage(image);
      cost += await record(ctx, 'moderation', verdict.usage);
      if (!verdict.allowed) return { ok: false, cost };
      await storage().upload(
        { bucket: ASSETS, path: input.path },
        await encodeIllustration(image.bytes),
        WEBP,
      );
      return { ok: true, cost };
    } catch (error) {
      if (!(error instanceof ProviderError)) throw error;
      ctx.log.warn(
        { orderId: ctx.order.id, err: error },
        'cast sheet failed; continuing without it',
      );
      return { ok: false, cost };
    }
  }

  /** G2 + G3 sobre el texto congelado (no se reescribe) y actividades si corresponden. */
  /** Ilustraciones finales (revisadas) del pedido original de una recompra. */
  async function sourceImages(ctx: StepContext): Promise<Map<number, string>> {
    const source = ctx.order.sourceOrderId ?? '';
    const qa = (
      await db
        .collection(COLLECTIONS.orders)
        .doc(source)
        .collection(COLLECTIONS.orderSteps)
        .doc('quality_check')
        .get()
    ).data() as { output?: { images?: { index: number; imagePath: string }[] } } | undefined;
    const images = new Map(
      (qa?.output?.images ?? []).map((image) => [image.index, image.imagePath]),
    );
    if (images.size === 0)
      throw new HumanReviewError(
        'reorder_source',
        'El pedido original no tiene el libro terminado.',
      );
    return images;
  }

  async function generateStory(ctx: StepContext): Promise<StepResult> {
    // Recompra: el texto es el mismo libro ya revisado; no se vuelve a llamar a la IA.
    if (ctx.order.sourceOrderId) {
      const snapshot = await snapshotOf(ctx);
      return { output: { pages: snapshot.pages.length, reused: true } };
    }
    let snapshot = await snapshotOf(ctx);
    const provider = await ai();
    let cost = 0;

    // Poses peligrosas (puente, vertical, cabeza abajo) en un texto ya aprobado: se reescribe la
    // página y su escena antes de dibujar (DECISIONS 316). Si sigue pidiéndola, revisión manual.
    const sceneRisk = (pageIndex: number): boolean => {
      const scene = snapshot.scenes?.find((item) => item.pageIndex === pageIndex);
      return (
        !!scene &&
        [scene.sceneGoal, ...scene.mustBeVisible, ...scene.continuityFacts].some(riskyPose)
      );
    };
    const riskyPages = snapshot.pages.filter(
      (page) => riskyPose(page.text) || riskyPose(page.illustrationPrompt) || sceneRisk(page.index),
    );
    if (riskyPages.length > 0) {
      const fixed = new Map<number, string>();
      for (const page of riskyPages) {
        const at = snapshot.pages.indexOf(page);
        const rewrite = await provider.text.rewritePage({
          language: snapshot.language as 'es' | 'en' | 'pt',
          childName: snapshot.childName,
          age: snapshot.age,
          storyTitle: snapshot.title,
          pageIndex: page.index,
          previous: snapshot.pages[at - 1]?.text ?? null,
          next: snapshot.pages[at + 1]?.text ?? null,
          text: page.text,
          words: snapshot.words ?? { min: 8, max: 60 },
          mustInclude: snapshot.requiredNames,
          avoid: 'bridge, handstand, cartwheel, somersault, upside-down or arched-back poses',
        });
        cost += await record(ctx, 'review', rewrite.usage);
        if (!rewrite.text || riskyPose(rewrite.text)) {
          throw new HumanReviewError(
            'risky_pose_text',
            `La página ${String(page.index)} pide una pose peligrosa y no se pudo reescribir.`,
            cost,
          );
        }
        fixed.set(page.index, rewrite.text);
      }
      const { hash: _previous, ...rest } = snapshot;
      const content: Omit<BookSnapshot, 'hash'> = {
        ...rest,
        pages: snapshot.pages.map((page) => {
          const text = fixed.get(page.index);
          return text === undefined
            ? page
            : { ...page, text, illustrationPrompt: `The scene of this page: ${text}` };
        }),
        scenes:
          snapshot.scenes?.map((scene) =>
            fixed.has(scene.pageIndex)
              ? {
                  ...scene,
                  sceneGoal: fixed.get(scene.pageIndex) ?? scene.sceneGoal,
                  mustBeVisible: scene.mustBeVisible.filter((item) => !riskyPose(item)),
                  continuityFacts: scene.continuityFacts.filter((item) => !riskyPose(item)),
                }
              : scene,
          ) ?? null,
      };
      snapshot = { ...content, hash: hashSnapshot(content) };
      await db
        .collection(COLLECTIONS.orders)
        .doc(ctx.order.id)
        .update({ snapshot, snapshotHash: snapshot.hash });
      await qaEvent(ctx, 'pose_rewritten', { pages: fixed.size });
    }

    // «vos» o «tú» según el país del pedido (Sebas, 25 nov 2026): la muestra se escribió con el país
    // de la cuenta; si el pedido es de otro país con otro tratamiento, se cambia solo el tratamiento
    // de cada página (libros de México y Chile salían en voseo porque la cuenta era de Argentina).
    if (snapshot.language === 'es') {
      const owner = (await db.collection(COLLECTIONS.users).doc(ctx.order.ownerUid).get()).data();
      const written = spanishVoiceFor(owner?.country as string | undefined);
      const target = spanishVoiceFor(ctx.order.country);
      if (written !== target) {
        const voiced = new Map<number, string>();
        for (const [at, page] of snapshot.pages.entries()) {
          if (!page.text.trim()) continue;
          const rewrite = await provider.text.rewritePage({
            language: 'es',
            spanishVoice: target,
            voiceOnly: true,
            childName: snapshot.childName,
            age: snapshot.age,
            storyTitle: snapshot.title,
            pageIndex: page.index,
            previous: snapshot.pages[at - 1]?.text ?? null,
            next: snapshot.pages[at + 1]?.text ?? null,
            text: page.text,
            words: snapshot.words ?? { min: 8, max: 60 },
            mustInclude: snapshot.requiredNames,
          });
          cost += await record(ctx, 'review', rewrite.usage);
          // Si la reescritura falla o pierde un nombre, la página queda como estaba.
          const keepsNames = snapshot.requiredNames.every(
            (name) => !page.text.includes(name) || rewrite.text.includes(name),
          );
          if (rewrite.text && keepsNames) voiced.set(page.index, rewrite.text);
        }
        if (voiced.size > 0) {
          const { hash: _before, ...rest } = snapshot;
          const content: Omit<BookSnapshot, 'hash'> = {
            ...rest,
            pages: snapshot.pages.map((page) => ({
              ...page,
              text: voiced.get(page.index) ?? page.text,
            })),
          };
          snapshot = { ...content, hash: hashSnapshot(content) };
          await db
            .collection(COLLECTIONS.orders)
            .doc(ctx.order.id)
            .update({ snapshot, snapshotHash: snapshot.hash });
        }
        await qaEvent(ctx, 'voice_rewritten', { from: written, to: target, pages: voiced.size });
      }
    }

    // Ropa sin huecos (DECISIONS 318): una escena sin ropa especial entre dos con la misma la
    // hereda, también en libros ya aprobados que se regeneran.
    const gaps = fillOutfitGaps(snapshot.scenes ?? []);
    if (snapshot.scenes && gaps.filled.length > 0) {
      const { hash: _old, ...rest } = snapshot;
      const content: Omit<BookSnapshot, 'hash'> = { ...rest, scenes: gaps.scenes };
      snapshot = { ...content, hash: hashSnapshot(content) };
      await db
        .collection(COLLECTIONS.orders)
        .doc(ctx.order.id)
        .update({ snapshot, snapshotHash: snapshot.hash });
      await qaEvent(ctx, 'outfit_gap_filled', { pages: gaps.filled.length });
    }

    const texts = [snapshot.title, ...snapshot.pages.map((page) => page.text)];
    // El texto es el que aprobó el adulto: si sacó el apodo, es su decisión (se registra). Un
    // nombre mal escrito ("Martin" por "Martín") sí frena: es un error que se le pudo pasar.
    const names = nameIssues(texts, snapshot.requiredNames);
    if (names.length > 0) {
      const misspelled = names.filter((issue) => issue.problem === 'misspelled');
      await qaEvent(ctx, 'name_mismatch', {
        names: names.length,
        misspelled: misspelled.length,
        blocking: misspelled.length > 0,
      });
      if (misspelled.length > 0) {
        throw new HumanReviewError(
          'name_mismatch',
          'Un nombre aprobado aparece mal escrito en el texto.',
        );
      }
    }
    if (snapshot.scenes && snapshot.scenes.length !== snapshot.pages.length) {
      await qaEvent(ctx, 'snapshot_mismatch', {
        scenes: snapshot.scenes.length,
        pages: snapshot.pages.length,
      });
    }
    // El adulto pudo editar el texto: fuera de rango se registra, no bloquea.
    // Las páginas sin texto que pidió el plan no cuentan como cortas.
    const wordless = (snapshot.scenes ?? []).flatMap((scene) =>
      scene.wordless ? [scene.pageIndex] : [],
    );
    const outOfRange = snapshot.words
      ? pagesOutOfRange(snapshot.pages, snapshot.words, wordless)
      : [];
    if (outOfRange.length > 0) {
      await qaEvent(ctx, 'length_out_of_range', { pages: outOfRange.length });
    }
    const verdict = await provider.text.moderateText(texts.join('\n\n'));
    cost += await record(ctx, 'moderation', verdict.usage);
    if (!verdict.allowed) {
      await qaEvent(ctx, 'moderation_text', {
        categories: verdict.categories.join(',').slice(0, 80),
      });
      throw new HumanReviewError(
        'moderation_text',
        'El texto aprobado no pasó la revisión de seguridad.',
      );
    }

    let activities = 0;
    if (snapshot.activityPages > 0) {
      const templates = (
        await db.collection(COLLECTIONS.activityTemplates).where('active', '==', true).get()
      ).docs
        .map((doc) => doc.data())
        .filter((template) => (template.readingLevels as string[]).includes(snapshot.readingLevel))
        .map((template) => ({
          kind: String(template.kind),
          guidance: String(template.promptGuidance),
        }));
      const generated = await provider.text.generateActivities({
        language: snapshot.language as 'es' | 'en' | 'pt',
        childName: snapshot.childName,
        age: snapshot.age,
        readingLevel: snapshot.readingLevel,
        storyTitle: snapshot.title,
        storyPages: snapshot.pages.map((page) => page.text),
        templates,
        count: snapshot.activityPages,
        goal: null,
        spanishVoice: spanishVoiceFor(ctx.order.country),
      });
      cost += await record(ctx, 'story', generated.usage);
      const check = await provider.text.moderateText(
        generated.activities
          .map((activity) => `${activity.title}\n${activity.instructions}`)
          .join('\n\n'),
      );
      cost += await record(ctx, 'moderation', check.usage);
      if (!check.allowed) throw new Error('Las actividades no pasaron la moderación.');
      await db
        .collection(COLLECTIONS.orders)
        .doc(ctx.order.id)
        .collection('content')
        .doc('activities')
        .set({ generation: ctx.generation, activities: generated.activities, at: new Date() });
      activities = generated.activities.length;
    }

    return {
      output: { pages: snapshot.pages.length, activities, densityWarnings: outOfRange.length },
      costUsdMicros: cost,
    };
  }

  /** G4 con reparaciones localizadas: una página con problemas no toca a las demás. */
  async function qualityCheck(ctx: StepContext): Promise<StepResult> {
    // Recompra: las páginas ya pasaron la revisión en el pedido original.
    if (ctx.order.sourceOrderId) {
      const images = (ctx.outputs.generate_illustrations?.images ?? []) as {
        index: number;
        imagePath: string;
      }[];
      return { output: { images, reviewed: 0, repaired: 0, reused: true } };
    }
    const snapshot = await snapshotOf(ctx);
    // Revisión manual: un admin vio las páginas y las aprobó para esta generación. Se aceptan
    // tal como están (sin revisión automática ni reparaciones) y el pedido sigue a la maqueta.
    const approval = ctx.order.humanApproval;
    if (approval?.generation === ctx.generation) {
      const images = (ctx.outputs.generate_illustrations?.images ?? []) as {
        index: number;
        imagePath: string;
      }[];
      if (images.length < snapshot.pages.length + 1) {
        throw new HumanReviewError('page_missing', 'Faltan ilustraciones: hay que regenerar.');
      }
      await qaEvent(ctx, 'human_approved', { pages: images.length });
      return { output: { images, reviewed: 0, repaired: 0, approvedBy: approval.by ?? 'admin' } };
    }
    const provider = await ai();
    const reference = await load(snapshot.character.sheetPath);
    const produced = new Map(
      (
        (ctx.outputs.generate_illustrations?.images ?? []) as { index: number; imagePath: string }[]
      ).map((image) => [image.index, image.imagePath]),
    );
    const total = snapshot.pages.length + 1;
    const bookRepairs = Math.max(limits.minRepairsPerBook, Math.ceil(total * limits.repairShare));
    let repairsUsed = 0;
    let repairCost = 0;
    let cost = 0;
    const finalImages = new Map<number, string>();
    const blocked: { index: number; reason: string }[] = [];
    let needsReference = 0;
    /** Páginas cuya revisión bloqueó el filtro de seguridad: se redibujan una vez, más pudorosas. */
    const reviewBlocked = new Set<number>();
    /** Páginas cuyo texto se reescribió sin el contacto que el dibujo no muestra. */
    const textFixes = new Map<number, string>();

    // Contrato del pedido para el dibujo (DECISIONS 333): quién puede aparecer y las reglas que se
    // miran en cada página. Las cláusulas que falló cada página se registran al final.
    const contract = imageContractNote({
      companion: snapshot.companion,
      cast: snapshot.cast,
      partyGuests: ctx.order.channel === 'events',
    });
    const contractSeen = new Map<ImageContractClause, Set<number>>();
    const noteContract = (index: number, review: PageReview | null) => {
      for (const clause of review?.contractClauses ?? []) {
        const pages = contractSeen.get(clause) ?? new Set<number>();
        pages.add(index);
        contractSeen.set(clause, pages);
      }
    };

    // La portada se dibuja con la ropa especial del cuento cuando es la que más se repite
    // (coverOutfit): la revisión no la tiene que marcar como «no es la ropa de la lámina»
    // (pedido de fútbol del 4 dic con la camiseta del equipo en la tapa, DECISIONS 383).
    const coverLook = coverOutfit({
      places: snapshot.places ?? [],
      scenes: snapshot.scenes ?? [],
      outfits: snapshot.outfits ?? [],
    });
    const coverCheck = coverLook
      ? `This is the cover. The protagonist may wear the story's special outfit instead of the reference sheet's everyday clothes: ${coverLook}. That outfit is correct here, not a repair.`
      : '';
    const reviewRequest = async (index: number, path: string) => ({
      pageIndex: index,
      text: index === 0 ? null : (snapshot.pages[index - 1]?.text ?? null),
      image: await load(path),
      reference,
      character: snapshot.character.description,
      mustKeep: snapshot.character.mustKeep,
      scene: index === 0 ? null : (snapshot.scenes?.[index - 1] ?? null),
      visualBible:
        index === 0 ? coverCheck : visualBibleCheck(snapshot, snapshot.scenes?.[index - 1]),
      contract,
      secondaries:
        index === 0
          ? coverSecondaryCheck({ companion: snapshot.companion, cast: snapshot.cast })
          : secondaryCheck({
              companion: snapshot.companion,
              cast: snapshot.cast,
              scene: snapshot.scenes?.[index - 1],
            }),
    });

    const indices = Array.from({ length: total }, (_, index) => index);
    await pool(indices, limits.concurrency, async (index) => {
      let path = produced.get(index) ?? null;
      let attempts = 0;
      let pageRepairCost = 0;
      // Si una reparación no pasó la moderación, se reintenta con la misma revisión.
      let pending: PageReview | null = null;
      for (;;) {
        let review: PageReview | null = pending;
        pending = null;
        if (path && !review) {
          const request = await reviewRequest(index, path);
          // Una revisión que se cuelga no tumba el control de todo el libro: 1 reintento y,
          // si sigue sin responder, esa página va a una persona.
          let safetyBlocked = false;
          for (let tries = 0; tries < 2 && !review; tries += 1) {
            try {
              review = await provider.text.reviewPage(request);
            } catch (error) {
              log.warn({ orderId: ctx.order.id, index, err: error }, 'page review failed');
              // El filtro de seguridad bloquea igual la misma llamada: no se repite.
              if (error instanceof ContentBlockedError) {
                safetyBlocked = true;
                break;
              }
            }
          }
          // Si el filtro de seguridad no deja revisar el dibujo (pasa con escenas en la cama o en
          // pijama), no se intenta esquivarlo: se vuelve a dibujar la página más pudorosa y simple,
          // y el dibujo nuevo pasa por la revisión. Si también la bloquea, va a una persona.
          if (!review && safetyBlocked && !reviewBlocked.has(index)) {
            reviewBlocked.add(index);
            await qaEvent(ctx, 'page_review_blocked', { pageIndex: index, attemptCount: attempts });
            pending = safeRedrawReview(index);
            continue;
          }
          if (!review) {
            // Solo frena la entrega lo que es de seguridad (DECISIONS 384): una revisión que no
            // responde deja el dibujo, que ya pasó la moderación al crearse.
            if (!safetyBlocked && path) {
              await qaEvent(ctx, 'page_accepted_with_issues', {
                pageIndex: index,
                attemptCount: attempts,
                reason: 'review_unavailable',
              });
              finalImages.set(index, path);
              return;
            }
            await qaEvent(ctx, 'page_human_review', {
              pageIndex: index,
              attemptCount: attempts,
              repairCostUsdMicros: pageRepairCost,
              finalStatus: 'human_review',
              reason: safetyBlocked ? 'review_blocked' : 'review_unavailable',
            });
            blocked.push({
              index,
              reason: safetyBlocked
                ? 'revisión automática bloqueada por el filtro de seguridad'
                : 'sin ilustración',
            });
            return;
          }
          cost += await record(ctx, 'review', review.usage);
          noteContract(index, review);
        } else if (!path) {
          await qaEvent(ctx, 'page_missing', { pageIndex: index });
        }

        if (review && (review.status === 'pass' || review.status === 'needs_reference')) {
          if (review.status === 'needs_reference') {
            needsReference += 1;
            await qaEvent(ctx, 'page_needs_reference', {
              pageIndex: index,
              finalStatus: 'accepted',
            });
          }
          if (attempts > 0) {
            await qaEvent(ctx, 'page_repair', {
              pageIndex: index,
              attemptCount: attempts,
              repairCostUsdMicros: pageRepairCost,
              finalStatus: 'repaired',
            });
          }
          if (path) finalImages.set(index, path);
          return;
        }

        // El texto cuenta un abrazo que el dibujo no muestra (y el dibujo sin contacto es lo que
        // pedimos): se reescribe el texto de la página, una vez, y el dibujo queda (Joaquín, 25 nov).
        const page = index > 0 ? snapshot.pages[index - 1] : undefined;
        if (path && page?.text.trim() && onlyMissingContact(review) && !textFixes.has(index)) {
          const at = index - 1;
          const rewrite = await provider.text.rewritePage({
            language: snapshot.language as 'es' | 'en' | 'pt',
            spanishVoice: spanishVoiceFor(ctx.order.country),
            childName: snapshot.childName,
            age: snapshot.age,
            storyTitle: snapshot.title,
            pageIndex: page.index,
            previous: snapshot.pages[at - 1]?.text ?? null,
            next: snapshot.pages[at + 1]?.text ?? null,
            text: page.text,
            words: snapshot.words ?? { min: 8, max: 60 },
            mustInclude: snapshot.requiredNames,
            avoid:
              'a hug, kiss, being carried or any physical contact: tell the closeness with words, a look, a smile or being side by side, without touching',
          });
          cost += await record(ctx, 'review', rewrite.usage);
          const text = rewrite.text.trim();
          if (text && !hasTouch(text)) {
            textFixes.set(index, text);
            await qaEvent(ctx, 'contact_text_rewritten', {
              pageIndex: index,
              attemptCount: attempts,
              finalStatus: 'repaired',
            });
            finalImages.set(index, path);
            return;
          }
        }

        // Un contacto físico siempre se intenta redibujar, aunque la revisión pida revisión manual.
        const contact = isContactIssue(review);
        // «Revisión manual» de la revisión (personaje equivocado) también se intenta redibujar:
        // ya no hay una persona esperando, el libro sale con el mejor dibujo (DECISIONS 384).
        const unfixable = review !== null && !contact && review.repairTarget === 'text_only';
        const canRepair =
          !unfixable &&
          attempts < limits.repairsPerPage &&
          repairsUsed < bookRepairs &&
          repairCost < limits.repairBudgetUsdMicros;
        if (!canRepair) {
          const issues = review?.criticalIssues.join('; ') ?? '';
          // Solo frena la entrega lo que es de seguridad (DECISIONS 384): el filtro de seguridad o
          // un contacto físico que no se pudo sacar. Continuidad, ropa, colores, un secundario que
          // falta o letras en el dibujo ya se intentaron reparar: el libro sale con el mejor
          // dibujo que hay y queda registrado para mejorar el generador.
          if (path && !isSafeRedraw(review) && !contact) {
            await qaEvent(ctx, 'page_accepted_with_issues', {
              pageIndex: index,
              attemptCount: attempts,
              repairCostUsdMicros: pageRepairCost,
              reason: issues.slice(0, 200),
            });
            finalImages.set(index, path);
            return;
          }
          const reason = isSafeRedraw(review)
            ? 'revisión automática bloqueada por el filtro de seguridad'
            : issues
              ? issues.slice(0, 200)
              : 'sin ilustración';
          await qaEvent(ctx, 'page_human_review', {
            pageIndex: index,
            attemptCount: attempts,
            repairCostUsdMicros: pageRepairCost,
            finalStatus: 'human_review',
          });
          blocked.push({ index, reason });
          return;
        }
        attempts += 1;
        repairsUsed += 1;
        const next = `orders/${ctx.order.id}/g${String(ctx.generation)}/illustration-${String(index)}-r${String(attempts)}.webp`;
        // La corrección dice qué tiene que verse (rasgos esperados), nunca describe la imagen
        // fallida: copiar "glifos" o "texto" de la revisión hace que el modelo los dibuje.
        const expected = (review?.continuityChecks ?? [])
          .filter((check) => check.expected !== check.observed)
          .map((check) => `${check.trait} ${check.expected}`);
        const safe = isSafeRedraw(review);
        // Lo que el revisor pide ver (en positivo) va primero: sin eso el redibujo repite el error.
        const instructions = (review?.repairInstructions ?? [])
          .map((item) => item.trim())
          .filter(Boolean);
        const fixes = [...(contact ? [CONTACT_FIX_HINT] : []), ...instructions, ...expected];
        const hint = safe
          ? SAFE_SCENE_HINT
          : fixes.length > 0
            ? fixes.join('; ')
            : 'the scene matches the page';
        try {
          const spent = await illustrate(
            ctx,
            snapshot,
            index,
            next,
            1000 * attempts + index,
            hint,
            // Redibujo por bloqueo de seguridad: escena simple desde el primer intento.
            safe ? 3 : 1,
          );
          cost += spent;
          repairCost += spent;
          pageRepairCost += spent;
          path = next;
        } catch (error) {
          // Una reparación rechazada por la moderación es un intento fallido de esta página,
          // no del control de todo el libro.
          if (!(error instanceof IllustrationRejectedError)) throw error;
          cost += error.costUsdMicros;
          repairCost += error.costUsdMicros;
          pageRepairCost += error.costUsdMicros;
          pending = review;
        }
      }
    });

    // Una cláusula queda reparada si todas sus páginas terminaron aprobadas.
    await Promise.all(
      [...contractSeen].map(([clause, pages]) =>
        qaEvent(ctx, 'contract_violation', {
          clause,
          stage: 'image',
          severity: 'hard',
          pages: pages.size,
          repaired: [...pages].every((index) => finalImages.has(index)),
        }),
      ),
    );

    // Los textos reescritos quedan en el libro congelado (la maqueta los lee de ahí).
    if (textFixes.size > 0) {
      const { hash: _old, ...rest } = snapshot;
      const content: Omit<BookSnapshot, 'hash'> = {
        ...rest,
        pages: snapshot.pages.map((item, at) => {
          const text = textFixes.get(at + 1);
          return text === undefined ? item : { ...item, text };
        }),
      };
      const fixed = { ...content, hash: hashSnapshot(content) };
      await db
        .collection(COLLECTIONS.orders)
        .doc(ctx.order.id)
        .update({ snapshot: fixed, snapshotHash: fixed.hash });
    }

    if (blocked.length > 0) {
      log.warn({ orderId: ctx.order.id, pages: blocked.map((page) => page.index) }, 'qa blocked');
      throw new HumanReviewError(
        'qa_blocked',
        `Revisión manual: ${blocked
          .sort((a, b) => a.index - b.index)
          .map(
            (page) =>
              `${page.index === 0 ? 'portada' : `página ${String(page.index)}`} (${page.reason})`,
          )
          .join(', ')}`.slice(0, 500),
        cost,
      );
    }

    // Revisión del libro entero: miniaturas de todas las páginas juntas contra la biblia visual.
    // Lo que se aparta se vuelve a pintar dentro de los mismos topes de reparación, y la nueva
    // versión tiene que pasar la revisión de su página; si no, queda la anterior (que ya pasó).
    let bookDeviations = 0;
    let bookRepaired = 0;
    if (limits.bookReview && finalImages.size >= 3) {
      const thumbs = await Promise.all(
        [...finalImages.entries()]
          .sort(([a], [b]) => a - b)
          .map(async ([pageIndex, path]) => ({
            pageIndex,
            image: {
              bytes: new Uint8Array(
                await sharp(await storage().download({ bucket: ASSETS, path }))
                  .resize({
                    width: BOOK_REVIEW_THUMB_PX,
                    height: BOOK_REVIEW_THUMB_PX,
                    fit: 'inside',
                  })
                  .jpeg({ quality: 70 })
                  .toBuffer(),
              ),
              mimeType: 'image/jpeg',
            },
          })),
      );
      let deviations: BookDeviation[] = [];
      try {
        const verdict = await provider.text.reviewBook({
          pages: thumbs,
          reference,
          character: snapshot.character.description,
          bible: bookBibleSummary(snapshot),
          contract,
        });
        cost += await record(ctx, 'review', verdict.usage);
        // Una por página (la primera que nombra cada una).
        deviations = verdict.deviations.filter(
          (item, position, all) =>
            all.findIndex((other) => other.pageIndex === item.pageIndex) === position,
        );
      } catch (error) {
        // Sin la revisión del libro, el libro sigue con las páginas ya revisadas una por una.
        log.warn({ orderId: ctx.order.id, err: error }, 'book review failed');
      }
      bookDeviations = deviations.length;
      for (const deviation of deviations) {
        const current = finalImages.get(deviation.pageIndex);
        if (!current) continue;
        if (repairsUsed >= bookRepairs || repairCost >= limits.repairBudgetUsdMicros) {
          await qaEvent(ctx, 'book_consistency', {
            pageIndex: deviation.pageIndex,
            finalStatus: 'accepted',
            reason: 'repair_limits',
          });
          continue;
        }
        repairsUsed += 1;
        const next = `orders/${ctx.order.id}/g${String(ctx.generation)}/illustration-${String(deviation.pageIndex)}-book.webp`;
        let spent = 0;
        let drawn = false;
        try {
          spent = await illustrate(
            ctx,
            snapshot,
            deviation.pageIndex,
            next,
            5000 + deviation.pageIndex,
            deviation.expected,
          );
          drawn = true;
        } catch (error) {
          if (!(error instanceof IllustrationRejectedError)) throw error;
          spent = error.costUsdMicros;
        }
        cost += spent;
        repairCost += spent;
        let fixed = false;
        if (drawn) {
          try {
            const check = await provider.text.reviewPage(
              await reviewRequest(deviation.pageIndex, next),
            );
            cost += await record(ctx, 'review', check.usage);
            fixed = check.status === 'pass' || check.status === 'needs_reference';
          } catch (error) {
            log.warn({ orderId: ctx.order.id, err: error }, 'book repair review failed');
          }
        }
        if (fixed) {
          finalImages.set(deviation.pageIndex, next);
          bookRepaired += 1;
        }
        await qaEvent(ctx, 'book_consistency', {
          pageIndex: deviation.pageIndex,
          repairCostUsdMicros: spent,
          finalStatus: fixed ? 'repaired' : 'accepted',
          issue: deviation.issue.slice(0, 80),
        });
      }
    }
    return {
      output: {
        bookDeviations,
        bookRepaired,
        images: [...finalImages.entries()]
          .sort(([a], [b]) => a - b)
          .map(([index, imagePath]) => ({ index, imagePath })),
        reviewed: total,
        repaired: repairsUsed,
        needsReference,
        repairCostUsdMicros: repairCost,
      },
      costUsdMicros: cost,
    };
  }

  /**
   * G5 + preflight (guía G): digital siempre; tripa y tapas por cada formato impreso. Todo se
   * valida (páginas, tamaño con sangrado, tipografías, texto sin desborde, resolución) y el
   * libro congelado tiene que seguir siendo el aprobado (hash).
   */
  /** Kit de Eventos del pedido (piezas, copias, invitación, hoja) y los datos del cumpleaños. */
  async function kitOf(orderId: string) {
    const order = (await db.collection(COLLECTIONS.orders).doc(orderId).get()).data();
    const parsed = kitSelectionSchema
      .extend({ paper: z.enum(['letter', 'a4']) })
      .safeParse(order?.kit);
    if (!parsed.success) return null;
    const book = (await db.collection(COLLECTIONS.books).doc(String(order?.bookId)).get()).data();
    const event = bookEventSchema.safeParse(book?.event);
    return { ...parsed.data, event: event.success ? event.data : null };
  }

  async function layoutPdf(ctx: StepContext): Promise<StepResult> {
    const snapshot = await snapshotOf(ctx);
    const { hash, ...content } = snapshot;
    if (hashSnapshot(content) !== hash) {
      await qaEvent(ctx, 'snapshot_mismatch', { step: 'layout_pdf' });
      throw new HumanReviewError(
        'snapshot_mismatch',
        'El libro congelado no coincide con el aprobado.',
      );
    }
    // La mesa de jueces corre mientras se arma el PDF: no suma espera (y nunca falla el paso).
    const judging = judgeBook(ctx);
    const images = new Map(
      ((ctx.outputs.quality_check?.images ?? []) as { index: number; imagePath: string }[]).map(
        (image) => [image.index, image.imagePath],
      ),
    );
    const total = snapshot.pages.length + 1;
    if (images.size < total) throw new Error('Faltan ilustraciones revisadas para maquetar.');
    const activitiesDoc = (
      await db
        .collection(COLLECTIONS.orders)
        .doc(ctx.order.id)
        .collection('content')
        .doc('activities')
        .get()
    ).data();
    const activities =
      activitiesDoc?.generation === ctx.generation
        ? (activitiesDoc.activities as ActivitySpec[])
        : [];
    const sources = await Promise.all(
      Array.from({ length: total }, (_, index) =>
        storage().download({ bucket: ASSETS, path: images.get(index) ?? '' }),
      ),
    );

    // Dónde va el texto de cada página: la región más calma, del lado pedido y sin tapar caras.
    const placements = await textPlacements(await placementPages(snapshot, sources.slice(1)), {
      // Con el armado por edad el texto va arriba o abajo (zona calma o papel fundido).
      allowCorners: snapshot.textDensity !== 'rich' && !snapshot.pageLayout,
    });
    const qr = {
      svg: await QRCode.toString(`https://${PUBLIC_BRAND_DOMAIN}`, {
        type: 'svg',
        margin: 0,
        color: { dark: '#342a40', light: '#0000' },
      }),
      label: PUBLIC_BRAND_DOMAIN,
    };

    const formats: BookFormat[] = [
      'digital',
      ...new Set(
        ctx.order.items
          .map((item) => item.format as BookFormat | 'card')
          // Las tarjetas del kit no son un libro: se maquetan aparte (más abajo).
          .filter((format): format is BookFormat => format !== 'digital' && format !== 'card'),
      ),
    ];
    const files: LayoutFile[] = [];
    const printEligible: Record<string, boolean> = {};
    // Imprenta elegida al pagar (la más barata): define la tapa y cómo se entregan los archivos.
    const routing = isPrint(ctx.order)
      ? printRoutingSchema.safeParse(
          normalizeFirestoreData(
            (await db.collection(COLLECTIONS.orders).doc(ctx.order.id).get()).get('printRouting'),
          ),
        )
      : null;
    const printer = routing?.success ? providers.printer(routing.data.provider) : null;
    const problems: string[] = [];
    const base = `orders/${ctx.order.id}/g${String(ctx.generation)}`;
    // Eventos: las piezas del kit salen de la portada aprobada del librito (sin IA).
    const kit = await kitOf(ctx.order.id);
    let kitCover: string | null = null;
    let kitPictures: string[] = [];
    const browser = await launchBrowser();
    try {
      for (const format of formats) {
        // Dedicatoria + páginas + actividades + fin (las tapas van aparte).
        // Con páginas enfrentadas, cada escena ocupa dos páginas (texto + ilustración).
        const expectedInterior =
          snapshot.pages.length * pagesPerScene(snapshot.pageLayout) + activities.length + 2;
        // La tapa y el empaquetado los define la imprenta elegida al pagar (si tiene los suyos).
        const fileSpec =
          format !== 'digital' && printer?.fileSpec
            ? await printer.fileSpec({
                format,
                pageCount: expectedInterior,
                quantity: ctx.order.items.find((item) => item.format === format)?.quantity ?? 1,
              })
            : null;
        // Tamaño al corte y sangrado: los de la imprenta elegida (si los define).
        const spec: FormatSpec = {
          ...FORMAT_SPECS[format],
          ...(fileSpec?.trim
            ? { trimMm: { width: fileSpec.trim.widthMm, height: fileSpec.trim.heightMm } }
            : {}),
          ...(fileSpec?.bleedMm !== undefined ? { bleedMm: fileSpec.bleedMm } : {}),
        };
        // Mínimo de páginas de la imprenta (Lulu: 32 en tapa blanda): páginas para dibujar.
        // El cuento grapado cuenta las tapas y tiene que cerrar en múltiplo de 4.
        const fillerPages =
          format === 'booklet'
            ? printPageCount(format, expectedInterior) - 2 - expectedInterior
            : Math.max(0, (fileSpec?.minInteriorPages ?? 0) - expectedInterior);
        const size = pageSizeMm(spec);
        const prepared = await Promise.all(
          sources.map(async (bytes) => {
            const image = sharp(bytes);
            const { width } = await image.metadata();
            const jpeg = await image
              .resize({ width: Math.min(width, spec.maxImagePx), withoutEnlargement: true })
              .jpeg({ quality: spec.jpegQuality })
              .toBuffer();
            return {
              uri: `data:image/jpeg;base64,${jpeg.toString('base64')}`,
              dpi: effectiveDpi(width, size.width),
            };
          }),
        );
        const lowDpi = prepared.flatMap((image, index) => (image.dpi < spec.minDpi ? [index] : []));
        if (lowDpi.length > 0) {
          problems.push(
            `${format}: resolución baja en ${lowDpi
              .map((index) => (index === 0 ? 'portada' : `página ${String(index)}`))
              .join(', ')}`,
          );
          continue;
        }
        const layout: LayoutBook = {
          language: snapshot.language as Lang,
          title: snapshot.title,
          childName: snapshot.childName,
          dedication: snapshot.dedication,
          contentType: snapshot.contentType,
          density: (snapshot.textDensity in DENSITY_LAYOUT
            ? snapshot.textDensity
            : 'balanced') as Density,
          readingLevel: snapshot.readingLevel as LayoutBook['readingLevel'],
          typography: typographyOf(snapshot),
          cover: prepared[0]?.uri ?? '',
          pages: snapshot.pages.map((page, index) => ({
            text: page.text,
            image: prepared[index + 1]?.uri ?? '',
            placement: placements[index],
            layout: placedLayout(snapshot, index, placements[index]),
          })),
          activities,
          synopsis: snapshot.synopsis ?? null,
          // Profesionales: el aviso de material educativo (no clínico) en la página final.
          educationalNotice: ctx.order.channel === 'professionals',
          fillerPages,
          qr,
          // Celebraciones: el libro del kit es el mini cuento (tipografía y panel propios).
          mini: Boolean(kit),
        };
        if (format === 'digital') {
          kitCover = layout.cover;
          // Para variar las piezas: unas pocas páginas repartidas por el cuento.
          const images = layout.pages.map((page) => page.image).filter(Boolean);
          const step = Math.max(1, Math.floor(images.length / 5));
          kitPictures = images.filter((_, index) => index % step === 0).slice(0, 5);
        }
        const interiorCount = interiorPages(layout, spec).length;
        if (format !== 'digital') {
          // En el grapado las tapas son páginas del mismo archivo.
          printEligible[format] = printablePages(
            spec,
            format === 'booklet' ? interiorCount + 2 : interiorCount,
          );
          if (!printEligible[format]) {
            problems.push(`${format}: ${String(interiorCount)} páginas no cumplen con la imprenta`);
            continue;
          }
        }
        const cover = fileSpec?.cover ?? defaultCoverGeometry(spec, interiorCount);
        const jobs =
          format === 'digital' || format === 'booklet'
            ? [
                {
                  kind: 'book',
                  html: digitalHtml(layout, spec, format === 'digital' && needsEndpaper(layout)),
                  size,
                  bleedMm: spec.bleedMm,
                  pages:
                    interiorCount + 2 + (format === 'digital' && needsEndpaper(layout) ? 1 : 0),
                },
              ]
            : [
                {
                  kind: 'interior',
                  html: printInteriorHtml(layout, spec),
                  size,
                  bleedMm: spec.bleedMm,
                  pages: interiorCount,
                },
                {
                  kind: 'cover',
                  html: printCoverHtml(layout, spec, cover, fileSpec?.packaging !== 'single'),
                  size: { width: cover.widthMm, height: cover.heightMm },
                  bleedMm: cover.edgeMm,
                  pages: 1,
                },
              ];
        const rendered: { kind: string; pdf: Uint8Array; pages: number }[] = [];
        for (const job of jobs) {
          const result = await renderPdf(browser, job.html, job.size, {
            bleedMm: job.bleedMm,
            title: snapshot.title,
          });
          if (result.overflow.length > 0) {
            problems.push(`${format}: el texto no entra en ${result.overflow.join(', ')}`);
            continue;
          }
          const check = await validatePdf(result.pdf, {
            pages: job.pages,
            widthMm: job.size.width,
            heightMm: job.size.height,
            bleedMm: job.bleedMm,
          });
          if (!check.ok) {
            problems.push(`${format} ${job.kind}: ${check.errors.join('; ')}`);
            continue;
          }
          rendered.push({ kind: job.kind, pdf: result.pdf, pages: check.pageCount });
        }
        if (rendered.length !== jobs.length) continue;
        const interiorPdf = rendered.find((item) => item.kind === 'interior');
        const coverPdf = rendered.find((item) => item.kind === 'cover');
        const outputs =
          fileSpec?.packaging === 'single' && interiorPdf && coverPdf
            ? [
                {
                  kind: 'book',
                  pdf: await assembleSinglePdf(coverPdf.pdf, interiorPdf.pdf),
                  // Tapa + guarda + tripa + guarda.
                  pages: interiorPdf.pages + 3,
                },
              ]
            : rendered;
        for (const output of outputs) {
          const path = `${base}/${format}-${output.kind}.pdf`;
          await storage().upload({ bucket: 'pdfs', path }, output.pdf, 'application/pdf');
          files.push({
            format,
            kind: output.kind,
            path,
            pages: output.pages,
            bytes: output.pdf.length,
            // Huella del PDF: la entrega verifica que se imprime exactamente este archivo.
            sha256: createHash('sha256').update(output.pdf).digest('hex'),
            // Para qué imprenta se maquetó (null: archivos genéricos que sirven a cualquiera).
            ...(format === 'digital' ? {} : { printer: fileSpec ? (printer?.id ?? null) : null }),
          });
        }
      }
      // Tarjetas impresas (pedido aparte, DECISIONS 140): frente y dorso del kit del pedido
      // original, a sangre, en un PDF de dos páginas por pieza.
      const cardItems = ctx.order.items.filter((item) => item.format === 'card');
      if (cardItems.length > 0) {
        const sourceKit = await kitOf(ctx.order.sourceOrderId ?? '');
        if (!sourceKit || !kitCover) {
          throw new HumanReviewError('reorder_source', 'El kit original no está disponible.');
        }
        const cardBook: KitBook = {
          language: snapshot.language as Lang,
          childName: snapshot.childName,
          title: snapshot.title,
          occasion: sourceKit.event?.type ?? 'birthday',
          tone: sourceKit.event?.tone,
          turningAge:
            sourceKit.event?.type === 'birthday' ? (sourceKit.event.turningAge ?? null) : null,
          eventDate: sourceKit.event?.date ?? null,
          invitation: sourceKit.invitation,
          cover: kitCover,
          paper: sourceKit.paper,
          signature: sourceKit.signature,
        };
        // La portada de un kit digital es de pantalla (1K): tiene que alcanzar para 5×7".
        const coverWidth = (await sharp(sources[0]).metadata()).width;
        const coverDpi = effectiveDpi(coverWidth, CARD_PRINT_SIZE.width);
        if (coverDpi < CARD_MIN_DPI) {
          problems.push(`tarjetas: la portada tiene ${String(Math.round(coverDpi))} dpi`);
        }
        for (const item of cardItems) {
          const piece = item.piece === 'thank_you' ? 'thank_you' : 'invitation';
          const doc = kitCardPrintDocument(cardBook, piece);
          const result = await renderPdf(browser, doc.html, doc.size, {
            bleedMm: 3,
            title: `${snapshot.title} · ${piece}`,
          });
          const check = await validatePdf(result.pdf, {
            pages: doc.pages,
            widthMm: doc.size.width,
            heightMm: doc.size.height,
            bleedMm: 3,
          });
          if (result.overflow.length > 0 || !check.ok) {
            problems.push(`tarjeta ${piece}: ${[...result.overflow, ...check.errors].join('; ')}`);
            continue;
          }
          const path = `${base}/card-${piece}.pdf`;
          await storage().upload({ bucket: 'pdfs', path }, result.pdf, 'application/pdf');
          files.push({
            format: 'card',
            kind: piece,
            path,
            pages: check.pageCount,
            bytes: result.pdf.length,
            sha256: createHash('sha256').update(result.pdf).digest('hex'),
            // Gelato es la única que imprime tarjetas: maquetadas para ella.
            printer: printer?.id ?? null,
          });
        }
      }
      if (kit && kitCover) {
        const kitBook: KitBook = {
          language: snapshot.language as Lang,
          childName: snapshot.childName,
          title: snapshot.title,
          occasion: kit.event?.type ?? 'birthday',
          tone: kit.event?.tone,
          turningAge: kit.event?.type === 'birthday' ? (kit.event.turningAge ?? null) : null,
          eventDate: kit.event?.date ?? null,
          // La hora de «La fiesta» si en el pago no se escribió otra (sin hora, no hay rótulo vacío).
          invitation: {
            time:
              kit.invitation?.time ??
              formatEventTime(snapshot.language as Lang, kit.event?.startTime, kit.event?.endTime),
            place: kit.invitation?.place ?? kit.event?.place ?? null,
          },
          cover: kitCover,
          paper: kit.paper,
          guests: kit.guests,
          signature: kit.signature,
          pictures: kitPictures,
          // 14: la sopa usa hasta 8 y, desde 9 años, las palabras revueltas usan las siguientes.
          storyWords: storyWords(
            snapshot.pages.map((page) => page.text),
            snapshot.childName,
            14,
            14,
          ),
        };
        for (const { piece, copies } of kit.pieces) {
          if (piece === 'mini_book') continue;
          const doc = kitPieceDocument(kitBook, piece, copies);
          const result = await renderPdf(browser, doc.html, doc.size, {
            bleedMm: 0,
            title: `${snapshot.title} · ${piece}`,
          });
          const check = await validatePdf(result.pdf, {
            pages: doc.pages,
            widthMm: doc.size.width,
            heightMm: doc.size.height,
            bleedMm: 0,
          });
          if (!check.ok) {
            problems.push(`kit ${piece}: ${check.errors.join('; ')}`);
            continue;
          }
          const path = `${base}/kit-${piece}.pdf`;
          await storage().upload({ bucket: 'pdfs', path }, result.pdf, 'application/pdf');
          files.push({
            format: 'digital',
            kind: piece,
            path,
            pages: check.pageCount,
            bytes: result.pdf.length,
            sha256: createHash('sha256').update(result.pdf).digest('hex'),
          });
          // La invitación también como imagen para WhatsApp.
          if (piece === 'invitation') {
            const png = await renderPng(
              browser,
              invitationImageHtml(kitBook),
              INVITATION_IMAGE_SIZE,
            );
            const pngPath = `${base}/kit-invitation-whatsapp.png`;
            await storage().upload({ bucket: 'pdfs', path: pngPath }, png, 'image/png');
            files.push({
              format: 'digital',
              kind: 'invitation_image',
              path: pngPath,
              pages: 0,
              bytes: png.length,
              sha256: createHash('sha256').update(png).digest('hex'),
            });
          }
        }
        // Todo junto en un ZIP (el librito y cada pieza), para descargar de una vez.
        const entries: Record<string, Uint8Array> = {};
        for (const file of files.filter((item) => item.format === 'digital')) {
          const name =
            file.kind === 'book'
              ? 'mini-cuento.pdf'
              : file.kind === 'invitation_image'
                ? 'invitacion-whatsapp.png'
                : `${file.kind}.pdf`;
          entries[name] = await storage().download({ bucket: 'pdfs', path: file.path });
        }
        const zip = zipSync(entries, { level: 0 });
        const zipPath = `${base}/kit.zip`;
        await storage().upload({ bucket: 'pdfs', path: zipPath }, zip, 'application/zip');
        files.push({
          format: 'digital',
          kind: 'kit_zip',
          path: zipPath,
          pages: 0,
          bytes: zip.length,
          sha256: createHash('sha256').update(zip).digest('hex'),
        });
      }
    } finally {
      await browser.close();
    }

    const panel = await judging;
    if (problems.length > 0) {
      await qaEvent(ctx, 'layout_blocked', { problems: problems.length });
      throw new HumanReviewError(
        'layout_blocked',
        `Maquetación: ${problems.join(' · ')}`.slice(0, 500),
      );
    }
    // Freno de la mesa (DECISIONS 353): el libro que la mesa no compraría no se entrega solo.
    // Una persona lo mira en el admin («Entregar igual» o «Regenerar»); si nadie lo mira en 24 h,
    // el vigía lo entrega como está.
    const gateOn = judgeGateOverride ?? limits.judgeGate;
    const approval = ctx.order.judgeApproval;
    if (gateOn && approval?.generation !== ctx.generation) {
      const gate = judgeGate(panel);
      if (!gate.pass) {
        // La mesa opina de calidad, no de seguridad: ya no frena la entrega (DECISIONS 384, Sebas
        // 4 dic: «eso pasa continuamente»). Queda registrado y avisado para mejorar el generador.
        await qaEvent(ctx, 'judge_gate_blocked', {
          score: panel?.score ?? 0,
          reasons: gate.reasons.join(' · ').slice(0, 200),
          delivered: true,
        });
        ctx.log.warn(
          {
            orderId: ctx.order.id,
            message: judgeGateMessage(gate.reasons, panel?.fixes ?? []),
          },
          'judge panel below bar (delivered anyway)',
        );
      }
    } else if (gateOn && approval) {
      await qaEvent(ctx, 'judge_gate_released', { by: approval.by ?? 'admin' });
    }
    return { output: { files, printEligible, preflight: 'passed', snapshotHash: hash } };
  }

  /**
   * Entrega: el digital queda listo (la descarga se firma al momento). Los impresos van a la
   * imprenta solo si el PDF es exactamente el maquetado del libro aprobado y la matriz lo
   * permite. El pedido de imprenta se crea una sola vez aunque el paso se reintente.
   */
  /**
   * Mesa de jueces (26 nov 2026, Sebas: «por cada libro generado la mesa dé su feedback y quede
   * registrado en Operaciones»): comprador con ventas y marketing, continuidad contra las láminas,
   * el chico que escucha y, en Profesionales, el profesional. Queda en `judgePanel` del pedido. Nunca
   * falla el paso: si algo sale mal, el pedido sigue sin mesa. El freno (DECISIONS 353) lo decide
   * la maqueta con lo que devuelve.
   */
  async function judgeBook(ctx: StepContext): Promise<StoredJudgePanel | null> {
    if (!limits.judgePanel || ctx.order.sourceOrderId) return null;
    const orderRef = db.collection(COLLECTIONS.orders).doc(ctx.order.id);
    try {
      const data = (await orderRef.get()).data() ?? {};
      const previous = data.judgePanel as (StoredJudgePanel & { generation?: number }) | undefined;
      // Reintento de la maqueta (por ejemplo, después de la revisión): la mesa ya opinó.
      if (previous?.generation === ctx.generation) return previous;
      const snapshot = data.snapshot as BookSnapshot | undefined;
      if (!snapshot || snapshot.contentType === 'coloring') return null;
      const provider = await ai();
      if (!hasJudgePanel(provider.text)) return null;
      const images = new Map(
        ((ctx.outputs.quality_check?.images ?? []) as { index: number; imagePath: string }[]).map(
          (item) => [item.index, item.imagePath],
        ),
      );
      const coverPath = images.get(0);
      if (!coverPath) return null;
      const typography = typographyOf(snapshot);
      const composed: ImageData[] = [];
      const drawn: ImageData[] = [];
      let textOwnBand = true;
      for (const [index, page] of snapshot.pages.slice(0, JUDGE_PANEL_PAGES).entries()) {
        const path = images.get(index + 1);
        if (!path) continue;
        const raw = await load(path);
        drawn.push(raw);
        const layout = layoutOf(snapshot, index);
        if (!textOwnBandLayout(layout.kind)) textOwnBand = false;
        composed.push({
          bytes: await composePage(raw.bytes, layout, page.text, typography),
          mimeType: 'image/webp',
        });
      }
      const amounts = data.amounts as { totalMinor?: number } | undefined;
      const channel = (
        ['professionals', 'events'].includes(ctx.order.channel) ? ctx.order.channel : 'families'
      ) as 'families' | 'professionals' | 'events';
      let cost = 0;
      const run = runPanel(
        provider.text,
        {
          channel,
          priceUsd:
            data.currency === 'USD' && amounts?.totalMinor
              ? amounts.totalMinor / 100
              : channel === 'events'
                ? 11
                : 15,
          order: [
            `Libro: ${snapshot.title}`,
            `Protagonista de ${String(snapshot.age)} años`,
            snapshot.requiredNames.length > 0
              ? `Nombres pedidos: ${snapshot.requiredNames.join(', ')}`
              : null,
            snapshot.companion ? `Acompañante pedido: ${snapshot.companion.name}` : null,
            snapshot.dedication ? `Dedicatoria: ${snapshot.dedication}` : null,
            snapshot.synopsis ? `De qué trata: ${snapshot.synopsis}` : null,
          ]
            .filter(Boolean)
            .join('\n'),
          title: snapshot.title,
          texts: snapshot.pages.map((page) => page.text),
          age: snapshot.age,
          language: snapshot.language,
          style: snapshot.stylePrompt.slice(0, 300),
          cover: await load(coverPath),
          composed,
          textOwnBand: composed.length > 0 && textOwnBand,
          drawn,
          reference: await load(snapshot.character.sheetPath),
          companionReference: snapshot.companion ? await load(snapshot.companion.sheetPath) : null,
          companion: snapshot.companion?.name ?? null,
        },
        async (usage) => {
          cost += await record(ctx, 'review', usage);
        },
      );
      let timer: NodeJS.Timeout | undefined;
      const timeout = new Promise<null>((resolve) => {
        timer = setTimeout(() => {
          resolve(null);
        }, JUDGE_PANEL_TIMEOUT_MS);
      });
      const panel = await Promise.race([run, timeout]);
      clearTimeout(timer);
      if (!panel) {
        ctx.log.warn({ orderId: ctx.order.id }, 'judge panel timed out');
        return null;
      }
      const stored = storedPanel(panel, cost, new Date());
      await orderRef.update({ judgePanel: { ...stored, generation: ctx.generation } });
      ctx.log.info(
        {
          event: 'judge_panel',
          orderId: ctx.order.id,
          score: panel.score,
          weakest: panel.weakest,
          costUsdMicros: cost,
        },
        'judge panel',
      );
      return stored;
    } catch (error) {
      ctx.log.warn({ orderId: ctx.order.id, err: error }, 'judge panel failed');
      return null;
    }
  }

  async function deliver(ctx: StepContext): Promise<StepResult> {
    const files = (ctx.outputs.layout_pdf?.files ?? []) as LayoutFile[];
    const digital = files.find((file) => file.format === 'digital');
    if (!digital) throw new Error('Falta el PDF digital maquetado.');
    const printItems = ctx.order.items.filter((item) => item.format !== 'digital');
    if (printItems.length === 0) {
      return { output: { digitalPath: digital.path, sentToPrint: false } };
    }

    const orderRef = db.collection(COLLECTIONS.orders).doc(ctx.order.id);
    const order = (await orderRef.get()).data() ?? {};
    const existing = order.print as { externalOrderId?: string | null } | null | undefined;
    if (existing?.externalOrderId) {
      return {
        output: {
          digitalPath: digital.path,
          sentToPrint: true,
          externalOrderId: existing.externalOrderId,
        },
      };
    }
    const address = order.shippingAddress as PrintAddress | null | undefined;
    if (!address)
      throw new HumanReviewError('print_address', 'El pedido impreso no tiene dirección.');
    // Antes de pagar la impresión, Google revisa que la dirección exista y que el pin de quien
    // compra esté cerca. Si el admin ya la revisó, va igual. Si Google no responde, no frena.
    if (deps.addressValidator && order.shippingAddressReviewed !== true) {
      try {
        const verdict = await deps.addressValidator.validate(address);
        const pin = (order.shippingAddress as { pin?: { lat: number; lng: number } | null }).pin;
        const far = pin && verdict.location ? metersBetween(pin, verdict.location) : 0;
        if (verdict.status === 'fix' || far > PIN_TOLERANCE_METERS) {
          await qaEvent(ctx, 'address_review', {
            status: verdict.status,
            pinMeters: Math.round(far),
          });
          throw new HumanReviewError(
            'address_review',
            (verdict.status === 'fix'
              ? `Google no confirma la dirección (${verdict.reasons.join(', ') || 'incompleta'}).`
              : `El pin de quien compra está a ${String(Math.round(far))} m de la dirección escrita.`) +
              ' Revisala o corregila en el admin y reintentá desde «deliver».',
          );
        }
      } catch (error) {
        if (error instanceof HumanReviewError) throw error;
        log.warn({ err: error, orderId: ctx.order.id }, 'address validation failed; delivering');
      }
    }

    const items = [];
    // Imprenta para la que se maquetó (null: archivos genéricos, sirven a cualquiera sin specs).
    let laidOutFor: string | null = null;
    const sevenDays = 7 * 24 * 3600;
    const signed = async (file: LayoutFile | undefined) =>
      file
        ? (await storage().signedDownloadUrl({ bucket: 'pdfs', path: file.path }, sevenDays)).url
        : null;
    for (const item of printItems) {
      // Una tarjeta por pieza: cada diseño es su propio archivo (frente y dorso).
      const mine = files.filter(
        (file) =>
          file.format === item.format && (item.format !== 'card' || file.kind === item.piece),
      );
      const book = mine.find(
        (file) => file.kind === (item.format === 'card' ? item.piece : 'book'),
      );
      const interior = mine.find((file) => file.kind === 'interior');
      const cover = mine.find((file) => file.kind === 'cover');
      if (!book && (!interior || !cover)) throw new Error(`Faltan los PDF de ${item.format}.`);
      laidOutFor = mine[0]?.printer ?? null;
      // Nunca se imprime una versión distinta de la maquetada desde lo aprobado.
      const md5 = new Map<string, string>();
      for (const file of [book, interior, cover].filter((value) => value !== undefined)) {
        const bytes = await storage().download({ bucket: 'pdfs', path: file.path });
        if (createHash('sha256').update(bytes).digest('hex') !== file.sha256) {
          await qaEvent(ctx, 'snapshot_mismatch', { step: 'deliver' });
          throw new HumanReviewError('pdf_mismatch', 'El PDF de imprenta no es el maquetado.');
        }
        // Algunas imprentas verifican la descarga con el MD5 del archivo.
        md5.set(file.path, createHash('md5').update(bytes).digest('hex'));
      }
      items.push({
        format: item.format as PrintFormat,
        ...(item.format === 'card' ? { piece: item.piece } : {}),
        // En un solo PDF van también la tapa y las dos guardas; en el cuento grapado, el archivo
        // entero es el libro (con sus tapas) y cuenta todas sus páginas.
        // Las tarjetas no cuentan páginas (frente y dorso son un solo diseño).
        pageCount:
          item.format === 'card'
            ? 1
            : (interior?.pages ?? (book ? book.pages - (item.format === 'booklet' ? 0 : 3) : 0)),
        quantity: item.quantity,
        interiorPdfUrl: await signed(interior),
        coverPdfUrl: await signed(cover),
        bookPdfUrl: await signed(book),
        interiorMd5: interior ? (md5.get(interior.path) ?? null) : null,
        coverMd5: cover ? (md5.get(cover.path) ?? null) : null,
        bookMd5: book ? (md5.get(book.path) ?? null) : null,
      });
    }
    const owner = (await db.collection(COLLECTIONS.users).doc(ctx.order.ownerUid).get()).data();
    // La imprenta elegida al pagar (la más barata); si no acepta el pedido, la siguiente.
    const routing = printRoutingSchema.safeParse(normalizeFirestoreData(order.printRouting));
    const ranked = routing.success
      ? [
          routing.data.provider,
          ...routing.data.quotes
            .filter((quoted) => quoted.error === null)
            .map((quoted) => quoted.provider),
        ]
      : providers.printers().map((printer) => printer.id);
    // Las del país y las de "cualquier destino"; la del país pisa a la global de la misma imprenta.
    const allOptions = (
      await db
        .collection(COLLECTIONS.printOptions)
        .where('country', 'in', [address.country, ANY_COUNTRY])
        .get()
    ).docs.flatMap((doc) => {
      const parsed = printOptionSchema.safeParse(normalizeFirestoreData(doc.data()));
      return parsed.success ? [parsed.data] : [];
    });
    const options = allOptions.filter(
      (option) =>
        option.country !== ANY_COUNTRY ||
        !allOptions.some(
          (other) =>
            other.country !== ANY_COUNTRY &&
            other.provider === option.provider &&
            other.format === option.format,
        ),
    );
    const able = printCandidates(
      options,
      items.map((item) => ({
        format: item.format,
        pages: item.pageCount,
        quantity: item.quantity,
      })),
      providers.printers().map((printer) => printer.id),
    );
    const rejected: string[] = [];
    let created: { externalOrderId: string } | null = null;
    let printerId: string | null = null;
    for (const id of [...new Set(ranked)]) {
      const printer = providers.printer(id);
      if (!printer || !able.includes(id)) {
        rejected.push(`${id}: ya no imprime este libro`);
        continue;
      }
      // Una imprenta con especificaciones propias solo recibe los archivos maquetados para ella.
      if (printer.fileSpec ? laidOutFor !== id : laidOutFor !== null) {
        rejected.push(`${id}: necesita otra maquetación`);
        continue;
      }
      try {
        created = await printer.createOrder({
          orderId: ctx.order.id,
          items,
          address,
          email: typeof owner?.email === 'string' ? owner.email : '',
          currency: (order.currency as Currency | undefined) ?? 'USD',
        });
        printerId = id;
        break;
      } catch (error) {
        // Un error reintentable (red, 5xx) reintenta el paso con la misma imprenta.
        if (!(error instanceof ProviderError) || error.retryable) throw error;
        rejected.push(`${id}: ${error.message}`);
      }
    }
    if (!created || !printerId) {
      throw new HumanReviewError(
        'print_unavailable',
        `Ninguna imprenta aceptó el pedido (${rejected.join('; ') || 'sin imprentas'}).`,
      );
    }
    if (rejected.length > 0) {
      ctx.log.warn({ orderId: ctx.order.id, printer: printerId, rejected }, 'print fallback');
    }
    await orderRef.update({
      print: {
        provider: printerId,
        externalOrderId: created.externalOrderId,
        trackingNumber: null,
        trackingUrl: null,
      },
      updatedAt: new Date(),
    });
    return {
      output: {
        digitalPath: digital.path,
        sentToPrint: true,
        externalOrderId: created.externalOrderId,
      },
    };
  }

  /**
   * Vista previa del libro completo para el admin (digital, con tapa): usa las ilustraciones que
   * ya existen y un marcador donde falta alguna, así se revisa el texto y la maqueta antes de
   * resolver la página trabada. No cambia el pedido ni se entrega: es solo para revisar.
   */
  async function previewBook(ctx: StepContext, images: Map<number, string>): Promise<void> {
    const snapshot = await snapshotOf(ctx);
    const total = snapshot.pages.length + 1;
    const missing: number[] = [];
    const sources = await Promise.all(
      Array.from({ length: total }, async (_, index) => {
        const path = images.get(index);
        if (path) return storage().download({ bucket: ASSETS, path });
        missing.push(index);
        const label = index === 0 ? 'Portada sin ilustrar' : `Página ${String(index)} sin ilustrar`;
        return sharp(
          Buffer.from(
            `<svg xmlns="http://www.w3.org/2000/svg" width="1536" height="2048"><rect width="100%" height="100%" fill="#f3d9d3"/><text x="768" y="1024" font-size="96" font-family="sans-serif" text-anchor="middle" fill="#a33f33">${label}</text></svg>`,
          ),
        )
          .webp()
          .toBuffer();
      }),
    );
    const placements = await textPlacements(await placementPages(snapshot, sources.slice(1)), {
      // Con el armado por edad el texto va arriba o abajo (zona calma o papel fundido).
      allowCorners: snapshot.textDensity !== 'rich' && !snapshot.pageLayout,
    });
    const spec: FormatSpec = FORMAT_SPECS.digital;
    const size = pageSizeMm(spec);
    const prepared = await Promise.all(
      sources.map(async (bytes) => {
        const jpeg = await sharp(bytes)
          .resize({ width: spec.maxImagePx, withoutEnlargement: true })
          .jpeg({ quality: spec.jpegQuality })
          .toBuffer();
        return `data:image/jpeg;base64,${jpeg.toString('base64')}`;
      }),
    );
    const activitiesDoc = (
      await db
        .collection(COLLECTIONS.orders)
        .doc(ctx.order.id)
        .collection('content')
        .doc('activities')
        .get()
    ).data();
    const activities =
      activitiesDoc?.generation === ctx.generation
        ? (activitiesDoc.activities as ActivitySpec[])
        : [];
    const layout: LayoutBook = {
      language: snapshot.language as Lang,
      title: snapshot.title,
      childName: snapshot.childName,
      dedication: snapshot.dedication,
      contentType: snapshot.contentType,
      density: (snapshot.textDensity in DENSITY_LAYOUT
        ? snapshot.textDensity
        : 'balanced') as Density,
      readingLevel: snapshot.readingLevel as LayoutBook['readingLevel'],
      typography: typographyOf(snapshot),
      cover: prepared[0] ?? '',
      pages: snapshot.pages.map((page, index) => ({
        text: page.text,
        image: prepared[index + 1] ?? '',
        placement: placements[index],
        layout: placedLayout(snapshot, index, placements[index]),
      })),
      activities,
      synopsis: snapshot.synopsis ?? null,
      educationalNotice: ctx.order.channel === 'professionals',
      fillerPages: 0,
      mini: Boolean(await kitOf(ctx.order.id)),
      qr: {
        svg: await QRCode.toString(`https://${PUBLIC_BRAND_DOMAIN}`, {
          type: 'svg',
          margin: 0,
          color: { dark: '#342a40', light: '#0000' },
        }),
        label: PUBLIC_BRAND_DOMAIN,
      },
    };
    const browser = await launchBrowser();
    try {
      const result = await renderPdf(browser, digitalHtml(layout, spec), size, {
        bleedMm: spec.bleedMm,
        title: snapshot.title,
      });
      const path = `orders/${ctx.order.id}/g${String(ctx.generation)}/review-preview.pdf`;
      await storage().upload({ bucket: 'pdfs', path }, result.pdf, 'application/pdf');
      await db
        .collection(COLLECTIONS.orders)
        .doc(ctx.order.id)
        .update({
          reviewPreview: {
            path,
            generation: ctx.generation,
            missing: missing.sort((a, b) => a - b),
            overflow: result.overflow,
            at: new Date(),
          },
        });
    } finally {
      await browser.close();
    }
  }

  return {
    steps: {
      prepare_photo: preparePhoto,
      generate_story: generateStory,
      quality_check: qualityCheck,
      layout_pdf: (ctx) => layoutPdf(ctx),
      // Fase 12: entrega digital o impresa.
      deliver: (ctx) => deliver(ctx),
    },
    previewBook,
    planIllustrations: async (ctx) => (await snapshotOf(ctx)).pages.length + 1,
    illustratePage: async (ctx: PageContext) => {
      const snapshot = await snapshotOf(ctx);
      const path = `orders/${ctx.order.id}/g${String(ctx.generation)}/illustration-${String(ctx.index)}.webp`;
      // Recompra: se copia la ilustración final del pedido original (sin IA).
      if (ctx.order.sourceOrderId) {
        const source = (await sourceImages(ctx)).get(ctx.index);
        if (!source)
          throw new HumanReviewError(
            'reorder_source',
            'Falta una ilustración del pedido original.',
          );
        await copy(source, path);
        return { imagePath: path, costUsdMicros: 0 };
      }
      const approved = snapshot.approved[String(ctx.index)];
      // Lo que el adulto ya vio y aprobó en la vista previa se reutiliza tal cual.
      if (approved && ctx.generation === 0) {
        await copy(approved, path);
        return { imagePath: path, costUsdMicros: 0 };
      }
      // La semilla cambia en cada reintento: con la misma, el modelo repetiría la imagen rechazada.
      const seed = ctx.index + 1 + Math.floor(Math.random() * 100_000) * 1000;
      const cost = await illustrate(ctx, snapshot, ctx.index, path, seed, undefined, ctx.attempt);
      return { imagePath: path, costUsdMicros: cost };
    },
  };
}
