import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import type { Locale } from '@storynido/shared';

import { LandingCollections } from '@/components/landing/sections';
import { RememberChannel } from '@/components/landing/remember-channel';
import { CatalogLineChips } from '@/components/layout/catalog-line-chips';
import { MadeToMeasure, PersonaGrid, madeExampleStory } from '@/components/professionals/personas';
import { ProCreateLink } from '@/components/professionals/pro-create-link';
import { localizedAlternates } from '@/lib/seo';
import { getCollections, getStories } from '@/lib/server/api';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: 'Landing.professionals' });
  return {
    title: t('catalogMetaTitle'),
    description: t('metaDescription'),
    alternates: localizedAlternates(locale, () => '/professionals/templates'),
  };
}

/** Catálogo de professionals (estudio de catálogo, DECISIONS 150): las plantillas por objetivo. */
export default async function ProfessionalsCatalogPage({ params }: Props) {
  const locale = (await params).locale as Locale;
  const [t, collections, stories] = await Promise.all([
    getTranslations('Landing.professionals'),
    getCollections(locale, 'professionals').catch(() => []),
    getStories(locale, undefined, { channel: 'professionals' }).catch(() => []),
  ]);
  return (
    <>
      <RememberChannel channel="professionals" />
      <CatalogLineChips />
      <div className="container-page pt-14">
        <h1 className="text-[clamp(2rem,4vw,3rem)] leading-tight font-medium">
          {t('catalogTitle')}
        </h1>
        <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{t('catalogSubtitle')}</p>
        <p className="mt-2 text-sm text-muted-foreground">{t('catalogNote')}</p>
        <MadeToMeasure className="mt-8" story={madeExampleStory(stories)} cta={<ProCreateLink />} />
      </div>
      {/* Primero por tipo de profesional (mesa 25 Nov 2026); abajo, las colecciones por objetivo. */}
      <PersonaGrid locale={locale} stories={stories} />
      <LandingCollections
        title={t('byGoalTitle')}
        continued
        tone="cream"
        collections={collections}
        stories={stories}
        createLabel={t('viewStory')}
        line="professionals"
        start={{ label: t('collectionStart'), mode: 'story' }}
      />
    </>
  );
}
