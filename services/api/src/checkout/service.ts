import type { ProviderRegistry } from '@storynido/providers';
import type { EmailNotifier } from '@storynido/emails';
import { signMockPaymentWebhook } from '@storynido/providers';
import {
  COLLECTIONS,
  PRINT_FORMATS,
  PaymentDeclinedError,
  WebhookSignatureError,
  addressProblems,
  assertOrderTransition,
  canTransitionOrder,
  bookFormatPrices,
  printCandidates,
  referenceCurrency,
  referencePrintCost,
  SAMPLE_PRINT_ADDRESSES,
  generatedPages,
  pricedPages,
  miniPricedPages,
  contentPages,
  matrixCostFor,
  paymentFeePercent,
  stablePrintCost,
  withPaymentFee,
  printPageCount,
  rankPrintQuotes,
  type cardsOrderBodySchema,
  type checkoutQuoteBodySchema,
  type createCheckoutBodySchema,
  paperFor,
  quote,
  quoteCards,
  quoteKit,
  type AuditLogEntry,
  type BookFormat,
  type BookLength,
  type ContentType,
  type Address,
  type CountryCode,
  type KitSelection,
  type Coupon,
  type Locale,
  type OrderStatus,
  type PaymentEvent,
  type PriceSnapshot,
  type PrintFormat,
  type PrintItem,
  type PrintRouting,
  type PrintCost,
  type FxRates,
  type Promotion,
  type PublicOrder,
  bookProgress,
  type BookStepState,
  type PipelineStep,
  RECEIPT_ORDER_STATUSES,
  PACK_PROVIDER,
  packCovers,
  packIdFromReference,
  packPaymentReference,
  withPack,
  type buyPackBodySchema,
} from '@storynido/shared';
import { previewFingerprint } from '@storynido/shared/server';
import type { FastifyBaseLogger } from 'fastify';
import type { DocumentReference, Firestore } from 'firebase-admin/firestore';
import { FieldValue } from 'firebase-admin/firestore';
import type { z } from 'zod';

import type { CatalogRepository } from '../catalog';
import { AppError } from '../errors';
import type { PipelineEventPublisher } from '../orders/events';
import type { PreviewService } from '../preview/service';
import { PackService } from '../packs/service';
import type { ProService } from '../pro/service';
import type { ConversionReporter } from './conversions';

type QuoteBody = z.output<typeof checkoutQuoteBodySchema>;
/** Motivo legible de una cotización fallida (queda en el pedido y lo ve el admin). */
function quoteErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : 'error';
  if (message.includes('recipient_tax_id')) {
    return 'Lulu necesita el documento fiscal de quien recibe (es opcional en el pago): sin él no cotiza.';
  }
  if (message.includes('phone_number')) return 'Lulu necesita el teléfono de quien recibe.';
  return message.slice(0, 200);
}

type PriceBody = Omit<QuoteBody, 'sourceOrderId'>;
type CheckoutBody = z.output<typeof createCheckoutBodySchema>;
type CardsBody = z.output<typeof cardsOrderBodySchema>;

/** Una imprenta que tarda más que esto en cotizar queda afuera (las otras siguen). */
const PRINT_QUOTE_TIMEOUT_MS = 8000;

const printUnavailable = () =>
  new AppError(
    409,
    'print_unavailable',
    'Disponible en digital; la impresión todavía no está disponible para este libro o destino.',
  );

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error(`Sin respuesta en ${String(ms)} ms`));
      }, ms);
    }),
  ]).finally(() => {
    clearTimeout(timer);
  });
}

/** Rutas de la web por idioma a las que vuelve el pago. */
/** «Cobrador» de los pedidos sin cargo por un cupón de cortesía (DECISIONS 378). */
const COURTESY_PROVIDER = 'courtesy';

const ORDER_PATH: Record<Locale, string> = { es: 'pedido', en: 'order', pt: 'pedido' };
/** Página del pack de cuentos (DECISIONS 404): ahí vuelve el pago del pack. */
const PACK_PATH: Record<Locale, string> = {
  es: 'pack-consultorio',
  en: 'practice-pack',
  pt: 'pacote-consultorio',
};
const CREATE_PATH: Record<Locale, string> = { es: 'crear', en: 'create', pt: 'criar' };

interface OrderDoc {
  ownerUid: string;
  bookId: string;
  status: OrderStatus;
  items: { format: BookFormat; quantity: number }[];
  priceSnapshot: PriceSnapshot | null;
  couponCode: string | null;
  analyticsConsent?: boolean;
  payment: {
    provider: string;
    checkoutSessionId: string | null;
    paymentId: string | null;
    feeMinor?: number;
    netMinor?: number;
  };
  print?: {
    provider: string;
    externalOrderId: string | null;
    trackingNumber: string | null;
    trackingUrl: string | null;
  } | null;
  pipeline?: { generation?: number; startedAt?: unknown } | null;
  /** Pagado con un cuento del pack (DECISIONS 404). */
  pack?: { packId: string; unitMinor: number; feeMinor: number | null } | null;
  createdAt: unknown;
}

const DOWNLOADABLE_STATUSES: readonly OrderStatus[] = [
  'ready',
  'sent_to_print',
  'in_production',
  'shipped',
  'delivered',
];

/** Cotización con la dirección de ejemplo del país: la imprenta que gana, su impresión y su envío. */
export interface PrintEstimate {
  provider: string;
  /** Impresión de todas las unidades, en centavos de USD. */
  productionUsdMinor: number;
  shippingUsdMinor: number;
  etaDaysMin: number;
  etaDaysMax: number;
}

/**
 * Costo del impreso para el precio (DECISIONS 241): siempre el de la imprenta que se va a usar,
 * con el margen encima (el margen nunca absorbe diferencias). Con la dirección, la imprenta
 * elegida para ella (`routing`); sin dirección, la que gana con la dirección de ejemplo del país
 * (`estimate`), con el envío pendiente; si ninguna imprenta cotizó, la matriz (`matrix`, por
 * ejemplar). Null si ninguna imprenta activa puede con este libro.
 */
export function bookPrintCost(input: {
  routing: PrintRouting | null;
  estimate: PrintEstimate | null;
  matrix: { productionUsdMinor: number; etaDaysMin: number; etaDaysMax: number } | null;
  quantity: number;
  /** Costo por ejemplar de la matriz para esa imprenta (la regla del 5 %); null si no hay fila. */
  matrixFor?: (provider: string) => number | null;
}): PrintCost | null {
  const { routing, estimate, matrix } = input;
  if (!matrix) return null;
  const quantity = Math.max(1, Math.floor(input.quantity));
  // El precio cambia solo si el costo se mueve más de 5 % respecto de la matriz.
  const stable = (provider: string, totalUsdMinor: number) =>
    stablePrintCost(Math.round(totalUsdMinor / quantity), input.matrixFor?.(provider) ?? null) *
    quantity;
  if (routing) {
    return {
      productionUsdMinor: stable(
        routing.provider,
        routing.productionCostUsdMinor ?? routing.totalCostUsdMinor,
      ),
      shippingUsdMinor: routing.shippingCostUsdMinor ?? 0,
      etaDaysMin: routing.etaDaysMin,
      etaDaysMax: routing.etaDaysMax,
    };
  }
  if (estimate) {
    return {
      productionUsdMinor: stable(estimate.provider, estimate.productionUsdMinor),
      shippingUsdMinor: null,
      etaDaysMin: estimate.etaDaysMin,
      etaDaysMax: estimate.etaDaysMax,
    };
  }
  return {
    productionUsdMinor: matrix.productionUsdMinor * quantity,
    shippingUsdMinor: null,
    etaDaysMin: matrix.etaDaysMin,
    etaDaysMax: matrix.etaDaysMax,
  };
}

/** Impresión por ejemplar de un costo (lo mismo que divide `quote`). */
export const perCopy = (cost: PrintCost, quantity: number) =>
  Math.round(cost.productionUsdMinor / Math.max(1, Math.floor(quantity)));

/** Se opina sobre lo recibido: el digital listo o el impreso entregado. */
export function reviewable(order: { status: OrderStatus; items: { format: BookFormat }[] }) {
  const digitalOnly = order.items.every((item) => item.format === 'digital');
  return order.status === 'delivered' || (order.status === 'ready' && digitalOnly);
}

function dateOf(value: unknown): Date | null {
  if (value instanceof Date) return value;
  if (value && typeof value === 'object' && 'toDate' in value) {
    return (value as { toDate(): Date }).toDate();
  }
  return null;
}

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (value && typeof value === 'object' && 'toDate' in value) {
    return (value as { toDate(): Date }).toDate().toISOString();
  }
  return new Date(0).toISOString();
}

/**
 * Checkout y pagos. El precio se calcula siempre acá; el pedido congela el precio (cada
 * componente) y la huella de lo aprobado. El pago se confirma solo por el webhook firmado.
 */
export class CheckoutService {
  constructor(
    private readonly db: Firestore,
    private readonly providers: ProviderRegistry,
    private readonly catalog: CatalogRepository,
    private readonly previews: PreviewService,
    private readonly events: PipelineEventPublisher,
    private readonly conversions: ConversionReporter,
    private readonly log: FastifyBaseLogger,
    private readonly options: {
      devToolsEnabled: boolean;
      mockWebhookSecret: string;
      /** Tipo de cambio del día (el precio se calcula en dólares y se convierte). */
      fx: () => Promise<FxRates>;
    },
    private readonly notifier: EmailNotifier | null = null,
    private readonly pro: ProService | null = null,
  ) {
    this.packs = new PackService(db);
  }

  /** Saldo de los packs de cuentos prepagos (DECISIONS 404). */
  readonly packs: PackService;

  // ------------------------------------------------------------------ precio

  /**
   * Cotización para el checkout. Un impreso con la dirección completa se cotiza con las
   * imprentas (impresión y envío reales); sin dirección, con la dirección de ejemplo del país y el
   * envío queda pendiente. Las tarjetas de cada formato salen del mismo costo que el resumen.
   */
  async quote(uid: string, body: QuoteBody) {
    const source = body.sourceOrderId
      ? await this.reorderSource(uid, body.sourceOrderId, body.format, body.kit !== null)
      : null;
    const loaded = source ?? (await this.loadBook(uid, body));
    // Otra copia de un libro ya comprado: solo impresa (el PDF ya lo tiene).
    const availableFormats = (await this.availableFormats(body.country, loaded.pages)).filter(
      (format) => !source || format !== 'digital',
    );
    // El costo de impresión de cada formato impreso (el elegido con su cantidad; los demás, de a
    // uno): con la dirección, la imprenta que gana para ella; sin dirección, el estimado del país.
    const costs = new Map<BookFormat, PrintCost | null>();
    if (!body.kit) {
      await Promise.all(
        availableFormats
          .filter((format) => format !== 'digital')
          .map(async (format) => {
            const quantity = format === body.format ? body.quantity : 1;
            costs.set(
              format,
              await this.printCostFor({ ...body, format, quantity }, loaded.pages).catch(
                () => null,
              ),
            );
          }),
      );
    }
    const result = await this.price(
      loaded.book,
      body,
      loaded.pages,
      source !== null,
      costs.get(body.format) ?? null,
    );
    // Pack con cuentos que cubre este libro: el checkout ofrece usarlo (DECISIONS 404).
    const covered = packCovers({
      channel: typeof loaded.book.channel === 'string' ? loaded.book.channel : null,
      format: body.format,
      kit: body.kit !== null,
      reorder: source !== null,
    });
    const usable = covered ? await this.packs.usable(uid) : null;
    const usePack = body.usePack && usable !== null;
    const [country, pricing, fx, pro] = await Promise.all([
      this.catalog.country(body.country),
      this.catalog.productPricing(),
      this.options.fx(),
      this.professional(loaded.book),
    ]);
    return {
      snapshot: usePack ? withPack(result.snapshot) : result.snapshot,
      couponError: usePack ? null : result.couponError,
      pack: usable
        ? {
            remaining: usable.pack.remaining,
            size: usable.pack.size,
            validUntil: usable.pack.validUntil?.toISOString() ?? '',
          }
        : null,
      availableFormats,
      // Las tarjetas del checkout: el mismo cálculo y el mismo costo que el renglón del libro.
      formatPrices: body.kit
        ? []
        : bookFormatPrices({
            country,
            pricing,
            ...(await this.pricedPages(loaded.book, loaded.pages)),
            minPages: miniPricedPages(await this.catalog.editorial()),
            professional: pro?.professional ?? false,
            formats: availableFormats,
            productionUsdMinor: (format) => {
              const cost = costs.get(format);
              return cost ? perCopy(cost, format === body.format ? body.quantity : 1) : null;
            },
          }),
      // Referencia en la moneda del país del pedido (en un impreso, el de envío).
      local: referenceCurrency(body.country, country, fx),
    };
  }

  /** ¿La dirección alcanza para cotizar con las imprentas? */
  private static routable(body: Pick<CheckoutBody, 'shippingAddress'> & { country: CountryCode }) {
    return (
      body.shippingAddress?.country === body.country &&
      addressProblems(body.shippingAddress).length === 0
    );
  }

  /**
   * Costo de impresión de un formato para este libro (ver `bookPrintCost`): con la dirección, la
   * imprenta elegida para ella; sin dirección, el estimado del país; si nada cotiza, la matriz.
   */
  private async printCostFor(
    body: PriceBody & Pick<CheckoutBody, 'shippingAddress'>,
    pages: number,
    routing?: PrintRouting | null,
  ): Promise<PrintCost | null> {
    if (body.format === 'digital') return null;
    const options = await this.catalog.printOptions(body.country);
    const matrix = referencePrintCost(
      options,
      body.format,
      pages,
      this.activePrinters(),
      body.quantity,
    );
    if (!matrix) return null;
    const routed =
      routing !== undefined
        ? routing
        : CheckoutService.routable(body)
          ? await this.routePrint(body, pages)
          : null;
    return bookPrintCost({
      routing: routed,
      estimate: routed
        ? null
        : await this.printEstimate(body.country, body.format, pages, body.quantity),
      matrix,
      quantity: body.quantity,
      matrixFor: (provider) => matrixCostFor(options, body.format, provider, body.country),
    });
  }

  /**
   * Páginas que pagan margen (las de contenido, también las de actividades; nunca menos que el
   * mini) y las que pagan IA (las de ilustración generada). DECISIONS 241, 242 y 246.
   */
  private async pricedPages(book: Record<string, unknown>, interiorPages: number) {
    const preview = book.preview as { activityPages?: number } | null | undefined;
    const editorial = await this.catalog.editorial();
    const shape = {
      length: (book.length as BookLength | null | undefined) ?? null,
      contentType: (book.contentType as ContentType | null | undefined) ?? null,
      interiorPages,
      activityPages: preview?.activityPages ?? 0,
    };
    return {
      pages: pricedPages(contentPages(shape, editorial), editorial),
      aiPages: pricedPages(generatedPages(shape, editorial), editorial),
    };
  }

  private activePrinters(): string[] {
    return this.providers.printers().map((printer) => printer.id);
  }

  /** Profesionales: lo decide la cuenta (servidor), nunca la petición. */
  private professional(book: Record<string, unknown>) {
    return this.pro && typeof book.ownerUid === 'string'
      ? this.pro.context(book.ownerUid)
      : Promise.resolve(null);
  }

  /** Formatos que este libro admite en el país: el digital y los impresos que alguna imprenta puede. */
  private async availableFormats(country: CountryCode, pages: number): Promise<BookFormat[]> {
    const options = await this.catalog.printOptions(country);
    const active = this.providers.printers().map((printer) => printer.id);
    return [
      'digital',
      ...PRINT_FORMATS.filter(
        (format): format is Exclude<PrintFormat, 'card'> =>
          format !== 'card' &&
          printCandidates(
            options,
            [{ format, pages: printPageCount(format, pages), quantity: 1 }],
            active,
          ).length > 0,
      ),
    ];
  }

  /** El libro tiene que estar aprobado y vigente. */
  private async loadBook(uid: string, body: PriceBody) {
    const ref = this.db.collection(COLLECTIONS.books).doc(body.bookId);
    const book = (await ref.get()).data();
    if (book?.ownerUid !== uid) throw new AppError(404, 'not_found', 'Libro inexistente.');
    const preview = await this.previews.get(uid, body.bookId);
    if (
      book.status !== 'preview_ready' ||
      preview.preview?.stage !== 'complete' ||
      !preview.preview.character?.approved
    ) {
      throw new AppError(409, 'bad_request', 'Primero aprueba al personaje y la muestra.');
    }
    if (preview.preview.stale) {
      throw new AppError(409, 'bad_request', 'Cambiaste tus elecciones: crea la muestra de nuevo.');
    }
    const pages = (book.preview as { interiorPages?: number } | null)?.interiorPages ?? 0;
    return {
      book,
      preview: book.preview as Parameters<typeof previewFingerprint>[0],
      pages,
    };
  }

  /**
   * Precio de un libro ya validado (DECISIONS 096 y 241): costo + margen del producto. El
   * impreso usa el costo de la imprenta que se va a usar (con la dirección, la elegida para ella;
   * sin dirección, el estimado del país): el margen queda fijo y el precio sigue al costo.
   */
  private async price(
    book: Record<string, unknown>,
    body: PriceBody,
    pages: number,
    reorder = false,
    /** Impreso: el costo de la imprenta que se va a usar (`printCostFor`). */
    print: PrintCost | null = null,
  ) {
    if (body.kit) return this.priceKit(book, body, body.kit, reorder);
    // Nunca se manda a imprenta algo incompatible: alguna imprenta activa tiene que poder.
    if (body.format !== 'digital' && !print) throw printUnavailable();
    const [country, pricing, fx, coupon, promotions, pro] = await Promise.all([
      this.catalog.country(body.country),
      this.catalog.productPricing(),
      this.options.fx(),
      body.couponCode ? this.coupon(body.couponCode) : Promise.resolve(null),
      this.promotions(),
      this.professional(book),
    ]);
    const result = quote({
      pro,
      country,
      pricing: pricing[body.format],
      fx,
      print,
      format: body.format,
      // IA y margen por página: solo las páginas con ilustración generada.
      ...(await this.pricedPages(book, pages)),
      // Ningún ebook se cobra por debajo del mini (DECISIONS 246).
      minPages: miniPricedPages(await this.catalog.editorial()),
      quantity: body.quantity,
      coupon,
      couponCode: body.couponCode,
      promotions,
      now: new Date(),
    });
    if (!result.ok) throw new AppError(409, 'bad_request', `No disponible: ${result.error}`);
    return result;
  }

  /**
   * Kit de Eventos: un diseño y varias piezas en digital (la licencia dice cuántas copias). El
   * impreso de las piezas se pide por cotización: nunca se inventa disponibilidad.
   */
  private async priceKit(
    book: Record<string, unknown>,
    body: PriceBody,
    kit: KitSelection,
    reuseDesign: boolean,
  ) {
    if (book.channel !== 'events') {
      throw new AppError(400, 'bad_request', 'El kit es solo para libros de Eventos.');
    }
    if (body.format !== 'digital') {
      throw new AppError(
        409,
        'print_unavailable',
        'Las piezas del kit son digitales para imprimir.',
      );
    }
    const [country, pricing, coupon, promotions] = await Promise.all([
      this.catalog.country(body.country),
      this.catalog.eventPricing(body.country),
      body.couponCode ? this.coupon(body.couponCode) : Promise.resolve(null),
      this.promotions(),
    ]);
    const result = quoteKit({
      country,
      pricing,
      kit,
      reuseDesign,
      coupon,
      couponCode: body.couponCode,
      promotions,
      now: new Date(),
    });
    if (!result.ok) throw new AppError(409, 'bad_request', `No disponible: ${result.error}`);
    return result;
  }

  private async printCandidates(body: PriceBody, pages: number) {
    return printCandidates(
      await this.catalog.printOptions(body.country),
      [{ format: body.format, pages: printPageCount(body.format, pages), quantity: body.quantity }],
      this.providers.printers().map((printer) => printer.id),
    );
  }

  /**
   * Estimado de un país, antes de que la persona cargue su dirección (DECISIONS 241): se cotiza
   * la dirección de ejemplo de ese país con las mismas imprentas y gana la más barata en
   * impresión + envío. Da el precio de la muestra, las landings y el checkout sin dirección. Se
   * guarda 12 horas (una falla, 30 minutos).
   */
  private readonly estimates = new Map<string, { at: number; value: PrintEstimate | null }>();

  async printEstimate(
    country: CountryCode,
    format: BookFormat,
    pages: number,
    quantity = 1,
  ): Promise<PrintEstimate | null> {
    if (format === 'digital') return null;
    const key = `${country}:${format}:${String(pages)}:${String(quantity)}`;
    const cached = this.estimates.get(key);
    const ttl = cached?.value ? 12 * 60 * 60 * 1000 : 30 * 60 * 1000;
    if (cached && Date.now() - cached.at < ttl) return cached.value;
    const sample = SAMPLE_PRINT_ADDRESSES[country];
    let value: PrintEstimate | null = null;
    if (sample) {
      try {
        const pageCount = printPageCount(format, pages);
        const candidates = printCandidates(
          await this.catalog.printOptions(country),
          [{ format, pages: pageCount, quantity }],
          this.activePrinters(),
        );
        if (candidates.length > 0) {
          const routing = await this.routeItems(
            [{ format, pageCount, quantity }],
            { ...sample, country },
            candidates,
          );
          value = {
            provider: routing.provider,
            productionUsdMinor: routing.productionCostUsdMinor ?? routing.totalCostUsdMinor,
            shippingUsdMinor: routing.shippingCostUsdMinor ?? 0,
            etaDaysMin: routing.etaDaysMin,
            etaDaysMax: routing.etaDaysMax,
          };
        }
      } catch {
        value = null;
      }
    }
    this.estimates.set(key, { at: Date.now(), value });
    return value;
  }

  /** Envío estimado a un país (un libro clásico; el cuento grapado, de 12 páginas). */
  async shippingEstimate(country: string, format: 'softcover' | 'hardcover' | 'booklet') {
    const estimate = await this.printEstimate(
      country as CountryCode,
      format,
      format === 'booklet' ? 12 : 28,
    );
    // Lo que se va a cobrar: el envío al costo más su parte de la comisión de cobro.
    const fee = paymentFeePercent((await this.catalog.productPricing())[format]);
    return estimate
      ? {
          shippingUsdMinor: withPaymentFee(estimate.shippingUsdMinor, fee),
          etaDaysMin: estimate.etaDaysMin,
          etaDaysMax: estimate.etaDaysMax,
        }
      : null;
  }

  /**
   * Elige la imprenta: cotiza con todas las que pueden (ya con la dirección) y gana la más
   * barata en impresión + envío; si empatan, la que llega antes. El precio del libro usa su
   * impresión (margen fijo). La elección queda congelada en el pedido.
   */
  private async routePrint(
    body: PriceBody & Pick<CheckoutBody, 'shippingAddress'>,
    pages: number,
  ): Promise<PrintRouting | null> {
    if (body.format === 'digital' || !body.shippingAddress) return null;
    return this.routeItems(
      [
        {
          format: body.format,
          pageCount: printPageCount(body.format, pages),
          quantity: body.quantity,
        },
      ],
      body.shippingAddress,
      await this.printCandidates(body, pages),
    );
  }

  /** Cotiza los ítems con cada imprenta candidata y elige la mejor (se congela en el pedido). */
  private async routeItems(
    items: readonly PrintItem[],
    address: Address,
    candidates: string[],
  ): Promise<PrintRouting> {
    const results = await Promise.all(
      candidates.map(async (provider) => {
        try {
          const printer = this.providers.printer(provider);
          if (!printer) throw new Error('Imprenta inactiva');
          const quoted = await withTimeout(
            printer.quote(items, address, 'USD'),
            PRINT_QUOTE_TIMEOUT_MS,
          );
          return { provider, ok: true as const, ...quoted };
        } catch (error) {
          this.log.warn({ provider, err: error }, 'print quote failed');
          return {
            provider,
            ok: false as const,
            error: quoteErrorMessage(error),
          };
        }
      }),
    );
    const ranked = rankPrintQuotes(results.flatMap((result) => (result.ok ? [result] : [])));
    const best = ranked[0];
    if (!best) throw printUnavailable();
    return {
      provider: best.provider,
      totalCostUsdMinor: best.totalCostUsdMinor,
      productionCostUsdMinor: best.productionCostUsdMinor,
      // En dólares para todas las imprentas: total menos impresión.
      shippingCostUsdMinor: best.totalCostUsdMinor - best.productionCostUsdMinor,
      etaDaysMin: best.etaDaysMin,
      etaDaysMax: best.etaDaysMax,
      quotes: [
        ...ranked.map((quoted) => ({
          provider: quoted.provider,
          totalCostUsdMinor: quoted.totalCostUsdMinor,
          etaDaysMax: quoted.etaDaysMax,
          error: null,
        })),
        ...results.flatMap((result) =>
          result.ok
            ? []
            : [
                {
                  provider: result.provider,
                  totalCostUsdMinor: null,
                  etaDaysMax: null,
                  error: result.error,
                },
              ],
        ),
      ],
      quotedAt: new Date(),
    };
  }

  // ------------------------------------------------------------------ tarjetas

  /** Kit original de las tarjetas: propio, de Celebraciones, terminado y con esas piezas. */
  private async cardsSource(uid: string, body: CardsBody) {
    const sourceRef = this.db.collection(COLLECTIONS.orders).doc(body.sourceOrderId);
    const source = (await sourceRef.get()).data();
    if (source?.ownerUid !== uid) throw new AppError(404, 'not_found', 'Pedido inexistente.');
    const generated = ['ready', 'sent_to_print', 'in_production', 'shipped', 'delivered'];
    if (
      source.channel !== 'events' ||
      !generated.includes(String(source.status)) ||
      !source.snapshot
    ) {
      throw new AppError(
        409,
        'bad_request',
        'Las tarjetas se piden de un kit de Celebraciones terminado.',
      );
    }
    const kit = (source.kit ?? null) as { pieces?: { piece: string }[] } | null;
    for (const { piece } of body.cards) {
      if (!kit?.pieces?.some((item) => item.piece === piece)) {
        throw new AppError(409, 'bad_request', 'Ese kit no incluye esa pieza.');
      }
    }
    const book =
      (await this.db.collection(COLLECTIONS.books).doc(String(source.bookId)).get()).data() ?? {};
    return { source, book, bookId: String(source.bookId) };
  }

  private cardItems(body: CardsBody): PrintItem[] {
    return body.cards.map((card) => ({
      format: 'card',
      piece: card.piece,
      pageCount: 1,
      quantity: card.copies,
    }));
  }

  /** Precio de las tarjetas: con la dirección, la imprenta elegida; sin ella, la estimación. */
  private async priceCards(body: CardsBody, routing: PrintRouting | null) {
    const items = this.cardItems(body);
    const options = await this.catalog.printOptions(body.country);
    const active = this.providers.printers().map((printer) => printer.id);
    const candidates = printCandidates(
      options,
      items.map((item) => ({ format: item.format, pages: 1, quantity: item.quantity })),
      active,
    );
    if (candidates.length === 0) throw printUnavailable();
    const print: PrintCost = routing
      ? {
          productionUsdMinor: routing.productionCostUsdMinor ?? routing.totalCostUsdMinor,
          shippingUsdMinor: routing.shippingCostUsdMinor ?? 0,
          etaDaysMin: routing.etaDaysMin,
          etaDaysMax: routing.etaDaysMax,
        }
      : (() => {
          const usable = options.filter(
            (option) => candidates.includes(option.provider) && option.format === 'card',
          );
          const copies = items.reduce((sum, item) => sum + item.quantity, 0);
          return {
            productionUsdMinor:
              Math.min(...usable.map((option) => option.productionCostUsdMinor)) * copies,
            shippingUsdMinor: null,
            etaDaysMin: Math.min(...usable.map((option) => option.etaDaysMin)),
            etaDaysMax: Math.max(...usable.map((option) => option.etaDaysMax)),
          };
        })();
    const [country, pricing, fx, coupon, promotions] = await Promise.all([
      this.catalog.country(body.country),
      this.catalog.productPricing(),
      this.options.fx(),
      body.couponCode ? this.coupon(body.couponCode) : Promise.resolve(null),
      this.promotions(),
    ]);
    const result = quoteCards({
      country,
      fx,
      print,
      // El margen de impresión es el del cuento grapado (se edita en Precios).
      margin: pricing.booklet.printMargin,
      coupon,
      couponCode: body.couponCode,
      promotions,
      now: new Date(),
    });
    if (!result.ok) throw new AppError(409, 'bad_request', `No disponible: ${result.error}`);
    return result;
  }

  private async routeCards(body: CardsBody): Promise<PrintRouting | null> {
    const address = body.shippingAddress;
    if (address?.country !== body.country || addressProblems(address).length > 0) {
      return null;
    }
    const items = this.cardItems(body);
    const candidates = printCandidates(
      await this.catalog.printOptions(body.country),
      items.map((item) => ({ format: item.format, pages: 1, quantity: item.quantity })),
      this.providers.printers().map((printer) => printer.id),
    );
    return this.routeItems(items, address, candidates);
  }

  async cardsQuote(uid: string, body: CardsBody) {
    await this.cardsSource(uid, body);
    const result = await this.priceCards(body, await this.routeCards(body));
    return { snapshot: result.snapshot, couponError: result.couponError };
  }

  /** Pedido aparte de tarjetas impresas: reutiliza el diseño aprobado del kit (sin IA). */
  async createCards(
    user: { uid: string; email: string | null; anonymous: boolean },
    body: CardsBody,
    origin: string,
  ): Promise<{ orderId: string; checkoutUrl: string }> {
    if (user.anonymous) {
      throw new AppError(403, 'account_required', 'Crea tu cuenta para comprar.');
    }
    const { source, book, bookId } = await this.cardsSource(user.uid, body);
    if (!body.shippingAddress)
      throw new AppError(400, 'bad_request', 'Falta la dirección de envío.');
    if (body.shippingAddress.country !== body.country) {
      throw new AppError(400, 'bad_request', 'La dirección tiene que ser del país elegido.');
    }
    const problems = addressProblems(body.shippingAddress);
    if (problems.length > 0) {
      throw new AppError(400, 'validation_failed', `Revisa la dirección: ${problems.join(', ')}.`);
    }
    const printRouting = await this.routeCards(body);
    const price = await this.priceCards(body, printRouting);
    const snapshot = source.snapshot as { title?: string };
    return this.open(user, origin, {
      bookId,
      book,
      body: {
        format: 'digital',
        country: body.country,
        quantity: 1,
        couponCode: body.couponCode,
        kit: null,
        usePack: false,
        shippingAddress: body.shippingAddress,
        gift: { isGift: false, message: null },
        analyticsConsent: body.analyticsConsent,
        bookId,
        siteLocale: body.siteLocale,
      },
      price: price.snapshot,
      title: snapshot.title ?? 'StoryNido',
      items: body.cards.map((card) => ({
        piece: card.piece,
        format: 'card',
        quantity: card.copies,
      })),
      address: body.shippingAddress,
      fields: {
        sourceOrderId: body.sourceOrderId,
        printRouting,
        snapshot: source.snapshot,
        snapshotHash: source.snapshotHash ?? null,
        approval: source.approval ?? null,
        // Qué piezas se imprimen y cuántas (el worker las maqueta del kit del pedido original).
        cards: body.cards,
      },
    });
  }

  private async coupon(code: string): Promise<Coupon | null> {
    const data = (await this.db.collection(COLLECTIONS.coupons).doc(code).get()).data();
    return data
      ? ({
          ...data,
          ...dates(data, ['validFrom', 'validUntil', 'createdAt', 'updatedAt']),
        } as Coupon)
      : null;
  }

  private async promotions(): Promise<Promotion[]> {
    const snap = await this.db.collection(COLLECTIONS.promotions).where('active', '==', true).get();
    return snap.docs.map(
      (doc) =>
        ({
          ...doc.data(),
          ...dates(doc.data(), ['startsAt', 'endsAt', 'createdAt', 'updatedAt']),
        }) as Promotion,
    );
  }

  // ------------------------------------------------------------------ checkout

  async create(
    user: { uid: string; email: string | null; anonymous: boolean },
    body: CheckoutBody,
    origin: string,
  ): Promise<{ orderId: string; checkoutUrl: string }> {
    if (user.anonymous) {
      throw new AppError(403, 'account_required', 'Crea tu cuenta para comprar.');
    }
    const { book, preview, pages } = await this.loadBook(user.uid, body);
    this.checkAddress(body);
    const printRouting = await this.routePrint(body, pages);
    const result = await this.price(
      book,
      body,
      pages,
      false,
      await this.printCostFor(body, pages, printRouting),
    );
    return this.open(user, origin, {
      bookId: body.bookId,
      book,
      body,
      price: result.snapshot,
      title: preview.title,
      fields: {
        approval: { fingerprint: previewFingerprint(preview), approvedAt: new Date() },
        printRouting,
      },
    });
  }

  /**
   * Recompra con un clic: el mismo libro (ya generado) en otro formato o como regalo. Copia el
   * libro congelado del pedido original: el pipeline no vuelve a llamar a la IA.
   */
  async reorder(
    user: { uid: string; email: string | null; anonymous: boolean },
    sourceOrderId: string,
    body: Omit<CheckoutBody, 'bookId'>,
    origin: string,
  ): Promise<{ orderId: string; checkoutUrl: string }> {
    if (user.anonymous) {
      throw new AppError(403, 'account_required', 'Crea tu cuenta para comprar.');
    }
    const { source, book, bookId, pages } = await this.reorderSource(
      user.uid,
      sourceOrderId,
      body.format,
      body.kit !== null,
    );
    const full = { ...body, bookId };
    this.checkAddress(full);
    const printRouting = await this.routePrint(full, pages);
    const price = await this.price(
      book,
      full,
      pages,
      true,
      await this.printCostFor(full, pages, printRouting),
    );
    const snapshot = source.snapshot as { title?: string };
    return this.open(user, origin, {
      bookId,
      book,
      body: full,
      price: price.snapshot,
      title: snapshot.title ?? 'StoryNido',
      fields: {
        sourceOrderId,
        printRouting,
        snapshot: source.snapshot,
        snapshotHash: source.snapshotHash ?? null,
        approval: source.approval ?? null,
      },
    });
  }

  /**
   * Pedido original de una recompra: propio y terminado. Un libro se vuelve a pedir solo impreso
   * (el PDF ya lo tiene y se descarga gratis) y solo si se creó para imprimir. El kit de Eventos no
   * se vuelve a pedir: ya tiene todos los archivos y las copias que imprima no cambian el precio.
   */
  private async reorderSource(
    uid: string,
    sourceOrderId: string,
    format: BookFormat,
    kit: boolean,
  ) {
    const sourceRef = this.db.collection(COLLECTIONS.orders).doc(sourceOrderId);
    const source = (await sourceRef.get()).data();
    if (source?.ownerUid !== uid) throw new AppError(404, 'not_found', 'Pedido inexistente.');
    const generated = ['ready', 'sent_to_print', 'in_production', 'shipped', 'delivered'];
    if (!generated.includes(String(source.status)) || !source.snapshot) {
      throw new AppError(409, 'bad_request', 'Ese libro todavía no está terminado.');
    }
    if (kit || source.kit) {
      throw new AppError(
        409,
        'bad_request',
        'El kit ya tiene todos sus archivos: descárgalo desde Mis cuentos e imprime las copias que necesites.',
      );
    }
    const sourceItems = (source.items ?? []) as { format: BookFormat }[];
    // Las ilustraciones de un libro digital son de pantalla (1K): no alcanzan para imprimir.
    const printable = sourceItems.some((item) => item.format !== 'digital');
    if (!printable) {
      throw new AppError(
        409,
        'print_unavailable',
        'Este libro se creó en digital y no se puede imprimir.',
      );
    }
    if (format === 'digital') {
      throw new AppError(
        400,
        'bad_request',
        'El PDF ya lo tienes: descárgalo gratis desde Mis cuentos. La copia nueva es impresa.',
      );
    }
    const layout = (
      await sourceRef.collection(COLLECTIONS.orderSteps).doc('layout_pdf').get()
    ).data() as { output?: { files?: { format: string; pages: number }[] } } | undefined;
    const digital = layout?.output?.files?.find((file) => file.format === 'digital');
    const bookId = String(source.bookId);
    const book = (await this.db.collection(COLLECTIONS.books).doc(bookId).get()).data() ?? {};
    return { source, book, bookId, pages: digital ? digital.pages - 2 : 0 };
  }

  private checkAddress(body: CheckoutBody) {
    if (body.format === 'digital') return;
    if (!body.shippingAddress)
      throw new AppError(400, 'bad_request', 'Falta la dirección de envío.');
    if (body.shippingAddress.country !== body.country) {
      throw new AppError(400, 'bad_request', 'La dirección tiene que ser del país elegido.');
    }
    const problems = addressProblems(body.shippingAddress);
    if (problems.length > 0) {
      throw new AppError(400, 'validation_failed', `Revisa la dirección: ${problems.join(', ')}.`);
    }
  }

  /** Abre el pedido (pendiente de pago, con el precio congelado) y la sesión de pago. */
  private async open(
    user: { uid: string; email: string | null },
    origin: string,
    input: {
      bookId: string;
      book: Record<string, unknown>;
      body: CheckoutBody;
      price: PriceSnapshot;
      title: string;
      fields: Record<string, unknown>;
      /** Pedido de tarjetas: sus propias líneas y la dirección de entrega. */
      items?: { piece: string; format: string; quantity: number }[];
      address?: Address;
    },
  ): Promise<{ orderId: string; checkoutUrl: string }> {
    const { book, body, price } = input;
    // La vuelta del pago sigue en el idioma de la página, no en el del libro (DECISIONS 383).
    const locale = body.siteLocale ?? (book.language as Locale | undefined) ?? 'es';
    const ref = this.db.collection(COLLECTIONS.orders).doc();
    const now = new Date();
    // Un cuento del pack (DECISIONS 404): solo cuentos en PDF, y se descuenta junto con el pedido.
    const usePack = body.usePack;
    if (
      usePack &&
      !packCovers({
        channel: typeof book.channel === 'string' ? book.channel : null,
        format: body.format,
        kit: Boolean(body.kit),
        reorder: 'sourceOrderId' in input.fields,
      })
    ) {
      throw new AppError(409, 'bad_request', 'El pack es para cuentos en PDF.');
    }
    // Nada de cupones ni otros descuentos: el libro entero sale del pack.
    const finalPrice = usePack ? withPack(price) : price;
    // Cupón de cortesía que deja el pedido en cero: no hay nada que cobrar (DECISIONS 378).
    const courtesy =
      !usePack && finalPrice.totalMinor === 0 && finalPrice.discount.reason === 'coupon';
    const provider = usePack
      ? PACK_PROVIDER
      : courtesy
        ? COURTESY_PROVIDER
        : this.providers.payment().id;
    const data = {
      ownerUid: user.uid,
      bookId: input.bookId,
      bookTitle: input.title,
      status: 'pending_payment',
      channel: typeof book.channel === 'string' ? book.channel : 'families',
      // Eventos: una línea por pieza del kit, con las copias que autoriza la licencia.
      items:
        input.items ??
        (body.kit
          ? body.kit.pieces.map((item) => ({
              piece: item.piece,
              format: 'digital',
              quantity: item.copies,
            }))
          : [{ piece: 'book', format: body.format, quantity: body.quantity }]),
      kit: body.kit ? { ...body.kit, paper: paperFor(body.country) } : null,
      country: body.country,
      currency: finalPrice.currency,
      amounts: {
        subtotalMinor: finalPrice.subtotalMinor,
        discountMinor: finalPrice.discount.minor,
        shippingMinor: finalPrice.shipping.minor,
        taxMinor: finalPrice.tax.minor,
        totalMinor: finalPrice.totalMinor,
      },
      priceSnapshot: finalPrice,
      couponCode: finalPrice.discount.reason === 'coupon' ? finalPrice.discount.label : null,
      gift: body.gift,
      shippingAddress: input.address ?? (body.format === 'digital' ? null : body.shippingAddress),
      analyticsConsent: body.analyticsConsent,
      payment: {
        provider,
        checkoutSessionId: null,
        paymentId: null,
      },
      print: null,
      costsUsdMicros: { ai: 0, print: 0, shipping: 0 },
      pipeline: {
        generation: 0,
        runId: null,
        startedAt: null,
        finishedAt: null,
        failedStep: null,
        error: null,
      },
      ...input.fields,
      createdAt: now,
      updatedAt: now,
    };
    if (usePack) {
      await this.db.runTransaction(async (tx) => {
        const pack = await this.packs.redeemIn(tx, user.uid, now);
        tx.set(ref, { ...data, pack });
      });
    } else {
      await ref.set(data);
    }

    const successUrl = `${origin}/${locale}/${ORDER_PATH[locale]}/${ref.id}`;
    if (courtesy || usePack) {
      // Se confirma acá mismo, por el mismo camino que un pago (una sola vez, suma el uso del
      // cupón y arranca la fabricación); el comprador va directo a la página del pedido.
      await this.record(provider, {
        type: 'checkout.completed',
        eventId: ref.id,
        orderId: ref.id,
        sessionId: `${provider}_${ref.id}`,
        paymentId: `${provider}_${ref.id}`,
        amountMinor: 0,
        currency: finalPrice.currency,
      });
      return { orderId: ref.id, checkoutUrl: successUrl };
    }

    const session = await this.providers.payment().createCheckout({
      orderId: ref.id,
      customerEmail: user.email,
      currency: finalPrice.currency,
      locale,
      // Un solo ítem con el total calculado acá: el proveedor nunca recalcula el precio.
      lineItems: [{ name: input.title, amountMinor: finalPrice.totalMinor, quantity: 1 }],
      successUrl,
      cancelUrl: `${origin}/${locale}/${CREATE_PATH[locale]}/${input.bookId}`,
    });
    await ref.update({ 'payment.checkoutSessionId': session.id, updatedAt: new Date() });
    return { orderId: ref.id, checkoutUrl: session.url };
  }

  async order(uid: string, orderId: string): Promise<PublicOrder> {
    const ref = this.db.collection(COLLECTIONS.orders).doc(orderId);
    const [snap, reviewSnap, layoutSnap] = await Promise.all([
      ref.get(),
      this.db.collection(COLLECTIONS.reviews).doc(orderId).get(),
      ref.collection(COLLECTIONS.orderSteps).doc('layout_pdf').get(),
    ]);
    const order = snap.data() as OrderDoc | undefined;
    if (order?.ownerUid !== uid) throw new AppError(404, 'not_found', 'Pedido inexistente.');
    const review = reviewSnap.data();
    const progress =
      order.status === 'generating' || order.status === 'paid'
        ? await this.orderProgress(ref, order).catch((error: unknown) => {
            this.log.warn({ err: error, orderId }, 'could not compute order progress');
            return null;
          })
        : null;
    return {
      orderId,
      bookId: order.bookId,
      status: order.status,
      items: order.items.map((item) => ({ format: item.format, quantity: item.quantity })),
      // Los pedidos simulados de desarrollo (POST /v1/dev/books/:bookId/paid-order) no tienen
      // precio congelado: sin el null, la respuesta no pasaba el esquema y devolvía 500.
      priceSnapshot: order.priceSnapshot ?? null,
      createdAt: toIso(order.createdAt),
      canSimulatePayment:
        this.options.devToolsEnabled &&
        order.status === 'pending_payment' &&
        this.providers.payment().id === 'mock',
      canSimulatePrint:
        this.options.devToolsEnabled &&
        Boolean(order.print?.externalOrderId) &&
        ['sent_to_print', 'in_production', 'shipped'].includes(order.status),
      canDownload: DOWNLOADABLE_STATUSES.includes(order.status),
      canReceipt: (RECEIPT_ORDER_STATUSES as readonly OrderStatus[]).includes(order.status),
      canReview: reviewable(order),
      files: DOWNLOADABLE_STATUSES.includes(order.status)
        ? (
            ((
              layoutSnap.get('output') as { files?: { format: string; kind: string }[] } | undefined
            )?.files ?? []) as { format: string; kind: string }[]
          )
            .filter((file) => file.format === 'digital')
            .map((file) => file.kind)
        : [],
      review: review
        ? { rating: Number(review.rating), comment: (review.comment as string | null) ?? null }
        : null,
      tracking: order.print?.trackingNumber
        ? { number: order.print.trackingNumber, url: order.print.trackingUrl }
        : null,
      progress,
    };
  }

  /**
   * Cuánto va del libro completo: los pasos de esta generación, las páginas ya pintadas y lo que
   * suele tardar cada paso (DECISIONS 262).
   */
  private async orderProgress(ref: DocumentReference, order: OrderDoc) {
    const generation = order.pipeline?.generation ?? 0;
    const steps = ref.collection(COLLECTIONS.orderSteps);
    const [stepsSnap, pagesSnap, times] = await Promise.all([
      steps.get(),
      steps
        .doc('generate_illustrations')
        .collection(COLLECTIONS.illustrationTasks)
        .where('generation', '==', generation)
        .get(),
      this.previews.timings.times(),
    ]);
    const stepStates = stepsSnap.docs
      .filter((doc) => doc.get('generation') === generation)
      .map((doc) => ({
        name: doc.id as PipelineStep,
        status: doc.get('status') as BookStepState['status'],
        startedAt: dateOf(doc.get('startedAt')),
      }));
    const planned = stepsSnap.docs
      .find((doc) => doc.id === 'generate_illustrations')
      ?.get('output.total') as unknown;
    const pagesTotal = typeof planned === 'number' ? planned : pagesSnap.size;
    const pagesDone = pagesSnap.docs.filter((doc) => doc.get('status') === 'succeeded').length;
    return bookProgress({
      steps: stepStates,
      pages: pagesTotal > 0 ? { done: pagesDone, total: pagesTotal } : null,
      times,
      startedAt: dateOf(order.pipeline?.startedAt),
      now: new Date(),
    });
  }

  /** Eventos: cotización de piezas impresas. Le llega al equipo; no se promete disponibilidad. */
  async requestPrintQuote(
    user: { uid: string; email: string | null },
    body: {
      bookId: string;
      country: string;
      pieces: string[];
      copies: number;
      message: string | null;
    },
  ) {
    const book = (await this.db.collection(COLLECTIONS.books).doc(body.bookId).get()).data();
    if (book?.ownerUid !== user.uid) throw new AppError(404, 'not_found', 'Libro inexistente.');
    const ref = await this.db.collection(COLLECTIONS.printQuoteRequests).add({
      ownerUid: user.uid,
      email: user.email,
      bookId: body.bookId,
      country: body.country,
      pieces: body.pieces,
      copies: body.copies,
      message: body.message,
      status: 'new',
      createdAt: new Date(),
    });
    await this.notifier?.adminAlert({
      key: `alert:print_quote:${ref.id}`,
      kind: 'print_quote',
      orderId: null,
      message: `Cotización de impresos (Eventos): ${body.pieces.join(', ')} × ${String(body.copies)} copias, ${body.country}. Contacto: ${user.email ?? 'sin mail'}.${body.message ? ` Mensaje: ${body.message}` : ''}`,
    });
    return { received: true as const };
  }

  // ------------------------------------------------------------------ webhook

  /**
   * Webhook del proveedor: firma verificada y procesamiento idempotente por ID de evento.
   * Devuelve qué pasó; el route responde 200 salvo firma inválida (400).
   */
  async handleWebhook(
    providerId: string,
    rawBody: string,
    headers: Record<string, string | undefined>,
  ): Promise<'processed' | 'duplicate' | 'ignored'> {
    const provider = this.providers.payment();
    if (provider.id !== providerId) throw new AppError(404, 'not_found', 'Proveedor desconocido.');
    let event: PaymentEvent;
    try {
      event = await provider.parseWebhook({ rawBody, headers });
    } catch (error) {
      if (error instanceof WebhookSignatureError) {
        this.log.warn(
          { event: 'webhook_rejected', provider: providerId },
          'payment webhook rejected',
        );
        throw new AppError(400, 'bad_request', 'Firma inválida.');
      }
      throw error;
    }
    return this.record(providerId, event);
  }

  /** Aplica un evento de pago una sola vez (por proveedor e ID de evento). */
  private async record(
    providerId: string,
    event: PaymentEvent,
  ): Promise<'processed' | 'duplicate' | 'ignored'> {
    const eventRef = this.db.collection('paymentEvents').doc(`${providerId}_${event.eventId}`);
    if ((await eventRef.get()).exists) return 'duplicate';

    const outcome = await this.apply(event);
    await eventRef.set({ type: event.type, outcome, at: new Date() });
    return outcome;
  }

  /**
   * El comprador aprobó el pago en nuestra página (PayPal embebido): se cobra y se confirma ya,
   * sin esperar el webhook. Si el cobrador no sabe confirmar o no hay nada aprobado, devuelve el
   * pedido como está y la página sigue esperando el webhook.
   */
  async confirmPayment(uid: string, orderId: string): Promise<PublicOrder> {
    const current = await this.order(uid, orderId);
    if (current.status !== 'pending_payment') return current;
    const provider = this.providers.payment();
    const snap = await this.db.collection(COLLECTIONS.orders).doc(orderId).get();
    const payment = (snap.data() as OrderDoc | undefined)?.payment;
    const sessionId = payment?.checkoutSessionId;
    if (!provider.confirm || payment?.provider !== provider.id || !sessionId) return current;
    let event: PaymentEvent | null;
    try {
      event = await provider.confirm(sessionId, orderId);
    } catch (error) {
      // Tarjeta rechazada al cobrar: el comprador elige otra (no es un error nuestro).
      if (error instanceof PaymentDeclinedError) {
        this.log.warn({ event: 'payment_declined', orderId }, 'payment declined at capture');
        throw new AppError(402, 'payment_declined', 'Tu tarjeta fue rechazada. Prueba con otra.');
      }
      throw error;
    }
    if (event?.type === 'checkout.completed' && event.orderId === orderId) {
      await this.record(provider.id, event);
    }
    return this.order(uid, orderId);
  }

  private async apply(event: PaymentEvent): Promise<'processed' | 'ignored'> {
    switch (event.type) {
      case 'checkout.completed': {
        const packId = packIdFromReference(event.orderId);
        return packId ? this.packPaid(packId, event) : this.paid(event);
      }
      case 'checkout.expired': {
        const packId = packIdFromReference(event.orderId);
        if (packId) return this.packs.cancelPending(packId);
        return this.close(event.orderId, 'pending_payment', 'cancelled');
      }
      case 'refund.succeeded': {
        const order = await this.byPayment(event.paymentId);
        if (order) return this.close(order.id, null, 'refunded');
        return this.packRefunded(event.paymentId);
      }
      case 'dispute.opened': {
        const order = await this.byPayment(event.paymentId);
        await this.db.collection(COLLECTIONS.adminAlerts).add({
          kind: 'payment_dispute',
          orderId: order?.id ?? null,
          step: null,
          message: `Disputa abierta en PayPal por US$ ${(event.amountMinor / 100).toFixed(2)}${order ? ` (pedido ${order.id})` : ''}. Respondela desde PayPal antes del plazo.`,
          createdAt: new Date(),
          resolvedAt: null,
        });
        this.log.error(
          { orderId: order?.id, paymentId: event.paymentId },
          'payment dispute opened',
        );
        return 'processed';
      }
      default:
        return 'ignored';
    }
  }

  /** Pago confirmado: monto y moneda tienen que coincidir con lo congelado en el pedido. */
  private async paid(event: Extract<PaymentEvent, { type: 'checkout.completed' }>) {
    const ref = this.db.collection(COLLECTIONS.orders).doc(event.orderId);
    const outcome = await this.db.runTransaction(async (tx) => {
      const order = (await tx.get(ref)).data() as OrderDoc | undefined;
      if (order?.status !== 'pending_payment') return { kind: 'ignored' as const };
      const expected = order.priceSnapshot;
      if (expected?.totalMinor !== event.amountMinor || expected.currency !== event.currency) {
        return { kind: 'mismatch' as const, order };
      }
      assertOrderTransition(order.status, 'paid');
      tx.update(ref, {
        status: 'paid',
        paidAt: new Date(),
        'payment.paymentId': event.paymentId,
        'payment.checkoutSessionId': event.sessionId,
        ...(typeof event.taxMinor === 'number'
          ? { 'payment.taxMinor': event.taxMinor, 'amounts.taxMinor': event.taxMinor }
          : {}),
        // Comisión real del procesador (PayPal): el admin concilia contra esto.
        ...(typeof event.feeMinor === 'number' ? { 'payment.feeMinor': event.feeMinor } : {}),
        ...(typeof event.netMinor === 'number' ? { 'payment.netMinor': event.netMinor } : {}),
        updatedAt: new Date(),
      });
      tx.update(this.db.collection(COLLECTIONS.books).doc(order.bookId), {
        status: 'ordered',
        updatedAt: new Date(),
      });
      if (order.couponCode) {
        tx.update(this.db.collection(COLLECTIONS.coupons).doc(order.couponCode), {
          redemptions: FieldValue.increment(1),
        });
      }
      return { kind: 'paid' as const, order };
    });
    if (outcome.kind === 'ignored') return 'ignored';
    if (outcome.kind === 'mismatch') {
      // No se fabrica nada si lo cobrado no es lo que congelamos: lo revisa una persona.
      await this.db.collection(COLLECTIONS.adminAlerts).add({
        kind: 'payment_mismatch',
        orderId: event.orderId,
        step: null,
        message: `Cobrado ${String(event.amountMinor)} ${event.currency}; esperado ${String(outcome.order.priceSnapshot?.totalMinor)} ${String(outcome.order.priceSnapshot?.currency)}.`,
        createdAt: new Date(),
        resolvedAt: null,
      });
      this.log.error({ orderId: event.orderId }, 'payment amount mismatch');
      await this.notifier?.adminAlert({
        key: `alert:${event.orderId}:payment_mismatch`,
        kind: 'payment_mismatch',
        orderId: event.orderId,
        message: 'Lo cobrado no coincide con el precio del pedido: no se fabrica hasta revisarlo.',
      });
      return 'processed';
    }
    this.log.info(
      { event: 'order_status', orderId: event.orderId, status: 'paid' },
      'order status changed',
    );
    await this.notifier?.orderStatus(event.orderId, 'paid');
    await this.events.publish({
      type: 'order.paid',
      orderId: event.orderId,
      requestId: `paid:${event.orderId}:${event.paymentId}`,
    });
    if (outcome.order.analyticsConsent && event.amountMinor > 0) {
      await this.conversions
        .purchase({
          orderId: event.orderId,
          valueMinor: event.amountMinor,
          currency: event.currency,
        })
        .catch((error: unknown) => {
          this.log.warn({ err: error, orderId: event.orderId }, 'conversion report failed');
        });
    }
    return 'processed';
  }

  // ------------------------------------------------------------------ packs (DECISIONS 404)

  /** Compra de un pack: queda pendiente de pago con el precio congelado y abre el cobro. */
  async buyPack(
    user: { uid: string; email: string | null; anonymous: boolean },
    body: z.output<typeof buyPackBodySchema>,
    origin: string,
  ): Promise<{ packId: string; checkoutUrl: string }> {
    if (user.anonymous) {
      throw new AppError(403, 'account_required', 'Crea tu cuenta para comprar.');
    }
    const payment = this.providers.payment();
    const { id, offer } = await this.packs.createPending(user.uid, body.offerId, {
      provider: payment.id,
      consent: body.analyticsConsent,
    });
    const locale = body.siteLocale ?? 'es';
    const page = `${origin}/${locale}/${PACK_PATH[locale]}`;
    const session = await payment.createCheckout({
      orderId: packPaymentReference(id),
      customerEmail: user.email,
      currency: 'USD',
      locale,
      lineItems: [
        {
          name: `StoryNido · ${String(offer.size)} cuentos`,
          amountMinor: offer.priceMinor,
          quantity: 1,
        },
      ],
      successUrl: `${page}?pack=${id}`,
      cancelUrl: page,
    });
    await this.packs.setSession(id, session.id);
    return { packId: id, checkoutUrl: session.url };
  }

  /** El comprador aprobó el pago del pack en la página: se cobra y se activa ya. */
  async confirmPack(uid: string, packId: string) {
    const current = await this.packs.get(uid, packId);
    if (current.pack.status !== 'pending_payment') return this.packs.toPublic(packId, current.pack);
    const provider = this.providers.payment();
    const sessionId = current.pack.payment.checkoutSessionId;
    if (provider.confirm && current.pack.payment.provider === provider.id && sessionId) {
      let event: PaymentEvent | null;
      try {
        event = await provider.confirm(sessionId, packPaymentReference(packId));
      } catch (error) {
        if (error instanceof PaymentDeclinedError) {
          this.log.warn({ event: 'payment_declined', packId }, 'pack payment declined');
          throw new AppError(402, 'payment_declined', 'Tu tarjeta fue rechazada. Prueba con otra.');
        }
        throw error;
      }
      if (event?.type === 'checkout.completed' && event.orderId === packPaymentReference(packId)) {
        await this.record(provider.id, event);
      }
    }
    const after = await this.packs.get(uid, packId);
    return this.packs.toPublic(packId, after.pack);
  }

  private async packPaid(
    packId: string,
    event: Extract<PaymentEvent, { type: 'checkout.completed' }>,
  ): Promise<'processed' | 'ignored'> {
    const outcome = await this.packs.paid(packId, event);
    if (outcome.kind === 'ignored') return 'ignored';
    if (outcome.kind === 'mismatch') {
      await this.db.collection(COLLECTIONS.adminAlerts).add({
        kind: 'payment_mismatch',
        orderId: null,
        step: null,
        message: `Pack ${packId}: cobrado ${String(event.amountMinor)} ${event.currency}; esperado ${String(outcome.pack?.priceMinor)} USD. No se activó.`,
        createdAt: new Date(),
        resolvedAt: null,
      });
      this.log.error({ packId }, 'pack payment amount mismatch');
      return 'processed';
    }
    this.log.info({ event: 'pack_paid', packId }, 'pack paid');
    if (outcome.pack?.analyticsConsent && event.amountMinor > 0) {
      await this.conversions
        .purchase({
          orderId: packPaymentReference(packId),
          valueMinor: event.amountMinor,
          currency: event.currency,
        })
        .catch((error: unknown) => {
          this.log.warn({ err: error, packId }, 'conversion report failed');
        });
    }
    return 'processed';
  }

  private async packRefunded(paymentId: string): Promise<'processed' | 'ignored'> {
    const refunded = await this.packs.refundedByPayment(paymentId);
    if (!refunded?.changed) return 'ignored';
    const used = refunded.pack.size - refunded.pack.remaining;
    this.log.info({ event: 'pack_refunded', packId: refunded.id, used }, 'pack refunded');
    if (used > 0) {
      // Reembolso de un pack ya usado: lo revisa una persona (los cuentos hechos quedan).
      await this.db.collection(COLLECTIONS.adminAlerts).add({
        kind: 'payment_dispute',
        orderId: null,
        step: null,
        message: `Se reembolsó el pack ${refunded.id} con ${String(used)} cuentos ya usados.`,
        createdAt: new Date(),
        resolvedAt: null,
      });
    }
    return 'processed';
  }

  private async byPayment(paymentId: string) {
    const snap = await this.db
      .collection(COLLECTIONS.orders)
      .where('payment.paymentId', '==', paymentId)
      .limit(1)
      .get();
    return snap.docs[0] ?? null;
  }

  /** Cambia el estado si la transición vale (y, si se indica, solo desde `from`). */
  private async close(orderId: string, from: OrderStatus | null, to: OrderStatus) {
    const ref = this.db.collection(COLLECTIONS.orders).doc(orderId);
    const outcome = await this.db.runTransaction(async (tx) => {
      const order = (await tx.get(ref)).data() as OrderDoc | undefined;
      if (!order || (from && order.status !== from) || !canTransitionOrder(order.status, to)) {
        return 'ignored' as const;
      }
      tx.update(ref, { status: to, updatedAt: new Date() });
      return 'processed' as const;
    });
    if (outcome === 'processed') {
      this.log.info({ event: 'order_status', orderId, status: to }, 'order status changed');
      await this.notifier?.orderStatus(orderId, to);
    }
    return outcome;
  }

  // ------------------------------------------------------------------ reembolsos

  async refund(actor: { uid: string; email: string | null }, orderId: string, reason: string) {
    const ref = this.db.collection(COLLECTIONS.orders).doc(orderId);
    const order = (await ref.get()).data() as OrderDoc | undefined;
    if (!order) throw new AppError(404, 'not_found', 'Pedido inexistente.');
    if (!order.payment.paymentId || !canTransitionOrder(order.status, 'refunded')) {
      throw new AppError(
        409,
        'bad_request',
        `No se puede reembolsar un pedido en "${order.status}".`,
      );
    }
    if (order.payment.provider === COURTESY_PROVIDER) {
      throw new AppError(
        409,
        'bad_request',
        'Un pedido de cortesía no tiene cobro que reembolsar.',
      );
    }
    if (order.payment.provider === PACK_PROVIDER) {
      // Pagado con el pack: no hay cobro, vuelve el cuento al pack (DECISIONS 404).
      if (order.pack?.packId) {
        await this.packs.release(actor, orderId, order.pack.packId, reason);
      }
      await this.close(orderId, null, 'refunded');
      const status = ((await ref.get()).data() as OrderDoc).status;
      return { status, refundId: `${PACK_PROVIDER}_${orderId}` };
    }
    const refund = await this.providers.payment().refund({
      paymentId: order.payment.paymentId,
      amountMinor: null,
      reason,
      idempotencyKey: `refund:${orderId}`,
    });
    const audit: AuditLogEntry = {
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'order.refund',
      entity: COLLECTIONS.orders,
      entityId: orderId,
      before: { status: order.status },
      after: { refundId: refund.refundId, refundStatus: refund.status, reason },
      at: new Date(),
    };
    await this.db.collection(COLLECTIONS.auditLog).add(audit);
    if (refund.status === 'succeeded') await this.close(orderId, null, 'refunded');
    const status = ((await ref.get()).data() as OrderDoc).status;
    return { status, refundId: refund.refundId };
  }

  // ------------------------------------------------------------------ desarrollo

  /** Pagos simulados: firma el evento como el proveedor y lo procesa igual que el webhook. */
  async simulatePayment(uid: string, orderId: string): Promise<PublicOrder> {
    const current = await this.order(uid, orderId);
    if (!current.canSimulatePayment || !current.priceSnapshot) {
      throw new AppError(409, 'bad_request', 'Este pedido no se puede simular.');
    }
    const webhook = signMockPaymentWebhook(this.options.mockWebhookSecret, {
      id: `evt_sim_${orderId}`,
      type: 'checkout.completed',
      data: {
        orderId,
        sessionId: `sim_${orderId}`,
        paymentId: `pay_sim_${orderId}`,
        amountMinor: current.priceSnapshot.totalMinor,
        currency: current.priceSnapshot.currency,
      },
    });
    await this.handleWebhook('mock', webhook.rawBody, webhook.headers);
    return this.order(uid, orderId);
  }
}

/** Timestamps de Firestore → Date. */
function dates(data: Record<string, unknown>, keys: string[]): Record<string, Date | null> {
  return Object.fromEntries(
    keys.map((key) => {
      const value = data[key];
      if (value instanceof Date) return [key, value];
      if (value && typeof value === 'object' && 'toDate' in value) {
        return [key, (value as { toDate(): Date }).toDate()];
      }
      return [key, null];
    }),
  );
}
