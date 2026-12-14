import 'server-only';

import {
  ApiError,
  DEFAULT_EDITORIAL_CONFIG,
  createApiClient,
  type Channel,
  type CountryCode,
  type Locale,
  type Offer,
} from '@storynido/shared';

/** URL de la API desde el servidor (puede ser interna); por defecto la pública. */
const API_URL =
  process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';

/** Catálogo y contenido cambian poco: se cachean unos minutos en el servidor de Next. */
const CATALOG_REVALIDATE_SECONDS = 300;
const SITE_MODE_REVALIDATE_SECONDS = 15;

function client(revalidate: number) {
  return createApiClient({
    baseUrl: API_URL,
    fetch: (input, init) => fetch(input, { ...init, next: { revalidate, tags: ['catalog'] } }),
  });
}

const catalogApi = client(CATALOG_REVALIDATE_SECONDS);
const siteApi = client(SITE_MODE_REVALIDATE_SECONDS);

export async function getSiteMode() {
  try {
    return (await siteApi('siteConfig')).mode;
  } catch {
    // Si la API no responde, el sitio sigue mostrando el contenido público.
    return 'live' as const;
  }
}

export async function getStories(
  locale: Locale,
  age?: number,
  filters: { channel?: Channel; collection?: string } = {},
) {
  return (await catalogApi('catalogStories', { query: { locale, age, ...filters } })).stories;
}

export async function getCollections(locale: Locale, channel?: Channel) {
  return (await catalogApi('catalogCollections', { query: { locale, channel } })).collections;
}

export async function getStory(locale: Locale, slug: string) {
  try {
    return await catalogApi('catalogStory', { params: { slug }, query: { locale } });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export async function getLessons(locale: Locale, age?: number) {
  return (await catalogApi('catalogLessons', { query: { locale, age } })).lessons;
}

export async function getLesson(locale: Locale, slug: string) {
  return (await getLessons(locale)).find((lesson) => lesson.slug === slug) ?? null;
}

/** Opciones editoriales vigentes; si la API no responde, las de fábrica. */
export async function getEditorial() {
  try {
    return await catalogApi('catalogEditorial');
  } catch {
    return DEFAULT_EDITORIAL_CONFIG;
  }
}

export async function getStyles(locale: Locale) {
  return (await catalogApi('catalogStyles', { query: { locale } })).styles;
}

export async function getActiveCountries() {
  try {
    return (await catalogApi('catalogCountries')).countries;
  } catch {
    return [];
  }
}

export async function getOffer(country: CountryCode, locale: Locale): Promise<Offer | null> {
  try {
    return await catalogApi('catalogOffer', { query: { country, locale } });
  } catch {
    return null;
  }
}

/** Envío estimado de la tapa dura a un país (centavos de dólar); null si no se puede estimar. */
export async function getShippingEstimate(country: CountryCode): Promise<number | null> {
  try {
    const { estimate } = await catalogApi('catalogShippingEstimate', {
      query: { country, format: 'hardcover' },
    });
    return estimate?.shippingUsdMinor ?? null;
  } catch {
    return null;
  }
}

/** Precio del kit de Eventos en un país; null si no se vende o si la API falla. */
export async function getEventPricing(country: CountryCode) {
  try {
    return (await catalogApi('catalogEventPricing', { query: { country } })).pricing;
  } catch {
    return null;
  }
}

export async function getContent(
  key: 'terms' | 'privacy' | 'cookies' | 'refunds' | 'shipping' | 'faq',
  locale: Locale,
) {
  try {
    return await catalogApi('content', { params: { key }, query: { locale } });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/** URL pública de la API (la que ve el navegador), para las imágenes que sirve la API. */
const PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';

/**
 * Libros de ejemplo aprobados por la mesa (DECISIONS 348). Vacío mientras la sección esté cerrada
 * (menos de SHOWCASE_MIN_BOOKS aprobados en el idioma) o si la API no responde.
 */
export async function getShowcase(locale: Locale) {
  try {
    const { open, books } = await catalogApi('catalogShowcase', { query: { locale } });
    if (!open) return [];
    return books.map((book) => ({
      ...book,
      cover: `${PUBLIC_API_URL}${book.cover}`,
      pages: book.pages.map((page) => ({ ...page, image: `${PUBLIC_API_URL}${page.image}` })),
    }));
  } catch {
    return [];
  }
}

export type ShowcaseBookView = Awaited<ReturnType<typeof getShowcase>>[number];

/**
 * «Hojeá las primeras páginas» (DECISIONS 405): las aprobadas de cada cuento, con las URLs de la
 * API. Si la API no responde, la ficha se ve como siempre.
 */
export async function getStoryPreviews(locale: Locale) {
  try {
    const { previews } = await catalogApi('catalogPreviews', { query: { locale } });
    return previews.map((preview) => ({
      ...preview,
      cover: `${PUBLIC_API_URL}${preview.cover}`,
      pages: preview.pages.map((page) => ({ ...page, image: `${PUBLIC_API_URL}${page.image}` })),
    }));
  } catch {
    return [];
  }
}

export type StoryPreviewView = Awaited<ReturnType<typeof getStoryPreviews>>[number];
