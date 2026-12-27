import { MessageCircle } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { ContactForm } from '@/components/home/contact-form';
import { BAND, type SectionTone } from '@/components/landing/sections';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Número de WhatsApp de StoryNido, solo dígitos con código de país (estudio de competencia,
 * 9 Dic 2026). Sin número configurado, el botón no aparece y queda solo el formulario.
 */
const WHATSAPP = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '').replace(/\D/g, '');

/** Enlace a WhatsApp con el mensaje ya escrito, o null si no hay número. */
export function whatsappHref(text: string): string | null {
  return WHATSAPP ? `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}` : null;
}

/**
 * «Hablemos»: para profesionales (packs de aula o consultorio) y celebraciones. Un botón de
 * WhatsApp con el mensaje armado (si hay número) y el formulario de contacto con el tema elegido.
 */
export async function TalkToUs({
  line,
  tone = 'white',
}: {
  line: 'professionals' | 'events';
  tone?: SectionTone;
}) {
  const t = await getTranslations(`Contact.talk.${line}`);
  const href = whatsappHref(t('whatsappText'));
  return (
    <section
      id="hablemos"
      aria-labelledby={`talk-${line}`}
      className={cn('scroll-mt-28', BAND[tone])}
    >
      <div className="container-page grid max-w-5xl gap-10 py-16 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <div>
          <h2
            id={`talk-${line}`}
            className="text-[clamp(1.9rem,3.3vw,2.6rem)] leading-[1.1] font-medium"
          >
            {t('title')}
          </h2>
          <p className="mt-4 max-w-sm text-muted-foreground">{t('text')}</p>
          {href && (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ size: 'lg' }), 'mt-6 min-h-12 gap-2')}
            >
              <MessageCircle className="size-5" aria-hidden="true" />
              {t('whatsapp')}
            </a>
          )}
        </div>
        <ContactForm initialTopic={line} />
      </div>
    </section>
  );
}
