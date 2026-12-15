'use client';

import { ChevronLeft, ChevronRight, Lock, Maximize2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { splitCoverTitle } from '@storynido/shared';

import { CoverTitle } from '@/components/stories/story-cover';
import { cn } from '@/lib/utils';
import type { StoryPreviewView } from '@/lib/server/api';

/** Pantallas del ejemplo: la tapa, cada página armada y al final el candado o el fin. */
type Screen =
  | { key: string; kind: 'cover' }
  | { key: string; kind: 'page'; number: number; image: string; text: string }
  | { key: string; kind: 'rest'; from: number }
  | { key: string; kind: 'end' };

function screensOf(preview: StoryPreviewView): Screen[] {
  const total = Math.max(preview.totalPages, preview.pages.length);
  const rest = total - preview.pages.length;
  return [
    { key: 'cover', kind: 'cover' },
    ...preview.pages.map((page, index): Screen => ({
      key: `page-${String(index + 1)}`,
      kind: 'page',
      number: index + 1,
      image: page.image,
      text: page.text,
    })),
    rest > 0
      ? { key: 'rest', kind: 'rest', from: preview.pages.length + 1 }
      : { key: 'end', kind: 'end' },
  ];
}

/**
 * El libro de ejemplo de la ficha (DECISIONS 406): un solo libro, en el lugar de la tapa del
 * catálogo, para hojear ahí mismo y abrir a pantalla completa. Todas las pantallas tienen la misma
 * forma (3:4), así las flechas no saltan; la última es el candado de las páginas que faltan, o el
 * fin si el ejemplo está completo, siempre con el botón para crear el de tu hijo.
 */
export function ExampleBook({ previews, cta }: { previews: StoryPreviewView[]; cta: ReactNode }) {
  const t = useTranslations('Showcase');
  const [selected, setSelected] = useState(0);
  const preview = previews[Math.min(selected, previews.length - 1)];
  if (!preview) return null;
  return (
    <div className="grid gap-3">
      {previews.length > 1 && (
        <div
          role="group"
          aria-label={t('previewPick')}
          className="flex flex-wrap justify-center gap-2"
        >
          {previews.map((item, index) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={index === selected}
              onClick={() => {
                setSelected(index);
              }}
              className={cn(
                'min-h-10 rounded-full border px-4 text-sm font-semibold transition',
                index === selected
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'bg-card hover:border-primary',
              )}
            >
              {t('previewWith', { name: item.childName })}
            </button>
          ))}
        </div>
      )}
      <ExampleFlipper key={preview.id} preview={preview} cta={cta} />
      <p className="mx-auto max-w-md text-center text-sm text-muted-foreground">
        {t('exampleCaption', { name: preview.childName, age: preview.age })}
      </p>
      {preview.anecdote && (
        <p className="mx-auto max-w-md text-center text-sm">
          <span className="font-semibold">{t('previewAnecdote')}</span> «{preview.anecdote}»
        </p>
      )}
    </div>
  );
}

function ExampleFlipper({ preview, cta }: { preview: StoryPreviewView; cta: ReactNode }) {
  const t = useTranslations('Showcase');
  const screens = screensOf(preview);
  const total = Math.max(preview.totalPages, preview.pages.length);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const current = screens[Math.min(index, screens.length - 1)] ?? screens[0];
  const go = (next: number) => {
    setIndex(Math.min(Math.max(next, 0), screens.length - 1));
  };
  const status = (screen: Screen): string =>
    screen.kind === 'cover'
      ? t('exampleCover')
      : screen.kind === 'page'
        ? t('examplePage', { number: screen.number, total })
        : screen.kind === 'rest'
          ? t('exampleRestLabel', { from: screen.from, total })
          : t('exampleEndLabel');

  if (!current) return null;
  const controls = { index, count: screens.length, go };

  return (
    <section aria-roledescription="carrusel" aria-label={t('exampleLabel')} className="grid gap-3">
      <Stage
        screens={screens}
        index={index}
        preview={preview}
        cta={cta}
        controls={controls}
        status={status(current)}
        onZoom={() => {
          setOpen(true);
        }}
      />
      <div className="grid justify-items-center gap-1">
        <Dots screens={screens} index={index} go={go} label={status} />
        <div className="flex items-center gap-2">
          {/* «Ejemplo» va abajo y no sobre el dibujo: en el celular tapaba el título de la tapa. */}
          <ExampleBadge />
          <p aria-live="polite" className="text-sm font-bold text-muted-foreground">
            {status(current)}
          </p>
          <span aria-hidden="true" className="text-muted-foreground">
            ·
          </span>
          <button
            type="button"
            onClick={() => {
              setOpen(true);
            }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-primary hover:bg-secondary"
          >
            <Maximize2 className="size-4" aria-hidden="true" />
            {t('exampleZoom')}
          </button>
        </div>
      </div>
      {open && (
        <FullScreen
          title={preview.title}
          close={() => {
            setOpen(false);
          }}
          step={(delta) => {
            go(index + delta);
          }}
          closeLabel={t('exampleClose')}
        >
          <Stage
            screens={screens}
            index={index}
            preview={preview}
            cta={cta}
            controls={controls}
            status={status(current)}
            large
          />
          <div className="flex items-center justify-center gap-2">
            <ExampleBadge />
            <p aria-live="polite" className="text-sm font-bold text-white/85">
              {status(current)}
            </p>
          </div>
        </FullScreen>
      )}
    </section>
  );
}

/** El rótulo de que es un libro de ejemplo (personaje inventado), una sola vez. */
function ExampleBadge() {
  const t = useTranslations('Showcase');
  return (
    <span className="rounded-full bg-card px-2.5 py-0.5 text-[0.7rem] font-bold tracking-wide text-primary uppercase shadow-sm ring-1 ring-black/5">
      {t('previewBadge')}
    </span>
  );
}

/**
 * La página del libro con sus flechas. Todas las pantallas se apilan (cargan juntas) y se ve solo
 * la actual: al pasar de página no hay espera ni salto.
 */
function Stage({
  screens,
  index,
  preview,
  cta,
  controls,
  status,
  onZoom,
  large = false,
}: {
  screens: Screen[];
  index: number;
  preview: StoryPreviewView;
  cta: ReactNode;
  controls: { index: number; count: number; go: (next: number) => void };
  status: string;
  onZoom?: () => void;
  large?: boolean;
}) {
  const tViewer = useTranslations('Viewer');
  const start = useRef<number | null>(null);
  const swiped = useRef(false);
  const { go, count } = controls;
  return (
    <div
      tabIndex={0}
      role="group"
      aria-roledescription="página"
      aria-label={status}
      onKeyDown={(event) => {
        // A pantalla completa las flechas las toma la ventana.
        if (large) return;
        if (event.key === 'ArrowRight') go(index + 1);
        if (event.key === 'ArrowLeft') go(index - 1);
      }}
      onPointerDown={(event) => {
        start.current = event.clientX;
        swiped.current = false;
      }}
      onPointerUp={(event) => {
        if (start.current === null) return;
        const delta = event.clientX - start.current;
        start.current = null;
        if (Math.abs(delta) > 40) {
          swiped.current = true;
          go(index + (delta < 0 ? 1 : -1));
        }
      }}
      className={cn(
        'relative mx-auto aspect-[3/4] rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
        large ? 'h-[min(84vh,calc(88vw*4/3))]' : 'w-full max-w-[min(26rem,48vh)]',
      )}
    >
      <div
        className={cn(
          '[container-type:inline-size] relative size-full overflow-hidden rounded-xl bg-[#fffaf3] shadow-[0_17px_45px_rgb(80_52_84/0.18)] ring-1 ring-black/5',
          onZoom && 'cursor-zoom-in',
        )}
        onClick={() => {
          if (!swiped.current) onZoom?.();
        }}
      >
        {screens.map((screen, position) => (
          <div
            key={screen.key}
            // Las pantallas ocultas quedan fuera del foco y del lector (axe: aria-hidden-focus, el
            // botón de crear de la última pantalla se podía enfocar sin verse).
            inert={position !== index}
            aria-hidden={position !== index}
            className={cn(
              'absolute inset-0 transition-opacity duration-300',
              position === index ? 'opacity-100' : 'pointer-events-none opacity-0',
            )}
          >
            <ScreenView screen={screen} preview={preview} cta={cta} />
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => {
          go(index - 1);
        }}
        disabled={index === 0}
        aria-label={tViewer('prev')}
        className="absolute top-1/2 -left-3 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-card shadow-md transition hover:bg-secondary disabled:opacity-0 sm:-left-5"
      >
        <ChevronLeft aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => {
          go(index + 1);
        }}
        disabled={index === count - 1}
        aria-label={tViewer('next')}
        className="absolute top-1/2 -right-3 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-card shadow-md transition hover:bg-secondary disabled:opacity-0 sm:-right-5"
      >
        <ChevronRight aria-hidden="true" />
      </button>
    </div>
  );
}

function ScreenView({
  screen,
  preview,
  cta,
}: {
  screen: Screen;
  preview: StoryPreviewView;
  cta: ReactNode;
}) {
  const t = useTranslations('Showcase');
  if (screen.kind === 'cover') {
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element -- imagen de la API, ya optimizada */}
        <img
          src={preview.cover}
          alt={t('coverAlt', { title: preview.title })}
          className="size-full object-cover"
          draggable={false}
        />
        {/* El título va en la capa tipográfica, como en el catálogo y el libro. */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[38%] bg-gradient-to-b from-[#fffaf5]/90 via-[#fffaf5]/60 to-transparent"
        />
        <div aria-hidden="true" className="contents">
          <CoverTitle {...splitCoverTitle(preview.title, preview.childName)} />
        </div>
      </>
    );
  }
  if (screen.kind === 'page') {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- página armada, con su texto
      <img
        src={screen.image}
        alt={t('pageAlt', { number: screen.number, text: screen.text })}
        loading="lazy"
        className="size-full object-cover"
        draggable={false}
      />
    );
  }
  const rest = Math.max(preview.totalPages, preview.pages.length) - preview.pages.length;
  return (
    <div
      className="grid size-full place-items-center bg-[radial-gradient(circle_at_30%_25%,#f1ecfb,#e6ddf6_45%,#ffe3db)] p-[10%] text-center"
      onClick={(event) => {
        // El botón de crear no abre la pantalla completa.
        event.stopPropagation();
      }}
    >
      <div className="grid justify-items-center gap-4">
        {screen.kind === 'rest' ? (
          <Lock className="size-8 text-primary" aria-hidden="true" />
        ) : (
          <span aria-hidden="true" className="font-display text-3xl text-primary">
            ✦
          </span>
        )}
        <p className="font-display text-[clamp(1rem,6cqw,1.6rem)] leading-snug text-foreground">
          {screen.kind === 'rest' ? t('previewRest', { count: rest }) : t('exampleEnd')}
        </p>
        {cta}
      </div>
    </div>
  );
}

function Dots({
  screens,
  index,
  go,
  label,
}: {
  screens: Screen[];
  index: number;
  go: (next: number) => void;
  label: (screen: Screen) => string;
}) {
  return (
    <ol className="flex flex-wrap items-center justify-center">
      {screens.map((screen, position) => (
        <li key={screen.key}>
          <button
            type="button"
            aria-label={label(screen)}
            aria-current={position === index ? 'page' : undefined}
            onClick={() => {
              go(position);
            }}
            className="grid size-6 place-items-center"
          >
            <span
              className={cn(
                'block rounded-full transition-all',
                position === index ? 'h-2 w-5 bg-primary' : 'size-2 bg-foreground/20',
              )}
            />
          </button>
        </li>
      ))}
    </ol>
  );
}

/**
 * El libro a pantalla completa: fondo oscuro, Esc o la cruz para cerrar, flechas del teclado para
 * pasar de página (el foco queda en la cruz).
 */
function FullScreen({
  title,
  close,
  step,
  closeLabel,
  children,
}: {
  title: string;
  close: () => void;
  step: (delta: number) => void;
  closeLabel: string;
  children: ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  // Lo último de cada render, así el efecto corre una sola vez al abrir.
  const latest = useRef({ close, step });
  useEffect(() => {
    latest.current = { close, step };
  });
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') latest.current.close();
      if (event.key === 'ArrowRight') latest.current.step(1);
      if (event.key === 'ArrowLeft') latest.current.step(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, []);
  // En el body: la columna del libro es sticky (su propio contexto de apilado) y dejaba el
  // encabezado y el aviso de cookies por encima.
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[100] grid place-content-center gap-3 bg-[#1d1a24]/90 p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <button
        ref={closeRef}
        type="button"
        onClick={close}
        aria-label={closeLabel}
        className="fixed top-4 right-4 grid size-11 place-items-center rounded-full bg-card text-foreground shadow-md hover:bg-secondary"
      >
        <X aria-hidden="true" />
      </button>
      {children}
    </div>,
    document.body,
  );
}
