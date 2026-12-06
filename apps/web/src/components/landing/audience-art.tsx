import Image from 'next/image';

/**
 * Imagen de cada tarjeta de «¿Para quién es?» (DECISIONS 375): el producto de la línea armado con
 * piezas reales del catálogo de muestra sobre un fondo liso, en vez de acuarelas de escenas.
 * Familias: tapa + página en la tablet. Celebraciones: invitación en el celular, banderín y mini
 * cuento. Profesionales: tres cuentos de una colección en abanico. Todo es decorativo (alt vacío):
 * el título de la tarjeta ya dice a dónde lleva.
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

export function FamiliesArt({ photoLabel }: { photoLabel?: string }) {
  return (
    <div className="absolute inset-0 bg-[#dcebe4]">
      {/* Tablet con una página del cuento. */}
      <div className="absolute top-[14%] right-[8%] aspect-[4/3] w-[58%] rotate-[3deg] rounded-[9%/12%] bg-white p-[2.2%] shadow-[0_22px_40px_-18px_rgb(29_39_64/0.5)]">
        <div className="relative size-full overflow-hidden rounded-[6%/8%]">
          <Pic src="/images/secciones/pagina-cohete.webp" />
        </div>
      </div>
      {/* La tapa del libro, delante. */}
      <div className={`${cover} top-[22%] left-[9%] aspect-[3/4] w-[38%] -rotate-[5deg]`}>
        <Pic src="/samples/el-invento-que-se-escapo.webp" />
      </div>
      {photoLabel && (
        <ChildPhoto
          src={BOY_PHOTO}
          label={photoLabel}
          className="right-[3%] bottom-[4%] rotate-[5deg] md:right-[6%] md:bottom-[7%]"
        />
      )}
    </div>
  );
}

export function EventsArt({ invite, photoLabel }: { invite?: string; photoLabel?: string }) {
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
      {/* Mini cuento de souvenir. */}
      <div className={`${cover} bottom-[10%] left-[10%] aspect-[3/4] w-[30%] -rotate-[6deg]`}>
        <Pic src="/samples/el-cumpleanos-mas-magico.webp" />
      </div>
      {photoLabel && (
        <ChildPhoto
          src={BOY_PHOTO}
          label={photoLabel}
          className="top-[4%] left-[3%] -rotate-[6deg] md:top-[24%] md:left-[7%]"
        />
      )}
      {/* Invitación en el celular. */}
      <div className="absolute right-[13%] bottom-[-6%] aspect-[9/17] w-[34%] rotate-[4deg] rounded-[16%/8.5%] bg-[#26324a] p-[2.2%] shadow-[0_22px_40px_-16px_rgb(29_39_64/0.55)]">
        <div className="relative flex size-full flex-col overflow-hidden rounded-[13%/7%] bg-[#fff8f1]">
          {invite && (
            <p className="px-[8%] pt-[14%] text-center font-rounded text-[clamp(0.55rem,1.25vw,0.95rem)] leading-tight font-bold text-[#a33f33]">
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

export function ProfessionalsArt({ photoLabel }: { photoLabel?: string }) {
  return (
    <div className="absolute inset-0 bg-[#e6e0f5]">
      <div className={`${cover} top-[20%] left-[8%] aspect-[3/4] w-[31%] -rotate-[8deg]`}>
        <Pic src="/samples/el-rincon-de-la-calma.webp" />
      </div>
      <div className={`${cover} top-[20%] right-[8%] aspect-[3/4] w-[31%] rotate-[8deg]`}>
        <Pic src="/samples/respiro-como-un-globo.webp" />
      </div>
      <div className={`${cover} top-[12%] left-[31%] z-[1] aspect-[3/4] w-[38%]`}>
        <Pic src="/samples/mi-visita-al-dentista.webp" />
      </div>
      {photoLabel && (
        <ChildPhoto
          src={GIRL_PHOTO}
          label={photoLabel}
          className="bottom-[4%] left-[3%] -rotate-[5deg] md:bottom-[6%] md:left-[5%]"
        />
      )}
    </div>
  );
}
