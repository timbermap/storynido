import type { ReactNode } from 'react';

import { ImageSlot } from '@/components/landing/image-slot';

/**
 * Hero con una sola foto horizontal (Profesionales y Celebraciones). `caption` es un rótulo chico
 * en la esquina («Imagen ilustrativa») para las fotos que no son de un cliente real.
 */
export function HeroPhoto({
  src,
  alt,
  width,
  height,
  tone,
  caption,
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  tone?: string;
  caption?: string;
}) {
  return (
    <figure className="mx-auto w-full max-w-[40rem] lg:max-w-none">
      <div className="relative overflow-hidden rounded-[2rem] shadow-[0_30px_60px_-24px_rgb(38_50_74/0.35)]">
        <ImageSlot
          src={src}
          alt={alt}
          width={width}
          height={height}
          priority
          sizes="(min-width: 1024px) 640px, 92vw"
          tone={tone}
        />
        {caption && (
          <figcaption className="absolute right-3 bottom-3 rounded-full bg-white/80 px-2.5 py-0.5 text-[0.72rem] font-bold text-foreground backdrop-blur-sm sm:right-4 sm:bottom-4">
            {caption}
          </figcaption>
        )}
      </div>
    </figure>
  );
}

/**
 * Hero con una composición de producto (product-art) en vez de foto (DECISIONS 376): misma caja y
 * sombra que HeroPhoto, 4:3. `alt` describe la composición para lectores de pantalla.
 */
export function HeroArt({
  alt,
  caption,
  children,
}: {
  alt: string;
  caption?: string;
  children: ReactNode;
}) {
  return (
    <figure className="mx-auto w-full max-w-[40rem] lg:max-w-none">
      <div
        role="img"
        aria-label={alt}
        className="relative aspect-[4/3] overflow-hidden rounded-[2rem] shadow-[0_30px_60px_-24px_rgb(38_50_74/0.35)]"
      >
        {children}
        {caption && (
          <figcaption className="absolute right-3 bottom-3 rounded-full bg-white/80 px-2.5 py-0.5 text-[0.72rem] font-bold text-foreground backdrop-blur-sm sm:right-4 sm:bottom-4">
            {caption}
          </figcaption>
        )}
      </div>
    </figure>
  );
}

/** Hero de Familias: la página del cuento y, encima, la foto de quien se ve en el libro. */
export function HeroFamilias({ pageAlt, photoAlt }: { pageAlt: string; photoAlt: string }) {
  return (
    <figure className="relative mx-auto w-full max-w-[30rem] pb-8 lg:max-w-[34rem]">
      <div className="ml-auto w-[88%] overflow-hidden rounded-[2rem] shadow-[0_30px_60px_-24px_rgb(38_50_74/0.35)]">
        <ImageSlot
          src="/images/heroes/familias-pagina.webp"
          alt={pageAlt}
          width={1200}
          height={1500}
          priority
          sizes="(min-width: 1024px) 480px, 80vw"
          tone="bg-[#f0dcae]"
        />
      </div>
      <div className="absolute bottom-0 left-0 w-[38%] -rotate-3 overflow-hidden rounded-full border-[6px] border-white shadow-[0_22px_44px_rgb(38_50_74/0.28)]">
        <ImageSlot
          src="/images/heroes/familias-foto.webp"
          alt={photoAlt}
          width={600}
          height={600}
          sizes="(min-width: 1024px) 200px, 34vw"
          tone="bg-[#f4a493]"
        />
      </div>
    </figure>
  );
}

/** Hero de Celebraciones: las cuatro piezas del kit, impresas, con el mismo protagonista. */
export function HeroKit({
  alts,
}: {
  alts: Record<'invitation' | 'book' | 'stickers' | 'bookmarks', string>;
}) {
  // Una sola foto del kit completo; el alt resume las piezas.
  const alt = [alts.invitation, alts.book, alts.stickers, alts.bookmarks].join(' · ');
  return (
    <HeroPhoto
      src="/images/heroes/kit-completo.webp"
      alt={alt}
      width={1600}
      height={1200}
      tone="bg-[#ffe7df]"
    />
  );
}

/**
 * Hero de la home: de la foto al libro. El libro impreso de fondo y, encima, dos polaroids pegadas
 * con cinta: la foto del chico y, al lado, su personaje dibujado (DECISIONS 189). Las dos imágenes
 * de arriba son de muestra hasta tener fotos reales.
 */
export function HeroScene({
  bookAlt,
  photoAlt,
  characterAlt,
  photoLabel,
  characterLabel,
  caption,
}: {
  bookAlt: string;
  photoAlt: string;
  characterAlt: string;
  photoLabel: string;
  characterLabel: string;
  /** Rótulo «Imagen ilustrativa»: la foto, el personaje y el libro son de muestra. */
  caption?: string;
}) {
  const polaroid =
    'absolute top-0 z-10 w-[34%] bg-white p-[2.2%] pb-[7%] shadow-[0_16px_28px_-10px_rgb(38_50_74/0.5)] rounded-lg';
  const tape =
    'absolute -top-[4%] left-1/2 h-[9%] w-[30%] -translate-x-1/2 -rotate-3 rounded-sm bg-[#f7b5a4]/85';
  return (
    <figure className="relative mx-auto w-full max-w-[40rem] pt-[20%] lg:max-w-none">
      <div className={`${polaroid} left-[10%] -rotate-[5deg]`}>
        <span aria-hidden="true" className={tape} />
        <ImageSlot
          src="/images/secciones/foto-real.webp"
          alt={photoAlt}
          width={900}
          height={900}
          // Parte de la primera pantalla: carga de inmediato (con `lazy` aparecía en blanco).
          priority
          sizes="(min-width: 1024px) 200px, 30vw"
          tone="bg-[#f4a493]"
          className="rounded-[3px]"
        />
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-[1%] text-center font-script text-[clamp(1.05rem,2vw,1.5rem)] leading-none"
        >
          {photoLabel}
        </span>
      </div>
      <span
        aria-hidden="true"
        className="absolute top-[6%] left-[46.5%] z-10 text-3xl font-bold text-[#a33f33]"
      >
        →
      </span>
      <div className={`${polaroid} left-[52%] rotate-[4deg]`}>
        <span aria-hidden="true" className={tape} />
        <ImageSlot
          src="/images/secciones/personaje.webp"
          alt={characterAlt}
          width={900}
          height={900}
          priority
          sizes="(min-width: 1024px) 200px, 30vw"
          tone="bg-[#fff1e6]"
          className="rounded-[3px]"
        />
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-[1%] text-center font-script text-[clamp(1.05rem,2vw,1.5rem)] leading-none"
        >
          {characterLabel}
        </span>
      </div>
      <div className="relative overflow-hidden rounded-[2rem] shadow-[0_30px_60px_-24px_rgb(38_50_74/0.35)]">
        <ImageSlot
          src="/images/heroes/libro-impreso.webp"
          alt={bookAlt}
          width={1400}
          height={1045}
          priority
          sizes="(min-width: 1024px) 640px, 92vw"
          tone="bg-[#e9dcc3]"
        />
        {caption && (
          <figcaption className="absolute right-3 bottom-3 rounded-full bg-white/80 px-2.5 py-0.5 text-[0.72rem] font-bold text-foreground backdrop-blur-sm sm:right-4 sm:bottom-4">
            {caption}
          </figcaption>
        )}
      </div>
    </figure>
  );
}

/**
 * Hero de la home, marca v4 (DECISIONS 374): las tapas de tres cuentos de muestra en abanico, como
 * protagonistas, y la foto de quien se ve en la tapa del medio. Todo es del elenco de muestra
 * (nunca un libro de cliente): el rótulo «Imagen ilustrativa» lo aclara.
 */
export function HeroCovers({
  bookAlt,
  photoAlt,
  photoLabel,
  characterLabel,
  coverTitles,
  caption,
}: {
  bookAlt: string;
  photoAlt: string;
  photoLabel: string;
  characterLabel: string;
  /** Títulos en la franja de arriba de cada tapa, para que se lean como libros y no como dibujos sueltos. */
  coverTitles?: { main: string; left: string; right: string };
  caption?: string;
}) {
  // Las tapas de muestra traen la franja del título vacía (el título se compone aparte): acá lo ponemos.
  const title =
    'pointer-events-none absolute inset-x-0 top-0 flex h-[21%] items-center justify-center px-[9%] text-center font-display leading-[1.08] font-semibold text-balance';
  // Con el bloque de hojas a la derecha y abajo, cada tapa se lee como un libro y no como un dibujo
  // suelto (Sebas, 6 dic: que StoryNido se asocie a libros).
  const cover =
    'absolute overflow-hidden rounded-[3px_8px_8px_3px] shadow-[1.5px_1.5px_0_#fffdf8,3px_3px_0_#e9dfcf,4.5px_4.5px_0_#fffdf8,6px_6px_0_#e9dfcf,7.5px_7.5px_0_#fffdf8,9px_9px_0_#d9ccb8,0_30px_60px_-22px_rgb(29_39_64/0.5),inset_7px_0_0_rgb(0_0_0/0.1)]';
  return (
    <figure className="relative mx-auto aspect-[10/9] w-full max-w-[36rem] lg:max-w-none">
      <div className={`${cover} top-[14%] left-0 z-[2] w-[44%] -rotate-[7deg]`}>
        <ImageSlot
          src="/samples/valle-de-los-dinosaurios.webp"
          alt=""
          width={1200}
          height={1600}
          priority
          sizes="(min-width: 1024px) 240px, 40vw"
          tone="bg-[#bfe3d3]"
        />
        {coverTitles && (
          <span
            aria-hidden="true"
            className={`${title} text-[clamp(0.6rem,1.15vw,0.85rem)] text-navy`}
          >
            {coverTitles.left}
          </span>
        )}
      </div>
      <div className={`${cover} top-[24%] right-0 z-[1] w-[40%] rotate-[8deg]`}>
        <ImageSlot
          src="/samples/reino-encantado.webp"
          alt=""
          width={1200}
          height={1600}
          priority
          sizes="(min-width: 1024px) 220px, 36vw"
          tone="bg-[#d9d3ef]"
        />
        {coverTitles && (
          <span
            aria-hidden="true"
            className={`${title} text-[clamp(0.58rem,1.05vw,0.8rem)] text-navy`}
          >
            {coverTitles.right}
          </span>
        )}
      </div>
      <div className={`${cover} top-0 left-[25%] z-[3] w-[54%] rotate-[2deg]`}>
        <ImageSlot
          src="/samples/aventura-espacial.webp"
          alt={bookAlt}
          width={1200}
          height={1600}
          priority
          sizes="(min-width: 1024px) 300px, 50vw"
          tone="bg-[#26324a]"
        />
        {coverTitles && (
          <span
            aria-hidden="true"
            className={`${title} text-[clamp(0.85rem,1.7vw,1.3rem)] text-white`}
          >
            {coverTitles.main}
          </span>
        )}
      </div>
      <div className="absolute bottom-0 left-[4%] z-[4] w-[27%] -rotate-[4deg] bg-white p-[2.4%] pb-[8%] shadow-[0_18px_40px_-16px_rgb(29_39_64/0.5)]">
        <ImageSlot
          src="/images/secciones/foto-real.webp"
          alt={photoAlt}
          width={900}
          height={900}
          priority
          sizes="(min-width: 1024px) 150px, 26vw"
          tone="bg-[#f4a493]"
        />
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-[2.5%] text-center font-display text-[clamp(0.8rem,1.4vw,1rem)] text-muted-foreground italic"
        >
          {photoLabel}
        </span>
      </div>
      <span
        aria-hidden="true"
        className="absolute bottom-[13%] left-[33%] z-[5] font-display text-[clamp(0.9rem,1.6vw,1.15rem)] font-medium text-primary italic"
      >
        → {characterLabel}
      </span>
      {caption && (
        <figcaption className="absolute right-[2%] bottom-[2%] z-[5] rounded-full bg-white/85 px-2.5 py-0.5 text-[0.72rem] font-semibold text-foreground">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
