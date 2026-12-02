'use client';

import Image from 'next/image';
import type { ReactNode } from 'react';

import { splitCoverTitle, type PublicStory } from '@storynido/shared';

import { EventsArt, FamiliesArt, ProfessionalsArt } from '@/components/landing/audience-art';
import { AUDIENCE_TONES } from '@/lib/audience-tones';
import { CoverTitle, StoryCover } from '@/components/stories/story-cover';
import type { HomeChannel } from '@/lib/home-state';
import { cn } from '@/lib/utils';

/** Textos de cada línea que vienen de la landing (los arma el servidor). */
export type LineCopy = Record<HomeChannel, { chip: string; text: string }>;

/**
 * Imagen de cada línea: el producto, como en «¿Para quién es?» de la home de visitas (DECISIONS
 * 376). Esta home no se ve junto a aquella, así que no se repite en la misma pantalla.
 */
export const LINE_ART: Record<HomeChannel, ReactNode> = {
  families: <FamiliesArt />,
  events: <EventsArt />,
  professionals: <ProfessionalsArt />,
};

/** Tarjeta blanca de la marca: borde fino y sombra suave. */
export const cardClass = 'rounded-2xl border bg-card shadow-[var(--shadow-card)]';

/** Píldora de la línea, con su tono (AUDIENCE_TONES). */
export function LineChip({
  line,
  label,
  small = false,
}: {
  line: HomeChannel;
  label: string;
  small?: boolean;
}) {
  const tone = AUDIENCE_TONES[line];
  return (
    <span
      className={cn(
        'inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full font-bold',
        small ? 'px-2 py-px text-[0.72rem]' : 'px-2.5 py-0.5 text-[0.8rem]',
        tone.panel,
        tone.text,
      )}
    >
      <span className={cn('size-1.5 rounded-full', tone.dot)} aria-hidden="true" />
      {label}
    </span>
  );
}

/** Píldora de estado (borrador, vista previa lista, en camino…). */
export function StatusChip({ children }: { children: string }) {
  return (
    <span className="inline-flex w-fit items-center rounded-full bg-muted px-2.5 py-0.5 text-[0.8rem] font-bold text-foreground">
      {children}
    </span>
  );
}

/**
 * Miniatura de un proyecto: la portada generada si existe; si no, la de su historia del
 * catálogo, el dibujo del personaje o la foto de la línea.
 */
export function Thumb({
  src,
  story,
  name,
  line,
  sizes,
  priority = false,
  title = null,
}: {
  src: string | null;
  story: PublicStory | undefined;
  name: string | null;
  line: HomeChannel;
  sizes: string;
  priority?: boolean;
  /**
   * Título del libro sobre la portada generada, como en el visor y en el PDF (la ilustración
   * nunca lo trae). En toda portada de un libro listo, también en miniatura: la tipografía
   * escala con el ancho de la portada (DECISIONS 292).
   */
  title?: string | null;
}) {
  if (!src && story) {
    return <StoryCover story={story} name={name} line={line} sizes={sizes} priority={priority} />;
  }
  if (src && title) {
    return (
      <span className="[container-type:inline-size] absolute inset-0 block">
        <Image
          src={src}
          alt=""
          fill
          unoptimized
          priority={priority}
          sizes={sizes}
          className="object-cover"
        />
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[38%] bg-gradient-to-b from-[#fffaf5]/90 via-[#fffaf5]/60 to-transparent"
        />
        <span aria-hidden="true" className="contents">
          <CoverTitle {...splitCoverTitle(title, name ?? '')} />
        </span>
      </span>
    );
  }
  if (!src) return <span className="absolute inset-0 block">{LINE_ART[line]}</span>;
  return (
    <Image
      src={src}
      alt=""
      fill
      unoptimized
      priority={priority}
      sizes={sizes}
      className="object-cover"
    />
  );
}
