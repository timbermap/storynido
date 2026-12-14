/**
 * Genera las imágenes de marca del paquete "Rediseño de imágenes" (DECISIONS 157): heroes,
 * secciones, portadas del catálogo y muestras de estilo, con los prompts de los archivos 01 a 04.
 * Las fotos son reemplazos con IA hasta tener las reales (prompts de respaldo del archivo 02).
 *
 *   pnpm --filter @storynido/providers exec tsx scripts/generate-brand-images.ts <salida/>           # estima
 *   ... <salida/> --yes [--only slug,slug] [--budget 4]                                               # genera (cuesta)
 *
 * Credenciales: token de gcloud con la configuración "storynido" (nunca la de Timbermap). Lo ya
 * generado en la carpeta de salida no se repite.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import sharp from 'sharp';

import { TEXT_ZONE, artDirection } from '@storynido/shared';

import { VERTEX_PRICES, VertexClient } from '../src/gcp/vertex';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    yes: { type: 'boolean', default: false },
    only: { type: 'string' },
    budget: { type: 'string', default: '4' },
  },
});
const OUT = path.resolve(positionals[0] ?? 'brand-images');

// --- Dirección de arte (archivo 01) -------------------------------------------------------------
const GOUACHE = `Gouache editorial children's picture-book illustration. Opaque matte paint with visible brush texture and subtle paper grain, bold simple shapes, confident outlines only where needed, slightly imperfect hand-made edges. Limited palette of 4-5 colors chosen from: navy, coral, terracotta, mustard, mint, lavender, cream, all slightly softened like printed paint; no pure primary red, blue or yellow, no neon, no candy colors. Simple background with one or two story elements and generous empty space. Even soft daylight, flat lighting. Characters with rounded proportions (head about one quarter of the body), friendly expressive faces, small dark dot eyes without glossy highlights, natural cheeks with no perfect round blush circles.`;
const MINIMAL = `Minimal graphic children's book illustration. Flat shapes, clean even line, no texture except a very subtle paper grain, lots of white space, calm composition. Palette of 3-4 muted colors from: navy, lavender, mint, mustard, cream; no pure primaries, no large areas of saturated yellow. Clear readable facial expressions, simple neutral clothing, no busy background.`;
const BLACKLIST = `Avoid: watercolor bleeds, soft pastel haze, glow, bloom, sparkles, glitter, fireflies, magic trails, bokeh, sunset gradients, lens flare, rim light, 3D render or Pixar look, plastic skin, hyper-detailed backgrounds, torn-paper borders, painted frames, text or letters, watermarks, extra fingers. NEVER draw color swatches, palette chips, hex codes, labels or captions anywhere in the image.`;

const BG: Record<string, string> = {
  navy: 'navy blue',
  coral: 'soft coral',
  mint: 'pale mint green',
  lavender: 'pale lavender',
  mustard: 'warm mustard yellow',
  cream: 'warm cream',
  // Bebés: contraste por valor, no saturación (DECISIONS 257; antes saturado, DECISIONS 158).
  yellowSat: 'saturated sunflower yellow',
  blueSat: 'saturated deep blue',
  turquoise: 'saturated turquoise',
  redSat: 'saturated warm red',
  ochreSoft: 'soft warm ochre',
  navyMuted: 'deep muted navy',
  sageSoft: 'soft sage green',
};

// --- Elenco (archivo 01) ------------------------------------------------------------------------
const CAST = {
  tomas:
    'Tomás, 5 (curly brown hair, round red glasses, light skin with rosy cheeks, blue-and-white striped sweater, green trousers)',
  martina: 'Martina, 6 (straight dark-brown bob with bangs, freckles, olive skin, coral sweater)',
  benja: 'Benja, 4 (short black coily hair, warm dark-brown skin, mustard t-shirt, red sneakers)',
  lola: 'Lola, 2 (light-brown hair in two tiny pigtails, fair skin, ochre overalls)',
  sofi: 'Sofi, 7 (long black braids, medium-brown skin, mint dress)',
  alex: 'Alex, 10 (short wavy black hair, light-brown skin, green hoodie)',
};
// El mismo chico a distintas edades (DECISIONS 158): mismos rasgos, proporción y ropa según la edad.
const KID = {
  tomas:
    'curly brown hair, round red glasses, light skin with rosy cheeks, blue-and-white striped sweater, green trousers',
  martina: 'straight dark-brown bob with bangs, freckles, olive skin, coral sweater',
  benja: 'short black coily hair, warm dark-brown skin, mustard t-shirt, red sneakers',
  sofi: 'long black braids, medium-brown skin, mint dress',
  lola: 'light-brown hair in two tiny pigtails, fair skin, ochre mustard overalls',
  alex: 'short wavy black hair, light-brown skin, green hoodie',
};
const KID_NAME = {
  tomas: 'Tomás',
  martina: 'Martina',
  benja: 'Benja',
  sofi: 'Sofi',
  lola: 'Lola',
  alex: 'Alex',
};
const at = (name: keyof typeof KID, age: number) =>
  `${KID_NAME[name]}, ${String(age)} (${KID[name]})`;
// Por etapa: bebés saturado y simple, 6–8 historieta, 9+ novela gráfica.
const BABY = `Picture-book illustration for babies and toddlers in matte editorial gouache. Warm, softened palette: deep muted navy, terracotta, ochre mustard, sage green, dusty coral and warm cream, with one accent color per image; no pure primary red, blue or yellow, no neon, no candy colors. Contrast comes from dark against light values (navy against cream), not from saturation. Very simple shapes, a single main element on a calm, slightly textured background, a large friendly face. Hand-made edges, visible brush texture and paper grain; line work in dark warm brown only where needed, thin-to-thick and uneven, never a uniform black vector outline. Toddler proportions (big head, short limbs). Individual face: small dark eyes without glossy highlights, natural cheeks, no perfect round blush circles.`;
const READER = `Gouache editorial children's illustration with comic-book energy. Opaque matte paint with visible brush texture, limited palette of navy, coral, mustard, mint. Taller proportions (head about one fifth of the body), diagonal dynamic composition, the child in motion, humor, hand-drawn motion lines, no text or lettering of any kind. Expressive faces with character.`;
const NOVEL = `Graphic-novel illustration for pre-teen readers. Firm black ink linework with flat color fills, deep navy and terracotta palette, realistic proportions (head about one sixth of the body), cinematic low-angle framing, suspense and intrigue. Nothing cute, nothing babyish, no rounded cartoon face.`;
// 9-12, géneros nuevos (DECISIONS 319): la portada ya en el estilo recomendado de cada historia.
const NOTEBOOK = `School notebook doodle illustration for pre-teen readers: blue ballpoint pen and black felt-tip marker lines on cream lined notebook paper, loose confident sketchy strokes, cross-hatched shadows, flat highlights in two or three marker colors (coral, mint, mustard), one strip of washi tape and one sticky note as decoration. Hand-drawn look, never a polished painting. Realistic pre-teen proportions (head about one sixth of the body), nothing cute or babyish.`;
const MANGA = `Manga-inspired illustration for pre-teen readers: clean expressive ink linework with tapered strokes, cel shading with subtle screentone dot textures, large but natural expressive eyes, bright clean colors and a dynamic pose. Original character design that resembles no existing anime or manga character. One single image: no panels, no speech bubbles, no Japanese text.`;
const GENERIC =
  'a child with short warm chestnut-brown hair (clearly a child, never grey or ash hair) and a plain t-shirt';

interface Job {
  file: string;
  aspect: '1:1' | '3:4' | '4:3';
  size: '1K' | '2K';
  /** Tamaño final (webp). */
  width: number;
  height: number;
  prompt: string;
  /** Archivos ya generados que se pasan como referencia (misma ilustración impresa, mismo elenco). */
  references?: string[];
}

const cover = (
  file: string,
  style: string,
  color: string,
  scene: string,
  generic = false,
): Job => ({
  file: `samples/${file}.webp`,
  aspect: '3:4',
  size: '1K',
  width: 1200,
  height: 1600,
  prompt: `${style}\nPicture-book cover illustration, portrait 3:4. Leave the top third as a plain flat area of ${BG[color]} with no elements (space for the title). ${scene}\nThe character fills 40-60% of the cover, looking at the viewer.${generic ? ' The character is generic, resembling nobody in particular.' : ''}\n${BLACKLIST}`,
});

/** Portada con el tercio superior como fondo continuo y suave (sin franja lisa de borde recto). */
const softCover = (file: string, color: string, scene: string): Job => ({
  ...cover(file, GOUACHE, color, scene),
  prompt: `${GOUACHE}\nPicture-book cover illustration, portrait 3:4. The top third is a calm, continuous soft ${BG[color]} background painted in the same gouache brush texture, with no objects in it (space for the title); it blends naturally into the scene below, with no hard edge, no flat band, no frame and no horizontal dividing line. ${scene}\nThe character fills 40-60% of the cover, looking at the viewer.\n${BLACKLIST}`,
});

const PHOTO = (body: string) =>
  `Candid real photograph, natural light, fine film grain, honest imperfect framing, off-center. ${body} No glow, no studio-perfect lighting, no text overlays.`;

const SCENE = `${CAST.tomas.replace('Tomás, 5', 'Tomás, 5')} sits under a tree reading a book, with a small fox curled up next to him. A few flowers in the grass. Landscape composition, character on the left third.`;
/**
 * Muestra del selector de estilos con la MISMA dirección de arte que los libros (DECISIONS 265):
 * técnica del estilo, paleta suavizada y candado de estilo. Antes cada muestra tenía su propia
 * frase y no se parecía a lo que después salía en el libro (gouache más fuerte, clásico en sepia).
 */
const style = (file: string, line: string): Job => ({
  file: `styles/${file}.webp`,
  aspect: '4:3',
  size: '1K',
  width: 800,
  height: 600,
  prompt: `Art style: ${line}\n${SCENE}\n${artDirection({
    age: 5,
    channel: 'families',
    palette: 'nature',
    style: file,
    stylePrompt: line,
    coloring: file === 'para-colorear',
  }).replace(TEXT_ZONE, '')}\nNo text, no letters, no swatches, no glow, no sparkles.`,
});

const JOBS: Job[] = [
  // ---- Ilustraciones base --------------------------------------------------------------------
  {
    file: 'secciones/personaje.webp',
    aspect: '1:1',
    size: '1K',
    width: 900,
    height: 900,
    prompt: `${GOUACHE}\nCharacter portrait of ${CAST.tomas}. Chest-up, three-quarter view, waving with a big natural smile, looking at the viewer. Plain cream background.\n${BLACKLIST}`,
  },
  {
    file: 'secciones/pagina-cohete.webp',
    aspect: '4:3',
    size: '1K',
    width: 1200,
    height: 900,
    prompt: `${GOUACHE}\nInterior picture-book page, landscape. ${CAST.tomas} flies a cardboard rocket with a painted number 5 over soft green hills at night. A big pale moon, one small house with a lit window, three simple stars. Navy sky, mustard and coral accents.\n${BLACKLIST}`,
  },
  {
    file: 'heroes/familias-pagina.webp',
    aspect: '3:4',
    size: '1K',
    width: 1200,
    height: 1500,
    prompt: `${GOUACHE}\nFull-page picture-book illustration, portrait. ${CAST.martina} stands proudly on top of a round green hill with her arms wide open, shouting with joy. Warm sand-colored sky, two simple cream clouds, a small kite far away. Lots of empty sky above her.\n${BLACKLIST}`,
  },
  {
    file: 'heroes/kit-base.webp',
    aspect: '3:4',
    size: '1K',
    width: 900,
    height: 1200,
    prompt: `${GOUACHE}\n${CAST.benja} wearing a coral party hat, holding a round birthday cake with 4 candles and grinning. A few flat confetti shapes in coral, mustard and mint around him. Plain cream background, centered, lots of space around.\n${BLACKLIST}`,
  },
  {
    file: 'heroes/pro-pagina.webp',
    aspect: '4:3',
    size: '1K',
    width: 1200,
    height: 900,
    prompt: `${MINIMAL}\nInterior page, landscape. A calm child with short neutral brown hair and a plain green t-shirt sits on a simple bed, looking up at a small grey rain cloud floating above their head; the child's hand reaches toward it. One window, one small plant. Lots of white space. Gentle, calm expression.\n${BLACKLIST}`,
  },
  // ---- Fotos (respaldo con IA hasta tener las reales) -----------------------------------------
  {
    file: 'heroes/home-transformacion.webp',
    aspect: '4:3',
    size: '2K',
    width: 1600,
    height: 1200,
    references: ['secciones/pagina-cohete.webp'],
    prompt: PHOTO(
      `35mm, f/2.8, Kodak Portra 400 tones. Light oak kitchen table, morning window light from the left, a coffee mug and crumbs. On the left a slightly bent real polaroid of a laughing 5-year-old boy with curly brown hair and round red glasses, pen note "Tomás, 5 años" on the border. On the right an open hardcover picture book, slightly worn, pages curving into the spine with real paper thickness and a soft gutter shadow; the right page shows the printed gouache illustration from the reference image (a boy in a cardboard rocket at night), following the page curve. No knitted blanket.`,
    ),
  },
  {
    file: 'heroes/familias-foto.webp',
    aspect: '1:1',
    size: '1K',
    width: 600,
    height: 600,
    prompt: PHOTO(
      `50mm. A 6-year-old girl with a straight dark-brown bob with bangs, freckles and a coral sweater, laughing and pointing to the side with her whole arm, mid-moment. Plain light wall background, slightly off-center. Natural skin texture, flyaway hairs, no retouching.`,
    ),
  },
  {
    file: 'secciones/foto-real.webp',
    aspect: '1:1',
    size: '1K',
    width: 900,
    height: 900,
    prompt: PHOTO(
      `50mm. A 5-year-old boy with curly brown hair, rosy cheeks and round red glasses, wearing a blue-and-white striped sweater, laughing at the camera, mid-moment, plain light wall background. Natural skin texture, flyaway hairs, no retouching.`,
    ),
  },
  ...(
    [
      [
        'kit-invitacion',
        'a printed birthday invitation card with "¡Estás invitado!" and a date, tied with coral ribbon',
      ],
      [
        'kit-cuento',
        'a stack of 6 identical mini picture books tied with coral ribbon and kraft paper name tags (Lucía, Mateo, Sofi)',
      ],
      ['kit-stickers', 'a sheet of round stickers with two or three peeled off'],
      ['kit-separadores', 'two printed bookmarks with tassels'],
    ] as const
  ).map(([file, piece]): Job => ({
    file: `heroes/${file}.webp`,
    aspect: '3:4',
    size: '1K',
    width: 900,
    height: 1200,
    references: ['heroes/kit-base.webp'],
    prompt: `Top-down real product photograph, plain warm white table, soft even daylight, fine grain, crisp real paper texture with slight curl and a soft shadow. ${piece}. Every printed piece shows the same flat gouache illustration of a smiling boy with black coily hair in a party hat holding a cake, as in the reference image. Scissors or a ribbon spool partly in frame. No balloons wall, no glitter, no bokeh, no text other than what is described.`,
  })),
  {
    file: 'heroes/pro-mesa.webp',
    aspect: '4:3',
    size: '2K',
    width: 1600,
    height: 1200,
    references: ['heroes/pro-pagina.webp'],
    prompt: `Overhead real photograph of a therapist's desk, light wood with some wear, soft natural light, fine grain, calm mood. An adult woman's hands with a simple ring and short natural nails hold open a children's picture book showing the minimal flat illustration from the reference image (a calm child with a small grey rain cloud above their head). Beside it a tablet with a simple list app, sticky notes, a mug of tea, colored pencils. No children or children's faces anywhere in the frame. Off-center framing, nothing staged-perfect. No text overlays.`,
  },
  // ---- Portadas Familias (Gouache editorial; archivo 03) --------------------------------------
  cover(
    'te-quiero-siempre',
    BABY,
    'ochreSoft',
    `${at('lola', 2)} hugs the neck of an adult seen from behind (only shoulders, arms and hair visible), cheek on the shoulder, eyes closed, smiling. Three small terracotta hearts.`,
  ),
  cover(
    'buenas-noches',
    BABY,
    'navyMuted',
    `${at('lola', 2)} in cream pajamas with navy stripes yawning, holding a terracotta bunny. One big pale ochre moon behind. No soft glow.`,
  ),
  cover(
    'amigos-de-la-selva',
    BABY,
    'sageSoft',
    `${at('lola', 2)} laughing in front of an enormous toucan with a big orange beak. Two huge sage and deep-green leaves.`,
  ),
  cover(
    'aventura-espacial',
    GOUACHE,
    'navy',
    `${CAST.tomas} sits in a cardboard rocket with a painted number 5, flying up past one ringed mustard planet and three simple stars.`,
  ),
  cover(
    'valle-de-los-dinosaurios',
    GOUACHE,
    'mint',
    `${at('benja', 5)} sits on the back of a friendly long-necked green dinosaur that turns its head to look at him. A small volcano shape far away, two big ferns.`,
  ),
  cover(
    'reino-encantado',
    GOUACHE,
    'lavender',
    `${at('martina', 5)} wears a small mustard crown and holds a paintbrush; behind her a simple castle that is grey on the left and full of color on the right where she painted it.`,
  ),
  cover(
    'secreto-del-fondo-del-mar',
    GOUACHE,
    'mint',
    `${at('sofi', 5)} swims underwater inside a clear round bubble helmet next to a big friendly sea turtle. Two coral plants and a small treasure chest. Muted teal-blue water and soft terracotta, no bright orange. Full-bleed illustration that fills the whole canvas edge to edge: no inset panel, margin, border or frame.`,
  ),
  cover(
    'superheroe-por-un-dia',
    GOUACHE,
    'ochreSoft',
    `${at('benja', 5)} in a dusty coral cape and a navy eye mask stands on a rooftop with fists on hips, a small cat on the chimney looking at him admiringly. Two simple houses below. Full-bleed illustration that fills the whole canvas edge to edge: no inset panel, margin, border or frame.`,
  ),
  cover(
    'la-gran-carrera',
    GOUACHE,
    'coral',
    `${CAST.tomas} drives a small coral go-kart with the number 5, leaning forward and laughing, a checkered flag waving at the side, two simple cones on a curving track.`,
  ),
  cover(
    'hermano-mayor',
    GOUACHE,
    'cream',
    `${at('benja', 5)} sits on a sofa very carefully holding a baby wrapped in a mint blanket, looking at the viewer proudly.`,
  ),
  cover(
    'mi-primer-dia-de-clases',
    GOUACHE,
    'mustard',
    `${at('martina', 5)} with a big terracotta backpack stands at an open school door holding the strap with both hands, a little nervous but smiling; inside, a glimpse of a colorful classroom.`,
  ),
  cover(
    'gol-de-campeon',
    READER,
    'mint',
    `${at('benja', 8)} in a navy jersey with the number 10 kicks a ball diagonally, the ball leaving the frame with speed lines; two teammates celebrating behind. No magic trail.`,
  ),
  cover(
    'las-tardes-con-los-abuelos',
    READER,
    'coral',
    `${at('martina', 8)} cooking with her grandmother (grey bun, cardigan) and grandfather (glasses, sweater), all three laughing with flour on their hands; a cloud of flour drawn like in a comic.`,
  ),
  // «El día que…» (DECISIONS 402): la travesura graciosa en casa, sin peligro, con el tercio de arriba libre.
  cover(
    'la-gran-travesura-de-nombre',
    READER,
    'coral',
    `${at('sofi', 6)} proudly holds a fat yellow crayon in front of a hallway wall where she has drawn a giant smiling sun; her mother (warm brown hair in a bun, cardigan) peeks around the corner with raised eyebrows and a held-back smile. Funny and warm, nothing broken or dangerous. No lettering.`,
  ),
  cover(
    'un-lunes-al-reves',
    READER,
    'mustard',
    `${at('alex', 8)} upside down with a cereal bowl, the cereal floating upward; behind, the family dog walking a person on a leash. Funny, absurd, energetic. No lettering.`,
  ),
  cover(
    'el-misterio-del-faro',
    NOVEL,
    'navy',
    `${at('alex', 11)} seen from behind and below, with a flashlight and a notebook on dark rocks, looking at a tall lighthouse whose light is off; the flashlight beam is a flat shape.`,
  ),
  cover(
    'la-navidad-de-nombre',
    BABY,
    'cream',
    `${at('lola', 2)} in a terracotta knitted hat looks up at a big deep-green fir tree with three round ornaments and one ochre star on top. No snow, no glow.`,
  ),
  cover(
    'cuando-naciste',
    BABY,
    'sageSoft',
    `A newborn baby with light-brown wisps of hair and fair skin (Lola as a newborn), wrapped snugly in an ochre blanket, eyes wide open, held by two adult hands seen from below (hands only, no faces). Large friendly baby face in the upper half.`,
  ),
  cover(
    'los-mejores-del-mundo',
    BABY,
    'ochreSoft',
    `${at('lola', 2)} sits on the shoulders of a tall adult seen from behind (only back, arms and hair, no face), both arms raised high in joy, holding a big terracotta heart.`,
  ),
  cover(
    'chau-panal',
    BABY,
    'navyMuted',
    `${at('lola', 2)} stands proudly in an ochre t-shirt and sage trousers next to a small terracotta potty with the lid down, one arm raised high, waving goodbye to a folded white diaper on the floor. Big smile.`,
  ),
  cover(
    'el-volcan-del-enojo',
    GOUACHE,
    'ochreSoft',
    `${at('sofi', 5)} stands with fists clenched and slightly flushed puffed cheeks, taking a deep breath; beside her a small friendly volcano as tall as she is, letting out one puff of soft terracotta smoke. Thin hand-made brown outlines, no thick black outline, no round blush circles, no fire glow.`,
  ),
  cover(
    'el-diente-que-se-cayo',
    READER,
    'lavender',
    `${at('sofi', 7)} laughs wide showing a missing front tooth and holds up a tiny tooth between two fingers; a small friendly mouse with a tiny crown peeks from a slipper at the bottom corner. Comic energy.`,
  ),
  cover(
    'el-club-de-detectives',
    READER,
    'mint',
    `${at('tomas', 8)} crouches with a big magnifying glass over a trail of flat paw prints and cookie crumbs, a notebook under his arm; a shaggy dog peeks from behind a tree at the right. Funny and energetic, no lettering.`,
  ),
  cover(
    'dentro-del-videojuego',
    NOVEL,
    'navy',
    `${at('alex', 11)} seen from the side, stepping through a glowing flat doorway made of square pixel blocks into a blocky pixelated landscape; the controller dangles from one hand. No text, no UI, no numbers.`,
  ),
  cover(
    'el-diario-de-nombre',
    NOTEBOOK,
    'cream',
    `${at('sofi', 11)} in a mint hoodie sits cross-legged on her bed writing in a spiral notebook, a guitar leaning on the wall behind her and a few doodled stars and arrows around her like notebook sketches; she glances up at the viewer with a half smile. The notebook pages are blank: no writing, no letters, no numbers.`,
  ),
  cover(
    'la-academia-de-dragones',
    MANGA,
    'coral',
    `${at('martina', 11)} in a simple brown flight jacket stands on a stone ledge of a mountain academy, holding out her open hand to a small stubborn dragon the size of a cat (mint scales, tiny wings) perched on a rock, which turns its head away with a little puff of smoke; distant stone towers below the top third. No text.`,
  ),
  cover(
    'feliz-cumpleanos',
    GOUACHE,
    'coral',
    `${at('martina', 5)} in a mustard party hat leans over a round cake with a few small candles, cheeks puffed to blow them out, a big flat balloon beside her. Flat confetti shapes.`,
  ),
  // ---- Profesionales: historias nuevas (auditoría de mercado) ---------------------------------
  cover(
    'el-rincon-de-la-calma',
    MINIMAL,
    'lavender',
    `${GENERIC} sits cross-legged on a round cushion in a cozy corner with a small lamp and a potted plant, eyes closed, both hands resting on the belly. Calm and quiet. Full-bleed illustration that fills the whole canvas edge to edge: do not draw a book, card, page, frame, border or mockup inside the image.`,
    true,
  ),
  cover(
    'respiro-como-un-globo',
    MINIMAL,
    'mint',
    `${GENERIC} with cheeks slightly puffed holds a big flat blue balloon in front of the belly, breathing out gently with a soft smile.`,
    true,
  ),
  cover(
    'mi-termometro-verde-amarillo-rojo',
    MINIMAL,
    'cream',
    `${GENERIC} stands beside a tall flat thermometer drawn with three zones in green, yellow and red, pointing at the green zone and smiling. No numbers or letters. Full-bleed illustration that fills the whole canvas edge to edge: do not draw a book, card, page, frame, border or mockup inside the image.`,
    true,
  ),
  cover(
    'cuando-todo-es-demasiado-ruido',
    MINIMAL,
    'mustard',
    `${GENERIC} wearing big headphones with a calm expression, surrounded by a few gentle flat wave-shaped sound lines, in a plain room.`,
    true,
  ),
  cover(
    'cuando-cambia-el-plan',
    MINIMAL,
    'cream',
    `${GENERIC} looks at a simple flat picture-card board where one picture card (a sun) is being swapped for another (a rain cloud) by a hand; calm and curious. No text.`,
    true,
  ),
  cover(
    'voy-al-supermercado',
    MINIMAL,
    'mint',
    `${GENERIC} pushes a small shopping cart with a few simple fruits through a simple store aisle with shelves, calm and proud. No text or prices.`,
    true,
  ),
  cover(
    'los-ruidos-fuertes',
    MINIMAL,
    'lavender',
    `${GENERIC} wearing big yellow ear defenders stands calmly at a distance while a flat fire truck passes in the background. No text.`,
    true,
  ),
  cover(
    'mi-rutina-de-la-manana',
    MINIMAL,
    'cream',
    `${GENERIC} at a bathroom sink brushing teeth, next to a flat picture sequence on the wall (a bed, a toothbrush, a breakfast bowl) without any text.`,
    true,
  ),
  cover(
    'las-letras-de-mi-nombre',
    MINIMAL,
    'ochreSoft',
    `${GENERIC} holds four big flat building blocks in muted navy, sage, ochre and lavender, each with a different simple shape on it (no readable letters), lined up like the letters of a name, proud smile.`,
    true,
  ),
  cover(
    'el-sonido-escondido',
    MINIMAL,
    'mint',
    `${GENERIC} with a hand cupped behind the ear, listening carefully, small round flat shapes floating around as if hidden sounds, curious smile. Full-bleed illustration that fills the whole canvas edge to edge: do not draw a book, card, page, frame, border or mockup inside the image.`,
    true,
  ),
  cover(
    'detective-de-palabras',
    MINIMAL,
    'lavender',
    `${GENERIC} holds a magnifying glass over a big open book, a few empty flat speech-bubble shapes floating above, curious expression. No text. Full-bleed illustration that fills the whole canvas edge to edge: do not draw a book, card, page, frame, border or mockup inside the image.`,
    true,
  ),
  cover(
    'hoy-estoy-triste',
    MINIMAL,
    'cream',
    `${GENERIC} sits under a small grey rain cloud hugging a soft plush toy, a gentle kind expression, a calm adult hand resting on their shoulder (no face visible).`,
    true,
  ),
  cover(
    'lo-que-siento-en-el-cuerpo',
    MINIMAL,
    'coral',
    `${GENERIC} stands with one hand on the chest; flat shapes show a small glowing heart and a small knot in the tummy as simple symbols on the body. Friendly and calm.`,
    true,
  ),
  cover(
    'me-equivoque-y-no-pasa-nada',
    MINIMAL,
    'mint',
    `${GENERIC} looks at a wobbly tower of blocks that has fallen on the floor, shrugging with a small smile, one hand picking up a block to try again.`,
    true,
  ),
  cover(
    'esperar-mi-turno',
    MINIMAL,
    'mustard',
    `${GENERIC} waits in line behind another child (seen from behind) at a playground slide, patient posture, hands behind the back, calm smile.`,
    true,
  ),
  cover(
    'voy-al-medico-y-me-vacunan',
    MINIMAL,
    'lavender',
    `${GENERIC} sits on a doctor's exam table smiling, a friendly doctor (kind eyes, no mask) shows a small round sticker; a simple clean room, calm mood.`,
    true,
  ),
  cover(
    'hermano-mayor-pro',
    MINIMAL,
    'lavender',
    `${GENERIC} sits on a simple sofa holding a small wrapped baby carefully in both arms, looking down gently. Calm, tender, minimal graphic style. Full-bleed illustration that fills the whole canvas edge to edge: do not draw a book, card, page, frame, border or mockup inside the image.`,
    true,
  ),
  cover(
    'chau-panal-pro',
    MINIMAL,
    'mint',
    `${GENERIC} stands in a yellow t-shirt and simple trousers beside a small closed potty, one arm raised proudly, a folded diaper on the floor. Clothed, calm, minimal graphic style. Full-bleed illustration that fills the whole canvas edge to edge: do not draw a book, card, page, frame, border or mockup inside the image.`,
    true,
  ),
  // ---- Celebraciones -------------------------------------------------------------------------
  cover(
    'el-cumpleanos-mas-magico',
    GOUACHE,
    'coral',
    `${CAST.tomas} in a mustard party hat blows out candles on a round cake, cheeks puffed, while three friends around the table hold the same small booklet. Flat confetti shapes.`,
  ),
  cover(
    'unicornio-del-arcoiris',
    GOUACHE,
    'lavender',
    `${CAST.sofi} rides a friendly white unicorn with a short simple rainbow mane (flat stripes, no shine) over two round hills.`,
  ),
  // Ocasiones (primera comunión y graduación): respeto religioso, sin figuras sagradas ni efectos.
  cover(
    'mi-primera-comunion',
    GOUACHE,
    'cream',
    `Martina, 8 (straight dark-brown bob with bangs, freckles, olive skin) wears a simple white First Communion dress and holds a small white candle and a simple rosary in her hands, smiling calmly. Behind her, a simple small church exterior with a plain wooden door, and her family (a grandmother, her parents) standing close by. Warm natural daylight. No religious figures of any kind, no Jesus, no Virgin Mary, no saints, no angels, no halos, no rays of light, no glow, no host, no chalice.`,
  ),
  // Sin franja lisa arriba: cielo suave y continuo que se funde con la escena (revisión de portada).
  {
    ...cover(
      'mi-graduacion',
      GOUACHE,
      'mint',
      `Benja, 6 (short black coily hair, warm dark-brown skin, red sneakers) wears a tiny navy graduation gown and cap and holds a rolled diploma tied with a coral ribbon, beaming. Around him in a simple school patio, two classmates in small gowns cheer, and a few flat balloons float. Blank diploma with no writing.`,
    ),
    prompt: `${GOUACHE}\nPicture-book cover illustration, portrait 3:4. The top third is a calm, continuous soft pale-mint sky painted in the same gouache brush texture, with no objects in it (space for the title); it blends naturally into the scene below, with no hard edge, no flat band, no frame and no horizontal dividing line. Benja, 6 (short black coily hair, warm dark-brown skin, red sneakers) wears a tiny navy graduation gown and cap and holds a rolled diploma tied with a coral ribbon, beaming. Around him in a simple school patio, two classmates in small gowns cheer, and a few flat balloons float in the lower part of the sky. Blank diploma with no writing.\nThe character fills 40-60% of the cover, looking at the viewer.\n${BLACKLIST}`,
  },
  softCover(
    'el-bosque-encantado',
    'mint',
    `${at('martina', 6)} wears a pointy purple wizard hat that is a little too big and holds a simple wooden wand, smiling, in a friendly enchanted forest with rounded trees and mushrooms; two tiny friendly fairies with simple wings flutter nearby. Daylight, no glow, no sparkles, nothing dark or scary.`,
  ),
  softCover(
    'el-tesoro-de-la-isla',
    'mint',
    `${at('tomas', 6)} as a friendly pirate in a simple pirate hat and striped shirt, holding an unrolled treasure map with a red X, standing on the sandy beach of a small island with a palm tree. The whole background is continuous gouache sea and sky: a soft pale sky in the top third fading into calm blue-green sea behind the island that reaches both side edges of the cover, with no white or empty areas. A small wooden ship with a plain sail floats on the water behind him. No weapons, no swords, no skulls, no text.`,
  ),
  softCover(
    'mi-primer-anito',
    'cream',
    `Lola, 1 (light-brown hair in two tiny pigtails, fair skin, yellow overalls), a one-year-old toddler sitting in a high chair, delighted, in front of a small round cake with a single candle; a few flat balloons and her smiling family (mother, father, grandmother) gathered around. Toddler proportions.`,
  ),
  softCover(
    'mi-bautizo',
    'cream',
    `Lola as a baby (light-brown hair, fair skin) in a simple white christening gown, held in her mother's arms next to her father, with her godmother and godfather beside them, smiling, outside a simple small church with a plain wooden door. Warm natural daylight. No religious figures of any kind, no Jesus, no Virgin Mary, no saints, no angels, no halos, no rays of light, no glow, no water.`,
  ),
  // ---- Profesionales (Minimalismo gráfico, chico genérico) -------------------------------------
  cover(
    'las-letras-que-bailan',
    MINIMAL,
    'cream',
    `${GENERIC} in a yellow t-shirt laughs while five big flat letters (A, M, S, O, L) jump out of an open book around them.`,
    true,
  ),
  cover(
    'el-jardin-de-las-emociones',
    MINIMAL,
    'mint',
    `${GENERIC} kneels in a simple garden where five flowers each have a different simple face (happy, sad, angry, scared, calm); the child touches the calm one. Soft sage and pale ochre ground, no saturated yellow field. Full-bleed illustration that fills the whole canvas edge to edge: do not draw a book, card, page, frame, border or mockup inside the image.`,
    true,
  ),
  cover(
    'un-pasito-mas',
    MINIMAL,
    'lavender',
    `${GENERIC} climbs a simple stepped hill, one foot on the next step, while an adult hand reaches from the side to help. A small flag at the top.`,
    true,
  ),
  cover(
    'mi-visita-al-dentista',
    MINIMAL,
    'mint',
    `${GENERIC} sits in a simple dental chair, smiling with a hand mirror, while a friendly dentist (mask down, kind eyes) shows a toothbrush. Very simple clean room. Full-bleed illustration that fills the whole canvas edge to edge: do not draw a book, card, page, frame, border or mockup inside the image.`,
    true,
  ),
  cover(
    'mi-primer-dia-de-clases-pro',
    MINIMAL,
    'cream',
    `${GENERIC} with a backpack stands at a school door, a little nervous but smiling; minimal graphic style.`,
    true,
  ),
  // ---- Muestras de estilo (archivo 04) --------------------------------------------------------
  style(
    'gouache-editorial',
    'traditional editorial gouache: matte pigment, irregular brush strokes, opaque layers, controlled palette, individual slightly angular faces',
  ),
  style(
    'collage-papel',
    'cut-paper collage: clean cut-out contours, layered textured paper, visible paper fibers, very subtle shadows between layers, faces detailed enough to resemble the child',
  ),
  style(
    'minimalismo-grafico',
    'contemporary graphic minimalism: expressive silhouettes, simple backgrounds, a few colors, clear composition that reads as a thumbnail, distinctive faces true to the photo',
  ),
  style(
    'cuento-clasico',
    'classic narrative editorial illustration, ink line and opaque paint with moderate texture, believable gestures, warm vintage tones',
  ),
  style(
    'novela-grafica',
    'bold contemporary graphic novel art for middle-grade readers, thick confident black ink outlines, spotted solid blacks, flat color fields with hard-edged cel shadows, slightly stylized proportions, dynamic camera angles, clearly a comic-book look rather than a painted storybook, one single full-page image without panels or speech bubbles',
  ),
  style('cuaderno', NOTEBOOK),
  style('manga', MANGA),
  style(
    'lapices-de-colores',
    'colored pencil drawing, imperfect human lines, visible strokes, paper grain and deliberately incomplete coloring',
  ),
  style('acuarela', 'soft watercolor children book illustration, gentle textures, pastel palette'),
  style(
    'cartoon-3d',
    '3D animated feature film style: rendered stylized characters with rounded proportions, soft global illumination, smooth materials, cinematic depth of field and warm, natural colors; not a flat drawing, not watercolor. Original character design only, nothing that resembles a known studio character',
  ),
  style(
    'para-colorear',
    'black and white coloring book line art for children, clean bold uniform outlines, no shading, no gray, no color fills, large simple shapes with wide areas to color, plain white background',
  ),
];

const MODEL = 'gemini-3.1-flash-image';
const price = VERTEX_PRICES[MODEL] ?? { input: 2, output: 120 };
const unit = (size: '1K' | '2K') =>
  ((size === '2K' ? 1680 : 1120) * price.output + 2600 * price.input) / 1_000_000;
const only = values.only?.split(',');
const todo = JOBS.filter((job) => !only || only.some((key) => job.file.includes(key))).filter(
  (job) => !existsSync(path.join(OUT, job.file)),
);
const estimate = todo.reduce((sum, job) => sum + unit(job.size), 0);
const budget = Number(values.budget);
console.log(
  `${String(todo.length)} imágenes por generar (de ${String(JOBS.length)}) · costo estimado USD ${estimate.toFixed(2)} · tope USD ${budget.toFixed(2)}`,
);
if (!values.yes) {
  console.log('Sin --yes no se genera nada.');
  process.exit(0);
}

const token = execFileSync('gcloud', ['auth', 'print-access-token'], {
  env: { ...process.env, CLOUDSDK_ACTIVE_CONFIG_NAME: 'storynido' },
})
  .toString()
  .trim();
const client = new VertexClient({
  projectId: 'storynido-staging',
  models: () => ({ text: 'gemini-3.5-flash', image: MODEL }),
  getAccessToken: () => Promise.resolve(token),
});

let spent = 0;
for (const job of todo) {
  if (spent >= budget) {
    console.log(`Tope alcanzado (USD ${spent.toFixed(2)}): se frena.`);
    break;
  }
  const parts: Record<string, unknown>[] = (job.references ?? [])
    .filter((ref) => existsSync(path.join(OUT, ref)))
    .map((ref) => ({
      inlineData: {
        mimeType: 'image/webp',
        data: readFileSync(path.join(OUT, ref)).toString('base64'),
      },
    }));
  parts.push({ text: job.prompt });
  try {
    const { response, usage } = await client.generate(MODEL, parts as never, {
      responseModalities: ['IMAGE'],
      imageConfig: { aspectRatio: job.aspect, imageSize: job.size },
    });
    const inline = response.candidates?.[0]?.content?.parts?.find(
      (part) => part.inlineData,
    )?.inlineData;
    if (!inline) throw new Error('sin imagen');
    const target = path.join(OUT, job.file);
    mkdirSync(path.dirname(target), { recursive: true });
    const webp = await sharp(Buffer.from(inline.data, 'base64'))
      .resize({ width: job.width, height: job.height, fit: 'cover' })
      .webp({ quality: 86 })
      .toBuffer();
    writeFileSync(target, webp);
    spent += usage.costUsdMicros / 1_000_000;
    console.log(
      `ok ${job.file} (USD ${(usage.costUsdMicros / 1_000_000).toFixed(3)}; total ${spent.toFixed(2)})`,
    );
  } catch (error) {
    console.log(`ERROR ${job.file}: ${error instanceof Error ? error.message : String(error)}`);
  }
}
console.log(`Listo. Gastado: USD ${spent.toFixed(2)}`);
