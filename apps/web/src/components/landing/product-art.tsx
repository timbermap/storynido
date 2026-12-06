import Image from 'next/image';
import type { ReactNode } from 'react';

/**
 * Composiciones de producto para las landings, «Así lo recibes» y los pasos (DECISIONS 376): en vez
 * de fotos de escenas (manos, mesas, tazas) o acuarelas, el producto armado con piezas reales del
 * catálogo de muestra sobre un fondo liso, como las tarjetas de «¿Para quién es?» (audience-art).
 * Cada composición usa tapas distintas, para que no se repita la misma imagen en casos parecidos.
 * Sin palabras dentro (salvo alias y «PDF»), así sirve en todos los idiomas. Todo es decorativo.
 */

const shadow = 'shadow-[0_18px_34px_-16px_rgb(29_39_64/0.5)]';
const cover = `absolute overflow-hidden rounded-[2px_6px_6px_2px] ${shadow} after:absolute after:inset-y-0 after:left-0 after:w-[4%] after:bg-black/[0.07]`;
const sheet = `absolute bg-white ${shadow}`;

function Pic({ src, className = '' }: { src: string; className?: string }) {
  return (
    <Image
      src={src}
      alt=""
      fill
      unoptimized
      sizes="(min-width: 768px) 320px, 160px"
      className={`object-cover ${className}`}
    />
  );
}

/** Lienzo: llena su caja (que fija la proporción) con un fondo liso. */
function Canvas({ bg, children }: { bg: string; children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="absolute inset-0 block overflow-hidden"
      style={{ background: bg }}
    >
      {children}
    </span>
  );
}

/** Celular de la marca (marco azul noche) con lo que se le pase adentro. */
function Phone({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span
      className={`absolute block aspect-[9/17] rounded-[16%/8.5%] bg-[#26324a] p-[2.4%] ${shadow} ${className}`}
    >
      <span className="relative block size-full overflow-hidden rounded-[13%/7%] bg-[#fff8f1]">
        {children}
      </span>
    </span>
  );
}

/** Ficha de archivo PDF con la flecha de descarga. */
function PdfChip({ className }: { className: string }) {
  return (
    <span
      className={`absolute flex aspect-[4/5] flex-col items-center justify-center gap-[8%] rounded-[12%] bg-white ${shadow} ${className}`}
    >
      <svg viewBox="0 0 24 24" className="w-[42%] text-[#b84a31]" fill="none" aria-hidden="true">
        <path
          d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="rounded-[0.3em] bg-[#b84a31] px-[0.45em] py-[0.1em] font-sans text-[clamp(0.45rem,1.1vw,0.8rem)] leading-none font-bold tracking-wide text-white">
        PDF
      </span>
    </span>
  );
}

/** Líneas de texto de una página (barras grises). */
function TextLines({ count, className = '' }: { count: number; className?: string }) {
  return (
    <span className={`flex flex-col gap-[9%] ${className}`}>
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          className="block h-[0.32em] rounded-full bg-[#26324a]/15"
          style={{ width: index === count - 1 ? '62%' : '100%' }}
        />
      ))}
    </span>
  );
}

/** Banderín: guirnalda con banderitas de colores. */
function Garland({ className, faces = false }: { className: string; faces?: boolean }) {
  const flags = ['#f4a493', '#8ac8bc', '#c9bdf0', '#f3be65', '#f4a493'];
  return (
    <span className={`absolute block ${className}`}>
      <svg viewBox="0 0 200 40" preserveAspectRatio="none" className="size-full" aria-hidden="true">
        <path d="M0 4 Q100 22 200 4" stroke="#26324a" strokeWidth="1" fill="none" />
        {flags.map((color, index) => {
          const x = 20 + index * 40;
          const y = 4 + 18 * (1 - Math.pow((x - 100) / 100, 2));
          return (
            <g key={x}>
              <path d={`M${x - 13} ${y} L${x + 13} ${y} L${x} ${y + 28} Z`} fill={color} />
              {faces && <circle cx={x} cy={y + 9} r="5.5" fill="#fff8f1" />}
            </g>
          );
        })}
      </svg>
    </span>
  );
}

/** Sticker redondo con la cara del personaje de muestra. */
function Sticker({ className }: { className: string }) {
  return (
    <span
      className={`absolute block aspect-square overflow-hidden rounded-full border-[0.18em] border-white bg-[#fff1e4] shadow-[0_6px_12px_-6px_rgb(29_39_64/0.5)] ${className}`}
    >
      <Pic src="/images/secciones/personaje.webp" className="scale-[1.9] object-[50%_14%]" />
    </span>
  );
}

/* ——— Familias ——— */

/** Paso 3 de Familias: el ebook llega al celular, en PDF. */
export function EbookPhoneArt() {
  return (
    <Canvas bg="#e3ecf5">
      <PdfChip className="top-[30%] left-[16%] w-[19%] -rotate-[7deg]" />
      <Phone className="top-[9%] right-[24%] w-[33%] rotate-[4deg]">
        <Pic src="/samples/buenas-noches.webp" />
      </Phone>
    </Canvas>
  );
}

/** «Así lo recibes» (ebook): el cuento abierto en la tablet, tapa y página con texto. */
export function EbookSpreadArt() {
  return (
    <Canvas bg="#efe5d4">
      <span
        className={`absolute top-[15%] left-[9%] block aspect-[4/3] w-[70%] -rotate-[2deg] rounded-[6%/8%] bg-[#26324a] p-[1.8%] ${shadow}`}
      >
        <span className="grid size-full grid-cols-2 overflow-hidden rounded-[4.5%/6%] bg-[#fffaf3]">
          <span className="relative block">
            <Pic src="/samples/secreto-del-fondo-del-mar.webp" className="object-[50%_70%]" />
          </span>
          <span className="flex flex-col justify-center px-[12%] text-[clamp(0.6rem,1.6vw,1.1rem)]">
            <TextLines count={5} className="h-[34%]" />
          </span>
        </span>
      </span>
      <PdfChip className="right-[8%] bottom-[12%] w-[17%] rotate-[6deg]" />
    </Canvas>
  );
}

/* ——— Celebraciones ——— */

/** Hojas imprimibles del kit: stickers, banderín y un laberinto. */
function KitSheets() {
  return (
    <>
      {/* Laberinto (actividades). */}
      <span className={`${sheet} top-[15%] left-[8%] aspect-[3/4] w-[30%] -rotate-[8deg] p-[3%]`}>
        <svg viewBox="0 0 30 40" className="size-full" fill="none" aria-hidden="true">
          <path
            d="M3 3h24v34H3zM3 10h17M10 10v8m0 8h17M17 18v8M3 30h10m7 0v7M10 18h10"
            stroke="#26324a"
            strokeOpacity="0.55"
            strokeWidth="1.2"
          />
        </svg>
      </span>
      {/* Banderín para recortar. */}
      <span className={`${sheet} top-[11%] right-[8%] aspect-[3/4] w-[30%] rotate-[7deg]`}>
        <Garland faces className="inset-x-[6%] top-[12%] h-[28%]" />
        <Garland faces className="inset-x-[6%] top-[52%] h-[28%]" />
      </span>
      {/* Hoja de stickers, delante. */}
      <span
        className={`${sheet} top-[20%] left-[33%] z-[1] grid aspect-[3/4] w-[34%] grid-cols-2 gap-[8%] p-[9%]`}
      >
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <span key={index} className="relative">
            <Sticker className="inset-0 border-[#f6ded6]" />
          </span>
        ))}
      </span>
    </>
  );
}

/** «Así lo recibes» (kit) y Cómo funciona: las hojas del kit listas para imprimir. */
export function KitSheetsArt() {
  return (
    <Canvas bg="#fbe8cf">
      <KitSheets />
    </Canvas>
  );
}

/** Paso 3 de Celebraciones: se descarga y se imprime (las hojas + el PDF). */
export function KitDownloadArt() {
  return (
    <Canvas bg="#f6ded6">
      <KitSheets />
      <PdfChip className="right-[6%] bottom-[8%] z-[2] w-[17%] rotate-[5deg]" />
    </Canvas>
  );
}

/** Paso 2 de Celebraciones: la muestra gratis, el personaje y su mini cuento. */
export function PartySampleArt() {
  return (
    <Canvas bg="#fdeedd">
      <span
        className={`absolute top-[16%] left-[13%] block w-[34%] -rotate-[6deg] rounded-[6%] bg-white p-[2.5%] pb-[9%] ${shadow}`}
      >
        <span className="relative block aspect-square overflow-hidden rounded-[4%] bg-[#fff1e4]">
          <Pic src="/images/secciones/personaje.webp" className="object-[50%_20%]" />
        </span>
      </span>
      <span className={`${cover} top-[12%] right-[14%] aspect-[3/4] w-[33%] rotate-[5deg]`}>
        <Pic src="/samples/los-mejores-del-mundo.webp" />
      </span>
      <span className="absolute right-[40%] bottom-[12%] grid aspect-square w-[13%] place-items-center rounded-full bg-[#2f8f6f] text-white shadow-[0_8px_16px_-8px_rgb(29_39_64/0.6)]">
        <svg viewBox="0 0 24 24" className="w-[55%]" fill="none" aria-hidden="true">
          <path
            d="m5 12.5 4.5 4.5L19 7.5"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </Canvas>
  );
}

/** Hero de Celebraciones: la invitación en el celular, el banderín, stickers y el mini cuento. */
export function PartyHeroArt({ invite }: { invite: string }) {
  return (
    <Canvas bg="#ffe7df">
      <Garland className="inset-x-[3%] top-[5%] h-[15%]" />
      <span className={`${cover} bottom-[11%] left-[9%] aspect-[3/4] w-[25%] -rotate-[7deg]`}>
        <Pic src="/samples/superheroe-por-un-dia.webp" />
      </span>
      <Sticker className="bottom-[9%] left-[36%] w-[11%] rotate-[8deg]" />
      <Sticker className="top-[30%] left-[30%] w-[9%] -rotate-[10deg]" />
      <Phone className="right-[22%] -bottom-[8%] w-[29%] rotate-[4deg]">
        <span className="flex size-full flex-col">
          <span className="px-[8%] pt-[14%] text-center font-rounded text-[clamp(0.6rem,1.5vw,1.15rem)] leading-tight font-bold text-[#a33f33]">
            {invite}
          </span>
          <span className="relative mt-[6%] block flex-1">
            <Pic src="/images/secciones/personaje.webp" className="object-[50%_20%]" />
          </span>
        </span>
      </Phone>
      <span className={`${cover} top-[22%] right-[4%] aspect-[3/4] w-[18%] rotate-[9deg]`}>
        <Pic src="/samples/unicornio-del-arcoiris.webp" />
      </span>
    </Canvas>
  );
}

/* ——— Profesionales ——— */

const PRO_LIBRARY = [
  '/samples/el-volcan-del-enojo.webp',
  '/samples/esperar-mi-turno.webp',
  '/samples/los-ruidos-fuertes.webp',
  '/samples/mi-termometro-verde-amarillo-rojo.webp',
  '/samples/voy-al-medico-y-me-vacunan.webp',
  '/samples/me-equivoque-y-no-pasa-nada.webp',
  '/samples/las-letras-que-bailan.webp',
  '/samples/cuando-todo-es-demasiado-ruido.webp',
] as const;

/** Hero de Profesionales: la biblioteca de cuentos de la cuenta, cada uno con su alias. */
export function ProLibraryArt() {
  const tags = ['#8ac8bc', '#c9bdf0', '#f3be65', '#f4a493'];
  return (
    <Canvas bg="#ece7fb">
      <span
        className={`absolute inset-x-[8%] top-[8%] block rounded-[3%/4%] bg-white pb-[3%] ${shadow}`}
      >
        <span className="flex h-[2.2em] min-h-3 items-center gap-[1.2%] border-b border-[#26324a]/10 px-[3%]">
          {['#f4a493', '#f3be65', '#8ac8bc'].map((color) => (
            <span
              key={color}
              className="block aspect-square w-[1.6%] rounded-full"
              style={{ background: color }}
            />
          ))}
        </span>
        <span className="mx-[4%] mt-[3%] grid grid-cols-4 gap-x-[4%] gap-y-[1em]">
          {PRO_LIBRARY.map((src, index) => (
            <span key={src} className="flex flex-col gap-[0.4em]">
              <span className="relative block aspect-[3/4] overflow-hidden rounded-[3px_6px_6px_3px] shadow-[0_8px_14px_-8px_rgb(29_39_64/0.5)]">
                <Pic src={src} />
              </span>
              <span className="flex items-center gap-[6%]">
                <span
                  className="block aspect-square w-[12%] rounded-full"
                  style={{ background: tags[index % 4] }}
                />
                <span className="block h-[0.3rem] w-[55%] rounded-full bg-[#26324a]/15" />
              </span>
            </span>
          ))}
        </span>
      </span>
    </Canvas>
  );
}

/** Paso 1 de Profesionales: una cuenta con sus carpetas de proyectos. */
export function ProAccountArt() {
  const folders = ['#c9bdf0', '#8ac8bc', '#f3be65'];
  return (
    <Canvas bg="#e7f1ec">
      <span
        className={`absolute top-[12%] left-[17%] flex w-[66%] flex-col gap-[7%] rounded-[6%] bg-white p-[6%] ${shadow}`}
      >
        <span className="flex items-center gap-[6%]">
          <span className="grid aspect-square w-[20%] place-items-center rounded-full bg-[#6f5bd6] text-white">
            <svg viewBox="0 0 24 24" className="w-[55%]" fill="none" aria-hidden="true">
              <circle cx="12" cy="8.5" r="3.8" stroke="currentColor" strokeWidth="2.2" />
              <path
                d="M4.5 20c1.3-3.8 4-5.6 7.5-5.6s6.2 1.8 7.5 5.6"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span className="flex flex-1 flex-col gap-[0.35rem]">
            <span className="block h-[0.45rem] w-[70%] rounded-full bg-[#26324a]/70" />
            <span className="block h-[0.35rem] w-[45%] rounded-full bg-[#26324a]/20" />
          </span>
        </span>
        {folders.map((color, index) => (
          <span
            key={color}
            className="flex items-center gap-[6%] rounded-[0.5rem] bg-[#f8f3ea] p-[3.5%]"
          >
            <span
              className="block aspect-[5/4] w-[14%] rounded-[0.2rem]"
              style={{ background: color }}
            />
            <span
              className="block h-[0.35rem] rounded-full bg-[#26324a]/25"
              style={{ width: `${55 - index * 10}%` }}
            />
          </span>
        ))}
      </span>
    </Canvas>
  );
}

/** Paso 3 de Profesionales: un cuento por niño, con alias y su nivel de lectura. */
export function ProAliasArt() {
  const rows = [
    { alias: 'Leo', src: '/samples/hoy-estoy-triste.webp', level: 1 },
    { alias: 'Mía', src: '/samples/un-pasito-mas.webp', level: 2 },
    { alias: 'Sam', src: '/samples/mi-rutina-de-la-manana.webp', level: 3 },
  ];
  return (
    <Canvas bg="#f1ebfa">
      <span
        className={`absolute top-[10%] left-[12%] flex w-[76%] flex-col gap-[0.55em] rounded-[6%] bg-white p-[5%] ${shadow}`}
      >
        {rows.map(({ alias, src, level }) => (
          <span key={alias} className="flex items-center gap-[0.8em]">
            <span className="relative block aspect-[3/4] w-[2.4em] shrink-0 overflow-hidden rounded-[2px_5px_5px_2px] shadow-[0_6px_10px_-6px_rgb(29_39_64/0.5)]">
              <Pic src={src} />
            </span>
            <span className="flex flex-1 flex-col items-start gap-[0.35rem]">
              <span className="font-sans text-[clamp(0.6rem,1.4vw,0.95rem)] leading-none font-bold text-[#26324a]">
                {alias}
              </span>
              <span className="flex w-full gap-[6%]">
                {[1, 2, 3].map((dot) => (
                  <span
                    key={dot}
                    className={`block h-[0.4rem] w-[22%] rounded-full ${dot <= level ? 'bg-[#6f5bd6]' : 'bg-[#26324a]/12'}`}
                  />
                ))}
              </span>
            </span>
          </span>
        ))}
      </span>
    </Canvas>
  );
}

/* ——— Libro impreso (muy pronto) ——— */

/**
 * Bloque de hojas de un libro de tapa dura: capas blancas y crema corridas hacia abajo a la derecha,
 * con `box-shadow` para que no las corte el `overflow-hidden` de la tapa.
 */
export const pageBlockShadow =
  'shadow-[1.5px_1.5px_0_#fffdf8,3px_3px_0_#e9dfcf,4.5px_4.5px_0_#fffdf8,6px_6px_0_#e9dfcf,7.5px_7.5px_0_#fffdf8,9px_9px_0_#d9ccb8,0_34px_44px_-18px_rgb(29_39_64/0.55)]';

/** Lomo visto de frente, en una pila de libros acostados. */
function Spine({ color, className }: { color: string; className: string }) {
  return (
    <span
      className={`absolute block rounded-[3px] ${shadow} ${className}`}
      style={{
        background: `linear-gradient(180deg, rgb(255 255 255/0.14), transparent 30%, rgb(0 0 0/0.12)), ${color}`,
      }}
    >
      <span className="absolute inset-y-[28%] left-[14%] w-[30%] rounded-full bg-white/70" />
      <span className="absolute inset-y-[28%] right-[10%] w-[6%] rounded-full bg-white/50" />
    </span>
  );
}

/**
 * El libro impreso que viene (Sebas, 6 dic): una tapa dura parada con el grosor de sus hojas y una
 * pila de libros acostados, armada con tapas del catálogo de muestra (DECISIONS 376, sin foto de
 * escena). El título va en la franja de arriba de la tapa, para que se lea como libro.
 */
export function PrintedBookArt({ title }: { title: string }) {
  return (
    <Canvas bg="#efe3d0">
      <span className="absolute inset-x-0 bottom-0 h-[24%] bg-[#e4d3bb]" />
      <Spine color="#26324a" className="right-[8%] bottom-[24%] h-[7.5%] w-[40%]" />
      <Spine color="#c4553b" className="right-[11%] bottom-[31.5%] h-[6.5%] w-[36%]" />
      <Spine color="#7fae9a" className="right-[9%] bottom-[38%] h-[6.5%] w-[38%]" />
      <span
        className={`absolute bottom-[17%] left-[14%] block aspect-[3/4] w-[40%] -rotate-[3deg] overflow-hidden rounded-[2px_6px_6px_2px] ${pageBlockShadow} after:absolute after:inset-y-0 after:left-0 after:w-[5%] after:bg-black/[0.12]`}
      >
        <Pic src="/samples/gol-de-campeon.webp" />
        <span className="absolute inset-x-0 top-0 flex h-[21%] items-center justify-center px-[10%] text-center font-display text-[clamp(0.55rem,1.25vw,0.95rem)] leading-[1.08] font-semibold text-balance text-navy">
          {title}
        </span>
      </span>
      <span
        className={`absolute right-[16%] bottom-[44.5%] block aspect-[3/4] w-[24%] rotate-[5deg] overflow-hidden rounded-[2px_5px_5px_2px] ${pageBlockShadow} after:absolute after:inset-y-0 after:left-0 after:w-[5%] after:bg-black/[0.12]`}
      >
        <Pic src="/samples/el-tesoro-de-la-isla.webp" />
      </span>
    </Canvas>
  );
}
