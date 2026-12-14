'use client';

import { ApiError, type Locale, type PublicPack } from '@storynido/shared';
import { CheckCircle2, Loader2, Lock } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';

import { useAuth } from '@/components/auth/auth-provider';
import { SignInPanel } from '@/components/auth/sign-in-panel';
import { canPayInPage, PaypalCheckoutDialog } from '@/components/checkout/paypal-checkout';
import { useConsent } from '@/components/consent/consent-provider';
import { Button, buttonVariants } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

/**
 * Compra del pack de cuentos (DECISIONS 404): el botón abre el mismo pago de PayPal que un pedido
 * (en un diálogo sobre la página) y, al aprobarse, el pack queda activo y se ve el saldo.
 */
export function PackPurchase({ price, size }: { price: string; size: number }) {
  const t = useTranslations('Pack');
  const locale = useLocale() as Locale;
  const { signedIn, loading } = useAuth();
  const { choice } = useConsent();
  const returned = useSearchParams().get('pack');
  const [packs, setPacks] = useState<PublicPack[] | null>(null);
  const [paying, setPaying] = useState<{ packId: string; checkoutUrl: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justPaid, setJustPaid] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const result = await api('myPacks');
    setPacks(result.packs);
    return result.packs;
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    // Función: después de cada await se vuelve a mirar (la página pudo cambiar mientras tanto).
    const stopped = () => cancelled;
    void (async () => {
      // Vuelta del cobrador con ?pack=<id>: se confirma por si el aviso todavía no llegó.
      if (returned) {
        const pack = await api('confirmPackPayment', { params: { packId: returned } }).catch(
          () => null,
        );
        if (!stopped() && pack?.usable) setJustPaid(pack.id);
      }
      const list = await api('myPacks').catch(() => null);
      if (!stopped() && list) setPacks(list.packs);
    })();
    return () => {
      cancelled = true;
    };
  }, [signedIn, returned]);

  async function buy() {
    setBusy(true);
    setError(null);
    try {
      const result = await api('buyPack', {
        body: {
          offerId: 'consultorio-10',
          analyticsConsent: choice?.analytics ?? false,
          siteLocale: locale,
        },
      });
      if (canPayInPage(result.checkoutUrl)) {
        setPaying(result);
        return;
      }
      window.location.assign(result.checkoutUrl);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : t('error'));
      setBusy(false);
    }
  }

  const packId = paying?.packId ?? null;
  const confirm = useCallback(async () => {
    if (packId) await api('confirmPackPayment', { params: { packId } });
  }, [packId]);
  const onPaid = useCallback(() => {
    setPaying(null);
    setBusy(false);
    if (packId) setJustPaid(packId);
    void refresh();
  }, [packId, refresh]);
  const onClose = useCallback(() => {
    setPaying(null);
    setBusy(false);
  }, []);

  const dateText = (iso: string | null) =>
    iso
      ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(
          new Date(iso),
        )
      : '—';

  const statusOf = (pack: PublicPack) => {
    if (pack.status === 'refunded') return t('status.refunded');
    if (pack.usable) return t('status.active');
    if (pack.remaining === 0) return t('status.used');
    return t('status.expired');
  };

  if (loading) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        {t('loading')}
      </p>
    );
  }

  if (!signedIn) {
    return (
      <div className="rounded-2xl border bg-card p-6">
        <p className="font-semibold">{t('signInTitle')}</p>
        <p className="mt-1 text-sm text-muted-foreground">{t('signInText')}</p>
        <div className="mt-4">
          <SignInPanel />
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-5">
      {justPaid && (
        <div role="status" className="flex items-start gap-3 rounded-2xl bg-mint-soft p-5">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
          <div>
            <p className="font-semibold">{t('paidTitle', { size })}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t('paidText')}</p>
            <Link href="/new" className={cn(buttonVariants({ size: 'sm' }), 'mt-3')}>
              {t('startFirst')}
            </Link>
          </div>
        </div>
      )}

      <div className="grid gap-3 rounded-2xl border bg-card p-6">
        <Button size="lg" disabled={busy} onClick={() => void buy()}>
          {busy ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <Lock aria-hidden="true" />
          )}
          {t('buy', { price })}
        </Button>
        <p className="text-xs text-muted-foreground">{t('buyNote')}</p>
        {error && (
          <p role="alert" className="text-sm font-semibold text-destructive">
            {error}
          </p>
        )}
      </div>

      {packs && packs.length > 0 && (
        <div className="rounded-2xl border bg-card p-6">
          <h2 className="font-semibold">{t('yourPacks')}</h2>
          <ul className="mt-3 grid gap-2 text-sm">
            {packs.map((pack) => (
              <li key={pack.id} className="flex flex-wrap justify-between gap-2">
                <span>
                  {t('row', {
                    remaining: pack.remaining,
                    size: pack.size,
                    date: dateText(pack.validUntil),
                  })}
                </span>
                <span className="font-semibold">{statusOf(pack)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {paying && (
        <PaypalCheckoutDialog
          orderId={paying.packId}
          checkoutUrl={paying.checkoutUrl}
          onClose={onClose}
          confirm={confirm}
          onPaid={onPaid}
        />
      )}
    </div>
  );
}
