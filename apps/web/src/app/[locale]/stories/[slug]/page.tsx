import { ArrowLeft, BookOpen, Check, ChevronDown, ShieldCheck, Truck } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';

import {
  KIT_PIECES,
  parseChannel,
  type BookLength,
  type EditorialConfig,
  type Locale,
} from '@storynido/shared';

import { ShareButton } from '@/components/share-button';
import { AuthLink } from '@/components/auth/auth-link';
import { FormatShowcase } from '@/components/formats/format-showcase';
import { ChristmasDeadline } from '@/components/stories/christmas-deadline';
import { JsonLd } from '@/components/json-ld';
import { FollowLinks } from '@/components/stories/follow-links';
import { StickyCta } from '@/components/stories/sticky-cta';
import { ExampleBook } from '@/components/stories/example-book';
import { ShowcaseViewer } from '@/components/stories/showcase-book';
import { StoryAbout } from '@/components/stories/story-about';
import { StoryCover } from '@/components/stories/story-cover';
import { buttonVariants } from '@/components/ui/button';
import { getPathname, Link } from '@/i18n/navigation';
import { brand } from '@/lib/brand';
import { formatPrice } from '@/lib/format';
import { localizedAlternates } from '@/lib/seo';
import {
  getEditorial,
  getEventPricing,
  getLessons,
  getOffer,
  getShowcase,
  getStory,
  getStoryPreviews,
} from '@/lib/server/api';
import { getDisplayCountry } from '@/lib/server/request-context';
import { absoluteUrl } from '@/lib/site';
import { cn } from '@/lib/utils';

interface Props {
  params: Promise<{ locale: string; slug: string }>;
  searchParams?: Promise<{ line?: string; lesson?: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const story = await getStory(locale as Locale, slug);
  if (!story) return {};
  return {
    title: story.title,
    description: story.summary,
    alternates: localizedAlternates(locale as Locale, () => ({
      pathname: '/stories/[slug]',
      params: { slug },
    })),
    openGraph: {
      title: story.title,
      description: story.summary,
      // Imagen generada: la portada y el título con el nombre del elenco (api/og/story).
      images: [
        {
          url: absoluteUrl(`/api/og/story?locale=${locale}&slug=${slug}`),
          width: 1200,
          height: 630,
        },
      ],
    },
  };
}

export default async function StoryPage({ params, searchParams }: Props) {
  const { locale: rawLocale, slug } = await params;
  const query = await searchParams;
  const requestedLine = parseChannel(query?.line);
  const locale = rawLocale as Locale;

  const display = await getDisplayCountry(locale);
  const [
    story,
    offer,
    lessons,
    t,
    tFooter,
    tLessons,
    tLengths,
    tFormats,
    editorial,
    showcase,
    tShowcase,
    previews,
  ] = await Promise.all([
    getStory(locale, slug),
    getOffer(display.country, locale),
    getLessons(locale).catch(() => []),
    getTranslations('Stories'),
    getTranslations('Footer'),
    getTranslations('Lessons'),
    getTranslations('Wizard.book.lengths'),
    getTranslations('Formats'),
    getEditorial(),
    getShowcase(locale),
    getTranslations('Showcase'),
    getStoryPreviews(locale),
  ]);
  if (!story) notFound();
  // Enseñanza con la que se llegó o que se tocó acá: acompaña al usuario hasta el asistente.
  const chosenLesson = lessons.find((lesson) => lesson.slug === query?.lesson);
  // Desde Eventos o Profesionales: la ficha vuelve a esa landing y crea en esa línea.
  const line =
    requestedLine && requestedLine !== 'families' && story.channels.includes(requestedLine)
      ? requestedLine
      : null;

  // Celebraciones: la ficha vende el kit (piezas y precio del país), no el libro individual.
  const kitPricing = line === 'events' ? await getEventPricing(display.country) : null;
  const tKit = await getTranslations('Checkout.kit');

  // Así queda un libro real (DECISIONS 348): el de esta historia; si no hay, uno de la misma línea.
  const example =
    showcase.find((book) => book.storySlug === story.slug) ??
    showcase.find((book) => book.channel === (line ?? 'families')) ??
    showcase[0];

  // «Hojeá las primeras páginas» (DECISIONS 405): los ejemplos aprobados de este cuento. Con
  // ejemplo, el libro para hojear va en el lugar de la tapa del catálogo (DECISIONS 406).
  const storyPreviews = previews.filter((item) => item.storySlug === story.slug);
  const hasPreviews = storyPreviews.length > 0;

  const amounts = offer?.formats.map((f) => f.amountMinor) ?? [];
  // Comparador: cada extensión que admite la historia, con sus páginas y en qué formatos sale.
  const offered = new Set(offer?.formats.map((f) => f.format) ?? []);
  // Cada extensión: el ebook (PDF) y, si se imprime, el libro físico con sus tapas.
  const lengthOptions = story.lengths
    .filter((length) => editorial.lengths[length].active)
    .map((length) => {
      const formats = editorial.lengths[length].formats.filter((format) => offered.has(format));
      const covers = formats
        .filter((format) => format !== 'digital')
        .map((format) => tFormats(format));
      return {
        length,
        pages: editorial.lengths[length].interiorPages,
        formats: [
          ...(formats.includes('digital') ? [t('formatEbook')] : []),
          ...(covers.length > 0 ? [t('formatPrinted', { covers: covers.join(' · ') })] : []),
        ],
      };
    });

  const createLink = {
    href: {
      pathname: '/create' as const,
      query: {
        story: story.slug,
        ...(line ? { line } : {}),
        ...(chosenLesson ? { lesson: chosenLesson.slug } : {}),
      },
    },
    guest: line === 'events' ? t('createKitGuest') : t('createGuest'),
    member: line === 'events' ? t('createKit') : t('create'),
  };

  return (
    <article className="container-page py-8 pb-24 sm:py-14 md:pb-14">
      {offer?.available && amounts.length > 0 && (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: story.title,
            description: story.summary,
            image: absoluteUrl(story.coverImage),
            brand: { '@type': 'Brand', name: brand.name },
            offers: {
              '@type': 'AggregateOffer',
              priceCurrency: offer.currency,
              lowPrice: Math.min(...amounts) / 100,
              highPrice: Math.max(...amounts) / 100,
              offerCount: amounts.length,
              availability: 'https://schema.org/InStock',
            },
          }}
        />
      )}

      <Link
        href={
          line === 'events'
            ? '/events'
            : line === 'professionals'
              ? '/professionals'
              : '/families/stories'
        }
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {line ? t(`backTo.${line}`) : t('back')}
      </Link>

      <div
        className={cn(
          'mt-6 grid gap-8 md:gap-14',
          hasPreviews ? 'md:grid-cols-2 lg:grid-cols-[6fr_5fr]' : 'md:grid-cols-[2fr_3fr]',
        )}
      >
        <div className="md:sticky md:top-24 md:self-start">
          {hasPreviews ? (
            <section id="hojear" aria-labelledby="preview-title" className="scroll-mt-28">
              <h2 id="preview-title" className="sr-only">
                {tShowcase('previewTitle')}
              </h2>
              <ExampleBook
                previews={storyPreviews}
                cta={<AuthLink {...createLink} className={buttonVariants({ size: 'sm' })} />}
              />
            </section>
          ) : (
            <div className="mx-auto aspect-[3/4] w-full max-w-[14rem] overflow-hidden rounded-xl shadow-xl ring-1 ring-black/5 sm:max-w-sm">
              <StoryCover
                story={story}
                line={line}
                alt={story.title}
                priority
                sizes="(min-width: 768px) 24rem, 90vw"
              />
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div>
            <p className="text-sm font-semibold text-primary">
              {t('agesFor', { min: story.ageMin, max: story.ageMax })} ·{' '}
              {pagesLabel(t, story.lengths, editorial)}
            </p>
            <h1 className="mt-2 text-4xl font-medium sm:text-5xl">{story.title}</h1>
            <p className="mt-4 text-lg text-muted-foreground">{story.summary}</p>
          </div>

          <StickyCta
            cta={
              <div className="grid gap-2">
                <AuthLink
                  {...createLink}
                  className={buttonVariants({ size: 'lg', className: 'w-full sm:w-fit' })}
                />
                <p className="text-sm text-muted-foreground">{t('createNote')}</p>
              </div>
            }
            bar={
              <AuthLink
                {...createLink}
                className={buttonVariants({ size: 'lg', className: 'w-full' })}
              />
            }
          />

          {/* Con ejemplo para hojear, las páginas ya muestran cómo empieza: sin otro fragmento. */}
          {!hasPreviews && (
            <section aria-labelledby="sample" className="rounded-xl border bg-card p-6 shadow-sm">
              <h2
                id="sample"
                className="flex items-center gap-2 text-sm font-medium tracking-wide text-muted-foreground uppercase"
              >
                <BookOpen className="size-4" aria-hidden="true" />
                {t('sample')}
              </h2>
              <blockquote className="mt-3 font-display text-xl leading-relaxed">
                {story.excerpt}
              </blockquote>
              <p className="mt-3 text-sm text-muted-foreground">{t('sampleNote')}</p>
            </section>
          )}

          {example && !hasPreviews && (
            <section
              id="asi-queda"
              aria-labelledby="showcase-title"
              className="grid scroll-mt-28 gap-3"
            >
              <div>
                <h2 id="showcase-title" className="text-xl font-medium">
                  {tShowcase('title')}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {tShowcase('text', { name: example.childName, age: example.age })}
                </p>
              </div>
              <ShowcaseViewer book={example} />
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                {example.storySlug === story.slug
                  ? tShowcase('note')
                  : tShowcase('otherStory', { title: example.title })}
              </p>
            </section>
          )}

          {/* Historia con propósito propio (Profesionales): sus objetivos, no enseñanzas generales. */}
          {story.objectives?.length ? (
            <section aria-labelledby="objectives">
              <h2 id="objectives" className="text-xl font-medium">
                {t('objectivesTitle')}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">{t('objectivesText')}</p>
              <ul className="mt-3 grid gap-2">
                {story.objectives.map((objective) => (
                  <li key={objective} className="flex items-start gap-2">
                    <Check className="mt-1 size-4 shrink-0 text-success" aria-hidden="true" />
                    {objective}
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            lessons.length > 0 && (
              <section aria-labelledby="lessons">
                <h2 id="lessons" className="text-xl font-medium">
                  {tLessons('storyCombine')}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">{tLessons('storyCombineText')}</p>
                <ul className="mt-3 flex flex-wrap gap-3">
                  {(story.suggestedLessons?.length
                    ? story.suggestedLessons.flatMap((slug) =>
                        lessons.filter((lesson) => lesson.slug === slug),
                      )
                    : lessons.filter(
                        (lesson) => lesson.ageMin <= story.ageMax && lesson.ageMax >= story.ageMin,
                      )
                  )
                    .slice(0, 6)
                    .map((lesson) => (
                      <li key={lesson.slug}>
                        <Link
                          href={{
                            pathname: '/stories/[slug]',
                            params: { slug: story.slug },
                            query: {
                              lesson: lesson.slug,
                              ...(line ? { line } : {}),
                            },
                          }}
                          scroll={false}
                          aria-current={chosenLesson?.slug === lesson.slug ? 'true' : undefined}
                          className="inline-flex min-h-9 items-center rounded-full bg-secondary px-4 py-1.5 text-sm font-bold text-primary hover:underline aria-[current=true]:bg-primary aria-[current=true]:text-primary-foreground"
                        >
                          {lesson.name}
                        </Link>
                      </li>
                    ))}
                </ul>
              </section>
            )
          )}

          {/* Extensiones y formatos plegados (DECISIONS 406): a la derecha quedan el cuento y el botón;
              el resumen dice lo esencial sin abrirlo. */}
          {line !== 'events' && (
            <details className="group rounded-xl border bg-card">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 [&::-webkit-details-marker]:hidden">
                <span>
                  <span className="block font-semibold">{t('detailsTitle')}</span>
                  <span className="block text-sm text-muted-foreground">
                    {[
                      pagesLabel(t, story.lengths, editorial),
                      ...new Set(lengthOptions.flatMap((option) => option.formats)),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
                <ChevronDown
                  className="size-5 shrink-0 text-muted-foreground transition group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="grid gap-6 border-t px-5 py-5">
                {lengthOptions.length > 1 && (
                  <section aria-labelledby="lengths">
                    <h3 id="lengths" className="font-semibold">
                      {t('lengthsTitle')}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">{t('lengthsText')}</p>
                    <ul className="mt-3 divide-y rounded-xl border bg-card">
                      {lengthOptions.map((option) => (
                        <li
                          key={option.length}
                          className="grid gap-x-6 gap-y-2 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center"
                        >
                          <div>
                            <p className="flex flex-wrap items-baseline gap-x-3">
                              <span className="font-semibold">
                                {tLengths(`${option.length}.name`)}
                              </span>
                              <span className="text-sm text-muted-foreground">
                                {t('pages', { count: option.pages })}
                              </span>
                            </p>
                            <p className="mt-1 text-sm text-muted-foreground">
                              {tLengths(`${option.length}.text`)}
                            </p>
                          </div>
                          {option.formats.length > 0 && (
                            <ul
                              aria-label={t('lengthFormats')}
                              className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-foreground/80 sm:flex-col sm:items-start sm:gap-y-0.5"
                            >
                              {option.formats.map((name) => (
                                <li key={name} className="inline-flex items-center gap-1.5">
                                  <Check className="size-4 text-success" aria-hidden="true" />
                                  {name}
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                <FormatShowcase
                  printFormats={[...offered].filter((format) => format !== 'digital')}
                  headingLevel="h3"
                  headingClassName="font-semibold"
                />
                {/* El precio y el país de envío se ven en el creador y el pago; acá solo se avisa del envío. */}
                {offer?.formats.some((format) => format.estimated) && (
                  <p className="flex items-start gap-2.5 text-sm text-muted-foreground">
                    <Truck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                    {t('shippingCalculated')}
                  </p>
                )}
              </div>
            </details>
          )}

          {line === 'events' && (
            <section aria-labelledby="kit">
              <h2 id="kit" className="text-xl font-medium">
                {t('kitTitle')}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">{t('kitText')}</p>
              <ul className="mt-3 divide-y rounded-xl border bg-card">
                {KIT_PIECES.filter(
                  (piece) => piece === 'mini_book' || !kitPricing || piece in kitPricing.pieces,
                ).map((piece) => {
                  const minor =
                    piece === 'mini_book' ? kitPricing?.designMinor : kitPricing?.pieces[piece];
                  return (
                    <li key={piece} className="flex items-center justify-between gap-4 px-5 py-3">
                      <span>
                        <span className="block font-medium">{tKit(`pieces.${piece}.name`)}</span>
                        <span className="block text-sm text-muted-foreground">
                          {tKit(`pieces.${piece}.text`)}
                        </span>
                      </span>
                      {kitPricing && minor !== undefined && (
                        <span className="shrink-0 font-semibold">
                          {piece === 'mini_book' ? '' : '+ '}
                          {formatPrice(minor, kitPricing.currency, locale, display.country)}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {chosenLesson && (
            <p className="rounded-xl bg-mint px-5 py-3 text-sm font-semibold text-success">
              {t('youWillCreate', { story: story.title, lesson: chosenLesson.name })}
            </p>
          )}

          {line !== 'events' && (
            <ChristmasDeadline offer={offer} country={display.country} locale={locale} />
          )}

          <div className="grid gap-5 border-t pt-6">
            <div className="grid gap-2">
              <p className="text-sm font-semibold">{t('shareLead')}</p>
              <ShareButton
                text={t('shareText', { title: story.title })}
                url={getPathname({
                  href: { pathname: '/stories/[slug]', params: { slug } },
                  locale,
                })}
                campaign="cuento-catalogo"
                label={t('shareWhatsapp')}
                copyLabel={t('shareCopy')}
                copiedLabel={t('shareCopied')}
              />
            </div>
            <FollowLinks lead={t('followLead')} newTab={tFooter('newTab')} />
          </div>
        </div>
      </div>

      {/* Texto propio de la ficha para buscadores (DECISIONS 408); Celebraciones vende el kit. */}
      {line !== 'events' && (
        <StoryAbout
          story={story}
          locale={locale}
          lessons={lessons}
          pages={pagesLabel(t, story.lengths, editorial)}
        />
      )}
    </article>
  );
}

/** Páginas según las extensiones que admite la historia (la cantidad la elige el cliente). */
function pagesLabel(
  t: (key: 'pages' | 'pagesRange', values: Record<string, number>) => string,
  lengths: readonly BookLength[],
  editorial: EditorialConfig,
): string {
  const pages = lengths
    .filter((length) => editorial.lengths[length].active)
    .map((length) => editorial.lengths[length].interiorPages);
  if (pages.length === 0) return '';
  const min = Math.min(...pages);
  const max = Math.max(...pages);
  return min === max ? t('pages', { count: min }) : t('pagesRange', { min, max });
}
