/**
 * Ilustraciones de la serie de redes «Las travesuras de Tomás y Sofía» (plan del 14 dic 2026):
 * el elenco de la marca dibujado como en los libros, para carruseles, videos y pines. Sin texto en
 * la imagen: los textos se ponen después, en el armado de cada pieza.
 *
 *   pnpm --filter @storynido/providers exec tsx scripts/generate-travesuras-redes.ts <salida/>       # estima
 *   ... <salida/> --yes [--only arbolito] [--budget 1.5]                                               # genera (cuesta)
 *
 * Credenciales: token de gcloud con la configuración "storynido". Lo ya generado en la carpeta de
 * salida no se repite. La ficha del elenco se genera primero y se pasa como referencia a cada escena,
 * junto con el retrato de Tomás del sitio, para que la familia sea la misma en todos los cuadros.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import sharp from 'sharp';

import { VERTEX_PRICES, VertexClient } from '../src/gcp/vertex';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    yes: { type: 'boolean', default: false },
    only: { type: 'string' },
    budget: { type: 'string', default: '1.5' },
  },
});
const OUT = path.resolve(positionals[0] ?? 'travesuras-redes');
const HERE = path.dirname(fileURLToPath(import.meta.url));
/** Retrato de Tomás que ya usa el sitio: la cara y la ropa de referencia. */
const TOMAS_PORTRAIT = path.resolve(
  HERE,
  '../../../apps/web/public/images/secciones/personaje.webp',
);

// Misma dirección de arte que las imágenes de marca (generate-brand-images.ts, archivo 01).
const GOUACHE = `Gouache editorial children's picture-book illustration. Opaque matte paint with visible brush texture and subtle paper grain, bold simple shapes, confident outlines only where needed, slightly imperfect hand-made edges. Limited palette of 4-5 colors chosen from: navy, coral, terracotta, mustard, mint, lavender, cream, all slightly softened like printed paint; no pure primary red, blue or yellow, no neon, no candy colors. Simple background with one or two story elements and generous empty space. Even soft daylight, flat lighting. Characters with rounded proportions (head about one quarter of the body), friendly expressive faces, small dark dot eyes without glossy highlights, natural cheeks with no perfect round blush circles.`;
const BLACKLIST = `Avoid: watercolor bleeds, soft pastel haze, glow, bloom, sparkles, glitter, magic trails, bokeh, lens flare, rim light, 3D render or Pixar look, plastic skin, hyper-detailed backgrounds, painted frames, borders, text, letters, numbers or speech bubbles, watermarks, extra fingers. NEVER draw color swatches, labels or captions anywhere in the image.`;

const TOMAS =
  'Tomás, 5 (exactly the boy in the reference portrait: curly brown hair, round red glasses, light skin with rosy cheeks, blue-and-white striped sweater, green trousers)';
const MAMA =
  "Tomás's mom, about 35 (wavy dark-brown shoulder-length hair, light-olive skin, mustard cardigan over a cream top, dark trousers)";
const PAPA =
  "Tomás's dad, about 38 (short curly brown hair like Tomás's, short neat brown beard, light skin, navy sweater, grey trousers)";
const ABUELA =
  "Tomás's grandmother, about 68 (short white hair, warm smile, small round glasses, lavender cardigan, long coral skirt)";
const CAST_NOTE =
  'Keep every character exactly as in the reference images: same faces, hair, glasses and clothes.';
const SOCK_TREE =
  'a small indoor Christmas tree decorated only with mismatched socks hung on the branches like ornaments (a red sock, a cream-and-coral striped sock, a mustard sock, a mint sock); at the very top, instead of a star, a plain grey sock with a small hole at the toe';

interface Job {
  file: string;
  aspect: '4:3' | '3:4' | '1:1';
  width: number;
  height: number;
  prompt: string;
  /** La ficha del elenco no se pasa a sí misma. */
  castSheet?: boolean;
}

const scene = (file: string, body: string): Job => ({
  file,
  aspect: '4:3',
  width: 1200,
  height: 900,
  prompt: `${GOUACHE}\nInterior picture-book page, landscape 4:3, full-bleed scene. ${body}\n${CAST_NOTE}\n${BLACKLIST}`,
});

const JOBS: Job[] = [
  {
    file: 'elenco/familia-tomas.png',
    aspect: '4:3',
    width: 1200,
    height: 900,
    castSheet: true,
    prompt: `${GOUACHE}\nCharacter lineup reference for a picture-book series. Four characters standing side by side, full body, front view, relaxed friendly poses, evenly spaced on a plain warm cream background with nothing else: ${ABUELA}; ${MAMA}; ${TOMAS}, the smallest, in the middle; ${PAPA}. Tomás must match the reference portrait exactly.\n${BLACKLIST}`,
  },
  scene(
    'arbolito/01-tapa.png',
    `${TOMAS} stands proudly next to ${SOCK_TREE}, hands on his hips, a big mischievous grin. Cozy living room with a cream wall and a mustard armchair. Tomás and the tree fill the center; plain calm wall above them.`,
  ),
  scene(
    'arbolito/02-idea.png',
    `${TOMAS} kneels next to a small bare indoor Christmas tree with only two ornaments and an empty open ornament box on the floor. He holds up one striped sock in the air with a bright "I have an idea!" face, eyebrows up, mouth open in delight.`,
  ),
  scene(
    'arbolito/03-medias.png',
    `${TOMAS} sits on the floor in front of an open laundry basket, surrounded by socks: a red sock, a cream-and-coral striped sock, a mustard sock. He holds a plain grey sock up to his face and peeks at the viewer through the small hole at its toe, laughing.`,
  ),
  scene(
    'arbolito/04-papa-busca.png',
    `Morning. ${PAPA} stands barefoot in the living room in pajamas, scratching his head, staring in surprise at ${SOCK_TREE}. Behind the sofa, ${TOMAS} peeks out with both hands over his mouth, trying not to giggle.`,
  ),
  scene(
    'arbolito/05-estrella.png',
    `${PAPA} looks up at the top of ${SOCK_TREE}; small warm string lights now glow softly on the tree and his own grey sock at the top looks like a star. His arms are still crossed but his face is softening into a smile. ${TOMAS} stands next to him, looking up at his dad, hopeful.`,
  ),
  scene(
    'arbolito/06-acuerdo.png',
    `Evening at home. ${ABUELA}, ${MAMA}, ${PAPA} and ${TOMAS} sit together on a mustard sofa in front of ${SOCK_TREE} with soft warm string lights, laughing together. Everyone is in socks; Tomás, in pajamas, sits between his parents and wiggles his toes. A navy window with a few simple stars.`,
  ),
];

const CAKE =
  'a tall round birthday cake with white whipped-cream frosting and a ring of red strawberries on top, on a cream cake stand';

// «Vos elegís el final» #1 (17 dic 2026): la torta de la abuela. Corte en 04; dos finales (a y b).
JOBS.push(
  scene(
    'torta/01-tapa.png',
    `${TOMAS} stands at a kitchen table next to ${CAKE}. He holds up one finger covered in white cream and looks straight at the viewer with a guilty, delighted grin. Warm simple kitchen, mint wall.`,
  ),
  scene(
    'torta/02-torta.png',
    `${ABUELA} proudly places the last strawberry on ${CAKE} on the kitchen table. ${TOMAS} watches from the other side of the table, chin on his hands, eyes huge, clearly dreaming about the cream.`,
  ),
  scene(
    'torta/03-dedo.png',
    `The kitchen is empty except for ${TOMAS}, standing on tiptoes on a small stool next to ${CAKE}. He has just swiped one finger along the side of the cake: a clear finger-shaped groove is visible in the white frosting. His finger is in his mouth, eyes closed with pleasure.`,
  ),
  scene(
    'torta/04-corte.png',
    `${TOMAS} freezes next to ${CAKE}, which has a visible finger-shaped groove in the side of the frosting. He looks over his shoulder toward the kitchen doorway with wide eyes. In the doorway we only see the lavender cardigan sleeve and the coral skirt of the grandmother stepping in. Suspense, playful, not scary.`,
  ),
  scene(
    'torta/05a-cuenta.png',
    `${TOMAS} points at the finger-shaped groove in the side of ${CAKE} with an honest, slightly embarrassed face. ${ABUELA} laughs warmly with one hand on her chest. Kitchen.`,
  ),
  scene(
    'torta/06a-juntos.png',
    `${ABUELA} and ${TOMAS} decorate ${CAKE} together at the kitchen table: Tomás carefully places strawberries over the side of the cake with a small spoon, the grandmother holds the bowl of strawberries and smiles. Both happy and calm.`,
  ),
  scene(
    'torta/05b-frutilla.png',
    `${TOMAS}, in a hurry, pushes one strawberry sideways into the finger-shaped groove on the side of ${CAKE} to hide it; the strawberry sits crooked in an odd spot. He glances nervously toward the doorway.`,
  ),
  scene(
    'torta/06b-descubre.png',
    `${ABUELA} bends close to ${CAKE} with one eyebrow raised, looking at a single strawberry stuck crookedly on the side of the cake. ${TOMAS} stands next to her, hands behind his back, with a sheepish "it was me" smile. Funny and tender, no anger.`,
  ),
);

const MODEL = 'gemini-3.1-flash-image';
const price = VERTEX_PRICES[MODEL] ?? { input: 2, output: 120 };
// Una imagen de 1K más el texto y hasta dos imágenes de referencia de entrada.
const unit = (1120 * price.output + 6000 * price.input) / 1_000_000;
const only = values.only?.split(',');
const todo = JOBS.filter((job) => !only || only.some((key) => job.file.includes(key))).filter(
  (job) => !existsSync(path.join(OUT, job.file)),
);
const budget = Number(values.budget);
console.log(
  `${String(todo.length)} imágenes por generar (de ${String(JOBS.length)}) · costo estimado USD ${(todo.length * unit).toFixed(2)} · tope USD ${budget.toFixed(2)}`,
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

const inline = (file: string) => ({
  inlineData: {
    mimeType: file.endsWith('.png') ? 'image/png' : 'image/webp',
    data: readFileSync(file).toString('base64'),
  },
});

let spent = 0;
for (const job of todo) {
  if (spent >= budget) {
    console.log(`Tope alcanzado (USD ${spent.toFixed(2)}): se frena.`);
    break;
  }
  const sheet = path.join(OUT, JOBS[0]?.file ?? '');
  const parts: Record<string, unknown>[] = [inline(TOMAS_PORTRAIT)];
  if (!job.castSheet && existsSync(sheet)) parts.push(inline(sheet));
  parts.push({ text: job.prompt });
  try {
    const { response, usage } = await client.generate(MODEL, parts as never, {
      responseModalities: ['IMAGE'],
      imageConfig: { aspectRatio: job.aspect, imageSize: '1K' },
    });
    const data = response.candidates?.[0]?.content?.parts?.find(
      (part) => part.inlineData,
    )?.inlineData;
    if (!data) throw new Error('sin imagen');
    const target = path.join(OUT, job.file);
    mkdirSync(path.dirname(target), { recursive: true });
    const png = await sharp(Buffer.from(data.data, 'base64'))
      .resize({ width: job.width, height: job.height, fit: 'cover' })
      .png()
      .toBuffer();
    writeFileSync(target, png);
    spent += usage.costUsdMicros / 1_000_000;
    console.log(
      `ok ${job.file} (USD ${(usage.costUsdMicros / 1_000_000).toFixed(3)}; total ${spent.toFixed(2)})`,
    );
  } catch (error) {
    console.log(`ERROR ${job.file}: ${error instanceof Error ? error.message : String(error)}`);
  }
}
console.log(`Listo. Gastado: USD ${spent.toFixed(2)}`);
