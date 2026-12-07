'use client';

import { Download, MessageCircle } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';

import {
  BIRTHDAY_BOOK_CHOICES,
  EMPTY_BIRTHDAY,
  formatEventTime,
  invitationCopy,
  type BirthdayBookChoice,
  type Locale,
} from '@storynido/shared';

import { ShareButton } from '@/components/share-button';
import { Button } from '@/components/ui/button';
import { getPathname } from '@/i18n/navigation';
import { getFirebaseDb } from '@/lib/firebase/client';
import { updateBook } from '@/lib/firebase/drafts';
import { formatPrice } from '@/lib/format';
import {
  canShareFile,
  copyImage,
  copyText,
  downloadFile,
  isTouchDevice,
  openWhatsApp,
  pasteShortcut,
  whatsAppUrl,
} from '@/lib/share-image';
import { SHARE_TARGETS, shareUrl, shortLinkLabel, type ShareChannel } from '@/lib/share-links';
import { cn } from '@/lib/utils';

import { drawFreeInvitation, FREE_INVITATION_SIZE } from './free-invitation';
import { OptionCard } from './option-card';
import type { PriceHint, WizardData } from './types';

/**
 * La invitación armada con el personaje aprobado y los datos de la fiesta. Es solo código: no
 * genera ninguna imagen, y el PDF final usa los mismos textos.
 */
export function InvitationPreview({
  book,
  childName,
  imageUrl,
  brand = false,
  fill = false,
  actions,
}: {
  book: WizardData['book'];
  childName: string;
  imageUrl: string | null;
  /** Muestra la franja de StoryNido de la invitación gratis. */
  brand?: boolean;
  /** En escritorio, el dibujo crece hasta llenar el alto de la columna (DECISIONS 370). */
  fill?: boolean;
  /** Acciones de la invitación (mandarla gratis por WhatsApp, descargarla), bajo su texto. */
  actions?: ReactNode;
}) {
  const t = useTranslations('Wizard.partyPreview');
  const locale = useLocale() as Locale;
  const event = book.event;
  const copy = invitationCopy(book.language, event?.type, event?.tone);
  const date = event?.date
    ? new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(
        new Date(`${event.date}T00:00:00Z`),
      )
    : null;
  const heading =
    event?.type === 'birthday' && event.turningAge
      ? t('turning', { name: childName, age: event.turningAge })
      : childName;
  const time = formatEventTime(book.language, event?.startTime, event?.endTime);
  return (
    <figure
      className={cn(
        'm-0 overflow-hidden rounded-2xl border bg-peach shadow-[var(--shadow-card)]',
        fill && 'md:flex md:h-full md:flex-col',
      )}
    >
      {imageUrl ? (
        // El título va en el cielo libre de arriba (el lugar del título en la tapa), como en la
        // invitación que se manda: antes quedaba una franja vacía y el título abajo (DECISIONS 365).
        <div className={cn('relative', fill && 'md:min-h-[22rem] md:flex-1')}>
          {/* eslint-disable-next-line @next/next/no-img-element -- imagen firmada de la muestra */}
          <img
            src={imageUrl}
            alt=""
            className={cn(
              'block aspect-square w-full bg-card object-cover object-[50%_30%] sm:aspect-[5/6] sm:object-[50%_20%]',
              fill && 'md:absolute md:inset-0 md:aspect-auto md:h-full',
            )}
          />
          <p className="absolute inset-x-0 top-0 bg-gradient-to-b from-[#fffaf5]/90 via-[#fffaf5]/60 to-transparent px-4 pt-4 pb-10 text-center font-rounded text-2xl leading-tight font-semibold sm:text-3xl">
            {heading}
          </p>
        </div>
      ) : null}
      <figcaption className="grid gap-0.5 px-5 pt-3 pb-4 text-center">
        {!imageUrl && (
          <p className="font-rounded text-2xl leading-tight font-semibold">{heading}</p>
        )}
        <p className="font-semibold">{copy.invite}</p>
        {date && <p className="text-sm">{date}</p>}
        {time && <p className="text-sm">{time}</p>}
        {event?.place && <p className="text-sm">{event.place}</p>}
        <p className="mt-1 text-sm font-semibold">{copy.waiting}</p>
      </figcaption>
      {actions && <div className="px-4 pb-4">{actions}</div>}
      {brand && (
        // La misma franja que lleva la invitación gratis: lo que se ve es lo que llega.
        <p className="bg-foreground px-3 py-1.5 text-center font-sans text-xs font-semibold text-background">
          {t('free.brand')}
        </p>
      )}
    </figure>
  );
}

/** La familia de letra que usa la página para una variable de fuente (para dibujar en el canvas). */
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

/**
 * La invitación gratis para WhatsApp (DECISIONS 356): la imagen 4:5 con la franja de StoryNido, armada
 * en el navegador (sin IA ni servidor). En el celular abre el menú de compartir con la imagen; en la
 * compu la descarga. Al pagar, la del kit sale sin franja.
 */
export function FreeInvitationShare({
  book,
  childName,
  artUrl,
}: {
  book: WizardData['book'];
  childName: string;
  artUrl: string;
}) {
  const t = useTranslations('Wizard.partyPreview');
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [hint, setHint] = useState<'paste' | 'pasteBlocked' | 'download' | 'menuLink' | null>(null);
  const event = book.event;
  const language = book.language;
  const copy = invitationCopy(language, event?.type, event?.tone);

  async function render(): Promise<File> {
    const art = await loadImage(artUrl);
    await document.fonts.ready;
    const canvas = document.createElement('canvas');
    canvas.width = FREE_INVITATION_SIZE.width;
    canvas.height = FREE_INVITATION_SIZE.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas');
    const date = event?.date
      ? new Intl.DateTimeFormat(language, { dateStyle: 'full', timeZone: 'UTC' }).format(
          new Date(`${event.date}T00:00:00Z`),
        )
      : null;
    const time = formatEventTime(language, event?.startTime, event?.endTime);
    const details = [
      date ? { label: t('free.when'), value: date } : null,
      time ? { label: t('free.time'), value: time } : null,
      event?.place ? { label: t('free.where'), value: event.place } : null,
    ].filter((row): row is { label: string; value: string } => row !== null);
    drawFreeInvitation(
      ctx,
      art,
      {
        heading:
          event?.type === 'birthday' && event.turningAge
            ? t('turning', { name: childName, age: event.turningAge })
            : childName,
        invite: copy.invite,
        details,
        // Dirección corta medida (DECISIONS 391): la imagen sola también trae gente de vuelta.
        brand: t('free.brand', { link: shortLinkLabel('invitation', locale) }),
      },
      {
        display: cssFont('--font-rounded-face', 'system-ui, sans-serif'),
        body: cssFont('--font-rounded-face', 'system-ui, sans-serif'),
      },
    );
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/png');
    });
    if (!blob) throw new Error('blob');
    const slug = childName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    return new File([blob], `invitacion-${slug || 'fiesta'}.png`, { type: 'image/png' });
  }

  /** El mensaje con el enlace medido (DECISIONS 391): la invitación nunca viaja sola. */
  function message(channel: ShareChannel): string {
    const url = shareUrl(
      'invitation',
      getPathname({ locale, href: SHARE_TARGETS.invitation }),
      channel,
      window.location.origin,
    );
    return t('free.message', { url });
  }

  async function run(mode: 'share' | 'download') {
    setFailed(false);
    setHint(null);
    // En la compu, el menú del sistema no trae WhatsApp Web (DECISIONS 390): copiamos la
    // invitación dentro del clic y abrimos WhatsApp Web para pegarla en el chat.
    if (mode === 'share' && !isTouchDevice()) {
      setBusy(true);
      const file = render();
      const copied = await copyImage(file);
      const opened = copied && openWhatsApp(message('whatsapp-web'));
      if (!copied) {
        try {
          downloadFile(await file);
        } catch {
          setFailed(true);
        }
      }
      setHint(copied ? (opened ? 'paste' : 'pasteBlocked') : 'download');
      setBusy(false);
      return;
    }
    setBusy(true);
    try {
      const file = await render();
      if (mode === 'share' && canShareFile(file)) {
        const text = message('menu');
        // WhatsApp a veces deja caer el texto junto a la imagen: queda copiado para pegarlo.
        void copyText(text).then((ok) => {
          if (ok) setHint('menuLink');
        });
        await navigator.share({ files: [file], text }).catch(() => undefined);
      } else {
        downloadFile(file);
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    // Dentro de la tarjeta de la invitación, debajo de su texto: las acciones son de esa pieza y no
    // compiten con «Quiero este kit» (DECISIONS 366 y 371). Sin texto largo: la franja ya lo dice.
    <div className="grid gap-1">
      <div className="flex justify-center gap-2">
        {/* Acciones secundarias: el único botón relleno de la muestra es «Quiero este kit». */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void run('share')}
          disabled={busy}
          aria-label={t('free.share')}
          className="bg-card"
        >
          <MessageCircle aria-hidden="true" className="text-[#1a9e4b]" />
          {t('free.shareShort')}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => void run('download')}
          disabled={busy}
          aria-label={t('free.download')}
        >
          <Download aria-hidden="true" />
          {t('free.downloadShort')}
        </Button>
      </div>
      {hint && (
        <p role="status" className="text-center text-sm leading-snug text-muted-foreground">
          {hint === 'paste' && t('free.desktopPaste', { keys: pasteShortcut() })}
          {hint === 'pasteBlocked' && (
            <>
              {t('free.desktopPasteBlocked', { keys: pasteShortcut() })}{' '}
              <a
                href={whatsAppUrl(message('whatsapp-web'))}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline underline-offset-4"
              >
                {t('free.openWhatsApp')}
              </a>
            </>
          )}
          {hint === 'download' && t('free.desktopDownload')}
          {hint === 'menuLink' && t('free.menuLink')}
        </p>
      )}
      {failed && (
        <p role="alert" className="text-center text-sm text-destructive">
          {t('free.error')}
        </p>
      )}
    </div>
  );
}

/**
 * La oferta del libro del cumpleañero, en la muestra y no como paso del creador: es un libro de
 * Familias que se compra aparte (también lo pueden comprar abuelos y tíos con el enlace).
 */
export function BirthdayBookOffer({
  book,
  childName,
  prices,
  familyPages,
}: {
  book: WizardData['book'];
  childName: string;
  prices: PriceHint | null;
  /** Páginas del libro de Familias (el cuento largo): no es el mini cuento del kit. */
  familyPages: number;
}) {
  const t = useTranslations('Wizard.partyPreview.book');
  const locale = useLocale() as Locale;
  const [choice, setChoice] = useState<BirthdayBookChoice>(book.event?.bookChoice ?? 'none');
  const money = (minor: number | null | undefined) =>
    prices && minor != null ? formatPrice(minor, prices.currency, locale, prices.country) : null;

  function choose(value: string) {
    const next = value as BirthdayBookChoice;
    setChoice(next);
    // Es solo una preferencia: si no se guarda, no frena el pago del kit.
    void getFirebaseDb()
      .then((db) =>
        updateBook(db, book.id, {
          event: { ...EMPTY_BIRTHDAY, ...book.event, bookChoice: next },
        }),
      )
      .catch(() => undefined);
  }

  const labels: Record<BirthdayBookChoice, { name: string; price: string | null }> = {
    none: { name: t('none'), price: null },
    digital: { name: t('digital'), price: money(prices?.digitalMinor) },
    printed: { name: t('printed'), price: money(prices?.printedFromMinor) },
  };

  return (
    <section
      aria-labelledby="birthday-book"
      className="grid gap-4 rounded-2xl border bg-card p-5 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div>
        <h2 id="birthday-book" className="text-xl font-medium">
          {t('title', { name: childName })}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('text', { pages: familyPages })}</p>
      </div>
      <fieldset>
        <legend className="sr-only">{t('title', { name: childName })}</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {BIRTHDAY_BOOK_CHOICES.map((value) => (
            <OptionCard
              key={value}
              name="birthday-book"
              value={value}
              checked={choice === value}
              onSelect={choose}
            >
              <span className="grid gap-1 p-4">
                <span className="font-semibold">{labels[value].name}</span>
                {labels[value].price && (
                  <span className="pr-6 text-sm tabular-nums">
                    {value === 'digital'
                      ? t('priceDigital', { price: labels[value].price })
                      : t('pricePrinted', { price: labels[value].price })}
                  </span>
                )}
              </span>
            </OptionCard>
          ))}
        </div>
      </fieldset>
      {choice !== 'none' && (
        <p role="status" className="text-sm">
          {t('afterKit')}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3 border-t pt-4">
        <p className="text-sm font-semibold">{t('shareLead')}</p>
        <ShareButton
          text={t('shareText', { name: childName })}
          url={getPathname({ href: '/families', locale })}
          campaign="invitacion-fiesta"
          label={t('share')}
          copyLabel={t('copyLink')}
          copiedLabel={t('copied')}
        />
      </div>
    </section>
  );
}
