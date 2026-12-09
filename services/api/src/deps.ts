import type { SpanSink } from '@storynido/shared/server';
import type { EmailNotifier } from '@storynido/emails';
import type { MetricsService } from './metrics/service';
import type { AnalyticsService } from './analytics/service';
import type { SocialService } from './social/service';
import type { ProService } from './pro/service';
import type { ProviderRegistry } from '@storynido/providers';
import type { SiteConfig } from '@storynido/shared';
import type { Firestore } from 'firebase-admin/firestore';

import type { AccountService } from './accounts/service';
import type { CatalogRepository } from './catalog';
import type { CheckoutService } from './checkout/service';
import type { PipelineEventPublisher } from './orders/events';
import type { FulfillmentService } from './orders/fulfillment';
import type { ApiConfig } from './config';
import type { JobCallerVerifier } from './jobs-auth';
import type { PhotoService } from './photos/service';
import type { PreviewService } from './preview/service';
import type { ContactAlertSender } from './notify/whatsapp';

export interface VerifiedUser {
  uid: string;
  email: string | null;
  claims: Readonly<Record<string, unknown>>;
}

/** Verifica ID tokens de Firebase Auth. */
export interface TokenVerifier {
  verify(idToken: string): Promise<VerifiedUser>;
}

/** Verifica tokens de Firebase App Check. */
export interface AppCheckVerifier {
  verify(token: string): Promise<boolean>;
}

/** Modo del sitio leído en tiempo real (siteConfig/global). */
export interface SiteConfigSource {
  mode(): SiteConfig['mode'];
}

export interface ApiDeps {
  config: ApiConfig;
  version: string;
  tokens: TokenVerifier;
  appCheck: AppCheckVerifier;
  siteConfig: SiteConfigSource;
  providers: ProviderRegistry;
  catalog: CatalogRepository;
  photos: PhotoService;
  previews: PreviewService;
  accounts: AccountService;
  checkout: CheckoutService;
  fulfillment: FulfillmentService;
  /** Descuento por volumen y recurrencia (de todas las cuentas) y perfil profesional. */
  pro: ProService;
  /** Dashboard del admin: métricas diarias y costo real de IA. */
  metrics: MetricsService;
  /** Marketing: números de Pinterest, Instagram y TikTok leídos por sus APIs. */
  social: SocialService;
  analytics: AnalyticsService;
  /** Mails al cliente y alertas al equipo (idempotentes). */
  notifier: EmailNotifier;
  /** Aviso al WhatsApp del equipo cuando alguien escribe (sin configurar, solo mail). */
  contactAlert?: ContactAlertSender | null;
  /** Eventos del pipeline del pedido (worker directo en local, Pub/Sub en la nube). */
  pipelineEvents: PipelineEventPublisher;
  /** Quién puede llamar a /jobs (Cloud Scheduler); sin esto, esas rutas no existen. */
  jobCaller?: JobCallerVerifier;
  /** Spans de los requests muestreados (Cloud Trace en la nube; sin esto, no se mandan). */
  spans?: SpanSink;
  db: Firestore;
}

/** Fuente fija (tests y arranque antes del primer snapshot). */
export class StaticSiteConfigSource implements SiteConfigSource {
  constructor(public current: SiteConfig['mode'] = 'live') {}

  mode(): SiteConfig['mode'] {
    return this.current;
  }
}
