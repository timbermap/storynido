'use client';

import { PREVIEW_PAGE_TEXT_MAX, type Locale, type PublicPreview } from '@storynido/shared';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Droplets,
  Loader2,
  Pencil,
  PencilLine,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { useAuth } from '@/components/auth/auth-provider';
import { SignInPanel } from '@/components/auth/sign-in-panel';
import { useProStatus } from '@/components/pro/use-pro-status';
import { BookViewer, type ViewerPage } from '@/components/book/book-viewer';
import { Button, buttonVariants } from '@/components/ui/button';
import { GenerationProgress } from '@/components/ui/generation-progress';
import { ShareButton } from '@/components/share-button';
import { Link, getPathname } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { trackConversion } from '@/lib/conversions';
import { formatPrice } from '@/lib/format';
import { bookPrices } from '@/lib/offer';

import { CharacterReview } from './character-review';
import { BookReceives } from './book-receives';
import { KitIncludes, type KitArt } from './kit-includes';
import { BirthdayBookOffer, FreeInvitationShare, InvitationPreview } from './party-preview';
import { cn } from '@/lib/utils';

import { previewErrorKey, withOneRetry } from './preview-errors';
import { PreviewFeedback } from './preview-feedback';
import { LeaveNote, WaitScreen } from './wait-screen';
import type { WizardData } from './types';

type Target = 'cover' | number;
type PreviewData = NonNullable<PublicPreview['preview']>;

/** El dibujo para las miniaturas del kit: la portada limpia (la de la invitación gratis) o la de la
 * muestra si falta. */
function kitArt(preview: PreviewData, name: string): KitArt | null {
  const url = preview.invitationArtUrl ?? preview.coverUrl;
  return url ? { url, title: preview.title, name } : null;
}

/** Páginas del visor: portada, dedicatoria, el cuento completo y el cierre. */
function viewerPages(preview: PreviewData, seal?: string): ViewerPage[] {
  return [
    {
      key: 'cover',
      kind: 'cover',
      imageUrl: preview.coverUrl,
      text: null,
      ...(seal ? { seal } : {}),
    },
    { key: 'dedication', kind: 'dedication', imageUrl: null, text: preview.dedication },
    ...preview.pages.map((page) => ({
      key: `page-${String(page.index)}`,
      kind: 'story' as const,
      imageUrl: page.imageUrl,
      text: page.text,
      number: page.index + 1,
      layout: page.layout,
    })),
    { key: 'end', kind: 'end', imageUrl: null, text: null },
  ];
}

/**
 * Muestra de la historia en 2 etapas: primero el adulto aprueba al personaje ("¿Es él / es
 * ella?"); después ve el libro entero en el visor, con la portada y las primeras páginas
 * ilustradas (marca de agua), el resto con su texto, y puede editar textos y pedir otra
 * ilustración dentro del límite.
 */
export function PreviewPanel({
  book,
  childName,
  prices,
  eventPrices,
  familyBookPages,
  generating,
  generateError,
  onRegenerateAll,
  onEditChoices,
}: {
  book: WizardData['book'];
  childName: string;
  prices: WizardData['prices'];
  eventPrices: WizardData['eventPrices'];
  /** Páginas del libro de Familias (el upsell del kit habla del cuento largo, no del mini). */
  familyBookPages: number;
  generating: boolean;
  generateError: string | null;
  onRegenerateAll: () => void;
  onEditChoices: () => void;
}) {
  const t = useTranslations('Wizard.preview');
  const tViewer = useTranslations('Viewer');
  const tBook = useTranslations('Wizard.book');
  const tParty = useTranslations('Wizard.partyPreview');
  const tShare = useTranslations('Wizard.partyPreview.book');
  const isEvent = book.channel === 'events';
  const isPro = book.channel === 'professionals';
  // Profesionales: lo decide la cuenta (el checkout cobra su precio con el descuento base).
  const { status: proStatus } = useProStatus();
  const professional = proStatus?.accountType === 'professional';
  // Precio exacto de este libro (su extensión), el mismo que las tarjetas y el resumen del pago.
  const bookPrice =
    prices && book.length ? bookPrices(prices, book.length, professional, book.contentType) : null;
  const locale = useLocale() as Locale;
  const money = (minor: number) =>
    prices ? formatPrice(minor, prices.currency, locale, prices.country) : '';
  const { user } = useAuth();
  const [preview, setPreview] = useState<PublicPreview | null>(null);
  const [busy, setBusy] = useState<Target | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Reintentos de la carga de la muestra (botón «Reintentar» tras un error inesperado).
  const [reloads, setReloads] = useState(0);
  const [editing, setEditing] = useState<{ index: number; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const isGenerating = generating || book.status === 'preview_generating';

  // Si termina con la pestaña en segundo plano, el título lo avisa (y vuelve al volver).
  const wasGenerating = useRef(isGenerating);
  useEffect(() => {
    const finished = wasGenerating.current && !isGenerating;
    wasGenerating.current = isGenerating;
    if (!finished || !document.hidden) return;
    const original = document.title;
    document.title = t('readyTab', { name: childName });
    const restore = () => {
      if (!document.hidden) {
        document.title = original;
        document.removeEventListener('visibilitychange', restore);
      }
    };
    document.addEventListener('visibilitychange', restore);
    return () => {
      document.removeEventListener('visibilitychange', restore);
    };
  }, [isGenerating, t, childName]);

  // Se recarga al terminar una generación (el estado llega en vivo desde Firestore).
  useEffect(() => {
    if (isGenerating) return;
    let cancelled = false;
    withOneRetry(() => api('bookPreview', { params: { bookId: book.id } })).then(
      (result) => {
        if (!cancelled) setPreview(result);
      },
      () => {
        if (!cancelled) setError('generic');
      },
    );
    return () => {
      cancelled = true;
    };
  }, [isGenerating, book.id, book.status, reloads]);

  useEffect(() => {
    headingRef.current?.focus();
  }, [isGenerating]);

  // Cuento con su dibujo de siempre (del perfil): no pide aprobar al personaje.
  const withDrawing = book.useDrawing === true && Boolean(book.childId);
  // La lámina de ESTE cuento (con su edad y su estilo, DECISIONS 264) ya está dibujada: la espera
  // la muestra junto al título. El dibujo viejo del perfil no se muestra (podía ser de otra edad).
  const sheetReady = isGenerating && (book.preview?.stage ?? 'complete') === 'character';
  const [sheet, setSheet] = useState<{ url: string | null; title: string | null } | null>(null);
  useEffect(() => {
    if (!sheetReady) return;
    let cancelled = false;
    api('bookPreview', { params: { bookId: book.id } })
      .then((result) => {
        if (!cancelled)
          setSheet({
            url: result.preview?.character?.imageUrl ?? null,
            title: result.preview?.title ?? null,
          });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [sheetReady, book.id]);

  const data = preview?.preview ?? null;
  // Vista previa lista: se cuenta una vez por libro (solo la línea, nada del niño).
  const previewDone = data?.stage === 'complete';
  useEffect(() => {
    if (previewDone)
      trackConversion(`preview:${book.id}`, { name: 'preview_created', line: book.channel });
  }, [previewDone, book.id, book.channel]);

  // Mientras la tarjeta de precio está a la vista, la barra fija se esconde (no dos
  // botones iguales en pantalla).
  const priceBoxRef = useRef<HTMLDivElement>(null);
  const [priceBoxVisible, setPriceBoxVisible] = useState(false);
  useEffect(() => {
    const box = priceBoxRef.current;
    if (!box || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      setPriceBoxVisible(entry?.isIntersecting ?? false);
    });
    observer.observe(box);
    return () => {
      observer.disconnect();
    };
  }, [data?.stage, data?.stale, eventPrices, prices]);

  if (book.status === 'preview_queued') {
    // Sin cupo de IA por ahora: la muestra espera en la fila, arranca sola y se avisa por correo.
    // Nunca se le muestra un "límite" al cliente.
    return (
      <div className="container-page max-w-3xl py-16 text-center" role="status" aria-live="polite">
        <Clock className="mx-auto size-12 text-primary" aria-hidden="true" />
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="mt-6 text-[clamp(1.8rem,4vw,2.6rem)] font-medium outline-none"
        >
          {data?.stage === 'character'
            ? t('queued.illustrationsTitle', { name: childName })
            : t('queued.title', { name: childName })}
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-lg text-muted-foreground">{t('queued.text')}</p>
        <Link href="/my-stories" className={cn(buttonVariants({ variant: 'outline' }), 'mt-8')}>
          {t('queued.back')}
        </Link>
      </div>
    );
  }

  if (isGenerating) {
    const line = isEvent ? 'events' : isPro ? 'professionals' : 'families';
    const waitKey = (step: string) =>
      withDrawing
        ? isEvent
          ? `eventWait.steps.${step}`
          : `drawingWait.steps.${step}`
        : isEvent
          ? `eventWait.steps4.${step}`
          : `waitSteps.${step}`;
    const email = user?.email ?? null;
    // Sin su dibujo, la primera parte termina en «revisar el parecido»: no hay correo para eso.
    const leaveText =
      !withDrawing && !sheetReady
        ? t('wait.leaveTextReview')
        : email
          ? t('wait.leaveTextEmail', { email })
          : t('leaveText');
    const leave = <LeaveNote title={t('leaveTitle')} text={leaveText} />;
    const sheetUrl = sheetReady ? (sheet?.url ?? null) : null;

    if (withDrawing) {
      // Con su dibujo de siempre: no se aprueba de nuevo, se escribe y se ilustra.
      const active = sheetReady ? 1 : 0;
      return (
        <WaitScreen
          headingRef={headingRef}
          title={
            isEvent
              ? book.event?.offer === 'invitation'
                ? t('eventWait.titleInvitation', { name: childName })
                : t('eventWait.titleKit', { name: childName })
              : t('drawingWait.title', { name: childName })
          }
          text={
            isEvent
              ? t('eventWait.textDrawing', { name: childName, theme: book.event?.theme ?? '' })
              : t('drawingWait.text', { name: childName })
          }
          characterUrl={sheetUrl}
          characterAlt={t('drawingWait.alt', { name: childName })}
          revealLabel={t('wait.reveal', { name: childName })}
          bookTitle={sheetReady ? (sheet?.title ?? null) : null}
          // Una sola barra para las dos partes: escribir y después ilustrar (DECISIONS 262).
          progress={{
            kinds: active === 1 ? 'illustrate' : ['preview_story', 'illustrate'],
            before: active === 1 ? ['preview_story'] : [],
            startedAt: book.previewStartedAt,
          }}
          steps={(['write', 'illustrate'] as const).map((step) => t(waitKey(step)))}
          active={active}
          after={t(waitKey('order'))}
          line={line}
          leave={leave}
        />
      );
    }

    // Si ya había un personaje aprobado, lo que se está generando son las ilustraciones.
    const illustrating = sheetReady;
    return (
      <WaitScreen
        headingRef={headingRef}
        title={illustrating ? t('illustrating') : t('generatingTitle', { name: childName })}
        text={illustrating ? t('illustratingText') : t('generatingText', { name: childName })}
        characterUrl={sheetUrl}
        characterAlt={t('drawingWait.alt', { name: childName })}
        revealLabel={null}
        bookTitle={illustrating ? (sheet?.title ?? null) : null}
        // Tiempo estimado con lo que tardaron las últimas muestras (DECISIONS 262).
        progress={{
          kinds: illustrating ? 'illustrate' : 'preview',
          startedAt: book.previewStartedAt,
        }}
        steps={(['character', 'review', 'illustrate'] as const).map((step) =>
          t(waitKey(step), { name: childName }),
        )}
        active={illustrating ? 2 : 0}
        after={t(waitKey('order'))}
        line={line}
        leave={leave}
      />
    );
  }

  const failure = generateError ?? (preview?.error ? 'ai_unavailable' : null);
  const regenerationsLeft = preview?.regenerationsLeft ?? 0;

  async function run(target: Target, action: () => Promise<PublicPreview>) {
    setBusy(target);
    setError(null);
    try {
      setPreview(await action());
    } catch (caught) {
      setError(previewErrorKey(caught));
    } finally {
      setBusy(null);
    }
  }

  async function saveText() {
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      setPreview(
        await api('updatePreviewPage', {
          params: { bookId: book.id, index: String(editing.index) },
          body: { text: editing.text },
        }),
      );
      setEditing(null);
    } catch (caught) {
      setError(previewErrorKey(caught));
    } finally {
      setSaving(false);
    }
  }

  // Muestra lista para pedir: el botón va en la barra fija de abajo.
  const ready = data?.stage === 'complete' && !data.stale;

  /** Precio del kit (o de la invitación sola), en la tarjeta de precio y en la barra fija. */
  const eventPriceText =
    isEvent && eventPrices
      ? book.event?.offer === 'invitation'
        ? tParty('priceInvitation', {
            price: formatPrice(
              eventPrices.invitationMinor,
              eventPrices.currency,
              locale,
              eventPrices.country,
            ),
          })
        : tParty('priceKit', {
            price: formatPrice(
              eventPrices.fullKitMinor,
              eventPrices.currency,
              locale,
              eventPrices.country,
            ),
          })
      : null;

  // Solo si ya usó alguno: queda exactamente 1 → «el último»; ninguno → «ya los usaste».
  const adjustmentNotice =
    regenerationsLeft === 0
      ? t('noAdjustmentsLeft')
      : regenerationsLeft === 1 && book.regenerationsUsed > 0
        ? t('lastAdjustment')
        : null;

  const canRegenerate =
    data?.stage === 'complete' && regenerationsLeft > 0 && busy === null && !data.stale;

  /** Acciones de la página visible del visor. */
  const actions = (page: ViewerPage) => {
    if (page.kind !== 'cover' && page.kind !== 'story') return null;
    const target: Target = page.kind === 'cover' ? 'cover' : (page.number ?? 1) - 1;
    const illustrated = page.imageUrl !== null;
    return (
      <div className="flex flex-wrap gap-2">
        {page.kind === 'story' && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setEditing({ index: (page.number ?? 1) - 1, text: page.text ?? '' });
            }}
          >
            <Pencil aria-hidden="true" />
            {t('editText')}
          </Button>
        )}
        {illustrated && (
          <Button
            variant="ghost"
            size="sm"
            disabled={!canRegenerate}
            onClick={() =>
              void run(target, () =>
                api('regeneratePreviewIllustration', {
                  params: { bookId: book.id, target: String(target) },
                }),
              )
            }
          >
            {busy === target ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw aria-hidden="true" />
            )}
            {busy === target ? t('regenerating') : t('regenerate')}
          </Button>
        )}
        {busy === target && (
          <GenerationProgress compact kinds="regenerate" className="mx-0 basis-full" />
        )}
        {illustrated && adjustmentNotice && (
          // Sin contador visible (decisión del 4/11): solo el aviso del último ajuste o de que ya no
          // quedan, junto al botón que los usa.
          <span className="self-center text-xs font-semibold text-muted-foreground">
            {adjustmentNotice}
          </span>
        )}
      </div>
    );
  };

  // El cuento de la muestra (visor, edición de textos y qué cambia al pagar). En un kit se abre desde
  // «Qué trae tu kit», en grande y con X para cerrar, en vez de ocupar la página debajo (DECISIONS 367).
  const storyBlock =
    data?.stage === 'complete' ? (
      <div className="grid gap-4 [&>*]:min-w-0">
        {isEvent && (
          <>
            <div className="mt-4 grid gap-0.5">
              <h2 className="text-xl font-medium">
                {tParty('keepsakeTitle', { pages: data.totalPages })}
              </h2>
              <p className="text-sm text-muted-foreground">{tParty('keepsakeText')}</p>
            </div>
          </>
        )}
        <BookViewer
          title={data.title}
          coverName={childName}
          pages={viewerPages(
            data,
            book.contentType === 'coloring' ? tViewer('coloringSeal') : undefined,
          )}
          imageAlt={(page) =>
            page.kind === 'cover'
              ? t('coverAlt', { title: data.title })
              : t('pageAlt', { number: page.number ?? 0 })
          }
          lockedLabel={isEvent ? t('eventLocked') : tViewer('locked')}
          typography={data.typography ?? null}
          bookPages={data.totalPages}
          actions={actions}
          onPageChange={() => {
            setEditing(null);
          }}
        />
        {editing && (
          <div className="grid gap-3 rounded-xl border bg-card p-4">
            <label htmlFor="page-text-editor" className="font-bold">
              {t('textLabel', { number: editing.index + 1 })}
            </label>
            <textarea
              id="page-text-editor"
              value={editing.text}
              maxLength={PREVIEW_PAGE_TEXT_MAX}
              rows={6}
              onChange={(event) => {
                setEditing({ ...editing, text: event.target.value });
              }}
              className="w-full rounded-lg border bg-card p-3 text-lg leading-relaxed"
            />
            <div className="flex gap-2">
              <Button
                disabled={saving || editing.text.trim().length === 0}
                onClick={() => void saveText()}
              >
                {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
                {t('saveText')}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setEditing(null);
                }}
              >
                {t('cancel')}
              </Button>
            </div>
          </div>
        )}
        {/* Qué cambia en el libro final: compacto, debajo del libro (lo principal es el libro). */}
        <ul
          aria-label={t('differencesTitle')}
          className="grid gap-2 font-sans text-sm leading-snug text-foreground/80 sm:grid-cols-3 sm:gap-4"
        >
          {[
            {
              icon: BookOpen,
              text: t(isEvent ? 'eventDifferencesPages' : 'differencesPages', {
                total: data.totalPages,
                shown: data.pages.filter((page) => page.imageUrl).length,
              }),
            },
            { icon: Droplets, text: t('differencesWatermark') },
            {
              icon: PencilLine,
              text: isEvent
                ? t('differencesEdit')
                : isPro
                  ? t('proDifferencesEdit')
                  : t('differencesEdit'),
            },
          ].map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-start gap-2">
              <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </div>
    ) : null;

  // La invitación de la muestra: a la izquierda y, en grande, desde «Qué trae tu kit».
  const invitation = data ? (
    <InvitationPreview
      book={book}
      childName={childName}
      // La portada limpia, la misma de la invitación gratis: sin marcas en diagonal.
      imageUrl={data.invitationArtUrl ?? data.coverUrl ?? data.character?.imageUrl ?? null}
      brand={Boolean(data.invitationArtUrl)}
    />
  ) : null;

  return (
    <div className="container-page max-w-5xl py-10">
      <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-xs font-bold tracking-[0.08em] text-primary uppercase">
        <Sparkles className="size-3.5" aria-hidden="true" />
        {isEvent ? t('eventBadge') : t('badge')}
      </p>
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="mt-4 text-[clamp(2rem,4.5vw,3.2rem)] leading-[1.1] font-medium outline-none"
      >
        {isEvent && data?.stage === 'complete'
          ? tParty('heading', { type: book.event?.type ?? 'other', name: childName })
          : (data?.title ?? (isEvent ? t('eventBadge') : t('badge')))}
      </h1>
      {isEvent && data?.stage === 'complete' && (
        // El título del cuento pasa a ser una pieza más del kit (DECISIONS 365).
        <p className="mt-2 text-muted-foreground">{tParty('storyLine', { title: data.title })}</p>
      )}
      {!isEvent && data?.stage === 'complete' && (
        <p className="mt-2 text-muted-foreground">
          {t('bookLine', { pages: data.totalPages, name: childName })}
        </p>
      )}

      {failure && !data && (
        <div role="alert" className="mt-8 rounded-xl border border-destructive/30 bg-card p-6">
          <p className="flex items-center gap-2 font-bold">
            <AlertTriangle className="size-5 text-destructive" aria-hidden="true" />
            {t('failedTitle')}
          </p>
          <p className="mt-2 text-muted-foreground">{t(`errors.${failure}`)}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button onClick={onRegenerateAll}>{t('regenerateAll')}</Button>
            <Button variant="outline" onClick={onEditChoices}>
              {t('editChoices')}
            </Button>
          </div>
        </div>
      )}

      {data?.stale && (
        <div role="status" className="mt-6 rounded-xl border bg-butter/60 p-5">
          <p className="font-bold">{t('staleTitle')}</p>
          <p className="mt-1 text-muted-foreground">{t('staleText')}</p>
          <Button className="mt-4" onClick={onRegenerateAll}>
            <RefreshCw aria-hidden="true" />
            {t('regenerateAll')}
          </Button>
        </div>
      )}

      {data?.character?.ageMismatch && (
        <div role="status" className="mt-6 rounded-xl border bg-butter/60 p-5">
          <p className="flex items-center gap-2 font-bold">
            <AlertTriangle className="size-5 shrink-0" aria-hidden="true" />
            {t('ageMismatchTitle')}
          </p>
          <p className="mt-1 text-muted-foreground">
            {t('ageMismatchText', { name: childName, age: data.character.ageMismatch.entered })}
          </p>
        </div>
      )}

      {error && (
        <div role="alert" className="mt-6 flex flex-wrap items-center gap-3">
          <p className="font-semibold text-destructive">{t(`errors.${error}`)}</p>
          {error === 'generic' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setError(null);
                setReloads((count) => count + 1);
              }}
            >
              <RefreshCw aria-hidden="true" />
              {t('retry')}
            </Button>
          )}
        </div>
      )}

      {data?.stage === 'character' && data.character && (
        <div className="mt-8 grid gap-10 [&>*]:min-w-0">
          <CharacterReview
            bookId={book.id}
            childName={childName}
            character={data.character}
            regenerationsLeft={regenerationsLeft}
            onUpdated={setPreview}
            onError={setError}
          />
        </div>
      )}

      {data?.stage === 'complete' && (
        <div className="mt-8 grid gap-6 [&>*]:min-w-0">
          {/* Una sola línea de estado: con qué personaje se dibujó y cómo ajustarlo. */}
          {data.character?.fromDrawing && book.childId ? (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
              {t.rich('drawingStatus', {
                name: childName,
                link: (chunks) => (
                  <Link
                    href={{
                      pathname: '/my-stories/characters/[childId]',
                      params: { childId: book.childId ?? '' },
                      // Al terminar el ajuste, vuelve a esta muestra (no se pierde la compra).
                      query: { volver: book.id },
                    }}
                    className="font-semibold text-primary underline"
                  >
                    {chunks}
                  </Link>
                ),
              })}
            </p>
          ) : (
            data.character?.approved && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
                {t('approvedBadge')}
              </p>
            )
          )}
          {isEvent && (
            // Primero lo que se manda a los invitados: es lo que decide la compra. En escritorio, la
            // invitación a la izquierda y todo lo que se hace con ella a la derecha, sin bajar
            // (DECISIONS 365).
            <section
              aria-labelledby="party-invitation"
              className="grid gap-6 md:grid-cols-[minmax(0,21rem)_minmax(0,1fr)] md:gap-10 [&>*]:min-w-0"
            >
              <h2 id="party-invitation" className="sr-only">
                {tParty('invitationTitle')}
              </h2>
              {/* A la izquierda, la invitación llena todo el alto hasta la tarjeta de precio. */}
              <InvitationPreview
                book={book}
                childName={childName}
                imageUrl={
                  data.invitationArtUrl ?? data.coverUrl ?? data.character?.imageUrl ?? null
                }
                brand={Boolean(data.invitationArtUrl)}
                fill
                actions={
                  data.invitationArtUrl && !data.stale ? (
                    <FreeInvitationShare
                      book={book}
                      childName={childName}
                      artUrl={data.invitationArtUrl}
                    />
                  ) : null
                }
              />
              <div className="grid content-start gap-6 [&>*]:min-w-0">
                {/* Qué trae el kit, antes del mini cuento: así se entiende que es una de las piezas. */}
                <KitIncludes
                  offer={book.event?.offer ?? 'full_kit'}
                  art={kitArt(data, childName)}
                  story={storyBlock}
                  invitation={invitation}
                />
                {ready && eventPrices && (
                  <div
                    ref={priceBoxRef}
                    // El cierre de la página (DECISIONS 370): tarjeta con borde durazno y el único
                    // botón relleno, grande y con flecha.
                    className="flex flex-col gap-4 rounded-2xl border-2 border-primary/40 bg-card p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="grid gap-0.5">
                      <p className="font-sans text-xl font-bold tabular-nums">{eventPriceText}</p>
                      <p className="text-sm text-muted-foreground">{tParty('priceNote')}</p>
                    </div>
                    <Link
                      href={{
                        pathname: '/checkout/[bookId]',
                        params: { bookId: book.id },
                        query: { kit: '1' },
                      }}
                      className={cn(
                        buttonVariants({ size: 'lg' }),
                        'h-14 shrink-0 px-8 text-lg shadow-md',
                      )}
                    >
                      {book.event?.offer === 'invitation'
                        ? t('continueInvitation')
                        : t('continueKit')}
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  </div>
                )}
              </div>
            </section>
          )}
          {!isEvent && (
            // Como el kit (DECISIONS 368): el libro a la izquierda y, al lado, qué se recibe y el
            // precio con su botón, sin bajar hasta la barra fija.
            <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start lg:gap-10 [&>*]:min-w-0">
              {storyBlock}
              <div className="grid content-start gap-6 lg:sticky lg:top-24 [&>*]:min-w-0">
                <BookReceives
                  coverUrl={data.coverUrl ?? null}
                  pageUrl={data.pages.find((page) => page.imageUrl)?.imageUrl ?? null}
                  title={data.title}
                  printed={bookPrice?.printed != null}
                />
                {ready && bookPrice && (
                  <div ref={priceBoxRef} className="grid gap-3 rounded-xl border bg-card p-4">
                    <div className="grid gap-0.5">
                      <p className="font-sans text-lg font-bold tabular-nums">
                        {[
                          bookPrice.digital != null &&
                            tBook('priceDigital', { price: money(bookPrice.digital) }),
                          bookPrice.printed != null &&
                            tBook(
                              bookPrice.printedFormats.length > 1
                                ? 'pricePrintedFrom'
                                : 'pricePrinted',
                              { price: money(bookPrice.printed) },
                            ),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      <p className="text-sm text-muted-foreground">{tParty('priceNote')}</p>
                      <p className="text-xs text-muted-foreground">{tBook('priceUsd')}</p>
                      {professional && isPro && (
                        <p className="text-sm text-muted-foreground">{t('proVolume')}</p>
                      )}
                    </div>
                    <Link
                      href={{ pathname: '/checkout/[bookId]', params: { bookId: book.id } }}
                      className={cn(buttonVariants({ size: 'lg' }), 'w-full')}
                    >
                      {isPro ? t('approveAndPay') : t('continue')}
                    </Link>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* El libro aparte (digital o impreso) se ofrece solo si hay impresos a la venta (PRINT_ENABLED). */}
      {isEvent && data?.stage === 'complete' && !data.stale && prices?.printedFromMinor != null && (
        <div className="mt-8">
          <BirthdayBookOffer
            book={book}
            childName={childName}
            prices={prices}
            familyPages={familyBookPages}
          />
        </div>
      )}

      {/* Mientras falta confirmar al personaje, el único paso es el botón de arriba: sin barra. */}
      {/* Con el error a la vista, su tarjeta ya ofrece «Cambiar mis elecciones»: sin barra repetida. */}
      {!(failure && !data) &&
        !(data?.stage === 'character' && data.character && !data.character.approved) && (
          <div className="mt-12 flex flex-col gap-3 border-t pt-8 sm:flex-row sm:items-center">
            <Button variant="outline" onClick={onEditChoices}>
              {t('editChoices')}
            </Button>
            <div
              className={
                ready
                  ? // «Quiero este libro» siempre a la vista: barra fija abajo, con el precio al lado
                    // (en el creador no está la barra de navegación del móvil).
                    (priceBoxVisible ? 'invisible ' : '') +
                    'fixed inset-x-0 bottom-0 z-30 flex flex-row-reverse items-center justify-between gap-3 border-t bg-background/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-md sm:px-[max(1.5rem,calc((100vw-64rem)/2))] [&_p]:mt-0 [&_p]:text-left [&>a]:h-12 [&>a]:shrink-0 [&>a]:px-6 [&>a]:text-base sm:[&>a]:h-14 sm:[&>a]:px-10 sm:[&>a]:text-lg'
                  : 'sm:ml-auto sm:text-right'
              }
            >
              {data?.stage === 'complete' && !data.stale ? (
                <Link
                  href={{
                    pathname: '/checkout/[bookId]',
                    params: { bookId: book.id },
                    // Eventos: el kit de cumpleaños (un diseño, muchas copias).
                    query: book.channel === 'events' ? { kit: '1' } : {},
                  }}
                  className={cn(buttonVariants({ size: 'lg' }), 'h-14 px-10 text-lg')}
                >
                  {isEvent
                    ? book.event?.offer === 'invitation'
                      ? t('continueInvitation')
                      : t('continueKit')
                    : isPro
                      ? t('approveAndPay')
                      : t('continue')}
                </Link>
              ) : null}
              {data?.stage === 'complete' && !data.stale && isEvent && eventPrices && (
                <p className="mt-2 text-sm text-muted-foreground tabular-nums">
                  {book.event?.offer === 'invitation'
                    ? tParty('priceInvitation', {
                        price: formatPrice(
                          eventPrices.invitationMinor,
                          eventPrices.currency,
                          locale,
                          eventPrices.country,
                        ),
                      })
                    : tParty('priceKit', {
                        price: formatPrice(
                          eventPrices.fullKitMinor,
                          eventPrices.currency,
                          locale,
                          eventPrices.country,
                        ),
                      })}
                </p>
              )}
              {data?.stage === 'complete' && !data.stale && !isEvent && bookPrice && (
                // Qué cuesta este libro antes de entrar al pago (el envío se suma con la dirección).
                <div className="mt-2 grid gap-0.5 text-sm text-muted-foreground tabular-nums">
                  <p>
                    {[
                      bookPrice.digital != null &&
                        tBook('priceDigital', { price: money(bookPrice.digital) }),
                      bookPrice.printed != null &&
                        tBook(
                          bookPrice.printedFormats.length > 1 ? 'pricePrintedFrom' : 'pricePrinted',
                          { price: money(bookPrice.printed) },
                        ),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <p className="text-xs">{tBook('priceUsd')}</p>
                  {professional && isPro && <p>{t('proVolume')}</p>}
                </div>
              )}
              {data?.stage === 'complete' && !data.stale ? null : (
                <>
                  <Button
                    size="lg"
                    disabled
                    aria-describedby="continue-soon"
                    className="h-14 px-10 text-lg"
                  >
                    {t('continue')}
                  </Button>
                  <p id="continue-soon" className="mt-2 max-w-sm text-sm text-muted-foreground">
                    {t('continueAfterApproval')}
                  </p>
                </>
              )}
            </div>
          </div>
        )}

      {data?.stage === 'complete' && isPro && (
        <p className="mt-6 rounded-xl bg-secondary p-4 text-sm">{t('proNotice')}</p>
      )}

      {data?.stage === 'complete' && <PreviewFeedback bookId={book.id} />}

      {/* Compartir la web, no esta muestra: el enlace es genérico (sin nombre ni datos del niño). */}
      {data?.stage === 'complete' && !isEvent && !isPro && (
        <div className="mt-8 flex flex-wrap items-center gap-3 border-t pt-4">
          <p className="text-sm font-semibold">{t('shareLead')}</p>
          <ShareButton
            text={t('shareText')}
            url={getPathname({ href: '/families', locale })}
            campaign="preview"
            label={tShare('share')}
            copyLabel={tShare('copyLink')}
            copiedLabel={tShare('copied')}
          />
        </div>
      )}

      {data?.stage === 'complete' && user?.isAnonymous && (
        <section
          aria-labelledby="save-story"
          className="mt-12 grid gap-6 rounded-xl bg-secondary p-6 sm:p-8 md:grid-cols-2 md:items-center"
        >
          <div>
            <h2 id="save-story" className="text-2xl font-medium">
              {t('saveStoryTitle')}
            </h2>
            <p className="mt-2 text-muted-foreground">{t('saveStoryText')}</p>
          </div>
          <SignInPanel />
        </section>
      )}
      {/* Lugar para la barra fija, al final de todo: no tapa el final de la página ni deja un hueco
          en el medio (antes quedaba entre «Cambiar mis elecciones» y la encuesta). */}
      {ready && <div aria-hidden="true" className="h-28" />}
    </div>
  );
}
