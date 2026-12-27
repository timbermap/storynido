/**
 * Una foto SIMULADA tipo celular de un chico inventado (nunca fotos reales), para mostrar en redes
 * el producto entero: foto → personaje → libro (pedido de Sebas, 27 dic 2026). Mismo estilo de foto
 * que generate-tapas-redes.ts.
 *
 *   pnpm --filter @storynido/providers exec tsx scripts/generate-foto-simulada.ts <salida.jpg> --who "…" --yes
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import sharp from 'sharp';

import { VertexClient } from '../src/gcp/vertex';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { who: { type: 'string' }, yes: { type: 'boolean', default: false } },
});
const out = positionals[0];
if (!out || !values.who) throw new Error('Uso: <salida.jpg> --who "escena y chico"');

const PHOTO = `A real, unedited smartphone snapshot taken quickly by a parent, the kind of ordinary photo found in any family camera roll: auto exposure, slight motion softness, a bit of digital noise, imperfect off-center framing, real everyday mess in the background, uneven real-world light. Not a portrait session, not studio, no bokeh-perfect background, no professional color grading, no glossy or airbrushed skin, natural skin texture and flyaway hairs. The child's face is fully visible and looks toward the camera with a natural spontaneous expression. Fictional child, not any real person. No text, no logos, no watermark, no filters.`;
const MODEL = 'gemini-3.1-flash-image';
console.log('Una imagen, unos US$0,07.');
if (!values.yes) process.exit(0);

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
const { response, usage } = await client.generate(
  MODEL,
  [{ text: `${PHOTO} ${values.who}` }] as never,
  {
    responseModalities: ['IMAGE'],
    imageConfig: { aspectRatio: '3:4', imageSize: '1K' },
  },
);
const data = response.candidates?.[0]?.content?.parts?.find((part) => part.inlineData)?.inlineData;
if (!data) throw new Error('sin imagen');
writeFileSync(out, await sharp(Buffer.from(data.data, 'base64')).jpeg({ quality: 90 }).toBuffer());
console.log(`ok ${out} (USD ${(usage.costUsdMicros / 1_000_000).toFixed(3)})`);
