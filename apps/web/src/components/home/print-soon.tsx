import { getTranslations } from 'next-intl/server';

import { FormatImage } from '@/components/formats/format-showcase';

import { PrintWaitlistForm } from './print-waitlist-form';

/**
 * «Muy pronto, también en papel» (DECISIONS 386, Sebas 6 dic): una sola franja por página que
 * muestra el libro impreso como objeto (foto ilustrativa de una tapa dura, elegida por Sebas el 6 dic), para que StoryNido se asocie a libros, sin venderlo. Solo
 * aparece mientras el país no puede pedir impresos: sin precio, sin fecha y sin reserva, con lo que
 * hoy sí se recibe (el PDF, que se puede imprimir en casa) y un «Avisame» por correo.
 */
export async function PrintSoon({
  printAvailable,
  country,
  tone = 'bg-[#fbf4ea]',
}: {
  printAvailable: boolean;
  country: string | null;
  tone?: string;
}) {
  if (printAvailable) return null;
  const t = await getTranslations('PrintSoon');
  return (
    <section aria-labelledby="print-soon" className={tone}>
      <div className="container-page grid items-center gap-10 py-16 md:grid-cols-[1.05fr_1fr] lg:gap-16 lg:py-20">
        <FormatImage
          src="/images/formatos/libro-impreso-muy-pronto.webp"
          alt={t('alt')}
          caption={t('caption')}
          sizes="(min-width: 768px) 448px, 92vw"
          className="mx-auto aspect-[4/5] w-full max-w-md rounded-[1.75rem] shadow-[var(--shadow-card)]"
        />
        <div className="grid gap-4">
          <span className="w-fit rounded-full bg-butter px-3 py-1 font-sans text-xs leading-none font-bold text-foreground">
            {t('badge')}
          </span>
          <h2
            id="print-soon"
            className="text-[clamp(1.8rem,3.1vw,2.6rem)] leading-[1.1] font-medium text-balance"
          >
            {t('title')}
          </h2>
          <p className="font-serif text-lg text-muted-foreground">{t('text')}</p>
          <p className="font-serif text-muted-foreground">{t('today')}</p>
          <PrintWaitlistForm country={country} />
        </div>
      </div>
    </section>
  );
}
