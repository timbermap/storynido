import { getTranslations } from 'next-intl/server';

import { AuthLink } from '@/components/auth/auth-link';
import { ctaClass } from '@/components/landing/sections';

/** «Crear un proyecto» de Profesionales: lleva al creador de la línea (con cuenta). */
export async function ProCreateLink() {
  const t = await getTranslations('Landing.professionals');
  return (
    <AuthLink
      href={{ pathname: '/create', query: { line: 'professionals' } }}
      guest={t('cta')}
      member={t('ctaSignedIn')}
      className={ctaClass}
    />
  );
}
