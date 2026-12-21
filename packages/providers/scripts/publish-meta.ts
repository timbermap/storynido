/**
 * Publica una imagen en Instagram (@storynido) y en la página de Facebook por la Graph API, sin que
 * nadie tenga que elegir archivos (pedido de Sebas, 19 dic 2026). La imagen tiene que estar en una
 * URL pública en JPEG (por ejemplo raw.githubusercontent.com de una rama del repo).
 *
 *   pnpm --filter @storynido/providers exec tsx scripts/publish-meta.ts \
 *     --image-url https://... --caption-file texto.txt [--only ig|fb] [--check]
 *   o, para un Reel (MP4 H.264 + AAC, 9:16, URL pública):
 *     --video-url https://... --caption-file texto.txt [--only ig|fb]
 *
 *   o, para una historia de Instagram (imagen 9:16, sin texto; solo IG):
 *     --image-url https://... --story
 *
 * --check solo verifica el token y sus permisos, no publica nada.
 * El token es el del usuario del sistema storynido-stats (secreto instagram-access-token de
 * storynido-prod); necesita instagram_content_publish y pages_manage_posts.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    'image-url': { type: 'string' },
    'video-url': { type: 'string' },
    'caption-file': { type: 'string' },
    only: { type: 'string' },
    check: { type: 'boolean', default: false },
    story: { type: 'boolean', default: false },
  },
});

const G = 'https://graph.facebook.com/v21.0';
const IG_USER = '17841415936265633';
const PAGE_ID = '1470901449440182';

const token = execFileSync('gcloud', [
  'secrets', 'versions', 'access', 'latest',
  '--secret=instagram-access-token', '--project=storynido-prod',
]).toString().trim();

async function api(path: string, params: Record<string, string>, method = 'GET', tok = token) {
  const qs = new URLSearchParams({ ...params, access_token: tok });
  const res = await fetch(method === 'GET' ? `${G}${path}?${qs}` : `${G}${path}`, {
    method,
    ...(method === 'GET' ? {} : { body: qs }),
  });
  const json = (await res.json()) as Record<string, unknown>;
  if (!res.ok) throw new Error(`${path}: ${JSON.stringify(json)}`);
  return json;
}

const perms = (await api('/me/permissions', {})) as { data: { permission: string; status: string }[] };
const granted = perms.data.filter((p) => p.status === 'granted').map((p) => p.permission);
console.log('Permisos:', granted.join(', '));
const needs = ['instagram_content_publish', 'pages_manage_posts'].filter((p) => !granted.includes(p));
if (needs.length) {
  console.log('FALTAN:', needs.join(', '));
  process.exit(1);
}
if (values.check) process.exit(0);

const imageUrl = values['image-url'];
const videoUrl = values['video-url'];
const story = values.story;
const caption = story ? '' : readFileSync(values['caption-file'] ?? '', 'utf8').trim();
if (story && !imageUrl) throw new Error('Una historia necesita --image-url');
if (!story && ((!imageUrl && !videoUrl) || !caption)) {
  throw new Error('Faltan --image-url/--video-url o --caption-file');
}

if (values.only !== 'fb') {
  const media = story
    ? { media_type: 'STORIES', image_url: imageUrl ?? '' }
    : videoUrl
    ? { media_type: 'REELS', video_url: videoUrl, caption, share_to_feed: 'true' }
    : { image_url: imageUrl ?? '', caption };
  const container = await api(`/${IG_USER}/media`, media, 'POST');
  let ready = false;
  for (let i = 0; i < 60; i++) {
    const st = await api(`/${String(container.id)}`, { fields: 'status_code,status' });
    if (st.status_code === 'FINISHED') {
      ready = true;
      break;
    }
    if (st.status_code === 'ERROR') throw new Error(`Instagram no pudo procesar el archivo: ${String(st.status)}`);
    await new Promise((r) => setTimeout(r, 5000));
  }
  if (!ready) throw new Error('Instagram tardó demasiado en procesar el archivo');
  const pub = await api(`/${IG_USER}/media_publish`, { creation_id: String(container.id) }, 'POST');
  const link = await api(`/${String(pub.id)}`, { fields: 'permalink' });
  console.log('Instagram OK:', link.permalink);
}

if (values.only !== 'ig' && !story) {
  const pages = (await api('/me/accounts', { fields: 'id,access_token' })) as {
    data: { id: string; access_token: string }[];
  };
  const page = pages.data.find((p) => p.id === PAGE_ID);
  if (!page) throw new Error('El token no ve la página de Facebook');
  const post = videoUrl
    ? await api(`/${PAGE_ID}/videos`, { file_url: videoUrl, description: caption }, 'POST', page.access_token)
    : await api(`/${PAGE_ID}/photos`, { url: imageUrl ?? '', caption }, 'POST', page.access_token);
  console.log('Facebook OK: https://www.facebook.com/' + String(post.post_id ?? post.id));
}
