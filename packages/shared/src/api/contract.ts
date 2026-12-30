import { PREVIEW_FEEDBACK_REASONS } from '../models/qa';
import { z } from 'zod';

import { countryCodeSchema } from '../countries';
import { currencySchema } from '../currency';
import { localeSchema } from '../i18n';

import { CARD_COPIES, CARD_PIECES } from '../models/print';
import { BOOK_FORMATS, bookFormatSchema } from '../models/common';
import { LESSON_GROUPS } from '../models/catalog';
import { avatarSchema, characterTraitsSchema, mustKeepSchema } from '../models/character';
import { channelSchema, personalizationSchema } from '../models/channels';
import { judgePanelSchema } from '../providers/judge-panel';
import { EVENT_TYPES } from '../models/events';
import { CONTENT_KEYS, SITE_MODES, aiConfigSchema } from '../models/config';
import {
  bookLengthSchema,
  contentTypeSchema,
  editorialConfigSchema,
  readingLevelSchema,
  textDensitySchema,
} from '../models/editorial';
import { adminConfigKindSchema, adminDocIdSchema } from '../models/admin-config';
import { addressSchema, bookStatusSchema } from '../models/commerce';
import { KIT_PIECES, eventPricingSchema, kitSelectionSchema } from '../models/kit';
import { accountTypeSchema, proProfileSchema } from '../models/users';
import { pipelineStepSchema } from '../models/pipeline';
import { PACK_OFFER_IDS, packStatusSchema } from '../models/packs';
import { BOOK_PROGRESS_STAGES, GENERATION_KINDS } from '../models/generation-times';
import { STORY_FONTS } from '../models/typography';
import { QUOTE_ERRORS, priceSnapshotSchema } from '../models/pricing';
import { priceTableRowSchema } from '../models/price-table';
import { CONTRACT_CLAUSES } from '../providers/order-contract';
import { PHOTO_STATUSES } from '../models/users';
import { orderStatusSchema } from '../order-status';
import { PHOTO_RULES, photoRejectionReasonSchema } from '../providers/photo';
import { roleSchema } from '../roles';
import { showcaseKindSchema, showcasePanelSchema, showcaseStatusSchema } from '../models/showcase';

/** Etapas del login que se cuentan (analítica propia: en el login no corre Google Analytics). */
/** `viewed`: alguien vio el panel de ingresar (sin método ni vía: `none`). */
export const LOGIN_STAGES = ['viewed', 'started', 'succeeded', 'failed'] as const;

/** Temas del formulario de contacto. */
export const CONTACT_TOPICS = [
  'order',
  'product',
  'events',
  'professionals',
  'privacy',
  'other',
] as const;

export const API_ERROR_CODES = [
  'bad_request',
  'validation_failed',
  'unauthorized',
  'forbidden',
  'app_check_failed',
  'not_found',
  'rate_limited',
  'maintenance',
  'unavailable_in_mode',
  /** Se alcanzó un límite (regeneraciones, vistas previas por día). */
  'limit_reached',
  /** Se alcanzó el tope semanal de vistas previas y ajustes. */
  'limit_reached_week',
  /** Ya se crearon las muestras completas incluidas de este libro (DECISIONS 284). */
  'limit_reached_book',
  'text_too_long',
  /** El cobrador rechazó el medio de pago (tarjeta rechazada): probar otro (DECISIONS 293). */
  'payment_declined',
  /** La IA no pudo generar (proveedor caído, control de calidad o moderación fallida). */
  'ai_unavailable',
  /** Se agotó el presupuesto diario de IA: vuelve a haber generación al día siguiente (UTC). */
  'ai_budget_exhausted',
  /** La foto no se pudo leer (la IA la rechazó): probar otra o elegir los rasgos. */
  'photo_unreadable',
  /** Hace falta una cuenta (no alcanza la sesión anónima). */
  'account_required',
  /** Personaje gratis: la conexión ya usó los de hoy (DECISIONS 379). */
  'free_ip_limit',
  /** El libro no se puede imprimir en este destino (formato, páginas o cantidad). */
  'print_unavailable',
  /** El admin exige sesión con verificación en dos pasos. */
  'mfa_required',
  'internal',
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

/** Formato único de error de la API. */
export const apiErrorSchema = z.object({
  error: z.object({
    code: z.enum(API_ERROR_CODES),
    message: z.string(),
    requestId: z.string().optional(),
    details: z.unknown().optional(),
  }),
});

export type ApiErrorBody = z.infer<typeof apiErrorSchema>;

export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.string(),
  version: z.string(),
});

export const siteConfigResponseSchema = z.object({
  mode: z.enum(SITE_MODES),
});

export const meResponseSchema = z.object({
  uid: z.string(),
  email: z.string().nullable(),
  role: roleSchema,
});

export const providerSettingsSchema = z.object({
  aiText: z.string(),
  aiImage: z.string(),
  payment: z.string(),
  print: z.string(),
  email: z.string(),
  storage: z.string(),
});

export const providersResponseSchema = z.object({
  active: providerSettingsSchema,
  available: z.record(z.string(), z.array(z.string())),
});

// --- Configuración de IA (admin) -----------------------------------------------

export const aiConfigUpdateSchema = aiConfigSchema
  .omit({ updatedAt: true, updatedBy: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0, { message: 'Nada para cambiar' });

export const adminSiteConfigResponseSchema = z.object({
  mode: z.enum(SITE_MODES),
  updatedAt: z.string().nullable(),
  updatedBy: z.string().nullable(),
});

export const adminAuditEntrySchema = z.object({
  id: z.string(),
  actorEmail: z.string().nullable(),
  action: z.string(),
  entity: z.string(),
  entityId: z.string(),
  before: z.record(z.string(), z.unknown()).nullable(),
  after: z.record(z.string(), z.unknown()).nullable(),
  at: z.string(),
});

export type AdminAuditEntry = z.infer<typeof adminAuditEntrySchema>;

// --- Operaciones (fase 15) ---------------------------------------------------------

export const adminOrderSummarySchema = z.object({
  id: z.string(),
  status: orderStatusSchema,
  channel: z.string(),
  country: z.string(),
  currency: z.string(),
  totalMinor: z.number(),
  formats: z.array(z.string()),
  customerEmail: z.string().nullable(),
  createdAt: z.string().nullable(),
  failedStep: z.string().nullable(),
  error: z.string().nullable(),
  printProvider: z.string().nullable(),
});

export type AdminOrderSummary = z.infer<typeof adminOrderSummarySchema>;

export const adminOrderDetailSchema = adminOrderSummarySchema.extend({
  bookId: z.string(),
  bookTitle: z.string().nullable(),
  ownerUid: z.string(),
  items: z.array(z.object({ piece: z.string(), format: z.string(), quantity: z.number() })),
  amounts: z.object({
    subtotalMinor: z.number(),
    discountMinor: z.number(),
    shippingMinor: z.number(),
    taxMinor: z.number(),
    totalMinor: z.number(),
  }),
  discount: z.object({ reason: z.string().nullable(), label: z.string().nullable() }),
  shipping: z
    .object({
      name: z.string(),
      /** Calle y número (y piso o depto): lo que lleva la imprenta junto al nombre de quien recibe. */
      line1: z.string().optional(),
      line2: z.string().nullable().optional(),
      city: z.string(),
      state: z.string().nullable(),
      postalCode: z.string(),
      country: z.string(),
      /** ¿Tiene teléfono? (la imprenta lo exige; el número no se muestra en la lista). */
      hasPhone: z.boolean().optional(),
      /** Google Maps con el pin de quien compra o el lugar que eligió (null si la cargó a mano). */
      mapUrl: z.string().nullable().optional(),
      /** Quien compra movió el pin: la dirección escrita puede no coincidir con el punto. */
      pinMoved: z.boolean().optional(),
      /** El equipo revisó la dirección: la validación de Google no la frena. */
      reviewed: z.boolean().optional(),
    })
    .nullable(),
  payment: z.object({ provider: z.string(), paymentId: z.string().nullable() }),
  print: z
    .object({
      provider: z.string(),
      externalOrderId: z.string().nullable(),
      trackingNumber: z.string().nullable(),
      trackingUrl: z.string().nullable(),
    })
    .nullable(),
  printQuotes: z.array(
    z.object({
      provider: z.string(),
      totalCostUsdMinor: z.number().nullable(),
      error: z.string().nullable(),
    }),
  ),
  costs: z.object({
    revenueUsd: z.number(),
    taxUsd: z.number(),
    aiUsd: z.number(),
    printUsd: z.number(),
    /** Comisión de pago: la real si el procesador la informó; si no, la estimada. */
    feeUsd: z.number().default(0),
    /** Ingreso − impuestos − comisión − IA − impresión y envío. */
    marginUsd: z.number(),
    fxDate: z.string(),
  }),
  qa: z.array(z.object({ code: z.string(), at: z.string().nullable() })),
  /** Ilustraciones del libro (URLs de 15 minutos) para la revisión manual. */
  /**
   * Para comparar el personaje con la persona real: las fotos que subió el adulto (si no se
   * borraron) y el personaje aprobado. Solo en revisión manual; los enlaces vencen en 15 minutos.
   */
  reference: z
    .object({ photos: z.array(z.string()), character: z.string().nullable() })
    .nullable()
    .optional(),
  /** Mesa de jueces del libro entregado (26 nov); null si todavía no corrió o no aplica. */
  judgePanel: judgePanelSchema.nullable().optional(),
  /** PDF de revisión del libro completo (enlace de 15 minutos); null si aún no se armó. */
  previewBook: z
    .object({
      url: z.string(),
      missing: z.array(z.number()),
      overflow: z.array(z.string()),
      at: z.string().nullable(),
    })
    .nullable()
    .optional(),
  /** `url` es null si la página no se pudo pintar (`error` dice por qué). */
  pages: z.array(
    z.object({
      index: z.number(),
      url: z.string().nullable(),
      error: z.string().nullable().optional(),
      /** Lo que dice la página (la portada lleva el título), para revisar texto e imagen juntos. */
      text: z.string().nullable().optional(),
    }),
  ),
});

export type AdminOrderDetail = z.infer<typeof adminOrderDetailSchema>;

export const adminCustomerSchema = z.object({
  uid: z.string(),
  email: z.string().nullable(),
  createdAt: z.string().nullable(),
  accountType: z.string(),
  role: z.string(),
  orders: z.number(),
  /** Gastado por moneda (unidad mínima), solo pedidos que cuentan como venta. */
  spentByCurrency: z.record(z.string(), z.number()),
  /** Cantidad de perfiles de chicos (nunca sus datos). */
  children: z.number(),
});

const usdByKey = z.record(z.string(), z.number());

const funnelSchema = z.record(z.string(), z.number());

const productMetricsSchema = z.object({
  units: z.number(),
  revenueUsd: z.number(),
  taxUsd: z.number(),
  feeUsd: z.number(),
  aiUsd: z.number(),
  aiRedoUsd: z.number().default(0),
  printUsd: z.number(),
});

const styleMetricsSchema = z.object({
  chosen: z.number(),
  previews: z.number(),
  purchased: z.number(),
  revenueUsd: z.number(),
});

export const dayMetricsSchema = z.object({
  version: z.number().optional(),
  day: z.string(),
  final: z.boolean(),
  orders: z.number(),
  refunds: z.number(),
  revenueUsd: z.number(),
  netRevenueUsd: z.number(),
  revenueByCurrency: usdByKey,
  revenueUsdByCountry: usdByKey,
  ordersByChannel: usdByKey,
  avgTicketUsd: z.number(),
  previews: z.number(),
  conversionPct: z.number(),
  aiCostUsd: z.number(),
  printCostUsd: z.number(),
  marginUsd: z.number(),
  taxUsd: z.number(),
  paymentFeeUsd: z.number(),
  aiBooksUsd: z.number(),
  aiPreviewsUsd: z.number(),
  refundedUsd: z.number(),
  contributionUsd: z.number(),
  products: z.record(z.string(), productMetricsSchema),
  fxSource: z.string(),
  fxDate: z.string(),
  funnel: funnelSchema.optional(),
  funnelByChannel: z.record(z.string(), funnelSchema).optional(),
  styles: z.record(z.string(), styleMetricsSchema).optional(),
});

const metricsTotalsSchema = dayMetricsSchema
  .pick({
    orders: true,
    refunds: true,
    previews: true,
    revenueUsd: true,
    netRevenueUsd: true,
    aiCostUsd: true,
    printCostUsd: true,
    marginUsd: true,
    taxUsd: true,
    paymentFeeUsd: true,
    aiBooksUsd: true,
    aiPreviewsUsd: true,
    refundedUsd: true,
    contributionUsd: true,
    products: true,
    avgTicketUsd: true,
    conversionPct: true,
    revenueUsdByCountry: true,
  })
  .extend({
    funnel: funnelSchema,
    funnelByChannel: z.record(z.string(), funnelSchema),
    styles: z.record(z.string(), styleMetricsSchema).default({}),
    daysWithoutFunnel: z.number(),
  });

/** Lo que espera al admin en la portada Hoy (sin datos de chicos ni direcciones). */
export const attentionItemSchema = z.object({
  /** alert:<id> | review:<pedido> | stuck:<pedido> | quote:<id> | ai_budget. */
  id: z.string(),
  kind: z.enum([
    'payment_mismatch',
    'payment_dispute',
    'print_failed',
    'pipeline_failed',
    'alert',
    'review',
    'stuck',
    'quote',
    'ai_budget',
  ]),
  level: z.enum(['urgent', 'review', 'notice']),
  title: z.string(),
  orderId: z.string().nullable(),
  /** Desde cuándo espera (ISO), si se sabe. */
  since: z.string().nullable(),
  /** Pantalla del admin donde se resuelve. */
  href: z.string(),
  /** Solo los avisos (alert:…) se marcan como resueltos desde la portada. */
  resolvable: z.boolean(),
});

export type AttentionItem = z.infer<typeof attentionItemSchema>;

const paypalBalanceSchema = z.object({
  currency: z.string(),
  totalMinor: z.number().int(),
  availableMinor: z.number().int(),
  withheldMinor: z.number().int(),
});

const paypalTransactionSchema = z.object({
  id: z.string(),
  kind: z.enum(['payment', 'refund', 'withdrawal', 'dispute', 'other']),
  code: z.string(),
  status: z.string(),
  at: z.iso.datetime(),
  currency: z.string(),
  grossMinor: z.number().int(),
  feeMinor: z.number().int(),
  orderId: z.string().nullable(),
  relatedId: z.string().nullable(),
});

const paypalDisputeSchema = z.object({
  id: z.string(),
  status: z.string(),
  reason: z.string(),
  currency: z.string(),
  amountMinor: z.number().int(),
  createdAt: z.iso.datetime().nullable(),
  updatedAt: z.iso.datetime().nullable(),
  paymentId: z.string().nullable(),
  orderId: z.string().nullable(),
});

/** Un cobro de PayPal visto desde el pedido (lo que guardamos al capturar). */
const paypalOrderRowSchema = z.object({
  orderId: z.string(),
  status: orderStatusSchema,
  paidAt: z.iso.datetime().nullable(),
  /** Lo cobrado (USD, centavos). */
  totalMinor: z.number().int(),
  /** Comisión real guardada al cobrar; null en pedidos anteriores a este seguimiento. */
  feeMinor: z.number().int().nullable(),
  netMinor: z.number().int().nullable(),
  paymentId: z.string().nullable(),
  /** Contra PayPal: ok · falta (no aparece en PayPal) · monto (otro importe) · sin_datos. */
  match: z.enum(['ok', 'falta', 'monto', 'sin_datos']),
});

export const adminPaypalResponseSchema = z.object({
  /** Proveedor de pago activo en este entorno (el seguimiento solo tiene sentido con `paypal`). */
  activeProvider: z.string(),
  /** null cuando PayPal no está configurado en este entorno. */
  environment: z.enum(['sandbox', 'live']).nullable(),
  from: z.iso.datetime(),
  to: z.iso.datetime(),
  /** Nuestro lado: pedidos cobrados con PayPal. Sale de la base, siempre disponible. */
  ours: z.object({
    rows: z.array(paypalOrderRowSchema),
    grossMinor: z.number().int(),
    /** Suma de las comisiones conocidas y de cuántos cobros las tenemos. */
    feeMinor: z.number().int(),
    feeKnown: z.number().int(),
    netMinor: z.number().int(),
    refundedMinor: z.number().int(),
    refundedCount: z.number().int(),
  }),
  /** Lo que informa PayPal (solo lectura). Cada sección trae su error si falló. */
  live: z.object({
    balances: z.array(paypalBalanceSchema).nullable(),
    balancesError: z.string().nullable(),
    transactions: z.array(paypalTransactionSchema).nullable(),
    transactionsError: z.string().nullable(),
    disputes: z.array(paypalDisputeSchema).nullable(),
    disputesError: z.string().nullable(),
  }),
  /** Conciliación pedidos ↔ PayPal; null si no se pudieron leer los movimientos. */
  reconciliation: z
    .object({
      matched: z.number().int(),
      /** Cobrados en PayPal que no tienen pedido nuestro (¿webhook perdido?). */
      paypalOnly: z.array(
        z.object({
          id: z.string(),
          orderId: z.string().nullable(),
          grossMinor: z.number().int(),
          at: z.iso.datetime(),
        }),
      ),
    })
    .nullable(),
});

export type AdminPaypal = z.infer<typeof adminPaypalResponseSchema>;

const costStatsSchema = z.object({
  count: z.number(),
  avgUsd: z.number(),
  p50Usd: z.number(),
  p95Usd: z.number(),
});

export const aiCostReportSchema = z.object({
  byModel: z.array(
    z.object({ provider: z.string(), model: z.string(), calls: z.number(), totalUsd: z.number() }),
  ),
  perPreview: z.array(costStatsSchema.extend({ imageModel: z.string() })),
  perBook: z.array(costStatsSchema.extend({ imageModel: z.string() })),
});

export const adminAiConfigResponseSchema = z.object({
  config: aiConfigSchema.omit({ updatedAt: true, updatedBy: true }).extend({
    updatedAt: z.string().nullable(),
    updatedBy: z.string().nullable(),
  }),
  spentTodayUsd: z.number(),
  available: z.object({ text: z.array(z.string()), image: z.array(z.string()) }),
});

// --- Pipeline del pedido (admin) ------------------------------------------------

export const adminOrderPipelineResponseSchema = z.object({
  orderId: z.string(),
  status: orderStatusSchema,
  channel: channelSchema,
  pipeline: z.object({
    generation: z.number().int(),
    runId: z.string().nullable(),
    startedAt: z.string().nullable(),
    finishedAt: z.string().nullable(),
    failedStep: pipelineStepSchema.nullable(),
    error: z.string().nullable(),
  }),
  steps: z.array(
    z.object({
      name: pipelineStepSchema,
      status: z.string(),
      generation: z.number().int(),
      attempts: z.number().int(),
      durationMs: z.number().int().nullable(),
      error: z.string().nullable(),
      costUsdMicros: z.number().int(),
    }),
  ),
  costsUsdMicros: z.object({ ai: z.number(), print: z.number(), shipping: z.number() }),
});

export type AdminOrderPipeline = z.infer<typeof adminOrderPipelineResponseSchema>;

export const pipelineRequestResponseSchema = z.object({
  accepted: z.literal(true),
  requestId: z.string(),
});

export const devPaidOrderBodySchema = z.object({
  format: bookFormatSchema.default('digital'),
  quantity: z.number().int().min(1).max(500).default(1),
});

export const devPaidOrderResponseSchema = z.object({
  orderId: z.string(),
  requestId: z.string(),
});

// --- Checkout y pedidos ---------------------------------------------------------

const checkoutItemBodySchema = z.object({
  bookId: z.string().min(1),
  format: bookFormatSchema,
  country: countryCodeSchema,
  quantity: z.number().int().min(1).max(500).default(1),
  couponCode: z.string().trim().toUpperCase().max(32).nullable().default(null),
  /** Eventos: piezas del kit y copias (digital). Sin kit, es un libro. */
  kit: kitSelectionSchema.nullable().default(null),
  /** Pagar con un cuento del pack prepago (DECISIONS 404): el pedido queda en cero. */
  usePack: z.boolean().default(false),
});

export const checkoutQuoteBodySchema = checkoutItemBodySchema.extend({
  /** Recompra: cotizar el libro ya generado de ese pedido (sin vista previa vigente). */
  sourceOrderId: z.string().min(1).nullable().default(null),
  /** Impreso: con la dirección completa se cotiza con las imprentas (envío real). */
  shippingAddress: addressSchema.nullable().default(null),
});

export const checkoutQuoteResponseSchema = z.object({
  snapshot: priceSnapshotSchema,
  couponError: z.enum(QUOTE_ERRORS).nullable(),
  /** Formatos que este libro admite (páginas y país): el pago no ofrece los demás. */
  availableFormats: z.array(bookFormatSchema).optional(),
  /**
   * Precio exacto del libro (sin envío) en cada formato que admite: lo que dicen las tarjetas
   * del checkout, el mismo número que el renglón del libro en el resumen.
   */
  formatPrices: z
    .array(z.object({ format: bookFormatSchema, amountMinor: z.number().int().nonnegative() }))
    .optional(),
  /** Moneda de referencia del país del pedido (el de envío, en un impreso). */
  local: z.object({ currency: currencySchema, rate: z.number().positive() }).nullish(),
  /** Pack con cuentos que cubre este libro (DECISIONS 404): el checkout ofrece usarlo. */
  pack: z
    .object({
      remaining: z.number().int().nonnegative(),
      size: z.number().int().positive(),
      validUntil: z.string(),
    })
    .nullish(),
});

/** Tarjetas impresas del kit (DECISIONS 140): un pedido aparte, de las piezas de un kit ya comprado. */
export const cardsOrderBodySchema = z.object({
  sourceOrderId: z.string().min(1),
  cards: z
    .array(
      z.object({
        piece: z.enum(CARD_PIECES),
        copies: z.number().int().min(CARD_COPIES.min).max(CARD_COPIES.max),
      }),
    )
    .min(1)
    .refine((cards) => new Set(cards.map((card) => card.piece)).size === cards.length, {
      message: 'Pieza repetida',
    }),
  country: countryCodeSchema,
  /** Con la dirección completa se cotiza con la imprenta (envío real). */
  shippingAddress: addressSchema.nullable().default(null),
  couponCode: z.string().trim().toUpperCase().max(32).nullable().default(null),
  analyticsConsent: z.boolean().default(false),
  /** Idioma de la página (DECISIONS 383): la vuelta del pago sigue en ese idioma. */
  siteLocale: localeSchema.nullable().default(null),
});

export const createCheckoutBodySchema = checkoutItemBodySchema.extend({
  /**
   * Idioma de la página desde la que se paga: la vuelta del pago (y la página del pedido) siguen en
   * ese idioma aunque el libro esté en otro (DECISIONS 383). Sin él, el del libro.
   */
  siteLocale: localeSchema.nullable().default(null),
  shippingAddress: addressSchema.nullable().default(null),
  gift: z
    .object({ isGift: z.boolean(), message: z.string().trim().max(500).nullable() })
    .default({ isGift: false, message: null }),
  analyticsConsent: z.boolean().default(false),
});

export const createCheckoutResponseSchema = z.object({
  orderId: z.string(),
  checkoutUrl: z.string(),
});

const generationEstimateSchema = z.object({
  typicalSeconds: z.number().nonnegative(),
  slowSeconds: z.number().nonnegative(),
  samples: z.number().int().nonnegative(),
});

/** Cuánto suele tardar cada tipo de generación (DECISIONS 262). */
export const generationTimesResponseSchema = z.object({
  times: z.record(z.enum(GENERATION_KINDS), generationEstimateSchema),
});

export type GenerationTimesResponse = z.infer<typeof generationTimesResponseSchema>;

/** Avance del libro completo mientras se crea. */
export const bookProgressSchema = z.object({
  fraction: z.number().min(0).max(1),
  stage: z.enum(BOOK_PROGRESS_STAGES),
  pagesDone: z.number().int().nonnegative().nullable(),
  pagesTotal: z.number().int().nonnegative().nullable(),
  remainingSeconds: z.number().nonnegative(),
  late: z.boolean(),
});

export const publicOrderSchema = z.object({
  orderId: z.string(),
  bookId: z.string(),
  status: orderStatusSchema,
  items: z.array(
    z.object({ format: bookFormatSchema.or(z.literal('card')), quantity: z.number().int() }),
  ),
  priceSnapshot: priceSnapshotSchema.nullable(),
  createdAt: z.string(),
  /** El pago se puede simular (solo fuera de producción, con el proveedor simulado). */
  canSimulatePayment: z.boolean(),
  /** La imprenta simulada puede avanzar un paso (solo fuera de producción). */
  canSimulatePrint: z.boolean(),
  /** El PDF digital ya se puede descargar. */
  canDownload: z.boolean(),
  /** Ya hay comprobante de compra (PDF) para bajar. */
  canReceipt: z.boolean().default(false),
  /** Archivos digitales que se pueden descargar (el libro, cada pieza del kit y el ZIP). */
  files: z.array(z.string()),
  /** Ya se puede opinar (digital listo o impreso entregado). */
  canReview: z.boolean(),
  review: z.object({ rating: z.number().int(), comment: z.string().nullable() }).nullable(),
  tracking: z.object({ number: z.string().nullable(), url: z.string().nullable() }).nullable(),
  /** Mientras se crea el libro: cuánto va y cuánto suele faltar. */
  progress: bookProgressSchema.nullable().default(null),
});

export type PublicOrder = z.infer<typeof publicOrderSchema>;

// --- Vista previa ---------------------------------------------------------------

export const PREVIEW_PAGE_TEXT_MAX = 800;

const bookParamsSchema = z.object({ bookId: z.string().min(1).max(128) });

/** "cover" o el índice de una página ilustrada ("0", "1"). */
export const previewTargetSchema = z.union([
  z.literal('cover'),
  z.coerce.number().int().min(0).max(40),
]);

export const publicPreviewSchema = z.object({
  bookId: z.string(),
  status: z.enum(['draft', 'preview_queued', 'preview_generating', 'preview_ready', 'ordered']),
  /** Motivo del último intento fallido, si lo hubo. */
  error: z.string().nullable(),
  preview: z
    .object({
      /** "character": falta aprobar el personaje; "complete": portada y páginas ilustradas. */
      stage: z.enum(['character', 'complete']),
      title: z.string(),
      coverUrl: z.string().nullable(),
      /**
       * Celebraciones: la portada limpia, para la invitación gratis de WhatsApp que arma el navegador
       * con la franja de StoryNido (al pagar sale sin franja). Falta en las otras líneas.
       */
      invitationArtUrl: z.string().nullable().optional(),
      character: z
        .object({
          imageUrl: z.string(),
          traits: characterTraitsSchema,
          mustKeep: mustKeepSchema,
          approved: z.boolean(),
          /** Es su dibujo de siempre (del perfil): se puede ajustar desde ahí. */
          fromDrawing: z.boolean().optional(),
          /** La foto parece de otra edad que la del cuento (aviso antes de pagar). */
          ageMismatch: z
            .object({ apparent: z.string(), entered: z.number() })
            .nullable()
            .optional(),
        })
        .nullable(),
      /** Dedicatoria tal cual irá en el libro (página fija). */
      dedication: z.string().nullable(),
      /** Todas las páginas del cuento; solo las primeras tienen ilustración en la muestra. */
      pages: z.array(
        z.object({
          index: z.number().int(),
          text: z.string(),
          imageUrl: z.string().nullable(),
          /**
           * Armado de la página en el libro (page-layout.ts): el visor la muestra igual. Un armado
           * que esta versión de la web no conoce queda sin armado en vez de romper la muestra
           * (19 nov 2026: la API nueva salió antes que la web y la muestra dio «Algo salió mal»).
           */
          layout: z
            .object({
              kind: z.enum(['facing', 'band', 'calm', 'vignette', 'strip', 'overlay']),
              side: z.enum(['top', 'bottom']),
              /** Alto (%) de la zona libre para el texto y letra (pt) con que entra (DECISIONS 300). */
              zonePct: z.number().optional(),
              fontPt: z.number().optional(),
              /** Forma del dibujo de una página `band` (DECISIONS 354). */
              art: z.enum(['4:3', '1:1']).optional(),
            })
            .optional()
            .catch(undefined),
        }),
      ),
      totalPages: z.number().int(),
      /** Letra del cuento según la edad (la misma del PDF); falta en las muestras anteriores. */
      typography: z
        .object({
          font: z.enum(STORY_FONTS),
          minPt: z.number(),
          maxPt: z.number(),
          uppercase: z.boolean(),
        })
        .optional(),
      /** El borrador cambió (historia, estilo, personaje u opciones) después de generarla. */
      stale: z.boolean(),
      generatedAt: z.string(),
    })
    .nullable(),
  regenerationsLeft: z.number().int().nonnegative(),
  /** Muestras gratis que le quedan hoy a la persona (el cupo diario); se avisa antes de bloquear. */
  previewsLeftToday: z.number().int().nonnegative().optional(),
});

export type PublicPreview = z.infer<typeof publicPreviewSchema>;

// --- Catálogo público -----------------------------------------------------------

export const publicStorySchema = z.object({
  slug: z.string(),
  title: z.string(),
  summary: z.string(),
  excerpt: z.string(),
  ageMin: z.number().int(),
  ageMax: z.number().int(),
  tags: z.array(z.string()),
  pageCount: z.number().int(),
  coverImage: z.string(),
  /** Título partido alrededor del nombre ("La aventura de" / "") para la portada con título; null si no lo lleva. */
  titleParts: z.object({ before: z.string(), after: z.string() }).nullable().optional(),
  /** La portada trae el tercio superior vacío: el título se superpone (DECISIONS 157). */
  coverTitleOverlay: z.boolean().optional(),
  coverInk: z.enum(['dark', 'light']).optional(),
  /** Maquetación del título sobre la portada: A centrado, B a la izquierda, C con el nombre en arco. */
  coverLayout: z.enum(['A', 'B', 'C']).optional(),
  /** Portada de la versión Profesionales, si la historia tiene una. */
  coverImagePro: z.string().nullable().optional(),
  titlePro: z.string().nullable().optional(),
  /** Nombre del elenco que protagoniza la portada. */
  castName: z.string().optional(),
  defaultStyle: z.string().nullable().optional(),
  samplePages: z.array(z.string()),
  lengths: z.array(bookLengthSchema),
  textDensities: z.array(textDensitySchema),
  readingLevels: z.array(readingLevelSchema),
  contentTypes: z.array(contentTypeSchema),
  channels: z.array(channelSchema),
  collectionIds: z.array(z.string()),
  personalization: personalizationSchema,
  /** Objetivos propios de la historia, en el idioma pedido (vacío si no tiene). */
  objectives: z.array(z.string()).optional(),
  suggestedLessons: z.array(z.string()).optional(),
});

export type PublicStory = z.infer<typeof publicStorySchema>;

export const publicCollectionSchema = z.object({
  slug: z.string(),
  channel: channelSchema,
  name: z.string(),
  description: z.string(),
  topics: z.array(z.string()),
  /** Celebraciones: la ocasión de la colección, si no es una temática de cumpleaños. */
  eventType: z.enum(EVENT_TYPES).optional(),
});

export type PublicCollection = z.infer<typeof publicCollectionSchema>;

export const publicLessonSchema = z.object({
  slug: z.string(),
  group: z.enum(LESSON_GROUPS),
  name: z.string(),
  headline: z.string(),
  description: z.string(),
  ageMin: z.number().int(),
  ageMax: z.number().int(),
  /** La historia hecha para esta enseñanza (slug), si existe. */
  featuredStory: z.string().nullable().optional(),
});

export type PublicLesson = z.infer<typeof publicLessonSchema>;

/** Libro de ejemplo aprobado por la mesa, como lo ve la web (DECISIONS 348). */
export const publicShowcaseBookSchema = z.object({
  id: z.string(),
  storySlug: z.string(),
  channel: channelSchema,
  title: z.string(),
  childName: z.string(),
  age: z.number().int(),
  styleSlug: z.string(),
  /** Rutas de la API (relativas): la tapa y las páginas armadas, tal cual salieron. */
  cover: z.string(),
  pages: z.array(z.object({ image: z.string(), text: z.string() })),
});
export type PublicShowcaseBook = z.infer<typeof publicShowcaseBookSchema>;

/**
 * «Hojeá las primeras páginas» de un cuento (DECISIONS 405): la tapa y las primeras páginas de un
 * libro de ejemplo con un chico inventado; `totalPages` dice cuántas tiene el cuento entero.
 */
export const publicStoryPreviewSchema = publicShowcaseBookSchema.extend({
  totalPages: z.number().int(),
  /** Lo que contó la familia (la travesura), si el cuento se arma con eso. */
  anecdote: z.string().nullable(),
});
export type PublicStoryPreview = z.infer<typeof publicStoryPreviewSchema>;

export const adminShowcaseBookSchema = z.object({
  id: z.string(),
  kind: showcaseKindSchema,
  storySlug: z.string(),
  channel: channelSchema,
  locale: localeSchema,
  title: z.string(),
  childName: z.string(),
  age: z.number().int(),
  styleSlug: z.string(),
  /** URLs firmadas de corta duración para revisar el libro antes de aprobarlo. */
  cover: z.string().nullable(),
  pages: z.array(z.object({ image: z.string().nullable(), text: z.string() })),
  totalPages: z.number().int().nullable(),
  panel: showcasePanelSchema,
  source: z.object({
    report: z.string(),
    caseId: z.string(),
    run: z.number().int(),
    arm: z.string().nullable(),
  }),
  eligible: z.boolean(),
  reasons: z.array(z.string()),
  status: showcaseStatusSchema,
  reviewedBy: z.string().nullable(),
  reviewedAt: z.string().nullable(),
  createdAt: z.string().nullable(),
});
export type AdminShowcaseBook = z.infer<typeof adminShowcaseBookSchema>;

export const publicStyleSchema = z.object({
  slug: z.string(),
  name: z.string(),
  sampleImage: z.string().nullable(),
  contentTypes: z.array(contentTypeSchema),
});

export const publicCountrySchema = z.object({
  code: countryCodeSchema,
  currency: currencySchema,
  defaultLocale: localeSchema,
  /** Hay una imprenta probada para este país (si no, solo digital). */
  printed: z.boolean().default(false),
});

export const offerFormatSchema = z.object({
  format: z.enum(BOOK_FORMATS),
  name: z.string(),
  pageCount: z.number().int(),
  /** El más barato del formato (su extensión más corta), sin envío: el «desde». */
  amountMinor: z.number().int().nonnegative(),
  /** Impreso: el envío se suma con la dirección. */
  estimated: z.boolean().default(false),
});

/** Lo que se puede comprar en un país: formatos, precios, envío e impuestos. */
export const offerSchema = z.object({
  country: countryCodeSchema,
  available: z.boolean(),
  currency: currencySchema,
  taxBasisPoints: z.number().int(),
  taxIncludedInPrice: z.boolean(),
  shipping: z.object({
    costMinor: z.number().int().nonnegative(),
    etaDaysMin: z.number().int().nonnegative(),
    etaDaysMax: z.number().int().nonnegative(),
    /** El envío se cotiza con la dirección de cada pedido (no hay costo fijo). */
    quoted: z.boolean().default(false),
  }),
  formats: z.array(offerFormatSchema),
  /**
   * Precio exacto del libro digital según la extensión (más páginas, más IA): el «desde» de
   * cada historia parte de su extensión más corta.
   */
  lengthPrices: z
    .array(
      z.object({
        length: bookLengthSchema,
        /** Tipo de contenido (las actividades tienen menos páginas generadas). */
        contentType: contentTypeSchema.optional(),
        amountMinor: z.number().int(),
      }),
    )
    .default([]),
  /** Lo mismo con el descuento base del perfil profesional (lo que de verdad paga). */
  proLengthPrices: z
    .array(
      z.object({
        length: bookLengthSchema,
        contentType: contentTypeSchema.optional(),
        amountMinor: z.number().int(),
      }),
    )
    .default([]),
  /**
   * Precio exacto del impreso (sin envío) por formato y extensión, con la imprenta de referencia
   * del país. `proAmountMinor`: con el descuento base de las cuentas profesionales.
   */
  printLengthPrices: z
    .array(
      z.object({
        format: z.enum(BOOK_FORMATS),
        length: bookLengthSchema,
        contentType: contentTypeSchema.optional(),
        amountMinor: z.number().int(),
        proAmountMinor: z.number().int(),
      }),
    )
    .default([]),
  /**
   * Moneda local del país, solo como referencia (todo se cobra en dólares; DECISIONS 097):
   * unidades por dólar del día. Null si el país usa dólares o no hay cotización.
   */
  local: z
    .object({ currency: currencySchema, rate: z.number().positive() })
    .nullable()
    .default(null),
  /** El país vende impresos pero la imprenta todavía no está habilitada: solo digital. */
  printUnavailable: z.boolean().default(false),
});

export type Offer = z.infer<typeof offerSchema>;

export const publicContentSchema = z.object({
  key: z.enum(CONTENT_KEYS),
  locale: localeSchema,
  title: z.string(),
  /** Markdown. */
  body: z.string(),
  updatedAt: z.iso.datetime(),
});

export type PublicContent = z.infer<typeof publicContentSchema>;

const localeQuerySchema = z.object({ locale: localeSchema });

// --- Fotos del protagonista ------------------------------------------------------

export const publicPhotoSchema = z.object({
  id: z.string(),
  bookId: z.string().nullable(),
  status: z.enum(PHOTO_STATUSES),
  rejectionReasons: z.array(photoRejectionReasonSchema),
  /** URL firmada de corta duración de la versión procesada (solo fotos válidas). */
  previewUrl: z.string().nullable(),
  createdAt: z.iso.datetime(),
});

export type PublicPhoto = z.infer<typeof publicPhotoSchema>;

/** El dibujo de un personaje en su perfil: uno nuevo por aprobar y lo que se puede ajustar. */
export const characterDrawingSchema = z.object({
  /** Dibujo nuevo, todavía sin aprobar (URL firmada, 30 min). */
  candidateUrl: z.string().nullable(),
  /** Rasgos del último dibujo (para «Ajustar el parecido»). */
  traits: characterTraitsSchema.nullable(),
  mustKeep: mustKeepSchema,
  /** Tiene fotos vigentes o rasgos elegidos: se le puede crear o actualizar el dibujo. */
  canDraw: z.boolean(),
  /**
   * Otras versiones del dibujo nuevo para elegir (quien ya compró recibe 3; DECISIONS 289). URL
   * firmadas, 30 min.
   */
  alternativeUrls: z.array(z.string()).default([]),
});

export type CharacterDrawing = z.infer<typeof characterDrawingSchema>;

export const characterDrawingResponseSchema = characterDrawingSchema.extend({
  /** El dibujo actual del personaje (URL firmada, 30 min). */
  imageUrl: z.string().nullable(),
  /**
   * Personaje gratis sin cuenta (DECISIONS 379): el dibujo nuevo sin la marca de agua en mosaico,
   * para armar en el navegador la imagen con la franja de StoryNido. Null con cuenta.
   */
  shareImageUrl: z.string().nullable().default(null),
});

export const signedUploadSchema = z.object({
  url: z.string(),
  headers: z.record(z.string(), z.string()),
  expiresAt: z.iso.datetime(),
});

export type RouteAccess = 'public' | 'user' | 'admin' | 'superadmin';

export interface ApiRoute {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Con parámetros estilo `/v1/books/:bookId`. */
  path: string;
  access: RouteAccess;
  summary: string;
  params?: z.ZodType;
  body?: z.ZodType;
  query?: z.ZodType;
  response: z.ZodType;
}

/** Pasos del embudo público que cuenta el panel de visitas (solo con consentimiento de analítica). */
export const TRAFFIC_EVENTS = [
  'create_started',
  'preview_created',
  'begin_checkout',
  'purchase',
] as const;
export type TrafficEvent = (typeof TRAFFIC_EVENTS)[number];

/** Redes sociales cuyos números lee el panel de Marketing (solo lectura, por sus APIs). */
export const SOCIAL_NETWORKS = ['pinterest', 'instagram', 'facebook', 'tiktok'] as const;
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];
/** Cuentas de StoryNido en cada red. */
export const SOCIAL_HANDLES: Record<SocialNetwork, string> = {
  pinterest: 'storynido',
  instagram: 'storynido',
  /** La página «StoryNido · Cuentos para niños» (el panel enlaza por su ID). */
  facebook: 'StoryNido · Cuentos para niños',
  tiktok: 'storynido.redes',
};

const socialDaySchema = z.object({
  day: z.string(),
  followers: z.number().nullable(),
  impressions: z.number().nullable(),
  reach: z.number().nullable(),
  clicks: z.number().nullable(),
});
const socialVideoSchema = z.object({
  id: z.string(),
  title: z.string(),
  createdAt: z.string().nullable(),
  url: z.string().nullable(),
  views: z.number().nullable(),
  likes: z.number().nullable(),
  comments: z.number().nullable(),
  shares: z.number().nullable(),
});
/** Dirección de vuelta de TikTok y Pinterest: siempre /social del admin (https, o localhost en desarrollo). */
const socialRedirectUri = z
  .string()
  .max(200)
  .regex(/^(https:\/\/[a-z0-9.-]+|http:\/\/localhost:\d+)\/social$/);
const socialNetworkSchema = z.object({
  network: z.enum(SOCIAL_NETWORKS),
  handle: z.string(),
  /** Hay credenciales cargadas en el servidor para esta red. */
  connected: z.boolean(),
  lastRunAt: z.string().nullable(),
  /** Mensaje del último error al leer la red (token vencido, permiso, etc.). */
  error: z.string().nullable(),
  followers: z.number().nullable(),
  followersChange: z.number().nullable(),
  /** Suma del período; null si la red nunca informó ese número. */
  impressions: z.number().nullable(),
  reach: z.number().nullable(),
  clicks: z.number().nullable(),
  profileVisits: z.number().nullable(),
  /** TikTok: vistas acumuladas de los últimos videos (no es un número diario). */
  videoViews: z.number().nullable(),
  /** Videos o publicaciones de la cuenta (TikTok: video_count, sin necesitar video.list). */
  posts: z.number().nullable().default(null),
  /** TikTok: «me gusta» acumulados de la cuenta. */
  likes: z.number().nullable(),
  /** TikTok: los últimos videos con sus números. */
  videos: z.array(socialVideoSchema),
  /** El servidor tiene las claves de la app para mostrar «Conectar» (TikTok, Pinterest). */
  canAuthorize: z.boolean(),
  daily: z.array(socialDaySchema),
});

const trafficRowSchema = z.object({ key: z.string(), views: z.number(), entries: z.number() });
const trafficFunnelRowSchema = z.object({
  key: z.string(),
  entries: z.number(),
  create_started: z.number(),
  preview_created: z.number(),
  begin_checkout: z.number(),
  purchase: z.number(),
});

/** Contrato compartido entre la API (Fastify) y los clientes (web, admin). */
/** Oferta pública del pack de cuentos prepagos (DECISIONS 404). */
export const packOfferSchema = z.object({
  id: z.enum(PACK_OFFER_IDS),
  size: z.number().int().positive(),
  priceMinor: z.number().int().positive(),
  unitMinor: z.number().int().positive(),
  currency: z.literal('USD'),
  validityDays: z.number().int().positive(),
  refundDays: z.number().int().positive(),
});

export const publicPackSchema = z.object({
  id: z.string(),
  offerId: z.enum(PACK_OFFER_IDS),
  status: packStatusSchema,
  size: z.number().int().positive(),
  remaining: z.number().int().nonnegative(),
  priceMinor: z.number().int().positive(),
  paidAt: z.string().nullable(),
  validUntil: z.string().nullable(),
  /** Se puede usar hoy (pagado, con cuentos y sin vencer). */
  usable: z.boolean(),
});

export type PublicPack = z.infer<typeof publicPackSchema>;

export const buyPackBodySchema = z.object({
  offerId: z.enum(PACK_OFFER_IDS).default('consultorio-10'),
  analyticsConsent: z.boolean().default(false),
  siteLocale: localeSchema.nullable().default(null),
});

export const apiRoutes = {
  health: {
    method: 'GET',
    path: '/health',
    access: 'public',
    summary: 'Estado del servicio',
    response: healthResponseSchema,
  },
  siteConfig: {
    method: 'GET',
    path: '/v1/site-config',
    access: 'public',
    summary: 'Modo actual del sitio (en vivo, mantenimiento, solo vista previa)',
    response: siteConfigResponseSchema,
  },
  generationTimes: {
    method: 'GET',
    path: '/v1/generation-times',
    access: 'public',
    summary: 'Cuánto suele tardar cada tipo de generación (tiempos reales recientes)',
    response: generationTimesResponseSchema,
  },
  me: {
    method: 'GET',
    path: '/v1/me',
    access: 'user',
    summary: 'Usuario autenticado y su rol',
    response: meResponseSchema,
  },
  catalogStories: {
    method: 'GET',
    path: '/v1/catalog/stories',
    access: 'public',
    summary: 'Historias activas, opcionalmente filtradas por edad, línea comercial y colección',
    query: localeQuerySchema.extend({
      age: z.coerce.number().int().min(0).max(12).optional(),
      channel: channelSchema.optional(),
      collection: z.string().max(80).optional(),
    }),
    response: z.object({ stories: z.array(publicStorySchema) }),
  },
  catalogStory: {
    method: 'GET',
    path: '/v1/catalog/stories/:slug',
    access: 'public',
    summary: 'Detalle de una historia',
    params: z.object({ slug: z.string().min(1).max(80) }),
    query: localeQuerySchema,
    response: publicStorySchema,
  },
  catalogLessons: {
    method: 'GET',
    path: '/v1/catalog/lessons',
    access: 'public',
    summary: 'Enseñanzas activas (combinables con cualquier historia)',
    query: localeQuerySchema.extend({ age: z.coerce.number().int().min(0).max(12).optional() }),
    response: z.object({ lessons: z.array(publicLessonSchema) }),
  },
  catalogStyles: {
    method: 'GET',
    path: '/v1/catalog/styles',
    access: 'public',
    summary: 'Estilos de ilustración activos',
    query: localeQuerySchema,
    response: z.object({ styles: z.array(publicStyleSchema) }),
  },
  catalogShowcase: {
    method: 'GET',
    path: '/v1/catalog/showcase',
    access: 'public',
    summary:
      'Libros de ejemplo aprobados por la mesa; la sección se abre con SHOWCASE_MIN_BOOKS en el idioma',
    query: localeQuerySchema,
    response: z.object({ open: z.boolean(), books: z.array(publicShowcaseBookSchema) }),
  },
  catalogPreviews: {
    method: 'GET',
    path: '/v1/catalog/previews',
    access: 'public',
    summary:
      'Primeras páginas aprobadas de los cuentos del catálogo, una por cuento (DECISIONS 405)',
    query: localeQuerySchema,
    response: z.object({ previews: z.array(publicStoryPreviewSchema) }),
  },
  catalogCollections: {
    method: 'GET',
    path: '/v1/catalog/collections',
    access: 'public',
    summary: 'Colecciones activas, opcionalmente de una línea comercial',
    query: localeQuerySchema.extend({ channel: channelSchema.optional() }),
    response: z.object({ collections: z.array(publicCollectionSchema) }),
  },
  catalogEditorial: {
    method: 'GET',
    path: '/v1/catalog/editorial',
    access: 'public',
    summary: 'Extensiones, densidades de texto, niveles de lectura y tipos de contenido vigentes',
    response: editorialConfigSchema,
  },
  catalogCountries: {
    method: 'GET',
    path: '/v1/catalog/countries',
    access: 'public',
    summary: 'Países donde se vende',
    response: z.object({ countries: z.array(publicCountrySchema) }),
  },
  catalogOffer: {
    method: 'GET',
    path: '/v1/catalog/offer',
    access: 'public',
    summary: 'Formatos, precios, envío e impuestos de un país',
    query: localeQuerySchema.extend({ country: countryCodeSchema }),
    response: offerSchema,
  },
  catalogShippingEstimate: {
    method: 'GET',
    path: '/v1/catalog/shipping-estimate',
    access: 'public',
    summary:
      'Envío estimado de un libro impreso a un país (cotización de una dirección de ejemplo); null si no se puede estimar',
    query: z.object({
      country: countryCodeSchema,
      format: z.enum(['softcover', 'hardcover', 'booklet']),
    }),
    response: z.object({
      estimate: z
        .object({
          shippingUsdMinor: z.number().int().nonnegative(),
          etaDaysMin: z.number().int().nonnegative(),
          etaDaysMax: z.number().int().nonnegative(),
        })
        .nullable(),
    }),
  },
  catalogEventPricing: {
    method: 'GET',
    path: '/v1/catalog/event-pricing',
    access: 'public',
    summary:
      'Precio del kit de Eventos de un país (diseño y licencia por pieza); null si no se vende',
    query: z.object({ country: countryCodeSchema }),
    response: z.object({ pricing: eventPricingSchema.omit({ updatedAt: true }).nullable() }),
  },
  content: {
    method: 'GET',
    path: '/v1/content/:key',
    access: 'public',
    summary: 'Texto publicado (legales, preguntas frecuentes, banners) en un idioma',
    params: z.object({ key: z.enum(CONTENT_KEYS) }),
    query: localeQuerySchema,
    response: publicContentSchema,
  },
  createConsent: {
    method: 'POST',
    path: '/v1/consents',
    access: 'user',
    summary:
      'Registra el consentimiento del adulto responsable (con fecha, versión, IP y navegador)',
    body: z.object({
      type: z.enum(['photo_upload', 'guardian_authorization']).default('photo_upload'),
      textVersion: z.string().min(1).max(40),
      locale: localeSchema,
    }),
    response: z.object({ consentId: z.string() }),
  },
  createPhoto: {
    method: 'POST',
    path: '/v1/photos',
    access: 'user',
    summary: 'Prepara la subida de una foto y devuelve una URL firmada de corta duración',
    body: z
      .object({
        /** La foto es para un cuento… */
        bookId: z.string().min(1).optional(),
        /** …o solo para el personaje (su dibujo en el perfil, sin cuento). */
        childId: z.string().min(1).optional(),
        consentId: z.string().min(1),
        contentType: z.enum(PHOTO_RULES.allowedTypes),
        sizeBytes: z.number().int().positive().max(PHOTO_RULES.maxBytes),
      })
      .refine((body) => Boolean(body.bookId) !== Boolean(body.childId), {
        message: 'Indica el cuento o el personaje.',
      }),
    response: z.object({ photoId: z.string(), upload: signedUploadSchema }),
  },
  processPhoto: {
    method: 'POST',
    path: '/v1/photos/:photoId/process',
    access: 'user',
    summary: 'Valida (cara, luz, nitidez, contenido) y procesa la foto ya subida',
    params: z.object({ photoId: z.string().min(1) }),
    response: publicPhotoSchema,
  },
  bookPhotos: {
    method: 'GET',
    path: '/v1/books/:bookId/photos',
    access: 'user',
    summary: 'Fotos de un borrador con URLs de vista previa de corta duración',
    params: z.object({ bookId: z.string().min(1) }),
    response: z.object({ photos: z.array(publicPhotoSchema) }),
  },
  deletePhoto: {
    method: 'DELETE',
    path: '/v1/photos/:photoId',
    access: 'user',
    summary: 'Borra la foto de inmediato (archivo original, procesado y metadatos)',
    params: z.object({ photoId: z.string().min(1) }),
    response: z.object({ deleted: z.literal(true) }),
  },
  mergeAnonymous: {
    method: 'POST',
    path: '/v1/me/merge-anonymous',
    access: 'user',
    summary:
      'Pasa a la cuenta actual los borradores creados sin cuenta (sesión anónima) y borra esa sesión',
    body: z.object({ anonymousIdToken: z.string().min(10).max(4096) }),
    response: z.object({
      moved: z.object({
        books: z.number().int(),
        children: z.number().int(),
        photos: z.number().int(),
        consents: z.number().int(),
      }),
    }),
  },
  generatePreview: {
    method: 'POST',
    path: '/v1/books/:bookId/preview',
    access: 'user',
    summary:
      'Genera la vista previa gratis (texto, portada y dos páginas con marca de agua). Responde al terminar',
    params: bookParamsSchema,
    response: publicPreviewSchema,
  },
  bookPreview: {
    method: 'GET',
    path: '/v1/books/:bookId/preview',
    access: 'user',
    summary: 'Vista previa con URLs de imágenes de corta duración',
    params: bookParamsSchema,
    response: publicPreviewSchema,
  },
  updatePreviewPage: {
    method: 'PATCH',
    path: '/v1/books/:bookId/preview/pages/:index',
    access: 'user',
    summary: 'Edita el texto de una página (se modera antes de guardarlo)',
    params: bookParamsSchema.extend({ index: z.coerce.number().int().min(0).max(40) }),
    body: z.object({ text: z.string().trim().min(1).max(PREVIEW_PAGE_TEXT_MAX) }),
    response: publicPreviewSchema,
  },
  approveCharacter: {
    method: 'POST',
    path: '/v1/books/:bookId/preview/character/approve',
    access: 'user',
    summary:
      'El adulto aprueba al personaje ("¿Es él / es ella?") y se ilustran la portada y las primeras páginas',
    params: bookParamsSchema,
    response: publicPreviewSchema,
  },
  updateCharacter: {
    method: 'PUT',
    path: '/v1/books/:bookId/preview/character',
    access: 'user',
    summary:
      'Ajusta el parecido del personaje (rasgos, los que no pueden cambiar y una nota corta); vuelve a dibujar la lámina (cuenta como ajuste del libro y para los topes por día y por semana)',
    params: bookParamsSchema,
    body: z.object({
      traits: characterTraitsSchema,
      mustKeep: mustKeepSchema,
      /** «Ajustar el parecido»: qué corregir, en pocas palabras (se modera; va al prompt). */
      note: z.string().trim().max(120).nullable().default(null),
    }),
    response: publicPreviewSchema,
  },
  previewFeedback: {
    method: 'POST',
    path: '/v1/books/:bookId/preview/feedback',
    access: 'user',
    summary: '"¿Qué mejorarías?" después de la muestra: uno o más motivos, sin texto libre',
    params: bookParamsSchema,
    body: z.object({ reasons: z.array(z.enum(PREVIEW_FEEDBACK_REASONS)).min(1).max(5) }),
    response: z.object({ saved: z.literal(true) }),
  },
  deleteDraft: {
    method: 'DELETE',
    path: '/v1/books/:bookId',
    access: 'user',
    summary: 'Borra un borrador sin comprar (con su muestra y sus imágenes)',
    params: bookParamsSchema,
    response: z.object({ deleted: z.literal(true) }),
  },
  regeneratePreviewIllustration: {
    method: 'POST',
    path: '/v1/books/:bookId/preview/illustrations/:target/regenerate',
    access: 'user',
    summary: 'Regenera la portada o una página ilustrada (con límite por libro)',
    params: bookParamsSchema.extend({ target: previewTargetSchema }),
    response: publicPreviewSchema,
  },
  adminSiteConfig: {
    method: 'GET',
    path: '/v1/admin/site-config',
    access: 'admin',
    summary: 'Modo del sitio con quién y cuándo lo cambió',
    response: adminSiteConfigResponseSchema,
  },
  updateSiteConfig: {
    method: 'PUT',
    path: '/v1/admin/site-config',
    access: 'admin',
    summary: 'Cambia el modo del sitio en vivo, sin redeploy (queda en auditoría)',
    body: z.object({ mode: z.enum(SITE_MODES) }),
    response: adminSiteConfigResponseSchema,
  },
  adminConfigList: {
    method: 'GET',
    path: '/v1/admin/config/:kind',
    access: 'admin',
    summary: 'Documentos de configuración del negocio (países, precios, cupones, promociones…)',
    params: z.object({ kind: adminConfigKindSchema }),
    response: z.object({
      items: z.array(z.object({ id: z.string(), data: z.record(z.string(), z.unknown()) })),
    }),
  },
  adminConfigSave: {
    method: 'PUT',
    path: '/v1/admin/config/:kind/:id',
    access: 'admin',
    summary: 'Crea o reemplaza un documento de configuración (validado y auditado)',
    params: z.object({ kind: adminConfigKindSchema, id: adminDocIdSchema }),
    body: z.record(z.string(), z.unknown()),
    response: z.object({ id: z.string(), data: z.record(z.string(), z.unknown()) }),
  },
  adminPriceTable: {
    method: 'GET',
    path: '/v1/admin/price-table',
    access: 'admin',
    summary:
      'Precio final por país, formato y extensión: costo de IA, margen, imprenta y precio (como el checkout)',
    response: z.object({
      rows: z.array(priceTableRowSchema),
      activePrinters: z.array(z.string()),
    }),
  },
  adminMetrics: {
    method: 'GET',
    path: '/v1/admin/metrics',
    access: 'admin',
    summary: 'Métricas por día (los cerrados precalculados, hoy en vivo) y totales del rango',
    query: z.object({
      days: z.coerce.number().int().min(1).max(366).default(30),
      /** Suma también el período anterior de igual largo (hasta 90 días) para comparar. */
      compare: z
        .enum(['true', 'false'])
        .default('false')
        .transform((value) => value === 'true'),
    }),
    response: z.object({
      days: z.array(dayMetricsSchema),
      totals: metricsTotalsSchema.extend({
        /** Login: `navegador_método_vía_etapa` → cantidad en el rango. */
        logins: z.record(z.string(), z.number()).default({}),
      }),
      previous: metricsTotalsSchema.nullable().default(null),
    }),
  },
  adminAttention: {
    method: 'GET',
    path: '/v1/admin/attention',
    access: 'admin',
    summary:
      'Lo que espera una acción: avisos sin resolver, revisión manual, pedidos trabados, cotizaciones nuevas y presupuesto de IA',
    response: z.object({ items: z.array(attentionItemSchema) }),
  },
  adminResolveAlert: {
    method: 'POST',
    path: '/v1/admin/alerts/:id/resolve',
    access: 'admin',
    summary: 'Marca un aviso del admin como resuelto (queda en auditoría)',
    params: z.object({ id: z.string() }),
    response: z.object({ id: z.string(), resolvedAt: z.string() }),
  },
  adminAiCosts: {
    method: 'GET',
    path: '/v1/admin/ai-costs',
    access: 'admin',
    summary: 'Costo real de IA por muestra y por libro (promedio, p50 y p95) y por modelo',
    query: z.object({ days: z.coerce.number().int().min(1).max(366).default(30) }),
    response: aiCostReportSchema,
  },
  adminPaypal: {
    method: 'GET',
    path: '/v1/admin/paypal',
    access: 'admin',
    summary:
      'Seguimiento de PayPal (solo lectura): cobros por pedido con comisión y neto, saldo, movimientos, disputas y conciliación',
    query: z.object({ days: z.coerce.number().int().min(1).max(90).default(30) }),
    response: adminPaypalResponseSchema,
  },
  adminOrders: {
    method: 'GET',
    path: '/v1/admin/orders',
    access: 'admin',
    summary: 'Pedidos con filtros (estado, país, canal, formato, fechas, cliente o número)',
    query: z.object({
      status: orderStatusSchema.optional(),
      country: z.string().max(2).optional(),
      channel: z.string().max(20).optional(),
      format: z.string().max(20).optional(),
      from: z.iso.datetime().optional(),
      to: z.iso.datetime().optional(),
      /** Número de pedido o email del cliente. */
      q: z.string().max(120).optional(),
      before: z.iso.datetime().optional(),
      limit: z.coerce.number().int().min(1).max(100).default(50),
    }),
    response: z.object({ orders: z.array(adminOrderSummarySchema) }),
  },
  adminOrderDetail: {
    method: 'GET',
    path: '/v1/admin/orders/:orderId',
    access: 'admin',
    summary: 'Detalle del pedido: montos, costos y margen, imprenta, QA e ilustraciones',
    params: z.object({ orderId: z.string() }),
    response: adminOrderDetailSchema,
  },
  adminApproveOrder: {
    method: 'POST',
    path: '/v1/admin/orders/:orderId/approve',
    access: 'admin',
    summary: 'Revisión manual: aprueba las ilustraciones y el pedido sigue a maqueta y entrega',
    params: z.object({ orderId: z.string() }),
    response: z.object({ accepted: z.literal(true), requestId: z.string() }),
  },
  adminReportContractFailure: {
    method: 'POST',
    path: '/v1/admin/orders/:orderId/contract-report',
    access: 'admin',
    summary:
      'Reporta a mano un fallo del libro contra el pedido (una cláusula del contrato, DECISIONS 333)',
    params: z.object({ orderId: z.string() }),
    body: z.object({ clause: z.enum(CONTRACT_CLAUSES) }),
    response: z.object({ reported: z.literal(true) }),
  },
  adminResendEmail: {
    method: 'POST',
    path: '/v1/admin/orders/:orderId/resend-email',
    access: 'admin',
    summary: 'Vuelve a mandar el mail del estado actual del pedido (queda en auditoría)',
    params: z.object({ orderId: z.string() }),
    response: z.object({ sent: z.boolean(), detail: z.string() }),
  },
  adminShowcase: {
    method: 'GET',
    path: '/v1/admin/showcase',
    access: 'admin',
    summary: 'Libros del golden set candidatos a ejemplo público y si la sección ya se abre',
    response: z.object({
      minBooks: z.number().int(),
      approvedByLocale: z.record(z.string(), z.number().int()),
      books: z.array(adminShowcaseBookSchema),
    }),
  },
  adminSetShowcaseStatus: {
    method: 'PUT',
    path: '/v1/admin/showcase/:id/status',
    access: 'admin',
    summary: 'Aprueba, rechaza o retira un libro de ejemplo (solo los que califican se aprueban)',
    params: z.object({ id: z.string().min(1).max(120) }),
    body: z.object({ status: showcaseStatusSchema }),
    response: adminShowcaseBookSchema,
  },
  adminReviewQueue: {
    method: 'GET',
    path: '/v1/admin/review-queue',
    access: 'admin',
    summary: 'Pedidos en revisión manual (fallaron el control de calidad o un paso)',
    response: z.object({
      orders: z.array(adminOrderSummarySchema.extend({ qaCodes: z.array(z.string()) })),
    }),
  },
  adminCustomers: {
    method: 'GET',
    path: '/v1/admin/customers',
    access: 'admin',
    summary: 'Clientes (los más recientes o uno por email), con compras y cantidad de chicos',
    query: z.object({ q: z.string().max(120).optional() }),
    response: z.object({ customers: z.array(adminCustomerSchema) }),
  },
  adminCustomerDetail: {
    method: 'GET',
    path: '/v1/admin/customers/:uid',
    access: 'admin',
    summary: 'Cliente: pedidos, nivel Pro y pedidos de borrado (sin datos de los chicos)',
    params: z.object({ uid: z.string() }),
    response: adminCustomerSchema.extend({
      ordersList: z.array(adminOrderSummarySchema),
      pro: z
        .object({
          purchases: z.number(),
          digitalPercent: z.number(),
          printPercent: z.number(),
          windowDays: z.number(),
        })
        .nullable(),
      privacyRequests: z.array(
        z.object({
          requestedBy: z.string().nullable(),
          completedAt: z.string().nullable(),
          result: z.record(z.string(), z.number()),
        }),
      ),
    }),
  },
  adminEraseCustomerData: {
    method: 'POST',
    path: '/v1/admin/customers/:uid/erase-child-data',
    access: 'admin',
    summary:
      'Borra a pedido fotos, perfiles de chicos y borradores; conserva cuenta y pedidos (constancia)',
    params: z.object({ uid: z.string() }),
    response: z.object({
      children: z.number(),
      photos: z.number(),
      books: z.number(),
      keptOrderedBooks: z.number(),
    }),
  },
  adminStaff: {
    method: 'GET',
    path: '/v1/admin/staff',
    access: 'admin',
    summary: 'Usuarios del panel (admin y superadmin)',
    response: z.object({
      staff: z.array(z.object({ uid: z.string(), email: z.string().nullable(), role: roleSchema })),
    }),
  },
  adminSetStaffRole: {
    method: 'PUT',
    path: '/v1/admin/staff',
    access: 'superadmin',
    summary: 'Alta, baja o cambio de rol de un usuario del panel (queda en auditoría)',
    body: z.object({ email: z.email(), role: roleSchema }),
    response: z.object({
      uid: z.string(),
      email: z.string().nullable(),
      role: roleSchema,
      isStaff: z.boolean(),
    }),
  },
  adminTestIntegration: {
    method: 'POST',
    path: '/v1/admin/integrations/test',
    access: 'admin',
    summary:
      'Prueba de conexión de un proveedor (imprenta: cotiza; mails: verifica la clave; IA: una moderación mínima)',
    body: z.object({
      kind: z.enum(['print', 'email', 'ai', 'storage', 'payment']),
      id: z.string().max(40).optional(),
    }),
    response: z.object({ ok: z.boolean(), detail: z.string(), ms: z.number() }),
  },
  adminQuoteRequests: {
    method: 'GET',
    path: '/v1/admin/quote-requests',
    access: 'admin',
    summary: 'Cola de "Pedir cotización" de Eventos (impresos)',
    response: z.object({
      requests: z.array(
        z.object({
          id: z.string(),
          email: z.string().nullable(),
          country: z.string(),
          pieces: z.array(z.string()),
          copies: z.number(),
          message: z.string().nullable(),
          status: z.enum(['new', 'contacted', 'closed']),
          note: z.string().nullable(),
          createdAt: z.string().nullable(),
        }),
      ),
    }),
  },
  adminUpdateQuoteRequest: {
    method: 'PUT',
    path: '/v1/admin/quote-requests/:id',
    access: 'admin',
    summary: 'Cambia el estado de una cotización (queda en auditoría)',
    params: z.object({ id: z.string() }),
    body: z.object({
      status: z.enum(['new', 'contacted', 'closed']),
      note: z.string().max(500).nullable(),
    }),
    response: z.object({ id: z.string(), status: z.string() }),
  },
  adminInsights: {
    method: 'GET',
    path: '/v1/admin/insights',
    access: 'admin',
    summary:
      'Calidad (tasas del informe §10), impresión por imprenta, formato y país, y ventas por canal',
    query: z.object({ days: z.coerce.number().int().min(1).max(366).default(30) }),
    response: z.object({
      quality: z.array(
        z.object({
          metric: z.string(),
          value: z.number().nullable(),
          numerator: z.number(),
          denominator: z.number(),
          note: z.string(),
        }),
      ),
      qaCodes: z.record(z.string(), z.number()),
      /** Contrato del pedido por cláusula: encontradas, reparadas solas y reportadas a mano. */
      contract: z
        .array(
          z.object({
            clause: z.string(),
            found: z.number(),
            repaired: z.number(),
            reported: z.number(),
          }),
        )
        .default([]),
      print: z.array(
        z.object({
          provider: z.string(),
          format: z.string(),
          country: z.string(),
          orders: z.number(),
          failed: z.number(),
          cancelled: z.number(),
          failureRate: z.number(),
        }),
      ),
      channels: z.array(
        z.object({
          channel: z.string(),
          orders: z.number(),
          revenueUsd: z.number(),
          avgTicketUsd: z.number(),
          repeatCustomers: z.number(),
        }),
      ),
      choices: z.object({
        formats: z.record(z.string(), z.number()),
        lengths: z.record(z.string(), z.number()),
        densities: z.record(z.string(), z.number()),
      }),
    }),
  },
  adminAuditLog: {
    method: 'GET',
    path: '/v1/admin/audit-log',
    access: 'admin',
    summary: 'Registro de auditoría, del más reciente al más antiguo',
    query: z.object({
      entity: z.string().max(60).optional(),
      /** Email de quien hizo el cambio. */
      actor: z.string().max(120).optional(),
      /** Desde esta fecha (ISO). */
      from: z.iso.datetime().optional(),
      /** Paginado: entradas anteriores a esta fecha (ISO). */
      before: z.iso.datetime().optional(),
      limit: z.coerce.number().int().min(1).max(100).default(50),
    }),
    response: z.object({ entries: z.array(adminAuditEntrySchema) }),
  },
  adminAiConfig: {
    method: 'GET',
    path: '/v1/admin/ai-config',
    access: 'admin',
    summary: 'Configuración de IA vigente, gasto de hoy y modelos disponibles',
    response: adminAiConfigResponseSchema,
  },
  updateAiConfig: {
    method: 'PATCH',
    path: '/v1/admin/ai-config',
    access: 'superadmin',
    summary:
      'Cambia proveedor, modelos, límites o presupuesto de IA (efecto inmediato, queda en auditoría)',
    body: aiConfigUpdateSchema,
    response: adminAiConfigResponseSchema,
  },
  checkoutQuote: {
    method: 'POST',
    path: '/v1/checkout/quote',
    access: 'user',
    summary:
      'Precio del pedido calculado en el servidor (formato, cantidad, cupón, envío, impuestos)',
    body: checkoutQuoteBodySchema,
    response: checkoutQuoteResponseSchema,
  },
  createCheckout: {
    method: 'POST',
    path: '/v1/checkout',
    access: 'user',
    summary:
      'Crea el pedido (precio y aprobación congelados) y la sesión de pago; devuelve la URL de pago',
    body: createCheckoutBodySchema,
    response: createCheckoutResponseSchema,
  },
  cardsQuote: {
    method: 'POST',
    path: '/v1/cards/quote',
    access: 'user',
    summary:
      'Precio de las tarjetas impresas de un kit (imprenta, margen y envío con la dirección)',
    body: cardsOrderBodySchema,
    response: checkoutQuoteResponseSchema,
  },
  createCards: {
    method: 'POST',
    path: '/v1/cards',
    access: 'user',
    summary: 'Crea el pedido de tarjetas impresas de un kit y la sesión de pago',
    body: cardsOrderBodySchema,
    response: createCheckoutResponseSchema,
  },
  order: {
    method: 'GET',
    path: '/v1/orders/:orderId',
    access: 'user',
    summary: 'Estado de un pedido propio',
    params: z.object({ orderId: z.string().min(1) }),
    response: publicOrderSchema,
  },
  devSimulatePayment: {
    method: 'POST',
    path: '/v1/dev/orders/:orderId/simulate-payment',
    access: 'user',
    summary:
      'Solo desarrollo y staging con pagos simulados: confirma el pago como lo haría el webhook',
    params: z.object({ orderId: z.string().min(1) }),
    response: publicOrderSchema,
  },
  confirmPayment: {
    method: 'POST',
    path: '/v1/orders/:orderId/confirm-payment',
    access: 'user',
    summary:
      'Confirma el pago aprobado en la página (PayPal embebido) sin esperar el webhook; si no hay nada que confirmar, devuelve el pedido como está',
    params: z.object({ orderId: z.string().min(1) }),
    response: publicOrderSchema,
  },
  reorder: {
    method: 'POST',
    path: '/v1/orders/:orderId/reorder',
    access: 'user',
    summary:
      'Recompra con un clic: el mismo libro ya generado en otro formato o como regalo (sin IA)',
    params: z.object({ orderId: z.string().min(1) }),
    body: createCheckoutBodySchema.omit({ bookId: true }),
    response: createCheckoutResponseSchema,
  },
  deleteChild: {
    method: 'DELETE',
    path: '/v1/me/children/:childId',
    access: 'user',
    summary:
      'Borra el perfil de un chico, sus fotos y sus borradores (los pedidos pagados se conservan)',
    params: z.object({ childId: z.string().min(1) }),
    response: z.object({
      photos: z.number().int(),
      books: z.number().int(),
      keptOrderedBooks: z.number().int(),
    }),
  },
  getChildProfile: {
    method: 'GET',
    path: '/v1/me/children/:childId/profile',
    access: 'user',
    summary:
      'Perfil de un personaje: su imagen aprobada, el estado de la foto y los libros hechos con él',
    params: z.object({ childId: z.string().min(1) }),
    response: z.object({
      /** Lámina del personaje aprobado de su libro más reciente (URL firmada, 30 min). */
      characterImageUrl: z.string().nullable(),
      /** Fotos vigentes (se borran a los 30 días) y cuándo vence la primera en caducar. */
      photos: z.number().int(),
      photosExpireAt: z.string().nullable(),
      /** Fotos válidas y sin vencer: con ellas se puede actualizar el dibujo del personaje. */
      validPhotos: z.number().int().default(0),
      /** Las fotos vigentes, para que la persona vea qué subió (URL firmada, 30 min). */
      photoUrls: z.array(z.string()),
      /** Los ids de esas fotos, en el mismo orden (para quitar una). */
      photoIds: z.array(z.string()).default([]),
      /** Su dibujo: el actual, uno nuevo por aprobar y si se puede crear (fotos vigentes o rasgos). */
      drawing: characterDrawingSchema.default({
        candidateUrl: null,
        traits: null,
        mustKeep: [],
        canDraw: false,
        alternativeUrls: [],
      }),
      books: z.array(
        z.object({
          id: z.string(),
          title: z.string().nullable(),
          status: bookStatusSchema,
          coverUrl: z.string().nullable(),
        }),
      ),
    }),
  },
  generateChildDrawing: {
    method: 'POST',
    path: '/v1/me/children/:childId/drawing',
    access: 'user',
    summary:
      'Dibuja una versión nueva del personaje (con sus fotos vigentes o sus rasgos), para aprobar o descartar; cuenta para los topes por día y semana',
    params: z.object({ childId: z.string().min(1) }),
    body: z.object({
      /** «Ajustar el parecido»: rasgos corregidos, los que no pueden cambiar y una nota corta. */
      traits: characterTraitsSchema.nullable().default(null),
      mustKeep: mustKeepSchema.default([]),
      note: z.string().trim().max(120).nullable().default(null),
    }),
    response: characterDrawingResponseSchema,
  },
  getChildDrawing: {
    method: 'GET',
    path: '/v1/me/children/:childId/drawing',
    access: 'user',
    summary:
      'El dibujo del personaje y el nuevo por aprobar, sin dibujar nada (el personaje gratis lo usa para volver a mostrarlo)',
    params: z.object({ childId: z.string().min(1) }),
    response: characterDrawingResponseSchema,
  },
  acceptChildDrawing: {
    method: 'POST',
    path: '/v1/me/children/:childId/drawing/accept',
    access: 'user',
    summary:
      'Usa el dibujo nuevo: pasa a ser el del personaje y la referencia de sus próximos cuentos (los libros ya hechos no cambian)',
    params: z.object({ childId: z.string().min(1) }),
    response: characterDrawingResponseSchema,
  },
  chooseChildDrawing: {
    method: 'POST',
    path: '/v1/me/children/:childId/drawing/choose',
    access: 'user',
    summary:
      'Elige otra de las versiones del dibujo nuevo (pasa a ser el dibujo nuevo por aprobar)',
    params: z.object({ childId: z.string().min(1) }),
    body: z.object({ index: z.number().int().min(0).max(1) }),
    response: characterDrawingResponseSchema,
  },
  discardChildDrawing: {
    method: 'DELETE',
    path: '/v1/me/children/:childId/drawing/candidate',
    access: 'user',
    summary: 'Se queda con el dibujo anterior: borra el nuevo',
    params: z.object({ childId: z.string().min(1) }),
    response: characterDrawingResponseSchema,
  },
  setChildAvatar: {
    method: 'PUT',
    path: '/v1/me/children/:childId/avatar',
    access: 'user',
    summary: 'Rasgos de un personaje sin foto (para crear su dibujo sin subir fotos)',
    params: z.object({ childId: z.string().min(1) }),
    body: z.object({ avatar: avatarSchema }),
    response: z.object({ saved: z.literal(true) }),
  },
  deleteChildPhotos: {
    method: 'DELETE',
    path: '/v1/me/children/:childId/photos',
    access: 'user',
    summary:
      'Borra ya las fotos de un chico (archivos y registros); el perfil y el personaje se conservan',
    params: z.object({ childId: z.string().min(1) }),
    response: z.object({ photos: z.number().int() }),
  },
  proActivate: {
    method: 'POST',
    path: '/v1/me/professional',
    access: 'user',
    summary: 'Activa la cuenta Profesional (perfil mínimo; no cambia el rol)',
    body: proProfileSchema,
    response: z.object({ accountType: z.literal('professional') }),
  },
  proStatus: {
    method: 'GET',
    path: '/v1/me/professional',
    access: 'user',
    summary: 'Tipo de cuenta y descuento Pro vigente (compras elegibles y próximo escalón)',
    response: z.object({
      accountType: accountTypeSchema,
      proProfile: proProfileSchema.nullable(),
      discount: z
        .object({
          windowDays: z.number().int(),
          purchases: z.number().int(),
          digitalPercent: z.number().int(),
          printPercent: z.number().int(),
          next: z.object({ purchases: z.number().int(), percent: z.number().int() }).nullable(),
        })
        .nullable(),
    }),
  },
  packOffer: {
    method: 'GET',
    path: '/v1/packs/offer',
    access: 'public',
    summary: 'Pack de cuentos prepagos: cuántos cuentos, precio, vencimiento y devolución',
    response: z.object({ offers: z.array(packOfferSchema) }),
  },
  myPacks: {
    method: 'GET',
    path: '/v1/me/packs',
    access: 'user',
    summary: 'Packs de la cuenta: cuentos que quedan y vencimiento',
    response: z.object({ packs: z.array(publicPackSchema) }),
  },
  buyPack: {
    method: 'POST',
    path: '/v1/packs',
    access: 'user',
    summary: 'Compra un pack de cuentos: lo deja pendiente de pago y abre la sesión de pago',
    body: buyPackBodySchema,
    response: z.object({ packId: z.string(), checkoutUrl: z.string() }),
  },
  confirmPackPayment: {
    method: 'POST',
    path: '/v1/packs/:packId/confirm-payment',
    access: 'user',
    summary:
      'Confirma el pago del pack aprobado en la página (PayPal embebido) sin esperar el webhook',
    params: z.object({ packId: z.string().min(1) }),
    response: publicPackSchema,
  },
  deleteAccount: {
    method: 'DELETE',
    path: '/v1/me',
    access: 'user',
    summary: 'Borra la cuenta y todos sus datos personales (los pedidos pagados se conservan)',
    body: z.object({ confirm: z.literal(true) }),
    response: z.object({ deleted: z.literal(true) }),
  },
  loginEvent: {
    method: 'POST',
    path: '/v1/events/login',
    access: 'public',
    summary:
      'Cuenta un paso del login por método, vía y tipo de navegador (contadores diarios, sin datos personales)',
    body: z.object({
      stage: z.enum(LOGIN_STAGES),
      method: z.enum(['google', 'apple', 'email', 'none']),
      via: z.enum(['popup', 'redirect', 'link', 'none']),
      browser: z.enum(['embedded', 'standard']),
    }),
    response: z.object({ ok: z.literal(true) }),
  },
  trafficHit: {
    method: 'POST',
    path: '/v1/events/traffic',
    access: 'public',
    summary:
      'Cuenta una visita a una página pública o un paso del embudo (contadores diarios; sin cookies, sin IP ni identificadores)',
    body: z.object({
      /** Ruta pública sin idioma ni parámetros. */
      path: z.string().max(120),
      locale: localeSchema,
      /** Visita nueva (llegó desde afuera o escribió la dirección) y no un cambio de página. */
      entry: z.boolean().default(false),
      /** Solo el dominio de la página de origen, nunca la dirección completa. */
      referrer: z.string().max(120).nullable().default(null),
      utmSource: z.string().max(60).nullable().default(null),
      utmMedium: z.string().max(60).nullable().default(null),
      utmCampaign: z.string().max(80).nullable().default(null),
      /** Qué pieza (utm_content) y qué palabra (utm_term) trajo la visita. */
      utmContent: z.string().max(80).nullable().default(null),
      utmTerm: z.string().max(80).nullable().default(null),
      /** Qué identificador de clic traía el enlace (el valor nunca se envía). */
      clickId: z.enum(['fbclid', 'ttclid', 'epik', 'gclid']).nullable().default(null),
      /** País detectado por el sitio (ISO alfa-2). */
      country: z.string().max(2).nullable().default(null),
      /** Paso del embudo; sin esto es una vista de página. */
      event: z.enum(TRAFFIC_EVENTS).nullable().default(null),
      /** Origen guardado en este navegador (solo si aceptó la analítica). */
      attrSource: z.string().max(60).nullable().default(null),
      attrCampaign: z.string().max(140).nullable().default(null),
      /** El navegador se declara automatizado (webdriver, sin idiomas, headless): no se cuenta como persona. */
      automated: z.boolean().default(false),
      /** Navegador marcado como tráfico propio (Sebas, equipo, Claude): va a un contador aparte (DECISIONS 391). */
      internal: z.boolean().default(false),
      /**
       * Recorrido de la visita (DECISIONS 395): número al azar de esta pestaña (sessionStorage),
       * se pierde al cerrarla y no une visitas distintas. No es cookie ni identifica a la persona.
       */
      visit: z
        .string()
        .regex(/^[a-z0-9]{12,32}$/)
        .nullable()
        .default(null),
      /** Primera vista de esa visita. */
      visitStart: z.boolean().default(false),
    }),
    response: z.object({ ok: z.literal(true) }),
  },
  adminTraffic: {
    method: 'GET',
    path: '/v1/admin/traffic',
    access: 'admin',
    summary:
      'Visitas por página, fuente y red, campañas UTM, país, dispositivo y embudo hasta la compra',
    query: z.object({
      days: z.coerce.number().int().min(1).max(90).default(30),
      /** Un solo día (AAAA-MM-DD, UTC): si viene, manda sobre `days` (DECISIONS 394). */
      day: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
    }),
    response: z.object({
      days: z.number(),
      since: z.string(),
      /** El día pedido, si se pidió uno solo. */
      day: z.string().nullable(),
      totals: z.object({
        views: z.number(),
        entries: z.number(),
        campaignEntries: z.number(),
        /** Vistas descartadas por parecer robots (desde el 30 nov 2026). */
        robots: z.number(),
        /** Vistas del tráfico propio, aparte (desde DECISIONS 391). */
        internal: z.number(),
      }),
      daily: z.array(
        z.object({
          day: z.string(),
          views: z.number(),
          entries: z.number(),
          robots: z.number(),
          internal: z.number(),
        }),
      ),
      pages: z.array(trafficRowSchema),
      sources: z.array(trafficRowSchema),
      campaigns: z.array(trafficRowSchema),
      contents: z.array(trafficRowSchema),
      terms: z.array(trafficRowSchema),
      countries: z.array(trafficRowSchema),
      devices: z.array(trafficRowSchema),
      locales: z.array(trafficRowSchema),
      funnelBySource: z.array(trafficFunnelRowSchema),
      funnelByCampaign: z.array(trafficFunnelRowSchema),
    }),
  },
  adminTrafficVisits: {
    method: 'GET',
    path: '/v1/admin/traffic/visits',
    access: 'admin',
    summary:
      'Recorrido de cada visita de un día (DECISIONS 395): hora, país, dispositivo, origen y páginas en orden',
    query: z.object({ day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }),
    response: z.object({
      day: z.string(),
      visits: z.array(
        z.object({
          startedAt: z.string(),
          country: z.string(),
          device: z.string(),
          locale: z.string(),
          source: z.string(),
          campaign: z.string().nullable(),
          steps: z.array(
            z.object({
              at: z.string(),
              path: z.string(),
              /** Paso del embudo (solo con consentimiento); sin esto es una página vista. */
              event: z.string().nullable(),
            }),
          ),
        }),
      ),
    }),
  },
  adminWeeklyFunnel: {
    method: 'GET',
    path: '/v1/admin/funnel/weekly',
    access: 'admin',
    summary:
      'Embudo semanal limpio (DECISIONS 391): visitas → personaje gratis → cuenta → vista previa → compra, sin tráfico propio, cuentas del panel, robots ni pedidos simulados',
    query: z.object({ weeks: z.coerce.number().int().min(1).max(26).default(8) }),
    response: z.object({
      weeks: z.array(
        z.object({
          /** Lunes (UTC) y domingo de la semana, AAAA-MM-DD. */
          start: z.string(),
          end: z.string(),
          /** Semana en curso: todavía no cerró. */
          partial: z.boolean(),
          /** Visitas de personas (entradas al sitio), sin robots ni tráfico propio. */
          visits: z.number(),
          /** Entradas por los enlaces del personaje y la invitación compartidos (DECISIONS 391). */
          sharedVisits: z.number(),
          freeCharacters: z.number(),
          signups: z.number(),
          previews: z.number(),
          purchases: z.number(),
          /** Lo que se dejó afuera, para ver que el filtro funciona. */
          excluded: z.object({
            robots: z.number(),
            internalViews: z.number(),
            internalPeople: z.number(),
          }),
        }),
      ),
      /** Entradas por enlace compartido por pieza y canal (utm_content o «imagen»), en todo el período. */
      shared: z.array(z.object({ key: z.string(), entries: z.number() })),
    }),
  },
  markInternal: {
    method: 'POST',
    path: '/v1/me/internal',
    access: 'user',
    summary:
      'Anota la sesión actual (también la anónima) como tráfico propio para sacarla del embudo semanal (DECISIONS 391)',
    body: z.object({}),
    response: z.object({ ok: z.literal(true) }),
  },
  adminSocial: {
    method: 'GET',
    path: '/v1/admin/social',
    access: 'admin',
    summary:
      'Números de Pinterest, Instagram y TikTok leídos por sus APIs: seguidores, alcance, impresiones y clics',
    query: z.object({ days: z.coerce.number().int().min(1).max(90).default(30) }),
    response: z.object({
      days: z.number(),
      since: z.string(),
      networks: z.array(socialNetworkSchema),
    }),
  },
  adminAnalytics: {
    method: 'GET',
    path: '/v1/admin/analytics',
    access: 'admin',
    summary:
      'Visitas, fuentes, países, páginas y pasos del embudo medidos por Google Analytics 4 (solo quienes aceptaron la analítica)',
    query: z.object({ days: z.coerce.number().int().min(1).max(90).default(30) }),
    response: z.object({
      connected: z.boolean(),
      message: z.string().nullable(),
      days: z.number(),
      totals: z.object({
        users: z.number(),
        sessions: z.number(),
        views: z.number(),
        purchases: z.number(),
        revenue: z.number(),
      }),
      daily: z.array(z.object({ day: z.string(), users: z.number(), sessions: z.number() })),
      sources: z.array(
        z.object({
          key: z.string(),
          users: z.number(),
          sessions: z.number(),
          purchases: z.number(),
        }),
      ),
      countries: z.array(z.object({ key: z.string(), users: z.number() })),
      pages: z.array(z.object({ key: z.string(), views: z.number() })),
      events: z.array(z.object({ key: z.string(), count: z.number() })),
    }),
  },
  adminSocialTiktokAuthUrl: {
    method: 'GET',
    path: '/v1/admin/social/tiktok/auth-url',
    access: 'admin',
    summary: 'Dirección de TikTok donde se autoriza la cuenta (Login Kit, solo lectura)',
    query: z.object({
      redirectUri: socialRedirectUri,
      state: z.string().min(8).max(100),
      /** false = sin el permiso video.list (app en Sandbox). */
      videos: z.enum(['1', '0']).default('1'),
    }),
    response: z.object({ url: z.string() }),
  },
  adminSocialTiktokConnect: {
    method: 'POST',
    path: '/v1/admin/social/tiktok/connect',
    access: 'admin',
    summary: 'Cierra la autorización de TikTok: cambia el código por el token y lo guarda',
    body: z.object({ code: z.string().min(1).max(2000), redirectUri: socialRedirectUri }),
    response: z.object({ displayName: z.string().nullable() }),
  },
  adminSocialTiktokDisconnect: {
    method: 'POST',
    path: '/v1/admin/social/tiktok/disconnect',
    access: 'admin',
    summary:
      'Desconecta TikTok del panel: borra el token guardado (la app se puede volver a autorizar)',
    body: z.object({}),
    response: z.object({ ok: z.literal(true) }),
  },
  adminSocialPinterestAuthUrl: {
    method: 'GET',
    path: '/v1/admin/social/pinterest/auth-url',
    access: 'admin',
    summary: 'Dirección de Pinterest donde se autoriza la cuenta (OAuth, solo lectura)',
    query: z.object({ redirectUri: socialRedirectUri, state: z.string().min(8).max(100) }),
    response: z.object({ url: z.string() }),
  },
  adminSocialPinterestConnect: {
    method: 'POST',
    path: '/v1/admin/social/pinterest/connect',
    access: 'admin',
    summary: 'Cierra la autorización de Pinterest: cambia el código por el token y lo guarda',
    body: z.object({ code: z.string().min(1).max(2000), redirectUri: socialRedirectUri }),
    response: z.object({ displayName: z.string().nullable() }),
  },
  adminSocialPinterestDisconnect: {
    method: 'POST',
    path: '/v1/admin/social/pinterest/disconnect',
    access: 'admin',
    summary: 'Desconecta Pinterest del panel: borra el token guardado',
    body: z.object({}),
    response: z.object({ ok: z.literal(true) }),
  },
  adminSocialSync: {
    method: 'POST',
    path: '/v1/admin/social/sync',
    access: 'admin',
    summary: 'Lee ahora los números de las redes conectadas (además de la lectura diaria)',
    body: z.object({ days: z.number().int().min(1).max(30).default(3) }),
    response: z.object({
      results: z.array(
        z.object({
          network: z.enum(SOCIAL_NETWORKS),
          status: z.enum(['ok', 'error', 'not_connected']),
          message: z.string().nullable(),
        }),
      ),
    }),
  },
  clientError: {
    method: 'POST',
    path: '/v1/events/client-error',
    access: 'public',
    summary:
      'Un error del navegador, a nuestro log (sin datos personales: ruta sin parámetros, sin usuario)',
    body: z.object({
      message: z.string().trim().min(1).max(400),
      stack: z.string().max(2000).nullable().default(null),
      /** Solo la ruta: sin parámetros de búsqueda, fragmentos ni ids de pedidos. */
      path: z.string().max(200),
      source: z.enum(['window', 'promise', 'boundary']),
      locale: localeSchema,
    }),
    response: z.object({ ok: z.literal(true) }),
  },
  contact: {
    method: 'POST',
    path: '/v1/contact',
    access: 'public',
    summary:
      'Formulario de contacto: llega al equipo por mail (Responder contesta a quien escribió) y queda guardado',
    body: z.object({
      name: z.string().trim().min(1).max(80),
      email: z.email().max(200),
      topic: z.enum(CONTACT_TOPICS),
      message: z.string().trim().min(10).max(2000),
      locale: localeSchema,
      page: z.string().max(200).nullable().default(null),
      /** WhatsApp o teléfono para contestarle por ahí (opcional). */
      phone: z
        .string()
        .trim()
        .max(30)
        .regex(/^[+\d\s().-]*$/)
        .nullable()
        .default(null),
      /** Trampa para bots: un campo oculto que una persona deja vacío. */
      website: z.string().max(200).optional(),
    }),
    response: z.object({ sent: z.literal(true) }),
  },
  printWaitlist: {
    method: 'POST',
    path: '/v1/print-waitlist',
    access: 'public',
    summary:
      'Aviso del libro impreso: guarda el correo (una vez) para escribirle cuando el impreso salga a la venta. No es una compra ni una reserva',
    body: z.object({
      email: z.email().max(200),
      locale: localeSchema,
      country: z
        .string()
        .regex(/^[A-Z]{2}$/)
        .nullable()
        .default(null),
      page: z.string().max(200).nullable().default(null),
      /** Trampa para bots: un campo oculto que una persona deja vacío. */
      website: z.string().max(200).optional(),
    }),
    response: z.object({ saved: z.literal(true) }),
  },
  eventPrintQuote: {
    method: 'POST',
    path: '/v1/events/print-quote',
    access: 'user',
    summary: 'Pedido de cotización de piezas del kit impresas (llega al equipo; no promete nada)',
    body: z.object({
      bookId: z.string().min(1),
      country: countryCodeSchema,
      pieces: z.array(z.enum(KIT_PIECES)).min(1),
      copies: z.number().int().min(1).max(1000),
      message: z.string().trim().max(1000).nullable().default(null),
    }),
    response: z.object({ received: z.literal(true) }),
  },
  orderReview: {
    method: 'POST',
    path: '/v1/orders/:orderId/review',
    access: 'user',
    summary: 'Opinión sobre un pedido propio (privada: publicarla es una decisión manual)',
    params: z.object({ orderId: z.string().min(1) }),
    body: z.object({
      rating: z.number().int().min(1).max(5),
      comment: z.string().trim().max(1000).nullable().default(null),
    }),
    response: z.object({ saved: z.literal(true) }),
  },
  orderDownload: {
    method: 'GET',
    path: '/v1/orders/:orderId/download',
    access: 'user',
    summary:
      'URL firmada (15 minutos) para descargar el PDF digital de un pedido propio (o una pieza del kit, o el ZIP)',
    params: z.object({ orderId: z.string().min(1) }),
    query: z.object({
      file: z.enum(['book', 'kit_zip', 'invitation_image', ...KIT_PIECES]).default('book'),
    }),
    response: z.object({ url: z.string(), expiresAt: z.string() }),
  },
  orderReceipt: {
    method: 'GET',
    path: '/v1/orders/:orderId/receipt',
    access: 'user',
    summary:
      'Comprobante de compra en PDF de un pedido propio y pagado (no es una factura). Va en base64 para bajarlo con la sesión',
    params: z.object({ orderId: z.string().min(1) }),
    response: z.object({
      filename: z.string(),
      contentType: z.literal('application/pdf'),
      base64: z.string(),
    }),
  },
  devSimulatePrint: {
    method: 'POST',
    path: '/v1/dev/orders/:orderId/simulate-print',
    access: 'user',
    summary:
      'Solo desarrollo y staging: la imprenta simulada avanza un paso (producción, envío, entrega)',
    params: z.object({ orderId: z.string().min(1) }),
    response: z.object({ status: orderStatusSchema }),
  },
  adminCancelPrint: {
    method: 'POST',
    path: '/v1/admin/orders/:orderId/cancel-print',
    access: 'admin',
    summary: 'Cancela el pedido en la imprenta si todavía se puede; queda en auditoría',
    params: z.object({ orderId: z.string().min(1) }),
    response: z.object({ status: orderStatusSchema }),
  },
  adminSimulatePrint: {
    method: 'POST',
    path: '/v1/admin/orders/:orderId/simulate-print',
    access: 'admin',
    summary:
      'Solo staging: avanza un paso la imprenta del pedido (producción, envío, entrega) sin llamar a la imprenta',
    params: z.object({ orderId: z.string().min(1) }),
    response: z.object({ status: orderStatusSchema }),
  },
  adminRefundOrder: {
    method: 'POST',
    path: '/v1/admin/orders/:orderId/refund',
    access: 'admin',
    summary: 'Reembolsa un pedido pagado (total); queda en auditoría',
    params: z.object({ orderId: z.string().min(1) }),
    body: z.object({ reason: z.string().trim().min(3).max(300) }),
    response: z.object({ status: orderStatusSchema, refundId: z.string() }),
  },
  adminOrderPipeline: {
    method: 'GET',
    path: '/v1/admin/orders/:orderId/pipeline',
    access: 'admin',
    summary: 'Estado del pipeline del pedido: pasos, intentos, errores y costos',
    params: z.object({ orderId: z.string().min(1) }),
    response: adminOrderPipelineResponseSchema,
  },
  adminRetryOrderStep: {
    method: 'POST',
    path: '/v1/admin/orders/:orderId/retry',
    access: 'admin',
    summary:
      'Reintenta un pedido en revisión desde un paso (por defecto el que falló); queda en auditoría',
    params: z.object({ orderId: z.string().min(1) }),
    body: z.object({ fromStep: pipelineStepSchema.optional() }),
    response: pipelineRequestResponseSchema,
  },
  adminSetShippingContact: {
    method: 'POST',
    path: '/v1/admin/orders/:orderId/shipping-contact',
    access: 'admin',
    summary:
      'Carga el teléfono (y, si hace falta, el documento fiscal) de quien recibe un pedido que la imprenta no aceptó; queda en auditoría',
    params: z.object({ orderId: z.string().min(1) }),
    body: z.object({
      phone: z
        .string()
        .trim()
        .regex(/^[+\d][\d\s()-]{6,}$/),
      taxId: z
        .string()
        .trim()
        .regex(/^[A-Za-z0-9.\-/]{5,20}$/)
        .nullable()
        .optional(),
    }),
    response: pipelineRequestResponseSchema.pick({ accepted: true }),
  },
  adminSetShippingAddress: {
    method: 'POST',
    path: '/v1/admin/orders/:orderId/shipping-address',
    access: 'admin',
    summary:
      'Corrige la dirección de entrega de un pedido que todavía no fue a la imprenta (mismo país; sin teléfono ni documento se conservan los de antes); queda en auditoría sin los datos',
    params: z.object({ orderId: z.string().min(1) }),
    body: addressSchema.omit({ country: true, phone: true, taxId: true }).extend({
      phone: z.string().trim().max(30).optional(),
      taxId: z.string().trim().max(30).optional(),
    }),
    response: pipelineRequestResponseSchema.pick({ accepted: true }),
  },
  adminConfirmShippingAddress: {
    method: 'POST',
    path: '/v1/admin/orders/:orderId/shipping-address/confirm',
    access: 'admin',
    summary:
      'Marca la dirección como revisada por el equipo: la validación de Google ya no frena la entrega; queda en auditoría',
    params: z.object({ orderId: z.string().min(1) }),
    response: pipelineRequestResponseSchema.pick({ accepted: true }),
  },
  adminPreviewBook: {
    method: 'POST',
    path: '/v1/admin/orders/:orderId/preview-book',
    access: 'admin',
    summary:
      'Arma el PDF del libro completo (tapa incluida) con las páginas que existan, para revisarlo; no cambia el pedido',
    params: z.object({ orderId: z.string().min(1) }),
    response: pipelineRequestResponseSchema,
  },
  adminRegenerateOrder: {
    method: 'POST',
    path: '/v1/admin/orders/:orderId/regenerate',
    access: 'admin',
    summary: 'Regenera el libro completo (nueva generación); queda en auditoría',
    params: z.object({ orderId: z.string().min(1) }),
    response: pipelineRequestResponseSchema,
  },
  devPaidOrder: {
    method: 'POST',
    path: '/v1/dev/books/:bookId/paid-order',
    access: 'user',
    summary:
      'Solo desarrollo y staging: crea un pedido pagado del libro y dispara el pipeline (pagos simulados)',
    params: z.object({ bookId: z.string().min(1) }),
    body: devPaidOrderBodySchema,
    response: devPaidOrderResponseSchema,
  },
  adminProviders: {
    method: 'GET',
    path: '/v1/admin/providers',
    access: 'admin',
    summary: 'Proveedores activos y disponibles',
    response: providersResponseSchema,
  },
} as const satisfies Record<string, ApiRoute>;

export type ApiRoutes = typeof apiRoutes;
export type ApiRouteName = keyof ApiRoutes;
