'use client';

import { splitCoverTitle } from '@storynido/shared';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';

import { BookViewer, type ViewerPage } from '@/components/book/book-viewer';
import { CoverTitle } from '@/components/stories/story-cover';
import { cn } from '@/lib/utils';
import type { ShowcaseBookView, StoryPreviewView } from '@/lib/server/api';

/**
 * Un libro de ejemplo aprobado por la mesa (DECISIONS 348): la tapa y las páginas armadas tal cual
 * salieron, en el mismo visor que la muestra gratis. Cada página ya trae su texto.
 */
export function ShowcaseViewer({ book }: { book: ShowcaseBookView }) {
  const t = useTranslations('Showcase');
  const tViewer = useTranslations('Viewer');
  const pages: ViewerPage[] = [
    { key: 'cover', kind: 'cover', imageUrl: book.cover, text: null },
    ...book.pages.map((page, index): ViewerPage => ({
      key: `page-${String(index + 1)}`,
      kind: 'story',
      imageUrl: page.image,
      text: null,
      number: index + 1,
      composed: true,
      layout: { kind: 'overlay', side: 'top' },
    })),
  ];
  return (
    <BookViewer
      title={book.title}
      coverName={book.childName}
      pages={pages}
      badge={t('badge')}
      lockedLabel={tViewer('locked')}
      imageAlt={(page) =>
        page.kind === 'cover'
          ? t('coverAlt', { title: book.title })
          : t('pageAlt', {
              number: page.number ?? 0,
              text: book.pages[(page.number ?? 1) - 1]?.text ?? '',
            })
      }
    />
  );
}

/** Id de la página bloqueada del final de «Hojeá las primeras páginas». */
const REST_KEY = 'rest';

/**
 * «Hojeá las primeras páginas» (DECISIONS 405): la tapa y las primeras páginas de un libro de ejemplo
 * con un chico inventado del elenco, tal cual salieron, y al final una página bloqueada que dice
 * cuántas faltan, con el botón para crear el de tu hijo.
 */
export function StoryPreviewViewer({
  preview,
  cta,
}: {
  preview: StoryPreviewView;
  cta: ReactNode;
}) {
  const t = useTranslations('Showcase');
  const rest = Math.max(0, preview.totalPages - preview.pages.length);
  const pages: ViewerPage[] = [
    { key: 'cover', kind: 'cover', imageUrl: preview.cover, text: null },
    ...preview.pages.map((page, index): ViewerPage => ({
      key: `page-${String(index + 1)}`,
      kind: 'story',
      imageUrl: page.image,
      text: null,
      number: index + 1,
      composed: true,
      layout: { kind: 'overlay', side: 'top' },
    })),
    ...(rest > 0
      ? [
          {
            key: REST_KEY,
            kind: 'story',
            imageUrl: null,
            text: null,
            number: preview.pages.length + 1,
            composed: true,
          } satisfies ViewerPage,
        ]
      : []),
  ];
  return (
    <BookViewer
      title={preview.title}
      coverName={preview.childName}
      pages={pages}
      badge={t('previewBadge')}
      lockedLabel={t('previewRest', { count: rest })}
      actions={(page) => (page.key === REST_KEY ? cta : null)}
      imageAlt={(page) =>
        page.kind === 'cover'
          ? t('coverAlt', { title: preview.title })
          : page.key === REST_KEY
            ? t('previewRest', { count: rest })
            : t('pageAlt', {
                number: page.number ?? 0,
                text: preview.pages[(page.number ?? 1) - 1]?.text ?? '',
              })
      }
    />
  );
}

/**
 * Los ejemplos de un cuento (DECISIONS 405): con más de uno (dos travesuras distintas), una fila de
 * botones con el nombre de cada protagonista elige cuál se hojea.
 */
export function StoryPreviews({ previews, cta }: { previews: StoryPreviewView[]; cta: ReactNode }) {
  const t = useTranslations('Showcase');
  const [selected, setSelected] = useState(0);
  const preview = previews[Math.min(selected, previews.length - 1)];
  if (!preview) return null;
  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted-foreground">
        {t('previewText', { name: preview.childName, age: preview.age })}
      </p>
      {previews.length > 1 && (
        <div role="group" aria-label={t('previewPick')} className="flex flex-wrap gap-2">
          {previews.map((item, index) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={index === selected}
              onClick={() => {
                setSelected(index);
              }}
              className={cn(
                'min-h-11 rounded-full border px-4 text-sm font-semibold transition',
                index === selected
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'bg-card hover:border-primary',
              )}
            >
              {t('previewWith', { name: item.childName })}
            </button>
          ))}
        </div>
      )}
      {preview.anecdote && (
        <blockquote className="rounded-xl border-l-4 border-primary bg-card px-4 py-3 text-sm">
          <span className="font-semibold">{t('previewAnecdote')}</span> «{preview.anecdote}»
        </blockquote>
      )}
      <StoryPreviewViewer key={preview.id} preview={preview} cta={cta} />
    </div>
  );
}

/** La tapa de un ejemplo, con el título en la misma letra que el catálogo. */
export function ShowcaseCover({ book }: { book: ShowcaseBookView }) {
  const t = useTranslations('Showcase');
  return (
    <div className="[container-type:inline-size] relative aspect-[3/4] w-full overflow-hidden rounded-xl shadow-lg ring-1 ring-black/5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={book.cover}
        alt={t('coverAlt', { title: book.title })}
        loading="lazy"
        className="size-full object-cover"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[38%] bg-gradient-to-b from-[#fffaf5]/90 via-[#fffaf5]/60 to-transparent"
      />
      <div aria-hidden="true" className="contents">
        <CoverTitle {...splitCoverTitle(book.title, book.childName)} />
      </div>
    </div>
  );
}
