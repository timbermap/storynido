'use client';

import { ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

import {
  bandArtRatio,
  splitCoverTitle,
  stripArtPct,
  stripFontScale,
  vignetteArtPct,
  vignetteMaskStop,
  type StoryTypography,
} from '@storynido/shared';

import { CoverTitle } from '@/components/stories/story-cover';
import { cn } from '@/lib/utils';

export interface ViewerPage {
  key: string;
  kind: 'cover' | 'dedication' | 'story' | 'end';
  /** Ilustración (URL firmada con marca de agua o imagen pública de ejemplo). */
  imageUrl: string | null;
  text: string | null;
  /** Número de página del cuento (solo kind = story). */
  number?: number;
  /** Sello de la tapa («Para colorear», DECISIONS 283). */
  seal?: string;
  /** La imagen ya trae el texto armado (ejemplos de la mesa, DECISIONS 348): se muestra sola. */
  composed?: boolean;
  /** Armado en el libro (page-layout.ts): la página se ve igual que en el PDF. */
  layout?: {
    kind: 'facing' | 'band' | 'calm' | 'vignette' | 'strip' | 'overlay';
    side: 'top' | 'bottom';
    /** Alto (%) de la zona del texto y letra (pt) con que entra, medidos con el texto real. */
    zonePct?: number;
    fontPt?: number;
    /** Forma del dibujo de una página `band` (DECISIONS 354). */
    art?: '4:3' | '1:1';
  };
}

const STORY_FONT_CLASS: Record<StoryTypography['font'], string> = {
  quicksand: 'font-display font-bold',
  andika: 'font-[family-name:var(--font-story-reader)]',
  fraunces: 'font-[family-name:var(--font-story-serif)] font-medium',
};

/**
 * Clases del texto del cuento con la letra por edad (la misma del PDF, en escala de pantalla).
 * Sin tipografía (muestras anteriores), la de siempre.
 */
export function storyTextClass(typography: StoryTypography | null | undefined): string {
  if (!typography) return 'font-display text-lg leading-relaxed sm:text-xl';
  const size =
    typography.maxPt >= 30
      ? 'text-3xl leading-snug sm:text-4xl'
      : typography.maxPt >= 22
        ? 'text-2xl leading-snug sm:text-3xl'
        : typography.maxPt >= 18
          ? 'text-xl leading-normal sm:text-2xl'
          : typography.maxPt >= 15
            ? 'text-lg leading-relaxed sm:text-xl'
            : 'text-base leading-relaxed sm:text-lg';
  return cn(storyFontClass(typography), size);
}

/** Familia y mayúsculas de la letra por edad. */
export function storyFontClass(typography: StoryTypography): string {
  return cn(STORY_FONT_CLASS[typography.font], typography.uppercase && 'uppercase tracking-wide');
}

/**
 * Tamaño en la página del visor, proporcional al ancho como en el PDF (la misma escala que el
 * armado por edad: 15,5 pt ≈ 3,9 % del ancho).
 */
export function storyFontSize(
  typography: StoryTypography,
  caption = false,
  /** Letra medida para que el texto entre en su zona (page-layout.ts); si no, la de la edad. */
  fittedPt?: number,
): string {
  // Pie de un dibujo para colorear: la letra mínima de la franja (DECISIONS 283).
  const pt = fittedPt ?? (caption ? typography.minPt : typography.maxPt);
  const cqw = (pt * 0.25).toFixed(2);
  const max = (pt / 13).toFixed(2);
  return `clamp(0.8rem, ${cqw}cqw, ${max}rem)`;
}

/**
 * Ilustraciones de ejemplo para las páginas todavía sin ilustrar (no cuestan nada: son
 * imágenes fijas de la historia y del estilo, con otro protagonista).
 */
export interface ViewerExamples {
  cover: string | null;
  /** Páginas de ejemplo del estilo: cada página sin ilustrar muestra una distinta (en rueda). */
  pages: readonly string[];
  /** Rótulo sobre el ejemplo ("Ejemplo del estilo · el protagonista será Luci"). */
  label: string;
}

/**
 * Visor del libro tipo "Echar un vistazo": todas las páginas en un carrusel, con flechas,
 * teclado, deslizamiento en el celular y miniaturas. Las páginas sin ilustración muestran su
 * texto real y el lugar de la ilustración pendiente.
 */
export function BookViewer({
  title,
  coverName,
  pages,
  imageAlt,
  lockedLabel,
  badge,
  actions,
  onPageChange,
  examples,
  typography,
  bookPages,
}: {
  title: string;
  /** Nombre del protagonista: en la portada va grande, con letra a mano. */
  coverName?: string;
  pages: ViewerPage[];
  imageAlt: (page: ViewerPage) => string;
  /** Texto del lugar de una ilustración pendiente. */
  lockedLabel: string;
  /** Rótulo opcional sobre la página ("Ejemplo"). */
  badge?: string;
  /** Acciones de la página visible (editar texto, otra ilustración). */
  actions?: (page: ViewerPage) => ReactNode;
  onPageChange?: (page: ViewerPage) => void;
  examples?: ViewerExamples;
  /** Letra del cuento por edad (la del PDF); sin ella, la de siempre. */
  typography?: StoryTypography | null;
  /**
   * Páginas del libro terminado. Con ellas el contador cuenta páginas del libro y no pantallas:
   * con texto y dibujo enfrentados una pantalla son dos páginas (16 páginas, «10 de 10»).
   */
  bookPages?: number;
}) {
  const t = useTranslations('Viewer');
  const [index, setIndex] = useState(0);
  const touchStart = useRef<number | null>(null);
  const thumbsRef = useRef<HTMLOListElement>(null);
  const current = pages[Math.min(index, pages.length - 1)];
  const total = pages.length;

  const go = (next: number) => {
    const clamped = Math.min(Math.max(next, 0), total - 1);
    setIndex(clamped);
    const page = pages[clamped];
    if (page) onPageChange?.(page);
  };

  // La miniatura actual queda centrada en la tira. Solo se desplaza la tira: scrollIntoView
  // movía toda la página hasta el visor al cargar (en el celular, la ficha abría a la mitad).
  useEffect(() => {
    const strip = thumbsRef.current;
    const item = strip?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!strip || !item) return;
    strip.scrollTo({
      left: item.offsetLeft - strip.clientWidth / 2 + item.clientWidth / 2,
      behavior: 'smooth',
    });
  }, [index]);

  if (!current) return null;

  // Primera página del libro de cada pantalla (la tapa no cuenta): dedicatoria 1, cada escena una
  // o dos (enfrentadas), el fin al final.
  const firstPage = (position: number): number =>
    pages
      .slice(0, position)
      .reduce(
        (sum, page) =>
          page.kind === 'cover'
            ? sum
            : sum + (page.kind === 'story' && page.layout?.kind === 'facing' ? 2 : 1),
        1,
      );
  const counter = (page: ViewerPage, position: number): string => {
    if (!bookPages) return t('counter', { current: position + 1, total });
    if (page.kind === 'cover') return '';
    const from = page.kind === 'end' ? bookPages : Math.min(firstPage(position), bookPages);
    return page.kind === 'story' && page.layout?.kind === 'facing' && from < bookPages
      ? t('bookPages', { from, to: from + 1, total: bookPages })
      : t('bookPage', { page: from, total: bookPages });
  };
  const status = (page: ViewerPage, position: number): string =>
    [label(page), counter(page, position)].filter(Boolean).join(' · ');

  const label = (page: ViewerPage) =>
    page.kind === 'cover'
      ? t('cover')
      : page.kind === 'dedication'
        ? t('dedication')
        : page.kind === 'end'
          ? t('end')
          : // Con el total del libro, el contador ya dice «Página 9 de 12»: sin «Página 8 · …»
            // (la escena 8 es la página 9 del libro, y dos números distintos confundían).
            bookPages
            ? ''
            : t('page', { number: page.number ?? 0 });

  return (
    <section
      aria-roledescription="carrusel"
      aria-label={t('label')}
      className="min-w-0 rounded-2xl bg-[#f4ede6] p-3 sm:p-5"
    >
      <div
        tabIndex={0}
        role="group"
        aria-roledescription="página"
        aria-label={status(current, index)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') go(index + 1);
          if (event.key === 'ArrowLeft') go(index - 1);
        }}
        onPointerDown={(event) => {
          touchStart.current = event.clientX;
        }}
        onPointerUp={(event) => {
          if (touchStart.current === null) return;
          const delta = event.clientX - touchStart.current;
          touchStart.current = null;
          if (Math.abs(delta) > 50) go(index + (delta < 0 ? 1 : -1));
        }}
        className="relative rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <PageSpread
          page={current}
          title={title}
          coverName={coverName}
          alt={imageAlt(current)}
          lockedLabel={lockedLabel}
          badge={badge}
          examples={examples}
          noDedication={t('noDedication')}
          theEnd={t('theEnd')}
          wordless={t('wordless')}
          typography={typography}
        />
        <button
          type="button"
          onClick={() => {
            go(index - 1);
          }}
          disabled={index === 0}
          aria-label={t('prev')}
          className="absolute top-1/2 left-1 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-card/90 shadow-md transition hover:bg-card disabled:opacity-0 sm:-left-3"
        >
          <ChevronLeft aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => {
            go(index + 1);
          }}
          disabled={index === total - 1}
          aria-label={t('next')}
          className="absolute top-1/2 right-1 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-card/90 shadow-md transition hover:bg-card disabled:opacity-0 sm:-right-3"
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm font-bold text-muted-foreground">
          {status(current, index)}
        </p>
        {actions?.(current)}
      </div>

      <nav aria-label={t('thumbnails')} className="mt-3">
        <ol ref={thumbsRef} className="relative flex gap-2 overflow-x-auto pb-2">
          {pages.map((page, position) => (
            <li key={page.key} className="shrink-0">
              <button
                type="button"
                aria-current={position === index ? 'page' : undefined}
                aria-label={
                  // Mismo número que se ve en la miniatura: la página del libro, no la escena.
                  page.kind === 'story' && bookPages
                    ? t('page', { number: Math.min(firstPage(position), bookPages) })
                    : label(page)
                }
                onClick={() => {
                  go(position);
                }}
                className={cn(
                  'grid h-16 w-12 place-items-center overflow-hidden rounded-md border-2 bg-card text-[0.65rem] font-bold text-muted-foreground transition',
                  // Página todavía sin dibujar: el mismo fondo suave de la página bloqueada, no un
                  // cuadrado blanco que parece roto (DECISIONS 365).
                  page.kind === 'story' &&
                    !page.imageUrl &&
                    'bg-gradient-to-br from-[#ece6fb] to-[#fde4dc] text-foreground/50',
                  position === index
                    ? 'border-primary'
                    : 'border-transparent hover:border-primary/40',
                )}
              >
                {page.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={page.imageUrl} alt="" className="size-full object-cover" />
                ) : (
                  <span aria-hidden="true">
                    {page.kind === 'story'
                      ? // El mismo número que el contador: la página del libro, no la escena.
                        bookPages
                        ? Math.min(firstPage(position), bookPages)
                        : page.number
                      : page.kind === 'end'
                        ? '✦'
                        : '♡'}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ol>
      </nav>
    </section>
  );
}

function exampleFor(page: ViewerPage, examples?: ViewerExamples) {
  const pages = examples?.pages ?? [];
  const src =
    page.kind === 'cover'
      ? examples?.cover
      : pages.length
        ? pages[((page.number ?? 1) - 1) % pages.length]
        : null;
  return examples && src ? { src, label: examples.label } : null;
}

function Illustration({
  src,
  alt,
  lockedLabel,
  example,
}: {
  src: string | null;
  alt: string;
  lockedLabel: string;
  example?: { src: string; label: string } | null;
}) {
  const [exampleFailed, setExampleFailed] = useState(false);
  if (!src && example && !exampleFailed) {
    // Sin ilustración todavía: un ejemplo del estilo, bien rotulado (no es su libro).
    return (
      <div className="relative size-full">
        {/* eslint-disable-next-line @next/next/no-img-element -- imagen pública de ejemplo */}
        <img
          src={example.src}
          alt=""
          className="size-full object-cover opacity-80 saturate-[0.85]"
          draggable={false}
          onError={() => {
            setExampleFailed(true);
          }}
        />
        <span className="absolute inset-x-3 bottom-3 rounded-full bg-card/95 px-3 py-1.5 text-center text-xs font-bold text-primary shadow">
          {example.label}
        </span>
      </div>
    );
  }
  return src ? (
    // URL firmada de corta duración o imagen de ejemplo: no pasa por el optimizador.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className="size-full object-cover" draggable={false} />
  ) : (
    <div className="grid size-full place-items-center bg-[radial-gradient(circle_at_30%_25%,#f1ecfb,#e6ddf6_45%,#ffe3db)] p-6 text-center">
      <span className="grid justify-items-center gap-2 text-sm font-bold text-primary">
        <Lock className="size-6" aria-hidden="true" />
        {lockedLabel}
      </span>
    </div>
  );
}

function PageSpread({
  page,
  title,
  coverName,
  alt,
  lockedLabel,
  badge,
  examples,
  noDedication,
  theEnd,
  wordless,
  typography,
}: {
  page: ViewerPage;
  title: string;
  coverName?: string;
  alt: string;
  lockedLabel: string;
  badge?: string;
  examples?: ViewerExamples;
  noDedication: string;
  theEnd: string;
  wordless: string;
  typography?: StoryTypography | null;
}) {
  const paper =
    'flex min-h-[18rem] flex-col justify-center rounded-xl bg-[#fffaf5] p-6 shadow-[inset_0_0_0_1px_rgb(38_50_74/0.06)] sm:p-10';

  if (page.kind === 'cover') {
    return (
      <div className="[container-type:inline-size] relative mx-auto aspect-[3/4] w-full max-w-sm overflow-hidden rounded-xl shadow-[0_17px_45px_rgb(80_52_84/0.18)]">
        <Illustration
          key={page.key}
          src={page.imageUrl}
          alt={alt}
          lockedLabel={lockedLabel}
          example={exampleFor(page, examples)}
        />
        {/* El título va en la capa tipográfica, nunca dentro de la ilustración: la misma letra a mano
            que el catálogo y el libro impreso, con una veladura suave para que se lea. */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[38%] bg-gradient-to-b from-[#fffaf5]/90 via-[#fffaf5]/60 to-transparent"
        />
        <h3 className="contents">
          <CoverTitle {...splitCoverTitle(title, coverName ?? '')} />
        </h3>
        {page.seal && (
          <span className="absolute right-[5%] bottom-[5%] rotate-[-6deg] rounded-full border-2 border-white bg-primary px-[4cqw] py-[1.6cqw] font-display text-[4.2cqw] font-bold text-primary-foreground shadow-md">
            {page.seal}
          </span>
        )}
        {badge && <Badge>{badge}</Badge>}
      </div>
    );
  }

  if (page.kind === 'dedication' || page.kind === 'end') {
    return (
      <div className={cn(paper, 'mx-auto aspect-[3/4] w-full max-w-sm items-center text-center')}>
        <p className="font-display text-xl leading-relaxed text-muted-foreground italic sm:text-2xl">
          {page.kind === 'end' ? theEnd : (page.text ?? noDedication)}
        </p>
      </div>
    );
  }

  const illustration = (
    <Illustration
      key={page.key}
      src={page.imageUrl}
      alt={alt}
      lockedLabel={lockedLabel}
      example={exampleFor(page, examples)}
    />
  );
  // Letra por edad, la del PDF: el tamaño en proporción al ancho de la página (como el libro).
  const text = typography ? (
    <p
      className={cn(storyFontClass(typography), 'leading-snug whitespace-pre-line')}
      style={{
        fontSize: storyFontSize(
          typography,
          false,
          page.layout?.kind === 'calm' || page.layout?.kind === 'vignette'
            ? page.layout.fontPt
            : undefined,
        ),
      }}
    >
      {page.text}
    </p>
  ) : (
    <p className="font-display text-[clamp(0.8rem,3.9cqw,1.15rem)] leading-relaxed whitespace-pre-line">
      {page.text}
    </p>
  );
  const layout = page.layout;

  // Páginas enfrentadas (como el libro abierto): el texto a la izquierda, con un detalle de la
  // ilustración arriba, y la ilustración entera a la derecha.
  if (!layout || layout.kind === 'facing') {
    return (
      <div className="grid gap-3 md:grid-cols-2">
        {/* La página de texto tiene la misma forma que la ilustración de enfrente (3:4) y la letra
            se achica hasta entrar, como en el PDF (data-max-mm): nunca más larga que el dibujo
            (DECISIONS 372). */}
        <div
          className={cn(
            paper,
            '[container-type:inline-size] aspect-[3/4] min-h-0 gap-[4%] overflow-hidden md:order-1',
            layout && 'justify-start py-[7%] sm:py-[7%]',
          )}
        >
          {layout && (
            <div
              aria-hidden="true"
              className="relative mx-auto aspect-[3/2] w-[60%] shrink-0 overflow-hidden [mask-image:radial-gradient(ellipse_at_center,#000_55%,transparent_72%)] [&_img]:object-[50%_40%]"
            >
              {illustration}
            </div>
          )}
          {layout && (
            <div aria-hidden="true" className="mx-auto h-0.5 w-12 shrink-0 rounded bg-[#d8c9b8]" />
          )}
          <FitText>
            {layout ? (
              text
            ) : (
              <p className={cn(storyTextClass(typography), 'whitespace-pre-line')}>{page.text}</p>
            )}
          </FitText>
        </div>
        <div className="relative aspect-[3/4] overflow-hidden rounded-xl md:order-2">
          {illustration}
          {badge && <Badge>{badge}</Badge>}
        </div>
      </div>
    );
  }

  // Dibujo arriba y texto abajo (DECISIONS 354), igual que el PDF: la ilustración entera con su
  // forma (apaisada o cuadrada) y el texto en su franja de papel, nunca encima. La letra va en la
  // misma proporción que en la hoja impresa (1 pt = 0,168 % del ancho de 21 cm).
  if (layout.kind === 'band') {
    const hasText = Boolean(page.text?.trim());
    if (hasText) {
      const pt = layout.fontPt ?? typography?.maxPt;
      return (
        <div className="[container-type:inline-size] relative mx-auto flex aspect-[3/4] w-full max-w-md flex-col overflow-hidden rounded-xl bg-[#fffaf3] shadow-[0_17px_45px_rgb(80_52_84/0.18)]">
          <div
            className="relative w-full shrink-0"
            style={{ aspectRatio: bandArtRatio(layout.art) === 1 ? '1 / 1' : '4 / 3' }}
          >
            {illustration}
          </div>
          <div
            className={cn(
              'flex flex-1 items-center justify-center px-[8%] pt-[3%] pb-[6%]',
              typography?.uppercase === false ? 'text-left' : 'text-center',
            )}
          >
            {typography && pt ? (
              <p
                className={cn(storyFontClass(typography), 'leading-snug whitespace-pre-line')}
                style={{
                  fontSize: `clamp(0.7rem, ${(pt * 0.168).toFixed(2)}cqw, ${(pt / 13).toFixed(2)}rem)`,
                }}
              >
                {page.text}
              </p>
            ) : (
              text
            )}
          </div>
          {badge && (
            <div className="[&>span]:top-3 [&>span]:bottom-auto">
              <Badge>{badge}</Badge>
            </div>
          )}
        </div>
      );
    }
  }

  // Colorear (DECISIONS 283): el dibujo arriba y el texto en su franja blanca debajo, como en el
  // PDF. El texto nunca tapa lo que se pinta.
  if (layout.kind === 'strip') {
    // Un pie más largo que lo previsto agranda la franja y achica la letra (DECISIONS 285).
    const artPct = stripArtPct(page.text);
    const fontScale = stripFontScale(page.text);
    return (
      <div className="[container-type:inline-size] relative mx-auto flex aspect-[3/4] w-full max-w-md flex-col overflow-hidden rounded-xl bg-white shadow-[0_17px_45px_rgb(80_52_84/0.18)]">
        <div
          className="relative px-[5%] pt-[5%] [&_img]:object-contain"
          style={{ height: `${String(artPct)}%` }}
        >
          {illustration}
        </div>
        <div className="flex flex-1 items-center justify-center border-t border-[#e6ddd2] px-[8%] pb-[4%] text-center">
          {typography ? (
            <p
              className={cn(storyFontClass(typography), 'leading-snug whitespace-pre-line')}
              style={{
                fontSize:
                  fontScale === 1
                    ? storyFontSize(typography, true)
                    : `calc(${storyFontSize(typography, true)} * ${fontScale.toFixed(2)})`,
              }}
            >
              {page.text}
            </p>
          ) : (
            text
          )}
        </div>
        {badge && (
          <div className="[&>span]:top-3 [&>span]:bottom-auto">
            <Badge>{badge}</Badge>
          </div>
        )}
      </div>
    );
  }

  // Una sola página, igual que en el PDF: texto en la zona calma, sobre el papel donde se funde la
  // ilustración o en el panel de siempre. Sin texto: solo la ilustración.
  const top = layout.side === 'top';
  const hasText = Boolean(page.text?.trim());
  return (
    <div className="[container-type:inline-size] relative mx-auto aspect-[3/4] w-full max-w-md overflow-hidden rounded-xl bg-[#fffaf3] shadow-[0_17px_45px_rgb(80_52_84/0.18)]">
      <div
        className={cn(
          'absolute inset-x-0',
          layout.kind === 'vignette' && hasText
            ? top
              ? 'bottom-0 [&_img]:object-bottom'
              : 'top-0 [&_img]:object-top'
            : 'inset-y-0',
        )}
        style={
          layout.kind === 'vignette' && hasText
            ? (() => {
                // Igual que el PDF: el dibujo llega hasta la zona del texto y solo se funde en una
                // franja angosta, así nadie queda borrado debajo del texto (Benicio, 25 nov).
                const mask = `linear-gradient(${top ? 'to top' : 'to bottom'}, #000 ${String(vignetteMaskStop(layout.zonePct))}%, transparent 100%)`;
                return {
                  height: `${String(vignetteArtPct(layout.zonePct))}%`,
                  maskImage: mask,
                  WebkitMaskImage: mask,
                };
              })()
            : undefined
        }
      >
        {illustration}
      </div>
      {hasText && (
        <div
          className={cn(
            'absolute inset-x-[6%]',
            top ? 'top-[5%]' : 'bottom-[5%]',
            layout.kind === 'overlay' && 'rounded-2xl bg-[#fffaf3]/95 px-[5%] py-[4%]',
            layout.kind === 'calm' &&
              'rounded-[2rem] bg-[#fffaf3]/80 px-[4%] py-[3%] shadow-[0_0_24px_18px_rgb(255_250_243/0.8)]',
          )}
        >
          {text}
        </div>
      )}
      {!hasText && !page.composed && <span className="sr-only">{wordless}</span>}
      {/* El rótulo va del lado opuesto al texto. */}
      {badge && (
        <div className={cn(!top && '[&>span]:top-3 [&>span]:bottom-auto')}>
          <Badge>{badge}</Badge>
        </div>
      )}
    </div>
  );
}

/**
 * Achica la letra de su párrafo hasta que entra en el alto que le queda (como `data-max-mm` del
 * PDF): el texto largo nunca estira la página. Llega hasta el 55 % de la letra de la edad.
 */
function FitText({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = box.current;
    const paragraph = element?.querySelector('p');
    if (!element || !paragraph) return;
    const base = paragraph.style.fontSize || getComputedStyle(paragraph).fontSize;
    const fit = () => {
      let scale = 1;
      paragraph.style.fontSize = base;
      while (paragraph.scrollHeight > element.clientHeight + 1 && scale > 0.55) {
        scale -= 0.05;
        paragraph.style.fontSize = `calc(${base} * ${scale.toFixed(2)})`;
      }
    };
    fit();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => {
      observer.disconnect();
      paragraph.style.fontSize = base;
    };
  }, [children]);
  return (
    <div ref={box} className="flex min-h-0 w-full flex-1 flex-col justify-center overflow-hidden">
      {children}
    </div>
  );
}

function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="absolute bottom-3 left-3 rounded-full bg-card/90 px-3 py-1 text-xs font-bold tracking-wide text-primary uppercase">
      {children}
    </span>
  );
}
