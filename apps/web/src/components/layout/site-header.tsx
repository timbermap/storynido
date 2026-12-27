import { getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { AUDIENCE_TONES } from '@/lib/audience-tones';
import { cn } from '@/lib/utils';

import { AccountLink } from './account-link';
import { ExploreMenu } from './explore-menu';
import { HeaderCta, NavLink } from './header-links';
import { Logo } from './logo';
import { LogoLink } from './logo-link';
import { MobileMenu } from './mobile-menu';

export const HOW_IT_WORKS_ID = 'how-it-works';
export const FAQ_ID = 'faq';

export { AUDIENCE_TONES };

/**
 * Navbar de visitante (reporte de navegación): lo que busca quien llega por primera vez —
 * historias, las dos líneas de nicho y cómo funciona—, con "Ingresar" y el botón de crear siempre
 * a la vista, también en el celular. Familias es la home: no repite su link. Orden Profesionales,
 * Celebraciones, Familias, como en «Nuestra propuesta» (DECISIONS 393).
 */
export async function SiteHeader() {
  const t = await getTranslations('Nav');

  const links = [
    { audience: 'professionals', href: '/professionals', label: t('menuProfessionals') },
    { audience: 'events', href: '/events', label: t('menuEvents') },
  ] as const;

  return (
    <header className="sticky top-0 z-30 border-b border-[rgb(38_50_74/0.06)] bg-background/90 backdrop-blur-md">
      <div className="container-page relative flex h-16 items-center justify-between gap-3 lg:h-[4.75rem]">
        <LogoLink>
          <Logo className="[&>span:first-child]:text-[1.45rem] sm:[&>span:first-child]:text-[1.7rem]" />
        </LogoLink>

        <nav
          aria-label={t('mainNav')}
          className="hidden items-center gap-1 text-[0.95rem] font-semibold text-foreground/80 lg:flex"
        >
          {links.map((link) => (
            <NavLink key={link.audience} href={link.href}>
              <span
                aria-hidden="true"
                className={cn('size-2 rounded-full', AUDIENCE_TONES[link.audience].dot)}
              />
              {link.label}
            </NavLink>
          ))}
          <ExploreMenu
            id="menu-stories"
            label={
              <span className="inline-flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn('size-2 rounded-full', AUDIENCE_TONES.families.dot)}
                />
                {t('storiesMenu')}
              </span>
            }
            onlyFamilies
            href="/families"
          />
          <Link
            href="/how-it-works"
            className="ml-3 rounded-full px-3 py-2 whitespace-nowrap text-muted-foreground transition-colors hover:text-primary"
          >
            {t('howItWorksShort')}
          </Link>
        </nav>

        {/* Ingresar y crear siempre visibles: en el celular llega la mayor parte del tráfico. */}
        <div className="flex items-center gap-1 sm:gap-2">
          <AccountLink />
          <HeaderCta
            className="px-2.5 text-[0.8125rem] sm:px-5 sm:text-sm"
            eventsLabel={t('createKit')}
            professionalsLabel={t('tryFree')}
          >
            {t('createFree')}
          </HeaderCta>
          <MobileMenu>
            <nav aria-label={t('mainNav')} className="grid gap-2">
              {links.map((link) => {
                const tone = AUDIENCE_TONES[link.audience];
                return (
                  <Link
                    key={link.audience}
                    href={link.href}
                    className={cn(
                      'flex items-center gap-3 rounded-2xl px-4 py-3.5 text-lg font-semibold',
                      tone.panel,
                    )}
                  >
                    <span aria-hidden="true" className={cn('size-2.5 rounded-full', tone.dot)} />
                    <span className={tone.text}>{link.label}</span>
                  </Link>
                );
              })}
              <Link
                href="/families"
                className="flex items-center gap-3 rounded-2xl bg-[#e4f3ef] px-4 py-3.5 text-lg font-semibold"
              >
                <span
                  aria-hidden="true"
                  className={cn('size-2.5 rounded-full', AUDIENCE_TONES.families.dot)}
                />
                <span className={AUDIENCE_TONES.families.text}>{t('storiesMenu')}</span>
              </Link>
              <Link
                href="/how-it-works"
                className="rounded-2xl px-4 py-3.5 text-lg font-semibold text-foreground/80"
              >
                {t('howItWorksShort')}
              </Link>
            </nav>
          </MobileMenu>
        </div>
      </div>
    </header>
  );
}
