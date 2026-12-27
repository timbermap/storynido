import { EmailNotifier } from '@storynido/emails';
import {
  aiModelSettingsFromEnv,
  CloudTraceSink,
  GoogleAddressValidator,
  createProviderRegistry,
  luluOptionsFromEnv,
  simulatedProviders,
  providerSettingsFromEnv,
} from '@storynido/providers';
import { cloudLoggingOptions } from '@storynido/shared/server';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

import { buildApp } from './app';
import { AnonymousCleanup } from './jobs/anonymous-cleanup';
import { PostSaleJobs } from './jobs/post-sale';
import { PriceCostRefresh } from './jobs/price-costs';
import { PipelineWatchdog } from './jobs/watchdog';
import { loadWorkerEnv } from './config';
import { generationHandlers } from './pipeline/generation';
import { simulatedHandlers } from './pipeline/handlers';
import {
  CloudTasksDispatcher,
  CloudWorkflowsOrchestrator,
  InlineDispatcher,
  LocalOrchestrator,
} from './pipeline/orchestrators';
import { Pipeline } from './pipeline/pipeline';

const env = loadWorkerEnv(process.env);

// Con FIRESTORE_EMULATOR_HOST usa el emulador.
const firebase =
  getApps()[0] ?? initializeApp({ projectId: env.GCP_PROJECT_ID || 'demo-storynido' });

// La app y los orquestadores locales llaman al pipeline recién al atender pedidos, cuando ya existe.
const current = (): Pipeline => pipeline;

// En la nube, los requests muestreados (los pasos de cada pedido) van a Cloud Trace.
const spans =
  env.APP_ENV === 'staging' || env.APP_ENV === 'production'
    ? new CloudTraceSink({
        projectId: env.GCP_PROJECT_ID,
        onError: (error) => {
          app.log.warn({ err: error }, 'cloud trace: no se mandaron spans');
        },
      })
    : undefined;

const app = buildApp({
  logger: cloudLoggingOptions('worker', env.LOG_LEVEL, env.K_REVISION),
  version: env.K_REVISION,
  projectId: env.GCP_PROJECT_ID || 'demo-storynido',
  spans,
  pipeline: current,
  jobs: () => jobs,
  watchdog: () => watchdog,
});

const settings = providerSettingsFromEnv(process.env);
// El worker nunca cobra (payment no cuenta) y, con los impresos apagados, tampoco imprime.
if (
  env.APP_ENV === 'production' &&
  simulatedProviders(settings, {
    printEnabled: process.env.PRINT_ENABLED === 'true',
    ignore: ['payment'],
  }).length > 0
) {
  throw new Error(`Producción no puede usar proveedores simulados: ${JSON.stringify(settings)}`);
}
const providers = createProviderRegistry({
  settings,
  mockWebhookSecret: env.MOCK_WEBHOOK_SECRET,
  gcsBuckets:
    env.BUCKET_PHOTOS && env.BUCKET_ASSETS && env.BUCKET_PDFS
      ? { photos: env.BUCKET_PHOTOS, assets: env.BUCKET_ASSETS, pdfs: env.BUCKET_PDFS }
      : undefined,
  vertexProjectId: env.GCP_PROJECT_ID || undefined,
  vertexLocation: env.VERTEX_LOCATION,
  gelato: env.GELATO_API_KEY
    ? { apiKey: env.GELATO_API_KEY, orderType: env.GELATO_ORDER_TYPE }
    : undefined,
  cloudprinter: env.CLOUDPRINTER_API_KEY
    ? {
        apiKey: env.CLOUDPRINTER_API_KEY,
        webhookKey: env.CLOUDPRINTER_WEBHOOK_KEY ?? null,
      }
    : undefined,
  lulu: luluOptionsFromEnv(env),
  resend: env.RESEND_API_KEY
    ? {
        apiKey: env.RESEND_API_KEY,
        from: env.EMAIL_FROM,
        brand: {
          name: 'StoryNido',
          siteUrl: env.WEB_URL,
          postalAddress: env.EMAIL_POSTAL_ADDRESS ?? null,
        },
      }
    : undefined,
  aiModels: aiModelSettingsFromEnv(process.env),
  localStorage: {
    rootDir: env.LOCAL_STORAGE_DIR,
    publicBaseUrl: env.PUBLIC_API_URL,
    secret: env.LOCAL_STORAGE_SECRET,
  },
});

const db = getFirestore(firebase);
const notifier = new EmailNotifier(db, () => providers.email(), {
  webUrl: env.WEB_URL,
  apiUrl: env.PUBLIC_API_URL,
  // En local alcanza una firma fija; en la nube, sin secreto no se mandan mails de marketing.
  linkSecret:
    env.EMAIL_LINK_SECRET ?? (env.APP_ENV === 'local' ? 'local-dev-email-link-secret' : null),
  adminEmails: env.ADMIN_ALERT_EMAILS,
  adminUrl: env.ADMIN_URL,
  log: app.log,
});
const postSale = new PostSaleJobs(db, notifier);
const anonymousCleanup = new AnonymousCleanup(
  db,
  {
    getUser: async (uid) => {
      try {
        const user = await getAuth(firebase).getUser(uid);
        const lastActive = user.metadata.lastRefreshTime ?? user.metadata.lastSignInTime;
        return {
          anonymous: user.providerData.length === 0,
          lastActive: lastActive ? new Date(lastActive) : null,
        };
      } catch (error) {
        // Solo "no existe" cuenta como borrado; cualquier otro error corta el job.
        if ((error as { code?: string }).code === 'auth/user-not-found') return null;
        throw error;
      }
    },
    deleteUser: (uid) => getAuth(firebase).deleteUser(uid),
  },
  () => providers.storage(),
  app.log,
);
// Costos que siguen solos a la realidad (DECISIONS 241): matriz de imprentas y costo de IA.
const priceCosts = new PriceCostRefresh(db, () => providers.printers(), notifier, app.log);
// Una vez por día: postventa, limpieza de sesiones anónimas abandonadas (privacidad) y costos.
const jobs = {
  run: async () => ({
    ...(await postSale.run()),
    // Si la limpieza falla (por ejemplo, sin permiso de Auth), se registra y el job sigue.
    anonymous: await anonymousCleanup.run().catch((error: unknown) => {
      app.log.error({ err: error }, 'anonymous cleanup failed');
      return null;
    }),
    // Si los costos fallan, la postventa ya corrió: se registra y se sigue.
    costs: await priceCosts.run().catch((error: unknown) => {
      app.log.error({ err: error }, 'price cost refresh failed');
      return null;
    }),
  }),
};
const watchdog = new PipelineWatchdog(
  db,
  notifier,
  app.log,
  env.GCP_PROJECT_ID || 'demo-storynido',
  // El pipeline se arma más abajo: se lo busca al momento de usarlo.
  (event) => pipeline.handleEvent(event),
);

const gcp = { projectId: env.GCP_PROJECT_ID, region: env.GCP_REGION };
const cloud = env.PIPELINE_RUNNER === 'cloud';
const pipeline = new Pipeline(
  getFirestore(firebase),
  env.PIPELINE_HANDLERS === 'simulated'
    ? simulatedHandlers()
    : generationHandlers({
        db: getFirestore(firebase),
        providers,
        log: app.log,
        allowSimulated: env.APP_ENV === 'local' || env.APP_ENV === 'test',
        // Freno de la mesa (DECISIONS 353): encendido en staging; en producción se prende desde
        // Admin (aiConfig.judgeGate = 'on') cuando Sebas lo decida, sin deploy.
        qa: { judgeGate: env.APP_ENV === 'staging' },
        // En la nube, con la cuenta de servicio del worker (sin clave de API).
        ...(cloud && env.GCP_PROJECT_ID
          ? { addressValidator: new GoogleAddressValidator({ projectId: env.GCP_PROJECT_ID }) }
          : {}),
      }),
  cloud
    ? new CloudWorkflowsOrchestrator({ ...gcp, workflow: env.WORKFLOW_NAME })
    : new LocalOrchestrator(current, app.log, env.LOCAL_RETRY_BASE_MS),
  cloud
    ? new CloudTasksDispatcher({
        ...gcp,
        queue: env.ILLUSTRATION_QUEUE,
        workerUrl: env.WORKER_URL,
        invokerEmail: env.INVOKER_SA,
      })
    : new InlineDispatcher(current, app.log, env.LOCAL_RETRY_BASE_MS),
  app.log,
  notifier,
);

// Cloud Run envía SIGTERM antes de apagar la instancia.
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    app.log.info({ signal }, 'shutting down');
    void Promise.all([app.close(), spans?.close()]).then(() => process.exit(0));
  });
}

await app.listen({ port: env.PORT, host: '0.0.0.0' });
