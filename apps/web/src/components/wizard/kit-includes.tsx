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

/** En la muestra, con el dibujo del kit, las piezas son las mismas seis que se tildan al pagar
 * (DECISIONS 369): «Decoración» juntaba tres y no coincidía con el pago. */
export const KIT_SAMPLE_PIECES = [
  'invitation',
  'keepsake',
  'activities',
  'thank_you',
  'stickers',
  'favor_tags',
] as const;

type KitPiece = (typeof KIT_INCLUDES)[number] | (typeof KIT_SAMPLE_PIECES)[number];

/** Una imagen por pieza, hecha con lo que entregó un kit real de staging (DECISIONS 248). El cuento
 * de recuerdo se muestra en un celular: el kit es 100 % digital, sin libritos impresos. */
const IMAGES: Record<KitPiece, string> = {
  invitation: '/images/formatos/kit-invitacion.webp',
  decoration: '/images/formatos/kit-decoracion.webp',
  keepsake: '/images/formatos/kit-cuento.webp',
  activities: '/images/formatos/kit-actividades.webp',
  thank_you: '/images/formatos/kit-decoracion.webp',
  stickers: '/images/formatos/kit-decoracion.webp',
  favor_tags: '/images/formatos/kit-decoracion.webp',
};

/** El dibujo de este kit, para armar las miniaturas con su protagonista (sin generar nada nuevo). */
export interface KitArt {
  url: string;
  title: string;
  /** Nombre del protagonista: firma el agradecimiento y las etiquetas. */
  name: string;
}

/** Miniaturas de las piezas, cada una con su nombre debajo. Con `art`, la invitación, la decoración y
 * el cuento se arman con el dibujo de este kit (DECISIONS 364): antes mostraban a otro nene. Tocar una
 * pieza la abre en grande; el cuento abre `story` (el visor del mini cuento) cuando viene (DECISIONS 367). */
export function KitPieceThumbs({
  items,
  art,
  story,
  invitation,
}: {
  items: readonly KitPiece[];
  art?: KitArt | null;
  story?: ReactNode;
  /** La invitación tal como se manda (dibujo, título, fecha y lugar): en grande se ve completa. */
  invitation?: ReactNode;
}) {
  const t = useTranslations('Wizard.kit');
  const [open, setOpen] = useState<KitPiece | null>(null);
  return (
    <>
      <ul
        className={`grid gap-2 ${items.length > 4 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}
      >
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
                <span className="relative block aspect-[4/3] overflow-hidden rounded-md bg-[#f6efe8] transition-transform duration-200 group-hover:scale-[1.02]">
                  <PieceImage item={item} art={art} alt={t(`pieceAlt.${item}`)} />
                  {/* Con su dibujo, la etiqueta tapaba la maqueta (el celular, los stickers): solo en las fotos fijas. */}
                  {!fromArt && (
                    <IllustrativeCaption
                      label={t('imageCaption')}
                      className="right-1 bottom-1 px-1.5 text-[0.6rem]"
                    />
                  )}
                  {/* Sin pastillas ni bordes: son las piezas, no botones (DECISIONS 370). La lupa
                      aparece al pasar el mouse; en el celular queda chica y tenue. */}
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-white/80 text-foreground/60 opacity-70 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-visible:opacity-100"
                  >
                    <Maximize2 className="size-3" />
                  </span>
                </span>
                <span className="text-xs leading-snug text-foreground/80">
                  {t(`includes.${item}`)}
                </span>
                {opensStory && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-primary underline-offset-2 group-hover:underline">
                    <BookOpen className="size-3.5" aria-hidden="true" />
                    {t('readStory')}
                  </span>
                )}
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
            // El visor se achica para entrar entero en la pantalla (globals.css, .kit-story).
            <div className="kit-story">{story}</div>
          ) : open === 'invitation' && invitation ? (
            <div className="mx-auto w-full max-w-sm">{invitation}</div>
          ) : art && open !== 'activities' && open !== 'keepsake' && open !== 'invitation' ? (
            <DecorationSheet art={art} piece={open} />
          ) : (
            <span className="relative block aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#f6efe8]">
              <PieceImage item={open} art={art} alt={t(`pieceAlt.${open}`)} large />
            </span>
          )}
        </PieceDialog>
      )}
    </>
  );
}

/** Una pieza de decoración en grande, como sale para imprimir, con el dibujo y el nombre del
 * protagonista (la «decoración» del creador muestra las tres juntas). Solo CSS sobre el dibujo. */
function DecorationSheet({
  art,
  piece,
}: {
  art: KitArt;
  piece: 'decoration' | 'thank_you' | 'stickers' | 'favor_tags';
}) {
  const t = useTranslations('Wizard.kit.sheet');
  return (
    <div
      role="img"
      aria-label={t(`alt.${piece}`, { name: art.name })}
      className="grid gap-4 rounded-xl bg-[#f3ece4] p-3 sm:p-6"
    >
      {(piece === 'decoration' || piece === 'thank_you') && <ThankYouCard art={art} large />}
      {(piece === 'decoration' || piece === 'stickers') && (
        <StickerSheet art={art} count={piece === 'stickers' ? 12 : 6} />
      )}
      {(piece === 'decoration' || piece === 'favor_tags') && (
        <TagSheet art={art} count={piece === 'favor_tags' ? 9 : 3} />
      )}
    </div>
  );
}

const faceOf = (art: KitArt) => ({
  backgroundImage: `url("${art.url}")`,
  backgroundSize: '300% auto',
  backgroundPosition: '55% 52%',
});

/** Tarjeta de agradecimiento apaisada: el dibujo a la izquierda y el gracias firmado. */
function ThankYouCard({ art, large = false }: { art: KitArt; large?: boolean }) {
  const t = useTranslations('Wizard.kit.sheet');
  return (
    <div
      className={`grid grid-cols-[2fr_3fr] overflow-hidden bg-white shadow-md ${large ? 'mx-auto w-full max-w-xl rounded-lg' : 'h-full w-full rounded-sm'}`}
    >
      <span
        className={large ? 'min-h-40 sm:min-h-56' : ''}
        style={{
          backgroundImage: `url("${art.url}")`,
          backgroundSize: 'cover',
          backgroundPosition: '50% 70%',
        }}
      />
      <span
        className={`grid content-center text-center ${large ? 'gap-2 p-4 sm:p-6' : 'gap-0.5 p-1'}`}
      >
        <span
          className={`font-cover leading-tight font-bold text-foreground ${large ? 'text-2xl sm:text-3xl' : 'text-[0.55rem]'}`}
        >
          {t('thanks')}
        </span>
        <span
          className={`font-serif text-muted-foreground ${large ? 'text-base' : 'text-[0.45rem]'}`}
        >
          {t('signed', { name: art.name })}
        </span>
      </span>
    </div>
  );
}

/** Hoja de stickers redondos con su cara y su nombre. */
function StickerSheet({ art, count }: { art: KitArt; count: number }) {
  return (
    <div className="mx-auto grid w-full max-w-xl grid-cols-3 gap-3 rounded-lg bg-white p-4 shadow-md sm:grid-cols-4 sm:p-5">
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className="grid justify-items-center gap-1">
          <span
            className="aspect-square w-full max-w-24 rounded-full border-4 border-[#fde4dc] shadow-sm"
            style={{ ...faceOf(art), transform: `rotate(${((index * 5) % 13) - 6}deg)` }}
          />
          <span className="font-cover text-xs font-bold text-foreground sm:text-sm">
            {art.name}
          </span>
        </span>
      ))}
    </div>
  );
}

/** Hoja de etiquetas para la bolsita de regalo, con el agujero marcado. */
function TagSheet({ art, count }: { art: KitArt; count: number }) {
  const t = useTranslations('Wizard.kit.sheet');
  return (
    <div className="mx-auto grid w-full max-w-xl gap-2 rounded-lg bg-white p-4 shadow-md sm:grid-cols-3">
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          className="relative flex items-center gap-2 rounded-md border border-dashed border-[#e7c9bf] bg-[#fff7f2] py-2 pr-2 pl-7"
        >
          <span
            aria-hidden="true"
            className="absolute top-1/2 left-2 size-2.5 -translate-y-1/2 rounded-full border border-[#d9b3a6] bg-white"
          />
          <span
            className="size-9 shrink-0 rounded-full border-2 border-white shadow-sm"
            style={faceOf(art)}
          />
          <span className="grid min-w-0 leading-tight">
            <span className="font-cover text-sm font-bold text-foreground">{t('tag')}</span>
            <span className="truncate text-xs text-muted-foreground">
              {t('signed', { name: art.name })}
            </span>
          </span>
        </span>
      ))}
    </div>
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
          className={`aspect-[9/16] h-[86%] overflow-hidden border-white shadow-[0_6px_18px_rgb(80_52_84/0.18)] ring-1 ring-black/5 ${large ? 'rounded-[1.75rem] border-[6px]' : 'rounded-lg border-[2.5px]'}`}
          style={image('50% 100%')}
        />
      </span>
    );
  }
  if (piece === 'thank_you') {
    return (
      <span role="img" aria-label={alt} className="absolute inset-0 grid place-items-center">
        <span className="aspect-[3/2] w-[82%] -rotate-3">
          <ThankYouCard art={art} />
        </span>
      </span>
    );
  }
  if (piece === 'favor_tags') {
    return (
      <span
        role="img"
        aria-label={alt}
        className="absolute inset-0 grid content-center justify-items-center gap-1"
      >
        {[-4, 2, -1].map((turn) => (
          <span
            key={turn}
            className="relative flex h-[24%] w-[70%] items-center gap-1 rounded-sm border border-dashed border-[#e7c9bf] bg-white pl-[12%] shadow-sm"
            style={{ transform: `rotate(${turn}deg)` }}
          >
            <span
              aria-hidden="true"
              className="absolute top-1/2 left-[4%] size-1.5 -translate-y-1/2 rounded-full border border-[#d9b3a6]"
            />
            <span className="aspect-square h-[80%] rounded-full" style={faceOf(art)} />
            <span className="truncate font-cover text-[0.5rem] font-bold text-foreground">
              {art.name}
            </span>
          </span>
        ))}
      </span>
    );
  }
  if (piece === 'decoration' || piece === 'stickers') {
    // La cara del protagonista suele quedar al centro, un poco abajo de la mitad (el título va arriba).
    return (
      <span
        role="img"
        aria-label={alt}
        className="absolute inset-0 flex items-center justify-center gap-[6%]"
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
    <span role="img" aria-label={alt} className="absolute inset-0 grid place-items-center">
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
  invitation,
}: {
  offer: KitOffer;
  art?: KitArt | null;
  story?: ReactNode;
  invitation?: ReactNode;
}) {
  const t = useTranslations('Wizard.kit');
  const items =
    offer === 'invitation' ? (['invitation'] as const) : art ? KIT_SAMPLE_PIECES : KIT_INCLUDES;
  return (
    <section aria-labelledby="kit-includes" className="grid gap-2">
      <h2 id="kit-includes" className="text-sm font-bold">
        {offer === 'invitation' ? t('includesInvitationTitle') : t('includesTitle')}
      </h2>
      <KitPieceThumbs items={items} art={art} story={story} invitation={invitation} />
    </section>
  );
}
