'use client';

import type { PublicOrder } from '@storynido/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ProgressBar } from '@/components/ui/generation-progress';

type Progress = NonNullable<PublicOrder['progress']>;

/**
 * Avance del libro completo mientras se crea (DECISIONS 262): en qué etapa va, cuántos dibujos
 * ya están listos y cuánto suele faltar, con los tiempos reales de los últimos libros.
 * Nunca va para atrás (DECISIONS 383): si un dibujo se rehace en la revisión, el contador y la
 * barra se quedan donde estaban en vez de bajar.
 */
export function BookProgressView({ progress: latest }: { progress: Progress }) {
  const t = useTranslations('Generation.book');
  // Lo mostrado hasta ahora (patrón de React: ajustar el estado durante el render).
  const [shown, setShown] = useState({ fraction: 0, pagesDone: 0, pagesTotal: latest.pagesTotal });
  // Otro total (otra generación del libro) arranca el contador de nuevo.
  const sameTotal = latest.pagesTotal === null || latest.pagesTotal === shown.pagesTotal;
  const next = {
    fraction: Math.max(shown.fraction, latest.fraction),
    pagesDone: Math.max(sameTotal ? shown.pagesDone : 0, latest.pagesDone ?? 0),
    pagesTotal: latest.pagesTotal ?? shown.pagesTotal,
  };
  if (
    next.fraction !== shown.fraction ||
    next.pagesDone !== shown.pagesDone ||
    next.pagesTotal !== shown.pagesTotal
  ) {
    setShown(next);
  }
  const progress: Progress = {
    ...latest,
    fraction: next.fraction,
    pagesDone: latest.pagesDone === null ? null : next.pagesDone,
  };
  const minutes = Math.ceil(progress.remainingSeconds / 60);
  const stage =
    progress.stage === 'illustrations' && progress.pagesTotal
      ? t('pages', { done: progress.pagesDone ?? 0, total: progress.pagesTotal })
      : t(`stages.${progress.stage}`);
  let eta: string;
  if (progress.late) eta = t('late');
  else if (minutes <= 1) eta = t('almost');
  else eta = t('remaining', { minutes });
  return (
    <section aria-labelledby="book-progress" className="grid gap-3 rounded-2xl border bg-card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="book-progress" className="font-semibold">
          {stage}
        </h2>
        <p className="text-sm font-semibold text-muted-foreground">{eta}</p>
      </div>
      <ProgressBar fraction={progress.fraction} label={t('label')} />
      <p className="text-sm text-muted-foreground">{t('leave')}</p>
    </section>
  );
}
