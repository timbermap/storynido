'use client';

import { ApiError, CHILD_LIMITS, COLLECTIONS, PHOTO_RULES, type Locale } from '@storynido/shared';
import { signInAnonymously } from 'firebase/auth';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import {
  ArrowRight,
  BookOpen,
  Check,
  Download,
  ImagePlus,
  Loader2,
  Lock,
  MessageCircle,
  Sparkles,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { useAuth } from '@/components/auth/auth-provider';
import { Button } from '@/components/ui/button';
import { Link, getPathname, useRouter } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { uploadChildPhoto } from '@/lib/child-photos';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase/client';
import { LEGAL_SLUGS } from '@/lib/legal';
import { cn } from '@/lib/utils';

import { CHARACTER_CARD_SIZE, cardFileName, drawCharacterCard } from './character-card';

export const FREE_CHARACTER_ID = 'personaje-gratis';

/** Lo que este navegador recuerda del personaje gratis, para mostrarlo otra vez. */
interface SavedCharacter {
  childId: string;
  name: string;
  age: number;
  photoId: string | null;
}

const SAVED_KEY = 'storynido.freeCharacter';

function readCharacter(): SavedCharacter | null {
  try {
    const raw = window.localStorage.getItem(SAVED_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<SavedCharacter>;
    return typeof value.childId === 'string' && typeof value.name === 'string'
      ? {
          childId: value.childId,
          name: value.name,
          age: typeof value.age === 'number' ? value.age : 4,
          photoId: typeof value.photoId === 'string' ? value.photoId : null,
        }
      : null;
  } catch {
    return null;
  }
}

function rememberCharacter(value: SavedCharacter) {
  try {
    window.localStorage.setItem(SAVED_KEY, JSON.stringify(value));
  } catch {
    // Sin almacenamiento (incógnito estricto): no pasa nada, solo no se recuerda.
  }
}

function forgetCharacter() {
  try {
    window.localStorage.removeItem(SAVED_KEY);
  } catch {
    // idem
  }
}

/** En escritorio, la tarjeta del paso activo es la más ancha (Sebas, 4 dic). */
const STEP_COLUMNS: Record<Step, string> = {
  1: 'lg:grid-cols-[1.25fr_1fr_1fr_1fr]',
  2: 'lg:grid-cols-[1fr_1.25fr_1fr_1fr]',
  // Desde el 3 se muestra la revelación en un solo panel (mesa, 4 dic).
  3: '',
  4: '',
};

type Step = 1 | 2 | 3 | 4;

const AGES = Array.from(
  { length: CHILD_LIMITS.maxAge - CHILD_LIMITS.minAge + 1 },
  (_, index) => CHILD_LIMITS.minAge + index,
);

const field =
  'h-11 w-full min-w-0 rounded-xl border-[1.5px] border-[#b7bcc8] bg-card px-3 text-base focus:border-primary';

/** Lo que pasa mientras se dibuja (avanza solo; el dibujo tarda unos 30 segundos). */
const DRAWING_PHASES = ['photo', 'drawing', 'likeness'] as const;

/**
 * Personaje gratis (DECISIONS 379): cuatro tarjetas que se desbloquean en orden. 1) su foto, con el
 * permiso ahí mismo; 2) creando su personaje; 3) su personaje, con la franja de StoryNido, para
 * descargar o mandar por WhatsApp; 4) su cuento, que pide cuenta. Sin cuenta: una sesión anónima
 * que, al entrar, pasa a la cuenta con el chico, la foto y el dibujo (DECISIONS 056).
 */
export function FreeCharacter({
  heading = true,
  className,
}: {
  /** En su página propia el título lo pone la página. */
  heading?: boolean;
  className?: string;
}) {
  const t = useTranslations('FreeCharacter');
  const tReasons = useTranslations('Wizard.photos.reasons');
  const locale = useLocale() as Locale;
  const { signedIn } = useAuth();
  const router = useRouter();

  const [step, setStep] = useState<Step>(1);
  const [name, setName] = useState('');
  const [age, setAge] = useState(4);
  const [file, setFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsAccount, setNeedsAccount] = useState(false);
  const [phase, setPhase] = useState(0);
  const [childId, setChildId] = useState<string | null>(null);
  const [photoId, setPhotoId] = useState<string | null>(null);
  const [photoDeleted, setPhotoDeleted] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [adjusting, setAdjusting] = useState(false);
  const [adjusted, setAdjusted] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [showName, setShowName] = useState(true);
  const [shareHint, setShareHint] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const firstName = name.trim().split(/\s+/)[0] ?? '';

  // Al volver a la página, su personaje sigue ahí (solo la sesión que lo dibujó puede verlo).
  useEffect(() => {
    const saved = readCharacter();
    if (!saved) return;
    const mounted = { current: true };
    void (async () => {
      const auth = getFirebaseAuth();
      await auth.authStateReady();
      if (mounted.current && auth.currentUser) await restore(saved);
    })();
    return () => {
      mounted.current = false;
    };
  }, []);

  const photoUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(
    () => () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    },
    [photoUrl],
  );

  // La espera avanza sola: foto, dibujo y parecido (el pedido real tarda unos 30 segundos).
  useEffect(() => {
    if (step !== 2) return;
    const timers = [6_000, 20_000].map((ms, index) =>
      window.setTimeout(() => {
        setPhase(index + 1);
      }, ms),
    );
    return () => {
      timers.forEach((timer) => {
        window.clearTimeout(timer);
      });
    };
  }, [step]);

  function pick(list: FileList | null) {
    const chosen = list?.[0];
    setError(null);
    if (!chosen) return;
    if (!(PHOTO_RULES.allowedTypes as readonly string[]).includes(chosen.type)) {
      setError(t('errors.badType'));
      return;
    }
    if (chosen.size > PHOTO_RULES.maxBytes) {
      setError(t('errors.tooLarge'));
      return;
    }
    setFile(chosen);
  }

  function explain(cause: unknown) {
    if (cause instanceof ApiError && cause.code === 'account_required') {
      setNeedsAccount(true);
      setError(t('errors.account'));
    } else if (cause instanceof ApiError && cause.code === 'free_ip_limit') {
      setNeedsAccount(true);
      setError(t('errors.ipLimit'));
    } else if (cause instanceof ApiError && cause.code === 'ai_budget_exhausted') {
      setError(t('errors.busy'));
    } else {
      setError(t('errors.generic'));
    }
  }

  /** Vuelve a mostrar el personaje que este navegador ya dibujó (recargó o volvió más tarde). */
  async function restore(saved: SavedCharacter): Promise<boolean> {
    try {
      const drawing = await api('getChildDrawing', { params: { childId: saved.childId } });
      const url = drawing.shareImageUrl ?? drawing.candidateUrl ?? drawing.imageUrl;
      if (!url) return false;
      setName(saved.name);
      setAge(saved.age);
      setChildId(saved.childId);
      setPhotoId(saved.photoId);
      setImageUrl(url);
      setShareUrl(url);
      setConsent(true);
      setError(null);
      setNeedsAccount(false);
      setStep(3);
      return true;
    } catch {
      forgetCharacter();
      return false;
    }
  }

  /** Sesión: la de su cuenta o, sin cuenta, una anónima que después se pasa a la cuenta. */
  async function ensureSession() {
    const auth = getFirebaseAuth();
    await auth.authStateReady();
    if (!auth.currentUser) await signInAnonymously(auth);
    const user = auth.currentUser;
    if (!user) throw new Error('session');
    return user;
  }

  async function draw() {
    if (!file || !consent || !firstName) return;
    setError(null);
    setNeedsAccount(false);
    setPhase(0);
    setStep(2);
    try {
      const user = await ensureSession();
      let id = childId;
      if (!id) {
        const db = await getFirebaseDb();
        const ref = await addDoc(collection(db, COLLECTIONS.children), {
          ownerUid: user.uid,
          name: name.trim().slice(0, CHILD_LIMITS.nameMaxLength),
          age,
          pronouns: null,
          likes: [],
          petName: null,
          bestFriendName: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        id = ref.id;
        setChildId(id);
      }
      const photo = await uploadChildPhoto(id, file, locale);
      if (photo.status === 'rejected') {
        await api('deletePhoto', { params: { photoId: photo.id } }).catch(() => undefined);
        setError(
          photo.rejectionReasons.map((reason) => tReasons(reason as 'no_face')).join(' ') ||
            t('errors.generic'),
        );
        setFile(null);
        setStep(1);
        return;
      }
      setPhotoId(photo.id);
      const drawing = await api('generateChildDrawing', { params: { childId: id }, body: {} });
      setImageUrl(drawing.shareImageUrl ?? drawing.candidateUrl);
      setShareUrl(drawing.shareImageUrl ?? drawing.candidateUrl);
      rememberCharacter({ childId: id, name: firstName, age, photoId: photo.id });
      setStep(3);
    } catch (cause) {
      // Ya dibujó uno con este navegador: se lo mostramos en vez del aviso.
      const saved = readCharacter();
      if (
        cause instanceof ApiError &&
        cause.code === 'account_required' &&
        saved &&
        (await restore(saved))
      ) {
        return;
      }
      explain(cause);
      setStep(1);
    }
  }

  async function adjust() {
    if (!childId || !note.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const drawing = await api('generateChildDrawing', {
        params: { childId },
        body: { note: note.trim() },
      });
      setImageUrl(drawing.shareImageUrl ?? drawing.candidateUrl);
      setShareUrl(drawing.shareImageUrl ?? drawing.candidateUrl);
      setAdjusted(true);
      setAdjusting(false);
    } catch (cause) {
      explain(cause);
    } finally {
      setBusy(false);
    }
  }

  async function deletePhoto() {
    if (!photoId) return;
    setBusy(true);
    try {
      await api('deletePhoto', { params: { photoId } });
      setPhotoDeleted(true);
    } catch {
      setError(t('errors.generic'));
    } finally {
      setBusy(false);
    }
  }

  /** «Crear su cuento»: el dibujo pasa a ser el de su personaje y se sigue con el cuento. */
  async function toStory() {
    setBusy(true);
    if (childId) await api('acceptChildDrawing', { params: { childId } }).catch(() => undefined);
    if (signedIn && storyHref) window.location.assign(storyHref);
    else router.push(loginHref);
  }

  async function renderCard(): Promise<File> {
    if (!shareUrl) throw new Error('image');
    const art = await loadImage(shareUrl);
    await document.fonts.ready;
    const canvas = document.createElement('canvas');
    canvas.width = CHARACTER_CARD_SIZE.width;
    canvas.height = CHARACTER_CARD_SIZE.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas');
    drawCharacterCard(
      ctx,
      art,
      {
        name: showName ? firstName : null,
        tagline: t('card.tagline'),
        brand: t('card.brand'),
      },
      {
        display: cssFont('--font-story-serif', 'Georgia, serif'),
        body: cssFont('--font-ui', 'system-ui, sans-serif'),
      },
    );
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/png');
    });
    if (!blob) throw new Error('blob');
    return new File([blob], cardFileName(showName ? firstName : null), { type: 'image/png' });
  }

  async function share(mode: 'share' | 'download') {
    // En la compu el menú de compartir del sistema no trae WhatsApp: abrimos WhatsApp Web con el
    // mensaje y bajamos la imagen para adjuntarla. Se abre antes de esperar, así no lo bloquea el
    // navegador como ventana emergente.
    const phone = window.matchMedia('(pointer: coarse)').matches;
    if (mode === 'share' && !phone) {
      window.open(
        `https://wa.me/?text=${encodeURIComponent(t('card.message', { url: shareLink(locale) }))}`,
        '_blank',
        'noopener',
      );
      setShareHint(true);
    }
    setBusy(true);
    setError(null);
    try {
      const card = await renderCard();
      const canShare =
        mode === 'share' &&
        phone &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [card] });
      if (canShare) {
        await navigator
          .share({ files: [card], text: t('card.message', { url: shareLink(locale) }) })
          .catch(() => undefined);
      } else {
        download(card);
      }
    } catch {
      setError(t('errors.share'));
    } finally {
      setBusy(false);
    }
  }

  function restart() {
    setStep(1);
    setFile(null);
    setConsent(false);
    setError(null);
  }

  const storyHref = childId
    ? getPathname({
        locale,
        href: { pathname: '/new', query: { personaje: childId } },
      })
    : null;
  const loginHref = storyHref
    ? {
        pathname: '/login' as const,
        query: { next: storyHref },
      }
    : '/login';

  return (
    <section
      id={FREE_CHARACTER_ID}
      aria-labelledby={heading ? `${FREE_CHARACTER_ID}-title` : undefined}
      className={cn(
        'scroll-mt-20 py-12 lg:py-16',
        // En las landings va en una franja de color propia, para que no se mezcle con el hero.
        heading && 'border-y border-success/15 bg-mint',
        className,
      )}
    >
      <div className="container-page grid gap-8">
        {heading && (
          <header className="grid max-w-2xl gap-3">
            <p className="text-xs font-semibold tracking-[0.16em] text-primary uppercase">
              {t('kicker')}
            </p>
            <h2
              id={`${FREE_CHARACTER_ID}-title`}
              className="text-[clamp(2rem,4vw,3rem)] leading-[1.05]"
            >
              {t.rich('title', { hl: (chunks) => <em className="text-primary">{chunks}</em> })}
            </h2>
            <p className="text-lg text-muted-foreground">{t('lead')}</p>
          </header>
        )}

        {step >= 3 && imageUrl ? (
          // La revelación (mesa, 4 dic): un solo panel grande. Su personaje a la izquierda, con su
          // foto chiquita de «antes»; a la derecha, compartir y lo que sigue. Las tarjetas ya hechas
          // pasan a una línea de progreso arriba, para no dejar columnas vacías.
          <div className="grid gap-4">
            <ol
              aria-label={t('progress')}
              className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-semibold"
            >
              {(
                [
                  ['done', t('photo.title')],
                  ['done', t('drawing.summary')],
                  ['active', t('result.title')],
                  ['next', t('story.seqStory')],
                ] as const
              ).map(([state, label], index) => (
                <li key={label} className="flex items-center gap-3">
                  {index > 0 && (
                    <span aria-hidden="true" className="hidden h-px w-10 bg-border sm:block" />
                  )}
                  <span
                    aria-current={state === 'active' ? 'step' : undefined}
                    className={cn(
                      'inline-flex items-center gap-1.5',
                      state === 'done' && 'text-success',
                      state === 'active' && 'text-navy',
                      state === 'next' && 'text-muted-foreground',
                    )}
                  >
                    <span
                      className={cn(
                        'grid size-6 place-items-center rounded-full text-xs',
                        state === 'done' && 'bg-success text-white',
                        state === 'active' && 'bg-action text-action-foreground',
                        state === 'next' && 'border border-border bg-card',
                      )}
                    >
                      {state === 'done' ? (
                        <Check aria-hidden="true" className="size-3.5" />
                      ) : (
                        index + 1
                      )}
                    </span>
                    {label}
                  </span>
                </li>
              ))}
            </ol>

            <div className="grid overflow-hidden rounded-3xl border border-border bg-card shadow-card lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              {/* Su personaje, grande: es el momento mágico. */}
              <div className="relative grid place-items-center bg-background px-6 pt-6 pb-10 sm:px-10 lg:py-10">
                <figure className="w-full max-w-[15rem] overflow-hidden rounded-2xl border bg-card shadow-book sm:max-w-[19rem]">
                  {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada de la API */}
                  <img
                    src={imageUrl}
                    alt={t('result.alt', { name: firstName })}
                    className="aspect-[4/5] w-full object-cover object-top"
                  />
                  <figcaption className="flex items-center justify-between gap-2 bg-navy px-4 py-3 text-background">
                    <span className="font-display text-2xl font-semibold">
                      {showName ? firstName : ''}
                    </span>
                    <span className="text-xs">{t('result.band')}</span>
                  </figcaption>
                </figure>
                {photoUrl && !photoDeleted && (
                  <figure className="absolute top-3 left-3 grid justify-items-center gap-1 sm:top-5 sm:left-5">
                    {/* eslint-disable-next-line @next/next/no-img-element -- vista local (blob:) */}
                    <img
                      src={photoUrl}
                      alt=""
                      className="size-16 rounded-full border-4 border-card object-cover shadow-card sm:size-20"
                    />
                    <figcaption className="rounded-full bg-card px-2 text-xs font-semibold">
                      {t('story.seqPhoto')}
                    </figcaption>
                  </figure>
                )}
              </div>

              <div className="grid content-start gap-6 p-6 sm:p-8 lg:p-10">
                <header className="grid gap-2">
                  <h3 className="font-display text-[clamp(1.75rem,3vw,2.5rem)] leading-tight font-semibold">
                    {t('result.heading', { name: firstName })}
                  </h3>
                  <p className="text-muted-foreground">{t('result.yours')}</p>
                </header>

                <div className="grid gap-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Button
                      type="button"
                      size="lg"
                      className="w-full bg-[#1a7f45] hover:bg-[#166c3b]"
                      onClick={() => void share('share')}
                      disabled={busy}
                      data-track="free_character_share"
                    >
                      <MessageCircle aria-hidden="true" />
                      {t('result.whatsapp')}
                    </Button>
                    <Button
                      type="button"
                      size="lg"
                      variant="outline"
                      className="w-full"
                      onClick={() => void share('download')}
                      disabled={busy}
                      data-track="free_character_download"
                    >
                      <Download aria-hidden="true" />
                      {t('result.download')}
                    </Button>
                  </div>
                  {shareHint && (
                    <p role="status" className="rounded-lg bg-mint p-2.5 text-sm leading-snug">
                      {t('result.desktopHint')}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        className="size-4 accent-[var(--navy)]"
                        checked={showName}
                        onChange={(event) => {
                          setShowName(event.target.checked);
                        }}
                      />
                      {t('result.showName')}
                    </label>
                    <span className="inline-flex flex-wrap items-center gap-x-2 text-success">
                      <Check aria-hidden="true" className="size-4" />
                      {photoDeleted ? t('result.photoDeleted') : t('result.photoExpires')}
                      {!photoDeleted && photoId && (
                        <button
                          type="button"
                          className="font-semibold text-primary underline-offset-4 hover:underline"
                          onClick={() => void deletePhoto()}
                          disabled={busy}
                        >
                          {t('result.deleteNow')}
                        </button>
                      )}
                    </span>
                  </div>
                  {!adjusted &&
                    (adjusting ? (
                      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                        <label className="grid gap-1 text-sm font-semibold">
                          {t('result.adjustLabel')}
                          <input
                            className={field}
                            value={note}
                            maxLength={120}
                            placeholder={t('result.adjustPlaceholder')}
                            onChange={(event) => {
                              setNote(event.target.value);
                            }}
                          />
                        </label>
                        <Button
                          type="button"
                          variant="outline"
                          className="h-11"
                          onClick={() => void adjust()}
                          disabled={busy || !note.trim()}
                        >
                          {busy && <Loader2 aria-hidden="true" className="animate-spin" />}
                          {t('result.adjustSend')}
                        </Button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="justify-self-start text-sm font-semibold text-primary underline-offset-4 hover:underline"
                        onClick={() => {
                          setAdjusting(true);
                        }}
                      >
                        {t('result.adjust')}
                      </button>
                    ))}
                  {error && (
                    <p role="alert" className="text-sm text-destructive">
                      {error}
                    </p>
                  )}
                </div>

                {/* Lo que sigue: su cuento, con su personaje ya adentro. */}
                <div className="grid gap-4 rounded-2xl bg-mint p-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
                  <span className="hidden size-14 place-items-center rounded-2xl border-[1.5px] border-dashed border-primary/50 bg-card text-primary sm:grid">
                    <BookOpen aria-hidden="true" className="size-7" />
                  </span>
                  <div className="grid gap-1">
                    <p className="font-display text-xl font-semibold">{t('story.next')}</p>
                    <p className="text-sm leading-relaxed">
                      {t('story.login')}{' '}
                      {t('story.saved', { name: firstName || t('story.yourChild') })}{' '}
                      <span className="text-muted-foreground">{t('story.price')}</span>
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="lg"
                    className="h-auto min-h-11 w-full py-2.5 whitespace-normal sm:col-span-2"
                    onClick={() => void toStory()}
                    disabled={busy}
                    data-track={signedIn ? 'free_character_story' : 'free_character_login'}
                  >
                    {signedIn ? t('story.continue', { name: firstName }) : t('story.enter')}
                    <ArrowRight aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          // Pasos 1 y 2: la tarjeta activa se lleva el ancho.
          <ol className={cn('grid items-stretch gap-4 lg:gap-5', STEP_COLUMNS[step])}>
            {/* 1 · Su foto, con el permiso ahí mismo. */}
            <StepCard
              number={1}
              step={step}
              title={t('photo.title')}
              locked={t('photo.title')}
              summary={
                <div className="grid content-start gap-3">
                  {photoUrl && (
                    // eslint-disable-next-line @next/next/no-img-element -- vista local (blob:)
                    <img
                      src={photoUrl}
                      alt=""
                      className="aspect-square w-full rounded-xl object-cover"
                    />
                  )}
                  <div className="grid text-sm">
                    <span className="font-semibold">
                      {t('photo.summary', { name: firstName, age })}
                    </span>
                    <span className="text-success">{t('photo.consentGiven')}</span>
                  </div>
                </div>
              }
            >
              <div className="grid grid-cols-[1fr_5.5rem] gap-2">
                <label className="grid gap-1 text-sm font-semibold">
                  {t('photo.name')}
                  <input
                    className={field}
                    value={name}
                    maxLength={CHILD_LIMITS.nameMaxLength}
                    autoComplete="off"
                    onChange={(event) => {
                      setName(event.target.value);
                    }}
                    disabled={step !== 1}
                  />
                </label>
                <label className="grid gap-1 text-sm font-semibold">
                  {t('photo.age')}
                  <select
                    className={field}
                    value={age}
                    onChange={(event) => {
                      setAge(Number(event.target.value));
                    }}
                    disabled={step !== 1}
                  >
                    {AGES.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <input
                ref={input}
                type="file"
                accept={PHOTO_RULES.allowedTypes.join(',')}
                className="sr-only"
                aria-label={t('photo.choose')}
                onChange={(event) => {
                  pick(event.target.files);
                  event.target.value = '';
                }}
              />
              {photoUrl ? (
                <div className="flex items-center gap-3 rounded-xl border bg-card p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element -- vista local (blob:) */}
                  <img src={photoUrl} alt="" className="size-14 rounded-lg object-cover" />
                  <div className="grid gap-0.5 text-sm">
                    <span className="font-medium text-success">{t('photo.onlyAi')}</span>
                    {step === 1 && (
                      <button
                        type="button"
                        className="justify-self-start font-semibold text-primary underline-offset-4 hover:underline"
                        onClick={() => input.current?.click()}
                      >
                        {t('photo.change')}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => input.current?.click()}
                  disabled={step !== 1}
                  className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-xl border-[1.5px] border-dashed border-[#b7bcc8] bg-card p-3 text-sm font-semibold text-navy hover:border-primary"
                >
                  <ImagePlus aria-hidden="true" className="size-6 text-primary" />
                  {t('photo.choose')}
                  <span className="font-normal text-muted-foreground">{t('photo.hint')}</span>
                </button>
              )}
              {file && (
                <label className="flex items-start gap-2 rounded-xl bg-muted p-3 text-sm leading-snug">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-5 shrink-0 accent-[var(--navy)]"
                    checked={consent}
                    onChange={(event) => {
                      setConsent(event.target.checked);
                    }}
                    disabled={step !== 1}
                  />
                  <span>
                    {t('photo.consent')}{' '}
                    <Link
                      href={{
                        pathname: '/legal/[document]',
                        params: { document: LEGAL_SLUGS[locale].privacy },
                      }}
                      className="font-semibold text-primary"
                    >
                      {t('photo.consentMore')}
                    </Link>
                  </span>
                </label>
              )}
              {step === 1 && error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <Actions show={step === 1}>
                <Button
                  type="button"
                  size="lg"
                  className="w-full"
                  disabled={!file || !consent || !firstName}
                  onClick={() => void draw()}
                  data-track="free_character_draw"
                >
                  <Sparkles aria-hidden="true" />
                  {firstName ? t('photo.draw', { name: firstName }) : t('photo.drawNoName')}
                </Button>
              </Actions>
            </StepCard>

            {/* 2 · Creando su personaje. */}
            <StepCard
              number={2}
              step={step}
              title={t('drawing.title')}
              locked={t('drawing.locked')}
              summary={
                <div className="grid content-start gap-3">
                  <div className="grid aspect-square w-full place-items-center rounded-xl bg-mint">
                    <Check aria-hidden="true" className="size-12 text-success" />
                  </div>
                  <p className="text-sm font-semibold text-success">{t('drawing.summary')}</p>
                </div>
              }
            >
              <div className="grid h-36 place-items-center rounded-xl bg-muted">
                {step === 2 ? (
                  <Loader2 aria-hidden="true" className="size-10 animate-spin text-primary" />
                ) : (
                  <Sparkles aria-hidden="true" className="size-10 text-primary" />
                )}
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-border" aria-hidden="true">
                <div
                  className="h-full rounded-full bg-action transition-[width] duration-700"
                  style={{ width: `${String(step < 2 ? 0 : step > 2 ? 100 : 20 + phase * 30)}%` }}
                />
              </div>
              <ul className="grid gap-1.5 text-sm" aria-live="polite">
                {DRAWING_PHASES.map((key, index) => {
                  const done = step > 2 || (step === 2 && phase > index);
                  return (
                    <li
                      key={key}
                      className={cn(
                        'flex items-center gap-2',
                        done ? 'text-success' : 'text-muted-foreground',
                      )}
                    >
                      {done ? (
                        <Check aria-hidden="true" className="size-4" />
                      ) : (
                        <span aria-hidden="true" className="size-4 rounded-full border" />
                      )}
                      {t(`drawing.${key}`)}
                    </li>
                  );
                })}
              </ul>
              <Actions show={step === 2}>
                <p className="text-sm text-muted-foreground">{t('drawing.wait')}</p>
              </Actions>
            </StepCard>

            {/* 3 · Su personaje: mientras tanto, una silueta con la franja de StoryNido. */}
            <StepCard number={3} step={step} title={t('result.title')} locked={t('result.locked')}>
              <figure className="overflow-hidden rounded-xl border bg-card">
                <div className="aspect-[4/5] w-full bg-muted blur-sm" aria-hidden="true" />
                <figcaption className="flex items-center justify-between gap-2 bg-navy px-3 py-2 text-background">
                  <span className="font-display text-lg font-semibold">{t('result.mystery')}</span>
                  <span className="text-xs">{t('result.band')}</span>
                </figcaption>
              </figure>
            </StepCard>

            {/* 4 · Su libro: pide cuenta. La foto del libro va nítida aunque el paso esté cerrado: es
                lo que deja claro que el personaje es para un libro (mesa, 5 dic). */}
            <StepCard
              number={4}
              step={step}
              title={t('story.title')}
              locked={t('story.locked')}
              peek
            >
              <figure className="overflow-hidden rounded-xl">
                {/* eslint-disable-next-line @next/next/no-img-element -- imagen estática de la marca */}
                <img
                  src="/brand/hero-libro.webp"
                  alt=""
                  className="aspect-[16/10] w-full object-cover"
                />
              </figure>
              <p className="text-sm leading-relaxed">
                <strong>{t('story.login')}</strong>{' '}
                {t('story.saved', { name: firstName || t('story.yourChild') })}
              </p>
              <p className="text-sm text-muted-foreground">{t('story.price')}</p>
            </StepCard>
          </ol>
        )}

        {needsAccount && step === 1 && (
          <p className="text-sm">
            <Link href={loginHref} className="font-semibold text-primary">
              {t('story.enter')}
            </Link>{' '}
            ·{' '}
            <button type="button" className="text-muted-foreground" onClick={restart}>
              {t('restart')}
            </button>
          </p>
        )}
      </div>
    </section>
  );
}

/** Una tarjeta del recorrido: la activa completa, las hechas con su tilde, las que siguen opacas. */
function StepCard({
  number,
  step,
  title,
  locked,
  summary,
  peek = false,
  children,
}: {
  number: Step;
  step: Step;
  title: string;
  /** Lo que dice el candado mientras no se abre. */
  locked: string;
  /** Lo que queda a la vista cuando el paso ya está hecho (en lugar de todo el contenido). */
  summary?: ReactNode;
  /** En el celular, el paso cerrado igual muestra su contenido (el 4: la foto del libro). */
  peek?: boolean;
  children: ReactNode;
}) {
  const t = useTranslations('FreeCharacter');
  const done = number < step;
  const active = number === step;
  const waiting = number > step;
  return (
    <li
      aria-current={active ? 'step' : undefined}
      className={cn(
        'flex min-w-0 flex-col gap-3 rounded-2xl bg-card p-5',
        active && 'border-2 border-action shadow-[0_8px_24px_rgb(38_50_74/0.10)]',
        done && 'border border-success/40',
        waiting && 'pointer-events-none border border-dashed border-border',
      )}
    >
      <div className="flex items-start gap-2.5">
        <span
          className={cn(
            'grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold',
            done && 'bg-success text-white',
            active && 'bg-action text-action-foreground',
            waiting && 'bg-muted text-muted-foreground',
          )}
        >
          {done ? <Check aria-hidden="true" className="size-4" /> : number}
        </span>
        <h3 className="font-display text-xl font-semibold">{title}</h3>
      </div>
      {done && summary ? (
        summary
      ) : (
        <>
          {waiting && <p className="sr-only">{t('lockedLabel', { step: locked })}</p>}
          {/* Solo el contenido se apaga (inerte): el título y el candado se leen con buen contraste. */}
          <div
            className={cn(
              'flex flex-1 flex-col gap-3 transition-[opacity,filter] duration-300',
              waiting && 'opacity-50 grayscale select-none',
              // Orden de la home (mesa, 6 dic): en el celular los pasos que todavía no se abren
              // quedan en una línea (número, título y candado). Sus cajas vacías ocupaban más de
              // una pantalla y alejaban «¿Para quién es?». En escritorio van en columnas, igual.
              waiting && !peek && 'max-lg:hidden',
            )}
            inert={waiting}
          >
            {children}
          </div>
          {waiting && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Lock aria-hidden="true" className="size-4" />
              {t(`unlock.${String(number) as '2' | '3' | '4'}`)}
            </p>
          )}
        </>
      )}
    </li>
  );
}

/** Los botones de cada tarjeta, siempre al pie y a la misma altura. */
function Actions({ show, children }: { show: boolean; children: ReactNode }) {
  if (!show) return null;
  // minmax(0,1fr) + texto que puede bajar de línea: un botón largo nunca se sale de la tarjeta.
  return (
    <div className="mt-auto grid grid-cols-[minmax(0,1fr)] gap-2 pt-2 [&_a]:h-auto [&_a]:min-h-11 [&_a]:py-2.5 [&_a]:whitespace-normal [&_button]:h-auto [&_button]:min-h-11 [&_button]:py-2.5 [&_button]:whitespace-normal">
      {children}
    </div>
  );
}

function shareLink(locale: string): string {
  const origin = typeof window === 'undefined' ? 'https://storynido.com' : window.location.origin;
  const path = getPathname({ locale, href: '/free-character' });
  return `${origin}${path}?utm_source=whatsapp&utm_medium=share&utm_campaign=personaje`;
}

/** La familia de letra de una variable de fuente (para dibujar en el canvas). */
function cssFont(variable: string, fallback: string): string {
  const probe = document.createElement('span');
  probe.style.fontFamily = `var(${variable}), ${fallback}`;
  document.body.appendChild(probe);
  const family = getComputedStyle(probe).fontFamily || fallback;
  probe.remove();
  return family;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    // El bucket de ilustraciones tiene CORS para la web: sin esto el canvas no se puede exportar.
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      resolve(image);
    };
    image.onerror = () => {
      reject(new Error('image'));
    };
    image.src = src;
  });
}

function download(file: File) {
  const href = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = href;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => {
    URL.revokeObjectURL(href);
  }, 10_000);
}
