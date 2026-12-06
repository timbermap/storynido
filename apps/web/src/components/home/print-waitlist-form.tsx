'use client';

import { CheckCircle2, Loader2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState, type SubmitEvent } from 'react';

import { ApiError, type Locale } from '@storynido/shared';

import { useAuth } from '@/components/auth/auth-provider';
import { Button } from '@/components/ui/button';
import { usePathname } from '@/i18n/navigation';
import { api } from '@/lib/api';

/**
 * «Avisame cuando salga» del libro impreso (DECISIONS 386): solo el correo, sin cuenta. No es una
 * compra ni una reserva; `website` es la trampa para bots, como en el contacto.
 */
export function PrintWaitlistForm({ country }: { country: string | null }) {
  const t = useTranslations('PrintSoon');
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const { user } = useAuth();
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error' | 'limited'>('idle');

  useEffect(() => {
    if (!user?.email) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEmail((current) => current || (user.email ?? ''));
  }, [user]);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus('sending');
    try {
      await api('printWaitlist', {
        body: {
          email: email.trim(),
          locale,
          country: country && /^[A-Z]{2}$/.test(country) ? country : null,
          page: pathname,
          ...(website ? { website } : {}),
        },
      });
      setStatus('sent');
    } catch (error) {
      setStatus(error instanceof ApiError && error.status === 429 ? 'limited' : 'error');
    }
  }

  if (status === 'sent') {
    return (
      <p
        role="status"
        className="flex items-start gap-2.5 rounded-xl bg-mint px-4 py-3.5 font-sans text-success"
      >
        <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <span className="font-semibold">{t('sent')}</span>
      </p>
    );
  }

  return (
    <form
      onSubmit={(event) => void onSubmit(event)}
      className="grid gap-2.5 font-sans"
      data-track="print_waitlist"
    >
      <label htmlFor="print-waitlist-email" className="text-[0.91rem] font-semibold">
        {t('label')}
      </label>
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <input
          id="print-waitlist-email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
          }}
          placeholder={t('placeholder')}
          className="min-h-12 w-full rounded-[0.75rem] border-[1.5px] border-[#b7bcc8] bg-card px-3.5 text-base text-foreground placeholder:text-[#555c6e] focus:border-primary focus:outline-3 focus:outline-offset-1 focus:outline-[#d9cef0]"
        />
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          value={website}
          onChange={(event) => {
            setWebsite(event.target.value);
          }}
          className="hidden"
        />
        <Button type="submit" size="lg" disabled={status === 'sending'} className="shrink-0">
          {status === 'sending' && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {t('submit')}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">{t('privacy')}</p>
      {status === 'error' && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {t('error')}
        </p>
      )}
      {status === 'limited' && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {t('limited')}
        </p>
      )}
    </form>
  );
}
