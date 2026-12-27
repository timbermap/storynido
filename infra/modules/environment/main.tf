locals {
  labels = {
    app        = "storynido"
    env        = var.environment
    managed-by = "terraform"
  }

  is_production = var.environment == "production"

  services = [
    "addressvalidation.googleapis.com",
    "aiplatform.googleapis.com",
    "apikeys.googleapis.com",
    "artifactregistry.googleapis.com",
    "billingbudgets.googleapis.com",
    "cloudbuild.googleapis.com",
    "clouderrorreporting.googleapis.com",
    "cloudscheduler.googleapis.com",
    "cloudtasks.googleapis.com",
    "cloudtrace.googleapis.com",
    "developerconnect.googleapis.com",
    "firebase.googleapis.com",
    "firebaseappcheck.googleapis.com",
    "firebaseapphosting.googleapis.com",
    "firebaserules.googleapis.com",
    "firestore.googleapis.com",
    "iam.googleapis.com",
    "iamcredentials.googleapis.com",
    "identitytoolkit.googleapis.com",
    "logging.googleapis.com",
    "maps-backend.googleapis.com",
    "monitoring.googleapis.com",
    "observability.googleapis.com",
    "places.googleapis.com",
    "pubsub.googleapis.com",
    "recaptchaenterprise.googleapis.com",
    "run.googleapis.com",
    "secretmanager.googleapis.com",
    "storage.googleapis.com",
    "sts.googleapis.com",
    "vision.googleapis.com",
    "workflowexecutions.googleapis.com",
    "workflows.googleapis.com",
  ]

  observability_roles = [
    "roles/cloudtrace.agent",
    "roles/errorreporting.writer",
    "roles/logging.logWriter",
    "roles/monitoring.metricWriter",
  ]
}

data "google_project" "this" {
  project_id = var.project_id
}

module "apis" {
  source = "../apis"

  project_id = var.project_id
  services   = local.services
}

# --- Cuentas de servicio (mínimo privilegio) -----------------------------------

module "service_accounts" {
  source     = "../service_accounts"
  depends_on = [module.apis]

  project_id = var.project_id
  accounts = {
    sn-api = {
      display_name = "StoryNido API"
      description  = "Cloud Run: API pública."
      project_roles = concat(local.observability_roles, [
        "roles/aiplatform.user",
        "roles/cloudtasks.enqueuer",
        "roles/datastore.user",
        "roles/firebaseauth.admin",
        "roles/pubsub.publisher",
        "roles/recaptchaenterprise.agent",
        "roles/workflows.invoker",
      ])
    }
    sn-worker = {
      display_name = "StoryNido worker"
      description  = "Cloud Run: worker del pipeline de generación."
      project_roles = concat(local.observability_roles, [
        "roles/aiplatform.user",
        "roles/cloudtasks.enqueuer",
        "roles/datastore.user",
        # Limpieza diaria de sesiones anónimas abandonadas: lee y borra usuarios de Firebase Auth.
        "roles/firebaseauth.admin",
        "roles/pubsub.publisher",
        # Address Validation con OAuth factura al proyecto (X-Goog-User-Project): DECISIONS 235.
        "roles/serviceusage.serviceUsageConsumer",
        "roles/workflows.invoker",
      ])
    }
    sn-workflows = {
      display_name = "StoryNido workflows"
      description  = "Cloud Workflows: orquestación del pipeline."
      project_roles = [
        "roles/cloudtasks.enqueuer",
        "roles/logging.logWriter",
      ]
    }
    sn-invoker = {
      display_name  = "StoryNido invoker"
      description   = "Identidad OIDC de Cloud Tasks, Pub/Sub y Scheduler para llamar al worker."
      project_roles = []
    }
    sn-deployer = {
      display_name = "StoryNido deployer (GitHub Actions)"
      description  = "CI/CD vía Workload Identity Federation (Cloud Run, reglas e índices de Firestore). Sin claves JSON."
      project_roles = [
        "roles/datastore.indexAdmin",
        "roles/firebase.viewer",
        "roles/firebaserules.admin",
        "roles/run.developer",
        "roles/serviceusage.serviceUsageConsumer",
      ]
    }
  }
}

locals {
  sa      = module.service_accounts.emails
  member  = module.service_accounts.members
  sa_name = module.service_accounts.names
  # Audiencia del token OIDC de Cloud Scheduler para las rutas /jobs de la API.
  jobs_audience = "storynido-api-jobs"
}

# api y worker firman URLs de Storage con su propia identidad (signBlob).
resource "google_service_account_iam_member" "self_token_creator" {
  for_each = toset(["sn-api", "sn-worker"])

  service_account_id = local.sa_name[each.value]
  role               = "roles/iam.serviceAccountTokenCreator"
  member             = local.member[each.value]
}

# Quien encola tareas o crea suscripciones con OIDC debe poder "actuar como" sn-invoker.
resource "google_service_account_iam_member" "invoker_users" {
  for_each = toset(["sn-api", "sn-worker", "sn-workflows"])

  service_account_id = local.sa_name["sn-invoker"]
  role               = "roles/iam.serviceAccountUser"
  member             = local.member[each.value]
}

# El deployer despliega revisiones que corren como sn-api y sn-worker.
resource "google_service_account_iam_member" "deployer_acts_as" {
  for_each = toset(["sn-api", "sn-worker"])

  service_account_id = local.sa_name[each.value]
  role               = "roles/iam.serviceAccountUser"
  member             = local.member["sn-deployer"]
}

# --- Datos ---------------------------------------------------------------------

resource "google_firestore_database" "default" {
  project     = var.project_id
  name        = "(default)"
  location_id = var.firestore_location
  type        = "FIRESTORE_NATIVE"

  point_in_time_recovery_enablement = local.is_production ? "POINT_IN_TIME_RECOVERY_ENABLED" : "POINT_IN_TIME_RECOVERY_DISABLED"
  delete_protection_state           = var.deletion_protection ? "DELETE_PROTECTION_ENABLED" : "DELETE_PROTECTION_DISABLED"

  depends_on = [module.apis]
}

# Contadores de cuota de vistas previas: Firestore los borra solo al vencer expiresAt.
resource "google_firestore_field" "preview_quota_ttl" {
  project    = var.project_id
  database   = google_firestore_database.default.name
  collection = "previewQuota"
  field      = "expiresAt"

  ttl_config {}
  # Sin índices: el campo solo se usa para el TTL.
  index_config {}
}

# Recorrido de cada visita (DECISIONS 395): Firestore lo borra solo a los 60 días (expiresAt).
resource "google_firestore_field" "traffic_visits_ttl" {
  project    = var.project_id
  database   = google_firestore_database.default.name
  collection = "trafficVisits"
  field      = "expiresAt"

  ttl_config {}
  index_config {}
}

module "bucket_photos" {
  source     = "../storage_bucket"
  depends_on = [module.apis]

  project_id = var.project_id
  name       = "${var.project_id}-photos-original"
  location   = var.region
  labels     = merge(local.labels, { data = "minors-photos" })

  # Fotos de menores: borrado automático a los 30 días y sin soft delete,
  # para que un borrado a pedido sea definitivo de inmediato.
  delete_after_days             = 30
  soft_delete_retention_seconds = 0
  cors_origins                  = var.cors_origins
  force_destroy                 = !var.deletion_protection

  iam = {
    api    = { role = "roles/storage.objectAdmin", member = local.member["sn-api"] }
    worker = { role = "roles/storage.objectAdmin", member = local.member["sn-worker"] }
  }
}

module "bucket_assets" {
  source     = "../storage_bucket"
  depends_on = [module.apis]

  project_id    = var.project_id
  name          = "${var.project_id}-generated-assets"
  location      = var.region
  labels        = merge(local.labels, { data = "minors-derived" })
  cors_origins  = var.cors_origins
  force_destroy = !var.deletion_protection

  # Ilustraciones de vistas previas (derivadas de fotos de menores): se borran a los 30 días.
  # Al comprar, el pipeline copia las del pedido a orders/ (fase 08).
  delete_prefixes_after_days    = { "previews/" = 30 }
  soft_delete_retention_seconds = 0

  iam = {
    # La API escribe las ilustraciones de la vista previa.
    api    = { role = "roles/storage.objectAdmin", member = local.member["sn-api"] }
    worker = { role = "roles/storage.objectAdmin", member = local.member["sn-worker"] }
  }
}

module "bucket_pdfs" {
  source     = "../storage_bucket"
  depends_on = [module.apis]

  project_id    = var.project_id
  name          = "${var.project_id}-final-pdfs"
  location      = var.region
  labels        = local.labels
  cors_origins  = var.cors_origins
  force_destroy = !var.deletion_protection

  iam = {
    api    = { role = "roles/storage.objectViewer", member = local.member["sn-api"] }
    worker = { role = "roles/storage.objectAdmin", member = local.member["sn-worker"] }
  }
}

# --- Cómputo -------------------------------------------------------------------

module "registry" {
  source     = "../artifact_registry"
  depends_on = [module.apis]

  project_id    = var.project_id
  region        = var.region
  repository_id = "storynido"
  labels        = local.labels
  writers = {
    deployer = local.member["sn-deployer"]
  }
}

locals {
  common_env = merge({
    APP_ENV        = var.environment
    GCP_PROJECT_ID = var.project_id
    GCP_REGION     = var.region
    BRAND_DOMAIN   = var.public_domain
    LOG_LEVEL      = var.log_level
    BUCKET_PHOTOS  = module.bucket_photos.name
    BUCKET_ASSETS  = module.bucket_assets.name
    BUCKET_PDFS    = module.bucket_pdfs.name
    INVOKER_SA     = local.sa["sn-invoker"]
    # En la nube las fotos van a Cloud Storage (URLs firmadas v4).
    STORAGE_PROVIDER = "gcs"
    PHOTO_ANALYZER   = var.photo_analyzer
    # IA: en producción tiene que ser real (Vertex usa la identidad del servicio, sin claves).
    AI_TEXT_PROVIDER  = var.ai_text_provider
    AI_IMAGE_PROVIDER = var.ai_image_provider
    PRINT_PROVIDERS   = join(",", var.print_providers)
    # Interruptor de la venta de impresos (DECISIONS 295): apagado por defecto.
    PRINT_ENABLED     = var.print_enabled ? "true" : "false"
    GELATO_ORDER_TYPE = var.gelato_order_type
    # Lulu: solo producción usa la API real; el resto, el sandbox (DECISIONS 086).
    LULU_SANDBOX = var.environment == "production" ? "false" : "true"
    # Mails: enlaces a la web, a la API (bajas) y al admin; las alertas van al mail de monitoreo.
    EMAIL_PROVIDER     = var.email_provider
    WEB_URL            = "https://${var.public_domain}"
    PUBLIC_API_URL     = var.api_domain != "" ? "https://${var.api_domain}" : "https://api-${data.google_project.this.number}.${var.region}.run.app"
    ADMIN_URL          = var.admin_url != "" ? var.admin_url : "https://${var.public_domain}"
    ADMIN_ALERT_EMAILS = var.alert_email
    }, var.email_postal_address != "" ? {
    # Dirección postal al pie de los mails (CAN-SPAM la exige en los de marketing).
    EMAIL_POSTAL_ADDRESS = var.email_postal_address
  } : {})
  # Claves de las imprentas activas (los valores se cargan con infra/scripts/set-secret.sh).
  print_secret_env = merge(
    contains(var.print_providers, "gelato") ? { GELATO_API_KEY = "gelato-api-key" } : {},
    contains(var.print_providers, "cloudprinter") ? { CLOUDPRINTER_API_KEY = "cloudprinter-api-key" } : {},
    contains(var.print_providers, "lulu") ? {
      LULU_CLIENT_KEY    = "lulu-client-key"
      LULU_CLIENT_SECRET = "lulu-client-secret"
    } : {},
  )
  # Las señales de las imprentas las recibe solo la API.
  api_print_secret_env = contains(var.print_providers, "cloudprinter") ? {
    CLOUDPRINTER_WEBHOOK_KEY = "cloudprinter-webhook-key"
  } : {}
  email_secret_env = merge(
    var.email_link_secret_loaded ? { EMAIL_LINK_SECRET = "email-link-secret" } : {},
    var.email_provider == "resend" ? { RESEND_API_KEY = "resend-api-key" } : {},
  )
  # Pagos: solo la API cobra. Con "mock" no se lee ningún secreto (DECISIONS 244).
  payment_env = merge(
    { PAYMENT_PROVIDER = var.payment_provider },
    var.payment_provider == "dodo" ? {
      # Fuera de producción, siempre el modo de prueba de Dodo (no cobra).
      DODO_ENV        = var.environment == "production" ? "live_mode" : "test_mode"
      DODO_PRODUCT_ID = var.dodo_product_id
    } : {},
    var.payment_provider == "gumroad" ? { GUMROAD_PRODUCT_URL = var.gumroad_product_url } : {},
    # Fuera de producción, siempre el sandbox de PayPal (no cobra).
    var.payment_provider == "paypal" ? {
      PAYPAL_ENV = var.environment == "production" ? "live" : "sandbox"
    } : {},
  )
  payment_secret_env = merge(
    var.payment_provider == "dodo" ? {
      DODO_API_KEY        = "dodo-api-key"
      DODO_WEBHOOK_SECRET = "dodo-webhook-secret"
    } : {},
    # Gumroad (DECISIONS 255): token de la API (reembolsos) y secreto de la firma de los pings.
    var.payment_provider == "gumroad" ? {
      GUMROAD_ACCESS_TOKEN = "gumroad-access-token"
      GUMROAD_PING_SECRET  = "gumroad-ping-secret"
    } : {},
    # PayPal (DECISIONS 279): credenciales de la app REST y el ID del webhook (verifica la firma).
    var.payment_provider == "paypal" ? {
      PAYPAL_CLIENT_ID     = "paypal-client-id"
      PAYPAL_CLIENT_SECRET = "paypal-client-secret"
      PAYPAL_WEBHOOK_ID    = "paypal-webhook-id"
    } : {},
  )
  # Redes sociales (DECISIONS 309): solo la API las lee, y solo las que están en social_networks
  # (con sus secretos cargados). Sin la lista, el panel de Marketing las muestra «sin conectar».
  social_secret_env = merge(
    # El token de renovación se guarda en Firestore al tocar «Conectar Pinterest» en el admin.
    contains(var.social_networks, "pinterest") ? {
      PINTEREST_APP_ID     = "pinterest-app-id"
      PINTEREST_APP_SECRET = "pinterest-app-secret"
    } : {},
    # Alternativa más simple: el token de acceso generado a mano (dura 30 días).
    contains(var.social_networks, "pinterest-token") ? {
      PINTEREST_ACCESS_TOKEN = "pinterest-access-token"
    } : {},
    contains(var.social_networks, "instagram") ? {
      INSTAGRAM_ACCESS_TOKEN = "instagram-access-token"
      INSTAGRAM_USER_ID      = "instagram-user-id"
    } : {},
    contains(var.social_networks, "tiktok") ? {
      TIKTOK_CLIENT_KEY    = "tiktok-client-key"
      TIKTOK_CLIENT_SECRET = "tiktok-client-secret"
    } : {},
  )
  # Aviso al WhatsApp del equipo (formulario de ayuda): token del usuario del sistema de Meta, ID del
  # número que envía y número que recibe. El número de destino queda solo en Secret Manager.
  whatsapp_secret_env = var.whatsapp_alerts ? {
    WHATSAPP_TOKEN           = "whatsapp-token"
    WHATSAPP_PHONE_NUMBER_ID = "whatsapp-phone-number-id"
    WHATSAPP_ALERT_TO        = "whatsapp-alert-to"
  } : {}
  # Panel Marketing → Google Analytics: la API lee la propiedad GA4 con su cuenta de servicio.
  ga4_env            = var.ga4_property_id != "" ? { GA4_PROPERTY_ID = var.ga4_property_id } : {}
  service_secret_env = merge(local.print_secret_env, local.email_secret_env)
  api_secret_env     = merge(local.service_secret_env, local.api_print_secret_env, local.payment_secret_env, local.social_secret_env, local.whatsapp_secret_env)
}

module "worker" {
  source = "../cloud_run_service"

  project_id      = var.project_id
  region          = var.region
  name            = "worker"
  service_account = local.sa["sn-worker"]
  min_instances   = var.worker_scaling.min
  max_instances   = var.worker_scaling.max
  cpu             = "2"
  # La maqueta del libro impreso (30 ilustraciones a 2K más Chromium) pasaba de 2 GiB y mataba la
  # instancia; con menos pedidos a la vez por instancia cada uno tiene su memoria.
  memory              = "4Gi"
  concurrency         = 2
  timeout_seconds     = 900
  deletion_protection = var.deletion_protection
  labels              = local.labels
  env = merge(local.common_env, {
    # Cloud Workflows orquesta y Cloud Tasks reparte las páginas (en local, todo en el worker).
    PIPELINE_RUNNER    = "cloud"
    WORKFLOW_NAME      = "order-pipeline"
    ILLUSTRATION_QUEUE = "illustrations"
    # URL determinística del propio servicio: destino de las tareas de Cloud Tasks.
    WORKER_URL = "https://worker-${data.google_project.this.number}.${var.region}.run.app"
  })
  secret_env = local.service_secret_env

  invokers = {
    invoker   = local.member["sn-invoker"]
    workflows = local.member["sn-workflows"]
  }

  depends_on = [module.apis]
}

module "api" {
  source = "../cloud_run_service"

  project_id      = var.project_id
  region          = var.region
  name            = "api"
  service_account = local.sa["sn-api"]
  min_instances   = var.api_scaling.min
  max_instances   = var.api_scaling.max
  # La vista previa se genera dentro del request (historia + lámina, o portada y 2 páginas):
  # con modelos reales tarda más de 60 s.
  timeout_seconds = 300
  # Procesa fotos e ilustraciones dentro del request: con 512 MiB se quedaba sin memoria.
  memory              = "1Gi"
  deletion_protection = var.deletion_protection
  labels              = local.labels
  env = merge(local.common_env, {
    WORKER_URL = module.worker.uri
    # Orígenes de la web que pueden llamar a la API desde el navegador (los mismos que el CORS de los buckets).
    CORS_ORIGINS = join(",", var.cors_origins)
    # 2FA del admin (DECISIONS 082); se apaga solo mientras no haya Identity Platform.
    ADMIN_MFA_REQUIRED = tostring(var.admin_mfa_required)
    # Rutas /jobs: solo Cloud Scheduler con un token OIDC de esta cuenta y esta audiencia.
    JOBS_INVOKER_EMAIL = local.sa["sn-invoker"]
    JOBS_AUDIENCE      = local.jobs_audience
  }, local.payment_env, local.ga4_env)
  secret_env = local.api_secret_env

  # La API es pública: la autenticación la hacen Firebase Auth y App Check en la app.
  public = true

  depends_on = [module.apis]
}

resource "google_cloud_run_domain_mapping" "api" {
  count = var.api_domain == "" ? 0 : 1

  project  = var.project_id
  location = var.region
  name     = var.api_domain

  metadata {
    namespace = var.project_id
    labels    = local.labels
  }

  spec {
    route_name = module.api.name
  }
}

# --- Asíncrono -----------------------------------------------------------------

module "messaging" {
  source     = "../messaging"
  depends_on = [module.apis]

  project_id     = var.project_id
  project_number = data.google_project.this.number
  region         = var.region
  labels         = local.labels

  # order.paid, order.retry_step y order.regenerate (API -> worker).
  topics = ["order-events"]

  push_subscriptions = {
    order-events-to-worker = {
      topic                = "order-events"
      push_endpoint        = "${module.worker.uri}/events/pubsub"
      oidc_service_account = local.sa["sn-invoker"]
    }
  }

  queues = {
    # Una tarea por página; el ritmo limita las llamadas al modelo de imágenes.
    illustrations = {
      max_dispatches_per_second = 5
      max_concurrent_dispatches = 20
      max_attempts              = 5
      min_backoff               = "10s"
    }
    emails = {
      max_dispatches_per_second = 20
      max_concurrent_dispatches = 50
      max_attempts              = 10
    }
  }
}

# Cloud Workflows necesita su agente de servicio antes de crear el primer workflow.
resource "google_project_service_identity" "workflows" {
  provider = google-beta

  project = var.project_id
  service = "workflows.googleapis.com"

  depends_on = [module.apis]
}

module "order_pipeline" {
  source     = "../workflow"
  depends_on = [google_project_service_identity.workflows]

  project_id          = var.project_id
  region              = var.region
  name                = "order-pipeline"
  description         = "Pipeline de generación y entrega de un pedido pagado."
  service_account     = local.sa["sn-workflows"]
  source_contents     = file("${path.module}/../../workflows/order-pipeline.yaml")
  deletion_protection = var.deletion_protection
  labels              = local.labels
  env = {
    WORKER_URL = module.worker.uri
  }
}

# --- Postventa: el worker manda reseñas, recordatorios y sugerencias una vez por día ------

resource "google_cloud_scheduler_job" "post_sale" {
  project     = var.project_id
  region      = var.region
  name        = "post-sale-daily"
  description = "Postventa diaria (DECISIONS 078): idempotente, se puede correr de nuevo sin duplicar mails."
  schedule    = "0 15 * * *"
  time_zone   = "Etc/UTC"

  http_target {
    http_method = "POST"
    uri         = "${module.worker.uri}/jobs/daily"
    oidc_token {
      service_account_email = local.sa["sn-invoker"]
      audience              = module.worker.uri
    }
  }

  retry_config {
    retry_count = 2
  }

  depends_on = [module.apis]
}

resource "google_cloud_scheduler_job" "watchdog" {
  project     = var.project_id
  region      = var.region
  name        = "pipeline-watchdog"
  description = "Vigía del pipeline (DECISIONS 089): avisa los pedidos que llevan más de 2 horas generando."
  schedule    = "*/30 * * * *"
  time_zone   = "Etc/UTC"

  http_target {
    http_method = "POST"
    uri         = "${module.worker.uri}/jobs/watchdog"
    oidc_token {
      service_account_email = local.sa["sn-invoker"]
      audience              = module.worker.uri
    }
  }

  retry_config {
    retry_count = 1
  }

  depends_on = [module.apis]
}

# Fila de muestras sin cupo de IA: cada 5 minutos arranca las que esperan, si hay presupuesto.
# La API es pública, así que la ruta verifica el token OIDC (cuenta sn-invoker y esta audiencia).
resource "google_cloud_scheduler_job" "preview_queue" {
  project          = var.project_id
  region           = var.region
  name             = "preview-queue"
  description      = "Arranca las muestras que esperan en la fila cuando vuelve a haber presupuesto de IA."
  schedule         = "*/5 * * * *"
  time_zone        = "Etc/UTC"
  attempt_deadline = "300s"

  http_target {
    http_method = "POST"
    uri         = "${module.api.uri}/jobs/preview-queue"
    oidc_token {
      service_account_email = local.sa["sn-invoker"]
      audience              = local.jobs_audience
    }
  }

  retry_config {
    retry_count = 0
  }

  depends_on = [module.apis]
}

# Marketing: una vez al día lee Pinterest, Instagram y TikTok (solo lectura) y guarda los números.
# Las redes sin credenciales se saltan solas. Mismo token OIDC que la fila de muestras.
resource "google_cloud_scheduler_job" "social_sync" {
  project          = var.project_id
  region           = var.region
  name             = "social-sync"
  description      = "Lee los números de las redes sociales para el panel de Marketing del admin."
  schedule         = "30 6 * * *"
  time_zone        = "Etc/UTC"
  attempt_deadline = "300s"

  http_target {
    http_method = "POST"
    uri         = "${module.api.uri}/jobs/social-sync"
    oidc_token {
      service_account_email = local.sa["sn-invoker"]
      audience              = local.jobs_audience
    }
  }

  retry_config {
    retry_count = 0
  }

  depends_on = [module.apis]
}

# Mantiene la API "tibia" con mínimo 0 instancias: Cloud Run conserva la instancia unos 15 minutos
# después de cada pedido, así que un ping cada 10 evita casi todos los arranques en frío por
# centavos (la alternativa, 1 instancia siempre encendida, cuesta unos USD 8-10 por mes).
resource "google_cloud_scheduler_job" "api_keep_warm" {
  count       = var.api_keep_warm ? 1 : 0
  project     = var.project_id
  region      = var.region
  name        = "api-keep-warm"
  description = "Ping a /health para evitar arranques en frío de la API (mínimo 0 instancias)."
  schedule    = "*/10 * * * *"
  time_zone   = "Etc/UTC"

  http_target {
    http_method = "GET"
    uri         = "${module.api.uri}/health"
  }

  retry_config {
    retry_count = 0
  }

  depends_on = [module.apis]
}

# --- Secretos (sin valores: se cargan con gcloud, ver infra/README.md) --------

module "secrets" {
  source     = "../secrets"
  depends_on = [module.apis]

  project_id = var.project_id
  labels     = local.labels

  secrets = {
    stripe-secret-key = {
      description = "Stripe: clave secreta (sk_...)"
      accessors   = { api = local.member["sn-api"] }
    }
    stripe-webhook-secret = {
      description = "Stripe: secreto de firma de webhooks (whsec_...)"
      accessors   = { api = local.member["sn-api"] }
    }
    gumroad-access-token = {
      description = "Gumroad: access token de la API (reembolsos)"
      accessors   = { api = local.member["sn-api"] }
    }
    gumroad-ping-secret = {
      description = "Gumroad: secreto de la firma de los pings (Settings → Advanced)"
      accessors   = { api = local.member["sn-api"] }
    }
    paypal-client-id = {
      description = "PayPal: client ID de la app REST (sandbox fuera de producción)"
      accessors   = { api = local.member["sn-api"] }
    }
    paypal-client-secret = {
      description = "PayPal: secret de la app REST"
      accessors   = { api = local.member["sn-api"] }
    }
    paypal-webhook-id = {
      description = "PayPal: ID del webhook de la app (verifica la firma de los eventos)"
      accessors   = { api = local.member["sn-api"] }
    }
    pinterest-access-token = {
      description = "Pinterest: token de acceso de la API v5 (dura 30 días; mejor usar la renovación automática)"
      accessors   = { api = local.member["sn-api"] }
    }
    pinterest-refresh-token = {
      description = "Pinterest: token de renovación inicial (opcional; el vigente se guarda en Firestore al conectar)"
      accessors   = { api = local.member["sn-api"] }
    }
    pinterest-app-id = {
      description = "Pinterest: ID de la app"
      accessors   = { api = local.member["sn-api"] }
    }
    pinterest-app-secret = {
      description = "Pinterest: secret de la app"
      accessors   = { api = local.member["sn-api"] }
    }
    instagram-access-token = {
      description = "Instagram: token de acceso de la Graph API (de usuario del sistema, sin vencimiento)"
      accessors   = { api = local.member["sn-api"] }
    }
    instagram-user-id = {
      description = "Instagram: ID de la cuenta profesional (instagram_business_account.id)"
      accessors   = { api = local.member["sn-api"] }
    }
    tiktok-client-key = {
      description = "TikTok: client key de la app"
      accessors   = { api = local.member["sn-api"] }
    }
    tiktok-client-secret = {
      description = "TikTok: client secret de la app"
      accessors   = { api = local.member["sn-api"] }
    }
    whatsapp-token = {
      description = "WhatsApp Cloud API: token del usuario del sistema de Meta (aviso del formulario de ayuda)"
      accessors   = { api = local.member["sn-api"] }
    }
    whatsapp-phone-number-id = {
      description = "WhatsApp Cloud API: ID del número que envía el aviso"
      accessors   = { api = local.member["sn-api"] }
    }
    whatsapp-alert-to = {
      description = "WhatsApp: número del equipo que recibe el aviso (solo en el servidor, nunca en la web)"
      accessors   = { api = local.member["sn-api"] }
    }
    tiktok-refresh-token = {
      description = "TikTok: token de renovación inicial (el vigente se guarda en Firestore al rotar)"
      accessors   = { api = local.member["sn-api"] }
    }
    dodo-api-key = {
      description = "Dodo Payments: API key (modo test fuera de producción)"
      accessors   = { api = local.member["sn-api"] }
    }
    dodo-webhook-secret = {
      description = "Dodo Payments: secreto de firma de webhooks (whsec_...)"
      accessors   = { api = local.member["sn-api"] }
    }
    gelato-api-key = {
      description = "Gelato: API key"
      accessors   = { api = local.member["sn-api"], worker = local.member["sn-worker"] }
    }
    cloudprinter-api-key = {
      description = "Cloudprinter: API key de CloudCore"
      accessors   = { api = local.member["sn-api"], worker = local.member["sn-worker"] }
    }
    cloudprinter-webhook-key = {
      description = "Cloudprinter: clave de las señales (CloudSignal)"
      accessors   = { api = local.member["sn-api"] }
    }
    # Fuera de producción, las claves del sandbox de Lulu (no imprime ni cobra).
    lulu-client-key = {
      description = "Lulu: client key (sandbox fuera de producción)"
      accessors   = { api = local.member["sn-api"], worker = local.member["sn-worker"] }
    }
    lulu-client-secret = {
      description = "Lulu: client secret (sandbox fuera de producción)"
      accessors   = { api = local.member["sn-api"], worker = local.member["sn-worker"] }
    }
    gelato-webhook-secret = {
      description = "Gelato: secreto de verificación de webhooks"
      accessors   = { api = local.member["sn-api"] }
    }
    email-link-secret = {
      description = "Firma de los enlaces de baja de los mails (valor aleatorio interno)"
      accessors   = { api = local.member["sn-api"], worker = local.member["sn-worker"] }
    }
    resend-api-key = {
      description = "Resend: API key de emails"
      accessors   = { api = local.member["sn-api"], worker = local.member["sn-worker"] }
    }
    anthropic-api-key = {
      description = "Anthropic: API key (opcional, si se usa Claude para texto)"
      accessors   = { api = local.member["sn-api"], worker = local.member["sn-worker"] }
    }
    flux-api-key = {
      description = "Flux: API key (opcional, si se usa Flux para imágenes)"
      accessors   = { api = local.member["sn-api"], worker = local.member["sn-worker"] }
    }
    meta-capi-access-token = {
      description = "Meta: token de la API de Conversiones"
      accessors   = { api = local.member["sn-api"] }
    }
  }
}

# --- Firebase ------------------------------------------------------------------

module "firebase" {
  source     = "../firebase"
  depends_on = [module.apis]

  project_id              = var.project_id
  environment             = var.environment
  auth_authorized_domains = var.auth_authorized_domains
  app_check_domains       = var.app_check_domains
}

# --- CI/CD ---------------------------------------------------------------------

module "github_wif" {
  source     = "../github_wif"
  depends_on = [module.apis]

  project_id                 = var.project_id
  github_repository          = var.github_repository
  github_repository_owner_id = var.github_repository_owner_id
  github_environment         = var.environment
  service_account_name       = local.sa_name["sn-deployer"]
}

# Web y admin (App Hosting) desde GitHub Actions (DECISIONS 260): `firebase deploy --only apphosting`
# sube el código al bucket de fuentes de App Hosting y crea el build y el rollout.
resource "google_project_iam_member" "deployer_apphosting" {
  count = var.apphosting_ci_deploy ? 1 : 0

  project = var.project_id
  role    = "roles/firebaseapphosting.admin"
  member  = local.member["sn-deployer"]
}

# El CLI lista los buckets del proyecto para encontrar el de fuentes (no hay rol predefinido chico).
resource "google_project_iam_custom_role" "apphosting_source_buckets" {
  count = var.apphosting_ci_deploy ? 1 : 0

  project     = var.project_id
  role_id     = "snAppHostingSourceBuckets"
  title       = "StoryNido: buscar el bucket de fuentes de App Hosting"
  permissions = ["storage.buckets.get", "storage.buckets.list"]
}

resource "google_project_iam_member" "deployer_apphosting_buckets" {
  count = var.apphosting_ci_deploy ? 1 : 0

  project = var.project_id
  role    = google_project_iam_custom_role.apphosting_source_buckets[0].name
  member  = local.member["sn-deployer"]
}

# Subir el zip del código: solo en los buckets de fuentes de App Hosting, no en los de fotos o PDFs.
resource "google_project_iam_member" "deployer_apphosting_sources" {
  count = var.apphosting_ci_deploy ? 1 : 0

  project = var.project_id
  role    = "roles/storage.objectAdmin"
  member  = local.member["sn-deployer"]

  condition {
    title      = "apphosting-sources"
    expression = "resource.name.startsWith(\"projects/_/buckets/firebaseapphosting-sources-${data.google_project.this.number}-\")"
  }
}

# Los rollouts corren como la cuenta de servicio por defecto de App Hosting.
resource "google_service_account_iam_member" "deployer_acts_as_apphosting" {
  count = var.apphosting_ci_deploy ? 1 : 0

  service_account_id = "projects/${var.project_id}/serviceAccounts/firebase-app-hosting-compute@${var.project_id}.iam.gserviceaccount.com"
  role               = "roles/iam.serviceAccountUser"
  member             = local.member["sn-deployer"]
}

# --- Monitoreo y costos --------------------------------------------------------

# Cloud Run manda sus spans a Cloud Trace, pero no crea el bucket donde se guardan: sin él se
# descartan. Se crea a mano (30 días de retención, fija).
resource "google_observability_bucket" "trace" {
  project   = var.project_id
  location  = "us"
  bucket_id = "_Trace"

  depends_on = [module.apis]
}

module "monitoring" {
  source     = "../monitoring"
  depends_on = [module.apis]

  project_id         = var.project_id
  environment        = var.environment
  alert_email        = var.alert_email
  api_host           = var.api_domain != "" ? var.api_domain : trimprefix(module.api.uri, "https://")
  cloud_run_services = [module.api.name, module.worker.name]
  # En staging los pedidos de prueba pasan seguido a revisión manual: ahí no se avisa por mail.
  muted_log_alerts = var.environment == "staging" ? ["pipeline_failed"] : []
}

module "budget" {
  source     = "../budget"
  depends_on = [module.apis]

  billing_account       = var.billing_account
  project_number        = data.google_project.this.number
  display_name          = "StoryNido ${var.environment}"
  amount                = var.budget_amount
  currency              = var.budget_currency
  notification_channels = [module.monitoring.email_channel_id]
}
