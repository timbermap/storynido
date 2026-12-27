import { DEFAULT_LOCALE, LOCALES } from '@storynido/shared';
import { defineRouting } from 'next-intl/routing';

/**
 * Rutas por idioma (/es, /en, /pt) con slugs traducidos.
 * Las carpetas de `app/[locale]` usan los nombres internos (izquierda).
 */
export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  localePrefix: 'always',
  // Sin cookie automática: next-intl la guardaba al visitar cualquier página en un idioma y desde
  // ahí ignoraba la IP. La elección a mano la guarda la web (lib/locale-choice).
  localeCookie: false,
  // Sin cabecera `Link` con hreflang: next-intl la arma con el mismo slug en los tres idiomas
  // (/pt/eventos/temas/graduacion, /en/blog/<slug en español>) y con un x-default sin idioma que
  // redirige con 307. Google rastreaba esas URLs: 404 y «Google eligió otra canónica». El hreflang
  // correcto ya va en el <head> de cada página (lib/seo, DECISIONS 362).
  alternateLinks: false,
  pathnames: {
    '/': '/',
    // Solo desarrollo: la home con sesión con datos de prueba (da 404 en producción).
    '/dev-home': '/dev-home',
    // Líneas comerciales: una landing por público (DECISIONS 102).
    '/families': { es: '/familias', en: '/families', pt: '/familias' },
    '/events': { es: '/eventos', en: '/events', pt: '/eventos' },
    '/professionals': { es: '/profesionales', en: '/professionals', pt: '/profissionais' },
    // Un catálogo por línea (estudio de catálogo): Familias, Celebraciones y Profesionales.
    '/families/stories': {
      es: '/familias/historias',
      en: '/families/stories',
      pt: '/familias/historias',
    },
    '/events/themes': { es: '/eventos/tematicas', en: '/events/themes', pt: '/eventos/temas' },
    // Celebraciones por ocasión (cumpleaños, graduación, bautizo…): lib/event-occasions.
    '/events/themes/[occasion]': {
      es: '/eventos/tematicas/[occasion]',
      en: '/events/themes/[occasion]',
      pt: '/eventos/temas/[occasion]',
    },
    '/professionals/templates': {
      es: '/profesionales/plantillas',
      en: '/professionals/templates',
      pt: '/profissionais/modelos',
    },
    // Plantillas por tipo de profesional (docentes, psicopedagogía, pediatría…): lib/professional-personas.
    '/professionals/templates/[persona]': {
      es: '/profesionales/plantillas/[persona]',
      en: '/professionals/templates/[persona]',
      pt: '/profissionais/modelos/[persona]',
    },
    '/stories': { es: '/historias', en: '/stories', pt: '/historias' },
    '/stories/[slug]': { es: '/historias/[slug]', en: '/stories/[slug]', pt: '/historias/[slug]' },
    '/lessons': { es: '/ensenanzas', en: '/lessons', pt: '/licoes' },
    '/lessons/[slug]': { es: '/ensenanzas/[slug]', en: '/lessons/[slug]', pt: '/licoes/[slug]' },
    '/blog': '/blog',
    '/blog/[slug]': '/blog/[slug]',
    '/legal/[document]': '/legal/[document]',
    '/login': { es: '/ingresar', en: '/login', pt: '/entrar' },
    '/login/finish': { es: '/ingresar/confirmar', en: '/login/finish', pt: '/entrar/confirmar' },
    '/account': { es: '/cuenta', en: '/account', pt: '/conta' },
    // Pack de cuentos prepagos (DECISIONS 404).
    '/pack': { es: '/pack-consultorio', en: '/practice-pack', pt: '/pacote-consultorio' },
    '/my-stories': { es: '/mis-cuentos', en: '/my-stories', pt: '/minhas-historias' },
    '/my-orders': { es: '/mis-pedidos', en: '/my-orders', pt: '/meus-pedidos' },
    '/my-stories/read/[orderId]': {
      es: '/mis-cuentos/leer/[orderId]',
      en: '/my-stories/read/[orderId]',
      pt: '/minhas-historias/ler/[orderId]',
    },
    '/my-stories/characters/new': {
      es: '/mis-cuentos/personajes/nuevo',
      en: '/my-stories/characters/new',
      pt: '/minhas-historias/personagens/novo',
    },
    '/my-stories/characters/[childId]': {
      es: '/mis-cuentos/personajes/[childId]',
      en: '/my-stories/characters/[childId]',
      pt: '/minhas-historias/personagens/[childId]',
    },
    '/create': { es: '/crear', en: '/create', pt: '/criar' },
    '/new': { es: '/nuevo', en: '/new', pt: '/novo' },
    '/faq': { es: '/preguntas-frecuentes', en: '/faq', pt: '/perguntas-frequentes' },
    // Cómo funciona: precios, entrega y formatos (DECISIONS 251).
    '/how-it-works': { es: '/como-funciona', en: '/how-it-works', pt: '/como-funciona' },
    // Personaje gratis sin cuenta (DECISIONS 379): el enlace de las redes.
    '/free-character': {
      es: '/personaje-gratis',
      en: '/free-character',
      pt: '/personagem-gratis',
    },
    '/create/[bookId]': { es: '/crear/[bookId]', en: '/create/[bookId]', pt: '/criar/[bookId]' },
    // Pago y pedido (la API arma la URL de vuelta del pago con estas mismas rutas).
    '/checkout/[bookId]': {
      es: '/pagar/[bookId]',
      en: '/checkout/[bookId]',
      pt: '/pagamento/[bookId]',
    },
    '/order/[orderId]': {
      es: '/pedido/[orderId]',
      en: '/order/[orderId]',
      pt: '/pedido/[orderId]',
    },
  },
});

export type AppPathname = keyof typeof routing.pathnames;
