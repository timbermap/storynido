/**
 * Los pedidos inventados del golden set (eval-pedidos) y el pedido en palabras para los jueces.
 * Chicos inventados, nunca datos reales. Aparte para que la mesa de jueces (judge-round) los lea sin
 * correr el examen.
 */
import type { BookEvent, CharacterSheet, CharacterTraits, Memories } from '@storynido/shared';

export type Channel = 'families' | 'events' | 'professionals';

export interface PedidoCase {
  id: string;
  /** Qué fallo real cubre (o qué cubre del catálogo). */
  covers: string;
  channel: Channel;
  story: string;
  style: string;
  name: string;
  age: number;
  he?: boolean;
  country: string;
  likes: string[];
  petName?: string;
  bestFriendName?: string;
  memories?: Partial<Memories>;
  event?: Partial<BookEvent>;
  goal?: string;
  /** Profesionales: sonido para practicar (DECISIONS 332). */
  practice?: string;
  sheet: CharacterSheet;
  traits: CharacterTraits;
}

const kid = (
  hair: string,
  skin: string,
  clothing: string,
  age: number,
  traits: Partial<CharacterTraits> = {},
): Pick<PedidoCase, 'sheet' | 'traits'> => ({
  sheet: {
    apparentAge: `about ${String(age)} years old`,
    hair,
    eyes: 'dark brown eyes',
    skinTone: skin,
    distinctiveFeatures: [],
    clothing,
  },
  traits: {
    skinTone: 'tan',
    hairColor: 'dark-brown',
    hairLength: 'short',
    hairType: 'straight',
    eyeColor: 'brown',
    glasses: false,
    distinctive: null,
    ...traits,
  },
});

/** 8 pedidos: los fallos de noviembre y una muestra de cada línea. */
export const CASES: PedidoCase[] = [
  {
    id: 'pro-sonido-3',
    covers:
      'Angélica (25 nov): papá inventado, abrazo no pedido, estribillo reescrito, edad fuera de la plantilla',
    channel: 'professionals',
    story: 'el-sonido-escondido',
    style: 'cuento-clasico',
    name: 'Abril',
    age: 3,
    country: 'AR',
    likes: ['los pájaros'],
    practice: 'la s',
    ...kid('short curly black hair', 'warm brown skin', 'a yellow raincoat and blue leggings', 3, {
      hairType: 'curly',
      hairColor: 'black',
    }),
  },
  {
    id: 'fam-mascota-6',
    covers: 'mascota y mejor amigo del formulario con su nombre; ropa sin letras (remera de Tino)',
    channel: 'families',
    story: 'aventura-espacial',
    style: 'gouache-editorial',
    name: 'Bruno',
    he: true,
    age: 6,
    country: 'MX',
    likes: ['los cohetes', 'su perro'],
    petName: 'Tino',
    bestFriendName: 'Mía',
    ...kid('short straight black hair', 'light brown skin', 'a plain green t-shirt and jeans', 6),
  },
  {
    id: 'fam-mama-5',
    covers: 'familia pedida en los recuerdos: la mamá puede aparecer, nadie más',
    channel: 'families',
    story: 'buenas-noches',
    style: 'lapices-de-colores',
    name: 'Lola',
    age: 5,
    country: 'UY',
    likes: ['las estrellas'],
    memories: { moment: 'Mamá le canta una canción inventada antes de dormir' },
    ...kid('long wavy red hair', 'light skin with freckles', 'pale blue pajamas', 5, {
      hairColor: 'red',
      hairLength: 'long',
      hairType: 'wavy',
      skinTone: 'light',
    }),
  },
  {
    id: 'fam-estribillo-4',
    covers: 'estructura con estribillo en menores de 7: idéntico en varias páginas',
    channel: 'families',
    story: 'aventura-espacial',
    style: 'cuento-clasico',
    name: 'Simón',
    he: true,
    age: 4,
    country: 'AR',
    likes: ['los dinosaurios'],
    ...kid('short straight blond hair', 'light skin', 'red overalls and a white shirt', 4, {
      hairColor: 'blond',
      skinTone: 'light',
    }),
  },
  {
    id: 'diario-11',
    covers: 'Diario: encabezado en cada entrada; personajes que vuelven con nombre (Luli)',
    channel: 'families',
    story: 'el-diario-de-nombre',
    style: 'cuaderno',
    name: 'Vale',
    age: 11,
    country: 'MX',
    likes: ['la guitarra', 'dibujar'],
    ...kid(
      'long straight dark-brown hair in a low ponytail',
      'medium tan skin',
      'a mustard hoodie and dark jeans',
      11,
      { hairLength: 'long' },
    ),
  },
  {
    id: 'manga-12',
    covers: 'Manga que no era manga en páginas y tapa',
    channel: 'families',
    story: 'la-academia-de-dragones',
    style: 'manga',
    name: 'Joaco',
    he: true,
    age: 12,
    country: 'AR',
    likes: ['los dragones', 'el fútbol'],
    ...kid(
      'short curly light-brown hair',
      'light skin',
      'a navy t-shirt and grey cargo trousers',
      12,
      {
        hairType: 'curly',
        hairColor: 'light-brown',
        skinTone: 'light',
      },
    ),
  },
  {
    id: 'eve-cumple-6',
    covers: 'Celebraciones: cumpleaños con temática, invitados sin contacto',
    channel: 'events',
    story: 'el-cumpleanos-mas-magico',
    style: 'gouache-editorial',
    name: 'Martina',
    age: 6,
    country: 'MX',
    likes: ['los dinosaurios'],
    event: { type: 'birthday', turningAge: 6, theme: 'dinosaurios' },
    ...kid('two short black braids', 'warm brown skin', 'an orange party dress', 6, {
      hairColor: 'black',
    }),
  },
  {
    id: 'pro-medico-4',
    covers:
      'Médico y vacuna (25 nov): texto largo de 3-4 años en papel fundido sin tapar caras ni manos; médico sin contacto',
    channel: 'professionals',
    story: 'voy-al-medico-y-me-vacunan',
    style: 'acuarela',
    name: 'Bruno',
    he: true,
    age: 4,
    country: 'AR',
    likes: ['los trenes'],
    goal: 'anticipar una consulta y una vacuna',
    ...kid('short curly light brown hair', 'fair skin', 'a green hoodie and grey pants', 4, {
      hairType: 'curly',
      hairColor: 'light-brown',
    }),
  },
  {
    id: 'pro-dentista-5',
    covers: 'Profesionales: objetivo elegido, sin familia inventada, profesional sin contacto',
    channel: 'professionals',
    story: 'mi-visita-al-dentista',
    style: 'cuento-clasico',
    name: 'Gael',
    he: true,
    age: 5,
    country: 'AR',
    likes: ['los autitos'],
    goal: 'prepararse para la primera visita al dentista',
    ...kid('short straight brown hair', 'olive skin', 'a striped blue sweater and khaki pants', 5),
  },
];

/** El pedido en palabras, como lo llenó el comprador (chicos inventados, nunca datos reales). */
export function orderSummary(testCase: PedidoCase, storyTitle: string, styleName: string): string {
  const line = {
    families: 'Familias (libro personalizado)',
    events: 'Celebraciones (kit de cumpleaños)',
    professionals: 'Profesionales (libro para un paciente)',
  }[testCase.channel];
  return [
    `Línea: ${line}`,
    `Cuento elegido: ${storyTitle}`,
    `Estilo elegido: ${styleName}`,
    `Protagonista: ${testCase.name}, ${String(testCase.age)} años, ${testCase.he ? 'nene' : 'nena'}; ${testCase.sheet.hair}, ${testCase.sheet.skinTone}, ropa de siempre: ${testCase.sheet.clothing}`,
    `Le gusta: ${testCase.likes.join(', ')}`,
    testCase.petName ? `Mascota: ${testCase.petName}` : null,
    testCase.bestFriendName ? `Mejor amigo: ${testCase.bestFriendName}` : null,
    testCase.memories ? `Recuerdos: ${JSON.stringify(testCase.memories)}` : null,
    testCase.event ? `Celebración: ${JSON.stringify(testCase.event)}` : null,
    testCase.goal ? `Objetivo: ${testCase.goal}` : null,
    testCase.practice ? `Sonido para practicar: ${testCase.practice}` : null,
  ]
    .filter(Boolean)
    .join('\n');
}

/** Un rasgo que siempre se dibuja (los anteojos rojos de Tomás). */
const withFeature = (
  base: Pick<PedidoCase, 'sheet' | 'traits'>,
  feature: string,
): Pick<PedidoCase, 'sheet' | 'traits'> => ({
  ...base,
  sheet: { ...base.sheet, distinctiveFeatures: [...base.sheet.distinctiveFeatures, feature] },
});

/**
 * Elenco de la marca (DECISIONS 157): los chicos inventados de las tapas del catálogo, con la misma
 * descripción que generate-brand-images. Nunca chicos ni fotos reales.
 */
const BRAND_CAST = {
  tomas: {
    name: 'Tomás',
    he: true,
    age: 5,
    likes: ['los cohetes', 'los dinosaurios'],
    ...withFeature(
      kid(
        'short curly brown hair',
        'light skin with rosy cheeks',
        'a blue-and-white striped sweater, green trousers and brown sneakers',
        5,
        // Castaño oscuro como el retrato del sitio: con light-brown salió rubio (14 dic).
        { skinTone: 'light', hairColor: 'dark-brown', hairType: 'curly', glasses: true },
      ),
      'round red glasses',
    ),
  },
  martina: {
    name: 'Martina',
    he: false,
    age: 6,
    likes: ['dibujar', 'los gatos'],
    ...kid(
      'straight dark-brown bob with bangs',
      'olive skin with freckles',
      'a coral sweater, navy trousers and white sneakers',
      6,
      { skinTone: 'medium', hairStyle: 'bangs' },
    ),
  },
  benja: {
    name: 'Benja',
    he: true,
    age: 4,
    likes: ['los autitos', 'la pelota'],
    ...kid(
      'short black coily hair',
      'warm dark-brown skin',
      'a mustard t-shirt, blue jeans and red sneakers',
      4,
      { skinTone: 'deep', hairColor: 'black', hairLength: 'very-short', hairType: 'coily' },
    ),
  },
  lola: {
    name: 'Lola',
    he: false,
    age: 2,
    likes: ['los patitos', 'las burbujas'],
    ...kid(
      'light-brown hair in two tiny pigtails',
      'fair skin',
      'ochre overalls over a white t-shirt and small red shoes',
      2,
      { skinTone: 'very-light', hairColor: 'light-brown', hairStyle: 'pigtails' },
    ),
  },
  sofi: {
    name: 'Sofi',
    he: false,
    age: 7,
    likes: ['los animales', 'pintar'],
    ...kid(
      'long black hair in two braids',
      'medium-brown skin',
      'a mint dress, white socks and brown shoes',
      7,
      {
        skinTone: 'brown',
        hairColor: 'black',
        hairLength: 'long',
        hairStyle: 'two-braids',
      },
    ),
  },
} as const;
type CastKey = keyof typeof BRAND_CAST;

/** Lo que pide cada cuento de «Primeras páginas» además del protagonista. */
interface PreviewStory {
  story: string;
  /** El chico de la tapa del catálogo (STORY_CAST); los de Profesionales no tienen tapa del elenco. */
  cast: CastKey;
  channel: Channel;
  /** Edades del cuento: el chico del elenco se ajusta a ellas. */
  ages: readonly [number, number];
  /** La edad con que lo dibuja la tapa del catálogo, si no es la del elenco. */
  age?: number;
  /** Para dos ejemplos del mismo cuento (dos travesuras distintas). */
  variant?: string;
  goal?: string;
  memories?: Partial<Memories>;
}

/**
 * «Hojeá las primeras páginas» (DECISIONS 405). Primero «La gran travesura» con dos travesuras de la
 * serie de redes (Sebas, 14 dic: «La gran travesura, con 2 ejemplos»): la anécdota real que cuenta la
 * familia es toda la historia (DECISIONS 402). Después, los de Profesionales (el pack consultorio) y
 * los de temporada; cada uno se dibuja solo con el OK de gasto de Sebas (--only). El estilo es el de
 * las tapas del catálogo.
 */
export const PREVIEW_STORIES: readonly PreviewStory[] = [
  {
    story: 'la-gran-travesura-de-nombre',
    variant: 'tomas',
    cast: 'tomas',
    channel: 'families',
    ages: [3, 8],
    memories: {
      moment:
        'En Navidad faltaban adornos y decoró el arbolito con las medias de toda la familia; la de papá quedó arriba, como estrella',
    },
  },
  {
    story: 'la-gran-travesura-de-nombre',
    variant: 'sofi',
    cast: 'sofi',
    channel: 'families',
    ages: [3, 8],
    age: 6,
    memories: {
      moment:
        'Un domingo dibujó con crayones un sol gigante en la pared del pasillo para que la casa estuviera más alegre',
    },
  },
  {
    story: 'mi-visita-al-dentista',
    cast: 'martina',
    channel: 'professionals',
    ages: [3, 8],
    goal: 'conocer el consultorio y los pasos de la consulta antes de ir',
  },
  {
    story: 'voy-al-medico-y-me-vacunan',
    cast: 'tomas',
    channel: 'professionals',
    ages: [3, 9],
    goal: 'anticipar una consulta y una vacuna',
  },
  {
    story: 'el-jardin-de-las-emociones',
    cast: 'sofi',
    channel: 'professionals',
    ages: [3, 9],
    goal: 'reconocer y nombrar lo que siente',
  },
  {
    story: 'esperar-mi-turno',
    cast: 'benja',
    channel: 'professionals',
    ages: [3, 7],
    goal: 'esperar su turno con calma',
  },
  { story: 'el-volcan-del-enojo', cast: 'sofi', channel: 'families', ages: [3, 5] },
  { story: 'mi-primer-dia-de-clases', cast: 'martina', channel: 'families', ages: [3, 5] },
  { story: 'hermano-mayor', cast: 'benja', channel: 'families', ages: [3, 5] },
  { story: 'la-navidad-de-nombre', cast: 'lola', channel: 'families', ages: [1, 4] },
  {
    story: 'el-rincon-de-la-calma',
    cast: 'tomas',
    channel: 'professionals',
    ages: [4, 8],
    goal: 'encontrar la calma cuando algo lo desborda',
  },
  { story: 'aventura-espacial', cast: 'tomas', channel: 'families', ages: [3, 5] },
];

/** Estilo de las tapas del catálogo (gouache editorial): las páginas se ven como la tapa. */
const PREVIEW_STYLE = 'gouache-editorial';

/** El pedido de «Primeras páginas» de un cuento: el chico del elenco, con la edad del cuento. */
export function previewCase(item: PreviewStory): PedidoCase {
  const cast = BRAND_CAST[item.cast];
  const age = Math.min(item.ages[1], Math.max(item.ages[0], item.age ?? cast.age));
  return {
    id: `primeras-${item.story}${item.variant ? `-${item.variant}` : ''}`,
    covers: `Primeras páginas de «${item.story}» con ${cast.name} (DECISIONS 405)`,
    channel: item.channel,
    story: item.story,
    style: PREVIEW_STYLE,
    name: cast.name,
    he: cast.he,
    age,
    country: 'MX',
    likes: [...cast.likes],
    ...(item.goal ? { goal: item.goal } : {}),
    ...(item.memories ? { memories: item.memories } : {}),
    sheet: { ...cast.sheet, apparentAge: `about ${String(age)} years old` },
    traits: cast.traits,
  };
}

export const PREVIEW_CASES: PedidoCase[] = PREVIEW_STORIES.map(previewCase);

/** Un pedido del golden set o de «Primeras páginas» por su id. */
export const findCase = (id: string): PedidoCase | undefined =>
  [...CASES, ...PREVIEW_CASES].find((item) => item.id === id);
