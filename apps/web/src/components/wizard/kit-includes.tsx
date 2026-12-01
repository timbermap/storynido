'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';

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
 * el cuento se arman con el dibujo de este kit (DECISIONS 364): antes mostraban a otro nene. */
export function KitPieceThumbs({
  items,
  art,
}: {
  items: readonly KitPiece[];
  art?: KitArt | null;
}) {
  const t = useTranslations('Wizard.kit');
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {items.map((item) => (
        <li key={item} className="grid content-start gap-1.5">
          <span className="relative block aspect-[4/3] overflow-hidden rounded-lg border bg-[#ffe7df]">
            {art && item !== 'activities' ? (
              <ArtMockup piece={item} art={art} alt={t(`pieceAlt.${item}`)} />
            ) : (
              <Image
                src={IMAGES[item]}
                alt={t(`pieceAlt.${item}`)}
                fill
                sizes="(min-width: 640px) 160px, 45vw"
                loading="lazy"
                unoptimized
                className="object-cover"
              />
            )}
            {/* Con su dibujo, la etiqueta tapaba la maqueta (el celular, los stickers): solo en las fotos fijas. */}
            {!(art && item !== 'activities') && (
              <IllustrativeCaption
                label={t('imageCaption')}
                className="right-1 bottom-1 px-1.5 text-[0.6rem]"
              />
            )}
          </span>
          <span className="text-xs leading-snug">{t(`includes.${item}`)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Maqueta de una pieza hecha en la página con el dibujo del kit: un celular con la invitación, tres
 * stickers con su cara o la tapa del cuento. Solo CSS sobre la imagen que ya existe: costo cero. */
function ArtMockup({
  piece,
  art,
  alt,
}: {
  piece: Exclude<KitPiece, 'activities'>;
  art: KitArt;
  alt: string;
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
          className="aspect-[9/16] h-[86%] overflow-hidden rounded-xl border-4 border-foreground shadow-md"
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
            className="aspect-square w-[27%] rounded-full border-[3px] border-white shadow-md"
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
        <span className="absolute inset-x-1 top-[8%] line-clamp-2 text-center font-cover text-[0.55rem] leading-tight font-bold text-foreground uppercase sm:text-[0.65rem]">
          {art.title}
        </span>
      </span>
    </span>
  );
}

/** «Qué trae tu kit»: las piezas de la oferta elegida (solo invitación: solo eso). */
export function KitIncludes({ offer, art }: { offer: KitOffer; art?: KitArt | null }) {
  const t = useTranslations('Wizard.kit');
  const items = offer === 'invitation' ? (['invitation'] as const) : KIT_INCLUDES;
  return (
    <section aria-labelledby="kit-includes" className="grid gap-2">
      <h2 id="kit-includes" className="text-sm font-bold">
        {offer === 'invitation' ? t('includesInvitationTitle') : t('includesTitle')}
      </h2>
      <KitPieceThumbs items={items} art={art} />
    </section>
  );
}
