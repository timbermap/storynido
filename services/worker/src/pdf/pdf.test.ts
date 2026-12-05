import type { Browser } from 'playwright-core';
import { bookLayout, letterJitter, pageLayout, storyTypography } from '@storynido/shared';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { blend, contrastRatio } from './contrast';
import { mazeSvg } from './maze';
import { textPlacements } from './placement';
import { chromePath, launchBrowser, renderPdf, renderPng } from './render';
import { INVITATION_IMAGE_SIZE, invitationImageHtml } from './kit';
import { FORMAT_SPECS, pageSizeMm, printablePages } from './spec';
import {
  DENSITY_LAYOUT,
  CALM_ALPHA,
  INK,
  MINI_PANEL_ALPHA,
  PANEL_ALPHA,
  PAPER,
  digitalHtml,
  interiorPages,
  printInteriorHtml,
  type LayoutBook,
} from './templates';
import { effectiveDpi, validatePdf } from './validate';

describe('reglas de maquetación', () => {
  it('el texto sobre el panel tiene contraste AA incluso sobre una ilustración negra', () => {
    expect(contrastRatio(INK, PAPER)).toBeGreaterThan(12);
    expect(contrastRatio(INK, blend(PAPER, PANEL_ALPHA))).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(INK, blend(PAPER, MINI_PANEL_ALPHA))).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(INK, blend(PAPER, CALM_ALPHA))).toBeGreaterThanOrEqual(4.5);
  });

  it('el panel de texto nunca tapa más de la mitad de la ilustración', () => {
    for (const layout of Object.values(DENSITY_LAYOUT)) {
      expect(layout.panelPct).toBeLessThanOrEqual(50);
      expect(layout.minPt).toBeGreaterThanOrEqual(10);
    }
  });

  it('las reglas de la imprenta marcan el libro como solo digital si no cumple', () => {
    expect(printablePages(FORMAT_SPECS.softcover, 12)).toBe(true);
    expect(printablePages(FORMAT_SPECS.softcover, 13)).toBe(false);
    expect(printablePages(FORMAT_SPECS.hardcover, 12)).toBe(false);
    expect(printablePages(FORMAT_SPECS.digital, 7)).toBe(true);
  });

  it('una ilustración 2K da al menos 200 dpi a página completa con sangrado', () => {
    const width = pageSizeMm(FORMAT_SPECS.hardcover).width;
    expect(effectiveDpi(1792, width)).toBeGreaterThan(200);
    expect(effectiveDpi(896, width)).toBeLessThan(FORMAT_SPECS.hardcover.minDpi);
  });

  it('el texto va en la región más calma de la ilustración', async () => {
    // Arriba liso (cielo), abajo con mucho detalle (personajes): el texto va arriba.
    const busyBottom = await sharp({
      create: { width: 300, height: 400, channels: 3, background: { r: 180, g: 200, b: 240 } },
    })
      .composite([
        {
          input: Buffer.from(
            `<svg width="300" height="200"><pattern id="p" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#222"/></pattern><rect width="300" height="200" fill="url(#p)"/></svg>`,
          ),
          top: 200,
          left: 0,
        },
      ])
      .png()
      .toBuffer();
    const [placement] = await textPlacements([{ image: busyBottom, words: 80 }], {
      allowCorners: false,
    });
    expect(placement).toBe('top');
    // Textos cortos pueden ir en una esquina; nunca se repite igual si hay otra parecida.
    const flat = await sharp({
      create: { width: 300, height: 400, channels: 3, background: { r: 200, g: 200, b: 200 } },
    })
      .png()
      .toBuffer();
    const many = await textPlacements(
      [flat, flat, flat].map((image) => ({ image, words: 20 })),
      { allowCorners: true },
    );
    expect(many[0]).toBe('bottom');
    expect(many[1]).not.toBe('bottom');
  });

  it('el laberinto es determinístico y tiene entrada y salida', () => {
    expect(mazeSvg(8, 10, 42)).toBe(mazeSvg(8, 10, 42));
    expect(mazeSvg(8, 10, 42)).not.toBe(mazeSvg(8, 10, 43));
    expect(mazeSvg(8, 10, 42)).toContain('<circle');
  });
});

// El render necesita Chromium (Chrome en la Mac, google-chrome en CI, chromium en Docker).
describe.skipIf(!chromePath())('PDF', () => {
  let browser: Browser;
  let image: string;

  beforeAll(async () => {
    browser = await launchBrowser();
    const jpeg = await sharp({
      create: { width: 900, height: 1200, channels: 3, background: { r: 200, g: 180, b: 230 } },
    })
      .jpeg()
      .toBuffer();
    image = `data:image/jpeg;base64,${jpeg.toString('base64')}`;
  }, 30_000);

  afterAll(async () => {
    await browser.close();
  });

  it('la invitación para WhatsApp sale como PNG de 1080×1350', async () => {
    const png = await renderPng(
      browser,
      invitationImageHtml({
        language: 'es',
        childName: 'Sofi',
        title: 'Un día especial',
        occasion: 'birthday',
        turningAge: 6,
        eventDate: '2026-12-05',
        invitation: { time: '17 h', place: 'Casa de la abuela' },
        cover: image,
        paper: 'a4',
      }),
      INVITATION_IMAGE_SIZE,
    );
    const meta = await sharp(png).metadata();
    expect(meta.format).toBe('png');
    expect({ width: meta.width, height: meta.height }).toEqual(INVITATION_IMAGE_SIZE);
  }, 30_000);

  const book = (overrides: Partial<LayoutBook> = {}): LayoutBook => ({
    language: 'es',
    title: 'La gran aventura de Martín',
    childName: 'Martín',
    dedication: 'Para Martín, que sueña con las estrellas.',
    contentType: 'story',
    density: 'balanced',
    readingLevel: 'developing',
    cover: image,
    pages: Array.from({ length: 4 }, (_, index) => ({
      text: `Martín vive la página ${String(index + 1)} de su aventura con su perro Rocco y mira la luna.`,
      image,
    })),
    activities: [
      {
        kind: 'maze',
        title: 'Ayuda a Martín',
        instructions: 'Llega al cohete.',
        items: ['Martín'],
        illustrationPrompt: null,
      },
      {
        kind: 'match',
        title: 'Une',
        instructions: 'Une cada uno.',
        items: ['Martín', 'Rocco', 'Luna'],
        illustrationPrompt: null,
      },
    ],
    ...overrides,
  });

  it('Profesionales: el cierre lleva el aviso de material educativo no clínico', () => {
    const spec = FORMAT_SPECS.digital;
    const last = (overrides: Partial<LayoutBook>) => interiorPages(book(overrides), spec).join('');
    expect(last({})).not.toContain('class="notice"');
    const pro = last({ educationalNotice: true });
    expect(pro).toContain('Material educativo creado con StoryNido');
    expect(pro).toContain('intervención profesional o clínica');
    // Todos los libros dicen que se hicieron con IA y la licencia de uso.
    expect(last({})).toContain('inteligencia artificial');
    expect(last({})).toContain('no se permite su reventa');
    expect(last({ educationalNotice: true, language: 'en' })).toContain(
      'professional or clinical intervention',
    );
  });

  it('portada con letra a mano: el nombre grande, cada letra con el mismo giro que la web', () => {
    const html = digitalHtml(book(), FORMAT_SPECS.digital);
    expect(html).toContain("font-family:'Amatic SC'");
    expect(html).toMatch(
      /<span class="cover-small" style="font-size:\d+pt">La gran aventura de<\/span>/,
    );
    const [first] = letterJitter('Martín');
    expect(html).toContain(
      `<span class="l" style="transform:translateY(${String(first?.shift)}em) rotate(${String(first?.rotate)}deg)">M</span>`,
    );
    // El nombre no se repite debajo del título (antes salía dos veces).
    expect(html.match(/class="cover-name"/g)).toHaveLength(1);
  });

  it('la coma del título queda pegada al nombre, nunca al principio de la línea (libro de Sebas)', () => {
    const html = digitalHtml(
      book({ title: "Sebas, Champion's Goal!", childName: 'Sebas' }),
      FORMAT_SPECS.digital,
    );
    expect(html).toContain('<span class="l" style="text-transform:none">,</span></span>');
    expect(html).toMatch(
      /<span class="cover-small" style="font-size:\d+pt">Champion&#39;s Goal!<\/span>/,
    );
    expect(html).not.toMatch(/class="cover-small"[^>]*>,/);
  });

  it('mini cuento: la tapa con la letra a mano de la muestra, letra más grande y panel más liviano', () => {
    const regular = digitalHtml(book(), FORMAT_SPECS.digital);
    const mini = digitalHtml(book({ mini: true }), FORMAT_SPECS.digital);
    // La misma tapa que se vio en la muestra antes de pagar.
    expect(mini).toContain('<span class="l"');
    expect(mini).not.toContain('title brand');
    expect(mini).toContain('class="panel bottom mini"');
    const fontPt = (html: string) => Number(/data-font-pt="([\d.]+)"/.exec(html)?.[1]);
    expect(fontPt(mini)).toBeGreaterThan(fontPt(regular));
  });

  it('digital con texto frente a lámina: guarda en blanco para que cada texto quede frente a su lámina', () => {
    const facingBook = book({
      pages: [{ text: 'Hola', image, layout: { kind: 'facing', side: 'top' } as const }],
    });
    const labels = (html: string) => [...html.matchAll(/data-label="([^"]+)"/g)].map((m) => m[1]);
    // Portada (1), guarda (2), dedicatoria (3): el texto cae en página par (4) y su lámina en la 5.
    expect(labels(digitalHtml(facingBook, FORMAT_SPECS.digital)).slice(0, 5)).toEqual([
      'portada',
      'guarda',
      'dedicatoria',
      'página 1 (texto)',
      'página 1 (ilustración)',
    ]);
    // El grapado no la lleva (su cuenta de páginas la fija la imprenta), ni el resto de los armados.
    expect(digitalHtml(facingBook, FORMAT_SPECS.digital, false)).not.toContain(
      'data-label="guarda"',
    );
    expect(digitalHtml(book(), FORMAT_SPECS.digital)).not.toContain('data-label="guarda"');
  });

  it('armado por edad: enfrentadas (texto + ilustración), papel fundido y zona calma', () => {
    const spec = FORMAT_SPECS.softcover;
    const words = (count: number) => Array.from({ length: count }, () => 'palabra').join(' ');
    const facing = interiorPages(
      book({
        pages: [0, 1].map(() => ({
          text: words(110),
          image,
          layout: { kind: 'facing', side: 'top' } as const,
        })),
      }),
      spec,
    );
    // Dedicatoria + 2 escenas × 2 páginas + 2 actividades + fin: cada escena ocupa dos páginas.
    expect(facing).toHaveLength(8);
    expect(facing[1]).toContain('data-label="página 1 (texto)"');
    expect(facing[1]).toContain('class="detail"');
    expect(facing[2]).toContain('data-label="página 1 (ilustración)"');
    expect(facing[2]).not.toContain('class="panel');
    const vignette = interiorPages(
      book({ pages: [{ text: words(60), image, layout: { kind: 'vignette', side: 'bottom' } }] }),
      spec,
    ).join('');
    expect(vignette).toContain('class="art vignette bottom"');
    expect(vignette).toContain('class="panel vignette bottom"');
    const calm = interiorPages(
      book({ pages: [{ text: words(20), image, layout: { kind: 'calm', side: 'top' } }] }),
      spec,
    ).join('');
    expect(calm).toContain('class="panel calm top"');
    // Una página sin texto (3 a 6 años): solo la ilustración.
    const textless = interiorPages(
      book({ pages: [{ text: '', image, layout: { kind: 'calm', side: 'top' } }] }),
      spec,
    );
    expect(textless[1]).not.toContain('class="panel');
    // Sin armado (pedidos anteriores): el panel de siempre.
    expect(interiorPages(book(), spec).join('')).toContain('class="panel bottom"');
  });

  it('armado por edad: 120 palabras enfrentadas y 60 sobre el papel fundido entran sin desbordar', async () => {
    const spec = FORMAT_SPECS.digital;
    const words = (count: number) =>
      Array.from({ length: count }, (_, index) =>
        index % 9 === 8 ? 'aventura.' : 'aventura',
      ).join(' ');
    const layout = book({
      density: 'rich',
      readingLevel: 'advanced',
      pages: [
        { text: words(120), image, layout: { kind: 'facing', side: 'top' } },
        { text: words(60), image, layout: { kind: 'vignette', side: 'bottom' } },
        { text: words(30), image, layout: { kind: 'calm', side: 'top' } },
      ],
    });
    const result = await renderPdf(browser, digitalHtml(layout, spec), pageSizeMm(spec), {
      bleedMm: 0,
      title: layout.title,
    });
    expect(result.overflow).toEqual([]);
  }, 30_000);

  it('letra por edad: Quicksand de 0 a 6 (MAYÚSCULAS solo 5-6 en es), Andika de 7 a 8; sin ella, como siempre', () => {
    const small = digitalHtml(
      book({ typography: storyTypography('3-4', '3-4', 'es') }),
      FORMAT_SPECS.digital,
    );
    expect(small).toContain('class="story f-quicksand"');
    expect(
      digitalHtml(book({ typography: storyTypography('5-6', '5-6', 'es') }), FORMAT_SPECS.digital),
    ).toContain('class="story f-quicksand upper"');
    expect(small).toContain("font-family:'Quicksand'");
    expect(small).toContain('data-font-pt="26.00"');
    // El tamaño de la franja reemplaza la escala por nivel y la del mini cuento.
    const mini = digitalHtml(
      book({ mini: true, typography: storyTypography('3-4', '3-4', 'es') }),
      FORMAT_SPECS.digital,
    );
    expect(mini).toContain('data-font-pt="26.00"');
    const english = digitalHtml(
      book({ language: 'en', typography: storyTypography('3-4', '3-4', 'en') }),
      FORMAT_SPECS.digital,
    );
    expect(english).toContain('class="story f-quicksand"');
    const reader = digitalHtml(
      book({ typography: storyTypography('7-8', '7-8', 'es') }),
      FORMAT_SPECS.digital,
    );
    expect(reader).toContain('class="story f-andika"');
    expect(digitalHtml(book(), FORMAT_SPECS.digital)).toContain('<div class="story">');
  });

  it('página sin texto: solo la ilustración, sin panel', () => {
    const pages = interiorPages(
      book({
        pages: [
          { text: 'Martín sube al cohete.', image },
          { text: '', image },
        ],
      }),
      FORMAT_SPECS.digital,
    );
    const wordless = pages.find((page) => page.includes('data-label="página 2"')) ?? '';
    expect(wordless).toContain('data-wordless="true"');
    expect(wordless).not.toContain('class="panel');
  });

  it('colorear: el texto va en una franja debajo del dibujo y la tapa lleva el sello (DECISIONS 283)', async () => {
    const coloring = book({
      contentType: 'coloring',
      typography: storyTypography('3-4', '3-4', 'es'),
      activities: [],
      pages: [{ text: 'Lu sube al cohete de cartón y mira las estrellas.', image }],
    });
    const html = digitalHtml(coloring, FORMAT_SPECS.digital);
    expect(html).toContain('class="art strip"');
    expect(html).toContain('class="strip-band"');
    expect(html).not.toContain('class="panel top');
    expect(html).toContain('Para colorear');
    const spec = FORMAT_SPECS.softcover;
    const result = await renderPdf(browser, printInteriorHtml(coloring, spec), pageSizeMm(spec), {
      bleedMm: spec.bleedMm,
      title: coloring.title,
    });
    expect(result.overflow).toEqual([]);
  }, 60_000);

  it('colorear: un pie largo agranda la franja y nunca se sale de la hoja (DECISIONS 285)', async () => {
    const long =
      'Lu se acomoda los anteojos y se prepara para el gran viaje espacial. ¡Giro, pirueta y salto! Su cohete de cartón brilla bajo las estrellas mientras saluda a la luna y a todos sus amigos del barrio.';
    for (const spec of [FORMAT_SPECS.softcover, FORMAT_SPECS.booklet]) {
      const coloring = book({
        contentType: 'coloring',
        typography: storyTypography('3-4', '3-4', 'es'),
        activities: [],
        pages: [{ text: long, image }],
      });
      const html = printInteriorHtml(coloring, spec);
      expect(html).toContain('class="strip-band" style="height:38%"');
      const result = await renderPdf(browser, html, pageSizeMm(spec), {
        bleedMm: spec.bleedMm,
        title: coloring.title,
      });
      expect(result.overflow).toEqual([]);
    }
  }, 90_000);

  it('el tope de palabras de cada franja entra con su letra y su armado por edad', async () => {
    const words = (count: number) =>
      Array.from({ length: count }, (_, index) => (index % 3 ? 'mariposa' : 'Martín')).join(' ');
    const failures: string[] = [];
    for (const [band, age, cap, spec] of [
      ['0-2', 1, 10, FORMAT_SPECS.softcover],
      ['3-4', 4, 30, FORMAT_SPECS.booklet],
      ['3-4', 4, 30, FORMAT_SPECS.softcover],
      ['5-6', 6, 50, FORMAT_SPECS.booklet],
      ['5-6', 6, 50, FORMAT_SPECS.softcover],
      ['7-8', 8, 80, FORMAT_SPECS.softcover],
      ['9+', 10, 140, FORMAT_SPECS.softcover],
    ] as const) {
      const layout = book({
        density: 'balanced',
        typography: storyTypography(band, band, 'es'),
        activities: [],
        // El armado que tendría el libro: arriba y abajo, como las páginas impares y pares.
        pages: [1, 2].map((pageIndex) => ({
          text: words(cap),
          image,
          layout: pageLayout({ layout: bookLayout(age, 'story'), words: cap, pageIndex }),
        })),
      });
      const result = await renderPdf(browser, printInteriorHtml(layout, spec), pageSizeMm(spec), {
        bleedMm: spec.bleedMm,
        title: layout.title,
      });
      failures.push(...result.overflow.map((page) => `${band} ${spec.format} ${page}`));
    }
    expect(failures).toEqual([]);
    // Y con el panel de siempre (colorear, libros sin armado), también en una esquina.
    const overlay = book({
      density: 'rich',
      typography: storyTypography('5-6', '5-6', 'es'),
      activities: [],
      pages: (['bottom', 'top-left'] as const).map((placement) => ({
        text: words(50),
        image,
        placement,
      })),
    });
    const spec = FORMAT_SPECS.softcover;
    const result = await renderPdf(browser, printInteriorHtml(overlay, spec), pageSizeMm(spec), {
      bleedMm: spec.bleedMm,
      title: overlay.title,
    });
    expect(result.overflow).toEqual([]);
  }, 90_000);

  it('mínimo de la imprenta: páginas para dibujar antes del cierre', () => {
    const spec = FORMAT_SPECS.softcover;
    const plain = interiorPages(book(), spec);
    const padded = interiorPages(book({ fillerPages: 4 }), spec);
    expect(padded).toHaveLength(plain.length + 4);
    expect(padded.at(-1)).toContain('data-label="fin"');
    expect(padded.filter((page) => page.includes('data-label="dibujos"'))).toHaveLength(4);
    expect(padded[padded.length - 2]).toContain('Mis dibujos');
  });

  it('digital: páginas, tamaño 21×28 y tipografías embebidas', async () => {
    const spec = FORMAT_SPECS.digital;
    const layout = book();
    const result = await renderPdf(browser, digitalHtml(layout, spec), pageSizeMm(spec), {
      bleedMm: 0,
      title: layout.title,
    });
    expect(result.overflow).toEqual([]);
    // Portada + dedicatoria + 4 páginas + 2 actividades + fin + contratapa.
    const check = await validatePdf(result.pdf, {
      pages: 10,
      widthMm: 210,
      heightMm: 280,
      bleedMm: 0,
    });
    expect(check).toEqual({ ok: true, errors: [], pageCount: 10 });
  }, 30_000);

  it('imprenta: página con sangrado de 3 mm y área de corte marcada', async () => {
    const spec = FORMAT_SPECS.softcover;
    const layout = book();
    const size = pageSizeMm(spec);
    const result = await renderPdf(browser, printInteriorHtml(layout, spec), size, {
      bleedMm: spec.bleedMm,
      title: layout.title,
    });
    expect(size).toEqual({ width: 216, height: 286 });
    const check = await validatePdf(result.pdf, {
      pages: interiorPages(layout, spec).length,
      widthMm: 216,
      heightMm: 286,
      bleedMm: 3,
    });
    expect(check.ok).toBe(true);
    // Una página de otro tamaño o sin sangrado no pasa.
    const wrong = await validatePdf(result.pdf, {
      pages: 99,
      widthMm: 210,
      heightMm: 280,
      bleedMm: 5,
    });
    expect(wrong.ok).toBe(false);
    expect(wrong.errors.join(' ')).toMatch(/páginas: .* en vez de 99/);
    expect(wrong.errors.join(' ')).toContain('sangrado');
  }, 30_000);

  it('el texto que no entra ni con la letra mínima bloquea la maquetación', async () => {
    const spec = FORMAT_SPECS.digital;
    const layout = book({
      density: 'visual',
      pages: [{ text: 'Una frase muy larga. '.repeat(120), image }],
      activities: [],
    });
    const result = await renderPdf(browser, digitalHtml(layout, spec), pageSizeMm(spec), {
      bleedMm: 0,
      title: layout.title,
    });
    expect(result.overflow).toEqual(['página 1']);
  }, 30_000);
});
