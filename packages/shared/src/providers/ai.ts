import type { Avatar } from '../models/character';
import type { ImageContractClause } from './order-contract';
import type { Locale } from '../i18n';

/** Costo de una llamada, en millonésimas de dólar (precisión suficiente para tokens e imágenes). */
export interface AiUsage {
  provider: string;
  model: string;
  costUsdMicros: number;
}

export interface StoryRequest {
  language: Locale;
  childName: string;
  age: number;
  pronouns: 'she' | 'he' | 'they' | null;
  likes: readonly string[];
  petName: string | null;
  bestFriendName: string | null;
  dedication: string | null;
  storyTitle: string;
  /** Enseñanzas en orden de importancia (la primera es la principal). */
  lessons: readonly LessonPrompt[];
  /** Prompt ya armado con la plantilla de la historia (stories.textPromptTemplate). */
  prompt: string;
  pageCount: number;
  /** Rango de palabras por página (densidad de texto) y tope duro de la franja de edad. */
  wordsPerPage?: { min: number; max: number; cap?: number };
  /** Nombres que tienen que aparecer tal cual (protagonista y apodo). */
  mustInclude?: readonly string[];
  /** Español: «vos» (Argentina y Uruguay) o «tú» (el resto). Lo respeta también la revisión. */
  spanishVoice?: SpanishVoice;
  /**
   * Aspecto del protagonista (en inglés): la familia que el adulto no describió se le parece
   * (DECISIONS 264).
   */
  protagonistLook?: string;
  /**
   * Ropa de todos los días del protagonista (la de la lámina, en inglés): el plan y el texto no
   * inventan otra ni le cambian colores (DECISIONS 347).
   */
  protagonistOutfit?: string;
}

/** Tratamiento en español: voseo rioplatense o tuteo neutro. */
export type SpanishVoice = 'vos' | 'tu';

/** Reescritura de una página que pasó el tope de palabras de la edad. */
export interface PageRewriteRequest {
  language: Locale;
  spanishVoice?: SpanishVoice;
  childName: string;
  age: number;
  storyTitle: string;
  pageIndex: number;
  /** El texto de la página anterior y de la siguiente, para que siga encadenando. */
  previous: string | null;
  next: string | null;
  text: string;
  words: { min: number; max: number };
  /** Nombres que tienen que quedar tal cual. */
  mustInclude: readonly string[];
  /** Lo que la página no puede pedir ni contar (poses peligrosas): reescribe con algo seguro. */
  avoid?: string;
  /** Estribillo del plan: si está en la página, queda letra por letra. */
  refrain?: string | null;
  /**
   * Solo cambia el tratamiento («vos» ↔ «tú») a `spanishVoice`: el pedido es de otro país que la
   * cuenta con la que se hizo la muestra (25 nov 2026: libros de México y Chile en voseo).
   */
  voiceOnly?: boolean;
}

export interface PageRewrite {
  text: string;
  usage: AiUsage;
}

/** Enseñanza que la IA teje en la trama sin sermonear. */
export interface LessonPrompt {
  name: string;
  /** Indicaciones (lessons.promptGuidance) o el mensaje propio del adulto, ya moderado. */
  guidance: string;
}

export interface StoryPage {
  index: number;
  text: string;
  /** Descripción de la escena para generar la ilustración. */
  illustrationPrompt: string;
}

export interface GeneratedStory {
  title: string;
  pages: StoryPage[];
  usage: AiUsage;
}

export interface StoryReview {
  approved: boolean;
  issues: string[];
  /** Páginas corregidas (ortografía, coherencia, contenido apto para chicos). */
  pages: StoryPage[];
  usage: AiUsage;
}

export interface ProofreadStory {
  title: string;
  pages: StoryPage[];
  usage: AiUsage;
}

export interface SceneRequest {
  childName: string;
  /** Texto final de cada página (puede venir vacía si el dibujo cuenta solo). */
  pages: readonly StoryPage[];
  /** Plan de cada página, si hay (qué se ve y qué no). */
  scenes: readonly ScenePlan[] | null;
  /** Personajes que se repiten (acompañante y elenco), para decir quién está y quién no. */
  recurring: readonly string[];
  /**
   * Aspecto del protagonista: los familiares que aparecen una sola vez también se le parecen
   * (DECISIONS 267).
   */
  protagonistLook?: string;
  /** Ropa de todos los días del protagonista (DECISIONS 347). */
  protagonistOutfit?: string;
  /** Edad del protagonista en el cuento, para la ropa y lo que puede hacer. */
  age?: number;
}

export interface SceneDescriptions {
  /** Una por página, en el mismo orden. */
  prompts: string[];
  usage: AiUsage;
}

export interface ModerationResult {
  allowed: boolean;
  /** Categorías que motivaron el rechazo (vacío si se permite). */
  categories: string[];
  /** Costo de la moderación (sin costo en los mocks). */
  usage?: AiUsage;
}

/**
 * Control de parecido y edad de la lámina (DECISIONS 289): compara rasgos con texto, sin
 * reconocimiento facial ni vectores de la cara (datos de menores).
 */
export interface LikenessCheck {
  /** 1 (otra persona) a 5 (se reconoce enseguida), ya traducido a la edad y el estilo. */
  score: number;
  /** Edad que aparenta el dibujo, en años. */
  apparentAge: number | null;
  /** El dibujo lleva anteojos. */
  glasses: boolean;
  /** Qué cambiar para que se parezca más, en inglés y corto (va al reintento). */
  fix: string;
  usage?: AiUsage;
}

export interface LikenessRequest {
  /** Fotos de la persona (1 a 3). */
  photos: readonly ImageData[];
  drawing: ImageData;
  /** Edad del cuento: la que tiene que aparentar el dibujo. */
  age: number;
  /** Lo que dice la ficha: con o sin anteojos. */
  glasses: boolean;
}

export interface ImageData {
  bytes: Uint8Array;
  mimeType: string;
}

/** Ficha del personaje: rasgos visibles extraídos de la foto, en inglés para los modelos de imagen. */
export interface CharacterSheet {
  apparentAge: string;
  hair: string;
  eyes: string;
  skinTone: string;
  /** Rasgos distintivos (anteojos, pecas, hoyuelos...). Vacío si no hay. */
  distinctiveFeatures: string[];
  /** Ropa de la foto, como sugerencia de vestuario. */
  clothing: string;
}

export interface CharacterSheetResult {
  sheet: CharacterSheet;
  /** Rasgos estructurados estimados, para que el adulto los confirme o corrija. */
  traits: Avatar;
  usage: AiUsage;
}

/**
 * Ficha visual fija del protagonista, tomada de la lámina aprobada (DECISIONS 345): lo que se ve, no
 * lo que dice el formulario. Es la única descripción del personaje en la tapa y en cada página, y la
 * misma lista controla la revisión. En inglés, para los prompts de imagen.
 */
export interface CharacterLook {
  /** Color, largo, textura y peinado («long dark brown hair in a low ponytail with a yellow tie»). */
  hair: string;
  /** Cada prenda y el calzado con su color, de arriba abajo («mustard hoodie», «dark blue jeans»). */
  outfit: string[];
  glasses: boolean;
  /** Marcas que se ven (pecas, lunar, hoyuelos) y accesorios del personaje (un moño lila). */
  marks: string[];
  /** Edad aparente y proporciones («about 11, slim, long legs, head about a seventh of the height»). */
  apparentAge: string;
}

export interface LookRequest {
  /** La lámina aprobada. */
  sheet: ImageData;
  /** Lo que pidió el pedido, en inglés (la descripción con la que se dibujó la lámina). */
  requested: string;
}

export interface LookResult {
  look: CharacterLook;
  usage: AiUsage;
}

/** Ficha en una frase, para incluir en los prompts de imagen. */
export function describeCharacterSheet(sheet: CharacterSheet): string {
  const features = sheet.distinctiveFeatures.length
    ? `; distinctive features: ${sheet.distinctiveFeatures.join(', ')}`
    : '';
  return `child (${sheet.apparentAge.replace(/^(a\s+)?child,?\s*/i, '')}); hair: ${sheet.hair}; eyes: ${sheet.eyes}; skin tone: ${sheet.skinTone}${features}; outfit: ${sheet.clothing} (the same outfit as in the reference sheet on every page, unless the scene to draw says the character wears something else or the action is impossible in it, such as swimming or sleeping)`;
}

/** Referencia del protagonista para que se vea igual en todas las páginas. */
export interface CharacterReference {
  /** Ficha de rasgos extraída de la foto (pelo, ojos, tono de piel...). */
  description: string;
  photo: ImageData | null;
  /** Otras fotos de la misma persona (hasta 2 más): más ángulos para el parecido (DECISIONS 289). */
  morePhotos?: readonly ImageData[];
}

export interface IllustrationRequest {
  prompt: string;
  /** Modificador del estilo elegido (illustrationStyles.promptModifier). */
  stylePrompt: string;
  character: CharacterReference;
  /**
   * Ilustraciones del mismo libro y en su estilo (la lámina, el acompañante): referencia de
   * identidad y de estilo.
   */
  references: readonly ImageData[];
  /**
   * Dibujos del personaje en OTRO estilo (el dibujo del perfil): solo rasgos, se ignora su técnica
   * (DECISIONS 264).
   */
  traitReferences?: readonly ImageData[];
  /**
   * «Ajustar el parecido»: lo que el adulto pidió corregir, con sus palabras. Va aparte y manda
   * sobre la foto y los dibujos de referencia (antes iba al final de la ficha y el modelo lo
   * ignoraba).
   */
  correction?: string | null;
  /**
   * «Ajustar el parecido»: la lámina actual. Se edita (cambia solo lo pedido) en vez de dibujar
   * otro personaje desde cero (DECISIONS 288).
   */
  editOf?: ImageData | null;
  aspectRatio: '1:1' | '3:4' | '4:3';
  /** 1K para pantalla; 2K para imprenta (~220 dpi a 21×28 cm). */
  resolution?: '1K' | '2K';
  /** Semilla para reproducibilidad, si el proveedor la soporta. */
  seed: number | null;
  /**
   * Estilo elegido (slug): su ficha trae el control automático de cada imagen (DECISIONS 282).
   * Sin slug, el control sale de la técnica (`stylePrompt`), así ningún llamador se olvida.
   */
  style?: string | null;
  /** Libro para colorear: la imagen sale en blanco y negro, solo contornos (DECISIONS 281). */
  coloring?: boolean;
  /**
   * Es la tapa: deja libre el tercio del título y, en un libro para colorear, va a color
   * (DECISIONS 283).
   */
  cover?: boolean;
  /**
   * Zona de la página donde se imprime el texto (arriba o abajo, % del alto): el control rechaza
   * la imagen si hay una cara, cabeza o manos adentro (categoría `text_zone`, DECISIONS 300).
   */
  textZone?: { side: 'top' | 'bottom'; pct: number; whole?: boolean };
}

/**
 * Categorías de la moderación que piden rehacer la imagen pero no la descartan si no sale otra. La
 * zona del texto ya no es blanda (25 nov 2026): un dibujo con alguien debajo del texto o cortado por
 * el papel fundido nunca se acepta; se rehace o la página va a revisión.
 */
export const SOFT_IMAGE_CATEGORIES = /^(style|title_zone)$/i;

/**
 * Categorías del control que son de calidad, no de seguridad: letras legibles, la zona del título o
 * del texto, la técnica o manos y caras mal dibujadas. Si ningún intento pasa solo por esto, la
 * muestra se queda con el mejor intento (y el pedido lo dibuja de nuevo) en vez de fallar entera
 * (DECISIONS 382). Cualquier otra categoría (seguridad, marcas, desconocida) sigue rechazando.
 */
export const QUALITY_ONLY_IMAGE_CATEGORIES = /^(text|title_zone|text_zone|style|deformed)$/i;

/** El rechazo es solo de calidad (ninguna categoría de seguridad ni desconocida). */
export const onlyQualityRejection = (categories: readonly string[]): boolean =>
  categories.length > 0 &&
  categories.every((category) => QUALITY_ONLY_IMAGE_CATEGORIES.test(category.trim()));

/** El rechazo es solo de estilo o de la zona del título (no de seguridad ni de calidad). */
export const onlySoftRejection = (categories: readonly string[]): boolean =>
  categories.length > 0 &&
  categories.every((category) => SOFT_IMAGE_CATEGORIES.test(category.trim()));

export interface GeneratedImage extends ImageData {
  usage: AiUsage;
}

/** Plan de una página (planificador editorial, guía A). */
export interface ScenePlan {
  pageIndex: number;
  sceneGoal: string;
  emotionalBeat: string;
  /** Lo que tiene que verse en la ilustración (en inglés). */
  mustBeVisible: string[];
  /** Lo que no tiene que aparecer (en inglés). */
  notVisible: string[];
  /** Hechos que no cambian de una página a otra (mascota, ropa, lugar...). */
  continuityFacts: string[];
  wordBudget: number;
  /** Qué detalle personal mueve la escena, si alguno. */
  personalDetail: string | null;
  /** Página sin texto (3 a 6 años: 1 o 2 en el clímax); el dibujo cuenta solo. */
  wordless?: boolean;
  /** Objetos de la biblia visual que aparecen en la escena (por nombre; ausente en planes anteriores). */
  props?: string[];
  /** Lugar de la biblia visual donde ocurre la escena (por nombre), o null. */
  place?: string | null;
  /** Ropa especial del protagonista en la escena (por contexto), o null: la de la lámina. */
  outfit?: string | null;
  /** Encuadre de la ilustración; nunca el mismo tres veces seguidas. */
  shot?: ShotType | null;
}

/** Encuadres que puede pedir el plan para variar las ilustraciones. */
export const SHOT_TYPES = ['wide', 'medium', 'close-up', 'high angle'] as const;

export type ShotType = (typeof SHOT_TYPES)[number];

/**
 * Objeto o lugar de la biblia visual: se describe una vez y se dibuja igual en todas las escenas
 * donde aparece (una tabla de kitesurf, el faro del pueblo).
 */
export interface VisualBibleItem {
  name: string;
  /** Aspecto fijo, en inglés. En actividades poco comunes, qué es y qué no es. */
  look: string;
}

/** Ropa del protagonista para un contexto (en el agua, de noche), con aspecto fijo en inglés. */
export interface OutfitPlan {
  context: string;
  look: string;
}

/** Estructuras que sostienen un cuento para menores de 7 (una sola para todo el libro). */
export const STORY_STRUCTURES = [
  'refrain',
  'rhymed_quatrains',
  'days_of_week',
  'cumulative',
  'question_answer',
] as const;
export type StoryStructure = (typeof STORY_STRUCTURES)[number];

/** Personaje secundario que se repite (abuela, mascota): se dibuja igual en todo el libro. */
export interface CompanionPlan {
  name: string;
  /** Aspecto fijo, en inglés (edad, pelo, ropa y colores; especie y pelaje si es mascota). */
  look: string;
}

/**
 * Persona secundaria que aparece en varias páginas sin ser el acompañante principal (el profesor, un
 * compañero, un vecino). Se fija una vez, con su género y aspecto, para dibujarla igual en todas.
 */
export interface CastMember {
  /** Quién es (en inglés): «the teacher», «a classmate». */
  role: string;
  /**
   * Nombre propio de la persona (DECISIONS 329: el amigo de Luli volvía en varias páginas como «mi
   * compañero»). Null para un adulto que el chico llama por su rol («la seño», «el profe»).
   */
  name?: string | null;
  gender: 'male' | 'female' | 'unspecified';
  /** Aspecto fijo, en inglés (edad, pelo, ropa y colores). */
  look: string;
}

/** Lo que el cuento plantea y después paga (un misterio y su pista, un objeto que vuelve a servir). */
export interface StoryPromise {
  /** Qué se plantea, en el idioma del cuento. */
  setup: string;
  /** Página (1 = primera) donde se planta y donde se paga. */
  setupPage: number;
  payoffPage: number;
}

export interface StoryPlan {
  theme: string;
  /** Promesas que se pagan (ausente en planes anteriores). */
  promises?: StoryPromise[];
  /** Personas secundarias que se repiten, con género y aspecto fijos (vacío si no hay). */
  cast?: CastMember[];
  /** El acompañante que más se repite, o null si ninguno vuelve en varias páginas. */
  companion?: CompanionPlan | null;
  /** Biblia visual (ausente en planes anteriores): objetos, lugares y ropa que se repiten. */
  props?: VisualBibleItem[];
  places?: VisualBibleItem[];
  outfits?: OutfitPlan[];
  /** Principio, motivación, dificultad, decisión del protagonista y resolución. */
  arc: string;
  /** Menores de 7: la forma elegida para todo el libro y la frase que se repite. */
  structure?: StoryStructure | null;
  refrain?: string | null;
  scenes: ScenePlan[];
  usage: AiUsage;
}

export const PAGE_REVIEW_STATUSES = ['pass', 'repair', 'human_review', 'needs_reference'] as const;

export type PageReviewStatus = (typeof PAGE_REVIEW_STATUSES)[number];

/** Revisión cruzada texto-imagen de una página (guía D). Nunca es una verificación biométrica. */
export interface PageReviewRequest {
  pageIndex: number;
  /** Texto aprobado de la página (null en la portada). */
  text: string | null;
  image: ImageData;
  /** Lámina aprobada del personaje: la referencia de continuidad. */
  reference: ImageData;
  /** Descripción del personaje con los rasgos que no pueden cambiar. */
  character: string;
  /** Rasgos esenciales, en inglés ("glasses: present", "hair: short curly black"). */
  mustKeep: readonly string[];
  scene: ScenePlan | null;
  /** Aspecto fijo de los objetos, el lugar y la ropa de esta escena (biblia visual), si hay. */
  visualBible?: string;
  /** Contrato del pedido para el dibujo (`imageContractNote`, DECISIONS 333). */
  contract?: string;
  /**
   * Secundarios que esta página incluye, con su aspecto fijo (`secondaryCheck`, DECISIONS 361):
   * especie, género, pelo, colores y ropa no cambian de una página a otra.
   */
  secondaries?: string;
}

/** Revisión del libro entero (miniaturas de todas las páginas contra la biblia visual). */
export interface BookReviewRequest {
  /** Miniatura de cada página ilustrada (0 = portada), reducida para que entre en una llamada. */
  pages: readonly { pageIndex: number; image: ImageData }[];
  /** Lámina aprobada del protagonista. */
  reference: ImageData;
  /** Descripción del protagonista con los rasgos que no pueden cambiar. */
  character: string;
  /** Biblia visual del libro y qué tiene cada página (personajes, objetos, lugar, ropa). */
  bible: string;
  /** Contrato del pedido para el dibujo (DECISIONS 333). */
  contract?: string;
}

export interface BookDeviation {
  pageIndex: number;
  /** Qué se aparta del resto del libro (en inglés, sin describir letras de la imagen). */
  issue: string;
  /** Cómo tendría que verse, para pedirlo en la reparación (en inglés). */
  expected: string;
}

export interface BookReview {
  deviations: BookDeviation[];
  usage: AiUsage;
}

export interface ContinuityCheck {
  trait: string;
  expected: string;
  observed: string;
  confidence: 'low' | 'medium' | 'high';
}

export interface PageReview {
  pageIndex: number;
  status: PageReviewStatus;
  criticalIssues: string[];
  nonCriticalIssues: string[];
  continuityChecks: ContinuityCheck[];
  imageTextMatches: boolean;
  /** Hay letras o palabras dentro de la ilustración. */
  textInImage: boolean;
  /** Qué arreglar: el texto aprobado nunca se cambia sin el adulto. */
  repairTarget: 'illustration_only' | 'text_only' | 'none';
  /**
   * Cómo tiene que verse la página para pasar, en inglés y en positivo (qué se ve, no qué se evita).
   * Es lo que se le pide al redibujar: sin esto el redibujo repite el mismo error.
   */
  repairInstructions?: string[];
  /** Cláusulas del contrato del pedido que el dibujo no cumple (DECISIONS 333). */
  contractClauses?: ImageContractClause[];
  usage: AiUsage;
}

/** Actividad de un libro de actividades o mixto (se dibuja en la maquetación, fase 10). */
export interface ActivitySpec {
  kind: string;
  title: string;
  instructions: string;
  /** Elementos de la historia que usa la actividad (personajes, objetos, palabras). */
  items: string[];
  /** Escena para una ilustración de contorno, si la actividad la necesita (en inglés). */
  illustrationPrompt: string | null;
}

export interface ActivityRequest {
  language: Locale;
  childName: string;
  age: number;
  readingLevel: string;
  storyTitle: string;
  storyPages: readonly string[];
  /** Plantillas aprobadas para el nivel: tipo e indicaciones. */
  templates: readonly { kind: string; guidance: string }[];
  count: number;
  /** Profesionales: objetivo general elegido (nunca un protocolo clínico). */
  goal: string | null;
  spanishVoice?: SpanishVoice;
}

export interface GeneratedActivities {
  activities: ActivitySpec[];
  usage: AiUsage;
}

/* Mesa de jueces (26 nov 2026): miran el libro terminado; no frenan la entrega. */

/** Un arreglo de un juez de la mesa, con la parte del proceso que lo tiene que hacer. */
export interface JudgeFix {
  area: 'texto' | 'dibujo' | 'armado';
  fix: string;
}

export interface BuyerReviewRequest {
  channel: 'families' | 'professionals' | 'events';
  priceUsd: number;
  /** El pedido en palabras (formulario y plantilla), sin datos de un chico real. */
  order: string;
  title: string;
  texts: string[];
  cover: ImageData;
  /** Páginas armadas (ilustración con el texto y el papel fundido), como las ve el cliente. */
  pages: ImageData[];
  /**
   * El texto va por diseño en su propia franja de papel o en la página de enfrente (armado band o
   * facing, DECISIONS 354): el texto no puede tapar el dibujo y el juez no lo marca.
   */
  textOwnBand?: boolean;
}

export interface BuyerReview {
  buy: number;
  gift: number;
  verdict: 'compra' | 'duda' | 'no';
  loved: string[];
  refund: string[];
  fixes: JudgeFix[];
  /** Ventas: solo con la tapa y las primeras páginas de la muestra gratis, ¿habría pagado? (1 a 5). */
  sample: number;
  /** Lo que lo frenaría a pagar después de la muestra; vacío si nada. */
  sampleObjection: string;
  /** Marketing: ¿lo subiría a una historia o lo mandaría por WhatsApp? (1 a 5). */
  share: number;
  /** La página que compartiría (0 = tapa, -1 = ninguna) y por qué. */
  sharePage: number;
  shareWhy: string;
  /** Páginas (0 = tapa) donde el texto tapa el dibujo o es demasiado grande (calibración 26 nov). */
  textOverArt?: number[];
  /** Páginas con letra demasiado grande para la página (solo se anota, no baja la nota). */
  textTooBig?: number[];
  /** Situaciones peligrosas o raras para un chico que se ven o se leen (biberón en la bañera, ...). */
  unsafe?: string[];
  usage: AiUsage;
}

export interface ContinuityReviewRequest {
  /** Lámina aprobada del protagonista. */
  reference: ImageData;
  /** Lámina del acompañante (mascota o juguete), si el pedido tiene uno. */
  companionReference?: ImageData | null;
  companion?: string | null;
  /** El estilo que eligió el cliente, en palabras. */
  style: string;
  cover: ImageData;
  /** Ilustraciones sin texto, en orden. */
  pages: ImageData[];
  texts: string[];
}

export interface ContinuityReview {
  score: number;
  issues: { page: number; who: string; what: string }[];
  fixes: JudgeFix[];
  usage: AiUsage;
}

export interface ChildListenerRequest {
  age: number;
  language: string;
  title: string;
  texts: string[];
  /** Estribillo pedido, si hay. */
  refrain?: string | null;
}

export interface ChildListenerReview {
  score: number;
  understood: number;
  wantsMore: number;
  hardWords: string[];
  lostPages: number[];
  favorite: string;
  fixes: JudgeFix[];
  usage: AiUsage;
}

export interface ProfessionalReviewRequest {
  age: number;
  /** El pedido en palabras, con el objetivo del profesional si lo tiene. */
  order: string;
  goal?: string | null;
  title: string;
  texts: string[];
}

export interface ProfessionalReview {
  score: number;
  meetsGoal: number;
  wouldUse: boolean;
  risks: string[];
  fixes: JudgeFix[];
  usage: AiUsage;
}

export interface AITextProvider {
  readonly id: string;
  /** Plan editorial por página antes de escribir (guía A). */
  planStory(request: StoryRequest): Promise<StoryPlan>;
  /** Revisión multimodal de una página ilustrada (guía D). */
  reviewPage(request: PageReviewRequest): Promise<PageReview>;
  /** Revisión del libro entero: qué páginas se apartan de las demás (objetos, lugares, ropa). */
  reviewBook(request: BookReviewRequest): Promise<BookReview>;
  /** Mesa de jueces: el que paga (con ventas y marketing). Opcional: la IA simulada no la tiene. */
  reviewAsBuyer?(request: BuyerReviewRequest): Promise<BuyerReview>;
  /** Mesa de jueces: lo que cambia entre páginas contra las láminas. */
  reviewContinuity?(request: ContinuityReviewRequest): Promise<ContinuityReview>;
  /** Mesa de jueces: el texto leído en voz alta a un chico de la edad del pedido. */
  reviewAsChildListener?(request: ChildListenerRequest): Promise<ChildListenerReview>;
  /** Mesa de jueces, línea Profesionales: si cumple el objetivo sin riesgos. */
  reviewAsProfessional?(request: ProfessionalReviewRequest): Promise<ProfessionalReview>;
  /** Actividades a partir de plantillas aprobadas. */
  generateActivities(request: ActivityRequest): Promise<GeneratedActivities>;
  /** Extrae la ficha del personaje a partir de la foto procesada. */
  describeCharacter(photo: ImageData): Promise<CharacterSheetResult>;
  /** Ficha visual fija tomada de la lámina aprobada (DECISIONS 345). Opcional: la simulada no la tiene. */
  describeLook?(request: LookRequest): Promise<LookResult>;
  generateStory(request: StoryRequest): Promise<GeneratedStory>;
  /**
   * Revisión editorial. Con `issues` (controles deterministas que fallaron), además reescribe para
   * arreglar esos problemas concretos.
   */
  reviewStory(
    story: GeneratedStory,
    request: StoryRequest,
    options?: { issues?: readonly string[] },
  ): Promise<StoryReview>;
  /** Pasada de ortografía (temperatura 0): solo corrige, misma cantidad de páginas. */
  proofreadStory(story: GeneratedStory, request: StoryRequest): Promise<ProofreadStory>;
  /** Escena de cada página (inglés) escrita desde el texto final, para ilustrarla. */
  describeScenes(request: SceneRequest): Promise<SceneDescriptions>;
  /** Reescribe una página más corta (pasó el tope de palabras de la edad). */
  rewritePage(request: PageRewriteRequest): Promise<PageRewrite>;
  /**
   * `correction`: la nota de «Ajustar el parecido» o un rasgo del personaje. Son pedidos al
   * dibujante («sin anteojos», «sacá la mano de la cara»): se permiten, solo se frena lo peligroso.
   */
  moderateText(
    text: string,
    options?: { purpose?: 'story' | 'correction' },
  ): Promise<ModerationResult>;
}

export interface AIImageProvider {
  readonly id: string;
  generateIllustration(request: IllustrationRequest): Promise<GeneratedImage>;
  /** ¿El dibujo se parece a las fotos y tiene la edad del cuento? (DECISIONS 289). */
  checkLikeness(request: LikenessRequest): Promise<LikenessCheck>;
  /**
   * Control de la imagen. Con `style` (la técnica elegida) también rechaza, en la misma llamada, una
   * imagen hecha claramente en otra técnica (categoría "style", DECISIONS 282).
   */
  moderateImage(
    image: ImageData,
    options?: {
      style?: string | null;
      cover?: boolean;
      textZone?: { side: 'top' | 'bottom'; pct: number; whole?: boolean };
    },
  ): Promise<ModerationResult>;
}

/** Texto e imagen se eligen por separado desde el admin (aiConfig). */
export interface AIProvider {
  text: AITextProvider;
  image: AIImageProvider;
}
