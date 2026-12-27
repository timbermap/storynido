'use client';

import type { User } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { roleFromClaims, type CountryCode, type Locale, type Role } from '@storynido/shared';

import { COUNTRY_CHOICE_COOKIE, COUNTRY_CHOICE_MAX_AGE } from '@/lib/country';
import { LOCALE_CHOICE_COOKIE } from '@/lib/locale-choice';
import { hasSessionHint, setSessionHint } from '@/lib/session-hint';
import { syncStepDraftOwner } from '@/lib/use-step-draft';

interface AuthState {
  /** Usuario de Firebase, incluida la sesión anónima del creador. */
  user: User | null;
  /** Con cuenta real (no anónima): la que ve "Mi cuenta" y puede comprar. */
  signedIn: boolean;
  role: Role;
  loading: boolean;
}

const LOGGED_OUT: AuthState = { user: null, signedIn: false, role: 'customer', loading: false };

const AuthContext = createContext<AuthState>({ ...LOGGED_OUT, loading: true });

/**
 * Sesión persistente: Firebase la guarda en el navegador y la restaura sola.
 * El SDK se carga después de mostrar la página para no frenar la primera carga.
 */
export function AuthProvider({
  children,
  locale,
  country,
}: {
  children: ReactNode;
  locale: Locale;
  country: CountryCode;
}) {
  const [state, setState] = useState<AuthState>({ ...LOGGED_OUT, loading: true });
  const router = useRouter();

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    const effect = { cancelled: false };

    const start = async () => {
      const [{ onIdTokenChanged }, { getFirebaseAuth }] = await Promise.all([
        import('firebase/auth'),
        import('@/lib/firebase/client'),
      ]);
      if (effect.cancelled) return;
      // La marca de sesión decide el navbar que pinta el servidor: si cambia, se vuelve a pedir.
      const syncHint = (account: boolean) => {
        if (hasSessionHint() === account) return;
        setSessionHint(account);
        router.refresh();
      };
      unsubscribe = onIdTokenChanged(getFirebaseAuth(), (user) => {
        // Lo que se escribía en el creador no pasa de una cuenta a otra.
        syncStepDraftOwner(user?.uid ?? null);
        if (!user) {
          syncHint(false);
          setState(LOGGED_OUT);
          return;
        }
        syncHint(!user.isAnonymous);
        void (async () => {
          const token = await user.getIdTokenResult();
          const role = roleFromClaims(token.claims);
          setState({
            user,
            signedIn: !user.isAnonymous,
            role,
            loading: false,
          });
          // Tráfico propio (DECISIONS 391): esta sesión no cuenta en el embudo semanal.
          void reportInternal(user.uid, role);
          // La sesión anónima no es una cuenta: el perfil se crea al vincularla.
          if (user.isAnonymous) return;
          const [{ getFirebaseDb }, { ensureUserProfile, readPreferences }, { api }] =
            await Promise.all([
              import('@/lib/firebase/client'),
              import('@/lib/firebase/profile'),
              import('@/lib/api'),
            ]);
          const db = await getFirebaseDb();
          const created = await ensureUserProfile(db, user, { locale, country });
          // Cuenta nueva: la API manda la bienvenida (una sola vez, en el idioma del perfil).
          if (created) {
            await api('me').catch(() => undefined);
            return;
          }
          // Cuenta existente: su país e idioma quedan en este dispositivo (sin recargar).
          const saved = await readPreferences(db, user.uid).catch(() => null);
          const age = String(COUNTRY_CHOICE_MAX_AGE);
          // El país elegido en la cuenta manda sobre lo elegido en este navegador y sobre la IP.
          if (saved?.country) {
            document.cookie = `${COUNTRY_CHOICE_COOKIE}=${saved.country}; path=/; max-age=${age}; samesite=lax`;
            if (saved.country !== country && !effect.cancelled) router.refresh();
          }
          if (saved?.locale)
            // El idioma guardado en la cuenta es una elección: manda sobre el de la IP.
            document.cookie = `${LOCALE_CHOICE_COOKIE}=${saved.locale}; path=/; max-age=${age}; samesite=lax`;
        })();
      });
    };

    // Auth se inicia cuando el navegador queda libre, después de mostrar la página. Safari viejo
    // (antes de 18) no tiene requestIdleCallback: ahí se espera un momento con setTimeout.
    const hasIdle = typeof window.requestIdleCallback === 'function';
    const idle = hasIdle
      ? window.requestIdleCallback(() => void start(), { timeout: 2000 })
      : window.setTimeout(() => void start(), 200);

    return () => {
      effect.cancelled = true;
      if (hasIdle) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      unsubscribe?.();
    };
  }, [locale, country, router]);

  return <AuthContext value={state}>{children}</AuthContext>;
}

export function useAuth(): AuthState {
  return useContext(AuthContext);
}

async function reportInternal(uid: string, role: Role): Promise<void> {
  const { internalUidToReport, rememberReported } = await import('@/lib/internal');
  if (!internalUidToReport(uid, role)) return;
  const { api } = await import('@/lib/api');
  await api('markInternal', { body: {} })
    .then(() => {
      rememberReported(uid);
    })
    .catch(() => undefined);
}
