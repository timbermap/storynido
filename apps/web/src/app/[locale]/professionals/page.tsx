import { FreeCharacter } from '@/components/free-character/free-character';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { DEFAULT_PRO_DISCOUNTS, PACK_OFFERS, packUnitMinor, type Locale } from '@storynido/shared';

import { AuthLink } from '@/components/auth/auth-link';
import { HeroArt } from '@/components/home/hero-photo';
import { ProLibraryArt, type ProLibraryItem } from '@/components/landing/product-art';
import { JsonLd } from '@/components/json-ld';
import { RememberChannel } from '@/components/landing/remember-channel';
import { TalkToUs } from '@/components/landing/talk-to-us';
import {
  LandingChecklist,
  LandingFaq,
  LandingFinalCta,
  LandingHero,
  ctaClass,
} from '@/components/landing/sections';
import { PhotoPromise } from '@/components/landing/photo-promise';
import { MadeToMeasure, PersonaGrid, madeExampleStory } from '@/components/professionals/personas';
import { brand } from '@/lib/brand';
import { formatPrice, formatWholePrice } from '@/lib/format';
import { Link } from '@/i18n/navigation';
import { localizedAlternates } from '@/lib/seo';
import { lowestPrice } from '@/lib/offer';
import { getOffer, getStories } from '@/lib/server/api';
import { getDisplayCountry } from '@/lib/server/request-context';
import { absoluteUrl } from '@/lib/site';

import { AnchorLink } from '@/components/anchor-link';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: 'Landing.professionals' });
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: localizedAlternates(locale, () => '/professionals'),
  };
}

/**
 * StoryNido Profesionales: colecciones educativas y una cuenta para todos los proyectos.
 * A diferencia de Familias y Eventos, se crea con cuenta (el creador la pide antes de empezar).
 */
export default async function ProfessionalsPage({ params }: Props) {
  const locale = (await params).locale as Locale;
  const display = await getDisplayCountry(locale);
  const [t, stories, offer] = await Promise.all([
    getTranslations('Landing.professionals'),
    getStories(locale, undefined, { channel: 'professionals' }).catch(() => []),
    getOffer(display.country, locale),
  ]);
  const price = lowestPrice(offer, locale, display.country, undefined, true);
  const pack = PACK_OFFERS[0];
  const packPrice = formatWholePrice(pack.priceMinor, 'USD', locale, display.country);
  const packUnit = formatPrice(packUnitMinor(pack), 'USD', locale, display.country);
  // Descuentos por volumen (no hay suscripción): los escalones de fábrica de la cuenta.
  const [first, second, third] = DEFAULT_PRO_DISCOUNTS.tiers;
  const cta = (
    <AuthLink
      href={{ pathname: '/create', query: { line: 'professionals' } }}
      guest={t('cta')}
      member={t('ctaSignedIn')}
      className={ctaClass}
    />
  );
  // Arriba, primero los ejemplos: la cuenta se pide recién al crear.
  const heroCta = (
    <AnchorLink target="examples" className={ctaClass}>
      {t('ctaExamples')}
    </AnchorLink>
  );
  const four = ['1', '2', '3', '4'] as const;
  const six = ['1', '2', '3', '4', '5', '6'] as const;

  return (
    <>
      <RememberChannel channel="professionals" />
      <LandingHero
        tone="lavender"
        eyebrow={t('eyebrow')}
        title={t('title')}
        subtitle={t('subtitle')}
        cta={heroCta}
        note={t('note')}
        media={
          <HeroArt alt={t('imageAlt')}>
            <ProLibraryArt items={t.raw('library') as ProLibraryItem[]} />
          </HeroArt>
        }
      />
      {/* «¿Cuál es tu trabajo?» como en las plantillas (DECISIONS 325); los objetivos, allá. */}
      <PersonaGrid id="examples" locale={locale} stories={stories} landing />
      {/* Precio a la vista y sin suscripción: se paga cada cuento, con descuento por volumen. */}
      <LandingChecklist
        tone="navy"
        title={t('pricingTitle')}
        subtitle={t('pricingSubtitle')}
        items={[
          {
            title: t('pricing.1.title', { price: price ?? '—' }),
            text: t('pricing.1.text', { price: price ?? '—' }),
          },
          {
            title: t('pricing.2.title'),
            text: t('pricing.2.text', {
              n1: first?.minPurchases ?? 5,
              p1: first?.percent ?? 10,
              n2: second?.minPurchases ?? 10,
              p2: second?.percent ?? 15,
              n3: third?.minPurchases ?? 20,
              p3: third?.percent ?? 20,
              days: DEFAULT_PRO_DISCOUNTS.windowDays,
            }),
          },
          { title: t('pricing.3.title'), text: t('pricing.3.text') },
          // Pack consultorio (DECISIONS 404): 10 cuentos por US$ 99.
          {
            title: t('pricing.4.title', { size: pack.size, price: packPrice }),
            text: t('pricing.4.text', {
              unit: packUnit,
              months: Math.round(pack.validityDays / 30.4),
            }),
          },
        ]}
        note={t('pricingNote')}
        cta={
          <Link href="/pack" className={ctaClass}>
            {t('pricingPackCta', { size: pack.size })}
          </Link>
        }
      />
      {/* «Cómo funciona» con el mismo bloque que las plantillas (Sebas, 13 Dic 2026). */}
      <section className="bg-mint-soft">
        <div className="container-page py-16 lg:py-20">
          <MadeToMeasure title={t('howTitle')} story={madeExampleStory(stories)} cta={cta} />
        </div>
      </section>
      <LandingChecklist
        title={t('benefitsTitle')}
        items={four.map((key) => ({
          title: t(`benefits.${key}.title`),
          text: t(`benefits.${key}.text`),
        }))}
        note={t('disclaimer')}
      />
      <FreeCharacter />
      <PhotoPromise />

      <LandingFaq
        tone="white"
        title={t('faqTitle')}
        items={six.map((key) => ({ question: t(`faq.${key}.q`), answer: t(`faq.${key}.a`) }))}
      />
      {/* Hablemos: WhatsApp (si hay número) y formulario con el tema ya elegido (estudio de
          competencia, 9 Dic 2026). */}
      <TalkToUs line="professionals" tone="lavender" />
      <LandingFinalCta title={t('finalTitle')} text={t('finalText')} cta={cta} />
      {/* Datos para buscadores (schema.org), después del contenido visible. */}
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Service',
          name: t('metaTitle'),
          description: t('metaDescription'),
          audience: {
            '@type': 'Audience',
            audienceType: 'Education and child health professionals',
          },
          provider: { '@type': 'Organization', name: brand.name, url: absoluteUrl('/') },
        }}
      />
    </>
  );
}
