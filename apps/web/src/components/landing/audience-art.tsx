import Image from 'next/image';

/**
 * Imagen de cada tarjeta de «¿Para quién es?» (DECISIONS 375): el producto de la línea armado con
 * piezas reales del catálogo de muestra sobre un fondo liso, en vez de acuarelas de escenas.
 * Familias: el libro «Tomás y el cohete de cartón». Celebraciones: invitación en el celular,
 * banderín y el mini cuento del cumple de Tomás. Profesionales: el cuento de Sofía en el dentista.
 * Todo es decorativo (alt vacío): el título de la tarjeta ya dice a dónde lleva.
 *
 * Libros con título (Sebas, 14 dic, DECISIONS 398): las tapas de muestra traen la franja de arriba
 * vacía; sin título se leían como escenas y no como libros. En la portada de visitante cada libro
 * lleva su título y una flecha lo une a la foto del mismo chico (DECISIONS 396).
 *
 * Foto del chico (Sebas, 6 dic): cada tarjeta lleva en un borde la foto chiquita del mismo chico
 * que protagoniza esas piezas, para que se entienda el producto (su foto → su libro). Son chicos
 * inventados, generados con IA, nunca clientes; la sección lo aclara debajo. En escritorio es una
 * foto con borde blanco y «su foto»; en la miniatura del celular, un círculo. Solo en la
 * portada de visitante (con `photoLabel`): quien ya entró conoce el producto.
 */

const cover =
  'absolute overflow-hidden rounded-[2px_6px_6px_2px] shadow-[0_1px_0_rgb(0_0_0/0.05),0_18px_30px_-14px_rgb(29_39_64/0.45),inset_4px_0_0_rgb(0_0_0/0.07)]';

function Pic({ src, className = '' }: { src: string; className?: string }) {
  return (
    <Image
      src={src}
      alt=""
      fill
      unoptimized
      sizes="(min-width: 768px) 200px, 80px"
      className={`object-cover ${className}`}
    />
  );
}

/** La foto chiquita del chico, apoyada en un borde de la tarjeta. */
function ChildPhoto({
  src,
  label,
  className = '',
}: {
  src: string;
  label: string;
  className?: string;
}) {
  return (
    <div
      className={`absolute z-[2] w-[30%] rounded-full bg-white p-[3%] shadow-[0_10px_22px_-10px_rgb(29_39_64/0.55)] md:w-[24%] md:rounded-[3px] md:p-[2%] md:pb-0 ${className}`}
    >
      <div className="relative aspect-square overflow-hidden rounded-full md:rounded-[2px]">
        <Pic src={src} />
      </div>
      <p className="hidden py-[6%] text-center font-display text-[clamp(0.6rem,0.95vw,0.85rem)] leading-none text-[#26324a] italic md:block">
        {label}
      </p>
    </div>
  );
}

const BOY_PHOTO = '/images/secciones/foto-real.webp';
const GIRL_PHOTO = '/images/heroes/familias-foto.webp';

/** Tapa de muestra con su título escrito en la franja de arriba (las tapas la traen vacía). */
function TitledCover({
  src,
  title,
  dark = false,
  className = '',
}: {
  src: string;
  title?: string;
  dark?: boolean;
  className?: string;
}) {
  return (
    <div className={`${cover} aspect-[3/4] ${className}`}>
      <Pic src={src} />
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 z-[1] w-[7%] bg-gradient-to-r from-black/15 to-transparent"
      />
      {title && (
        <span
          className={`absolute inset-x-0 top-0 z-[1] grid h-[23%] place-items-center pr-[8%] pl-[12%] text-center font-display text-[0.55rem] leading-[1.08] font-semibold md:text-[clamp(0.6rem,1.15vw,1rem)] ${dark ? 'text-white' : 'text-[#26324a]'}`}
        >
          {title}
        </span>
      )}
    </div>
  );
}

/** Flecha a mano de la foto al libro (solo en escritorio, donde hay lugar). */
function PhotoArrow({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 60 30"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      className={`absolute z-[2] hidden w-[15%] md:block ${className}`}
    >
      <path d="M4 22 Q28 2 52 12" />
      <path d="M44 5 L53 12 L44 18" />
    </svg>
  );
}

export function FamiliesArt({ photoLabel, title }: { photoLabel?: string; title?: string }) {
  return (
    <div className="absolute inset-0 bg-[#dcebe4]">
      {/* El libro de Tomás: el mismo chico de la foto (DECISIONS 396). */}
      <TitledCover
        src="/samples/aventura-espacial.webp"
        title={title}
        dark
        className="top-[9%] right-[8%] w-[60%] rotate-[3deg] md:right-[12%] md:w-[44%]"
      />
      {photoLabel && (
        <>
          <PhotoArrow className="top-[52%] left-[30%] text-[#2f6f66]" />
          <ChildPhoto
            src={BOY_PHOTO}
            label={photoLabel}
            className="bottom-[4%] left-[3%] -rotate-[5deg] md:bottom-[7%] md:left-[5%]"
          />
        </>
      )}
    </div>
  );
}

export function EventsArt({
  invite,
  photoLabel,
  title,
}: {
  invite?: string;
  photoLabel?: string;
  title?: string;
}) {
  const flags = ['#f4a493', '#8ac8bc', '#c9bdf0', '#f3be65', '#f4a493'];
  return (
    <div className="absolute inset-0 bg-[#f6ded6]">
      {/* Banderín de la decoración. */}
      <svg
        aria-hidden="true"
        viewBox="0 0 200 40"
        preserveAspectRatio="none"
        className="absolute inset-x-[4%] top-[6%] h-[16%] w-[92%]"
      >
        <path d="M0 4 Q100 22 200 4" stroke="#26324a" strokeWidth="1" fill="none" />
        {flags.map((color, index) => {
          const x = 14 + index * 40;
          const y = 4 + 18 * (1 - Math.pow((x - 100) / 100, 2));
          return (
            <path key={x} d={`M${x - 11} ${y} L${x + 11} ${y} L${x} ${y + 24} Z`} fill={color} />
          );
        })}
      </svg>
      {/* Mini cuento de recuerdo del cumple de Tomás. */}
      <TitledCover
        src="/samples/el-cumpleanos-mas-magico.webp"
        title={title}
        className="bottom-[5%] left-[6%] w-[42%] -rotate-[5deg] md:bottom-[7%] md:left-[34%] md:w-[31%]"
      />
      {photoLabel && (
        <ChildPhoto
          src={BOY_PHOTO}
          label={photoLabel}
          className="top-[18%] left-[4%] -rotate-[6deg] md:top-[26%] md:left-[5%]"
        />
      )}
      {/* Invitación en el celular. */}
      <div className="absolute right-[6%] bottom-[-6%] aspect-[9/17] w-[40%] rotate-[4deg] rounded-[16%/8.5%] bg-[#26324a] p-[2.2%] shadow-[0_22px_40px_-16px_rgb(29_39_64/0.55)] md:right-[8%] md:w-[30%]">
        <div className="relative flex size-full flex-col overflow-hidden rounded-[13%/7%] bg-[#fff8f1]">
          {invite && (
            <p className="px-[8%] pt-[14%] text-center font-rounded text-[0.5rem] leading-tight font-bold text-[#a33f33] md:text-[clamp(0.55rem,1.1vw,0.95rem)]">
              {invite}
            </p>
          )}
          <div className={`relative flex-1 ${invite ? 'mt-[6%]' : ''}`}>
            <Pic src="/images/secciones/personaje.webp" className="object-[50%_20%]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProfessionalsArt({ photoLabel, title }: { photoLabel?: string; title?: string }) {
  return (
    <div className="absolute inset-0 bg-[#e6e0f5]">
      {/* El cuento de Sofía en el dentista: la misma nena de la foto (Sebas, 13 Dic 2026). */}
      <TitledCover
        src="/images/profesionales/sofia-dentista.webp"
        title={title}
        className="top-[9%] right-[8%] w-[60%] rotate-[3deg] md:right-[12%] md:w-[44%]"
      />
      {photoLabel && (
        <>
          <PhotoArrow className="top-[52%] left-[30%] text-[#5b4a99]" />
          <ChildPhoto
            src={GIRL_PHOTO}
            label={photoLabel}
            className="bottom-[4%] left-[3%] -rotate-[5deg] md:bottom-[7%] md:left-[5%]"
          />
        </>
      )}
    </div>
  );
}
