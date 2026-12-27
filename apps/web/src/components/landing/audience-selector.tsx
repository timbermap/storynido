import { getTranslations } from 'next-intl/server';

import { EventsArt, FamiliesArt, ProfessionalsArt } from '@/components/landing/audience-art';
import { Link } from '@/i18n/navigation';

/**
 * "¿Para quién es?": la puerta de entrada a la landing de cada público (Familias, Celebraciones y
 * Profesionales). Orden Profesionales, Familias, Celebraciones (Sebas, 14 dic, DECISIONS 398; antes 393). Marca v4 (DECISIONS 374-375): una línea arriba y, grande, el producto de cada
 * línea armado con piezas del catálogo de muestra (nunca libros de clientes). Arriba en escritorio
 * y miniatura a la izquierda en el celular. Cada tarjeta dice qué se lleva gratis o al instante y
 * termina en un link con texto, no en una flecha suelta (DECISIONS 398).
 */
export async function AudienceSelector() {
  const t = await getTranslations('Home.audience');
  const tHero = await getTranslations('Home.hero');
  const photoLabel = tHero('scenePhotoLabel');
  const audiences = [
    {
      key: 'professionals',
      href: '/professionals',
      art: <ProfessionalsArt photoLabel={photoLabel} title={t('professionals.bookTitle')} />,
      tone: 'bg-[#e6e0f5] text-[#5b4a99]',
    },
    {
      key: 'families',
      href: '/families',
      art: <FamiliesArt photoLabel={photoLabel} title={tHero('coverTitleMain')} />,
      tone: 'bg-[#dcebe4] text-[#2f6f66]',
    },
    {
      key: 'events',
      href: '/events',
      art: (
        <EventsArt
          invite={t('events.artInvite')}
          photoLabel={photoLabel}
          title={t('events.bookTitle')}
        />
      ),
      tone: 'bg-[#f6ded6] text-[#a33f33]',
    },
  ] as const;

  return (
    <section aria-labelledby="audience" className="relative bg-white">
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
            {audiences.map(({ key, href, art, tone }) => (
              <li key={key}>
                <Link
                  href={href}
                  data-track="persona_selected"
                  data-track-persona={key}
                  className="group grid h-full grid-cols-[8.5rem_1fr] items-start gap-4 border-t-2 border-foreground pt-4 transition md:flex md:flex-col md:gap-0"
                >
                  <span className="relative aspect-[3/3.6] w-full overflow-hidden rounded-md md:aspect-[4/3.2]">
                    <span className="absolute inset-0 transition duration-500 group-hover:scale-[1.03]">
                      {art}
                    </span>
                  </span>
                  <span className="grid content-start gap-1 md:mt-4">
                    <span className="font-display text-[1.35rem] leading-tight font-medium tracking-[-0.02em] md:text-[1.6rem]">
                      {t(`${key}.forTitle`)}
                    </span>
                    <span className="text-[0.95rem] leading-snug text-muted-foreground">
                      {t(`${key}.text`)}
                    </span>
                    <span
                      className={`mt-2 w-fit rounded-[0.6rem] px-2.5 py-1 text-[0.8rem] leading-snug font-semibold md:rounded-full ${tone}`}
                    >
                      {t(`${key}.hook`)}
                    </span>
                    <span
                      className={`mt-2 font-semibold underline-offset-4 group-hover:underline ${tone.split(' ')[1]}`}
                    >
                      {t(`${key}.link`)}{' '}
                      <span
                        aria-hidden="true"
                        className="inline-block transition group-hover:translate-x-0.5"
                      >
                        →
                      </span>
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-center text-xs text-muted-foreground">{t('illustrative')}</p>
        </div>
      </div>
    </section>
  );
}
