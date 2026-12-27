import { getTranslations } from 'next-intl/server';

import type { Locale, PublicLesson, PublicStory } from '@storynido/shared';

import { JsonLd } from '@/components/json-ld';
import { Link } from '@/i18n/navigation';
import { relatedStories } from '@/lib/related-stories';
import { getStories } from '@/lib/server/api';

/**
 * Texto propio de cada ficha para buscadores y familias (DECISIONS 408): sobre el cuento, qué
 * puede aprender, preguntas frecuentes (con FAQPage) y cuentos parecidos. Todo sale de datos que
 * ya tiene la historia, sin texto inventado por cuento. Antes la ficha tenía ~170 palabras y
 * Google bajó el sitio entero el 8 dic 2026 por páginas finas.
 */
export async function StoryAbout({
  story,
  locale,
  lessons,
  pages,
}: {
  story: PublicStory;
  locale: Locale;
  /** Enseñanzas activas; se muestran las sugeridas o las de su edad. */
  lessons: PublicLesson[];
  /** «16 páginas» o «De 16 a 32 páginas»; vacío si no hay extensiones activas. */
  pages: string;
}) {
  const t = await getTranslations('Stories.about');
  const catalog = await getStories(locale, undefined, { channel: 'families' }).catch(() => []);
  const related = relatedStories(story, catalog);

  const fitting = story.objectives?.length
    ? []
    : (story.suggestedLessons?.length
        ? story.suggestedLessons.flatMap((slug) => lessons.filter((l) => l.slug === slug))
        : lessons.filter((l) => l.ageMin <= story.ageMax && l.ageMax >= story.ageMin)
      ).slice(0, 3);

  const values = { title: story.title, min: story.ageMin, max: story.ageMax };
  const faq = [
    { q: t('faq.age.q', values), a: t('faq.age.a', values) },
    ...(pages ? [{ q: t('faq.pages.q'), a: t('faq.pages.a', { pages }) }] : []),
    { q: t('faq.print.q'), a: t('faq.print.a') },
    { q: t('faq.photo.q'), a: t('faq.photo.a') },
    { q: t('faq.gift.q'), a: t('faq.gift.a') },
  ];

  return (
    <section
      aria-labelledby="about-title"
      className="mx-auto mt-14 grid max-w-3xl gap-10 border-t pt-10"
    >
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: faq.map((item) => ({
            '@type': 'Question',
            name: item.q,
            acceptedAnswer: { '@type': 'Answer', text: item.a },
          })),
        }}
      />

      <div className="grid gap-3">
        <h2 id="about-title" className="text-2xl font-medium">
          {t('title', values)}
        </h2>
        <p>{t('intro', values)}</p>
        <p>{t('how')}</p>
        <p>
          {t('tryLead')}{' '}
          <Link href="/free-character" className="font-semibold text-primary hover:underline">
            {t('tryLink')}
          </Link>
        </p>
      </div>

      {fitting.length > 0 && (
        <div className="grid gap-3">
          <h2 className="text-2xl font-medium">{t('lessonsTitle')}</h2>
          <p className="text-muted-foreground">{t('lessonsText')}</p>
          <ul className="grid gap-3">
            {fitting.map((lesson) => (
              <li key={lesson.slug}>
                <span className="font-semibold">{lesson.name}.</span> {lesson.headline}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-3">
        <h2 className="text-2xl font-medium">{t('faqTitle')}</h2>
        <dl className="grid gap-5">
          {faq.map((item) => (
            <div key={item.q}>
              <dt className="font-semibold">{item.q}</dt>
              <dd className="mt-1 text-muted-foreground">{item.a}</dd>
            </div>
          ))}
        </dl>
      </div>

      {related.length > 0 && (
        <nav aria-labelledby="related-title" className="grid gap-3">
          <h2 id="related-title" className="text-2xl font-medium">
            {t('relatedTitle')}
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {related.map((item) => (
              <li key={item.slug}>
                <Link
                  href={{ pathname: '/stories/[slug]', params: { slug: item.slug } }}
                  className="font-semibold text-primary hover:underline"
                >
                  {item.title}
                </Link>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t('relatedAges', { min: item.ageMin, max: item.ageMax })} · {item.summary}
                </p>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </section>
  );
}
