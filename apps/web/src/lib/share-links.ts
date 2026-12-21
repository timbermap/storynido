/**
 * Enlaces medidos de lo que se comparte gratis (DECISIONS 391): el personaje gratis y la
 * invitación gratis de Celebraciones viajan siempre con un enlace que trae gente de vuelta y se ve
 * en Admin → Visitas y campañas y en el embudo semanal.
 *
 * - El mensaje (WhatsApp, menú del sistema, «Copiar enlace») lleva la ruta con UTM y, en
 *   `utm_content`, por dónde salió: `whatsapp-web`, `menu` o `enlace`.
 * - La imagen sola (bajada, copiada o reenviada sin el texto) lleva impresa una dirección corta
 *   (storynido.com/gratis, /invitacion…) que el sitio redirige con `utm_source=imagen`.
 */

export const SHARE_CAMPAIGNS = {
  /** Personaje gratis sin cuenta (DECISIONS 379). */
  character: 'personaje',
  /** Invitación gratis de Celebraciones con la franja (DECISIONS 356). */
  invitation: 'invitacion-gratis',
  /** Carta de los Reyes gratis con el personaje (DECISIONS 403). */
  reyes: 'carta-reyes',
} as const;

export type SharePiece = keyof typeof SHARE_CAMPAIGNS;
export type ShareChannel = 'whatsapp-web' | 'menu' | 'enlace';

type Locale = 'es' | 'en' | 'pt';

/** La ruta interna (sin idioma) a la que lleva cada pieza. */
export const SHARE_TARGETS: Record<SharePiece, '/free-character' | '/events'> = {
  character: '/free-character',
  invitation: '/events',
  reyes: '/free-character',
};

/** Parámetros propios de la pieza: la carta abre el personaje gratis en modo «Reyes». */
const PIECE_PARAMS: Partial<Record<SharePiece, Record<string, string>>> = {
  reyes: { carta: 'reyes' },
};

/**
 * Direcciones cortas impresas en la imagen, por idioma. Son rutas sin idioma: el sitio elige el
 * idioma de quien entra (país, navegador) y redirige a la página con los UTM de «imagen».
 */
export const SHORT_LINKS: Record<SharePiece, Record<Locale, string>> = {
  character: { es: '/gratis', en: '/free', pt: '/gratis' },
  invitation: { es: '/invitacion', en: '/invite', pt: '/convite' },
  reyes: { es: '/reyes', en: '/three-kings', pt: '/reis' },
};

/** Ruta corta → pieza (para el proxy). */
export function shortLinkPiece(pathname: string): SharePiece | null {
  const path = pathname.toLowerCase().replace(/\/+$/, '');
  for (const [piece, paths] of Object.entries(SHORT_LINKS) as [
    SharePiece,
    Record<Locale, string>,
  ][]) {
    if (Object.values(paths).includes(path)) return piece;
  }
  return null;
}

/**
 * Direcciones de canal (DECISIONS 392): se dicen y se ven en los videos de una red que no deja
 * links (TikTok). Llevan a la misma página que la dirección corta, pero con la red como fuente,
 * para que esas visitas no se mezclen con las de la imagen compartida.
 */
export interface ShortLinkMatch {
  piece: SharePiece;
  source: string;
  medium: string;
}

export const CHANNEL_LINKS: Record<string, ShortLinkMatch> = {
  '/tiktok': { piece: 'character', source: 'tiktok', medium: 'video' },
  // Link de la bio de Instagram (21 dic 2026): corto y limpio, contado como Instagram y no como
  // «imagen». Hasta el 6 de enero abre la carta de los Reyes; después, pasarlo a 'character'.
  '/ig': { piece: 'reyes', source: 'instagram', medium: 'bio' },
};

/** Ruta corta o de canal → pieza y fuente (para el proxy). */
export function shortLinkMatch(pathname: string): ShortLinkMatch | null {
  const path = pathname.toLowerCase().replace(/\/+$/, '');
  const channel = CHANNEL_LINKS[path];
  if (channel) return channel;
  const piece = shortLinkPiece(path);
  return piece ? { piece, source: 'imagen', medium: 'share' } : null;
}

/** «storynido.com/gratis»: lo que se imprime en la imagen. */
export function shortLinkLabel(piece: SharePiece, locale: string): string {
  const paths = SHORT_LINKS[piece];
  const path = paths[(locale in paths ? locale : 'es') as Locale];
  return `storynido.com${path}`;
}

function utm(
  piece: SharePiece,
  source: string,
  content: string | null,
  medium = 'share',
): URLSearchParams {
  const params = new URLSearchParams({
    ...PIECE_PARAMS[piece],
    utm_source: source,
    utm_medium: medium,
    utm_campaign: SHARE_CAMPAIGNS[piece],
  });
  if (content) params.set('utm_content', content);
  return params;
}

/** El enlace del mensaje: ruta ya localizada + UTM con el canal por el que salió. */
export function shareUrl(
  piece: SharePiece,
  localizedPath: string,
  channel: ShareChannel,
  origin: string,
): string {
  return `${origin}${localizedPath}?${utm(piece, 'whatsapp', channel).toString()}`;
}

/**
 * A dónde redirige la dirección corta: ruta ya localizada y parámetros UTM. Sin fuente, es la
 * imagen compartida (`utm_source=imagen`); las direcciones de canal pasan su red.
 */
export function shortLinkDestination(
  piece: SharePiece,
  localizedPath: string,
  source = 'imagen',
  medium = 'share',
): { pathname: string; search: string } {
  return {
    pathname: localizedPath,
    search: `?${utm(piece, source, null, medium).toString()}`,
  };
}
