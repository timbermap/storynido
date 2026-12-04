import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import type { Locale } from '@storynido/shared';

import { FreeCharacter } from '@/components/free-character/free-character';
import { FaqList } from '@/components/home/faq-list';
import { JsonLd } from '@/components/json-ld';
import { PhotoPromise } from '@/components/landing/photo-promise';
import { brand } from '@/lib/brand';
import { localizedAlternates } from '@/lib/seo';
import { SITE_URL, absoluteUrl } from '@/lib/site';
import { getPathname } from '@/i18n/navigation';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: 'FreeCharacter' });
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: localizedAlternates(locale, () => '/free-character'),
  };
}

/**
 * Personaje gratis (DECISIONS 379): la página a la que llevan las redes y Google. Arriba las
 * cuatro tarjetas; abajo, qué hacemos con la foto y las dudas más comunes.
 */
export default async function FreeCharacterPage({ params }: Props) {
  const locale = (await params).locale as Locale;
  const t = await getTranslations('FreeCharacter');
  const faq = (['free', 'photo', 'share', 'story'] as const).map((key) => ({
    question: t(`faq.${key}.q`),
    answer: t(`faq.${key}.a`),
  }));
  return (
    <>
      <section className="container-page grid max-w-3xl gap-4 pt-10 text-center lg:pt-14">
        <p className="text-xs font-semibold tracking-[0.16em] text-primary uppercase">
          {t('kicker')}
        </p>
        <h1 className="text-[clamp(2.4rem,5vw,4rem)] leading-[1.02]">
          {t.rich('title', { hl: (chunks) => <em className="text-primary">{chunks}</em> })}
        </h1>
        <p className="text-lg text-muted-foreground">{t('lead')}</p>
      </section>
      <FreeCharacter heading={false} className="pt-8" />
      <PhotoPromise free />
      <section className="container-page grid max-w-3xl gap-6 pb-16">
        <h2 className="text-[clamp(1.6rem,2.6vw,2.2rem)] leading-[1.15]">{t('faqTitle')}</h2>
        <FaqList items={faq} />
      </section>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          name: t('metaTitle'),
          description: t('metaDescription'),
          applicationCategory: 'DesignApplication',
          operatingSystem: 'Web',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          url: absoluteUrl(getPathname({ locale, href: '/free-character' })),
          publisher: { '@type': 'Organization', name: brand.name, url: SITE_URL },
        }}
      />
    </>
  );
}
