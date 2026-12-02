import { ChevronRight } from 'lucide-react';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/navigation';

/**
 * "¿Para quién es?": la puerta de entrada a la landing de cada público (Familias, Cumpleaños y
 * Profesionales). Marca v4: sin fondos pastel, una línea arriba y la acuarela grande. Cada tarjeta muestra a la persona que compra en su escena (acuarelas de muestra,
 * nunca libros de clientes; Profesionales sin contacto físico con el niño): arriba en escritorio
 * y miniatura a la izquierda en el celular. Son decorativas (alt vacío): el título ya dice a dónde
 * lleva.
 */
export async function AudienceSelector() {
  const t = await getTranslations('Home.audience');
  const audiences = [
    {
      key: 'families',
      href: '/families',
      image: '/images/audiencias/familias.webp',
      focus: 'object-[60%_40%]',
      ring: 'border-[#2f6f66]/30 text-[#2f6f66]',
    },
    {
      key: 'events',
      href: '/events',
      image: '/images/audiencias/celebraciones.webp',
      focus: 'object-center',
      ring: 'border-[#a33f33]/30 text-[#a33f33]',
    },
    {
      key: 'professionals',
      href: '/professionals',
      image: '/images/audiencias/profesionales.webp',
      focus: 'object-[50%_45%]',
      ring: 'border-[#5b4a99]/30 text-[#5b4a99]',
    },
  ] as const;

  return (
    <section aria-labelledby="audience" className="relative">
      <div className="relative border-t border-border pt-14 pb-14 lg:pt-20 lg:pb-20">
        <div className="container-page">
          <div className="mx-auto max-w-2xl pb-8 text-center">
            <h2
              id="audience"
              className="scroll-mt-28 text-[clamp(1.9rem,3.3vw,2.85rem)] leading-[1.1] font-medium"
            >
              {t('title')}
            </h2>
            <p className="mt-3 text-lg text-muted-foreground">{t('subtitle')}</p>
          </div>
          <ul className="grid gap-4 md:grid-cols-3">
            {audiences.map(({ key, href, image, focus, ring }) => (
              <li key={key}>
                <Link
                  href={href}
                  data-track="persona_selected"
                  data-track-persona={key}
                  className="group flex h-full items-center gap-4 border-t-2 border-foreground pt-4 transition md:flex-wrap md:items-start md:gap-y-4"
                >
                  <span className="relative aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-md md:aspect-[4/3.2] md:w-full md:basis-full">
                    <Image
                      src={image}
                      alt=""
                      fill
                      unoptimized
                      sizes="(min-width: 768px) 400px, 112px"
                      className={`object-cover transition duration-500 group-hover:scale-[1.03] ${focus}`}
                    />
                  </span>
                  <span className="grid flex-1 gap-1">
                    <span className="font-display text-[1.6rem] leading-tight font-medium tracking-[-0.02em]">
                      {t(`${key}.title`)}
                    </span>
                    <span className="text-[0.95rem] leading-snug text-muted-foreground">
                      {t(`${key}.text`)}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`grid size-10 shrink-0 place-items-center rounded-full border-2 transition group-hover:translate-x-0.5 md:mt-1 ${ring}`}
                  >
                    <ChevronRight className="size-5" />
                  </span>
                  <span className="sr-only">{t(`${key}.cta`)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
