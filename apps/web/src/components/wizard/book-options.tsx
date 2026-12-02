'use client';

import { ChevronDown } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import {
  BOOK_LENGTHS,
  READING_LEVELS,
  TEXT_DENSITIES,
  readingFormatsFor,
  storyIllustrations,
  suggestedReading,
  type BookLength,
  type ContentType,
  type EditorialConfig,
  type Locale,
  type PublicStory,
  type ReadingLevel,
  type TextDensity,
} from '@storynido/shared';

import { FormatImage, FormatShowcase, TYPE_IMAGES } from '@/components/formats/format-showcase';
import { useProStatus } from '@/components/pro/use-pro-status';
import { formatPrice } from '@/lib/format';
import { bookPrices, orderablePrintFormats } from '@/lib/offer';
import { cn } from '@/lib/utils';

import { OptionCard } from './option-card';
import type { PriceHint } from './types';

export interface BookChoice {
  length: BookLength;
  textDensity: TextDensity;
  readingLevel: ReadingLevel;
  contentType: ContentType;
}

/** Orden en el que se ofrecen los tipos (el más simple primero). */
const TYPE_ORDER: ContentType[] = ['story', 'story_activities', 'coloring', 'activities'];

export function Chips<T extends string>({
  name,
  legend,
  values,
  selected,
  label,
  hint,
  onSelect,
  suggested,
  suggestedLabel,
}: {
  name: string;
  legend: string;
  values: readonly T[];
  selected: T;
  label: (value: T) => string;
  hint: (value: T) => string;
  onSelect: (value: T) => void;
  /** La opción sugerida para la edad lleva una etiqueta, sin dejar de poder elegir las demás. */
  suggested?: T | null;
  suggestedLabel?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 font-bold">{legend}</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {values.map((value) => (
          <label
            key={value}
            className={cn(
              'cursor-pointer rounded-xl border-2 bg-card p-3 text-sm transition has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
              selected === value ? 'border-navy bg-card' : 'border-border hover:border-navy/40',
            )}
          >
            <input
              type="radio"
              name={name}
              value={value}
              checked={selected === value}
              onChange={() => {
                onSelect(value);
              }}
              className="sr-only"
            />
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-bold">
              {label(value)}
              {suggested === value && suggestedLabel && (
                <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-bold text-secondary-foreground">
                  {suggestedLabel}
                </span>
              )}
            </span>
            <span className="mt-0.5 block text-muted-foreground">{hint(value)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * "Tu libro": tipo de contenido y extensión a la vista; cantidad de texto y nivel de lectura
 * sugeridos según la edad, en "Ajustar la lectura" (plegado para no abrumar).
 */
export function BookOptions({
  story,
  editorial,
  prices = null,
  age,
  value,
  onChange,
}: {
  story: PublicStory | undefined;
  editorial: EditorialConfig;
  /** Sin precios (Eventos: el kit tiene los suyos, o un país donde no se vende) no se muestran. */
  prices?: PriceHint | null;
  age: number | null;
  value: BookChoice;
  onChange: (value: BookChoice) => void;
}) {
  const t = useTranslations('Wizard.book');
  const locale = useLocale() as Locale;
  const { status: proStatus } = useProStatus();
  const professional = proStatus?.accountType === 'professional';
  const money = (minor: number) =>
    prices ? formatPrice(minor, prices.currency, locale, prices.country) : '';
  const set = (patch: Partial<BookChoice>) => {
    onChange({ ...value, ...patch });
  };

  const types = TYPE_ORDER.filter(
    (type) =>
      editorial.contentTypes[type].active && (story ? story.contentTypes.includes(type) : true),
  );
  const lengths = BOOK_LENGTHS.filter(
    (length) => editorial.lengths[length].active && (story ? story.lengths.includes(length) : true),
  );
  // Cantidad de texto y nivel se ofrecen siempre completos (DECISIONS 261): la cantidad es un
  // escalón sobre la franja de la edad, así que ninguna historia queda fuera de lugar.
  const densities = TEXT_DENSITIES;
  const levels = READING_LEVELS;
  const coloring = value.contentType === 'coloring';
  // Formatos de la edad que la historia admite: marcan la extensión recomendada y lo sugerido en
  // «Ajustar la lectura». Todas las extensiones se ofrecen en todos los tipos (DECISIONS 246).
  const readingFormats = readingFormatsFor(age).filter(
    (format) =>
      lengths.includes(format.length) &&
      densities.includes(format.textDensity) &&
      levels.includes(format.readingLevel) &&
      editorial.lengths[format.length].active,
  );
  const suggestedFormat = readingFormats.find((format) => format.recommended);
  // Lo sugerido para la lectura sale de la edad, aunque la extensión recomendada no entre en la
  // historia (una historia de bebés para un chico de 5 sigue sugiriendo «Equilibrado»).
  const suggestedLevels = age === null ? null : suggestedReading(age);
  // «Así lo recibes»: los impresos que el país puede pedir en alguna extensión (sin precios, ninguno).
  const showcasePrint = prices
    ? [
        ...new Set(
          lengths.flatMap((length) =>
            orderablePrintFormats(
              bookPrices(prices, length, professional, value.contentType),
              editorial.lengths[length].formats,
            ),
          ),
        ),
      ]
    : [];

  return (
    <section aria-labelledby="book-options" className="mt-10 grid gap-8 border-t pt-8">
      <h2 id="book-options" className="text-2xl font-medium">
        {t('title')}
      </h2>

      <fieldset>
        <legend className="mb-3 font-bold">{t('typeLegend')}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {types.map((type) => (
            <OptionCard
              key={type}
              name="content-type"
              value={type}
              checked={value.contentType === type}
              onSelect={(selected) => {
                set({ contentType: selected as ContentType });
              }}
            >
              <span className="grid grid-cols-[40%_1fr] sm:grid-cols-1">
                <FormatImage
                  src={TYPE_IMAGES[type]}
                  alt={t(`types.${type}.alt`)}
                  caption={t('imageCaption')}
                  sizes="(min-width: 640px) 320px, 40vw"
                  className="self-start sm:self-auto"
                />
                <span className="block p-4 pr-12">
                  <span className="block font-display text-lg font-semibold">
                    {t(`types.${type}.name`)}
                  </span>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    {t(`types.${type}.text`)}
                  </span>
                </span>
              </span>
            </OptionCard>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-3 font-bold">{t('lengthLegend')}</legend>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {lengths.map((length) => {
            const config = editorial.lengths[length];
            const lengthPrice = prices
              ? bookPrices(prices, length, professional, value.contentType)
              : null;
            // Solo los impresos que de verdad se pueden pedir en el país (los mismos que la
            // ficha de la historia): con precios, los de la oferta; sin precios, los del admin.
            const printed = orderablePrintFormats(lengthPrice, config.formats);
            const printable = printed.length > 0;
            // Los libros cortos se imprimen como cuento grapado; los largos, como libro físico.
            const printLabel = printed.every((format) => format === 'booklet')
              ? t('chipBooklet')
              : t('chipPrint');
            return (
              <OptionCard
                key={length}
                name="length"
                value={length}
                checked={value.length === length}
                onSelect={(selected) => {
                  set({ length: selected as BookLength });
                }}
              >
                <span className="flex flex-1 flex-col gap-1.5 p-4 pr-11">
                  <span className="font-display text-lg leading-tight font-semibold">
                    {t(`lengths.${length}.name`)}
                  </span>
                  {suggestedFormat?.length === length && (
                    <span className="w-fit rounded-full bg-mint px-2.5 py-1 text-xs leading-none font-bold text-success">
                      {t('lengthRecommended', { age: age ?? 0 })}
                    </span>
                  )}
                  <span className="text-sm font-bold text-primary">
                    {(() => {
                      const art =
                        age === null ? null : storyIllustrations(config, age, value.contentType);
                      return art
                        ? t('pagesWithArt', { count: config.interiorPages, art })
                        : t('pages', { count: config.interiorPages });
                    })()}
                  </span>
                  <span className="text-sm leading-snug text-muted-foreground">
                    {t(`lengths.${length}.text`)}
                  </span>
                  {/* Con solo el ebook a la venta no hace falta decir «Ebook» dos veces: va solo el precio. */}
                  {printable && (
                    <span className="mt-auto flex flex-wrap gap-1.5 pt-2">
                      <span className="rounded-[0.625rem] border bg-card px-2.5 py-1 text-xs leading-none font-bold whitespace-nowrap">
                        {t('chipEbook')}
                      </span>
                      <span className="rounded-full bg-accent px-2.5 py-1 text-xs leading-none font-bold whitespace-nowrap">
                        {printLabel}
                      </span>
                    </span>
                  )}
                  {lengthPrice?.digital != null && (
                    // El precio exacto de esa extensión (el mismo del pago), sin envío.
                    <span
                      className={cn(
                        'grid gap-0.5 border-t pt-2 text-xs font-semibold tabular-nums',
                        !printable && 'mt-auto',
                      )}
                    >
                      <span>
                        {printable
                          ? t('priceDigital', { price: money(lengthPrice.digital) })
                          : money(lengthPrice.digital)}
                      </span>
                      {printable && lengthPrice.printed != null && (
                        <span>
                          {t(
                            lengthPrice.printedFormats.length > 1
                              ? 'pricePrintedFrom'
                              : 'pricePrinted',
                            { price: money(lengthPrice.printed) },
                          )}
                        </span>
                      )}
                    </span>
                  )}
                </span>
              </OptionCard>
            );
          })}
        </div>
      </fieldset>

      {prices && <FormatShowcase printFormats={showcasePrint} />}

      {!coloring && (
        <details className="group rounded-xl border bg-card p-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-bold">
            <span>
              {t('adjust')}
              <span className="mt-0.5 block text-sm font-normal text-muted-foreground">
                {suggestedLevels
                  ? t('suggested', {
                      age: age ?? 0,
                      density: t(`densities.${suggestedLevels.textDensity}.name`),
                      level: t(`levels.${suggestedLevels.readingLevel}.name`),
                    })
                  : t('adjustHint')}
              </span>
            </span>
            <ChevronDown
              className="size-5 shrink-0 transition group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <div className="mt-5 grid gap-6">
            <Chips
              name="text-density"
              legend={t('densityLegend')}
              values={densities}
              selected={value.textDensity}
              label={(density) => t(`densities.${density}.name`)}
              hint={(density) => t(`densities.${density}.text`)}
              onSelect={(textDensity) => {
                set({ textDensity });
              }}
              suggested={suggestedLevels?.textDensity}
              suggestedLabel={t('suggestedTag')}
            />
            <Chips
              name="reading-level"
              legend={t('levelLegend')}
              values={levels}
              selected={value.readingLevel}
              label={(level) => t(`levels.${level}.name`)}
              hint={(level) => t(`levels.${level}.text`)}
              onSelect={(readingLevel) => {
                set({ readingLevel });
              }}
              suggested={suggestedLevels?.readingLevel}
              suggestedLabel={t('suggestedTag')}
            />
          </div>
        </details>
      )}
    </section>
  );
}
