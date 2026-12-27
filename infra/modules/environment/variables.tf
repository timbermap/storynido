variable "project_id" {
  type        = string
  description = "ID del proyecto de Google Cloud de este ambiente."
}

variable "environment" {
  type        = string
  description = "Nombre del ambiente: staging o production. Debe coincidir con el environment de GitHub Actions."

  validation {
    condition     = contains(["staging", "production"], var.environment)
    error_message = "environment debe ser staging o production."
  }
}

variable "region" {
  type        = string
  description = "Región principal (Cloud Run, Tasks, Workflows, Artifact Registry, buckets)."
}

variable "firestore_location" {
  type        = string
  description = "Ubicación de Firestore (por ejemplo nam5). No se puede cambiar después de crearla."
}

variable "public_domain" {
  type        = string
  description = "Dominio del sitio público en este ambiente (sin https://)."
}

variable "api_domain" {
  type        = string
  default     = ""
  description = "Dominio propio de la API (por ejemplo api.storynido.com). Vacío = usar la URL de Cloud Run."
}

variable "cors_origins" {
  type        = list(string)
  description = "Orígenes que pueden subir y descargar archivos con URLs firmadas."
}

variable "github_repository" {
  type        = string
  description = "Repositorio de GitHub autorizado a desplegar (owner/repo)."
}

variable "github_repository_owner_id" {
  type        = string
  description = "ID numérico del dueño del repositorio de GitHub."
}

variable "alert_email" {
  type        = string
  description = "Email que recibe alertas de monitoreo y presupuesto."
}

variable "billing_account" {
  type        = string
  description = "ID de la cuenta de facturación para el presupuesto."
}

variable "budget_amount" {
  type        = number
  description = "Presupuesto mensual del proyecto."
}

variable "budget_currency" {
  type        = string
  default     = "USD"
  description = "Moneda del presupuesto (la de la cuenta de facturación)."
}

variable "api_scaling" {
  type = object({
    min = number
    max = number
  })
  description = "Instancias mínimas y máximas de la API."
}

variable "worker_scaling" {
  type = object({
    min = number
    max = number
  })
  description = "Instancias mínimas y máximas del worker."
}

variable "deletion_protection" {
  type        = bool
  description = "Protege contra borrado los recursos con datos (Firestore, Cloud Run, Workflows)."
}

variable "email_provider" {
  type        = string
  default     = "mock"
  description = "Mails: mock (no se mandan) o resend (requiere el secreto resend-api-key con valor)."

  validation {
    condition     = contains(["mock", "resend"], var.email_provider)
    error_message = "email_provider debe ser mock o resend."
  }
}

variable "payment_provider" {
  type        = string
  default     = "mock"
  description = "Pagos: mock (simulado), dodo (dodo-api-key y dodo-webhook-secret) gumroad (gumroad-access-token y gumroad-ping-secret) o paypal (paypal-client-id, paypal-client-secret y paypal-webhook-id), con los secretos con valor."

  validation {
    condition     = contains(["mock", "dodo", "gumroad", "paypal"], var.payment_provider)
    error_message = "payment_provider debe ser mock, dodo, gumroad o paypal."
  }
}

variable "gumroad_product_url" {
  type        = string
  default     = ""
  description = "Producto de Gumroad \"paga lo que quieras\" (https://<usuario>.gumroad.com/l/<permalink>) al que se le pasa el total de cada pedido."

  validation {
    condition     = var.payment_provider != "gumroad" || can(regex("^https://[a-z0-9-]+\\.gumroad\\.com/l/[A-Za-z0-9_-]+$", var.gumroad_product_url))
    error_message = "Con payment_provider = gumroad, gumroad_product_url tiene que ser https://<usuario>.gumroad.com/l/<permalink>."
  }
}

variable "dodo_product_id" {
  type        = string
  default     = ""
  description = "Producto de Dodo \"paga lo que quieras\" (pdt_...) al que se le fija el total de cada checkout."

  validation {
    condition     = var.payment_provider != "dodo" || startswith(var.dodo_product_id, "pdt_")
    error_message = "Con payment_provider = dodo, dodo_product_id tiene que ser un pdt_..."
  }
}

variable "email_link_secret_loaded" {
  type        = bool
  default     = false
  description = "El secreto email-link-secret ya tiene valor: recién entonces los servicios lo leen (firma de las bajas)."
}

variable "admin_mfa_required" {
  type        = bool
  default     = true
  description = "Las rutas de admin de la API exigen verificación en dos pasos (requiere Identity Platform con TOTP)."
}

variable "admin_url" {
  type        = string
  default     = ""
  description = "URL del panel de administración (enlace de las alertas por mail). Vacío: la web."
}

variable "ga4_property_id" {
  type        = string
  default     = ""
  description = "ID numérico de la propiedad de Google Analytics 4 que lee el admin. Vacío: el panel muestra cómo conectarla."
}

variable "print_providers" {
  type        = list(string)
  default     = ["mock"]
  description = "Imprentas activas (se cotiza con todas y gana la más barata): mock, mock_alt, gelato."

  validation {
    condition     = length(var.print_providers) > 0 && alltrue([for id in var.print_providers : contains(["mock", "mock_alt", "gelato", "cloudprinter", "lulu"], id)])
    error_message = "print_providers: una o más de mock, mock_alt, gelato, cloudprinter, lulu."
  }
}

variable "print_enabled" {
  type        = bool
  default     = false
  description = "Vende libros impresos (PRINT_ENABLED de la API). Apagado, el sitio ofrece solo digital. Prender solo con imprentas reales en print_providers, muestra física aprobada, cobro de físicos y textos legales listos (docs/IMPRESO-ACTIVACION.md)."
}

variable "gelato_order_type" {
  type        = string
  default     = "draft"
  description = "Gelato: draft (queda en borrador, no se fabrica ni se cobra) u order (producción)."

  validation {
    condition     = contains(["draft", "order"], var.gelato_order_type)
    error_message = "gelato_order_type debe ser draft u order."
  }
}

variable "photo_analyzer" {
  type        = string
  default     = "mock"
  description = "Análisis de fotos: mock (sin costo) o vision (Cloud Vision, con costo por imagen)."

  validation {
    condition     = contains(["mock", "vision"], var.photo_analyzer)
    error_message = "photo_analyzer debe ser mock o vision."
  }
}

variable "log_level" {
  type        = string
  default     = "info"
  description = "LOG_LEVEL de los servicios."
}

variable "auth_authorized_domains" {
  type        = list(string)
  description = "Dominios desde los que se puede iniciar sesión (incluye localhost y los de Firebase)."
}

variable "app_check_domains" {
  type        = list(string)
  description = "Dominios de la web para la clave de reCAPTCHA Enterprise de App Check."
}

variable "email_postal_address" {
  type        = string
  default     = ""
  description = "Dirección postal del pie de los mails (CAN-SPAM la exige en los de marketing). Vacío: el pie va sin dirección."
}

variable "api_keep_warm" {
  type        = bool
  default     = false
  description = "Ping cada 10 minutos a /health para evitar arranques en frío con mínimo 0 instancias."
}

variable "apphosting_ci_deploy" {
  type        = bool
  default     = false
  description = "Deja que el deployer de GitHub Actions publique la web y el admin (App Hosting) en cada deploy. Requiere que los backends de App Hosting ya existan (DECISIONS 260)."
}

variable "ai_text_provider" {
  type        = string
  default     = "mock"
  description = "Proveedor de IA de texto (AI_TEXT_PROVIDER). Producción: vertex (o anthropic con su clave cargada)."

  validation {
    condition     = contains(["mock", "vertex", "anthropic"], var.ai_text_provider)
    error_message = "ai_text_provider debe ser mock, vertex o anthropic."
  }
}

variable "ai_image_provider" {
  type        = string
  default     = "mock"
  description = "Proveedor de IA de imágenes (AI_IMAGE_PROVIDER). Producción: vertex (o flux con su clave cargada)."

  validation {
    condition     = contains(["mock", "vertex", "flux"], var.ai_image_provider)
    error_message = "ai_image_provider debe ser mock, vertex o flux."
  }
}

variable "whatsapp_alerts" {
  type        = bool
  default     = false
  description = "Aviso al WhatsApp del equipo cuando alguien escribe en el formulario de ayuda (secretos whatsapp-token, whatsapp-phone-number-id y whatsapp-alert-to con valor)."
}

variable "social_networks" {
  type        = list(string)
  default     = []
  description = "Redes que lee el panel de Marketing: pinterest (pinterest-app-id y pinterest-app-secret; el token de renovación se guarda en Firestore al tocar «Conectar Pinterest» en el admin) o pinterest-token (solo pinterest-access-token, vence a los 30 días), instagram (instagram-access-token e instagram-user-id) o tiktok (tiktok-client-key y tiktok-client-secret; el token de renovación se guarda en Firestore al tocar «Conectar TikTok» en el admin), con los secretos con valor."

  validation {
    condition     = alltrue([for n in var.social_networks : contains(["pinterest", "pinterest-token", "instagram", "tiktok"], n)])
    error_message = "social_networks admite pinterest, pinterest-token, instagram y tiktok."
  }
}
