import { LOCALE_DEFINITIONS } from '@storynido/shared';
import type { Metadata, Viewport } from 'next';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';

import { ClientErrorReporter } from '@/components/client-error-reporter';
import { RememberCoupon } from '@/components/checkout/coupon-field';
import { Analytics } from '@/components/consent/analytics';
import { ConsentBanner } from '@/components/consent/consent-banner';
import { Maintenance, PreviewOnlyBanner } from '@/components/layout/maintenance';
import { SiteFooter } from '@/components/layout/site-footer';
import { HeaderSwitch } from '@/components/layout/focus-header';
import { NavigationSpinner } from '@/components/layout/navigation-spinner';
import { AppHeader } from '@/components/layout/app-header';
import { AppTabBar } from '@/components/layout/app-tab-bar';
import { SiteHeader } from '@/components/layout/site-header';
import { StickyCta } from '@/components/layout/sticky-cta';
import { HelpWidget } from '@/components/layout/help-widget';
import { routing } from '@/i18n/routing';
import { brand } from '@/lib/brand';
import { CONSENT_COOKIE, parseConsent } from '@/lib/consent';
import {
  fontRounded,
  fontCover,
  fontScript,
  fontStoryReader,
  fontStorySerif,
  fontUi,
} from '@/lib/fonts';
import { localizedAlternates } from '@/lib/seo';
import { getSiteMode } from '@/lib/server/api';
import { getDisplayCountry } from '@/lib/server/request-context';
import { SESSION_COOKIE } from '@/lib/session-hint';
import { SITE_URL, absoluteUrl } from '@/lib/site';

import { Providers } from './providers';

import { CLIENT_NAMESPACES } from '@/i18n/client-namespaces';

import '../globals.css';

interface LayoutProps {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: '#fff8f1',
};

export async function generateMetadata({ params }: LayoutProps): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: 'Meta' });
  const title = t('title', { brand: brand.name });
  const description = t('description');
  // Imagen estática por idioma (1200x630, URL absoluta): no depende de generarla al compartir.
  const image = {
    url: absoluteUrl(`/og/home-${locale}.png`),
    width: 1200,
    height: 630,
    alt: title,
  };
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: `%s · ${brand.name}` },
    description,
    applicationName: brand.name,
    alternates: localizedAlternates(locale, () => '/'),
    openGraph: {
      type: 'website',
      siteName: brand.name,
      title,
      description,
      locale: LOCALE_DEFINITIONS[locale].bcp47.replace('-', '_'),
      images: [image],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image.url] },
    icons: { icon: '/icon.svg' },
    // Reclamo del dominio en Pinterest (meta p:domain_verify).
    other: { 'p:domain_verify': '62bccd44c7239b5894294b32aa5f0b11' },
  };
}

export default async function LocaleLayout({ children, params }: LayoutProps) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const [t, messages, mode, display, cookieStore] = await Promise.all([
    getTranslations('Meta'),
    getMessages(),
    getSiteMode(),
    getDisplayCountry(locale),
    cookies(),
  ]);
  const consent = parseConsent(cookieStore.get(CONSENT_COOKIE)?.value);
  // Quien ya es cliente ve el navbar de la app desde el primer pintado (DECISIONS 148).
  const customer = cookieStore.get(SESSION_COOKIE)?.value === '1';
  // Solo se envían al navegador los textos que usan los componentes de cliente.
  const clientMessages = Object.fromEntries(
    CLIENT_NAMESPACES.filter((namespace) => namespace in messages).map((namespace) => [
      namespace,
      messages[namespace],
    ]),
  );

  return (
    <html
      lang={LOCALE_DEFINITIONS[locale].bcp47}
      // Scroll suave solo dentro de la página: al cambiar de página Next.js lo apaga y abre arriba.
      data-scroll-behavior="smooth"
      className={`${fontUi.variable} ${fontRounded.variable} ${fontScript.variable} ${fontCover.variable} ${fontStoryReader.variable} ${fontStorySerif.variable}`}
    >
      <body>
        <NextIntlClientProvider messages={clientMessages}>
          <Providers locale={locale} country={display.country} consent={consent}>
            <a href="#main" className="skip-link">
              {t('skipToContent')}
            </a>
            {mode === 'maintenance' ? (
              <Maintenance />
            ) : (
              <>
                {mode === 'preview_only' && <PreviewOnlyBanner />}
                <HeaderSwitch>{customer ? <AppHeader /> : <SiteHeader />}</HeaderSwitch>
                <main id="main">{children}</main>
                <SiteFooter />
                {customer ? <AppTabBar /> : <StickyCta />}
                <HelpWidget />
              </>
            )}
            <NavigationSpinner />
            <ConsentBanner />
            <Analytics />
            <RememberCoupon />
            <ClientErrorReporter />
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
