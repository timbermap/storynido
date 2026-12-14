/**
 * Carta de los Reyes gratis (DECISIONS 403): la misma tarjeta del personaje gratis (1080×1350,
 * DECISIONS 379), con su dibujo en un marco, una carta firmada por Melchor, Gaspar y Baltasar y la
 * franja de StoryNido abajo. Se arma en el navegador, sin IA ni servidor, y nunca lleva la foto.
 */

import { CHARACTER_CARD_SIZE } from './character-card';

/** Colores de la marca v4 (docs/BRAND.md): cierre de noche, papel y acento dorado. */
const NIGHT = '#1b2147';
const NAVY = '#26324a';
const PAPER = '#f8f3ea';
const INK = '#26324a';
const GOLD = '#e9b44c';
const SOFT = '#c9cfdc';

/** Mensajes de la carta: la familia elige uno (sin texto libre: nada que moderar). */
export const REYES_MESSAGES = ['curious', 'proud', 'gift'] as const;
export type ReyesMessage = (typeof REYES_MESSAGES)[number];

export interface ReyesCardText {
  /** «Carta de los Reyes». */
  title: string;
  /** «Para Sofía:» o, sin nombre, «Para ti:». */
  greeting: string;
  body: string;
  /** «Melchor, Gaspar y Baltasar». */
  signature: string;
  /** «Hecho con StoryNido · haz la tuya gratis en storynido.com/reyes». */
  brand: string;
}

export interface ReyesCardFonts {
  display: string;
  body: string;
}

/**
 * Temporada de la carta: del 1 de diciembre al 6 de enero (Día de Reyes). Fuera de ella la opción
 * solo aparece si se entra por storynido.com/reyes.
 */
export function inReyesSeason(date: Date): boolean {
  const month = date.getMonth();
  const day = date.getDate();
  return month === 11 || (month === 0 && day <= 6);
}

/** Parte un texto en líneas que entran en `maxWidth` según `measure` (el ancho en el canvas). */
export function wrapLines(
  text: string,
  maxWidth: number,
  measure: (value: string) => number,
): string[] {
  const lines: string[] = [];
  let current = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = current ? `${current} ${word}` : word;
    if (current && measure(next) > maxWidth) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const radius = i % 2 === 0 ? r : r * 0.45;
    ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.fill();
}

function crown(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const w = size;
  const h = size * 0.6;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y + h / 2);
  ctx.lineTo(x - w / 2, y - h / 2);
  ctx.lineTo(x - w / 4, y);
  ctx.lineTo(x, y - h / 2 - size * 0.12);
  ctx.lineTo(x + w / 4, y);
  ctx.lineTo(x + w / 2, y - h / 2);
  ctx.lineTo(x + w / 2, y + h / 2);
  ctx.closePath();
  ctx.fill();
}

const BAND_HEIGHT = 120;

/** Dibuja la carta. `art` ya cargada (con `crossOrigin` para poder exportar el canvas). */
export function drawReyesCard(
  ctx: CanvasRenderingContext2D,
  art: CanvasImageSource & { width: number; height: number },
  text: ReyesCardText,
  fonts: ReyesCardFonts,
): void {
  const { width, height } = CHARACTER_CARD_SIZE;
  ctx.fillStyle = NIGHT;
  ctx.fillRect(0, 0, width, height);

  // Cielo con estrellas fijas (siempre las mismas: la tarjeta sale igual cada vez).
  ctx.fillStyle = 'rgba(248, 243, 234, 0.55)';
  const stars: [number, number, number][] = [
    [90, 70, 7],
    [210, 150, 5],
    [880, 90, 8],
    [990, 190, 5],
    [150, 330, 5],
    [960, 360, 6],
    [60, 520, 4],
    [1020, 560, 4],
  ];
  for (const [x, y, r] of stars) star(ctx, x, y, r);
  ctx.fillStyle = GOLD;
  star(ctx, 540, 66, 22);

  // Tres coronas y el título.
  crown(ctx, 450, 140, 54);
  crown(ctx, 540, 132, 64);
  crown(ctx, 630, 140, 54);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PAPER;
  ctx.font = `600 58px ${fonts.display}`;
  ctx.fillText(text.title, width / 2, 240, width - 120);

  // Su personaje en un marco redondeado, con borde dorado.
  const frame = { x: 300, y: 280, w: 480, h: 540, r: 36 };
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(frame.x, frame.y, frame.w, frame.h, frame.r);
  ctx.clip();
  ctx.fillStyle = PAPER;
  ctx.fillRect(frame.x, frame.y, frame.w, frame.h);
  const scale = Math.max(frame.w / art.width, frame.h / art.height);
  const drawW = art.width * scale;
  const drawH = art.height * scale;
  ctx.drawImage(art, frame.x + (frame.w - drawW) / 2, frame.y, drawW, drawH);
  ctx.restore();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(frame.x, frame.y, frame.w, frame.h, frame.r);
  ctx.stroke();

  // La carta, en papel.
  const paper = { x: 90, y: 850, w: width - 180, h: height - BAND_HEIGHT - 850 - 30 };
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.roundRect(paper.x, paper.y, paper.w, paper.h, 24);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = `600 40px ${fonts.display}`;
  ctx.fillText(text.greeting, paper.x + 44, paper.y + 66, paper.w - 88);
  ctx.font = `400 36px ${fonts.body}`;
  const lines = wrapLines(text.body, paper.w - 88, (value) => ctx.measureText(value).width);
  let y = paper.y + 124;
  for (const line of lines.slice(0, 4)) {
    ctx.fillText(line, paper.x + 44, y);
    y += 48;
  }
  ctx.textAlign = 'right';
  ctx.font = `italic 600 32px ${fonts.display}`;
  ctx.fillText(text.signature, paper.x + paper.w - 44, paper.y + paper.h - 32, paper.w - 88);

  // Franja de StoryNido: no se recorta sin perder la carta.
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, height - BAND_HEIGHT, width, BAND_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = SOFT;
  ctx.font = `600 30px ${fonts.body}`;
  ctx.fillText(text.brand, width / 2, height - BAND_HEIGHT / 2 + 10, width - 112);
}

/** Nombre de archivo sin acentos ni espacios: «carta-reyes-tomi.png». */
export function reyesFileName(name: string | null): string {
  const slug = (name ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug ? `carta-reyes-${slug}.png` : 'carta-reyes.png';
}
