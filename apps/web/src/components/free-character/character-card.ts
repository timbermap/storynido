/**
 * La imagen del personaje gratis para WhatsApp o para descargar (DECISIONS 379): 1080×1350, el
 * dibujo arriba y una franja de StoryNido abajo con su nombre, así no se puede recortar la marca
 * sin perder el nombre. Se arma en el navegador (sin IA ni servidor) y nunca lleva la foto real.
 */

export const CHARACTER_CARD_SIZE = { width: 1080, height: 1350 } as const;

/** Colores de la marca v4 (docs/BRAND.md). */
const PAPER = '#f8f3ea';
const NAVY = '#26324a';
const CREAM = '#f8f3ea';
const SOFT = '#c9cfdc';

export interface CharacterCardText {
  /** Nombre del chico, o null si la familia prefiere no mostrarlo. */
  name: string | null;
  /** «ya es personaje de cuento». */
  tagline: string;
  /** «Hecho con StoryNido · hacé el tuyo gratis en storynido.com». */
  brand: string;
}

export interface CharacterCardFonts {
  display: string;
  body: string;
}

const BAND_HEIGHT = 250;

/** Dibuja la tarjeta. `art` ya cargada (con `crossOrigin` para poder exportar el canvas). */
export function drawCharacterCard(
  ctx: CanvasRenderingContext2D,
  art: CanvasImageSource & { width: number; height: number },
  text: CharacterCardText,
  fonts: CharacterCardFonts,
): void {
  const { width, height } = CHARACTER_CARD_SIZE;
  const artHeight = height - BAND_HEIGHT;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);

  // Dibujo a sangre, «object-fit: cover» pegado arriba: la cara queda siempre a la vista.
  const scale = Math.max(width / art.width, artHeight / art.height);
  const drawW = art.width * scale;
  const drawH = art.height * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, artHeight);
  ctx.clip();
  ctx.drawImage(art, (width - drawW) / 2, 0, drawW, drawH);
  ctx.restore();

  ctx.fillStyle = NAVY;
  ctx.fillRect(0, artHeight, width, BAND_HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  let y = artHeight + 92;
  if (text.name) {
    ctx.fillStyle = CREAM;
    ctx.font = `600 72px ${fonts.display}`;
    ctx.fillText(text.name, width / 2, y, width - 112);
    y += 54;
    ctx.font = `400 36px ${fonts.body}`;
    ctx.fillText(text.tagline, width / 2, y, width - 112);
  } else {
    ctx.fillStyle = CREAM;
    ctx.font = `600 56px ${fonts.display}`;
    ctx.fillText(text.tagline, width / 2, y + 20, width - 112);
  }
  ctx.fillStyle = SOFT;
  ctx.font = `600 30px ${fonts.body}`;
  ctx.fillText(text.brand, width / 2, height - 40, width - 112);
}

/** Nombre de archivo sin acentos ni espacios: «personaje-tomi.png». */
export function cardFileName(name: string | null): string {
  const slug = (name ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `personaje-${slug || 'storynido'}.png`;
}
