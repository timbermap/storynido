'use client';

import { BookOpen, Maximize2, X } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import type { KitOffer } from '@storynido/shared';

import { IllustrativeCaption } from '@/components/formats/format-showcase';

/** Lo que trae el kit completo, en un solo lugar: «¿Qué llevas?» y la muestra dicen lo mismo. */
export const KIT_INCLUDES = ['invitation', 'decoration', 'keepsake', 'activities'] as const;

type KitPiece = (typeof KIT_INCLUDES)[number];

/** Una imagen por pieza, hecha con lo que entregó un kit real de staging (DECISIONS 248). El cuento
 * de recuerdo se muestra en un celular: el kit es 100 % digital, sin libritos impresos. */
const IMAGES: Record<KitPiece, string> = {
  invitation: '/images/formatos/kit-invitacion.webp',
  decoration: '/images/formatos/kit-decoracion.webp',
  keepsake: '/images/formatos/kit-cuento.webp',
  activities: '/images/formatos/kit-actividades.webp',
};

/** El dibujo de este kit, para armar las miniaturas con su protagonista (sin generar nada nuevo). */
export interface KitArt {
  url: string;
  title: string;
}

/** Miniaturas de las piezas, cada una con su nombre debajo. Con `art`, la invitación, la decoración y
 * el cuento se arman con el dibujo de este kit (DECISIONS 364): antes mostraban a otro nene. Tocar una
 * pieza la abre en grande; el cuento abre `story` (el visor del mini cuento) cuando viene (DECISIONS 367). */
export function KitPieceThumbs({
  items,
  art,
  story,
}: {
  items: readonly KitPiece[];
  art?: KitArt | null;
  story?: ReactNode;
}) {
  const t = useTranslations('Wizard.kit');
  const [open, setOpen] = useState<KitPiece | null>(null);
  return (
    <>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {items.map((item) => {
          const fromArt = Boolean(art) && item !== 'activities';
          const opensStory = item === 'keepsake' && Boolean(story);
          return (
            <li key={item} className="grid content-start">
              <button
                type="button"
                onClick={() => {
                  setOpen(item);
                }}
                aria-label={
                  opensStory ? t('readStory') : t('openPiece', { piece: t(`includes.${item}`) })
                }
                className="group grid cursor-zoom-in content-start gap-1.5 rounded-lg text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                <span className="relative block aspect-[4/3] overflow-hidden rounded-lg border bg-[#ffe7df] transition-shadow group-hover:shadow-md">
                  <PieceImage item={item} art={art} alt={t(`pieceAlt.${item}`)} />
                  {/* Con su dibujo, la etiqueta tapaba la maqueta (el celular, los stickers): solo en las fotos fijas. */}
                  {!fromArt && (
                    <IllustrativeCaption
                      label={t('imageCaption')}
                      className="right-1 bottom-1 px-1.5 text-[0.6rem]"
                    />
                  )}
                  {opensStory ? (
                    <span className="absolute inset-x-1 bottom-1 flex items-center justify-center gap-1 rounded-full bg-white/95 px-2 py-1 font-sans text-[0.7rem] font-bold text-foreground shadow-sm">
                      <BookOpen className="size-3.5" aria-hidden="true" />
                      {t('readStory')}
                    </span>
                  ) : (
                    <span
                      aria-hidden="true"
                      className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-white/90 text-foreground/70 opacity-80 shadow-sm transition-opacity group-hover:opacity-100"
                    >
                      <Maximize2 className="size-3.5" />
                    </span>
                  )}
                </span>
                <span className="text-xs leading-snug">{t(`includes.${item}`)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {open && (
        <PieceDialog
          title={t(`includes.${open}`)}
          closeLabel={t('close')}
          wide={open === 'keepsake' && Boolean(story)}
          onClose={() => {
            setOpen(null);
          }}
        >
          {open === 'keepsake' && story ? (
            story
          ) : (
            <span className="relative block aspect-[4/3] w-full overflow-hidden rounded-xl border bg-[#ffe7df]">
              <PieceImage item={open} art={art} alt={t(`pieceAlt.${open}`)} large />
            </span>
          )}
        </PieceDialog>
      )}
    </>
  );
}

/** La imagen de una pieza: la maqueta con el dibujo del kit o, sin él (o en actividades), la foto fija. */
function PieceImage({
  item,
  art,
  alt,
  large = false,
}: {
  item: KitPiece;
  art?: KitArt | null;
  alt: string;
  large?: boolean;
}) {
  if (art && item !== 'activities') {
    return <ArtMockup piece={item} art={art} alt={alt} large={large} />;
  }
  return (
    <Image
      src={IMAGES[item]}
      alt={alt}
      fill
      sizes={large ? '(min-width: 768px) 720px, 95vw' : '(min-width: 640px) 160px, 45vw'}
      loading="lazy"
      unoptimized
      className="object-cover"
    />
  );
}

/** Vista grande de una pieza, con la X arriba a la derecha; también cierra con Esc o tocando afuera. */
export function PieceDialog({
  title,
  closeLabel,
  wide,
  onClose,
  children,
}: {
  title: string;
  closeLabel: string;
  wide: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      opener?.focus();
    };
  }, [onClose]);
  return createPortal(
    <div
      className="fixed inset-0 z-[60] grid place-items-center bg-navy/60 p-3 backdrop-blur-[2px] sm:p-6"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`relative grid max-h-[calc(100dvh-1.5rem)] w-full gap-3 overflow-y-auto rounded-2xl bg-card p-4 pt-14 shadow-[var(--shadow-card)] outline-none sm:max-h-[calc(100dvh-3rem)] sm:p-6 sm:pt-14 ${wide ? 'max-w-4xl' : 'max-w-2xl'}`}
      >
        {/* El cuento trae su propio título: arriba queda solo la X. */}
        {!wide && (
          <p className="absolute top-4 right-16 left-4 truncate font-sans text-sm font-bold sm:left-6">
            {title}
          </p>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="absolute top-2 right-2 inline-flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** Maqueta de una pieza hecha en la página con el dibujo del kit: un celular con la invitación, tres
 * stickers con su cara o la tapa del cuento. Solo CSS sobre la imagen que ya existe: costo cero. */
function ArtMockup({
  piece,
  art,
  alt,
  large = false,
}: {
  piece: Exclude<KitPiece, 'activities'>;
  art: KitArt;
  alt: string;
  large?: boolean;
}) {
  const image = (position: string, size = 'cover') => ({
    backgroundImage: `url("${art.url}")`,
    backgroundSize: size,
    backgroundPosition: position,
  });
  if (piece === 'invitation') {
    return (
      <span role="img" aria-label={alt} className="absolute inset-0 grid place-items-center">
        <span
          className={`aspect-[9/16] h-[86%] overflow-hidden border-foreground shadow-md ${large ? 'rounded-3xl border-[10px]' : 'rounded-xl border-4'}`}
          style={image('50% 100%')}
        />
      </span>
    );
  }
  if (piece === 'decoration') {
    // La cara del protagonista suele quedar al centro, un poco abajo de la mitad (el título va arriba).
    return (
      <span
        role="img"
        aria-label={alt}
        className="absolute inset-0 flex items-center justify-center gap-[6%] bg-[#fff7ef]"
      >
        {[-8, 0, 8].map((turn) => (
          <span
            key={turn}
            className={`aspect-square w-[27%] rounded-full border-white shadow-md ${large ? 'border-8' : 'border-[3px]'}`}
            style={{ ...image('55% 52%', '300% auto'), transform: `rotate(${turn}deg)` }}
          />
        ))}
      </span>
    );
  }
  return (
    <span
      role="img"
      aria-label={alt}
      className="absolute inset-0 grid place-items-center bg-[#efe6dc]"
    >
      <span
        className="relative aspect-[3/4] h-[86%] overflow-hidden rounded-md shadow-md"
        style={image('50% 0%')}
      >
        <span
          className={`absolute inset-x-[6%] top-[8%] line-clamp-2 text-center font-cover leading-tight font-bold text-foreground uppercase ${large ? 'text-xl sm:text-3xl' : 'text-[0.55rem] sm:text-[0.65rem]'}`}
        >
          {art.title}
        </span>
      </span>
    </span>
  );
}

/** «Qué trae tu kit»: las piezas de la oferta elegida (solo invitación: solo eso). */
export function KitIncludes({
  offer,
  art,
  story,
}: {
  offer: KitOffer;
  art?: KitArt | null;
  story?: ReactNode;
}) {
  const t = useTranslations('Wizard.kit');
  const items = offer === 'invitation' ? (['invitation'] as const) : KIT_INCLUDES;
  return (
    <section aria-labelledby="kit-includes" className="grid gap-2">
      <h2 id="kit-includes" className="text-sm font-bold">
        {offer === 'invitation' ? t('includesInvitationTitle') : t('includesTitle')}
      </h2>
      <KitPieceThumbs items={items} art={art} story={story} />
    </section>
  );
}
