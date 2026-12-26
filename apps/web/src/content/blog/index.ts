import type { Locale } from '@storynido/shared';
import type { MDXContent } from 'mdx/types';

export interface PostMeta {
  slug: string;
  title: string;
  description: string;
  /** ISO (AAAA-MM-DD). */
  date: string;
  /** Portada real del catálogo (ruta en /public) y su texto alternativo. */
  image: string;
  imageAlt: string;
}

interface PostModule {
  default: MDXContent;
  metadata: Omit<PostMeta, 'slug'>;
}

/** Artículos por idioma. Para sumar uno: crear el .mdx y registrarlo acá. */
const POSTS: Record<Locale, Record<string, () => Promise<PostModule>>> = {
  es: {
    'cuentos-personalizados-y-lectura': () => import('./es/cuentos-personalizados-y-lectura.mdx'),
    'regalos-de-cumpleanos-con-significado': () =>
      import('./es/regalos-de-cumpleanos-con-significado.mdx'),
    'cuento-personalizado-para-cumpleanos': () =>
      import('./es/cuento-personalizado-para-cumpleanos.mdx'),
    'cuento-para-dejar-el-panal': () => import('./es/cuento-para-dejar-el-panal.mdx'),
    'cuento-primer-dia-de-clases': () => import('./es/cuento-primer-dia-de-clases.mdx'),
    'regalo-dia-del-nino': () => import('./es/regalo-dia-del-nino.mdx'),
    'cuento-de-navidad-personalizado': () => import('./es/cuento-de-navidad-personalizado.mdx'),
    // Estudio de competencia (9 Dic 2026): confianza, profesionales y comparativa honesta.
    'como-cuidamos-las-fotos-y-la-calidad': () =>
      import('./es/como-cuidamos-las-fotos-y-la-calidad.mdx'),
    'historias-sociales-personalizadas': () => import('./es/historias-sociales-personalizadas.mdx'),
    'cuento-para-trabajar-la-r': () => import('./es/cuento-para-trabajar-la-r.mdx'),
    'un-cuento-para-cada-alumno': () => import('./es/un-cuento-para-cada-alumno.mdx'),
    'storynido-o-gemini-storybook': () => import('./es/storynido-o-gemini-storybook.mdx'),
    // Serie «Las travesuras de Tomás y Sofía» (14 Dic 2026): cuentos cortos gratis para Pinterest y SEO.
    'cuentos-cortos-de-travesuras': () => import('./es/cuentos-cortos-de-travesuras.mdx'),
    'cuento-sofia-pinto-la-pared': () => import('./es/cuento-sofia-pinto-la-pared.mdx'),
    'cuento-tomas-arbolito-con-medias': () => import('./es/cuento-tomas-arbolito-con-medias.mdx'),
    'cuento-sofia-lechuga-camellos': () => import('./es/cuento-sofia-lechuga-camellos.mdx'),
    // Respuesta a la búsqueda más común en TikTok (15 Dic 2026).
    'como-hacer-un-cuento-con-la-foto-de-tu-hijo': () =>
      import('./es/como-hacer-un-cuento-con-la-foto-de-tu-hijo.mdx'),
    // Carta de los Reyes gratis (DECISIONS 408): búsqueda de temporada fuerte en México.
    'carta-de-los-reyes-magos-personalizada': () =>
      import('./es/carta-de-los-reyes-magos-personalizada.mdx'),
    // Alianzas con pediatras (mesa 26 Dic 2026): búsqueda «cuento para ir al médico / vacunas».
    'cuento-para-ir-al-medico-y-vacunas': () =>
      import('./es/cuento-para-ir-al-medico-y-vacunas.mdx'),
  },
  en: {
    'personalized-books-and-reading': () => import('./en/personalized-books-and-reading.mdx'),
    'meaningful-birthday-gift-ideas': () => import('./en/meaningful-birthday-gift-ideas.mdx'),
  },
  pt: {
    'livros-personalizados-e-leitura': () => import('./pt/livros-personalizados-e-leitura.mdx'),
    'presentes-de-aniversario-com-significado': () =>
      import('./pt/presentes-de-aniversario-com-significado.mdx'),
  },
};

export async function listPosts(locale: Locale): Promise<PostMeta[]> {
  const posts = await Promise.all(
    Object.entries(POSTS[locale]).map(async ([slug, load]) => ({
      slug,
      ...(await load()).metadata,
    })),
  );
  return posts.sort((a, b) => b.date.localeCompare(a.date));
}

export async function getPost(
  locale: Locale,
  slug: string,
): Promise<(PostModule & { slug: string }) | null> {
  const load = POSTS[locale][slug];
  return load ? { slug, ...(await load()) } : null;
}

export function postSlugs(locale: Locale): string[] {
  return Object.keys(POSTS[locale]);
}

/**
 * El idioma en el que existe un artículo (cada uno está en un solo idioma). Sirve para redirigir
 * /es/blog/<slug-en-portugués> al artículo real en vez de dar 404.
 */
export function postLocale(slug: string): Locale | null {
  const found = (Object.keys(POSTS) as Locale[]).find((locale) => slug in POSTS[locale]);
  return found ?? null;
}
