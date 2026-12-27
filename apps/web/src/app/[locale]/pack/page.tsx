import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { PACK_OFFERS, packUnitMinor, type Locale } from '@storynido/shared';

import { PackPurchase } from '@/components/pack/pack-purchase';
import { LandingChecklist } from '@/components/landing/sections';
import { formatPrice, formatWholePrice } from '@/lib/format';
import { lowestPrice } from '@/lib/offer';
import { localizedAlternates } from '@/lib/seo';
import { getOffer } from '@/lib/server/api';
import { getDisplayCountry } from '@/lib/server/request-context';

interface Props {
  params: Promise<{ locale: string }>;
}

const OFFER = PACK_OFFERS[0];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: 'Pack' });
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: localizedAlternates(locale, () => '/pack'),
  };
}

/**
 * Pack consultorio (DECISIONS 404): 10 cuentos en PDF por US$ 99 para usar en 12 meses. Se ve sin
 * cuenta; para comprarlo hace falta ingresar.
 */
export default async function PackPage({ params }: Props) {
  const locale = (await params).locale as Locale;
  const display = await getDisplayCountry(locale);
  const [t, offer] = await Promise.all([
    getTranslations('Pack'),
    getOffer(display.country, locale),
  ]);
  const price = formatWholePrice(OFFER.priceMinor, 'USD', locale, display.country);
  const unit = formatPrice(packUnitMinor(OFFER), 'USD', locale, display.country);
  const single = lowestPrice(offer, locale, display.country, undefined, true);

  return (
    <>
      <section className="container-page grid gap-10 py-14 lg:grid-cols-[1.2fr_1fr] lg:items-start">
        <div>
          <p className="text-sm font-bold tracking-wide text-primary uppercase">{t('eyebrow')}</p>
          <h1 className="mt-2 text-[clamp(2.2rem,4vw,3.2rem)] leading-tight font-medium">
            {t('title', { size: OFFER.size, price })}
          </h1>
          <p className="mt-3 text-lg text-muted-foreground">
            {t('subtitle', { unit, months: Math.round(OFFER.validityDays / 30.4) })}
          </p>
          {single && (
            <p className="mt-3 text-sm font-semibold text-navy">{t('compare', { single, unit })}</p>
          )}
        </div>
        <Suspense fallback={null}>
          <PackPurchase price={price} size={OFFER.size} />
        </Suspense>
      </section>
      <LandingChecklist
        tone="navy"
        title={t('howTitle')}
        items={(['1', '2', '3', '4'] as const).map((key) => ({
          title: t(`how.${key}.title`, { size: OFFER.size, unit }),
          text: t(`how.${key}.text`, { size: OFFER.size, unit }),
        }))}
      />
      <section className="container-page max-w-3xl py-14">
        <h2 className="text-2xl font-medium">{t('conditionsTitle')}</h2>
        <ul className="mt-4 grid list-disc gap-2 pl-5 text-muted-foreground">
          {(['1', '2', '3', '4', '5'] as const).map((key) => (
            <li key={key}>
              {t(`conditions.${key}`, {
                months: Math.round(OFFER.validityDays / 30.4),
                days: OFFER.refundDays,
              })}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
