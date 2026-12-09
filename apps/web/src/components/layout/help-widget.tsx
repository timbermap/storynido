'use client';

import { MessageCircleQuestionMark, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useState } from 'react';

import type { CONTACT_TOPICS } from '@storynido/shared';

import { useConsent } from '@/components/consent/consent-provider';
import { ContactForm } from '@/components/home/contact-form';
import { isFocusPath } from '@/components/layout/focus-header';
import { usePathname } from '@/i18n/navigation';

/** El tema según la página: Profesionales y Celebraciones llegan con el suyo. */
function topicFor(pathname: string): (typeof CONTACT_TOPICS)[number] {
  if (pathname.startsWith('/professionals')) return 'professionals';
  if (pathname.startsWith('/events')) return 'events';
  if (pathname.startsWith('/my-stories') || pathname.startsWith('/account')) return 'order';
  return 'product';
}

/**
 * Botón «¿Te ayudamos?» siempre a mano: abre un formulario corto que llega al equipo por mail y
 * con aviso a su WhatsApp desde el servidor (el número nunca está en la página). Espera a que se
 * elija sobre las cookies para no taparlas, y en el creador y el pago no aparece (ahí el
 * encabezado ya tiene «Ayuda» y no debe tapar los botones).
 */
export function HelpWidget() {
  const t = useTranslations('Contact');
  const pathname = usePathname();
  const { choice } = useConsent();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  const titleId = useId();

  // Al cambiar de página se cierra.
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!choice || isFocusPath(pathname)) return null;

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-labelledby={titleId}
          className="fixed inset-x-3 bottom-[calc(9rem+env(safe-area-inset-bottom))] z-40 max-h-[calc(100dvh-11rem)] overflow-y-auto rounded-2xl border bg-card p-5 shadow-xl sm:left-auto sm:w-[24rem] lg:right-6 lg:bottom-24 lg:max-h-[calc(100dvh-8rem)]"
        >
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <p id={titleId} className="font-heading text-lg font-semibold">
                {t('help.title')}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">{t('help.text')}</p>
            </div>
            <button
              type="button"
              aria-label={t('help.close')}
              className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"
              onClick={() => {
                setOpen(false);
              }}
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <ContactForm compact idPrefix="help" initialTopic={topicFor(pathname)} />
        </div>
      )}
      <button
        type="button"
        aria-expanded={open}
        aria-label={t('help.button')}
        data-track="help_widget"
        className="fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-2 rounded-full bg-primary p-3.5 text-primary-foreground shadow-lg transition hover:brightness-110 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#d9cef0] lg:right-6 lg:bottom-6 lg:px-5 lg:py-3"
        onClick={() => {
          setOpen((value) => !value);
        }}
      >
        {open ? (
          <X className="size-6 lg:size-5" aria-hidden="true" />
        ) : (
          <MessageCircleQuestionMark className="size-6 lg:size-5" aria-hidden="true" />
        )}
        <span className="hidden font-semibold lg:inline">{t('help.button')}</span>
      </button>
    </>
  );
}
