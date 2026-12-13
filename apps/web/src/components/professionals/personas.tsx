import type { Locale, PublicStory } from '@storynido/shared';
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  HeartHandshake,
  Lock,
  MessageCircle,
  Puzzle,
  Smile,
  Stethoscope,
  type LucideIcon,
} from 'lucide-react';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

import { StoryCover } from '@/components/stories/story-cover';
import { Link } from '@/i18n/navigation';
import {
  PERSONA_KEYS,
  PERSONA_SLUGS,
  personaStories,
  type PersonaKey,
} from '@/lib/professional-personas';
import { cn } from '@/lib/utils';

export const PERSONA_ICONS: Record<PersonaKey, LucideIcon> = {
  teachers: GraduationCap,
  learning: BookOpen,
  psychology: HeartHandshake,
  speech: MessageCircle,
  occupational: Puzzle,
  pediatrics: Stethoscope,
  dentistry: Smile,
};

const personaHref = (locale: Locale, key: PersonaKey) => ({
  pathname: '/professionals/templates/[persona]' as const,
  params: { persona: PERSONA_SLUGS[locale][key] },
});

/** La historia del ejemplo de «Así se hace»: la primera visita al dentista. */
const MADE_EXAMPLE_SLUG = 'mi-visita-al-dentista';

/**
 * La historia del ejemplo: siempre la del dentista, para que coincida con la tapa de Sofía del
 * paso 3 (Sebas, 13 Dic 2026: la tapa tiene que ser la misma historia).
 */
export function madeExampleStory(stories: PublicStory[]): PublicStory | undefined {
  return stories.find((story) => story.slug === MADE_EXAMPLE_SLUG);
}

const MADE_VISUAL = 'relative grid h-36 w-28 shrink-0 place-items-center md:h-64 md:w-full';
const MADE_BOOK =
  'relative aspect-[3/4] w-24 overflow-hidden rounded-[3px_10px_10px_3px] bg-[#fffaf1] shadow-[0_14px_28px_-10px_rgb(63_50_112/0.45)] after:absolute after:inset-y-0 after:left-0 after:w-[5%] after:bg-black/[0.08] md:w-44';

/**
 * «Así se hace cada cuento a medida» (mesa de diseño/UX, 13 Dic 2026): una sola idea visual,
 * historia → foto del niño → su libro, con una línea por paso y la privacidad en una sola frase.
 * Sofía es inventada (la misma foto y el mismo dibujo de Familias): nunca fotos ni libros reales.
 */
export async function MadeToMeasure({
  story,
  title,
  cta,
  className,
}: {
  /** La historia del paso 1 (ver madeExampleStory); sin ella, su tapa de muestra. */
  story?: PublicStory;
  /** Otro título (la landing lo usa como su «Cómo funciona»). */
  title?: string;
  cta?: ReactNode;
  className?: string;
}) {
  const t = await getTranslations('Landing.professionals');
  const visuals: ReactNode[] = [
    <span key="story" className={MADE_BOOK}>
      {story ? (
        <StoryCover story={story} line="professionals" sizes="(min-width: 768px) 11rem, 6rem" />
      ) : (
        <>
          <Image
            src={`/samples/${MADE_EXAMPLE_SLUG}.webp`}
            alt=""
            fill
            unoptimized
            sizes="(min-width: 768px) 11rem, 6rem"
            className="object-cover"
          />
          <span className="absolute inset-x-0 top-0 grid h-[24%] place-items-center px-2 text-center font-display text-[0.7rem] leading-tight font-semibold text-[#26324a] md:text-sm">
            {t('madeStory')}
          </span>
        </>
      )}
    </span>,
    <span key="photo" className="relative">
      <span className="relative block aspect-square w-24 overflow-hidden rounded-2xl border-[3px] border-white shadow-[0_14px_28px_-10px_rgb(63_50_112/0.45)] md:w-44 md:border-[5px]">
        <Image
          src="/images/heroes/familias-foto.webp"
          alt=""
          fill
          unoptimized
          sizes="(min-width: 768px) 11rem, 6rem"
          className="object-cover"
        />
      </span>
      <span className="absolute -right-3 -bottom-3 block size-14 overflow-hidden rounded-full border-[3px] border-white bg-[#f2dcae] shadow-[0_8px_18px_-6px_rgb(63_50_112/0.5)] md:-right-5 md:-bottom-4 md:size-24 md:border-4">
        <Image
          src="/images/heroes/familias-pagina.webp"
          alt=""
          fill
          unoptimized
          sizes="6rem"
          className="origin-[50%_42%] scale-[2.4] object-cover object-[50%_40%]"
        />
      </span>
    </span>,
    <span key="book" className={MADE_BOOK}>
      <Image
        src="/images/profesionales/sofia-dentista.webp"
        alt=""
        fill
        unoptimized
        sizes="(min-width: 768px) 11rem, 6rem"
        className="object-cover"
      />
      <span className="absolute inset-x-0 top-0 grid h-[24%] place-items-center bg-[#f6d9a8] px-2 text-center font-display text-[0.7rem] leading-tight font-semibold text-[#26324a] md:text-sm">
        {t('madeBook')}
      </span>
    </span>,
  ];
  const steps = ['1', '2', '3'] as const;
  return (
    <section
      aria-labelledby="made-to-measure"
      className={cn('rounded-[1.75rem] bg-[#eee8fa] px-4 py-8 sm:px-8 md:py-10', className)}
    >
      <div className="mx-auto max-w-2xl text-center">
        <h2
          id="made-to-measure"
          className="text-[clamp(1.6rem,2.8vw,2.2rem)] leading-tight font-medium text-[#26324a]"
        >
          {title ?? t('madeTitle')}
        </h2>
        <p className="mt-2 text-muted-foreground">{t('madeSubtitle')}</p>
      </div>
      <ol className="mt-8 grid gap-6 md:grid-cols-3 md:gap-4">
        {steps.map((key, index) => (
          <li
            key={key}
            className="relative flex items-center gap-5 md:flex-col md:gap-0 md:text-center"
          >
            <div aria-hidden="true" className={MADE_VISUAL}>
              {visuals[index]}
            </div>
            {index < steps.length - 1 && (
              <ArrowRight
                aria-hidden="true"
                className="absolute top-32 -right-4 hidden size-6 text-[#5b4a99] md:block"
              />
            )}
            <div className="md:mt-4">
              <h3 className="flex items-center gap-2 text-xl leading-tight font-medium md:justify-center">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#5b4a99] font-sans text-sm font-bold text-white">
                  {key}
                </span>
                {t(`madeSteps.${key}.title`)}
              </h3>
              <p className="mt-1 text-muted-foreground">{t(`madeSteps.${key}.text`)}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mx-auto mt-8 flex max-w-2xl items-start justify-center gap-2 rounded-xl bg-white/70 px-4 py-3 text-sm font-medium text-[#3f3270] md:items-center">
        <Lock className="mt-0.5 size-4 shrink-0 md:mt-0" aria-hidden="true" />
        {t('madeTrust')}
      </p>
      {cta && <div className="mt-6 flex justify-center">{cta}</div>}
      <p className="mt-3 text-center text-xs text-muted-foreground">{t('madeExample')}</p>
    </section>
  );
}

/**
 * «¿Cuál es tu trabajo?»: una tarjeta por tipo de profesional, con las tapas de sus primeras
 * historias. Cada una lleva a la página del perfil.
 */
export async function PersonaGrid({
  locale,
  stories,
  id,
  landing = false,
}: {
  locale: Locale;
  stories: PublicStory[];
  /** Ancla para llegar desde un botón del hero. */
  id?: string;
  /** En la landing de la línea: más aire arriba y un enlace a todas las plantillas al pie. */
  landing?: boolean;
}) {
  const t = await getTranslations('Landing.professionals');
  return (
    <section
      id={id}
      className={cn(
        'container-page scroll-mt-28 pb-14 lg:pb-16',
        landing ? 'pt-20 lg:pt-24' : 'pt-10',
      )}
    >
      <h2 className="text-2xl leading-tight font-medium lg:text-3xl">{t('personasTitle')}</h2>
      <p className="mt-2 max-w-2xl text-lg text-muted-foreground">{t('personasSubtitle')}</p>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {PERSONA_KEYS.map((key) => {
          const Icon = PERSONA_ICONS[key];
          const own = personaStories(key, stories);
          return (
            <li key={key}>
              <Link
                href={personaHref(locale, key)}
                data-track="persona_opened"
                data-track-persona={key}
                className="group flex h-full flex-col rounded-xl border bg-card p-5 shadow-[var(--shadow-card)] transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:hover:translate-y-0"
              >
                <span className="flex items-center gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#eee8fa] text-[#5b4a99]">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="text-xl leading-snug font-semibold">
                    {t(`personas.${key}.name`)}
                  </span>
                </span>
                <span className="mt-3 text-muted-foreground">{t(`personas.${key}.short`)}</span>
                {own.length > 0 && (
                  <span aria-hidden="true" className="mt-4 flex gap-2">
                    {own.slice(0, 3).map((story) => (
                      <span
                        key={story.slug}
                        className="aspect-[3/4] w-1/3 overflow-hidden rounded-md shadow-[var(--shadow-card)]"
                      >
                        <StoryCover story={story} line="professionals" sizes="6rem" />
                      </span>
                    ))}
                  </span>
                )}
                <span className="mt-auto inline-flex items-center gap-2 pt-4 font-semibold text-primary group-hover:underline">
                  {t('personaCount', { count: own.length })}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {landing && (
        <Link
          href="/professionals/templates"
          className="mt-6 inline-flex min-h-11 items-center gap-2 font-semibold text-primary underline-offset-4 hover:underline"
        >
          {t('personaAll')}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      )}
    </section>
  );
}

/** Chips para pasar de un perfil a otro sin volver atrás. */
export async function PersonaChips({ locale, current }: { locale: Locale; current: PersonaKey }) {
  const t = await getTranslations('Landing.professionals');
  return (
    <nav aria-label={t('personaOther')} className="mt-8">
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0">
        {PERSONA_KEYS.map((key) => {
          const Icon = PERSONA_ICONS[key];
          const active = key === current;
          return (
            <li key={key} className="shrink-0">
              <Link
                href={personaHref(locale, key)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition-colors',
                  active
                    ? 'border-transparent bg-[#eee8fa] text-[#5b4a99]'
                    : 'border-[rgb(38_50_74/0.12)] bg-card text-foreground/80 hover:text-foreground',
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {t(`personas.${key}.name`)}
              </Link>
            </li>
          );
        })}
        <li className="shrink-0">
          <Link
            href="/professionals/templates"
            className="inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold whitespace-nowrap text-primary underline-offset-4 hover:underline"
          >
            {t('personaAll')}
          </Link>
        </li>
      </ul>
    </nav>
  );
}

/** Las historias del perfil, con la tapa grande y el título legible debajo. */
export async function PersonaStoryGrid({ stories }: { stories: PublicStory[] }) {
  const [t, tStories] = await Promise.all([
    getTranslations('Landing.professionals'),
    getTranslations('Stories'),
  ]);
  return (
    <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
      {stories.map((story, index) => {
        const title = story.titlePro ?? story.title;
        return (
          <li key={story.slug}>
            <Link
              href={{
                pathname: '/stories/[slug]',
                params: { slug: story.slug },
                query: { line: 'professionals' },
              }}
              data-track="story_opened"
              data-track-story={story.slug}
              aria-label={`${t('viewStory')}: ${title}`}
              className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <div className="aspect-[3/4] overflow-hidden rounded-xl bg-muted shadow-[var(--shadow-card)] transition group-hover:-translate-y-1 motion-reduce:group-hover:translate-y-0">
                <StoryCover
                  story={story}
                  line="professionals"
                  priority={index < 4}
                  sizes="(min-width: 1024px) 18rem, (min-width: 640px) 33vw, 50vw"
                />
              </div>
              <p className="mt-3 text-lg leading-snug font-semibold group-hover:underline">
                {title}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {tStories('agesFor', { min: story.ageMin, max: story.ageMax })}
              </p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
