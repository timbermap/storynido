import {
  STRIP_ART_PCT,
  vignetteArtPct,
  vignetteMaskStop,
  stripArtPct,
  bandArtRatio,
  stripFontScale,
  letterJitter,
  coverTitleParts,
  type ActivitySpec,
  type AgeBand,
  type PageLayout,
  type PrintFileSpec,
  type StoryTypography,
} from '@storynido/shared';

import { fontFaces } from './fonts';
import { mazeSvg } from './maze';
import type { TextPlacement } from './placement';
import { pageSizeMm, spineMm, trimOf, type FormatSpec } from './spec';

export type Density = 'visual' | 'balanced' | 'rich';
export type Lang = 'es' | 'en' | 'pt';

export interface LayoutBook {
  language: Lang;
  title: string;
  childName: string;
  /** Dedicatoria aprobada tal cual (null: se usa la frase por defecto). */
  dedication: string | null;
  contentType: string;
  density: Density;
  readingLevel: 'beginner' | 'developing' | 'advanced';
  /**
   * Letra del cuento por edad (Quicksand en MAYÚSCULAS de 0 a 6 en español y portugués, Andika de
   * 7 a 8, Fraunces de 9 en adelante) con su tamaño. Null en los libros anteriores: Fraunces y el
   * tamaño por densidad y nivel, como siempre.
   */
  typography?: (StoryTypography & { textBand?: AgeBand }) | null;
  /** Portada: data URI de la ilustración. */
  cover: string;
  /**
   * `placement`: dónde va el panel (la región más calma de la ilustración). `layout`: el armado por
   * edad (page-layout.ts); sin él, el panel sobre la ilustración de siempre.
   */
  pages: {
    text: string;
    image: string;
    placement?: TextPlacement;
    layout?: PageLayout | null;
  }[];
  activities: ActivitySpec[];
  /** Contratapa: sinopsis breve y un QR (SVG) a StoryNido. */
  synopsis?: string | null;
  /** Profesionales: aviso de que es material educativo (no una intervención clínica). */
  educationalNotice?: boolean;
  /** Páginas para dibujar antes del cierre (completan el mínimo de la imprenta). */
  fillerPages?: number;
  qr?: { svg: string; label: string } | null;
  /**
   * Mini cuento del kit de Celebraciones: texto más grande y un panel más liviano. La tapa usa la
   * misma letra a mano que la muestra y el catálogo (lo que se vio antes de pagar).
   */
  mini?: boolean;
}

/** Colores de texto y panel: el contraste se verifica en los tests (≥ 4,5:1 en el peor caso). */
export const INK = '#342a40';
export const PAPER = '#fffaf3';
export const PANEL_ALPHA = 0.94;
/** Texto en la zona calma (hasta 6 años): un halo de papel, sin caja; AA sobre negro (tests). */
export const CALM_ALPHA = 0.82;
/** Alto de la ilustración en las páginas que se funden en el papel (el resto es para el texto). */
export const VIGNETTE_ART_PCT = 70;
/** Panel del mini cuento: más liviano, sigue con contraste AA sobre negro (tests). */
export const MINI_PANEL_ALPHA = 0.86;
/** El mini cuento tiene poco texto por página (≤ 60 palabras): la letra va más grande. */
export const MINI_TEXT_SCALE = 1.18;

/** Composición por densidad: alto máximo del panel de texto y tamaños de letra (pt). */
export const DENSITY_LAYOUT: Record<Density, { panelPct: number; fontPt: number; minPt: number }> =
  {
    visual: { panelPct: 24, fontPt: 21, minPt: 15 },
    balanced: { panelPct: 34, fontPt: 15.5, minPt: 11.5 },
    rich: { panelPct: 46, fontPt: 13, minPt: 10 },
  };

/**
 * Con la letra por edad, el alto máximo del panel sale de la cantidad de texto de la franja (la
 * letra es más grande que la de las densidades) y no de la densidad.
 */
export const BAND_PANEL_PCT: Record<StoryTypography['font'] | 'default', number> = {
  quicksand: 42,
  andika: 44,
  fraunces: 46,
  default: 42,
};

/**
 * Red de seguridad del ajuste: si una página larga no entra ni con el mínimo de la edad, la letra
 * puede bajar hasta este factor antes de marcar el desborde (mejor que frenar el pedido).
 */
export const BAND_MIN_FACTOR = 0.8;

/** Escala mínima de la letra por edad en páginas más chicas que 21×28 (el A5 queda en 0,75). */
export const BAND_MIN_PAGE_SCALE = 0.75;

/** El nivel de lectura ajusta el tamaño: letra más grande para quienes empiezan a leer. */
const LEVEL_SCALE = { beginner: 1.12, developing: 1, advanced: 0.95 } as const;

const STRINGS: Record<Lang, Record<string, string>> = {
  es: {
    dedicationFor: 'Este cuento es para {name}.',
    end: 'Fin',
    madeFor: 'Un cuento de StoryNido creado para {name}',
    notice:
      'Material educativo creado con StoryNido. No reemplaza ni constituye una intervención profesional o clínica.',
    credits:
      'Texto e ilustraciones creados con ayuda de inteligencia artificial y revisados por StoryNido. © {year} StoryNido. Edición personalizada para uso personal; no se permite su reventa.',
    storyFor: 'Un cuento para {name}',
    activity: 'Actividad',
    drawings: 'Mis dibujos',
    drawingsHint: 'Dibuja aquí tu parte favorita del cuento.',
    back: 'Historias que abrazan.',
    words: 'Palabras',
    coloringSeal: 'Para colorear',
  },
  en: {
    dedicationFor: 'This story is for {name}.',
    end: 'The End',
    madeFor: 'A StoryNido story made for {name}',
    notice:
      'Educational material made with StoryNido. It does not replace or constitute a professional or clinical intervention.',
    credits:
      'Text and illustrations created with the help of artificial intelligence and reviewed by StoryNido. © {year} StoryNido. Personalized edition for personal use; resale is not permitted.',
    storyFor: 'A story for {name}',
    activity: 'Activity',
    drawings: 'My drawings',
    drawingsHint: 'Draw your favorite part of the story here.',
    back: 'Stories that hug.',
    words: 'Words',
    coloringSeal: 'Coloring book',
  },
  pt: {
    dedicationFor: 'Esta história é para {name}.',
    end: 'Fim',
    madeFor: 'Uma história StoryNido criada para {name}',
    notice:
      'Material educativo criado com o StoryNido. Não substitui nem constitui uma intervenção profissional ou clínica.',
    credits:
      'Texto e ilustrações criados com ajuda de inteligência artificial e revisados pelo StoryNido. © {year} StoryNido. Edição personalizada para uso pessoal; a revenda não é permitida.',
    storyFor: 'Uma história para {name}',
    activity: 'Atividade',
    drawings: 'Meus desenhos',
    drawingsHint: 'Desenhe aqui a sua parte favorita da história.',
    back: 'Histórias que abraçam.',
    words: 'Palavras',
    coloringSeal: 'Para colorir',
  },
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => `&#${String(char.charCodeAt(0))};`);
}

function text(book: LayoutBook, key: string, extra: Record<string, string | number> = {}): string {
  let value = (STRINGS[book.language][key] ?? key).replace('{name}', book.childName);
  for (const [name, replacement] of Object.entries(extra)) {
    value = value.replaceAll(`{${name}}`, String(replacement));
  }
  return value;
}

const paragraphs = (value: string) =>
  value
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtml(block.trim()).replace(/\n/g, '<br>')}</p>`)
    .join('');

function baseCss(spec: FormatSpec, size: { width: number; height: number }): string {
  const inset = spec.bleedMm + spec.safeMm;
  return `${fontFaces()}
@page { size: ${String(size.width)}mm ${String(size.height)}mm; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: ${PAPER}; }
body { font-family: 'Nunito Sans', sans-serif; color: ${INK}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { width: ${String(size.width)}mm; height: ${String(size.height)}mm; position: relative; overflow: hidden; break-after: page; background: ${PAPER}; }
.page:last-child { break-after: auto; }
.art { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.panel { position: absolute; background: rgba(255,250,243,${String(PANEL_ALPHA)}); border-radius: 6mm; padding: 6mm 8mm; }
.panel.bottom { left: ${String(inset)}mm; right: ${String(inset)}mm; bottom: ${String(inset)}mm; }
.panel.top { left: ${String(inset)}mm; right: ${String(inset)}mm; top: ${String(inset)}mm; }
.panel.top-left { left: ${String(inset)}mm; top: ${String(inset)}mm; width: 60%; }
.panel.top-right { right: ${String(inset)}mm; top: ${String(inset)}mm; width: 60%; }
.panel.bottom-left { left: ${String(inset)}mm; bottom: ${String(inset)}mm; width: 60%; }
.panel.bottom-right { right: ${String(inset)}mm; bottom: ${String(inset)}mm; width: 60%; }
.cover-small { display: block; font-family: 'Amatic SC', 'Fraunces', serif; font-weight: 700; font-size: 34pt; line-height: 1; }
.cover-name { display: block; font-family: 'Amatic SC', 'Fraunces', serif; font-weight: 700; line-height: 0.95; text-transform: uppercase; margin: 1mm 0; }
.cover-name .l { display: inline-block; white-space: pre; }
.panel.mini { background: rgba(255,250,243,${String(MINI_PANEL_ALPHA)}); border-radius: 5mm; padding: 5mm 7mm; box-shadow: 0 0.6mm 3mm rgba(52,42,64,0.10); }
.back { position: absolute; inset: ${String(inset)}mm; display: flex; flex-direction: column; gap: 6mm; }
.back .synopsis { font-family: 'Fraunces', serif; font-size: 15pt; line-height: 1.5; max-width: 140mm; }
.back .qr { display: flex; align-items: center; gap: 4mm; font-size: 9.5pt; color: #69616c; }
.back .qr svg { width: 22mm; height: 22mm; }
.barcode-zone { position: absolute; right: ${String(inset)}mm; bottom: ${String(inset)}mm; width: 50mm; height: 30mm; background: #fff; }
.story { font-family: 'Fraunces', serif; font-weight: 500; line-height: 1.42; color: ${INK}; }
.story.f-quicksand { font-family: 'Quicksand', 'Nunito Sans', sans-serif; font-weight: 700; line-height: 1.32; }
.story.f-andika { font-family: 'Andika', 'Nunito Sans', sans-serif; font-weight: 400; line-height: 1.45; }
.story.upper { text-transform: uppercase; letter-spacing: 0.03em; }
.story p + p { margin-top: 0.6em; }
.center { position: absolute; inset: ${String(inset)}mm; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.title-band { position: absolute; left: 0; right: 0; top: 0; padding: ${String(inset)}mm ${String(inset)}mm 14mm; background: linear-gradient(to bottom, rgba(255,250,243,0.97) 0%, rgba(255,250,243,0.95) 72%, rgba(255,250,243,0)); text-align: center; }
.title-band .title { text-shadow: 0 0 0.5mm ${PAPER}, 0 0 1.4mm rgba(255,250,243,0.9); }
.title { font-family: 'Amatic SC', 'Fraunces', serif; font-weight: 700; font-size: 40pt; line-height: 1; margin: 0; color: ${INK}; }
.coloring .art { object-fit: contain; background: #fff; }
.page.coloring { background: #fff; }
.seal { position: absolute; right: ${String(inset + 4)}mm; bottom: ${String(inset + 4)}mm; transform: rotate(-6deg); padding: 3mm 7mm; border-radius: 999px; border: 0.8mm solid #fff; background: #a33f33; color: #fff; font-family: 'Quicksand', 'Nunito Sans', sans-serif; font-weight: 700; box-shadow: 0 0.6mm 2mm rgba(52,42,64,0.2); }
.art.strip { top: 0; bottom: auto; height: ${String(STRIP_ART_PCT)}%; padding: ${String(inset)}mm ${String(inset)}mm 0; box-sizing: border-box; }
.strip-band { position: absolute; left: ${String(inset)}mm; right: ${String(inset)}mm; bottom: 0; height: ${String(100 - STRIP_ART_PCT)}%; padding-bottom: ${String(inset)}mm; box-sizing: border-box; display: flex; align-items: center; justify-content: center; text-align: center; border-top: 0.3mm solid #e6ddd2; }
.panel.strip { position: static; background: none; border-radius: 0; padding: 0 4mm; }
.activity { position: absolute; inset: ${String(inset)}mm; display: flex; flex-direction: column; gap: 6mm; }
.activity .kicker { font-size: 10pt; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #79518c; }
.activity h2 { font-family: 'Fraunces', serif; font-weight: 600; font-size: 24pt; line-height: 1.1; }
.activity .instructions { font-size: 13pt; line-height: 1.45; }
.activity .box { flex: 1; border: 0.6mm dashed #b9a7c4; border-radius: 6mm; }
.activity svg { flex: 1; width: 100%; }
.match { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 10mm 30mm; align-content: center; font-size: 15pt; }
.match span { display: flex; align-items: center; gap: 4mm; }
.match span::after, .match span.right::before { content: ''; width: 3.5mm; height: 3.5mm; border-radius: 50%; background: ${INK}; }
.match span.right { justify-content: flex-start; }
.match span.right::after { display: none; }
.lines { flex: 1; display: flex; flex-direction: column; justify-content: space-evenly; }
.lines div { border-bottom: 0.4mm solid #b9a7c4; height: 14mm; }
.bank { font-size: 13pt; color: #69616c; }
.panel.calm { background: rgba(255,250,243,${String(CALM_ALPHA)}); box-shadow: 0 0 9mm 7mm rgba(255,250,243,${String(CALM_ALPHA)}); border-radius: 14mm; }
.panel.calm.top { left: ${String(inset + 4)}mm; right: ${String(inset + 4)}mm; top: ${String(inset + 4)}mm; }
.panel.calm.bottom { left: ${String(inset + 4)}mm; right: ${String(inset + 4)}mm; bottom: ${String(inset + 4)}mm; }
.art.vignette { height: ${String(VIGNETTE_ART_PCT)}%; }
.art.vignette.bottom { top: 0; bottom: auto; object-position: 50% 0%; -webkit-mask-image: linear-gradient(to bottom, #000 70%, transparent 100%); mask-image: linear-gradient(to bottom, #000 70%, transparent 100%); }
.art.vignette.top { top: auto; bottom: 0; object-position: 50% 100%; -webkit-mask-image: linear-gradient(to top, #000 70%, transparent 100%); mask-image: linear-gradient(to top, #000 70%, transparent 100%); }
.band { position: absolute; left: ${String(inset)}mm; right: ${String(inset)}mm; height: ${String(100 - VIGNETTE_ART_PCT + 2)}%; display: flex; flex-direction: column; justify-content: center; }
.band.top { top: 0; padding-top: ${String(inset)}mm; }
.band.bottom { bottom: 0; padding-bottom: ${String(inset)}mm; }
.panel.vignette, .panel.facing { position: static; background: none; border-radius: 0; padding: 0 4mm; }
.art.band-art { top: 0; bottom: auto; }
.band-text { position: absolute; left: 0; right: 0; bottom: 0; padding: 5mm ${String(inset + 4)}mm ${String(inset)}mm; display: flex; align-items: center; justify-content: center; text-align: center; }
.panel.band-panel { position: static; background: none; border-radius: 0; padding: 0; width: 100%; }
.band-text .story:not(.upper) { text-align: left; }
.facing-wrap { position: absolute; inset: ${String(inset + 6)}mm; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 9mm; }
.facing-wrap .panel { width: 100%; }
.detail { width: 66mm; max-width: 70%; height: 44mm; flex: none; object-fit: cover; object-position: 50% 40%; -webkit-mask-image: radial-gradient(ellipse at center, #000 55%, transparent 72%); mask-image: radial-gradient(ellipse at center, #000 55%, transparent 72%); }
.facing-wrap .rule { width: 18mm; height: 0.5mm; flex: none; border-radius: 0.5mm; background: #d8c9b8; }`;
}

/**
 * Achica la letra de cada panel hasta que entra en su alto máximo; si ni con el mínimo entra,
 * marca la página (`data-overflow`) y el render falla: el texto nunca desborda en silencio.
 */
const FIT_SCRIPT = `<script>
document.fonts.ready.then(() => {
  const mmToPx = 96 / 25.4;
  for (const panel of document.querySelectorAll('.panel[data-max-mm]')) {
    const max = Number(panel.dataset.maxMm) * mmToPx;
    const min = Number(panel.dataset.minPt);
    const story = panel.querySelector('.story');
    let size = Number(panel.dataset.fontPt);
    story.style.fontSize = size + 'pt';
    while (panel.getBoundingClientRect().height > max && size > min) {
      size = Math.round((size - 0.25) * 100) / 100;
      story.style.fontSize = size + 'pt';
    }
    if (panel.getBoundingClientRect().height > max) panel.closest('.page').dataset.overflow = 'true';
    panel.closest('.page').dataset.fontPt = String(size);
  }
  window.__fitted = true;
});
</script>`;

/** Alto de la página de texto enfrentada que no es para el texto: el detalle y el espacio. */
// Viñeta fundida del detalle (44 mm), la línea y los dos espacios (juez comprador, 25 nov 2026:
// el avatar redondo con dos tercios de hoja vacía «parecía un Word»).
const FACING_RESERVED_MM = 44 + 9 + 0.5 + 9;

function storyPage(
  book: LayoutBook,
  spec: FormatSpec,
  page: LayoutBook['pages'][number],
  number: number,
): string[] {
  const coloring = book.contentType === 'coloring';
  const height = pageSizeMm(spec).height;
  const trimHeight = trimOf(spec).height;
  const label = (suffix = '') =>
    `data-label="página ${String(number)}${suffix}" style="height:${String(height)}mm"`;
  // Colorear: el dibujo arriba y el texto en su franja blanca debajo, nunca encima (DECISIONS 283).
  const kind = coloring ? 'strip' : (page.layout?.kind ?? 'overlay');
  const side = page.layout?.side ?? 'bottom';

  // Página sin texto (el clímax de 3 a 6 años): solo la ilustración, sin panel.
  if (!coloring && kind !== 'facing' && page.text.trim() === '') {
    return [
      `<section class="page" ${label()} data-wordless="true">
  <img class="art" src="${page.image}" alt="">
</section>`,
    ];
  }

  const layout = DENSITY_LAYOUT[coloring ? 'visual' : book.density];
  const typography = book.typography ?? null;
  // Con la letra por edad, el tamaño es el de la franja (reemplaza la escala por nivel y la del
  // mini cuento); sin ella, el de siempre.
  const scale = LEVEL_SCALE[book.readingLevel] * (book.mini ? MINI_TEXT_SCALE : 1);
  // Los tamaños por edad son para la página de 21×28: el cuento grapado A5 los escala por el ancho.
  const pageScale = Math.min(1, Math.max(BAND_MIN_PAGE_SCALE, trimOf(spec).width / 210));
  const fontPt = typography ? typography.maxPt * pageScale : layout.fontPt * scale;
  const minPt = typography ? typography.minPt * pageScale * BAND_MIN_FACTOR : layout.minPt * scale;
  const fit = (maxMm: number, font = fontPt) =>
    `data-max-mm="${maxMm.toFixed(1)}" data-font-pt="${font.toFixed(2)}" data-min-pt="${minPt.toFixed(2)}"`;
  const storyClass = typography
    ? `story f-${typography.font}${typography.uppercase ? ' upper' : ''}`
    : 'story';
  const story = `<div class="${storyClass}">${paragraphs(page.text)}</div>`;

  if (kind === 'strip') {
    // Pie del dibujo: letra de epígrafe (el mínimo de la franja) que puede achicarse para entrar.
    const inset = spec.bleedMm + spec.safeMm;
    // Un pie más largo que lo previsto agranda la franja y achica la letra (DECISIONS 285).
    const artPct = stripArtPct(page.text);
    const maxMm = (trimHeight * (100 - artPct)) / 100 - inset - 2;
    const captionPt =
      (typography ? typography.minPt * pageScale : fontPt) * stripFontScale(page.text);
    const sized = artPct === STRIP_ART_PCT ? '' : ` style="height:${String(artPct)}%"`;
    const band = artPct === STRIP_ART_PCT ? '' : ` style="height:${String(100 - artPct)}%"`;
    return [
      `<section class="page coloring" ${label()}>
  <img class="art strip" src="${page.image}" alt=""${sized}>
  <div class="strip-band"${band}><div class="panel strip" ${fit(maxMm, captionPt)}>${story}</div></div>
</section>`,
    ];
  }

  if (kind === 'band') {
    // Dibujo arriba, entero y con su forma (apaisado o cuadrado), y el texto debajo en su franja de
    // papel: nunca encima de la ilustración (DECISIONS 354). El dibujo va a sangre arriba y a los
    // costados; la caja tiene la misma proporción que la imagen, así no se recorta.
    const size = pageSizeMm(spec);
    const artMm = size.width * bandArtRatio(page.layout?.art);
    const inset = spec.bleedMm + spec.safeMm;
    const bandMm = height - artMm;
    const maxMm = bandMm - inset - 5;
    return [
      `<section class="page" ${label()} data-layout="band">
  <img class="art band-art" style="height:${artMm.toFixed(2)}mm" src="${page.image}" alt="">
  <div class="band-text" style="height:${bandMm.toFixed(2)}mm"><div class="panel band-panel" ${fit(maxMm)}>${story}</div></div>
</section>`,
    ];
  }

  if (kind === 'facing') {
    // Página de texto (izquierda) con un detalle de la ilustración, y la ilustración entera enfrente.
    const inset = spec.bleedMm + spec.safeMm;
    const maxMm = trimHeight - 2 * (inset + 6) - FACING_RESERVED_MM;
    return [
      `<section class="page" ${label(' (texto)')}>
  <div class="facing-wrap"><img class="detail" src="${page.image}" alt=""><div class="rule"></div>
  <div class="panel facing" ${fit(maxMm, typography ? fontPt : Math.max(fontPt, 15 * scale))}>${story}</div></div>
</section>`,
      `<section class="page" ${label(' (ilustración)')}>
  <img class="art" src="${page.image}" alt="">
</section>`,
    ];
  }

  if (kind === 'vignette' || kind === 'calm') {
    // Hasta 6 años: el texto en la zona calma. Si no, la ilustración se funde en el papel y el texto
    // va en ese tercio, sin taparla.
    const inset = spec.bleedMm + spec.safeMm;
    if (kind === 'vignette') {
      // El texto, centrado en el tercio de papel donde se funde la ilustración.
      // La caja del dibujo llega hasta la zona del texto y solo se funde en la franja de
      // VIGNETTE_FADE_PCT: lo que el dibujo pone fuera de la zona se ve entero (Benicio, 25 nov).
      const zonePct = page.layout?.zonePct ?? 100 - VIGNETTE_ART_PCT;
      const artPct = vignetteArtPct(zonePct);
      const stop = vignetteMaskStop(zonePct);
      const toward = side === 'top' ? 'to top' : 'to bottom';
      const mask = `linear-gradient(${toward}, #000 ${String(stop)}%, transparent 100%)`;
      const maxMm = (trimHeight * (zonePct + 2)) / 100 - inset - 2;
      return [
        `<section class="page" ${label()}>
  <img class="art vignette ${side}" style="height:${String(artPct)}%;-webkit-mask-image:${mask};mask-image:${mask}" src="${page.image}" alt="">
  <div class="band ${side}" style="height:${String(zonePct + 2)}%"><div class="panel vignette ${side}" ${fit(maxMm)}>${story}</div></div>
</section>`,
      ];
    }
    return [
      `<section class="page" ${label()}>
  <img class="art" src="${page.image}" alt="">
  <div class="panel calm ${side}" ${fit((trimHeight * 30) / 100)}>${story}</div>
</section>`,
    ];
  }

  const panelPct = typography ? BAND_PANEL_PCT[typography.font] : layout.panelPct;
  const placement = coloring ? 'top' : (page.placement ?? 'bottom');
  // En una esquina el panel es más angosto: puede crecer más en alto.
  const pct = placement.includes('-') ? Math.min(panelPct * 1.6, 55) : panelPct;
  const maxMm = (trimHeight * pct) / 100;
  return [
    `<section class="page${coloring ? ' coloring' : ''}" ${label()}>
  <img class="art" src="${page.image}" alt="">
  <div class="panel ${placement}${book.mini ? ' mini' : ''}" ${fit(maxMm)}>
    ${story}
  </div>
</section>`,
  ];
}

function activityPage(book: LayoutBook, activity: ActivitySpec, index: number): string {
  const items = activity.items.slice(0, 6).map(escapeHtml);
  let body: string;
  switch (activity.kind) {
    case 'maze': {
      const [columns, rows]: [number, number] =
        book.readingLevel === 'beginner'
          ? [7, 9]
          : book.readingLevel === 'developing'
            ? [10, 13]
            : [13, 17];
      body = mazeSvg(columns, rows, index * 7919 + book.childName.length);
      break;
    }
    case 'match': {
      const right = [...items].reverse();
      body = `<div class="match">${items
        .map((item, row) => `<span>${item}</span><span class="right">${right[row] ?? ''}</span>`)
        .join('')}</div>`;
      break;
    }
    case 'complete_sentence':
      body = `<p class="bank">${text(book, 'words')}: ${items.join(' · ')}</p><div class="lines">${'<div></div>'.repeat(5)}</div>`;
      break;
    default:
      // Dibujar el final (y, por ahora, "encontrar diferencias"): un recuadro para dibujar.
      body = '<div class="box"></div>';
  }
  return `<section class="page" data-label="actividad ${String(index + 1)}">
  <div class="activity">
    <p class="kicker">${text(book, 'activity')} ${String(index + 1)}</p>
    <h2>${escapeHtml(activity.title)}</h2>
    <p class="instructions">${escapeHtml(activity.instructions)}</p>
    ${body}
  </div>
</section>`;
}

/** Tope del nombre en la tapa de 21 cm (2 a 4 letras) y ancho que reparte entre las letras. */
export const COVER_NAME_MAX_PT = 124;
const COVER_NAME_WIDTH_PT = 820;
/** Lo de antes y después del nombre («Goodnight,»): legible en la miniatura de la tienda. */
const COVER_SMALL_PT = 46;

/** Tapa: el título siempre con el nombre del protagonista, bien grande (una tapa vendible). */
function coverFront(book: LayoutBook, spec: FormatSpec): string {
  // Letra a mano (Amatic SC), igual que en la web: lo de antes del nombre, el nombre grande con
  // cada letra levemente girada (misma semilla que la muestra) y lo de después. Solo el giro: el
  // filtro de crayón de la web rasterizaría el texto en la imprenta.
  // La puntuación pegada al nombre viaja con él (coverTitleParts): «SEBAS,» y abajo «Champion's
  // Goal!», nunca una línea que empieza con coma.
  const parts = coverTitleParts(book.title, book.childName);
  const name = parts.name ? `${parts.lead}${parts.name}` : book.childName;
  const suffix = parts.name ? parts.suffix : '';
  const before = parts.name ? parts.before : book.title;
  const after = parts.name ? parts.after : '';
  // Amatic es angosta: el nombre va grande y baja con los nombres largos para que entre. Se ve
  // desde lejos en la miniatura (antes 78 pt tope: en «Goodnight, Lu» quedaba chico). En una tapa
  // más chica que 21 cm (el grapado A5) baja en proporción al ancho.
  const coverScale = Math.min(1, trimOf(spec).width / 210);
  const nameSize = Math.round(
    Math.min(
      COVER_NAME_MAX_PT,
      COVER_NAME_WIDTH_PT / Math.max(Array.from(`${name}${suffix}`).length, 4),
    ) * coverScale,
  );
  const smallSize = Math.round(COVER_SMALL_PT * coverScale);
  const letters = letterJitter(name)
    .map(
      (letter) =>
        `<span class="l" style="transform:translateY(${String(letter.shift)}em) rotate(${String(letter.rotate)}deg)">${escapeHtml(letter.char)}</span>`,
    )
    .join('');
  // El posesivo del inglés va en minúscula («TOM's»), como en la web.
  const tail = suffix
    ? `<span class="l" style="text-transform:none">${escapeHtml(suffix)}</span>`
    : '';
  const small = (text: string) =>
    text
      ? `<span class="cover-small" style="font-size:${String(smallSize)}pt">${escapeHtml(text)}</span>`
      : '';

  // Libro para colorear: sello en la tapa, que va a color (DECISIONS 283).
  const seal =
    book.contentType === 'coloring'
      ? `<span class="seal" style="font-size:${String(Math.round(20 * coverScale))}pt">${escapeHtml(text(book, 'coloringSeal'))}</span>`
      : '';
  return `<img class="art" src="${book.cover}" alt="">${seal}
  <div class="title-band" style="padding-top:${String(spec.bleedMm + spec.safeMm)}mm"><h1 class="title" aria-label="${escapeHtml(book.title)}">${small(before)}<span class="cover-name" style="font-size:${String(nameSize)}pt">${letters}${tail}</span>${small(after)}</h1></div>`;
}

/**
 * Contratapa: sinopsis, para quién es, QR a StoryNido y, en imprenta, la zona libre (blanca)
 * donde la imprenta pone el código de barras.
 */
function backCover(book: LayoutBook, print: boolean): string {
  const synopsis = book.synopsis ? `<p class="synopsis">${escapeHtml(book.synopsis)}</p>` : '';
  const qr = book.qr
    ? `<div class="qr">${book.qr.svg}<span>${escapeHtml(book.qr.label)}</span></div>`
    : '';
  return `<div class="back">
    <p style="font-family:'Fraunces',serif;font-weight:600;font-size:22pt">${escapeHtml(book.title)}</p>
    ${synopsis}
    <p style="font-family:'Fraunces',serif;font-style:italic;font-size:14pt;color:#79518c">${escapeHtml(text(book, 'storyFor'))}</p>
    <div style="margin-top:auto;display:flex;flex-direction:column;gap:5mm">
      ${qr}
      <p style="font-family:'Fraunces',serif;font-weight:600;font-size:16pt">StoryNido <span style="font-family:'Nunito Sans',sans-serif;font-weight:400;font-size:10pt;color:#69616c">· ${escapeHtml(text(book, 'back'))}</span></p>
    </div>
  </div>${print ? '<div class="barcode-zone" data-zone="barcode"></div>' : ''}`;
}

/** Página para dibujar: completa el mínimo de páginas de la imprenta (también es actividad). */
function drawingPage(book: LayoutBook): string {
  return `<section class="page" data-label="dibujos"><div style="position:absolute;inset:0;display:flex;flex-direction:column;gap:5mm;padding:22mm 18mm"><p style="font-family:'Fraunces',serif;font-weight:600;font-size:22pt;color:#79518c">${escapeHtml(text(book, 'drawings'))}</p><p style="font-size:11pt;color:#69616c">${escapeHtml(text(book, 'drawingsHint'))}</p><div style="flex:1;border:1.5mm dashed #d8c1f2;border-radius:6mm"></div></div></section>`;
}

/** Interior del libro: dedicatoria, páginas, actividades, páginas para dibujar y fin. */
export function interiorPages(book: LayoutBook, spec: FormatSpec): string[] {
  const dedication = book.dedication ?? text(book, 'dedicationFor');
  return [
    `<section class="page" data-label="dedicatoria"><div class="center"><p style="font-family:'Fraunces',serif;font-style:italic;font-size:20pt;line-height:1.5;max-width:130mm">${escapeHtml(dedication)}</p></div></section>`,
    ...book.pages.flatMap((page, index) => storyPage(book, spec, page, index + 1)),
    ...book.activities.map((activity, index) => activityPage(book, activity, index)),
    ...Array.from({ length: book.fillerPages ?? 0 }, () => drawingPage(book)),
    `<section class="page" data-label="fin"><div class="center" style="gap:6mm"><p style="font-family:'Fraunces',serif;font-weight:600;font-size:40pt">${escapeHtml(text(book, 'end'))}</p><p style="font-size:11pt;color:#69616c">${escapeHtml(text(book, 'madeFor'))}</p>${book.educationalNotice ? `<p class="notice" style="margin-top:10mm;max-width:130mm;font-size:9pt;line-height:1.4;color:#69616c">${escapeHtml(text(book, 'notice'))}</p>` : ''}<p class="credits" style="margin-top:${book.educationalNotice ? '4mm' : '10mm'};max-width:130mm;font-size:8pt;line-height:1.4;color:#69616c">${escapeHtml(text(book, 'credits', { year: new Date().getFullYear() }))}</p></div></section>`,
  ];
}

function document(
  spec: FormatSpec,
  size: { width: number; height: number },
  pages: string[],
): string {
  return `<!doctype html><html><head><meta charset="utf-8"><style>${baseCss(spec, size)}</style></head><body>${pages.join('\n')}${FIT_SCRIPT}</body></html>`;
}

/**
 * Texto frente a lámina (9 años en adelante): con la portada como página 1, cada ilustración caía
 * frente al texto de la escena siguiente al ver el PDF a doble página (25 nov 2026). Una guarda en
 * blanco después de la portada deja cada texto a la izquierda y su lámina a la derecha.
 */
export function needsEndpaper(book: LayoutBook): boolean {
  return book.pages.some((page) => page.layout?.kind === 'facing');
}

/** Digital: portada, interior y contratapa en un solo PDF de pantalla. */
export function digitalHtml(
  book: LayoutBook,
  spec: FormatSpec,
  // El grapado comparte este PDF pero su cuenta de páginas la fija la imprenta: va sin guarda.
  endpaper: boolean = needsEndpaper(book),
): string {
  return document(spec, pageSizeMm(spec), [
    `<section class="page" data-label="portada">${coverFront(book, spec)}</section>`,
    ...(endpaper ? ['<section class="page" data-label="guarda"></section>'] : []),
    ...interiorPages(book, spec),
    `<section class="page" data-label="contratapa">${backCover(book, false)}</section>`,
  ]);
}

/** Imprenta: el interior en un PDF y las tapas en otro (contratapa + lomo + portada). */
export function printInteriorHtml(book: LayoutBook, spec: FormatSpec): string {
  return document(spec, pageSizeMm(spec), interiorPages(book, spec));
}

/** Pliego de tapa: la geometría la da la imprenta (lomo y vuelta según páginas y papel). */
export type CoverGeometry = NonNullable<PrintFileSpec['cover']>;

/** Pliego genérico (imprentas sin especificación propia): sangrado común y lomo aproximado. */
export function defaultCoverGeometry(spec: FormatSpec, interiorCount: number): CoverGeometry {
  const spine = spineMm(interiorCount, spec.format);
  return {
    widthMm: 2 * trimOf(spec).width + spine + 2 * spec.bleedMm,
    heightMm: trimOf(spec).height + 2 * spec.bleedMm,
    spineLeftMm: trimOf(spec).width + spec.bleedMm,
    spineWidthMm: spine,
    edgeMm: spec.bleedMm,
  };
}

export function printCoverHtml(
  book: LayoutBook,
  spec: FormatSpec,
  cover: CoverGeometry,
  // Zona blanca para el código de barras (Gelato no la usa: lo imprime en la última página).
  barcodeZone = true,
): string {
  const { widthMm: width, heightMm: height, spineLeftMm: left, spineWidthMm: spine } = cover;
  // Los márgenes del texto se miden desde el corte: en tapa dura, la vuelta es más ancha.
  const coverSpec: FormatSpec = { ...spec, bleedMm: cover.edgeMm };
  return document(coverSpec, { width, height }, [
    `<section class="page" data-label="tapas" style="width:${String(width)}mm;height:${String(height)}mm">
  <div style="position:absolute;left:0;top:0;bottom:0;width:${String(left)}mm">${backCover(book, barcodeZone)}</div>
  <div style="position:absolute;left:${String(left)}mm;top:0;bottom:0;width:${String(spine)}mm;background:#79518c;display:flex;align-items:center;justify-content:center">
    <p style="transform:rotate(90deg);white-space:nowrap;color:#fff;font-family:'Amatic SC','Fraunces',serif;font-weight:700;font-size:${String(Math.min(13, spine * 2))}pt">${escapeHtml(book.title)}</p>
  </div>
  <div style="position:absolute;left:${String(left + spine)}mm;top:0;bottom:0;right:0;overflow:hidden">${coverFront(book, coverSpec)}</div>
</section>`,
  ]);
}
