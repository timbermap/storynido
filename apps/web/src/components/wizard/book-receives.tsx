'use client';

import { Maximize2 } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { FORMAT_IMAGES, IllustrativeCaption } from '@/components/formats/format-showcase';

import { PieceDialog } from './kit-includes';

type Piece = 'ebook' | 'printed';

/**
 * «Qué recibes» en la muestra de Familias y Profesionales, como en el kit (DECISIONS 368): el ebook
 * armado con el dibujo de este libro (la tapa en un celular, una página en una tablet) y, solo si el
 * país vende impresos, la foto del libro impreso. Cada pieza se abre en grande. Solo CSS sobre las
 * imágenes de la muestra: costo cero.
 */
export function BookReceives({
  coverUrl,
  pageUrl,
  title,
  printed,
}: {
  coverUrl: string | null;
  pageUrl: string | null;
  title: string;
  printed: boolean;
}) {
  const t = useTranslations('Wizard.preview.receive');
  const tKit = useTranslations('Wizard.kit');
  const [open, setOpen] = useState<Piece | null>(null);
  // Un solo producto: el ebook (en el celular y en la tablet, en la misma imagen). El impreso
  // aparece solo donde se vende (DECISIONS 373).
  const pieces: Piece[] = [
    ...(coverUrl ? (['ebook'] as const) : []),
    ...(printed ? (['printed'] as const) : []),
  ];
  if (pieces.length === 0) return null;
  const art = { cover: coverUrl, page: pageUrl ?? coverUrl, title };
  return (
    <section aria-labelledby="book-receives" className="grid gap-2">
      <h2 id="book-receives" className="text-sm font-bold">
        {t('title')}
      </h2>
      <ul className={`grid gap-2 ${pieces.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {pieces.map((piece) => (
          <li key={piece} className="grid content-start">
            <button
              type="button"
              onClick={() => {
                setOpen(piece);
              }}
              aria-label={tKit('openPiece', { piece: t(piece) })}
              className="group grid cursor-zoom-in content-start gap-1.5 rounded-lg text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              <span className="relative block aspect-[4/3] overflow-hidden rounded-md bg-[#f6efe8] transition-transform duration-200 group-hover:scale-[1.02]">
                <PieceArt piece={piece} art={art} alt={t(`${piece}Alt`)} />
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-white/80 text-foreground/60 opacity-70 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-visible:opacity-100"
                >
                  <Maximize2 className="size-3" />
                </span>
              </span>
              <span className="text-xs leading-snug">{t(piece)}</span>
            </button>
          </li>
        ))}
      </ul>
      {open && (
        <PieceDialog
          title={t(open)}
          closeLabel={tKit('close')}
          wide={false}
          onClose={() => {
            setOpen(null);
          }}
        >
          <span className="relative block aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#f6efe8]">
            <PieceArt piece={open} art={art} alt={t(`${open}Alt`)} large />
          </span>
        </PieceDialog>
      )}
    </section>
  );
}

function PieceArt({
  piece,
  art,
  alt,
  large = false,
}: {
  piece: Piece;
  art: { cover: string | null; page: string | null; title: string };
  alt: string;
  large?: boolean;
}) {
  const t = useTranslations('Wizard.kit');
  if (piece === 'printed') {
    return (
      <>
        <Image
          src={FORMAT_IMAGES.printed}
          alt={alt}
          fill
          sizes={large ? '(min-width: 768px) 720px, 95vw' : '160px'}
          loading="lazy"
          unoptimized
          className="object-cover"
        />
        <IllustrativeCaption
          label={t('imageCaption')}
          className={large ? undefined : 'right-1 bottom-1 px-1.5 text-[0.6rem]'}
        />
      </>
    );
  }
  const image = (url: string | null, position: string) => ({
    backgroundImage: url ? `url("${url}")` : undefined,
    backgroundSize: 'cover',
    backgroundPosition: position,
  });
  // La tablet atrás con una página y el celular adelante con la tapa: el mismo PDF en los dos.
  return (
    <span role="img" aria-label={alt} className="absolute inset-0">
      <span
        className={`absolute top-[14%] left-[8%] aspect-[4/3] w-[66%] overflow-hidden border-white bg-card shadow-[0_6px_18px_rgb(80_52_84/0.16)] ring-1 ring-black/5 ${large ? 'rounded-2xl border-[8px]' : 'rounded-md border-[3px]'}`}
        style={image(art.page, '50% 50%')}
      />
      <span
        className={`absolute right-[10%] bottom-[8%] aspect-[9/16] h-[72%] overflow-hidden border-white bg-card shadow-[0_8px_22px_rgb(80_52_84/0.22)] ring-1 ring-black/5 ${large ? 'rounded-[1.75rem] border-[6px]' : 'rounded-lg border-[2.5px]'}`}
        style={image(art.cover, '50% 0%')}
      />
    </span>
  );
}
