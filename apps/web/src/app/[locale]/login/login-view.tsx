'use client';

import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { useEffect } from 'react';

import { useAuth } from '@/components/auth/auth-provider';
import { SignInPanel } from '@/components/auth/sign-in-panel';
import { useRouter } from '@/i18n/navigation';
import { brand } from '@/lib/brand';
import { afterLoginPath } from '@/lib/firebase/auth-actions';

/** Solo rutas internas: nada de "//otro-sitio" ni URLs absolutas. */
const safePath = (path: string | null) =>
  path?.startsWith('/') && !path.startsWith('//') ? path : null;

export function LoginView() {
  const t = useTranslations('Auth');
  const { signedIn, loading } = useAuth();
  const router = useRouter();
  const next = useSearchParams().get('next');

  // Con sesión: a la home con sesión. Solo se vuelve a un pago, a un pedido o, desde «Empezar
  // gratis», a la portada del creador (DECISIONS 252).
  useEffect(() => {
    if (loading || !signedIn) return;
    const target = afterLoginPath(safePath(next));
    if (target) {
      window.location.replace(target);
    } else {
      router.replace('/');
    }
  }, [loading, signedIn, router, next]);

  // Marca v4 (DECISIONS 374): en escritorio, el libro de muestra abierto acompaña el formulario.
  return (
    <section className="container-page grid min-h-[70vh] items-center gap-10 py-10 lg:grid-cols-2 lg:gap-16 lg:py-14">
      <figure className="relative hidden aspect-[4/5] overflow-hidden rounded-xl lg:block">
        <Image
          src="/brand/hero-libro.webp"
          alt=""
          fill
          unoptimized
          sizes="560px"
          className="object-cover object-[30%_50%]"
        />
      </figure>
      <div className="mx-auto flex w-full max-w-sm flex-col gap-8 lg:mx-0">
        <header className="space-y-3 text-center lg:text-left">
          <h1 className="text-[2.6rem] leading-[1.05]">{t('title', { brand: brand.name })}</h1>
          <p className="text-lg text-muted-foreground">{t('subtitle')}</p>
        </header>
        <SignInPanel />
      </div>
    </section>
  );
}
