'use client';

import { ApiError, CHILD_LIMITS, COLLECTIONS, PHOTO_RULES, type Locale } from '@storynido/shared';
import { signInAnonymously, signOut } from 'firebase/auth';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import {
  ArrowRight,
  BookOpen,
  Check,
  Download,
  Image as ImageIcon,
  ImagePlus,
  Link2,
  Loader2,
  MessageCircle,
  Share2,
  Sparkles,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import { useAuth } from '@/components/auth/auth-provider';
import { Button } from '@/components/ui/button';
import { Link, getPathname, useRouter } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { uploadChildPhoto } from '@/lib/child-photos';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase/client';
import { LEGAL_SLUGS } from '@/lib/legal';
import {
  canShareFile,
  canShareFiles,
  copyImage,
  copyText,
  downloadFile,
  isTouchDevice,
  openWhatsApp,
  pasteShortcut,
  whatsAppUrl,
} from '@/lib/share-image';
import {
  SHARE_TARGETS,
  shareUrl,
  shortLinkLabel,
  type ShareChannel,
  type SharePiece,
} from '@/lib/share-links';
import { cn } from '@/lib/utils';

import { CHARACTER_CARD_SIZE, cardFileName, drawCharacterCard } from './character-card';
import {
  REYES_MESSAGES,
  drawReyesCard,
  inReyesSeason,
  reyesFileName,
  type ReyesMessage,
} from './reyes-card';

export const FREE_CHARACTER_ID = 'personaje-gratis';

/** Lo que este navegador recuerda del personaje gratis, para mostrarlo otra vez. */
interface SavedCharacter {
  childId: string;
  name: string;
  age: number;
  photoId: string | null;
  /** Cuándo se dibujó (ms): pasado un día se olvida, como la foto. */
  savedAt: number;
}

const SAVED_KEY = 'storynido.freeCharacter';
/** Lo que se recuerda el personaje en este navegador: lo mismo que dura la foto. */
const SAVED_TTL_MS = 24 * 60 * 60 * 1000;

function readCharacter(): SavedCharacter | null {
  try {
    const raw = window.localStorage.getItem(SAVED_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<SavedCharacter>;
    // Viejo (o de antes de guardar la fecha): se olvida y la página arranca de cero.
    if (typeof value.savedAt !== 'number' || Date.now() - value.savedAt > SAVED_TTL_MS) {
      window.localStorage.removeItem(SAVED_KEY);
      return null;
    }
    return typeof value.childId === 'string' && typeof value.name === 'string'
      ? {
          childId: value.childId,
          name: value.name,
          age: typeof value.age === 'number' ? value.age : 4,
          photoId: typeof value.photoId === 'string' ? value.photoId : null,
          savedAt: value.savedAt,
        }
      : null;
  } catch {
    return null;
  }
}

function rememberCharacter(value: Omit<SavedCharacter, 'savedAt'>) {
  try {
    window.localStorage.setItem(SAVED_KEY, JSON.stringify({ ...value, savedAt: Date.now() }));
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
  const [shareHint, setShareHint] = useState<
    'paste' | 'pasteBlocked' | 'download' | 'menuLink' | null
  >(null);
  const [copied, setCopied] = useState<'image' | 'link' | null>(null);
  // Solo en el navegador: en el servidor no hay pantalla ni menú de compartir.
  const touch = useSyncExternalStore(noSubscribe, isTouchDevice, () => false);
  const systemShare = useSyncExternalStore(
    noSubscribe,
    () => !isTouchDevice() && canShareFiles(),
    () => false,
  );
  // Carta de los Reyes (DECISIONS 403): en temporada (1 dic a 6 ene) o si se entró por
  // storynido.com/reyes, que además la deja elegida.
  const fromReyesLink = useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(window.location.search).get('carta') === 'reyes',
    () => false,
  );
  const reyesSeason = useSyncExternalStore(
    noSubscribe,
    () => inReyesSeason(new Date()),
    () => false,
  );
  const reyesOffered = fromReyesLink || reyesSeason;
  const [cardChoice, setCardChoice] = useState<SharePiece | null>(null);
  const cardKind: 'character' | 'reyes' =
    (cardChoice ?? (fromReyesLink ? 'reyes' : 'character')) === 'reyes' && reyesOffered
      ? 'reyes'
      : 'character';
  const [reyesMessage, setReyesMessage] = useState<ReyesMessage>('curious');
  const [reyesPreview, setReyesPreview] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const consentInput = useRef<HTMLInputElement>(null);
  const firstName = name.trim().split(/\s+/)[0] ?? '';

  // Al volver a la página arranca de cero; si dibujó uno hace menos de un día, un link chico
  // («Ver a Ignacio otra vez») lo vuelve a mostrar (solo la sesión que lo dibujó puede verlo).
  const [lastSaved, setLastSaved] = useState<SavedCharacter | null>(null);
  useEffect(() => {
    const saved = readCharacter();
    if (!saved) return;
    const mounted = { current: true };
    void getFirebaseAuth()
      .authStateReady()
      .then(() => {
        if (mounted.current) setLastSaved(saved);
      });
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

  /** «Verlo otra vez»: muestra el personaje que este navegador dibujó hace menos de un día. */
  async function restore(saved: SavedCharacter): Promise<boolean> {
    try {
      await getFirebaseAuth().authStateReady();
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
      // Ya dibujó uno sin cuenta y empieza otro: sesión nueva (el tope es uno por sesión).
      if (lastSaved && !childId) await leaveAnonymousSession();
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
      rememberCharacter({
        childId: id,
        name: firstName,
        age,
        photoId: photo.id,
      });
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

  /** «Dibujar»: si falta algo, lo dice y lleva ahí; si está todo, dibuja. */
  function start() {
    if (!firstName) {
      setError(t('photo.missingName'));
      nameInput.current?.focus();
      return;
    }
    if (!file) {
      setError(t('photo.missingPhoto'));
      input.current?.click();
      return;
    }
    if (!consent) {
      setError(t('photo.missingConsent'));
      consentInput.current?.focus();
      return;
    }
    void draw();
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
    const fonts = {
      display: cssFont('--font-story-serif', 'Georgia, serif'),
      body: cssFont('--font-ui', 'system-ui, sans-serif'),
    };
    const shownName = showName ? firstName : null;
    if (cardKind === 'reyes') {
      drawReyesCard(
        ctx,
        art,
        {
          title: t('reyes.title'),
          greeting: shownName
            ? t('reyes.greeting', { name: shownName })
            : t('reyes.greetingNoName'),
          body: t(`reyes.bodies.${reyesMessage}`),
          signature: t('reyes.signature'),
          brand: t('reyes.brand', { link: shortLinkLabel('reyes', locale) }),
        },
        fonts,
      );
    } else {
      drawCharacterCard(
        ctx,
        art,
        {
          name: shownName,
          tagline: t('card.tagline'),
          // Dirección corta medida: la imagen sola (bajada o reenviada) también trae gente de vuelta.
          brand: t('card.brand', { link: shortLinkLabel('character', locale) }),
        },
        fonts,
      );
    }
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/png');
    });
    if (!blob) throw new Error('blob');
    const fileName = cardKind === 'reyes' ? reyesFileName(shownName) : cardFileName(shownName);
    return new File([blob], fileName, { type: 'image/png' });
  }

  /** La tarjeta ya dibujada, por si se toca otra vez (copiar, compartir) sin cambiar nada. */
  const cardCache = useRef<{ key: string; card: Promise<File> } | null>(null);
  function card(): Promise<File> {
    const key = `${shareUrl ?? ''}|${showName ? firstName : ''}|${cardKind}|${reyesMessage}`;
    if (cardCache.current?.key !== key) {
      const promise = renderCard();
      promise.catch(() => {
        if (cardCache.current?.key === key) cardCache.current = null;
      });
      cardCache.current = { key, card: promise };
    }
    return cardCache.current.card;
  }

  // En la compu, la tarjeta se dibuja apenas aparece su personaje: copiarla al tocar es inmediato.
  useEffect(() => {
    if (step === 3 && shareUrl && !isTouchDevice()) void card().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, shareUrl, showName, firstName, cardKind, reyesMessage]);

  // La carta se ve antes de mandarla: es la misma imagen que se comparte.
  useEffect(() => {
    if (step < 3 || !shareUrl || cardKind !== 'reyes') return;
    let url: string | null = null;
    let live = true;
    void card()
      .then((file) => {
        if (!live) return;
        url = URL.createObjectURL(file);
        setReyesPreview(url);
      })
      .catch(() => undefined);
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, shareUrl, showName, firstName, cardKind, reyesMessage]);

  /** El mensaje que acompaña la imagen, con el enlace medido de la pieza que se manda. */
  function shareMessage(channel: ShareChannel): string {
    return cardKind === 'reyes'
      ? t('reyes.message', { url: shareLink(locale, channel, 'reyes') })
      : t('card.message', { url: shareLink(locale, channel, 'character') });
  }

  function flash(kind: 'image' | 'link') {
    setCopied(kind);
    window.setTimeout(() => {
      setCopied((current) => (current === kind ? null : current));
    }, 2500);
  }

  async function share(mode: 'share' | 'download' | 'system') {
    setError(null);
    const message = shareMessage(mode === 'share' && !isTouchDevice() ? 'whatsapp-web' : 'menu');
    // En la compu (DECISIONS 390): el menú del sistema no trae WhatsApp Web y un enlace de WhatsApp
    // no lleva imagen. Copiamos la tarjeta (dentro del clic) y abrimos WhatsApp Web con el mensaje:
    // se elige el chat y se pega. Si no se puede copiar, recién ahí la bajamos.
    if (mode === 'share' && !isTouchDevice()) {
      setBusy(true);
      const copiedImage = await copyImage(card());
      const opened = openWhatsApp(message);
      if (!copiedImage) {
        try {
          downloadFile(await card());
        } catch {
          setError(t('errors.share'));
        }
      }
      setShareHint(copiedImage ? (opened ? 'paste' : 'pasteBlocked') : 'download');
      setBusy(false);
      return;
    }
    setBusy(true);
    try {
      const file = await card();
      if ((mode === 'share' || mode === 'system') && canShareFile(file)) {
        // WhatsApp a veces deja caer el texto cuando recibe una imagen: el mensaje con el enlace
        // queda también copiado para pegarlo (sin esperar, para no perder el permiso del toque).
        void copyText(message).then((ok) => {
          if (ok) setShareHint('menuLink');
        });
        await navigator.share({ files: [file], text: message }).catch(() => undefined);
      } else {
        downloadFile(file);
      }
    } catch {
      setError(t('errors.share'));
    } finally {
      setBusy(false);
    }
  }

  async function copyCard() {
    setError(null);
    if (await copyImage(card())) flash('image');
    else setError(t('errors.copy'));
  }

  async function copyLink() {
    if (await copyText(shareMessage('enlace'))) flash('link');
  }

  function restart() {
    setStep(1);
    setShareHint(null);
    setFile(null);
    setConsent(false);
    setError(null);
  }

  /**
   * «Hacer otro personaje»: olvida el que este navegador recordaba y vuelve al paso 1. Sin cuenta,
   * cierra también la sesión anónima (el tope es un dibujo por sesión); el tope por IP sigue igual.
   * El personaje anterior no se borra del servidor: si entra con su cuenta desde esa sesión, se pierde.
   */
  /** Olvida el personaje guardado y, sin cuenta, cierra la sesión anónima que lo dibujó. */
  async function leaveAnonymousSession() {
    forgetCharacter();
    setLastSaved(null);
    try {
      const auth = getFirebaseAuth();
      await auth.authStateReady();
      if (auth.currentUser?.isAnonymous) await signOut(auth);
    } catch {
      // Si no se pudo cerrar la sesión, el próximo dibujo dirá que hace falta cuenta.
    }
  }

  async function startOver() {
    setBusy(true);
    await leaveAnonymousSession();
    setName('');
    setAge(4);
    setChildId(null);
    setPhotoId(null);
    setPhotoDeleted(false);
    setImageUrl(null);
    setShareUrl(null);
    setAdjusting(false);
    setAdjusted(false);
    setNote('');
    setNeedsAccount(false);
    setPhase(0);
    setBusy(false);
    restart();
    document.getElementById(FREE_CHARACTER_ID)?.scrollIntoView({ behavior: 'smooth' });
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

  const header = heading ? (
    <header className="grid max-w-2xl gap-3">
      <p className="text-xs font-semibold tracking-[0.16em] text-primary uppercase">
        {t('kicker')}
      </p>
      <h2 id={`${FREE_CHARACTER_ID}-title`} className="text-[clamp(2rem,4vw,3rem)] leading-[1.05]">
        {t.rich('title', { hl: (chunks) => <em className="text-primary">{chunks}</em> })}
      </h2>
      <p className="text-lg text-muted-foreground">{t('lead')}</p>
    </header>
  ) : null;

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
        {step >= 3 && imageUrl ? (
          <>
            {header}
            {/* La revelación (mesa, 4 dic): un solo panel grande. Su personaje a la izquierda, con su
                foto chiquita de «antes»; a la derecha, compartir y lo que sigue. */}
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
                  {cardKind === 'reyes' && reyesPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element -- vista local (blob:)
                    <img
                      src={reyesPreview}
                      alt={t('reyes.alt', { name: firstName })}
                      className="w-full max-w-[15rem] rounded-2xl border shadow-book sm:max-w-[19rem]"
                    />
                  ) : (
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
                  )}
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
                    {reyesOffered && (
                      <fieldset className="grid gap-2">
                        <legend className="text-sm font-semibold">{t('reyes.choose')}</legend>
                        <div className="mt-1 flex flex-wrap gap-2">
                          {(['character', 'reyes'] as const).map((kind) => (
                            <button
                              key={kind}
                              type="button"
                              aria-pressed={cardKind === kind}
                              onClick={() => {
                                setCardChoice(kind);
                              }}
                              className={cn(
                                'rounded-full border px-4 py-2 text-sm font-semibold transition-colors',
                                cardKind === kind
                                  ? 'border-navy bg-navy text-white'
                                  : 'border-border bg-card hover:border-navy/40',
                              )}
                            >
                              {t(`reyes.kinds.${kind}`)}
                            </button>
                          ))}
                        </div>
                        {cardKind === 'reyes' && (
                          <div className="flex flex-wrap gap-2">
                            {REYES_MESSAGES.map((option) => (
                              <button
                                key={option}
                                type="button"
                                aria-pressed={reyesMessage === option}
                                onClick={() => {
                                  setReyesMessage(option);
                                }}
                                className={cn(
                                  'rounded-full border px-3 py-1.5 text-sm transition-colors',
                                  reyesMessage === option
                                    ? 'border-primary bg-primary/10 font-semibold text-primary'
                                    : 'border-border bg-card hover:border-primary/40',
                                )}
                              >
                                {t(`reyes.short.${option}`)}
                              </button>
                            ))}
                          </div>
                        )}
                      </fieldset>
                    )}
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
                        {shareHint === 'paste' &&
                          t('result.desktopPaste', { keys: pasteShortcut() })}
                        {shareHint === 'pasteBlocked' && (
                          <>
                            {t('result.desktopPasteBlocked', { keys: pasteShortcut() })}{' '}
                            <a
                              href={whatsAppUrl(shareMessage('whatsapp-web'))}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold underline underline-offset-4"
                            >
                              {t('result.openWhatsApp')}
                            </a>
                          </>
                        )}
                        {shareHint === 'download' && t('result.desktopHint')}
                        {shareHint === 'menuLink' && t('result.menuLink')}
                      </p>
                    )}
                    {!touch && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                        <span className="text-muted-foreground">{t('result.moreWays')}</span>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline"
                          onClick={() => void copyCard()}
                          disabled={busy}
                          data-track="free_character_copy_image"
                        >
                          {copied === 'image' ? (
                            <Check aria-hidden="true" className="size-4" />
                          ) : (
                            <ImageIcon aria-hidden="true" className="size-4" />
                          )}
                          {copied === 'image' ? t('result.imageCopied') : t('result.copyImage')}
                        </button>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline"
                          onClick={() => void copyLink()}
                          data-track="free_character_copy_link"
                        >
                          {copied === 'link' ? (
                            <Check aria-hidden="true" className="size-4" />
                          ) : (
                            <Link2 aria-hidden="true" className="size-4" />
                          )}
                          {copied === 'link' ? t('result.linkCopied') : t('result.copyLink')}
                        </button>
                        {systemShare && (
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline"
                            onClick={() => void share('system')}
                            disabled={busy}
                            data-track="free_character_share_system"
                          >
                            <Share2 aria-hidden="true" className="size-4" />
                            {t('result.otherApps')}
                          </button>
                        )}
                      </div>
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
                      {!photoDeleted && (
                        <span className="inline-flex flex-wrap items-center gap-x-2 text-success">
                          <Check aria-hidden="true" className="size-4" />
                          {t('result.photoExpires')}
                          {photoId && (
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
                      )}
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
                    <button
                      type="button"
                      className="justify-self-start text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
                      onClick={() => void startOver()}
                      disabled={busy}
                    >
                      {t('result.another')}
                    </button>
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
          </>
        ) : (
          // Pasos 1 y 2 (mesa, 7 dic): «antes y después». A la izquierda el formulario; a la derecha
          // un ejemplo (foto → personaje → página del libro) que, mientras dibuja, muestra su foto.
          // Nada de tarjetas vacías: el visitante ve el resultado antes de subir la foto.
          <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-14">
            <div className="grid gap-5">
              {header}
              <ExampleStrip photoUrl={step === 2 ? photoUrl : null} drawing={step === 2} />
              <ol className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-semibold max-lg:hidden">
                {(['photo', 'draw', 'book'] as const).map((key, index) => (
                  <li key={key} className="flex items-center gap-3">
                    {index > 0 && (
                      <ArrowRight aria-hidden="true" className="size-4 text-muted-foreground" />
                    )}
                    <span className="inline-flex items-center gap-2">
                      <span
                        className={cn(
                          'grid size-6 place-items-center rounded-full text-xs text-white',
                          index < step ? 'bg-action' : 'bg-navy',
                        )}
                      >
                        {index + 1 < step ? (
                          <Check aria-hidden="true" className="size-3.5" />
                        ) : (
                          index + 1
                        )}
                      </span>
                      {t(`steps.${key}`)}
                    </span>
                  </li>
                ))}
              </ol>

              <div className="grid gap-3.5 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
                <div className="grid grid-cols-[1fr_5.5rem] gap-2.5">
                  <label className="grid gap-1 text-sm font-semibold">
                    {t('photo.name')}
                    <input
                      ref={nameInput}
                      className={field}
                      value={name}
                      maxLength={CHILD_LIMITS.nameMaxLength}
                      autoComplete="off"
                      placeholder={t('photo.namePlaceholder')}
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
                    className="flex items-center gap-3 rounded-xl border-[1.5px] border-dashed border-[#b7bcc8] bg-card p-3.5 text-left text-sm hover:border-primary"
                  >
                    <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-action/10 text-action">
                      <ImagePlus aria-hidden="true" className="size-6" />
                    </span>
                    <span className="grid gap-0.5">
                      <span className="font-semibold text-navy">{t('photo.choose')}</span>
                      <span className="text-muted-foreground">{t('photo.hint')}</span>
                    </span>
                  </button>
                )}
                {file && (
                  <label className="flex items-start gap-2 rounded-xl bg-muted p-3 text-sm leading-snug">
                    <input
                      ref={consentInput}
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
                {step === 1 ? (
                  // El botón siempre se ve activo (Sebas, 7 dic: el durazno parecía apagado). Si
                  // falta algo, lo dice y lleva a lo que falta.
                  <Button
                    type="button"
                    size="lg"
                    className="h-auto min-h-12 w-full py-2.5 whitespace-normal"
                    onClick={start}
                    data-track="free_character_draw"
                  >
                    <Sparkles aria-hidden="true" />
                    {firstName ? t('photo.draw', { name: firstName }) : t('photo.drawNoName')}
                  </Button>
                ) : (
                  <div className="grid gap-2.5" aria-live="polite">
                    <div className="h-2 overflow-hidden rounded-full bg-border" aria-hidden="true">
                      <div
                        className="h-full rounded-full bg-action transition-[width] duration-700"
                        style={{ width: `${String(20 + phase * 30)}%` }}
                      />
                    </div>
                    <ul className="grid gap-1 text-sm">
                      {DRAWING_PHASES.map((key, index) => {
                        const done = phase > index;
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
                            ) : phase === index ? (
                              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                            ) : (
                              <span aria-hidden="true" className="size-4 rounded-full border" />
                            )}
                            {t(`drawing.${key}`)}
                          </li>
                        );
                      })}
                    </ul>
                    <p className="text-sm text-muted-foreground">{t('drawing.wait')}</p>
                  </div>
                )}
                <p className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-semibold text-success">
                  <span className="inline-flex items-center gap-1">
                    <Check aria-hidden="true" className="size-3.5" />
                    {t('photo.private')}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Check aria-hidden="true" className="size-3.5" />
                    {t('photo.expires')}
                  </span>
                </p>
              </div>
            </div>

            <ExampleCollage
              photoUrl={step === 2 ? photoUrl : null}
              caption={
                step === 2 && firstName ? t('photo.summary', { name: firstName, age }) : null
              }
              drawing={step === 2 ? firstName || t('story.yourChild') : null}
            />
          </div>
        )}

        {lastSaved && step === 1 && !needsAccount && (
          <p className="text-sm text-muted-foreground">
            {t('lastCharacter', { name: lastSaved.name })}{' '}
            <button
              type="button"
              className="font-semibold text-primary underline-offset-4 hover:underline"
              onClick={() => {
                void restore(lastSaved).then((shown) => {
                  if (!shown) setLastSaved(null);
                });
              }}
            >
              {t('seeAgain', { name: lastSaved.name })}
            </button>
          </p>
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

/** El ejemplo de siempre (un chico inventado con IA, no un cliente): foto, personaje y página. */
const EXAMPLE = {
  photo: '/images/secciones/foto-real.webp',
  character: '/images/secciones/personaje.webp',
  page: '/images/secciones/pagina-cohete.webp',
} as const;

/**
 * Escritorio: la foto como polaroid, el personaje grande y la página del libro encima. Mientras
 * dibuja, la polaroid pasa a ser su foto y el personaje del ejemplo se tapa con «Dibujando a…».
 */
function ExampleCollage({
  photoUrl,
  caption,
  drawing,
}: {
  photoUrl: string | null;
  caption: string | null;
  /** Nombre del chico mientras se dibuja; null antes de empezar. */
  drawing: string | null;
}) {
  const t = useTranslations('FreeCharacter.example');
  return (
    <figure
      className="relative mx-auto hidden aspect-[1.02] w-full max-w-[34rem] lg:block"
      aria-label={t('alt')}
    >
      <div className="absolute top-0 right-[6%] h-[75%] w-[62%] overflow-hidden rounded-3xl bg-[#fbf6ec] shadow-card">
        {/* eslint-disable-next-line @next/next/no-img-element -- imagen estática de la marca */}
        <img
          src={EXAMPLE.character}
          alt=""
          className={cn(
            'size-full object-cover transition-[filter] duration-500',
            drawing && 'blur-md',
          )}
        />
        {drawing ? (
          <span className="absolute inset-0 grid place-content-center justify-items-center gap-2 bg-background/40 font-display text-xl font-semibold text-navy">
            <Loader2 aria-hidden="true" className="size-9 animate-spin text-action" />
            {t('drawing', { name: drawing })}
          </span>
        ) : (
          <span className="absolute top-3 left-3 rounded-full bg-card px-2.5 py-1 text-xs font-bold text-navy shadow-card">
            {t('label')}
          </span>
        )}
      </div>
      <div className="absolute top-[14%] left-0 z-10 w-[36%] -rotate-[5deg] rounded-sm bg-card p-2 pb-8 shadow-book">
        {/* eslint-disable-next-line @next/next/no-img-element -- foto local (blob:) o del ejemplo */}
        <img src={photoUrl ?? EXAMPLE.photo} alt="" className="aspect-square w-full object-cover" />
        <span className="absolute inset-x-0 bottom-2 text-center text-sm text-muted-foreground">
          {caption ?? t('caption')}
        </span>
      </div>
      <span className="absolute top-[60%] left-[3%] font-display text-lg text-primary italic">
        {t('time')} →
      </span>
      <div
        className={cn(
          'absolute right-0 bottom-0 z-10 w-[56%] overflow-hidden rounded-xl border-[6px] border-card shadow-book transition-opacity duration-500',
          drawing && 'opacity-60',
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- imagen estática de la marca */}
        <img src={EXAMPLE.page} alt="" className="aspect-[4/3] w-full object-cover" />
      </div>
      <figcaption className="absolute bottom-[10%] left-[2%] max-w-[38%] font-display text-lg text-primary italic">
        {t('book')}
      </figcaption>
    </figure>
  );
}

/** Celular: el mismo ejemplo en una tira de tres, arriba del formulario. */
function ExampleStrip({ photoUrl, drawing }: { photoUrl: string | null; drawing: boolean }) {
  const t = useTranslations('FreeCharacter.example');
  const items = [
    { key: 'photo', src: photoUrl ?? EXAMPLE.photo, label: t('photo') },
    { key: 'character', src: EXAMPLE.character, label: t('character') },
    { key: 'page', src: EXAMPLE.page, label: t('page') },
  ] as const;
  return (
    <figure className="grid gap-2 lg:hidden" aria-label={t('alt')}>
      {!drawing && <figcaption className="text-sm text-muted-foreground">{t('mobile')}</figcaption>}
      <div className="grid grid-cols-[1fr_1.25fr_1fr] items-end gap-2">
        {items.map((item) => (
          <div key={item.key} className="grid gap-1 text-center text-xs text-muted-foreground">
            <div className="relative overflow-hidden rounded-xl bg-[#fbf6ec] shadow-card">
              {/* eslint-disable-next-line @next/next/no-img-element -- imagen estática o foto local */}
              <img
                src={item.src}
                alt=""
                className={cn(
                  'aspect-square w-full object-cover',
                  drawing && item.key !== 'photo' && 'blur-sm',
                )}
              />
              {drawing && item.key === 'character' && (
                <span className="absolute inset-0 grid place-items-center bg-background/40">
                  <Loader2 aria-hidden="true" className="size-7 animate-spin text-action" />
                </span>
              )}
            </div>
            {item.label}
          </div>
        ))}
      </div>
    </figure>
  );
}

function noSubscribe(): () => void {
  return () => undefined;
}

/** El enlace medido del mensaje (DECISIONS 391): UTM de la campaña y por dónde salió. */
function shareLink(locale: string, channel: ShareChannel, piece: SharePiece): string {
  const origin = typeof window === 'undefined' ? 'https://storynido.com' : window.location.origin;
  return shareUrl(piece, getPathname({ locale, href: SHARE_TARGETS[piece] }), channel, origin);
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
