/**
 * Piezas de redes «su foto → su tapa» (pedido de Sebas, 18 dic 2026): una foto SIMULADA de un chico
 * inventado (nunca fotos reales) y, al lado, la tapa de su cuento de travesuras dibujada a partir de
 * esa foto. Tres edades. Las tapas van sin texto: el título se compone después con la tipografía de
 * la marca.
 *
 *   pnpm --filter @storynido/providers exec tsx scripts/generate-tapas-redes.ts <salida/>        # estima
 *   ... <salida/> --yes [--only mia] [--budget 1]                                                  # genera (cuesta)
 *
 * Primero genera la foto y después la tapa usando esa foto de referencia.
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
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(positionals[0] ?? 'tapas-redes');

// Misma dirección de arte que las imágenes de marca (generate-brand-images.ts, archivo 01).
const GOUACHE = `Gouache editorial children's picture-book illustration. Opaque matte paint with visible brush texture and subtle paper grain, bold simple shapes, confident outlines only where needed, slightly imperfect hand-made edges. Limited palette of 4-5 colors chosen from: navy, coral, terracotta, mustard, mint, lavender, cream, all slightly softened like printed paint; no pure primary red, blue or yellow, no neon, no candy colors. Simple background with one or two story elements and generous empty space. Even soft daylight, flat lighting. Characters with rounded proportions (head about one quarter of the body), friendly expressive faces, small dark dot eyes without glossy highlights, natural cheeks with no perfect round blush circles.`;
const BLACKLIST = `Avoid: watercolor bleeds, soft pastel haze, glow, bloom, sparkles, glitter, magic trails, bokeh, lens flare, rim light, 3D render or Pixar look, plastic skin, hyper-detailed backgrounds, painted frames, borders, text, letters, numbers or speech bubbles, watermarks, extra fingers. NEVER draw color swatches, labels or captions anywhere in the image.`;

interface Job {
  file: string;
  prompt: string;
  aspect: '3:4';
  width: number;
  height: number;
  ref?: string;
}

const PHOTO = `A real, unedited smartphone snapshot taken quickly by a parent, the kind of ordinary photo found in any family camera roll: auto exposure, slight motion softness, a bit of digital noise, imperfect off-center framing, real everyday mess in the background, uneven real-world light. Not a portrait session, not studio, no bokeh-perfect background, no professional color grading, no glossy or airbrushed skin, natural skin texture and flyaway hairs. The child's face is fully visible and looks toward the camera with a natural spontaneous expression. Fictional child, not any real person. No text, no watermark, no filters.`;
const COVER = (who: string, scene: string) =>
  `Use the attached photo ONLY as the likeness of the child: same face shape, skin tone, hair color and hairstyle, recognizable at a glance, drawn in the style below (not photographic). Children's book FRONT COVER illustration, portrait format. ${GOUACHE} ${who} ${scene} Keep the TOP 35% of the image a calm, simple, uncluttered background area (plain wall or sky) with no faces or important objects, reserved for the title that will be added later. The child is the clear hero, large, centered in the lower two thirds, face clearly visible and not covered. Funny, mischievous and warm: laughing WITH the child, never scary, no danger, no injuries. ${BLACKLIST}`;

const JOBS: Job[] = [];
const kid = (key: string, photoWho: string, coverWho: string, scene: string) =>
  JOBS.push(
    { file: `${key}/foto.png`, prompt: `${PHOTO} ${photoWho}`, aspect: '3:4', width: 900, height: 1200 },
    { file: `${key}/tapa.png`, prompt: COVER(coverWho, scene), aspect: '3:4', width: 900, height: 1200, ref: `${key}/foto.png` },
  );

kid(
  'mia-2a3',
  'Setting: outdoors in a city playground on a sunny afternoon, hard sunlight with strong shadows, sitting at the bottom of a plastic slide, a bit of sand on her knees, other playground equipment and a fence behind. A 2-and-a-half-year-old girl with dark brown curly hair in two small puffs, light olive-tan skin (light, warm), wearing a mustard yellow t-shirt, squinting slightly in the sun with a big grin.',
  'Mía, a 2-and-a-half-year-old girl with LIGHT olive-tan skin exactly as light as in the photo (do not darken it), in a mustard t-shirt-style swimsuit,',
  'sits in a bathtub that is overflowing with a gigantic mountain of white bath foam spilling onto the floor; she holds a rubber duck high like a trophy and laughs proudly, foam on her nose and a little foam crown on her head. A few foam clouds float around.',
);
kid(
  'benja-4a6',
  'Setting: at the family dinner table in the evening under a warm yellowish ceiling lamp, slightly underexposed photo, a plate with leftover pasta, a glass of juice and a cereal box in the foreground, a parent arm partly in frame. A 5-year-old boy with straight light brown hair and a cowlick, fair skin with freckles, a missing front tooth clearly visible in his laugh, wearing a navy striped pajama top, tomato sauce on his cheek.',
  'Benja, a 5-year-old boy in navy striped pajamas,',
  'tiptoes through a dark kitchen at night, holding a small flashlight in one hand (beam pointing forward, outside the jar) and hugging with the other arm a big plain glass cookie jar FULL of round chocolate-chip cookies, with NO label and NO writing on it, cheeks full of cookie and crumbs on his chin, eyes wide like "caught!". Exactly ONE cat (only one animal in the whole image) sits on the floor watching him with a judging look. No letters or words anywhere in the image. Cozy night blues with the warm flashlight beam.',
);
kid(
  'valen-7a9',
  'Setting: in the back seat of a car on the way to school in the morning, seat belt on, window light from one side, a backpack beside her and a slightly blurred street through the window. An 8-year-old girl with long straight black hair in a ponytail, tan skin, small round glasses, wearing a lavender hoodie, making a half-smile half-silly face at the camera.',
  'Valen, an 8-year-old girl with round glasses in a lavender hoodie,',
  'stands at the kitchen table proudly wearing her round glasses clearly visible on her face, with swimming goggles pushed up on her forehead like a scientist (the goggles never cover her eyes or glasses), holding a big mixing bowl from which bright mint-green slime is overflowing down the table and onto the floor; one blob of slime hangs from the lamp. She grins like a mad scientist whose experiment worked TOO well.',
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
  const parts: Record<string, unknown>[] = [];
  if (job.ref) {
    const ref = path.join(OUT, job.ref);
    if (!existsSync(ref)) {
      console.log(`falta la foto ${job.ref}: se salta ${job.file}`);
      continue;
    }
    parts.push(inline(ref));
  }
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
