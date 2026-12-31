# Decisiones técnicas

Formato: cada decisión tiene fecha, contexto, decisión, alternativas consideradas y motivo. Las más nuevas van al final.

---

## 001 · Estructura del monorepo y nombres de paquetes

- **Fecha:** 2026-10-26 · **Fase:** 01
- **Decisión:** pnpm workspaces + Turborepo. Paquetes con el scope `@storynido/*`: `apps/web`, `apps/admin`, `services/api`, `services/worker`, `packages/shared`. La configuración común (tsconfig, ESLint, Prettier) vive en la raíz y no en paquetes `config-*` separados.
- **Motivo:** con solo cinco paquetes, la configuración en la raíz es más simple de mantener. Se puede extraer a paquetes si crece.

## 002 · `@storynido/shared` como paquete "just-in-time"

- **Fecha:** 2026-10-26 · **Fase:** 01
- **Decisión:** el paquete compartido expone su código TypeScript directamente (`exports` → `src/*.ts`), sin build propio. Next.js lo transpila con `transpilePackages` y los servicios lo empaquetan con tsdown (`deps.alwaysBundle`).
- **Alternativas:** compilarlo a `dist/` con tsc (requiere watch en dev y orden de build).
- **Motivo:** cambios instantáneos en desarrollo y sin pasos de build intermedios.
- **Subpaths:** `@storynido/shared` (seguro para navegador) y `@storynido/shared/server` (solo Node: logging, entorno).

## 003 · TypeScript 6.0 (no 7.0)

- **Fecha:** 2026-10-26 · **Fase:** 01
- **Decisión:** TypeScript 6.0.3.
- **Motivo:** TypeScript 7.0 (compilador nativo) ya es estable, pero `typescript-eslint` 8.72 solo soporta `<6.1`. Revisar cuando typescript-eslint soporte TS 7.
- **Configuración estricta:** `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noImplicitReturns`, `noUnusedLocals/Parameters`, `verbatimModuleSyntax`. No se activó `exactOptionalPropertyTypes` porque genera fricción con tipos de Next.js y Firebase sin un beneficio claro.

## 004 · ESLint 9 (no 10)

- **Fecha:** 2026-10-26 · **Fase:** 01
- **Decisión:** ESLint 9.39 con flat config, `typescript-eslint` `strictTypeChecked` + `stylisticTypeChecked`, `eslint-config-next` para las apps y `eslint-config-prettier`. Lint con `--max-warnings=0`.
- **Motivo:** `eslint-config-next` depende de `eslint-plugin-react`, `eslint-plugin-import` y `eslint-plugin-jsx-a11y`, que todavía no declaran soporte para ESLint 10. Migrar cuando lo hagan.

## 005 · Node.js 24 LTS

- **Fecha:** 2026-10-26 · **Fase:** 01
- **Decisión:** Node 24 (LTS activo) en `.nvmrc`, imágenes Docker y CI. `engines.node >=24`.
- **Motivo:** las versiones impares (25) no son LTS y Vitest 5 no las declara soportadas. Cloud Run y Firebase App Hosting soportan Node 24.

## 006 · Fastify para api y worker

- **Fecha:** 2026-10-26 · **Fase:** 01
- **Decisión:** Fastify 5 en ambos servicios.
- **Alternativas:** Hono.
- **Motivo:** ecosistema maduro para lo que viene (OpenAPI vía `@fastify/swagger`, rate limit, helmet, integración con Zod) y logger pino integrado.

## 007 · Health check en `/health`, no `/healthz`

- **Fecha:** 2026-10-26 · **Fase:** 01
- **Decisión:** el endpoint de salud es `GET /health`.
- **Motivo:** Cloud Run reserva las rutas que terminan en `z` (como `/healthz`) y no llegan al contenedor.

## 008 · Logs JSON compatibles con Cloud Logging

- **Fecha:** 2026-10-26 · **Fase:** 01
- **Decisión:** pino con `severity` (mapeado desde el nivel) y `message`, más el campo `service`. Sin pretty-print para que local y producción sean idénticos.

## 009 · Imágenes Docker con `pnpm deploy --legacy`

- **Fecha:** 2026-10-26 · **Fase:** 01
- **Decisión:** build multi-stage: se instala el monorepo, se compila el servicio con tsdown, y `pnpm deploy --prod --legacy` arma un `node_modules` solo con dependencias de producción. La imagen final corre como usuario `node`.
- **Motivo:** pnpm 10+ exige `inject-workspace-packages` para el deploy normal, lo que rompería la recarga en caliente de `@storynido/shared` en desarrollo. `@storynido/shared` es devDependency de los servicios porque se empaqueta dentro del bundle.
- **Nota:** Docker no estaba instalado en la máquina de desarrollo; las imágenes se validan en CI (job `docker`).

## 010 · Monedas: se agrega PEN

- **Fecha:** 2026-10-26 · **Fase:** 01
- **Decisión:** monedas soportadas: MXN, USD, EUR, COP, CLP, **PEN**, BRL.
- **Motivo:** Perú está en la fase 3 de lanzamiento y el prompt original no incluía su moneda. Montos siempre en enteros en la unidad mínima; CLP tiene 0 decimales (como en Stripe).

## 011 · Locales iniciales

- **Fecha:** 2026-10-26 · **Fase:** 01
- **Decisión:** `es-mx`, `en-us`, `es-us`, `es-es`, `es-co`, `es-cl`, `es-pe`, `pt-br`. Locale por defecto: `es-mx`.
- **Motivo:** el lanzamiento en EE. UU. apunta a público hispano y anglo, por eso se agrega `es-us`. La activación real de cada país se configura en Firestore (fase 03 y admin).

## 012 · shadcn/ui configurado a mano

- **Fecha:** 2026-10-26 · **Fase:** 01
- **Decisión:** `components.json` (estilo new-york, Tailwind v4, lucide) y el componente `Button` escritos manualmente; los demás componentes se agregan con `pnpm dlx shadcn@latest add <componente>` dentro de cada app.
- **Motivo:** evitar los prompts interactivos del CLI. Tokens de color con una paleta cálida provisoria; el sistema de diseño final se define en la fase 05.

## 013 · Versiones fijadas

- **Fecha:** 2026-10-26 · **Fase:** 01
- **Decisión:** todas las dependencias con versión exacta (sin `^`). Versiones verificadas en npm el 2026-10-26. Actualizaciones controladas con Renovate/Dependabot (a configurar en la fase 16).

## 014 · Nombre definitivo: StoryNido

- **Fecha:** 2026-10-26 · **Fase:** 01
- **Decisión:** la marca pasa de "MiCuento" (provisorio) a **StoryNido**. Se registraron `storynido.com`, `storynido.online` y `storynido.store`. El repo, el scope de paquetes (`@storynido/*`) y los valores por defecto se renombraron. Se agregó el dominio a la configuración de marca (`BRAND_DOMAIN`).
- **Dominios:** `.com` es el principal; `.online` y `.store` redirigen con 301 al `.com` (se configura en la fase 02 / fase 05).

## 015 · Un solo `.env.local` en la raíz y secretos en Secret Manager

- **Fecha:** 2026-10-26 · **Fase:** 01
- **Decisión:** en desarrollo, todas las claves de todas las plataformas viven en un único `.env.local` en la raíz (permisos 600, ignorado por git). Las apps Next.js lo cargan con `loadEnvConfig` de `@next/env` y los servicios con `tsx --env-file-if-exists`. `.env.example` documenta cada variable y marca los secretos. En staging y producción no hay archivos: Secret Manager → variables de entorno. gitleaks corre en CI sobre todo el historial.
- **Alternativas:** un `.env.local` por app (claves duplicadas en varios archivos, fácil que queden desincronizadas); gestores externos como Doppler o 1Password CLI (otra cuenta y otra dependencia).
- **Motivo:** un solo lugar para las claves en local, y en la nube el estándar de Google Cloud que ya usa el proyecto.

## 016 · Un proyecto de Google Cloud por ambiente

- **Fecha:** 2026-10-26 · **Fase:** 02
- **Decisión:** `staging` y `production` en proyectos separados (sugeridos: `storynido-staging`, `storynido-prod`), cada uno con su state de Terraform en un bucket propio (`<proyecto>-tfstate`, versionado). Un módulo `environment` compone todos los módulos; `envs/<ambiente>` solo define provider, backend y valores.
- **Alternativas:** un solo proyecto con recursos sufijados; workspaces de Terraform.
- **Motivo:** aislamiento real de datos (fotos de menores), IAM y cuotas; un error en staging no puede tocar producción. Presupuestos separados.

## 017 · Región us-central1 y Firestore nam5

- **Fecha:** 2026-10-26 · **Fase:** 02
- **Decisión:** Cloud Run, Tasks, Workflows, Artifact Registry y buckets en `us-central1`; Firestore en `nam5` (multirregión de EE. UU.).
- **Motivo:** el lanzamiento es México y EE. UU.; `us-central1` tiene la mayor disponibilidad de modelos de Vertex AI, soporta mapeo de dominios en Cloud Run y es de las regiones más baratas. La ubicación de Firestore no se puede cambiar después.

## 018 · Cuentas de servicio y permisos

- **Fecha:** 2026-10-26 · **Fase:** 02
- **Decisión:** cinco cuentas: `sn-api`, `sn-worker`, `sn-workflows`, `sn-invoker` y `sn-deployer`. Los permisos sobre buckets, secretos, servicios y el registro se dan a nivel de recurso, no de proyecto. `sn-invoker` es la identidad OIDC de Cloud Tasks, Pub/Sub y Scheduler para llamar al worker, que es privado. Cada secreto declara qué cuentas lo pueden leer.
- **Motivo:** mínimo privilegio. Por ejemplo, el worker no puede leer la clave de Stripe y la API no puede escribir PDFs.

## 019 · Privacidad de las fotos en Storage

- **Fecha:** 2026-10-26 · **Fase:** 02
- **Decisión:** el bucket de fotos originales tiene borrado automático a 30 días, versionado apagado y **soft delete desactivado** (`retention_duration_seconds = 0`). Cifrado en reposo con claves administradas por Google; CMEK se evalúa en la fase 16.
- **Motivo:** el soft delete de Cloud Storage (7 días por defecto) conservaría las fotos después de un borrado a pedido del cliente.

## 020 · Deploys sin claves JSON y con environments de GitHub

- **Fecha:** 2026-10-26 · **Fase:** 02
- **Decisión:** Workload Identity Federation con condición sobre el repo `timbermap/storynido` y su `repository_owner_id` (157223336). El deployer de cada proyecto solo acepta tokens de jobs que corren en el environment de GitHub del mismo nombre (`attribute.environment`). Staging se despliega cuando el CI de `main` termina en verde (`workflow_run`); production, al publicar un tag `v*` o manualmente.
- **Motivo:** las reglas de aprobación obligatoria de los environments no están disponibles en repos privados de cuentas gratuitas de GitHub; publicar el tag es el paso manual de aprobación. Si se pasa a GitHub Pro/Team, agregar _required reviewers_ al environment `production`.
- **Nota:** los deploys están apagados (`DEPLOY_ENABLED`) hasta que exista la infraestructura, para no fallar en cada push.

## 021 · Terraform no maneja la imagen de Cloud Run

- **Fecha:** 2026-10-26 · **Fase:** 02
- **Decisión:** Terraform crea los servicios con una imagen pública de ejemplo e ignora `image` (`lifecycle.ignore_changes`); GitHub Actions despliega las imágenes con `gcloud run deploy --image`. Toda otra configuración (escalado, variables, cuentas de servicio) sigue en Terraform.
- **Motivo:** separar infraestructura de releases sin que `terraform apply` revierta el último deploy.

## 022 · Secretos no montados todavía en Cloud Run

- **Fecha:** 2026-10-26 · **Fase:** 02
- **Decisión:** los secretos se declaran sin valor y no se montan aún como variables de entorno en los servicios.
- **Motivo:** Cloud Run falla al desplegar si referencia un secreto sin versiones. Cada fase que use un secreto lo monta en Terraform cuando su valor ya esté cargado.

## 023 · Firebase App Hosting conectado fuera de Terraform

- **Fecha:** 2026-10-26 · **Fase:** 02
- **Decisión:** Terraform crea el proyecto Firebase y las apps web (`web`, `admin`) y habilita las APIs de App Hosting y Developer Connect. Los backends de App Hosting se crean con `firebase apphosting:backends:create`, porque conectar GitHub requiere autorizar la app de Firebase en el navegador. La configuración de runtime está versionada en `apps/*/apphosting.yaml` (production) y `apphosting.staging.yaml`.

## 024 · Proyectos separados de Timbermap y configuración aislada de gcloud

- **Fecha:** 2026-10-26 · **Fase:** 02
- **Decisión:** StoryNido vive en proyectos propios (`storynido-staging`, después `storynido-prod`) dentro de la organización timbermap.com, nunca en `timbermap-prod` (producción en vivo de Timbermap). Se usa una configuración de gcloud `storynido` que **no** se activa globalmente: los comandos se corren con `CLOUDSDK_ACTIVE_CONFIG_NAME=storynido` para no cambiar la configuración por defecto que usa Timbermap. Las credenciales ADC no se modifican: los providers de Terraform fijan `billing_project` en el proyecto de StoryNido.
- **Facturación:** cuenta Forestech Uruguay SRL (01F57C-…). Si StoryNido pasa a ser otra empresa, mover los proyectos a una cuenta propia (no requiere cambios de Terraform salvo `billing_account`).

## 025 · Roles: sin claim = customer; admin y superadmin solo por script de servidor

- **Fecha:** 2026-10-26 · **Fase:** 03
- **Decisión:** el rol es el custom claim `role`. Un usuario sin claim es `customer` (`roleFromClaims` en `@storynido/shared` y `request.auth.token.get('role', 'customer')` en las reglas), así que todo usuario nuevo es customer sin pasos extra. `admin` y `superadmin` se asignan con `firebase/src/set-role.ts` (Admin SDK), que además deja el cambio en `auditLog` y se niega a operar sobre proyectos `timbermap*`. Un rol desconocido se trata como customer.
- **Alternativas:** Cloud Function `beforeCreate` (requiere Identity Platform y Functions, más infraestructura) o un endpoint que asigne `customer` en el primer login (una llamada extra sin beneficio de seguridad).
- **Motivo:** más simple y sin ventanas en las que un usuario no tenga rol. El panel admin (fase 15) usará la misma lógica vía API.

## 026 · Escrituras sensibles solo desde el servidor, incluso para admins

- **Fecha:** 2026-10-26 · **Fase:** 03
- **Decisión:** el cliente solo escribe su perfil (`users`), los perfiles de sus chicos (`children`) y los campos editables de sus borradores (`books`). Pedidos, fotos, consentimientos, precios, catálogo, configuración y auditoría tienen `allow write: if false`: los escribe el servidor con el Admin SDK. Los admins leen todo, pero escriben a través de la API.
- **Motivo:** así ningún cliente modificado puede cambiar precios, estados o costos, y toda acción de un admin queda auditada en un solo lugar (fase 14). Las reglas validan tipos, tamaños y campos permitidos, y que un libro solo use perfiles de chicos propios.

## 027 · Emuladores con proyecto `demo-storynido` y paquete `firebase/`

- **Fecha:** 2026-10-26 · **Fase:** 03
- **Decisión:** reglas, índices, tests de reglas, seed y scripts viven en el paquete `@storynido/firebase` (carpeta `firebase/`); `firebase.json` en la raíz. Los emuladores usan el proyecto `demo-storynido`: los proyectos `demo-*` no pueden conectarse a Google Cloud. Firestore usa el puerto 8180 porque la API usa el 8080. `firebase-tools` es dependencia fijada del repo (no se usa la global).
- **Tests:** 32 tests de reglas (Firestore y Storage) + test de integración del login por enlace mágico con Auth y Firestore reales del emulador. Se verificó que debilitar una regla hace fallar los tests.

## 028 · Login en el cliente con el SDK web y perfil creado por el usuario

- **Fecha:** 2026-10-26 · **Fase:** 03
- **Decisión:** `apps/web` usa el SDK web de Firebase (popup para Google y Apple, enlace mágico por mail) con persistencia local del navegador. Al primer login el propio usuario crea `users/{uid}` con los campos que permiten las reglas. Por ahora la UI de login está solo en español; la internacionalización llega en la fase 05.
- **Pendiente para staging/producción:** habilitar los proveedores en Firebase (ver `docs/SETUP.md`). Apple requiere una cuenta del Apple Developer Program (USD 99/año).

## 029 · Reglas e índices de Firestore desplegados por CI

- **Fecha:** 2026-10-26 · **Fase:** 03
- **Decisión:** el workflow de deploy publica `firestore.rules` y `firestore.indexes.json` con `firebase deploy --only firestore`, autenticado por Workload Identity Federation. El deployer suma los roles `firebaserules.admin`, `datastore.indexAdmin`, `firebase.viewer` y `serviceusage.serviceUsageConsumer`. Las reglas de Storage no se despliegan: no se usa el bucket por defecto de Firebase, y los buckets reales son privados por IAM.

## 030 · Contrato de API compartido en lugar de generar código desde OpenAPI

- **Fecha:** 2026-10-26 · **Fase:** 04
- **Decisión:** las rutas se definen una sola vez en `@storynido/shared` (`apiRoutes`: método, path, acceso y esquemas Zod). La API registra cada ruta desde ese contrato (validación, serialización, OpenAPI y control de acceso) y los clientes usan `createApiClient`, que tipa cada llamada y valida la respuesta con Zod. El OpenAPI (`/docs`) se genera desde los mismos esquemas con `fastify-type-provider-zod`.
- **Alternativas:** generar un cliente desde OpenAPI (paso de build extra y tipos menos precisos).
- **Motivo:** una sola fuente de verdad, sin generación de código, y cualquier diferencia entre servidor y cliente se detecta en compilación o al validar.

## 031 · Proveedores: interfaces en shared, implementaciones en `@storynido/providers`

- **Fecha:** 2026-10-26 · **Fase:** 04
- **Decisión:**
  - Las interfaces viven en `@storynido/shared`; las implementaciones, en el paquete Node `@storynido/providers`.
  - La IA se divide en `AITextProvider` y `AIImageProvider`, porque el admin elige cada una por separado.
  - Un `ProviderRegistry` elige la implementación según las variables de entorno. Para la IA, además, usa `aiConfig` en Firestore, escuchado en vivo, así que se cambia sin redeploy.
  - El registro falla al arrancar si se pide un proveedor no disponible, rechaza una `aiConfig` inválida conservando la anterior, y en producción no permite proveedores simulados.
- **Mocks:**
  - Son deterministas y no cuestan nada.
  - Los webhooks simulados se firman con HMAC, igual que los reales.
  - La imprenta simulada emite la secuencia completa de estados.
  - El marcador `[[unsafe]]` fuerza un rechazo de moderación, para probar el control de calidad.
- **Contratos:** `@storynido/providers/testing` tiene una suite por tipo de proveedor. Los mocks ya la pasan; cada implementación real tendrá que pasar la misma.

## 032 · Storage local con URLs firmadas imitando Cloud Storage

- **Fecha:** 2026-10-26 · **Fase:** 04
- **Decisión:** en desarrollo, `LocalStorageService` guarda archivos en disco y emite URLs firmadas (HMAC, con vencimiento, operación y Content-Type) que sirve la API en `/dev/storage`. Esa ruta solo existe fuera de producción y no aparece en OpenAPI. Así el flujo de subida desde el navegador de la fase 06 se prueba en local igual que en la nube.
- **Nota:** en staging la API usa storage local (efímero) hasta que la fase 06 agregue Cloud Storage.

## 033 · Rate limiting en memoria por instancia

- **Fecha:** 2026-10-26 · **Fase:** 04
- **Decisión:** `@fastify/rate-limit` con contador en memoria, por usuario si hay sesión y por IP si no (detrás del balanceador de Cloud Run, con `trustProxy`). 120 requests por minuto por defecto (`RATE_LIMIT_PER_MINUTE`).
- **Límite conocido:** con varias instancias el límite efectivo se multiplica. Es suficiente como freno; si hace falta un límite global, se puede usar Memorystore (Redis) o Cloud Armor (fase 16).

## 034 · App Check listo pero apagado fuera de producción

- **Fecha:** 2026-10-26 · **Fase:** 04
- **Decisión:** las rutas sensibles declaran `{ appCheck: true }` y la API verifica el header `X-Firebase-AppCheck` con el Admin SDK. Se exige por defecto solo con `APP_ENV=production` (`APP_CHECK_ENFORCED` lo puede forzar). En local y staging queda apagado hasta configurar reCAPTCHA Enterprise / App Check en la web (fase 05-06).

## 035 · Emuladores de test separados de los de desarrollo

- **Fecha:** 2026-10-26 · **Fase:** 04
- **Decisión:** los tests que usan emuladores corren con `firebase.test.json` (otros puertos: Auth 19099, Firestore 18180, Storage 19199) y el proyecto `demo-storynido-test`, mediante `firebase/scripts/with-test-emulators.sh`. Turbo los corre en serie (`@storynido/api#test` depende de `@storynido/firebase#test`).
- **Motivo:** reutilizar los emuladores de desarrollo mezclaba los datos: el emulador de Auth en modo de un solo proyecto emite tokens del proyecto de desarrollo. Ahora `pnpm test` funciona con o sin `pnpm emulators` corriendo y nunca toca los datos locales.

## 036 · Rutas solo por idioma; el país es un ajuste aparte

- **Fecha:** 2026-10-26 · **Fase:** 05 · **Decidido por:** Sebastián
- **Decisión:** las URLs llevan solo el idioma (`/es`, `/en`, `/pt`) con slugs traducidos (`/es/historias`, `/en/stories`). El país de envío (moneda, precio, formatos, envío) se guarda aparte en la cookie `sn_country`. Al primer acceso se detecta por header de geolocalización de la CDN o balanceador (`X-Client-Country`), si no por la región de `Accept-Language`, y si no por el país principal del idioma. El visitante lo cambia con un selector. `es` es español neutro (con "tú"); `es-es` se agrega al lanzar España.
- **Alternativas:** idioma + país (`/es-mx`, propuesta del prompt original), con muchas URLs casi duplicadas; solo país (`/mx`), que no resuelve EE. UU. con dos idiomas.
- **Motivo:** el contenido es el mismo para todos los países de un idioma. Así se concentra el SEO en una URL por idioma y hay menos páginas que mantener.
- **Si el país no está disponible:** se muestran los precios del país principal del idioma, o del primero activo, con un aviso visible.
- **Modelo:** `Locale` = `es | en | pt` reemplaza al anterior `es-mx…` en Firestore, reglas, mails e IA.

## 037 · El sitio lee el catálogo y el contenido desde la API

- **Fecha:** 2026-10-26 · **Fase:** 05
- **Decisión:** la web obtiene historias, estilos, países, ofertas por país y textos (legales, FAQ) de endpoints públicos de la API (`/v1/catalog/*`, `/v1/content/:key`). La API cachea Firestore 60 s y Next cachea las respuestas 5 minutos; el modo del sitio, 15 s. Si la API no responde, las páginas muestran lo que pueden (sin precios) en lugar de fallar.
- **Motivo:** una sola puerta de entrada a los datos (la misma que usará el admin), sin credenciales de servidor en la web y con cache en dos niveles.

## 038 · Rendimiento: Firebase diferido, hero sin JavaScript y fuentes livianas

- **Fecha:** 2026-10-26 · **Fase:** 05
- **Decisión:**
  - Firebase Auth se inicializa cuando el navegador está libre (`requestIdleCallback`) y sin el manejador de ventanas emergentes. Ese manejador, que descarga ~70 KB de Google, se pasa recién en `signInWithPopup`.
  - Firestore solo se carga después de iniciar sesión.
  - El modo del sitio se lee en el servidor.
  - El libro del hero se renderiza en el servidor con animación CSS.
  - Solo viajan al navegador los textos que usan los componentes de cliente.
  - Fraunces sin los ejes opcionales.
- **Resultado (Lighthouse móvil, 4G simulado, build de producción):** 94-95 de rendimiento y 100 de accesibilidad, buenas prácticas y SEO en home, catálogo, detalle, blog y legales, en los tres idiomas.
- **Motion:** se quitó del sitio público. El efecto del hero se logra con CSS sin costo de carga. Se vuelve a evaluar para las interacciones del creador (fase 06).

## 039 · Configuración web de Firebase inyectada por App Hosting

- **Fecha:** 2026-10-26 · **Fase:** 05
- **Decisión:** en App Hosting la web usa `initializeApp()` sin opciones: App Hosting inyecta la configuración del proyecto. En local se usan los valores demo de los emuladores; `NEXT_PUBLIC_FIREBASE_*` queda como alternativa explícita. Así no hay claves de Firebase en el repo (aunque sean públicas, gitleaks las marcaría).

## 040 · Contenido de lanzamiento: textos base y portadas provisorias

- **Fecha:** 2026-10-26 · **Fase:** 05
- **Decisión:**
  - Los textos legales (términos, privacidad, cookies, reembolsos y envíos) y la FAQ son **textos base** en los tres idiomas, con datos de la empresa entre corchetes (`[Razón social]`, `[domicilio]`). **Tienen que revisarse con asesoría legal antes del lanzamiento** (ver checklist de la fase 18).
  - Las portadas de las 6 historias son ilustraciones SVG propias y provisorias, que se reemplazan por ilustraciones generadas con IA (fase 07).
  - La sección de testimonios no se muestra hasta tener reseñas reales (la fase 13 las pide automáticamente). No se publican testimonios inventados.

## 041 · Consentimiento de cookies propio con Google Consent Mode v2

- **Fecha:** 2026-10-26 · **Fase:** 05
- **Decisión:** banner y diálogo propios (sin servicios de terceros). Las cookies necesarias están siempre activas; analítica y marketing arrancan apagadas. La elección se guarda en `sn_consent` por 6 meses y se puede cambiar desde el pie de página. GA4 y Meta Pixel solo se cargan con consentimiento y si sus IDs están configurados, con Consent Mode v2 (todo denegado por defecto).

## 042 · robots.txt cerrado fuera de producción

- **Fecha:** 2026-10-26 · **Fase:** 05
- **Decisión:** `robots.txt` permite indexar solo con `NEXT_PUBLIC_SITE_ENV=production`. En staging y en local bloquea todo, para que Google no indexe sitios de prueba. El sitemap incluye cada página en los tres idiomas con sus alternativas `hreflang`. Los artículos del blog existen en un solo idioma y no tienen alternativas.

## 043 · Branding v2: lavanda editorial

- **Fecha:** 2026-10-26 · **Fase:** 05 · **Decidido por:** Sebastián
- **Decisión:** se adopta la guía de marca v2 ("magia editorial + confianza"), resumida en `docs/BRAND.md`. Incluye paleta crema + violeta `#79518C` + pasteles, lema "Historias que abrazan", hero "Tu hijo es el héroe de esta historia." y CTA "Crear una vista previa gratis", más tarjetas y pasos al estilo de la guía, en los tres idiomas.
- **Ajustes respecto de la guía y sus maquetas:**
  - Español neutro con "tú" (las maquetas usaban voseo).
  - Sin "envío a todo el mundo", sin "miles de familias" y sin testimonios de muestra.
  - El paso 2 es "Elige una aventura" en lugar de "La IA crea su historia".
  - Los tokens se integraron al tema de Tailwind en lugar de importar `storynido.css`, para no duplicar fuentes de verdad, no cargar las fuentes con `@import` y no pisar estilos globales.
- **Resultado:** Lighthouse móvil 93-96 de rendimiento y 100 en accesibilidad, buenas prácticas y SEO después del rediseño.

## 044 · Enseñanzas combinables con cualquier aventura

- **Fecha:** 2026-10-26 · **Fase:** 05 · **Decidido por:** Sebastián
- **Decisión:** se separan dos elecciones que se combinan:
  - **Aventura** (`stories`): escenario e ilustraciones.
  - **Enseñanza** (`lessons`): el mensaje que la IA integra en la trama sin sermonear, adaptado a la edad.
- **Lanzamiento:** 16 enseñanzas en 4 grupos:
  - Valores: compartir, amistad, respetar las diferencias, cuidar la naturaleza, decir la verdad.
  - Confianza: "puedes lograr lo que te propongas", valentía, está bien equivocarse, ser uno mismo.
  - Momentos de la vida: llega un hermanito, primer día de clases, dormir solo, dejar el pañal o el chupete, mudanza.
  - Emociones: manejar el enojo, calma cuando estoy nervioso.
- **Mensaje propio:** el adulto también puede escribir el suyo (`books.customLesson`, hasta 150 caracteres, moderado antes de usarse).
- **Catálogo:** "Llega un hermanito" y "Primer día de clases" dejan de ser historias y pasan a ser enseñanzas. Se suman las aventuras "Amigos de la selva" y "El secreto del fondo del mar" (7 en total).
- **Temas sensibles** (pérdida de una mascota o de un familiar, separaciones): campo `sensitive`, excluidos del catálogo hasta tener revisión humana del texto generado.
- **SEO:** cada enseñanza tiene su página (`/es/ensenanzas/llega-un-hermanito`, `/en/lessons/…`, `/pt/licoes/…`) con las aventuras que se le combinan, y está en el sitemap.
- **Motivo:** los padres buscan por situación ("cuento para cuando llega un hermanito"), no por escenario. Con 7 aventuras y 16 enseñanzas hay 112 combinaciones sin escribir una plantilla por cada una.

## 045 · El creador pide iniciar sesión desde el primer paso

- **Fecha:** 2026-10-26 · **Fase:** 06
- **Decisión:** para crear un cuento hay que iniciar sesión (Google, Apple o enlace mágico) antes del primer paso. El enlace mágico devuelve a la página donde estaba el usuario.
- **Motivo:**
  - El consentimiento para subir fotos de un menor tiene que quedar asociado a un adulto identificado.
  - El borrador se retoma desde cualquier dispositivo y desde Mi cuenta.
  - La vista previa con IA (fase 07) tiene costo y necesita límites por usuario.
- **Alternativa para el futuro:** sesión anónima de Firebase vinculada después, si las métricas muestran que el login frena conversiones.

## 046 · Flujo de fotos: URL firmada, validación en el servidor y borrado inmediato de las rechazadas

- **Fecha:** 2026-10-26 · **Fase:** 06
- **Flujo:**
  1. Consentimiento (`POST /v1/consents`, con versión del texto, IP y navegador).
  2. `POST /v1/photos` verifica borrador propio editable, protagonista cargado, consentimiento propio y vigente, y máximo 3 fotos. Crea `photos/{id}` (`pending_upload`) y devuelve una URL firmada de 10 minutos.
  3. El navegador sube directo al bucket.
  4. `POST /v1/photos/:id/process` normaliza con Sharp: orientación EXIF, máximo 2048 px y JPEG **sin metadatos** (se descarta el GPS).
  5. Se analiza la foto: caras, brillo, nitidez y contenido inapropiado.
  6. Se evalúa con `evaluatePhoto`: una sola cara clara, cara de al menos 3 % de la imagen, lado mínimo de 512 px, luz y nitidez.
  7. Si sirve, se genera un retrato cuadrado de 1024 px centrado en la cara.
- **Privacidad:**
  - Las fotos **rechazadas se borran en el momento**.
  - El borrado a pedido elimina original, retrato y metadatos sin papelera (DECISIÓN 019).
  - Las vistas previas usan URLs firmadas de 15 minutos.
- **Motivos de rechazo** con mensajes concretos en los tres idiomas: sin cara, varias personas, cara chica, oscura, quemada, movida, baja resolución, formato no soportado, contenido inapropiado.

## 047 · Cloud Storage real y Cloud Vision opcional

- **Fecha:** 2026-10-26 · **Fase:** 06
- **Decisión:** en la nube, `STORAGE_PROVIDER=gcs` (URLs firmadas v4 con la propia cuenta de servicio). El análisis de fotos es configurable con `PHOTO_ANALYZER`:
  - `mock`: mide tamaño, luz y nitidez de verdad y supone una cara centrada.
  - `vision`: Cloud Vision detecta caras y contenido inapropiado.
- **Por ambiente:** staging arranca en `mock` (sin costo) y production en `vision`.
- **Costo de Vision:** las primeras 1.000 imágenes por mes son gratis por función; después, alrededor de USD 1,50 cada 1.000 por función (detección de caras + SafeSearch).

## 048 · Prueba de punta a punta del creador en Chrome real

- **Fecha:** 2026-10-26 · **Fase:** 06
- **Decisión:** antes de cerrar la fase se recorrió el creador completo con Chrome (puppeteer-core) contra los emuladores y la API local: enlace mágico, protagonista, consentimiento, subida y validación de foto, aventura, enseñanza, estilo, revisión, reanudación al recargar y lista de borradores, sin errores en la consola.
- **Errores encontrados y corregidos:**
  - A los componentes de cliente del creador les faltaban sus textos traducidos.
  - El enlace mágico se procesaba dos veces en desarrollo.
- **Pendiente:** la suite E2E permanente se arma con Playwright en la fase 17.

## 049 · Ilustraciones del catálogo generadas con Gemini en Vertex AI

- **Fecha:** 2026-10-26 · **Fase:** 06
- **Decisión:** las portadas de las 7 historias y las muestras de los 4 estilos se generaron con `gemini-3.1-flash-image` (Vertex AI, proyecto `storynido-staging`). Como referencia de estilo se usó la acuarela del hero, para que todo el sitio tenga la misma mano.
- **Archivos:** `apps/web/public/samples/<historia>.webp` (600×800) y `apps/web/public/styles/<estilo>.webp` (800×600), referenciados desde `coverImage` y `sampleImage` en el seed. Las muestras de estilo muestran la misma escena (un chico leyendo bajo un árbol con un zorro) para comparar solo el estilo.
- **Personajes:** son niños inventados, no fotos ni retratos de niños reales. Ninguna imagen tiene texto.
- **Costo:** 11 imágenes, sin regeneraciones. Unos USD 0,75 a precio de lista; peor caso estimado USD 1,51 (tope aprobado: USD 2).
- **Pendiente:** cuando estén el admin y el bucket de assets, estas imágenes pasan a `generated-assets` y se editan desde ahí.

## 050 · Estrategia comercial: diagnóstico antes de construir y analítica fuera del creador

- **Fecha:** 2026-10-26 · **Fase:** estrategia comercial, Fase 0
- **Decisión:** la estrategia comercial (`PROMPT-MAESTRO-PARA-CLAUDE.md`) se implementa sobre la arquitectura existente, después de un diagnóstico (`docs/STORYNIDO-GAP-ANALYSIS.md`) y en el orden propuesto ahí.
- **Arreglo P0:** GA4 y Meta Pixel no envían ningún hit en el creador, la cuenta ni el acceso, aunque haya consentimiento:
  - Las vistas de página se mandan a mano y solo en rutas públicas, con origen y ruta, sin parámetros.
  - En las rutas privadas se activa `ga-disable-<ID>`.
  - Meta no sigue el historial automáticamente (`fbq.disablePushState`).
  - La lista de rutas privadas sale de `routing.pathnames` (`apps/web/src/lib/tracking.ts`), así que cubre los 3 idiomas.
- **Pendiente de decisión del dueño:** mapeo de las 3 colecciones, entidad cobradora y procesador de pagos, imprenta y SKU, y primer mercado.

## 051 · Motor de IA: Gemini en Vertex AI, con modelos cambiables en vivo

- **Fecha:** 2026-10-26 · **Fase:** 07
- **Texto:** `gemini-3.5-flash` escribe, revisa y extrae la ficha del personaje, con salida JSON por esquema. `gemini-3.1-flash-lite` modera textos e imágenes (barato y suficiente para clasificar).
- **Imagen:** `gemini-3.1-flash-image` por defecto. Para comparar está disponible `gemini-3-pro-image`. Imagen 4/5 no está habilitado para el proyecto, así que no se evalúa.
- **Modelo definitivo:** se elige con el reporte de `pnpm eval:character`, que todavía no se corrió (cuesta dinero).
- **Cambios en vivo:** `aiConfig` define proveedor, modelos, límites y presupuesto; la API escucha el documento y los aplica sin redeploy.
  - Los admins lo ven con `GET /v1/admin/ai-config`.
  - Solo el superadmin lo cambia con `PATCH /v1/admin/ai-config`, que valida que el proveedor exista en el ambiente y registra el antes y el después en `auditLog`.
- **Staging:** arranca en `mock` (gratis). Para probar con IA real se activa Vertex desde `aiConfig` con un presupuesto diario bajo.
- **Capa gratuita de la API de Gemini (AI Studio): descartada.** Google puede usar esos datos para mejorar sus productos, y acá se envían fotos de chicos. Vertex no entrena con los datos del cliente.
- **Alternativas:** Claude para texto y Flux para imágenes tienen la interfaz y el ID en el registro; la implementación queda pendiente hasta que haga falta.

## 052 · Consistencia del personaje

- **Fecha:** 2026-10-26 · **Fase:** 07
- **Decisión:** cada ilustración recibe 3 cosas:
  - el retrato procesado de la foto;
  - la ficha del personaje: rasgos visibles en inglés, sin inferir identidad ni etnia;
  - la portada ya generada, como referencia para las páginas.
- **Ficha:** se calcula una vez por foto y se guarda en el documento de la foto. Se borra junto con ella.

## 053 · Vista previa gratis ("Muestra de la historia")

- **Fecha:** 2026-10-26 · **Fase:** 07 + estrategia comercial (Fase 1)
- **Contenido:**
  - El cuento completo se escribe y se revisa (el texto es barato y permite editarlo).
  - Se ilustran la portada y las 2 primeras páginas.
  - Cada imagen se guarda limpia (para el libro comprado) y con marca de agua (la única que ve el cliente, servida por URL firmada de 30 minutos).
- **Marca de agua:** mosaico "StoryNido ✦" rasterizado de antemano y embebido (`packages/providers/src/watermark-tile.ts`), porque la imagen de Cloud Run no trae fuentes.
- **Moderación:**
  - El mensaje propio del adulto se modera antes de usarse.
  - El texto generado y cada imagen se moderan; si no pasan, se regenera 1 vez y, si vuelve a fallar, se informa con un mensaje claro.
  - Los textos que edita el adulto también se moderan.
- **Límites (en `aiConfig`):**
  - `maxRegenerationsPerBook = 1`, como pide la estrategia. La regeneración se reserva antes de gastar y se devuelve si falla.
  - `maxPreviewsPerUserPerDay = 5`, y el triple por IP. La IP se guarda solo como hash con el día.
  - App Check obligatorio en producción para generar, editar y regenerar.
- **Generación síncrona:** la API responde al terminar (alrededor de 1 minuto con modelos reales) y el cliente sigue el estado en vivo por Firestore. Si una instancia se reinicia a mitad de camino, el libro queda en `preview_generating` y se puede reintentar a los 10 minutos. El libro completo (fase 08) va por el worker.
- **Honestidad:** la muestra explica qué cambia en el libro final (cantidad de páginas y marca de agua). No promete una revisión antes de imprimir, porque todavía no existe.

## 054 · Presupuesto diario de IA y registro de costos

- **Fecha:** 2026-10-26 · **Fase:** 07
- **Decisión:**
  - Cada llamada de IA se registra en `aiUsage` con su costo estimado: tokens informados por Vertex por precio de lista (`VERTEX_PRICES`). Un modelo desconocido se cobra con el peor caso.
  - El gasto se acumula en `aiBudget/{día UTC}` y en `books.aiCostUsdMicros`.
  - Antes de cada llamada cara se verifica el tope `dailyBudgetUsd`; al alcanzarlo se corta con un mensaje claro y el borrador no se toca.
  - Al pasar `budgetAlertPercent` se escribe un único log de error por día (`alert: ai_budget_threshold`) para la alerta de Monitoring.
- **Retención:**
  - Las ilustraciones de vista previa (`generated-assets/previews/`) se borran a los 30 días, sin papelera.
  - Los contadores de cuota (`previewQuota`) vencen con el TTL de Firestore.
  - Las dos reglas están en Terraform, pendientes de aplicar en staging.

## 055 · Modelo de imagen: gemini-3.1-flash-image (resultado de la evaluación)

- **Fecha:** 2026-10-26 · **Fase:** 07
- **Evaluación:** `pnpm eval:character` con un retrato fotográfico sintético de una nena inventada (generado con IA; no es una persona real). 2 modelos × 2 estilos (acuarela, cartoon 3D) × 3 escenas, con la portada como referencia. Costo: USD 1,43, más USD 0,07 del retrato.
- **Resultado:**
  - **Consistencia del personaje:** buena en los 2 modelos. Rulos, pecas, tono de piel y ropa se mantienen en todas las escenas.
  - **`gemini-3-pro-image`:** con la portada como referencia, repitió la portada en lugar de dibujar las escenas pedidas. Además cuesta el doble (~USD 0,14 por imagen).
  - **`gemini-3.1-flash-image`:** sigue las escenas (~USD 0,07 por imagen), pero copió elementos del fondo de la portada, como planetas en la playa.
- **Decisión:** `gemini-3.1-flash-image` como modelo por defecto. El prompt ahora aclara que las referencias son solo para el aspecto del personaje y del estilo, y que la escena es nueva (sin copiar composición, fondo ni objetos).
- **Verificación (USD 0,41):** mejora parcial. Con la portada completa como referencia, el modelo igual arrastró elementos de su fondo en algunas escenas, como el cohete en la escena del huevo. Ver 057.
- **Estimación del script:** ahora incluye los tokens de entrada (foto y portada de referencia), que la primera estimación no contaba.

## 056 · Crear sin cuenta: sesión anónima que se convierte en cuenta

- **Fecha:** 2026-10-26 · **Estrategia comercial:** Fase 1 ("sin login obligatorio antes de comprobar valor")
- **Decisión:** `/crear` abre una sesión anónima de Firebase y crea el borrador sin pedir cuenta. Las reglas de Firestore no cambian: el dueño es el `uid` anónimo.
- **Cuándo se pide cuenta:** en la muestra, la tarjeta "Guarda tu cuento" invita a crearla. "Mi cuenta" y el inicio de sesión tratan la sesión anónima como sin cuenta.
- **Al iniciar sesión:**
  - **Google y Apple:** se vincula la sesión (mismo `uid`). Si esa cuenta ya existía, se entra con ella y la API traspasa los datos.
  - **Enlace por mail:** se entra con el enlace y la API traspasa los datos. No se intenta vincular, porque si el mail ya tenía cuenta el intento fallido consume el código del enlace.
- **Traspaso (`POST /v1/me/merge-anonymous`):**
  - Exige el ID token de la sesión anónima: un token que no sea anónimo se rechaza, para que nadie pueda llevarse datos de otra cuenta.
  - Mueve `books`, `children`, `photos` y `consents`; los consentimientos guardan `transferredFromUid`.
  - Deja el registro en `auditLog` y borra el usuario anónimo.
- **Abuso:** las cuotas de vista previa por IP (3 veces la cuota por usuario) y App Check en producción frenan la creación masiva de sesiones anónimas.
- **Pendiente:**
  - Habilitar el proveedor anónimo en Firebase Auth de staging y producción. Sin él, `/crear` vuelve a pedir inicio de sesión.
  - La vinculación por Google y Apple no tiene E2E: el emulador no permite popups en modo headless.

## 057 · Lámina del personaje como referencia

- **Fecha:** 2026-10-26 · **Fase:** 07
- **Problema:** con la portada completa como referencia, el modelo copia partes de su fondo en las páginas, aun con instrucciones explícitas de no hacerlo (verificación de la decisión 055).
- **Decisión:** cada muestra genera primero una **lámina del personaje** (el chico solo, de cuerpo entero, sobre fondo crema liso y en el estilo elegido; `CHARACTER_REFERENCE_SCENE`). Esa lámina es la referencia de la portada, de las páginas y de las regeneraciones. Se guarda en `preview.characterImagePath`, solo para uso interno; el cliente no la ve.
- **Costo:** 1 imagen más por muestra, unos USD 0,07, para un total de ~USD 0,28 en imágenes por muestra con flash.
- **Evaluación:** `pnpm eval:character --reference sheet` (por defecto) reproduce el mismo método; `--reference cover` compara con el anterior.
- **Verificación (USD 0,55, 8 imágenes con flash):**
  - Ya no se copia el fondo entre escenas, en los 2 estilos.
  - La consistencia mejora: la lámina fija también la ropa.
  - 1 imagen de 8 tuvo texto colado (un cartel en el cohete).
- **Control de calidad:** la moderación de imágenes ahora también rechaza texto legible y caras o manos deformes. Si una imagen no pasa, se regenera sola 1 vez.
- **Gasto total de la evaluación:** ~USD 2,46 (retrato, 2 corridas de comparación y 1 de verificación).

## 058 · Modo sin foto y recuerdos guiados

- **Fecha:** 2026-10-27 · **Estrategia comercial:** Fase 1 (D1 "Recuerdos auténticos" y D6 "Privacidad y control")
- **Modo sin foto:**
  - En el paso del personaje se elige "Con su foto" o "Sin foto".
  - Sin foto se eligen piel (6 tonos), color de pelo (5), largo (4), tipo (4), color de ojos (5) y anteojos. Cada opción lleva el nombre escrito, además de la muestra de color.
  - La ficha del personaje se arma con esos rasgos (`avatarToSheet`): no se sube ninguna foto ni se llama a la IA para describirla.
  - La lámina del personaje y la muestra funcionan igual que con foto.
  - Si cambian los rasgos, la muestra queda desactualizada (`avatarKey`).
- **Recuerdos guiados:** paso nuevo después de la aventura, con 4 preguntas opcionales:
  - un momento especial;
  - quién lo acompaña;
  - cómo le dicen en casa;
  - lo que más disfruta.
- **Reglas de los recuerdos:**
  - 150 caracteres como máximo, validados en las reglas de Firestore.
  - Aviso de no incluir apellidos, direcciones ni escuela.
  - Se moderan antes de generar.
  - En el prompt van en un bloque fijo que pide integrarlos con naturalidad, omitir los que no encajen y no agregar datos personales. Así funcionan con cualquier plantilla.
- **Dónde se guardan:** en el libro (`characterMode`, `avatar`, `memories`), no en el perfil del chico: son de cada cuento y no exigen cambiar las reglas de `children`. Los borradores anteriores, que no tienen estos campos, se tratan como "con foto" y "sin recuerdos".
- **Pasos del creador:** quedan 7 (protagonista, personaje, aventura, recuerdos, enseñanza, estilo, revisión). La estrategia sugiere 5; se compactan cuando se definan las 3 colecciones.

## 059 · Tres líneas comerciales sobre la misma app

- **Fecha:** 2026-10-27 · **Fuente:** `docs/estrategia/LINEAS-COMERCIALES.md`
- **Decisión:** Familias, Eventos y Profesionales comparten la app, los servicios y la marca. Se implementan extendiendo lo existente, en fases nuevas (07b, 07c, 12b y 12c) y en ajustes a las fases 08–17.
- **Landings y acceso por público (07c):**
  - **Familias:** la home actual (`/`), sin cuenta.
  - **Eventos:** `/eventos`, sin cuenta; el creador entra en modo evento.
  - **Profesionales:** `/profesionales`, con cuenta desde el inicio, porque las compras se acumulan para el descuento.
  - La home suma un selector "¿Para quién es?" y el encabezado muestra las 3 líneas.
- **Relación con la estrategia anterior:**
  - Las colecciones propuestas (Aventuras, Nuestros recuerdos, Grandes momentos) pasan a ser las colecciones de Familias.
  - Eventos con copias idénticas reemplaza al punto "producción multilibro" que la estrategia anterior dejaba fuera.
  - La entidad cobradora, la imprenta y el primer mercado siguen pendientes de decisión.
- **Cuenta Pro:** es un atributo (`accountType`), no un rol, para no tocar los custom claims ni los permisos del admin.
- **Valores por defecto para lo anterior:** canal `families`, extensión clásica (o el `pageCount` de la historia), densidad equilibrada y nivel "en desarrollo".

## 060 · Web de staging en Firebase App Hosting (desde el código local)

- **Fecha:** 2026-10-27
- **Backend:** `web` en `storynido-staging` (us-central1), asociado a la web app de Firebase y con entorno `staging`, que aplica `apps/web/apphosting.staging.yaml` (sin indexación y apuntando a la API de staging). URL: https://web--storynido-staging.us-central1.hosted.app.
- **Despliegue:** `firebase deploy --only apphosting --project storynido-staging`, sin conectar GitHub.
  - El CLI sube el repo entero (respetando `.gitignore`: los `.env*` locales no se suben) y `firebase.json → apphosting.rootDir = apps/web` indica la app.
  - App Hosting construye con pnpm y Turborepo.
  - Conectar GitHub para desplegar en cada push queda como mejora: requiere instalar la app de Firebase en el repo.
- **Datos:** `pnpm --filter @storynido/firebase seed:cloud --project storynido-staging` carga solo el catálogo y la configuración, sin usuarios, y solo crea lo que falta.
  - Exige un proyecto `storynido-*`.
  - Usa las credenciales locales con `GOOGLE_CLOUD_QUOTA_PROJECT=storynido-staging`, para no consumir cuota de otro proyecto.
  - En staging deja la IA en Vertex con tope de USD 2 por día, 3 muestras por usuario por día y 1 regeneración.
- **Auth:** dominios autorizados: `web--storynido-staging.us-central1.hosted.app` y `staging.storynido.com`.
- **CORS:** la API no tenía `CORS_ORIGINS` en la nube, así que rechazaba al navegador. Se agrega desde `var.cors_origins` (los mismos orígenes que los buckets). Pendiente de `terraform apply`.
- **Dominio `staging.storynido.com`:** pendiente. Requiere registrarlo en App Hosting y cargar registros DNS en el registrador (autorización del dueño).

## 061 · Opciones editoriales: extensión, cantidad de texto, nivel de lectura y tipo de contenido

- **Fecha:** 2026-10-27 · **Fase:** 07b (Fase A de las líneas comerciales)
- **Modelo:** `packages/shared/src/models/editorial.ts`. Configuración en `editorialConfig/global`, editable desde el admin en la fase 14, con valores de fábrica si falta:

| Extensión     | Páginas interiores | Narrativas | Formatos                                              |
| ------------- | ------------------ | ---------- | ----------------------------------------------------- |
| Mini          | 12                 | 10         | Solo digital, hasta validar con la imprenta (fase 12) |
| Corto         | 16                 | 14         | Solo digital, hasta validar con la imprenta           |
| Clásico       | 24                 | 22         | Digital, tapa blanda, tapa dura                       |
| Gran aventura | 32                 | 30         | Digital, tapa blanda, tapa dura                       |

Las 2 páginas fijas son la dedicatoria y el cierre. En el formato mixto, ~25 % de las páginas son de actividades.

- **Densidad de texto** (palabras por página narrativa): muy visual 5–20, equilibrado 25–60 (por defecto) y más lectura 70–120.
- **Nivel de lectura:** inicial, en desarrollo y avanzado, cada uno con indicaciones para la IA.
- **Independencia:** extensión, densidad y nivel no dependen entre sí. Un mismo cuento de 24 páginas se genera con 5–20 o con 70–120 palabras por página (probado).
- **Una sola fuente de páginas:**
  - Se extiende el `pageCount` existente: si el libro tiene extensión, manda la configuración editorial.
  - Los libros anteriores (`length: null`) conservan el `pageCount` de su historia.
  - Los demás campos tienen valores por defecto (equilibrado, en desarrollo, cuento).
- **Generación:**
  - `buildStoryPrompt` agrega el rango de palabras y la guía del nivel, por encima de lo que diga la plantilla.
  - Si alguna página queda fuera del rango (con margen: −40 % / +30 %), se reescribe 1 vez.
  - La muestra queda desactualizada si cambian las opciones (`preview.editorialKey`).
- **Creador:** no hay pasos nuevos. "Tu libro" está en el paso de la aventura:
  - tipo de contenido y extensión, como tarjetas que indican "Solo digital" o "Digital o impreso";
  - densidad y nivel en "Ajustar la lectura" (plegado), sugeridos según la edad la primera vez (`suggestedReading`).
  - Si la historia no admite una opción, se ajusta sola.
- **Colorear:** estilo `para-colorear` (contornos limpios, sin sombras, generado así y no convertido desde una acuarela). Es el único que se ofrece para libros para colorear.
- **Actividades:** 5 plantillas aprobadas en `activityTemplates` (laberinto, unir, diferencias, completar la frase y dibujar el final), con sus niveles. Se generan y maquetan en las fases 09 y 10; hoy la muestra de un libro de actividades muestra la historia que les da contexto.
- **Página de historia:** muestra el rango de páginas según las extensiones que admite (por ejemplo, "De 12 a 32 páginas") en lugar de un número fijo.
- **Pendiente:**
  - Un error intermitente de React (#441, `useEffectEvent` llamado durante el render) apareció 1 vez en 7 corridas del E2E y no se pudo reproducir.
  - Las historias que ya existen en staging no se actualizan con el seed (solo crea lo que falta), así que allá ofrecen los tipos por defecto: cuento y cuento con actividades.

## 062 · Tres líneas comerciales: landings, acceso por público y colecciones

- **Fecha:** 2026-10-27 · **Fase:** 07c (Fase B de las líneas comerciales)
- **Rutas** (traducidas, misma app y misma marca):
  - **Familias:** la home (`/es`); `/familias` redirige a ella con 308, para tener una sola URL en buscadores.
  - **Eventos:** `/es/eventos` · `/en/events` · `/pt/eventos`.
  - **Profesionales:** `/es/profesionales` · `/en/professionals` · `/pt/profissionais`.
- **Acceso por público:**
  - **Familias y Eventos** crean sin cuenta (sesión anónima, DECISIONS 056).
  - **Profesionales** pide cuenta antes de crear: `/crear?line=professionals` muestra "Crea tu cuenta profesional" y no abre una sesión anónima.
  - La línea llega por `?line=` o queda recordada en `sessionStorage`, sin cookies ni datos personales.
- **Navegación:**
  - El encabezado muestra Familias, Eventos, Profesionales, Historias y Blog ("Cómo funciona" y "Preguntas" siguen como secciones de la home).
  - El pie tiene las 3 líneas.
  - La home suma "¿Para quién es?" después del hero.
- **Landings:**
  - Hero con ilustración propia en acuarela (`public/brand/landing-*.webp`, generadas con Gemini por USD 0,14), cómo funciona, kit o beneficios, colecciones, preguntas frecuentes y llamado final.
  - Sin cifras ni testimonios inventados. Lo que todavía no existe se dice: las piezas del kit y la compra por cantidad llegan "muy pronto", y los descuentos Pro "se activan con los pagos".
  - Profesionales aclara que no es un sistema clínico.
- **Modelo:**
  - `books.channel` (`families` / `events` / `professionals`) se fija al crear y las reglas no permiten cambiarlo. Lo anterior es `families`.
  - Las historias tienen `channels[]`, `collectionIds[]` y `personalization`: una historia puede estar en varias líneas sin duplicarse.
  - Colección nueva `collections`, editable desde el admin en la fase 14. Tiene 8 colecciones: Familias (Aventuras, Nuestros recuerdos, Grandes momentos), Eventos (Cumpleaños) y Profesionales (las 4 de la estrategia, con sus temas).
- **Creador según la línea:**
  - Eventos arranca como Mini con texto muy visual y no tiene paso de enseñanzas. Los pasos ocultos se saltean sin cambiar los índices guardados.
  - El paso de la aventura muestra solo las historias de la línea.
- **Catálogo:** `/historias` es la tienda de Familias y filtra por colección cuando hay más de una con historias.
- **Analítica:** el page view lleva `content_group` con la línea, sin datos personales.
- **Historias nuevas:** 7, una por colección nueva, en los 3 idiomas. Están **inactivas** hasta generar su portada, porque requieren aprobación de costo (~USD 0,50).
- **Calidad:** E2E en 1440 px y 390 px con las 3 líneas, el acceso de cada público y las rutas anteriores. Lighthouse móvil: rendimiento 92–93, accesibilidad 100, buenas prácticas 100. El SEO local baja a 69 solo porque `robots.txt` bloquea la indexación fuera de producción.

## 063 · Feedback de compradores: misma arquitectura, más control del libro entero

- **Fecha:** 2026-10-27 · **Fuente:** paquete "Voz del cliente" (reseñas públicas, muestra cualitativa; ver `docs/CUSTOMER-FEEDBACK-GAP-ANALYSIS.md`).
- **Decisión:** no cambia la arquitectura. Se agregan controles en las fases existentes:
  - **07d (nueva, antes del pipeline):** el adulto ve y aprueba la lámina del personaje y corrige o fija rasgos esenciales; nombre exacto verificado; moderación ampliada (burlas, diagnósticos, promesas terapéuticas); formulario en curso protegido.
  - **09:** planificador → redactor → localización por país → revisión de seguridad → revisión multimodal por página, con reparaciones localizadas.
  - **10–12:** versión aprobada congelada con hash; nada se imprime ni se entrega si no coincide. Lector web y PDF para lo digital. Impresión solo con muestra física aprobada por SKU y país.
- **Español regional:** la interfaz sigue en español neutro, pero el cuento se escribe en la variante del país (es-MX, es-AR con voseo, es-ES).
- **Límite:** no se usan métricas automáticas de parecido facial como garantía; el control es la aprobación del adulto.

## 064 · Muestra en 2 etapas: el adulto aprueba al personaje antes de ilustrar

- **Fecha:** 2026-10-27 · **Fase:** 07d · **Origen:** feedback de compradores (DECISIONS 063) y control de costos.
- **Etapa 1 (≈ USD 0,08):**
  - Cuento completo (con extensión y densidad de 07b) y la lámina del personaje: 1 sola imagen.
  - El adulto ve la lámina con sus rasgos y responde "¿Es él / es ella?": "Sí, es así" o "Corregir rasgos".
- **Corregir rasgos (≈ USD 0,07):**
  - Pelo, piel, ojos, anteojos y un rasgo distintivo (moderado).
  - El adulto marca qué rasgos deben quedar idénticos (`mustKeep`; por defecto pelo, piel y anteojos si los usa). Entran en cada prompt como "MUST KEEP IDENTICAL".
  - Vuelve a dibujar la lámina y usa la regeneración gratis.
- **Etapa 2 (≈ USD 0,20):**
  - Portada + 2 páginas, con la lámina aprobada como referencia.
  - **Pide cuenta** (`aiConfig.illustrationsRequireAccount`, por defecto activado; error `account_required`). Es la parte cara y así se limita el uso anónimo sin pedir datos antes de mostrar valor.
- **Rasgos confirmados:**
  - Se guardan en el libro (`characterTraits`, `mustKeep`) junto con `characterBase`, la foto o los rasgos sobre los que se confirmaron.
  - Si el adulto cambia la foto o los rasgos, dejan de valer y la muestra figura desactualizada.
  - No se puede aprobar una muestra desactualizada.
- **Nombre exacto:**
  - Chequeo determinístico (`nameIssues`): falta, tildes, una letra cambiada.
  - Si falla, se reescribe 1 vez. Si sigue mal, error y no se muestra.
- **Moderación ampliada:**
  - Rechaza burlas sobre el cuerpo o las necesidades, castigos que avergüencen, diagnósticos y promesas de curación.
  - En imágenes, también texto dentro de la ilustración y deformidades.
- **QA:** `books/{id}/qaEvents` con códigos (`name_mismatch`, `length_out_of_range`, `moderation_*`, `character_approved`, `character_corrected`), sin datos del niño. Solo lo leen los admins.
- **Visor del libro:**
  - Carrusel con todas las páginas (portada, dedicatoria, cuento, fin), flechas, teclado, deslizamiento y miniaturas.
  - Las páginas sin ilustrar muestran su texto real y "Se ilustra cuando confirmes tu libro".
  - Editar el texto y probar otra ilustración actúan sobre la página visible.
- **Ejemplo sin costo:**
  - La ficha de cada historia tiene "Hojear un ejemplo" (portada, dedicatoria, fragmento) con el mismo visor.
  - Los libros de ejemplo completos (~USD 7) se generan cuando el producto esté terminado.
- **Formulario en curso:** lo escrito en "Protagonista" y "Recuerdos" se guarda en el navegador (`localStorage`, 7 días) y se borra al guardar el paso.

## 065 · Pipeline del pedido: worker idempotente, Workflows y Cloud Tasks

- **Fecha:** 2026-10-27 · **Fase:** 08.
- **Estados del pedido:** las transiciones válidas están en `ORDER_TRANSITIONS` (`packages/shared`). Todo cambio de estado pasa por `assertOrderTransition`.
  - `qa_failed` es la revisión manual: desde ahí se vuelve a generar o se reembolsa.
  - Desde `ready` el admin también puede regenerar antes de enviar.
- **Flujo en la nube:**
  1. La API publica el evento (`order.paid`, `order.retry_step` u `order.regenerate`) en Pub/Sub, tema `order-events`.
  2. Una suscripción push con OIDC lo entrega al worker, que deduplica por `requestId`, cambia el pedido a `generating` y arranca Cloud Workflows.
  3. El workflow llama al worker paso por paso, con reintentos exponenciales.
  4. Las ilustraciones se reparten en Cloud Tasks (una tarea por página, con el ritmo de la cola).
- **En local**, el mismo algoritmo corre dentro del worker (`LocalOrchestrator`, `InlineDispatcher`). La API le manda los eventos por HTTP.
- **Una sola fuente de políticas:** intentos y timeouts por paso están en `STEP_POLICIES`. El worker se los pasa al workflow como argumento.
- **Idempotencia:**
  - **Eventos:** duplicados ignorados (`orders/{id}/events/{requestId}`).
  - **Pasos:** un paso terminado en la generación actual no se repite. Un paso en curso tiene dueño hasta que vence su lease.
  - **Clave idempotente** por paso (`orderId:gN:paso`), la misma en todos los reintentos. Los proveedores (imprenta, pagos) la usan para no duplicar.
  - **Páginas:** cada página es una tarea propia; reintentar las ilustraciones rehace solo las que fallaron.
  - **Ejecuciones viejas:** cerrar o fallar una ejecución vieja no toca el pedido.
- **Regenerar** sube la generación: cambian las claves y se rehace todo. **Reintentar** desde un paso rehace ese paso y los siguientes; si es antes de las ilustraciones, también todas las páginas.
- **Registro:** `orders/{id}/steps/{paso}` guarda estado, intentos, duración, error, costo (millonésimas de dólar) y un resultado sin datos del niño. El costo se suma al pedido (`costsUsdMicros`).
- **Fallas:** al agotar los reintentos, el pedido pasa a `qa_failed`, se crea `adminAlerts/{id}` y queda un log de severidad ERROR para la alerta de la fase 16.
- **Pedido:** suma `channel` (Familias por defecto) e `items[]` (pieza, formato, cantidad). Eventos imprime N copias de un solo diseño.
- **Pasos simulados:** en esta fase los pasos son simulados (`simulatedHandlers`), sin IA ni costo. La fase 09 conecta la historia, las ilustraciones y el QA reales; la 10 el PDF; la 12 la entrega.
- **Disparo de prueba:** `POST /v1/dev/books/:bookId/paid-order`, solo fuera de producción, hasta tener pagos (fase 11).
- **Seguridad:** el worker no es público. Cloud Run solo acepta OIDC de `sn-invoker` (Pub/Sub, Cloud Tasks) y `sn-workflows`. Las colecciones nuevas solo las escribe el servidor y solo las leen los admins.

## 066 · Generación del libro: se congela lo aprobado y se repara por página

- **Fecha:** 2026-10-27 · **Fase:** 09 · **Guía:** `docs/estrategia/feedback/PROMPTS-LLM-Y-QA.md` (secciones A a G) y `qa-reglas.json`.
- **El texto se escribe en la vista previa, no después del pago.**
  - La etapa 1 corre planificador (A) → redactor (B) → revisión editorial (E) → moderación (F), con los chequeos de nombre exacto y densidad.
  - El adulto lee, edita y aprueba ese texto. El pipeline nunca lo reescribe ("no_unapproved_content_mutation").
  - Si algo del texto aprobado no pasa (nombre, seguridad), el pedido va a revisión humana.
- **Planificador:** devuelve arco y escenas por página (qué se ve, qué no, hechos de continuidad, presupuesto de palabras, detalle personal). Se guarda en la vista previa y lo usan las ilustraciones y la revisión.
- **Libro congelado (G1 + G6):** el primer paso exige el personaje aprobado y copia al pedido lo aprobado:
  - texto, plan, lámina e imágenes de la muestra (salen de `previews/`, que se borra a los 30 días);
  - descripción del personaje y rasgos esenciales.
  - Un hash identifica la versión. Regenerar el libro no cambia lo congelado.
- **Ilustraciones:**
  - Portada y las 2 páginas ya aprobadas se reutilizan.
  - El resto se pinta con la lámina como referencia, la escena del plan ("debe verse", "no mostrar") y "sin texto en la imagen".
  - Cada imagen se modera (2 intentos por tarea, y la tarea se reintenta).
  - Regenerar vuelve a pintar todas.
- **Revisión por página (D):** cada imagen se compara con el texto, el plan y la lámina.
  - `pass` sigue. `needs_reference` se acepta y queda registrado.
  - `repair` vuelve a pintar solo esa página, con los problemas como corrección: hasta 2 veces por página, 30 % de las páginas por libro (mínimo 3) y USD 1,50 por libro.
  - `human_review`, un problema del texto o las reparaciones agotadas bloquean el libro: revisión manual sin reintentos (`HumanReviewError`).
- **Registro:** `books/{id}/qaEvents` con `page_repair`, `page_human_review`, `page_needs_reference`, `page_missing`, `moderation_image`, `name_mismatch` y `length_out_of_range`. Cada uno lleva pedido, página, intentos, costo de la reparación y estado final, sin datos del niño. Cada llamada de IA queda en `aiUsage` con el pedido.
- **Sin biometría:** no se usan embeddings ni métricas de parecido facial (lo pide `qa-reglas.json`). La consistencia la controlan la lámina aprobada por el adulto y la revisión de rasgos esenciales.
- **Actividades:** se generan con plantillas aprobadas por nivel y se moderan. Quedan en `orders/{id}/content/activities`; se dibujan en la maquetación (fase 10).
- **Pendiente:** maquetación (10) y entrega (12) siguen simuladas. Variante regional del idioma (es-MX, es-AR…) cuando el libro guarde el país.

## 067 · Landing: navegación por público, idioma automático y pie profesional

- **Fecha:** 2026-10-27 · **Pedido de Sebastián.**
- **Encabezado:** 3 menús, uno por público (Familias, Cumpleaños y eventos, Profesionales), cada uno con su color.
  - Cada panel tiene qué es, sus enlaces y colecciones, y el llamado propio.
  - En el celular, los mismos 3 bloques.
- **Idioma:**
  - Se detecta solo: idioma del navegador al entrar, y la cookie `sn_locale` lo recuerda.
  - El país se detecta por IP solo si la infraestructura manda el header (`X-Client-Country`, con balanceador o CDN). Hoy App Hosting no lo manda, así que se usa el idioma del navegador.
  - Cambiarlo: en el pie (idioma y país) o en "Mi cuenta → Preferencias" (queda en el perfil).
- **Pie:**
  - Redes por variables `NEXT_PUBLIC_SOCIAL_INSTAGRAM`, `_TIKTOK` y `_YOUTUBE`; una red sin URL no se muestra.
  - Íconos dibujados en línea, sin logos de terceros en el bundle.
- **Estilo 2.1:** ver `docs/BRAND.md` (pesos más livianos, menos cajas, color por público).

## 068 · Lo que enseñó la primera prueba real del libro completo (staging)

- **Fecha:** 2026-10-27 · Libro Mini de prueba (10 páginas), Vertex real. Costo total: USD 2,44 (vista previa, pedido y 2 reintentos del QA).
- **Bugs encontrados y corregidos:**
  1. **API con timeout de 60 s:** la vista previa real tarda ~110 s; pasó a 300 s.
  2. **Carrera al leer `aiConfig`:** páginas en paralelo usaban el proveedor por defecto (simulado). Ahora esperan la misma lectura. Fuera de local y tests, el worker rechaza la IA simulada, y la API espera `aiConfig` antes de escuchar.
  3. **Una revisión colgada tumbaba el QA de todo el libro.** Ahora 1 reintento y, si sigue, solo esa página va a una persona.
  4. **Una reparación rechazada por la moderación también lo tumbaba.** Ahora es un intento fallido de esa página.
  5. **La corrección copiaba la crítica del revisor al prompt** ("glifos", "placeholder") y el modelo dibujaba texto. Ahora solo dice qué tiene que verse (rasgos esperados y la escena).
- **Lo que funcionó:**
  - Libro congelado, ilustraciones en 44 s y reparaciones localizadas de las páginas 1 y 2.
  - El QA detectó la página placeholder y la derivó a una persona con el motivo.
- **Pendiente (fase 15):** que reintentar el QA reutilice las páginas ya aprobadas en vez de volver a reparar; hoy cada reintento repite reparaciones y gasta de más.

## 069 · Formato del libro y resolución de impresión

- **Fecha:** 2026-10-27 · **Decisión de Sebastián.**
- **Tamaño:** 21×28 cm vertical, igual a la proporción 3:4 de las ilustraciones (no se recorta nada). El digital usa la misma proporción.
- **Resolución:** los pedidos impresos generan las ilustraciones en 2K (~220 dpi a 21×28, suficiente para acuarela), con un costo de ≈ +USD 0,03 por imagen. El digital sigue en 1K.

## 070 · Maquetación del libro (fase 10)

- **Fecha:** 2026-10-27.
- **Motor:** plantillas HTML/CSS → Chromium (Playwright) → PDF.
  - Las tipografías de la marca (Fraunces y Nunito Sans, subconjunto latino) van embebidas en el HTML: nunca se depende de las del sistema.
  - Chromium está en la imagen del worker (`CHROME_PATH`).
- **Formato:** 21×28 cm vertical. Digital RGB, imágenes JPEG a 1600 px.
  - Imprenta: 3 mm de sangrado, TrimBox, BleedBox y ArtBox marcados, imágenes JPEG 92 a resolución completa.
  - Tripa y tapas por separado (contratapa + lomo + portada). El lomo es aproximado hasta tener el cálculo de Gelato.
- **Texto:** siempre en capa tipográfica, en un panel crema sobre la ilustración (contraste ≥ 4,5:1 aun sobre negro).
  - El alto máximo del panel y la letra salen de la densidad (visual 24 %, equilibrado 34 %, más lectura 46 %); el nivel de lectura escala la letra.
  - Un script achica la letra hasta el mínimo. Si igual no entra, la página se marca y la maquetación se bloquea: el texto aprobado no se recorta ni se cambia.
- **Ilustraciones:** a página completa sin recortes (la página es 3:4 como la imagen; solo se pierde el sangrado). Nada de texto dentro de la imagen.
- **Actividades:**
  - Laberinto (SVG determinístico por nivel), unir, completar con banco de palabras, y dibujar el final.
  - "Encontrar diferencias" se maqueta por ahora como dibujar (necesita dos versiones de una escena).
  - Todo imprimible en blanco y negro.
- **Validaciones bloqueantes (G5 + preflight G):**
  - cantidad de páginas;
  - tamaño con sangrado y área de corte;
  - tipografías embebidas;
  - texto sin desborde;
  - resolución efectiva (digital ≥ 72 dpi, imprenta ≥ 200 dpi);
  - reglas de páginas de la imprenta (si no cumple: solo digital);
  - hash del libro congelado igual al aprobado.
- **Guardado:** `pdfs/orders/{id}/g{n}/{formato}-{book|interior|cover}.pdf`, con acceso solo por URL firmada (fase 12).
- **Color:** se entrega en RGB. Gelato acepta RGB y convierte a CMYK en su flujo; si un SKU exige CMYK, se convierte en el worker (pendiente de confirmar en la fase 12).
- **Pendientes:**
  - piezas de Eventos (invitación, tarjetas, stickers), en la fase 12b;
  - lector web de la entrega digital, en la fase 12;
  - especificaciones exactas por SKU (sangrado, páginas, lomo), en la fase 12 con Gelato.
- **Resolución de lo aprobado en la vista previa:** resuelto en DECISIONS 071 (etapa 2 en 2K).

## 071 · Etapa 2 de la vista previa en 2K

- **Fecha:** 2026-10-27 · **Decisión de Sebastián.**
- La portada y las 2 páginas que el adulto aprueba en la vista previa (y su regeneración) se generan en 2K.
  - Lo aprobado se usa tal cual en el libro, también impreso: no se puede volver a dibujar en más resolución sin cambiar lo que vio el adulto.
  - La versión con marca de agua que ve el cliente sigue reducida a 1024 px.
- **Costo:** ≈ +USD 0,10 por vista previa que llega a la etapa 2, que ya pide cuenta.
- La lámina del personaje sigue en 1K: es referencia, no se imprime.
- Las vistas previas anteriores a este cambio siguen en 1K. Un pedido impreso con ellas se frena por resolución y pide revisión humana.

## 072 · Checkout y pagos (fase 11) sobre la interfaz, con el procesador por definir

- **Fecha:** 2026-10-27 · **Decisión de Sebastián:** construir la fase con el proveedor simulado y conectar el procesador real cuando se elija la entidad cobradora. Stripe no abre cuentas en Uruguay ni en Argentina; las opciones están en la conversación del 2026-10-27: Stripe con una empresa en EE. UU., Mercado Pago, dLocal o PayPal.
- **Precio siempre en el servidor (`quote`):**
  - precio del país y formato, más un ajuste por extensión (`prices.lengthAdjustmentsMinor`), por la cantidad;
  - un solo descuento, el mayor entre cupón y promoción vigente;
  - envío del país si es impreso;
  - impuesto incluido (se informa la parte) o sumado.
  - Un cupón que no sirve no frena la compra: se informa y se cobra sin él.
  - El pedido guarda el **snapshot** completo (cada componente, el descuento y su motivo). El cliente nunca manda montos, y al proveedor se le pasa un único ítem con el total.
- **Checkout (`POST /v1/checkout`):**
  - exige cuenta (no anónima), la muestra completa con el personaje aprobado y vigente, y una dirección válida para el país si es impreso (México: CP de 5 dígitos, estado y teléfono; EE. UU.: ZIP y estado de 2 letras);
  - crea el pedido en `pending_payment` con el precio y la **huella de lo aprobado**.
  - Al fabricar, el worker compara la huella. Si la muestra cambió después de pagar, revisión humana: "lo que aprobás es lo que recibís".
- **Webhook (`POST /v1/webhooks/payments/:proveedor`):**
  - cuerpo crudo, firma verificada (400 si es inválida), idempotente por ID de evento (`paymentEvents`);
  - pagado: el monto y la moneda tienen que coincidir con lo congelado. Si coinciden, `paid`, libro `ordered`, se usa el cupón y se publica `order.paid`. Si no, aviso al admin sin fabricar;
  - vencido: `cancelled`. Reembolso: `refunded`. Contracargo: aviso al admin.
- **Reembolso:** `POST /v1/admin/orders/:id/refund`, total, con clave idempotente y auditoría.
- **Conversiones del servidor (GA4 Measurement Protocol y Meta API de Conversiones):**
  - solo si el comprador aceptó la analítica y hay claves;
  - sin datos personales: pedido, valor y moneda.
  - Meta pide algún identificador del usuario para atribuir; se suma con su consentimiento cuando se active la campaña.
- **Web:**
  - `/pagar/[libro]`: formato con precio, dirección, regalo, cupón y resumen calculado por la API;
  - `/pedido/[pedido]`: estado en vivo;
  - fuera de producción, con el proveedor simulado, "Simular el pago" pasa por el mismo webhook firmado.
- **Libro con el texto editado por el adulto:** si sacó el apodo, no se frena (se registra). Un nombre mal escrito sí va a revisión.
- **Pendiente con el procesador elegido:**
  - su `PaymentProvider` (checkout, firma del webhook, reembolso);
  - Apple Pay y Google Pay;
  - multimoneda real y el procedimiento de pruebas con su CLI.

## 073 · Libro más vendible: tapa con el nombre, texto que se mueve y contratapa completa

- **Fecha:** 2026-10-27 · **Feedback de Sebastián sobre el PDF.**
- **Tapa:** el título lleva el nombre del protagonista; el redactor ahora lo incluye ("La aventura espacial de Martina"). Si un libro anterior no lo tiene, la tapa muestra el nombre grande en lavanda debajo del título.
- **Texto interior:**
  - Ya no va siempre abajo. Cada página mide el detalle visual (bordes y contraste) de 6 regiones de su ilustración y pone el texto en la más calma: banda arriba o abajo, o esquina para textos cortos.
  - Penaliza repetir la ubicación de la página anterior.
  - Las ilustraciones nuevas dejan un tercio calmo, alternando arriba y abajo, y sin caras ahí.
- **Contratapa:** título, sinopsis (la descripción de la historia), "Un cuento para {nombre}", QR a la web y la marca. En imprenta queda una zona blanca de 50×30 mm abajo a la derecha para el código de barras; el tamaño exacto se confirma con Gelato.

## 074 · Imprenta y "Mi cuenta" (fase 12) con la imprenta simulada, Gelato después

- **Fecha:** 2026-10-27 · Gelato real cuando esté la clave (Sebastián ya la tiene; falta cargarla).
- **Matriz de impresión (`printOptions/{país}_{formato}`):**
  - Solo se ofrece impreso si el formato está habilitado para el país y el libro entra en páginas y cantidad (`printAvailability`).
  - Si no, la oferta lo marca `printUnavailable` y el checkout responde `print_unavailable`: nunca se manda algo incompatible a la imprenta.
- **Entrega impresa (paso `deliver`):**
  - verifica el sha256 del PDF aprobado;
  - crea el pedido en la imprenta una sola vez (clave idempotente);
  - queda en `sent_to_print`. El digital queda en `ready` con URLs firmadas.
- **Webhooks de la imprenta (`POST /v1/webhooks/print/:proveedor`):**
  - firmados e idempotentes (`printEvents`);
  - estados: `in_production` → `shipped` (con seguimiento) → `delivered`;
  - una falla vuelve a `qa_failed` con aviso al admin (se reimprime con el mismo libro).
- **Cancelación** (admin) solo si la imprenta lo permite, con auditoría.
- **Descarga del digital:** URL firmada de 15 minutos generada al pedirla, solo para quien compró.
- **Recompra con un clic, sin IA:**
  - `?reorder=<pedido>` en el checkout cotiza y crea un pedido nuevo con la copia del libro congelado (`sourceOrderId`);
  - el worker reutiliza las ilustraciones y el PDF: la recompra digital queda lista en segundos;
  - un libro creado en digital (1K) no se puede pasar a impreso sin crearlo de nuevo en alta resolución.
- **Borrado de datos a pedido:**
  - perfil de un chico: fotos, borradores y su perfil;
  - cuenta entera: además, el usuario de Firebase Auth;
  - los pedidos pagados se conservan (facturación), con auditoría y un email de confirmación.
- **"Mi cuenta":**
  - pedidos en vivo (listener de Firestore) con una línea de tiempo amable (digital: 4 pasos; impreso: 7);
  - ver el pedido, descargar el PDF, seguir el envío y "Pedir de nuevo";
  - perfiles con "Borrar datos";
  - "Borrar mi cuenta" con confirmación explícita.
- **Imprenta simulada:** fuera de producción, "Avanzar la imprenta" en el pedido manda el siguiente webhook firmado.
- **Color `destructive`:** se agregó el token (antes `text-destructive` no tenía color) y la variante de botón.
- **Pendiente con Gelato:** su `PrintProvider` (productos y SKU por formato, cotización, pedido, webhooks) en sandbox, y sus especificaciones de sangrado, lomo y código de barras.

## 075 · Varias imprentas: se cotiza con todas y gana la más barata

- **Fecha:** 2026-10-27 · **Pedido de Sebastián:** "se consultan varios precios, el mejor gana; si hay uno solo va ahí; si no hay ninguno con envío al país, solo digital". Criterio confirmado: **precio**.
- **Matriz:** `printOptions/{país}_{formato}_{imprenta}`. Las imprentas activas en cada ambiente se configuran con `PRINT_PROVIDERS` (lista separada por comas; `PRINT_PROVIDER` sigue valiendo).
- **Oferta:** el impreso se ofrece si al menos una imprenta activa lo tiene habilitado con la muestra física aprobada.
- **Al pagar (con la dirección):**
  - se cotiza en paralelo con todas las que pueden con el pedido entero (formato, páginas y cantidad), con 8 s de tope cada una;
  - gana el **menor costo total en USD (impresión + envío)**; si empatan, la que llega antes;
  - si ninguna responde o puede, `print_unavailable` y queda el digital;
  - la elección queda congelada en el pedido (`printRouting`: ganadora, todas las cotizaciones y sus errores).
- **El precio al cliente no cambia según la imprenta:** sale del catálogo del país. Varía nuestro margen.
- **Al mandar a imprimir (`deliver`):** va a la ganadora. Si rechaza el pedido (error no reintentable) o ya no imprime ese producto, pasa a la siguiente de la lista. Un error de red reintenta el paso con la misma.
- **Webhooks, cancelación e imprenta simulada:** por la imprenta que tiene el pedido. Un evento de otra imprenta se ignora.
- **Simuladas:** `mock` y `mock_alt` (imprime más caro y envía más barato a EE. UU.). En EE. UU. compiten las dos.
- **Pendiente:**
  - especificaciones de PDF por imprenta (sangrado, lomo, código de barras); hoy todas reciben el mismo PDF de 21×28 cm con 3 mm de sangrado;
  - margen mínimo (no ofrecer impreso si ninguna imprenta deja margen), si se decide;
  - ver en el admin qué imprenta ganó y por qué.
- **Gelato (verificado con la clave de staging):**
  - tiene fotolibros de 210×280 mm vertical en tapa blanda y tapa dura: coincide con nuestro formato;
  - no hay claves de prueba: una cuenta sin medio de pago funciona como sandbox (los pedidos se cancelan solos).

## 076 · Gelato: Clásico pasa a 28 páginas y México queda en digital hasta tener imprenta local

- **Fecha:** 2026-10-27 · **Decisiones de Sebastián** después de consultar la API de Gelato (catálogo y cotizaciones gratuitas, sin pedidos).
- **Productos de Gelato:** fotolibros 210×280 mm vertical, tapa blanda y tapa dura (`photobooks-softcover_pf_210x280-mm-8x11-inch_…_ver`, `photobooks-hardcover_pf_210x280-mm-8x11-inch_…_ver`). Envían a México y EE. UU.
- **Mínimo de 28 páginas interiores** (28 a 200, pares). Mini (12) y Corto (16) ya eran solo digitales. **Clásico pasa de 24 a 28 páginas** (+4 páginas ilustradas por libro); Épico (32) no cambia. Si más adelante se suma una imprenta de libros cortos, se revisa.
- **Archivo para Gelato:** un solo PDF. Página 1: el pliego de tapa (contratapa + lomo + tapa); página 2 en blanco (guarda); las páginas interiores; la última en blanco. La tapa depende del formato y de las páginas (API `cover-dimensions`):
  - tapa dura, 32 páginas: 478×326 mm con 17 mm de vuelta, lomo de 6 mm;
  - tapa blanda, 32 páginas: 429×286 mm con 3 mm de sangrado, lomo de ~3 mm.
- **Costos reales (USD, impreso en EE. UU., el envío más barato):**
  - a EE. UU.: tapa blanda 16,85–17,50 (6–7 días), tapa dura 19,82–20,72 (7–8 días). Con nuestros precios, buen margen;
  - a México: tapa blanda 44,40–45,32, tapa dura 48,61–49,89 (9–16 días, UPS DDU: el cliente paga la importación al recibir). **A pérdida.**
- **México:** solo digital por ahora (Gelato solo en la matriz de EE. UU.). Se busca una imprenta con producción en México para sumarla al enrutador.

## 077 · Gelato conectado: cotización, pedido (borrador fuera de producción), webhooks y su PDF

- **Fecha:** 2026-10-28.
- **Cotización:** `POST /v4/orders:quote` (gratis, sin archivos). Se toma el envío normal más barato; costo total en USD para competir en el enrutador.
- **Pedido:** `POST /v4/orders` con `orderReferenceId` = nuestro pedido.
  - Antes busca si ya existe (reintentos sin duplicar).
  - Fuera de producción va como **borrador** (`GELATO_ORDER_TYPE=draft`): no se fabrica ni se cobra. En producción: `order`.
- **Archivos (`fileSpec`):** Gelato pide un solo PDF: pliego de tapa, guarda, tripa y guarda. La tapa usa su `cover-dimensions` para las páginas reales:
  - tapa dura: 20 mm de vuelta;
  - tapa blanda: 3 mm de sangrado y lomo según las páginas.
  - Sin zona de código de barras (Gelato lo imprime en la última página).
- **Maquetación por imprenta:** la maqueta usa la tapa de la imprenta elegida al pagar. Si al mandar a imprimir hay que pasar a otra imprenta con otras especificaciones, se salta ("necesita otra maquetación"). Volver a maquetar para la siguiente queda pendiente.
- **Webhooks:** Gelato no los firma. Cada aviso se verifica consultando el pedido con nuestra clave: vale lo que dice su API, no el cuerpo del webhook.
- **Producción:** el chequeo de proveedores simulados ahora también revisa la lista de imprentas (antes `mock_alt` pasaba).
- **Matriz:** Gelato solo en EE. UU., de 28 a 200 páginas pares. En producción, `qaSamplePassed` queda en falso hasta aprobar la muestra física.
- **Muestras:** `scripts/render-sample.ts --gelato` arma el PDF con la tapa real de Gelato.
- **Prueba (2026-10-28, local con IA simulada y Gelato real, sin costo):** libro Clásico de 28 páginas, tapa blanda, a Nueva York.
  - Cotización: USD 16,85 (USPS Ground Advantage, 6–7 días).
  - Borrador creado en Gelato con el producto, las 28 páginas, el envío y la dirección correctos, y nuestra referencia de pedido.
  - El PDF único sale con 31 páginas (tapa + guarda + 28 + guarda).
  - **Gelato no descarga ni valida el archivo de un borrador.** El archivo recién se valida con el primer pedido confirmado (la muestra física).
- **Webhook de Gelato (staging):** `https://api-kxfsarqx2q-uc.a.run.app/v1/webhooks/print/gelato`, configurado en su panel (Developer → Webhooks).

## 078 · Mails transaccionales y postventa (fase 13)

- **Fecha:** 2026-10-28.
- **Plantillas:** paquete `@storynido/emails`, con React Email (`@react-email/components` 1.0.12) en es, en y pt.
  - Datos validados por plantilla: un mail con datos faltantes no sale.
  - Vista previa local: `pnpm --filter @storynido/emails preview <carpeta>`.
- **Proveedor:** Resend (registra solo si hay `RESEND_API_KEY`; si no, el simulado).
  - Clave idempotente en cada envío.
  - En marketing, `List-Unsubscribe` con baja en un clic (RFC 8058).
  - Elegido sobre SendGrid por la API simple, la idempotencia nativa y el plan gratis (3.000 mails por mes).
- **Registro y no duplicar (`emailLog/{huella de la clave}`):** cada mail tiene una clave (`order:<id>:shipped`, `welcome:<uid>`…).
  - Lo ya enviado u omitido no se repite: webhooks duplicados, reintentos del pipeline o el job corrido dos veces.
  - Un mail que falla no frena el pedido: queda `failed` y el job diario lo reintenta, hasta 3 intentos.
  - Guarda los datos, para reenviar desde el admin (fase 15).
- **Cuándo sale cada uno:**
  - pago confirmado: webhook del pago;
  - libro listo (solo el digital): fin del pipeline;
  - en la imprenta: fin del pipeline, con el plazo de la imprenta elegida;
  - en producción, despachado (con seguimiento) y entregado: webhooks de la imprenta;
  - reembolso y cancelación: solo si había un pago;
  - datos borrados;
  - bienvenida: al crear la cuenta;
  - muestra lista: etapa 2 de la vista previa, solo con cuenta;
  - alertas al equipo: revisión manual, falla de imprenta, monto distinto. Destinatarios en `ADMIN_ALERT_EMAILS`.
- **"Libro listo" lleva al pedido, no a un link de descarga.** El link firmado se genera al tocar "Descargar", solo para la cuenta dueña, así no circulan links a libros de chicos por mail.
- **Postventa (job diario `POST /jobs/daily` del worker, con Cloud Scheduler):**
  - pedido de opinión a los 7 días de entregado (el digital, desde que quedó listo);
  - recordatorio de muestra sin comprar entre 1 y 3 días después;
  - sugerencia de un libro nuevo el 1/12 (Navidad, todos los países) y el 16/4 (Día del Niño, México);
  - reintento de los mails fallidos.
  - El cumpleaños del chico queda pendiente: hoy no guardamos fecha de nacimiento, solo la edad.
- **Marketing (opinión, recordatorio, sugerencias):**
  - solo con `marketingOptIn` y con enlace de baja firmado (HMAC con `EMAIL_LINK_SECRET`; sin secreto no se mandan);
  - la baja (`/v1/email/unsubscribe`, GET o POST) apaga `marketingOptIn`;
  - en Mi cuenta → Preferencias está el interruptor "Recibir novedades";
  - los avisos del pedido llegan siempre;
  - antes de mandar marketing a EE. UU. hace falta una dirección postal en el pie (CAN-SPAM): `EMAIL_POSTAL_ADDRESS`.
- **Opiniones (`reviews/{pedido}`):** formulario en la página del pedido (1–5 estrellas y comentario), recién con el libro recibido.
  - Son privadas: mostrarlas en la web requiere el permiso del cliente (regla de no publicar testimonios inventados).
- **Inicio de sesión:** el mail del enlace mágico lo sigue mandando Firebase; personalizarlo queda pendiente.

## 079 · Eventos (fase 12b): un diseño, muchas copias, en digital para imprimir

- **Fecha:** 2026-10-28.
- **Datos del cumpleaños (`book.event`):** fecha, edad que cumple y temática.
  - Se cargan en el paso del protagonista (solo en Eventos) y los validan las reglas.
  - La temática se modera antes de entrar al prompt.
  - El cuento termina con la celebración y no nombra a los invitados.
- **Un solo diseño:** el librito Mini (con su lámina y sus ilustraciones) es el diseño.
  - Las piezas se arman con plantillas a partir de la portada aprobada: **ninguna pieza usa IA**. Verificado: un kit hace las mismas llamadas de imagen que el libro solo.
  - Lo que queda afuera: el libro para colorear con dibujos de contorno, que necesitaría IA.
- **Piezas (PDF para imprimir en casa o en una imprenta local; Carta en EE. UU., A4 en el resto):**
  - invitación y tarjeta de agradecimiento: 5×7", frente y dorso, con 3 mm de sangrado y marcas de corte;
  - hoja de 12 stickers redondos de 2";
  - 9 etiquetas para la bolsita, con el agujero marcado;
  - kit de actividades: laberinto, dibujar la torta y unir palabras.
  - Cada hoja lleva la licencia: "N copias para el cumpleaños de …".
  - Todo junto en un ZIP. Se descarga por pieza o el ZIP, con URL firmada de 15 minutos.
- **Precio (`eventPricing/{país}`):** diseño una vez (incluye el librito) + licencia digital por pieza.
  - Las copias no cambian el precio del digital: las dice la licencia.
  - "Pedir más copias" cobra solo las licencias, sin el diseño y sin IA.
  - Precios de ejemplo: México 249 MXN el diseño y 49–69 por pieza; EE. UU. USD 14.99 y 2.99–3.99. Se editan en el admin (fase 14).
- **Impreso:** hoy ninguna imprenta del enrutador imprime estas piezas (Gelato pide 28 páginas para libros). Solo digital y **"Pedir cotización"**, que le llega al equipo (`printQuoteRequests` y alerta por mail). Nunca se inventa disponibilidad.
- **Pedido:** una línea por pieza (`items`, con las copias como cantidad) y el kit en `order.kit` (piezas, invitación y hoja).
- **Pendiente:**
  - libro de colorear del kit (con IA de contorno, con costo);
  - piezas impresas, cuando haya una imprenta que las haga en el país;
  - el aviso "tu libro está listo" todavía dice "libro" también para el kit.

## 080 · Cloudprinter: libro impreso en México con margen, y tamaño de página por imprenta

- **Fecha:** 2026-10-28 · Clave de sandbox de Sebastián: el sandbox no imprime ni cobra y simula las señales.
- **Producto:** fotolibros US Letter vertical (21,59 × 27,94 cm), lo más cercano a nuestro 21×28:
  - tapa blanda: `photobook_pb_us_letter_p_fc`, 3 mm de sangrado;
  - tapa dura: `photobook_cw_us_letter_p_fc`, 18 mm de vuelta.
- **Cotización real (USD, 28 páginas, envío más barato):**

| Destino | Tapa   | Cloudprinter | Gelato    |
| ------- | ------ | ------------ | --------- |
| México  | blanda | 13,49        | 44,40     |
| México  | dura   | 19,05        | 48,61     |
| EE. UU. | blanda | 17,54        | **16,85** |
| EE. UU. | dura   | 36,62        | **19,82** |

- En México produce cerca, con envío de unos USD 8. Con los precios actuales queda un margen de USD 22–27.
- En EE. UU. gana Gelato; el enrutador elige solo, pedido por pedido.
- **Tamaño por imprenta:** la especificación de archivos (`fileSpec`) incluye el tamaño al corte. La tripa y la tapa se maquetan al tamaño de la imprenta elegida al pagar. Las ilustraciones 3:4 se recortan apenas a los costados.
- **Archivos:** tapa y tripa en dos PDF, con el MD5 de cada uno (Cloudprinter verifica la descarga). Lomo con su fórmula: gramaje × volumen × páginas/2 ÷ 1000 + 2 × grosor de tapa (papel de 200 g mate).
- **Pedido:**
  - `orders/add` con la cotización elegida y la referencia = nuestro pedido;
  - idempotente: antes consulta `orders/info`.
- **Señales (CloudSignal):** cada una trae la clave del webhook (`CLOUDPRINTER_WEBHOOK_KEY`, configurada en su panel), que se compara.
  - Producción → `in_production`; despacho → `shipped` (con seguimiento); entrega → `delivered`; cancelación → `cancelled`.
  - Error sin demora → falla (revisión manual); error con demora → atraso, se ignora.
- **Matriz:** Cloudprinter en México y EE. UU., tapa blanda y dura, de 28 a 200 páginas.
- **Pendiente:**
  - revistas abrochadas (`magazine_sas_us_letter_p_fc`, desde 8 páginas en múltiplos de 4) para los libritos impresos de Eventos: el formato exacto de la tapa se confirma con un pedido de sandbox;
  - la muestra física.

## 081 · Profesionales: cuenta Pro, proyectos por alias y descuento por recurrencia

- **Fecha:** 2026-10-28 · Fase 12c.
- **Cuenta Pro:** `users.accountType` (`family` por defecto) y un perfil mínimo (profesión de una lista con "otra", espacio opcional y país).
  - La escribe solo la API (`POST /v1/me/professional`); las reglas no dejan que el cliente la cambie.
  - No cambia el rol (`customer`): ni custom claims ni admin.
  - Se activa al entrar al creador por la línea Profesionales, después de iniciar sesión. Sin cuenta Pro no se crea el primer borrador de esa línea.
- **Precio:** `price.proAmountMinor` (precio Pro base, separado del de Familias) y el descuento por compras elegibles en 90 días (`proDiscounts/global`: 5 → 10 %, 10 → 15 %, 20 → 20 %; tope en impreso 15 %).
  - **Compras elegibles:** pedidos pagados en adelante (incluye `qa_failed`), sin reembolsados, cancelados ni pendientes; cada pedido cuenta una vez y se cuentan en el servidor.
  - Un solo descuento: el mayor entre cupón, promoción y Pro. Queda en el snapshot del pedido; los anteriores no cambian.
  - Un reembolso posterior baja el escalón para las compras siguientes.
  - Una cuenta Familia no accede al precio Pro aunque lo pida en la petición (test).
- **Proyectos por niño:** cada libro es un proyecto; el niño se identifica con un **alias** (`children.alias`, opcional) y el nombre es el que va en el cuento. No se pide el apellido.
  - "Mi cuenta" Pro: descuento vigente y próximo escalón, proyectos agrupados por niño, "Continuar" y **"Repetir configuración"** (historia, extensión, densidad, nivel y estilo a un borrador nuevo, sin datos ni fotos del niño).
  - El alias no va a analítica ni a logs.
- **Fotos de niños que no son propios:** antes de subir, el profesional declara la autorización de la madre, el padre o el tutor (`consents` tipo `guardian_authorization`, versión `guardian-authorization-v1`, con fecha, IP y navegador).
  - La API rechaza la subida de una cuenta Pro sin esa declaración.
  - El borrador de Profesionales arranca en modo sin foto (avatar).
  - El texto lo revisa un abogado antes del lanzamiento.
- **Objetivo educativo:** se elige entre los temas de las colecciones de la historia (`book.goal`). En el servidor solo entra al prompt si es uno de esos temas (nunca texto libre). Guía la historia sin indicaciones terapéuticas ni diagnósticos.
- **Aviso:** "material educativo, no reemplaza una intervención profesional o clínica" en el creador (paso del objetivo) y al cierre del PDF de los libros de Profesionales.
- **Pendiente:**
  - modo "texto propio ilustrado por StoryNido";
  - tabla de descuentos y precio Pro editables en el admin (fase 14);
  - revisión legal del texto de autorización.

## 082 · Admin, etapa 1: acceso con 2FA, auditoría transversal e interruptor del sitio

- **Fecha:** 2026-10-28 · Fase 14 (etapa 1 de 4).
- **Acceso:** solo `admin` y `superadmin`, con **verificación en dos pasos obligatoria** (TOTP de Identity Platform: Google Authenticator, 1Password, Authy).
  - Ingreso con Google. El enlace mágico no admite segundo factor en Firebase, así que el admin no lo usa.
  - Un admin sin factor registrado ve el alta (QR o clave); al confirmarlo vuelve a entrar con el código.
  - La API lo hace cumplir en todas las rutas `admin`/`superadmin`: el token tiene que traer `firebase.sign_in_second_factor` (error `mfa_required`). Por defecto se exige fuera de local (`ADMIN_MFA_REQUIRED`).
  - **Requisito:** pasar el proyecto a Identity Platform y activar TOTP. Es un cambio que no se puede deshacer; sin costo hasta 50.000 usuarios activos por mes (TOTP no cobra por uso).
- **Auditoría:** toda escritura del admin pasa por `auditedWrite`, que guarda el cambio y su entrada de `auditLog` (quién, qué, cuándo, antes y después) en el mismo lote. Pantalla de auditoría con filtro por entidad y paginado.
- **Interruptor del sitio:** `PUT /v1/admin/site-config` (admin) escribe `siteConfig/global`.
  - La API lo escucha en vivo; la web lo revalida cada 15 s, sin redeploy.
  - "Solo vista previa" muestra un aviso arriba de la web y bloquea las compras.
- **Panel:** navegación lateral con búsqueda, modo claro/oscuro (guardado en el navegador), Resumen (modo del sitio y gasto de IA de hoy), Sitio, IA (solo el superadmin edita) y Auditoría.
- **Siguientes etapas:**
  - 2: países, precios (Familias, Pro y Eventos), cupones, promociones y descuentos Pro;
  - 3: historias, colecciones, estilos, enseñanzas, opciones editoriales, contenido y prueba de prompts;
  - 4: dashboard con agregados y catálogo de modelos de IA (`aiModels`) con sus reglas.

## 083 · Admin, etapa 2: configuración del negocio (países, precios, cupones, promociones, Eventos y Pro)

- **Fecha:** 2026-10-28 · Fase 14 (etapa 2 de 4).
- **Un solo mecanismo:** `ADMIN_CONFIG` (shared) dice, por tipo, la colección, el esquema de entrada y el id del documento.
  - Rutas: `GET /v1/admin/config/:tipo` y `PUT /v1/admin/config/:tipo/:id`.
  - El servidor valida con el esquema, exige el id natural (`MX_digital`, `MX`, el código del cupón) y pone `updatedAt` y `createdAt`.
  - Nunca pisa los usos de un cupón.
  - Todo queda en la auditoría con antes y después.
- **Tipos:** países (activación, formatos, moneda, impuesto, envío e idioma), precios (Familias, Pro base y ajuste por extensión), cupones, promociones (con inicio y fin; el fin tiene que ser posterior), precios de Eventos por país y descuento Pro (ventana, escalones y tope en impresos).
- **Panel:** un editor genérico (tabla + formulario armado con la descripción de los campos).
  - Los montos se editan en la unidad de la moneda y se guardan en centavos.
  - "Nuevo" no pisa un documento existente: se edita desde la tabla.
- **Propagación:** la API toma los cambios en menos de un minuto (cache del catálogo); las páginas públicas, en hasta 5 minutos (revalidación de Next).
- **Probado en local con los emuladores:** ingreso, alta de precio, descuento Pro, cambio de modo del sitio, auditoría, búsqueda y modo oscuro.

## 084 · Admin en staging sin 2FA hasta pasar a Identity Platform

- **Fecha:** 2026-10-28 · Decisión de Sebastián: el paso a Identity Platform (sin vuelta atrás) queda para cuando preparemos producción.
- **Staging:** `ADMIN_MFA_REQUIRED=false` en la API (Terraform: `admin_mfa_required`) y `NEXT_PUBLIC_ADMIN_MFA_REQUIRED=false` en el admin. El acceso queda protegido por el rol y la cuenta de Google.
- **Producción:** sigue exigiendo 2FA por defecto. Antes de lanzar hay que pasar a Identity Platform y activar TOTP (criterio de aceptación de la fase 14).
- **Backend `admin`** en App Hosting (entorno `staging`), en https://admin--storynido-staging.us-central1.hosted.app.
  - Dominio autorizado en Auth y agregado al CORS de la API.
  - `admin_url` apunta al panel (enlace de las alertas por mail).

## 085 · Admin, etapa 3: catálogo editorial, contenido y prueba de prompts

- **Fecha:** 2026-10-28 · Fase 14 (etapa 3 de 4).
- **Mismo mecanismo que la etapa 2** (`ADMIN_CONFIG`), con seis tipos más:
  - historias: edades, textos por idioma, prompts de texto e imagen, páginas de muestra, líneas, colecciones y opciones editoriales admitidas, sin duplicar plantillas;
  - colecciones, con su línea y sus temas u objetivos;
  - estilos de ilustración y enseñanzas (con su guía para la IA y la marca de tema sensible);
  - opciones editoriales (`editorialConfig/global`);
  - contenido (legales, preguntas frecuentes y banner por idioma, en Markdown, con vista previa y quién lo cambió).
- **Validación en el servidor:** edades al revés, slugs, ids naturales (`faq_es`) y la configuración editorial completa. Nada inválido llega a Firestore.
- **Probar prompt:** arma el prompt de texto y el de una ilustración con datos de ejemplo (Martina, 5 años), tal como le llegarían a la IA, incluso antes de guardar. No llama a la IA: no tiene costo.
- **Editor:** campos por idioma (es, en, pt), texto largo, listas y JSON validado para las estructuras anidadas (extensiones, niveles, temas).
- **Pendiente (etapa 4):** dashboard con agregados precalculados y catálogo de modelos de IA (`aiModels`) con sus reglas de política de datos.

## 086 · Lulu: tercera imprenta para EE. UU., con páginas para dibujar hasta el mínimo

- **Fecha:** 2026-10-28 · Pedido de Sebastián (opciones A y B).
- **Producto:** US Letter a color estándar, papel estucado de 80 lb:
  - tapa blanda: `0850X1100FCSTDPB080CW444GXX`;
  - tapa dura: `0850X1100FCSTDCW080CW444GXX`.
- **Cotización real (sandbox, 28 páginas, Austin, TX, con impuesto):** tapa blanda USD 11,52 (5,83 + envío 5,69); tapa dura USD 20,81. Le gana a Gelato (16,85 y 19,82) y a Cloudprinter (17,54 y 36,62) en tapa blanda.
- **Mínimo de páginas:** tapa blanda de 32 a 800; tapa dura desde 24. La imprenta declara `minInteriorPages` en su especificación de archivos y el maquetador agrega páginas **"Mis dibujos"** antes del cierre (siempre pares). Así cualquier libro de 28 o más páginas puede ir a Lulu.
- **Archivos:** tapa y tripa por separado (las descarga de una URL), con sangrado de 1/8" (3,175 mm, nuevo campo `bleedMm`). La tapa usa las medidas de su API `cover-dimensions` (lomo y vuelta incluidos).
- **Envío:** el más barato entre MAIL y PRIORITY_MAIL (no hay GROUND a EE. UU. para estos libros).
- **Solo EE. UU.:** México y Latinoamérica piden el documento fiscal del destinatario; si no hay envío posible, el error no es reintentable y el enrutador elige otra imprenta.
- **Pedido:** idempotente por nuestro pedido (`external_id`). Exige teléfono del destinatario.
- **Avisos:** `PRINT_JOB_STATUS_CHANGED`. No se cree lo que llega: se consulta el trabajo con nuestras credenciales (producción → `in_production`, despacho con seguimiento → `shipped`, rechazo → `failed`, cancelación → `cancelled`).
- **Ambientes:** fuera de producción va siempre al sandbox (no imprime ni cobra; `LULU_SANDBOX`). Las claves de producción solo crean pedidos en producción.
- **Staging, en dos pasos:**
  1. Terraform crea los secretos `lulu-client-key` y `lulu-client-secret` (vacíos).
  2. Sebastián carga los valores del sandbox; recién entonces se suma `lulu` a `print_providers` (Cloud Run no arranca con un secreto sin versión).
- **Pendiente:** registrar el webhook en Lulu y hacer una prueba de punta a punta en el sandbox (confirmar si pide un medio de pago de prueba).

## 087 · Admin, etapa 4: dashboard con agregados y catálogo de modelos de IA

- **Fecha:** 2026-10-28 · Cierra la fase 14 (falta la verificación en dos pasos de staging; ver 084).
- **Dashboard:** ventas de hoy, de 7 días y del período; ticket promedio; conversión de muestra a compra; costo de IA (muestras no compradas incluidas); impresión y envío; margen neto estimado; ingresos por país y por moneda; barras por día con tooltip y vista de tabla.
  - **Agregados:** `metricsDaily/{día}`. Un día cerrado se calcula una vez y se guarda; no se recalcula. Hoy se calcula en vivo. Cada cálculo lee solo los pedidos de un día, así que escala.
  - **Ventas:** pedidos pagados y no reembolsados ni cancelados (la misma lista que el descuento Pro, `REVENUE_ORDER_STATUSES`).
  - **Margen estimado:** ingresos sin impuestos − IA − impresión y envío. No incluye comisiones de pago (proveedor por definir).
  - **Tipo de cambio:** `fxRates/{día}` desde open.er-api.com (ExchangeRate-API, acceso abierto con atribución), una consulta por día. Si falla, se usa la última cotización guardada y el panel muestra de qué fecha es.
- **Catálogo de modelos (`aiModels`):** precio por millón de tokens, política de datos (entrena con los datos, revisión humana, regiones, contrato empresarial), ambientes permitidos, si puede recibir fotos de chicos y la última evaluación. Lo edita solo el superadmin.
- **Reglas que hace cumplir el sistema:**
  - al elegir un modelo en IA, tiene que estar en el catálogo (si el catálogo tiene modelos) y permitido en el ambiente;
  - en producción, nunca un modelo que entrena con los datos o tiene revisión humana;
  - si el modelo de imagen activo no puede recibir fotos de chicos, las muestras se crean solo sin foto;
  - el costo de cada llamada usa el precio del catálogo; si no tiene, el de lista; si no, el peor caso (USD 2 / 120 por millón).
- **Costo real:** por muestra y por libro (promedio, p50 y p95, según el modelo de imagen) y por modelo, desde `aiUsage`.
- **Semilla:** los cuatro modelos de Vertex en uso, con su precio de lista. Pendiente: confirmar la exención del monitoreo de abuso de Vertex (revisión humana) antes de producción.
- **Gráficos:** una serie con el color de la marca, validado contra la superficie clara (`#79518c`) y la oscura (`#a77bd0`).

## 088 · Admin, operaciones (fase 15)

- **Fecha:** 2026-10-28.
- **Pedidos:**
  - búsqueda por número o email y filtros (estado, país, canal, formato, fechas). En Firestore va un filtro de igualdad con su índice por fecha; el resto se filtra en memoria sobre 200 pedidos;
  - detalle con montos, descuento, imprenta y cotizaciones, seguimiento, pipeline (duración, intentos, errores y costo por paso), códigos de QA, y costos y margen en USD;
  - acciones con confirmación y auditoría: aprobar, reintentar desde un paso, regenerar, reenviar el mail del estado, cancelar en la imprenta y reembolsar con motivo.
- **Revisión manual:**
  - la cola son los pedidos `qa_failed`, con el paso y los códigos de QA;
  - **aprobar** solo si falló el control de calidad. Guarda `pipeline.humanApproval` (generación y quién) y pide el reintento desde `quality_check`; el worker acepta las ilustraciones tal como están (código `human_approved`) y sigue a maqueta y entrega sin más IA. Probado de punta a punta con mocks;
  - las ilustraciones muestran al chico: el panel las da solo para pedidos en revisión, detrás de un botón, con enlaces de 15 minutos.
- **Clientes:**
  - lista y detalle con compras, gasto por moneda, nivel Pro y cantidad de perfiles de chicos (nunca sus datos);
  - borrado a pedido de fotos, perfiles y borradores. Se conservan la cuenta y los pedidos (facturación). La constancia queda en `privacyRequests` y en la auditoría, y el cliente recibe un mail.
- **Usuarios del panel:** solo el superadmin da de alta, baja o cambia roles. Nadie se cambia a sí mismo, siempre queda un superadmin, y el cambio cierra las sesiones de esa persona (`revokeRefreshTokens`).
- **Auditoría:** filtros por entidad, por quién hizo el cambio y desde una fecha.
- **Integraciones:** estado y "Probar conexión", sin pedidos ni mails reales:
  - imprenta: cotiza a EE. UU.;
  - mails: verifica la clave y los dominios;
  - IA: una moderación mínima;
  - archivos: una lectura;
  - pagos: muestra el proveedor configurado (no hay un pago de prueba real hasta elegir proveedor).
- **Cotizaciones de Eventos:** cola con estado (nueva, contactada, cerrada) y nota interna, auditados.
- **Calidad y canales:**
  - las tasas del informe §10, cada una con numerador y denominador;
  - códigos de QA del período;
  - imprenta por proveedor, formato y país (pedidos, fallas en la entrega y cancelados);
  - ventas, ticket y clientes que repiten por canal;
  - formatos, extensiones y densidades más elegidos.
  - `story_edit_rate` usa el nuevo código `text_edited`; `support_case_rate` queda sin dato hasta tener soporte.
- **Índices nuevos:** `auditLog (actorEmail, at)`, `aiUsage (kind, at)` y `qaEvents.at` en grupo de colecciones.

## 089 · Observabilidad, seguridad y privacidad (fase 16)

- **Fecha:** 2026-10-28.
- **Trazas:** cada pedido tiene un ID de Cloud Trace derivado de su número (`orderTraceId`). El worker lo manda en `X-Cloud-Trace-Context` a Cloud Tasks (cada página) y a Workflows (cada paso), así Cloud Run agrupa el recorrido completo del pedido en una sola traza.
  - Se usa el rastreo nativo de Cloud Run en lugar del SDK de OpenTelemetry: da la misma traza de punta a punta sin sumar dependencias pesadas. OpenTelemetry queda como mejora si hace falta medir dentro de un request (spans internos).
- **Logs:** cada request lleva su traza (`logging.googleapis.com/trace`), y los del pipeline, el `orderId` y la traza del pedido. Los eventos tienen nombre (`event`):
  - `pipeline_step`, con su duración y costo;
  - `pipeline_failed` y `pipeline_stuck`;
  - `order_status`;
  - `ai_usage` y `ai_budget_alert`;
  - `webhook_rejected`.
- **Error Reporting:** los logs de error salen con `@type` ReportedErrorEvent, servicio, versión (`K_REVISION`) y la pila en `stack_trace`.
- **Cloud Monitoring (Terraform):**
  - **Métricas desde los logs:** pedidos por estado, duración de cada paso, llamadas y costo de IA, revisión manual, atascos, webhooks rechazados y errores por servicio.
  - **Tablero "operación".**
  - **Alertas por mail:** pedido en revisión manual, pipeline atascado (vigía cada 30 minutos: más de 2 horas generando), webhooks rechazados, presupuesto de IA cerca del límite, pico de uso de IA, errores en los servicios, además de las que ya había (API caída, 5xx y presupuesto de facturación al 50, 90 y 100 %).
- **Seguridad:**
  - **CSP y cabeceras** (HSTS, X-Frame-Options, nosniff, Referrer-Policy, COOP y Permissions-Policy) en la web y el admin. La CSP es de lista cerrada; `script-src` conserva `'unsafe-inline'` por las páginas estáticas de Next.
  - **App Check:** la web manda el token de App Check (reCAPTCHA Enterprise) si existe la clave del sitio. Pendiente: crear la clave y registrar la app en App Check (Terraform, con OK); después se exige también en staging.
  - **Dependencias:** `pnpm audit --prod --audit-level=high` en CI. Se actualizó zod a 4.6.7 y se fuerza `@grpc/grpc-js` ≥ 1.13.6 (dos vulnerabilidades altas).
  - **Reglas:** tests nuevos para las colecciones del panel (solo lectura de admin).
- **Privacidad:** `docs/PRIVACY.md` (qué datos, dónde, cuánto tiempo, encargados, bases legales y derechos). CMEK evaluado y no adoptado por ahora.

## 090 · E2E, rendimiento y accesibilidad (fase 17)

- **Fecha:** 2026-10-28.
- **E2E con Playwright** (`e2e/`), contra los emuladores, la API, el worker, la web y el admin locales, con IA, pagos, imprenta y mails simulados (sin costo):
  - **Páginas públicas:** home, landings de Familias, Eventos y Profesionales, catálogo y detalle de una historia, en es, en y pt, a 390 y 1440 px. Cada una sin scroll horizontal, con cero violaciones de axe (WCAG 2.2 AA) y con el botón que lleva a cada público a su creador.
  - **Compra completa (escritorio, México):** foto con consentimiento, muestra, cuenta con enlace mágico, edición y regeneración, checkout de tapa blanda con cupón, pago simulado, pipeline hasta la imprenta, entrega con seguimiento, opinión, recompra en digital sin IA, y borrado de datos y de la cuenta.
  - **Móvil sin foto (390 px):** rasgos elegidos (anteojos), libro para colorear Mini, "Mía" con tilde y la lámina con los rasgos.
  - **Admin:**
    - un cliente no entra;
    - el modo del sitio llega a la web en segundos;
    - reembolso con motivo y auditoría;
    - aprobar desde la cola de revisión.
    - El segundo factor se prueba en la API: con emuladores no hay TOTP.
- **CI:** `.github/workflows/e2e.yml` corre la suite completa en cada PR y en main (emuladores con `emulators:exec` y seed), y las páginas públicas contra staging después de cada deploy.
- **Lo que encontraron los E2E (corregido):**
  - el formulario de opinión había quedado dentro del botón de descarga del kit de Eventos: solo aparecía en kits, y dentro de un botón;
  - el pie tenía contraste 4,2:1 (ahora más de 4,5:1);
  - la lista del resumen del creador tenía una estructura inválida para lectores de pantalla;
  - el creador saltaba al cargar (CLS 0,58): ahora reserva la altura.
- **Lighthouse** (`e2e/perf/lighthouse.mjs`, páginas clave en móvil y escritorio, umbral 90):
  - staging, antes de estos arreglos: rendimiento 93–100, accesibilidad 96–97, buenas prácticas 96 y SEO 89. El SEO baja solo por el canonical, que apunta al dominio real cuando se mide en `hosted.app`;
  - el creador en móvil daba 77 por el salto de diseño ya corregido;
  - `is-crawlable` no se mide: local y staging son `noindex` a propósito.
- **Carga** (`e2e/perf/load.mjs`, autocannon, 50 conexiones, una instancia local):
  - catálogo de historias: unos 15.000 pedidos por segundo (p99 de 6 ms);
  - modo del sitio y colecciones: más de 44.000 pedidos por segundo;
  - el límite por IP (120 por minuto) frena a un mismo cliente, como corresponde;
  - miles de pedidos por día son menos de un pedido por segundo; lo que escala es el pipeline (Cloud Run hasta 3 instancias en staging, con Cloud Tasks por página).
- **Escenarios del informe (§7.4):** `docs/QA-SCENARIOS.md` relaciona cada uno con su prueba.
  - Los visuales (parecido, estabilidad, ropa), los regionales y los de tono los cubre el panel humano.
  - Falta el escenario 22 (fecha de regalo).

## 091 · Trazas en Cloud Trace y documentación de salida (fase 18)

- **Problema:** Cloud Run no guardaba ningún span. El proyecto no tenía el bucket `_Trace`, y Cloud Run no lo crea (Google: solo lo crean las escrituras a la API de Trace o de Telemetry).
- **Decisión:**
  - Terraform habilita la API de Observability y crea el bucket `_Trace` en `us` (30 días de retención).
  - La API y el worker mandan un span por cada request muestreado a la API v2 de Cloud Trace (`CloudTraceSink`, en lotes cada 5 s; si falla, se pierde y no frena el request).
  - El span usa como ID el de la cabecera, el mismo que llevan los logs. Así los pasos de un pedido, que llegan con la traza del pedido, quedan en una sola traza.
  - Sin OpenTelemetry: alcanza con un hook de Fastify, sin instrumentar módulos ESM. Si hace falta ver las llamadas a Firestore o a Vertex como tramos, se suma OpenTelemetry.
- **Costo:** los primeros 2,5 millones de spans por mes son gratis; staging queda en USD 0.
- **Documentación de salida:** `docs/RUNBOOK.md` (alertas, pedidos, vuelta atrás, modos del sitio, secretos) y `docs/LAUNCH.md` (lista de salida a producción, con quién hace cada cosa).
- **Copy:** los mensajes de error de la API que ve el público pasaron a "tú" (había voseo).

## 092 · Identity Platform con TOTP, App Check y webhook de Lulu

- **Fecha:** 2026-10-29. Sebastián pidió avanzar con la seguridad para producción; reemplaza la espera de DECISIONS 084.
- **Identity Platform (sin vuelta atrás):** Terraform (`google_identity_platform_config`) pasa el Auth de staging a Identity Platform y habilita TOTP como segundo factor.
  - Replica lo que estaba configurado a mano: enlace por mail, anónimo y los dominios autorizados, ahora versionados en `auth_authorized_domains`.
  - El proveedor Google sigue configurado en la consola.
  - Staging pasa a exigir 2FA en el admin (`admin_mfa_required = true` y `NEXT_PUBLIC_ADMIN_MFA_REQUIRED=true`).
- **App Check:** clave de reCAPTCHA Enterprise por ambiente (solo los dominios de la web) y su configuración de App Check en la app web.
  - La clave pública va en `apphosting*.yaml` (`NEXT_PUBLIC_RECAPTCHA_SITE_KEY`).
  - En staging, App Check no se exige, para no cortar el E2E contra staging; producción lo exige por defecto.
- **Costos:**
  - staging: USD 0;
  - Identity Platform: gratis hasta unos 50.000 usuarios activos por mes; hay que confirmar si los anónimos cuentan;
  - reCAPTCHA: 10.000 verificaciones gratis por mes.
- **Webhook de Lulu:** se registra por la API con `infra/scripts/lulu-webhook.sh` (Lulu no tiene pantalla). Sandbox registrado y aviso de prueba recibido (rechazado con 400, como corresponde).

## 093 · Sesiones anónimas abandonadas: se borran a los 30 días

- **Problema:** el creador funciona sin cuenta, con una sesión anónima. Si el adulto no crea la cuenta, el borrador y el perfil del chico (nombre, edad, gustos) quedaban guardados para siempre, sin que nadie pudiera borrarlos.
- **Decisión:** el job diario del worker (`AnonymousCleanup`) borra las sesiones anónimas sin actividad hace más de 30 días, junto con sus borradores, ilustraciones de muestra, perfiles de chicos y fotos.
  - Nunca toca una cuenta con mail o Google, ni una sesión usada en los últimos 30 días (en Auth o con algún libro reciente), ni a nadie con pedidos.
  - Solo "el usuario no existe" cuenta como borrado: cualquier otro error de Auth corta el job.
- **Identity Platform:** `autodelete_anonymous_users = true` borra las sesiones anónimas a los 30 días. Así no cuentan como usuarios activos en el precio. Lo que quede en Firestore lo borra el job.
- **Constancias:** los consentimientos se conservan (prueba legal); `PRIVACY.md` actualizado.

## 094 · Idioma y país por IP; el país sale del footer

- **Fecha:** 2026-10-29 · Pedido de Sebastián: "seremos globales".
- **Detección:**
  - App Hosting no manda el país, solo la IP (`x-fah-client-ip`); se probó con una ruta temporal.
  - El país se saca de la IP con la base gratuita de DB-IP ("IP to Country Lite", CC BY 4.0, unos 8 MB), que `scripts/fetch-geoip.mjs` baja al compilar la web.
  - La consulta corre en nuestro servidor: la IP no sale a terceros ni se guarda. Si la base falta, se usa el idioma del navegador.
- **Idioma:** sin idioma elegido, sale del país de la IP: español en los países hispanohablantes, portugués en los lusófonos e inglés en el resto (`localeForCountry`). Elegirlo en el footer o en la cuenta tiene prioridad (cookie `sn_locale`).
- **País:**
  - sale del footer;
  - se elige en "Mi cuenta → Preferencias", junto al idioma; queda en el perfil y en el dispositivo;
  - al iniciar sesión, el país y el idioma de la cuenta se aplican al dispositivo.
  - Mientras los países conocidos sean 7, uno fuera de la lista (por ejemplo, Argentina) muestra precios del país principal del idioma. Esto cambia con el envío cotizado por pedido.
- **Privacidad:** la política pública informa el uso de la IP y atribuye a DB-IP.

## 095 · El creador desde una línea arranca el cuento de esa línea

- **Problema:** desde "Crear para un evento", con una sesión anónima que tenía un borrador vacío de otra línea, se veía "Tus cuentos en proceso · Cuento sin nombre" en vez de arrancar.
- **Decisión:**
  - con `?line=`, solo se ofrecen los borradores de esa línea; si no hay, se crea uno y se entra directo;
  - un borrador vacío (sin nombre y en el primer paso) se reutiliza en vez de listarse;
  - en la lista, los borradores sin nombre dicen de qué línea son.

## 096 · Precio = costo + margen; envío cotizado con cada pedido; todos los países

- **Fecha:** 2026-10-29 · Decisión de Sebastián: "para Argentina y demás países, siempre activo; se busca la mejor oferta y se ofrece al cliente, si paga paga". Costo real más margen por producto (incluido el digital), con el tipo de margen elegido en el admin; por defecto, monto fijo.
- **Países:** los 249 de ISO 3166-1.
  - Los 7 con configuración propia mantienen su moneda e impuesto.
  - El resto se vende en dólares, sin impuesto propio, con todos los formatos activos.
  - El admin puede pisar cualquier país (moneda, impuesto, apagar formatos o el país).
  - Los nombres salen de `Intl.DisplayNames`.
- **Márgenes** (`productPricing/{digital|softcover|hardcover}`, en USD; admin → Precios y márgenes):
  - costo propio: IA, PDF y operación, USD 1 por defecto;
  - tipo de margen: fijo, porcentaje del costo, o porcentaje con mínimo;
  - ajuste por extensión;
  - descuento base Pro;
  - de fábrica, monto fijo: digital USD 18,99 de margen (19,99 en total), tapa blanda USD 27 y tapa dura USD 28.
- **Cálculo** (`quote`):
  - libro = costo propio + impresión + margen + extensión, en dólares;
  - se convierte con el tipo de cambio del día a la moneda del país del pedido y se redondea hacia arriba a un "precio lindo" (,99; en pesos chilenos, 900);
  - el envío se cobra al costo, sin margen, redondeado hacia arriba a la unidad.
  - Cupones, promociones, descuento Pro e impuestos funcionan igual que antes.
- **Impreso:**
  - **Sin dirección:** se estima con la imprenta habilitada más barata; el envío queda "se calcula con tu dirección" y no se puede pagar.
  - **Con la dirección completa:** se cotiza en vivo con todas las imprentas que pueden y gana la más barata. El envío en dólares es el total menos la impresión, igual para todas.
  - **País del pedido:** es el de la dirección, que se elige en el checkout entre todos los países; define la moneda.
  - **Aviso de importación:** fuera de los países configurados se avisa que puede haber impuestos de importación.
- **Imprentas para cualquier destino:** opciones de imprenta con país `*` para Gelato, Cloudprinter y Lulu (y la simulada fuera de producción). Si una no llega, o pide datos que no tenemos (Lulu pide el documento fiscal en Latinoamérica), su cotización falla y queda afuera. Las del país pisan a las globales.
- **Catálogo:** la oferta muestra el digital exacto y el impreso como "desde", con "el envío se calcula con tu dirección".
- **Tipo de cambio:** el de `fxRates` del día (open.er-api.com). En los emuladores, el seed carga uno fijo para no depender de internet.
- **Pendiente:**
  - el kit de Eventos sigue con precio por país (`eventPricing`) y en países sin configurar no se ofrece;
  - impuestos de bienes digitales en la UE y otros (IVA OSS), a revisar con el procesador de pagos y el contador;
  - países con sanciones o sin cobertura de pagos, a definir con el procesador.

## 097 · Todo en dólares; la moneda local, solo de referencia

- **Fecha:** 2026-10-29 · Decisión de Sebastián: "quiero todo en US$; la conversión a moneda local, al final".
- **Se cobra en USD en todos los países:**
  - precios;
  - pedidos (`priceSnapshot.currency`);
  - cupones fijos;
  - kit de Eventos: un precio en dólares para todo el mundo, guardado en `eventPricing/US`; un país solo usa el suyo si está en USD.
- **El "precio lindo"** (,99) es en dólares. El envío se cobra al costo, al centavo.
- **La moneda del país** (`countries.currency`) es solo informativa:
  - la oferta trae `local` (moneda y tipo de cambio del día);
  - la web muestra "Precios en dólares; tu banco hace la conversión. Referencia: 1 USD ≈ 18,5 MXN" y, en el resumen del checkout, "≈ MXN 1.234".
- **Impuestos:** siguen la configuración del país (por ejemplo, el IVA incluido en México), calculados sobre el monto en dólares.

## 098 · Dos márgenes: creación e impresión

- **Fecha:** 2026-10-29 · Decisión de Sebastián: el costo del digital cambia con las páginas, así que se separan dos márgenes.
- **Creación**, en todos los productos: costo de IA (costo por página × páginas interiores del libro) + margen de creación. El libro largo cuesta más solo; se eliminan los ajustes manuales por extensión.
- **Impresión**, solo impresos: lo que cobra la imprenta elegida + margen de impresión. El envío sigue al costo.
- **Tipo de margen:** cada uno es fijo, porcentaje o porcentaje con mínimo, por producto (Admin → Precios y márgenes).
- **De fábrica:**
  - IA: USD 0,15 por página;
  - creación: USD 17 fijo;
  - impresión: 30 %, con un mínimo de USD 8.
- **Ejemplos:**
  - digital Mini (12 páginas): 1,80 + 17 = USD 18,99;
  - digital Clásico (28 páginas): 4,20 + 17 = USD 21,99;
  - tapa blanda Clásico a EE. UU. con Lulu (USD 5,83): 21,20 + 5,83 + 8 = USD 35,99, más el envío.
- **Por qué el margen de creación es fijo por defecto:** un porcentaje sobre un costo tan chico (USD 1 a 6) daría precios sin relación con el valor, y bajarían si la IA se abarata. Sobre la imprenta el porcentaje sí sirve, porque su costo varía mucho por formato y destino.
- **Pendiente:** ajustar el costo por página con el costo real de IA por libro (Resumen → costo de IA) cuando haya pedidos reales.

## 099 · Repositorio público mientras no haya ventas; producción con mínimo 0 y ping

- **Fecha:** 2026-10-29 · Decisión de Sebastián.
- **Por qué público:** se agotaron los 2.000 minutos gratis de GitHub Actions de un repositorio privado, y en uno público son gratis. Vuelve a privado con las primeras ventas o visitas.
- **Revisión previa:**
  - no hay claves en todo el historial: gitleaks en cada push más una búsqueda de patrones;
  - queda visible: el código, los prompts, los documentos de estrategia (reseñas públicas parafraseadas, sin datos personales), la infraestructura y el mail de alertas.
- **Protecciones para el modo público:**
  - el deploy de staging corre solo después del CI de un push a `main` de este mismo repositorio, nunca por un pull request ni por una copia;
  - Workload Identity solo entrega credenciales a `refs/heads/main` y a tags `v*`.
- **Producción:**
  - la API arranca con mínimo 0 instancias, más un Cloud Scheduler que llama a `/health` cada 10 minutos (`api_keep_warm`): unos USD 0,10 por mes, contra USD 8 a 10 de una instancia siempre encendida;
  - con tráfico real se pasa a `min = 1`;
  - costo fijo estimado sin ventas: unos USD 3 a 5 por mes.

## 100 · Producción en etapas

- **Fecha:** 2026-10-29 · Proyecto `storynido-prod` creado con `infra/scripts/bootstrap.sh` (misma cuenta de facturación que staging; presupuesto de USD 100 por mes con avisos).
- **Etapa 1:** toda la infraestructura (165 recursos) con la imagen de ejemplo en Cloud Run y `print_providers = ["mock"]`, para que ningún servicio lea un secreto todavía sin valor.
- **Etapa 2:** con los secretos cargados (Gelato, Cloudprinter, Lulu, Resend, enlace de bajas), imprentas reales y `email_provider = "resend"`.
- **Etapa 3:** el código real (tag `v*`). Necesita el procesador de pagos o un modo "pagos desactivados", porque la API se niega a arrancar en producción con proveedores simulados.
- **Dominios:** `api_domain` queda vacío hasta verificar `storynido.com` en Google. Después: `api.storynido.com` en Cloud Run, y `storynido.com`, `www` y `admin.` en App Hosting.

## 101 · Cumpleaños por tema, hero de Eventos y mejoras de la muestra

- **Fecha:** 2026-10-29 · Pedido de Sebastián: ampliar los temas de cumpleaños (para ellos, para ellas, superhéroes, científicos, con buena tendencia).
- **Colecciones de cumpleaños:** Fiestas mágicas, Superhéroes y heroínas, Ciencia y espacio, Fantasía y reinos, Animales y aventuras, Campeones.
- **Historias:** las aventuras de Familias que mejor funcionan en una fiesta (superhéroe, espacio, dinosaurios, selva, fondo del mar, reino encantado y fútbol) se ofrecen también en Eventos, sin costo de IA. Cada tema muestra sus tapas con enlace para empezar con esa historia.
- **Pendiente (con costo, a confirmar):** historias nuevas con portada propia para temas que faltan (científica o inventor, piratas, detectives, princesas y caballeros).
- **Muestra sin ilustraciones:** en lugar de páginas vacías se muestra la ilustración de ejemplo de la historia y del estilo, rotulada "Ejemplo del estilo · en tu libro, el protagonista será {nombre}". Además, una barra fija recuerda el paso pendiente y el botón para aprobar al personaje dice qué se obtiene.
- **Hero de Eventos y de la home:** la foto del chico y el libro más grandes; en Eventos, con el retrato "Su foto" y la flecha hacia el libro.

## 102 · Una landing completa por público, menú simple y arreglos de la revisión externa

- **Fecha:** 2026-10-29 · Decisión de Sebastián: simplificar con una landing por persona; el menú las enlaza y cada una termina con su propio "Crear". Se sumó una revisión externa de UX, de la que se verificó cada hallazgo antes de actuar.
- **Estructura:**
  - `/` es la puerta de entrada: hero y "¿Para quién es?" con tres tarjetas;
  - `/familias`, `/eventos` y `/profesionales` son landings completas (hero, cómo funciona, ejemplos, preguntas y su propio "Crear");
  - la landing de Familias es la home anterior.
- **Menú:** tres enlaces directos (Para familias, Para cumpleaños, Para profesionales), sin desplegables. El botón de crear del encabezado lleva al creador del público donde estás; en la home baja a "¿Para quién es?".
- **Hero:** foto del protagonista grande, sobre el libro. Aclara que se atiende en todo el mundo y que el envío del impreso se calcula según el país.
- **Hallazgos de la revisión que eran reales:**
  - **Países:** Brasil, España, Colombia, Chile y Perú quedaron inactivos desde el seed ("fase 3") y la lista de países activos era `[MX, US]`. Un visitante de Argentina veía precios de México y uno de Brasil, "no enviamos". Ahora todos los países se venden y salen de la lista solo los que el admin apaga; el seed los activa.
  - **Kit de Eventos:** la landing decía que las piezas "se suman muy pronto" cuando el kit digital ya se vende. Ahora cada pieza dice "Disponible hoy · PDF listo para imprimir", y la impresión profesional en cantidad figura "Por cotización".
  - **Profesionales:** pedía la cuenta antes de mostrar nada. Ahora el botón principal lleva a ejemplos por necesidad ("Empieza por lo que necesitas"), con las tapas de cada historia enlazadas a su ficha, y la cuenta se pide al crear.
- **Pendiente:** unificar las clasificaciones del catálogo (aventura, recuerdos, valores, emociones) en historia, temática y mensaje educativo; filtros por edad y búsqueda en "Explorar historias"; historias nuevas para cumpleaños (con costo, a confirmar).

## 103 · Marca v3, pregunta después de la muestra, dirección de arte y reglas narrativas

- **Fecha:** 2026-10-29 · Decisión de Sebastián: aplicar el tablero de marca nuevo y empezar por los puntos P0 de la auditoría (`AUDITORIA-PRODUCTO.md`) que no cuestan nada.
- **Marca v3** (reemplaza la v2): crema `#FFF8F1`, botón durazno `#FFB6A7` con texto navy `#26324A`, salvia, lavanda y coral tinta `#A33F33` para acentos de texto. Quicksand para la interfaz y los títulos, Lora para leer y Caveat para frases manuscritas. Detalle en `BRAND.md`.
- **"¿Qué mejorarías?"** después de la muestra: no se parece, datos incorrectos, ilustración, historia u otro. Se guarda como evento de calidad (`feedback_*`) sin datos del chico, y el panel muestra la tasa de "no se parece".
- **Dirección de arte:** un bloque fijo al final de cada prompt de imagen, con la paleta de la historia, el criterio por edad, el encuadre y lo que hay que evitar. Se guarda en la muestra y se copia al pedido congelado, así el libro pagado se ilustra con la misma dirección que la muestra. Las muestras anteriores siguen sin ella (no cambian a mitad de camino).
- **Reglas narrativas** en el prompt de texto: el protagonista decide y resuelve, gancho en la primera página, desafío real, momento visual memorable y final para releer. Eventos: misión con 2 o 3 mini desafíos. Profesionales: un objetivo, secuencia realista, validar emociones y nada de promesas clínicas.
- **Prueba antes/después** (`pnpm eval:prompts`, USD 2,15 en staging, acuarela, protagonista inventado, una historia por público):
  - **Imágenes:** la versión nueva tiene más color y profundidad, y más acción por escena.
  - **Texto:** mejora sobre todo en cumpleaños, que pasa de buscar pistas en casa a una misión con mini desafíos y la fiesta como premio. En Familias, el gancho y las decisiones del protagonista quedan más claros.
  - **Lo que se corrigió después de la prueba:**
    - la portada citaba el título y la IA lo escribió dentro de la imagen; ahora la escena de portada no menciona el título;
    - la ropa cambiaba entre imágenes; ahora la dirección de arte lo prohíbe;
    - en Profesionales los nervios "desaparecían"; ahora el cuento nombra lo que siente y muestra qué lo ayuda.

    Se repitió el caso del dentista y salió bien.

  - **Sigue abierto:** los personajes secundarios (por ejemplo, la mamá) cambian entre páginas, porque no tienen lámina (auditoría §1, punto 11). Además, la IA a veces pone palabras sueltas en los objetos.
- **Siguiente:** regenerar las portadas del catálogo con la dirección nueva.

## 104 · Descubrimiento por público, foto y correcciones guiadas

- **Fecha:** 2026-10-29 · Puntos de la auditoría sin costo (`AUDITORIA-PRODUCTO.md`).
- **"¿Qué le encanta?"** en Familias: cuatro temáticas simples (espacio y ciencia, animales y dinosaurios, magia, héroes y deporte) que llevan al catálogo filtrado. Se resuelven con las etiquetas de cada historia.
- **Catálogo:** filtro por temática y búsqueda por texto (sin tildes ni mayúsculas), además de edad y colección.
- **Profesionales:** las colecciones se nombran por necesidad concreta ("Prepararse para algo nuevo: dentista, primer día de clases", "Manejar la frustración y no rendirse"…).
- **"Qué hacemos con la foto"** en las tres landings, y en las preguntas frecuentes "Pagas una sola vez" y "nunca se usa para entrenar IA".
- **Correcciones guiadas del personaje:** primero "¿Qué no se parece?" (pelo, piel, ojos, anteojos u otra cosa), y solo se muestran esos rasgos. Lo corregido queda fijo en todas las páginas.
- **Links por público:** desde Eventos y Profesionales, la ficha de una historia recuerda el público. "Crear" abre el creador de esa línea, "Volver" regresa a la landing y Eventos no muestra los precios de los libros, porque el kit tiene los suyos. Antes llevaba al creador y al catálogo de Familias.
- **Staging:** la web y el admin no se deployan con el push (App Hosting sin repositorio conectado). Se suben con `firebase deploy --only apphosting`; ver RUNBOOK.

## 105 · Objetivos propios por historia y país de envío editable

- **Fecha:** 2026-10-29 · Segunda auditoría externa (`AUDITORIA-PRODUCTO.md` §7).
- **Objetivos:** las historias con un propósito (dentista, primer día, letras, emociones, frustración) tienen objetivos propios (`stories.objectives`, editables en el admin). La ficha los muestra en vez de las enseñanzas generales y el creador de Profesionales los ofrece como objetivo, en vez de todos los temas de la colección. Sin objetivos, todo sigue como antes.
- **"Enviar a"** en la ficha: cambia el país de envío y de precios (cookie `sn_country`) sin cuenta. El idioma es independiente.
- **Catálogo:** si un filtro de edad deja menos de 3 historias, se avisa con honestidad.

## 106 · Login con Google desde el dominio propio, "Celebraciones" y extensiones en la ficha

- **Fecha:** 2026-10-29.
- **Login con Google:** Chrome y Safari bloquean el almacenamiento entre dominios, y con `authDomain` en `firebaseapp.com` la sesión no volvía al sitio. Ahora `authDomain` es el dominio del sitio (`NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`) y Next reenvía `/__/auth/*` a `<proyecto>.firebaseapp.com`.
  - **Requisitos:**
    - la URI `https://<dominio>/__/auth/handler` en el cliente OAuth;
    - `'self'` en el `frame-src` de la CSP, porque el iframe de login se sirve desde el propio dominio.
  - **Producción:** ver LAUNCH.
- **Menú:** "Para cumpleaños" pasa a "Para celebraciones" (es, en y pt), en el pie, la tarjeta de la home, la marca de la landing y el link de volver.
  - La ruta `/events` no cambia.
  - El contenido sigue hablando de cumpleaños, porque el kit pide la edad que cumple. Otras ocasiones (fin de año escolar, bautismos) se anuncian recién cuando el creador las soporte.
- **Ficha de historia:** "Elige la extensión" muestra cada extensión activa que admite la historia, con páginas, uso y formatos. No se muestra en la línea Eventos.
- **Verificación en dos pasos en el sitio:** las cuentas del equipo tienen TOTP (lo exige el admin), y Google devolvía `auth/multi-factor-auth-required` también en el sitio público. Ahora el panel de login pide el código de 6 dígitos, como el admin. Los clientes no tienen segundo factor, así que no lo ven.

## 107 · Tercera auditoría externa: enseñanzas por historia y promesas alineadas

- **Fecha:** 2026-10-29.
- **Enseñanzas sugeridas:** cada historia puede tener `suggestedLessons` (slugs, editables en el admin). La ficha muestra solo esas, en vez de todas las de la edad: el fútbol ya no ofrece "Cuidar la naturaleza". El creador las agrupa primero ("Encajan con esta historia") y el resto sigue disponible. Las historias con objetivos propios (Profesionales) no cambian.
- **"Si no te encanta, no lo pagas"** pasa a "Mira antes de comprar". Podía leerse como una garantía de satisfacción después de la compra, que la política de reembolsos no da para productos personalizados.
- **Profesionales:** el precio Pro y los descuentos se anuncian como futuros ("publicamos las condiciones cuando abramos las ventas"), no como una ventaja activa.
- **Ficha:** atajo "Hojear páginas de ejemplo" junto al título.
- **Ya resuelto antes de la auditoría:** objetivos propios del dentista, bloque de extensiones en todas las fichas y selector "Enviar a" (el país se detecta por IP; el revisor navegaba desde Brasil).
- **Pendiente, bloquea el lanzamiento:** razón social y domicilio del responsable en privacidad y términos.

## 108 · Precios a la vista y kit real en Celebraciones

- **Fecha:** 2026-10-29 · Puntos sin costo de las auditorías.
- **Landing de Celebraciones, "Tu kit incluye":** las piezas reales del kit (`KIT_PIECES`), con el precio del país (diseño con el mini cuento, más cada pieza) y el total del kit completo. Antes prometía un "mini libro para colorear" que no es una pieza del kit.
- **Fichas desde Celebraciones:** muestran el kit y sus precios, y el botón dice "Diseñar el kit con esta historia".
- **Home:** el botón principal es "Crear una vista previa gratis" (baja a "¿Para quién es?") y se suma "Explorar cuentos" (catálogo).
- **Creador y muestra:** cada extensión muestra el precio digital y, si se imprime, "impreso desde". La muestra terminada repite los precios antes de ir al pago. Es el mismo dato de la ficha; el monto final lo da el checkout. Eventos no los muestra, porque el kit tiene su precio.
- **Envíos:** "¿Llega a tu país?" con el selector de país: digital, impreso con su plazo, o que todavía no se vende.

## 109 · Historias 9–12, portadas nuevas, ejemplos por estilo y más ocasiones

- **Fecha:** 2026-10-29.
- **Para grandes lectores (9 a 12):** colección nueva con cuatro historias (misterio, ciencia, exploración y humor). Sin Mini ni libro para colorear, densidad media o alta y paleta `explorer` (azules de noche con luz de linterna). Portadas con la dirección de arte nueva (USD 0,27).
- **Portadas del catálogo:** las 14 anteriores, regeneradas con la dirección de arte nueva (paleta por historia, gouache digital, sin texto). Costo: USD 0,95.
- **Muestra:** cada estilo tiene un librito de ejemplo de 4 páginas, con el mismo chico y el mismo zorro (`public/styles/<estilo>/1-4.webp`). Las páginas sin ilustrar muestran una distinta cada una, en lugar de repetir la misma imagen. Costo: USD 1,36. El estilo Cartoon 3D no se ve 3D, ni en su muestra original ni en estas: hay que revisar su prompt.
- **Celebraciones:** el kit admite cumpleaños, bautismo, primera comunión y egreso o fin de año escolar (`event.type`).
  - Cada ocasión tiene su texto en el prompt del cuento y sus propias piezas: invitación, agradecimiento, etiquetas, actividades y licencia.
  - La edad que cumple solo se pide en el cumpleaños.
  - Lo religioso se trata con respeto y sin rituales ni doctrina.
- **CI:** estuvo fallando por formato (Prettier) desde el commit 9a1d8f8, y la API de staging no se deployaba. Ya está corregido.

## 110 · Auditoría UX del área logueada: Mis cuentos, login robusto y arreglos rápidos

- **Fecha:** 2026-10-29 · Auditoría "Auditoría UX StoryNido — áreas logueadas y flujos" (Claude Docs).
- **Panel Pro con claves sin traducir:** el namespace `Pro` no viajaba al navegador. Se agregó, y `client-namespaces.test.ts` falla si un componente de cliente usa un namespace que no está en `CLIENT_NAMESPACES`.
- **Mis cuentos** (`/mis-cuentos`) es la home de quien tiene sesión:
  - "Sigue donde lo dejaste" y los borradores, con la etiqueta de su línea y un filtro por línea si usó más de una;
  - el panel Pro, los pedidos y "¿Qué quieres crear?", con las tres líneas;
  - el menú del avatar lleva a Mis cuentos y a Ajustes; ya no hay links a `#drafts`.
- **Mi cuenta** queda solo para ajustes. El rol y la verificación de la API los ve solo el equipo, y el nombre se muestra solo si existe.
- **Login:**
  - después de entrar se vuelve a la página de origen (`?next=` o la ruta guardada); si no hay, a Mis cuentos;
  - en navegadores integrados (Instagram, Facebook, WhatsApp, TikTok…) o si el popup se bloquea, se entra por redirección (`signInWithRedirect`, con el `authDomain` propio). El panel completa la redirección, incluido el segundo factor.
- **Borradores:** entrar desde una ficha (`?story=`) reutiliza el borrador vacío de esa línea en lugar de crear otro. Ya se reutilizaba sin historia; los 3 del auditor eran uno por línea y se borraron de staging.
- **Creador:**
  - etiqueta de la línea arriba ("Kit para una celebración", "Proyecto profesional");
  - el error del nombre aparece junto al campo, que recibe el foco;
  - los ejemplos llevan "Ej.:";
  - Profesionales tiene su propio ejemplo de dedicatoria;
  - en Celebraciones, si no se elige la edad que cumple, se usa la del protagonista;
  - las etapas no alcanzadas se ven deshabilitadas.
- **Landings:**
  - "Nuevo proyecto profesional" con sesión iniciada;
  - "Precios en dólares (USD)" en el kit;
  - "inicias sesión con Google, Apple o tu correo".
- **Pendiente de esa auditoría:**
  - vista previa antes en el creador (fase 4, grande);
  - temáticas y colecciones clicables con preselección;
  - selector de país con búsqueda;
  - pasada mobile completa;
  - eventos `login_*` por navegador.

## 111 · Auditoría UX (ChatGPT): el creador nunca queda cargando

- **Fecha:** 2026-10-29 · `AUDITORIA_UX_STORYNIDO_STAGING.md`.
- **"Preparando tu cuento…" para siempre:** con un usuario nuevo, en staging, las tres entradas (`/crear`, `?line=events`, `?story=…`) abrían el creador bien. No se pudo reproducir la sesión del auditor, pero si fallaba leer o crear el borrador (red cortada, permisos, un perfil borrado), la pantalla esperaba sin fin. Ahora:
  - un perfil ilegible no traba la lista de borradores;
  - después de 20 s o ante un error, se muestra un aviso con "Reintentar", que recarga la página con una conexión nueva;
  - Mis cuentos avisa si no pudo cargar la lista.

  Lo cubre una prueba E2E que corta Firestore.

- **Sesión al cargar:** el encabezado muestra un lugar vacío mientras lee la sesión, en vez de "Iniciar sesión", que después cambiaba al avatar.
- **Catálogo:** con búsqueda o filtros, muestra cuántas historias quedaron. El estado vacío ya existía.
- **Ya resuelto en DECISIONS 110:** Mis cuentos, las claves Pro sin traducir y los links a `#drafts`.
- **Pedidos que "variaron entre cargas":** fue el borrado de los datos de prueba de la cuenta, hecho durante la auditoría.
- **País inicial Estados Unidos:** el país sale de la IP. El navegador del auditor no salía por Argentina. Se puede cambiar con "Enviar a" y en Mi cuenta.

## 112 · Ley 18.331, historial limpio y descuento por volumen para Profesionales

- **Fecha:** 2026-10-29.
- **Privacidad:** con el responsable en Uruguay, la política nombra la Ley 18.331 de Protección de Datos Personales entre las leyes que se respetan (es, en y pt). Publicado en staging.
- **Historial de git:** se sacaron de todos los commits los tres scripts temporales que se habían subido por error (`firebase/src/zz-*`, con el email y el uid de staging del dueño). Los ignora `.gitignore`.
- **Nuevo flujo de creación (plan aprobado):** Profesionales no tiene suscripción ni packs. El cierre muestra el precio con el descuento por volumen que ya existe y cuánto falta para el próximo nivel. Después del pago se sigue en la página del pedido (generación en vivo y descargas), con un acceso a Mis cuentos, que también muestra el pedido en vivo.

## 113 · Nuevo flujo de creación, PR 1: pasos por línea y paso guardado por nombre

- **Fecha:** 2026-10-29 · Plan del nuevo flujo aprobado (selector de línea, arranque propio, núcleo compartido, cierre propio).
- **`FLOWS`** (`apps/web/src/components/wizard/steps.ts`): los pasos de cada línea, en orden. Es una config declarativa con un solo asistente, y reemplaza a `hiddenSteps`.
- **`books.wizardStepKey`:** el paso alcanzado se guarda por nombre. Reordenar o quitar pasos no rompe borradores.
  - Los anteriores se migran solos al abrirse: el índice viejo (`wizardStep`) se traduce a su paso, y un paso que la línea ya no tiene cuenta como el anterior que sí está.
  - `wizardStep` se sigue escribiendo por compatibilidad.
  - El borrador nuevo no lo escribe al crearse (la regla de alta no cambia, así la web anterior sigue funcionando). Lo guarda al avanzar.
- **Reglas de Firestore:** `wizardStepKey` es editable y solo acepta pasos que existen.

## 114 · Nuevo flujo, PR 2: el borrador se crea al primer guardado

- **Fecha:** 2026-10-29.
- **`/crear`** abre el creador con un borrador en memoria (`unsavedDraft`): abrir la ruta ya no escribe nada en Firestore. En el primer guardado real (el paso del protagonista), `nav.ensureBook()` crea el documento y la URL pasa a `/crear/<id>`. Desde ahí sigue en vivo como antes. Se siguen reutilizando los borradores vacíos anteriores.
- **El catálogo del creador** se carga en el servidor también en `/crear` (`loadWizardCatalog`, compartido con `/crear/[id]`).
- **Esqueleto de carga** con la forma del asistente, en lugar del texto suelto "Preparando tu cuento…". El texto queda para lectores de pantalla.
- **Accesibilidad:** el atajo "Hojear páginas de ejemplo" de la ficha tiene un área táctil de 44 px.

## 115 · Nuevo flujo, PR 3: /nuevo y consentimiento de fotos vencido

- **Fecha:** 2026-10-30.
- **`/nuevo`** (`/new`, `/novo`): "¿Qué quieres crear?", con las tres líneas (`NewChoice`, compartido con Mis cuentos). No cuenta como paso.
  - `/crear` lo saltea si la línea se conoce: viene en la URL (`?line=`), viene de una landing en esta sesión, eligió una historia (Familia) o tiene borradores en una sola línea.
- **Encabezado:** fuera de una landing, "Crear mi cuento" lleva a `/nuevo`; en Familias, Celebraciones y Profesionales, al creador de esa línea.
- **Creador:** antes del primer guardado, "Cambiar" junto a la etiqueta de línea vuelve a `/nuevo`.
- **Fotos:** si el consentimiento guardado en la sesión ya no existe en el servidor (se borró o cambió de versión), la API responde 403. Antes la web mostraba "No pudimos subir la foto" para siempre; ahora vuelve a pedir el consentimiento. Pasó en staging después de borrar los datos de prueba de la cuenta.
- **Fotos de cuentas profesionales:** la API exigía la autorización del tutor a toda foto de una cuenta profesional, incluso en un cuento de Familia para su propio hijo, y respondía 403. La web solo la pide en los libros de Profesionales. Ahora la API la exige según la línea del libro (`book.channel === 'professionals'`).

## 116 · Nuevo flujo, PR 4 y 5: modo foco y arranque propio por línea

- **Fecha:** 2026-10-30.
- **Modo foco** (`HeaderSwitch`): en `/crear`, `/nuevo` y el pago, el encabezado solo tiene "← Guardar y salir" (a Mis cuentos), el logo y "Ayuda" (preguntas frecuentes, en otra pestaña). Sin links de marketing. La etapa, la línea y el guardado los muestra el creador.
- **Orden por línea** (`FLOWS`):
  - **Familia y Profesionales:** Aventura (historia y enseñanza u objetivo) → Protagonista (datos y recuerdos) → Su personaje (foto o rasgos, y estilo) → Muestra.
  - **Celebraciones:** Protagonista (ocasión, fecha, temática y una sola edad) → Aventura → Su personaje → Muestra.
  - Las etapas se muestran en el orden del flujo (`stagesFor`).
- **Migración:** un borrador anterior da por hecho todo lo que venía antes en el orden histórico y retoma en el primer paso del flujo nuevo que le falta.
- **Cualquier paso puede ser el primero:** todos los guardados pasan por `nav.ensureBook()`, que crea el borrador si todavía está en memoria.
- **Profesionales:** sin dedicatoria.

## 117 · Nuevo flujo, PR 6 a 9, y lámina del acompañante

- **Fecha:** 2026-10-30.
- **PR 6, protagonista reutilizable:** en un borrador sin protagonista, "¿Para quién es este cuento?" ofrece los perfiles del usuario. Elegir uno completa sus datos y copia al libro su aspecto del último cuento: los rasgos elegidos, o sus fotos si siguen válidas (se borran a los 30 días). La lámina se vuelve a aprobar en la muestra, porque cambia con el estilo y la historia.
- **PR 7, vista previa antes:** con el orden nuevo, la muestra llega justo después del personaje (lámina, y al aprobarla, portada y primeras páginas).
- **PR 8, cierre propio:** el pago, ya en modo foco, es el cierre de cada línea. Familia elige el formato y Celebraciones las piezas y copias del kit. Profesionales ve el descuento por volumen aplicado y cuánto le falta para el próximo nivel.
- **PR 9, después del pago:** se sigue en la página del pedido (generación en vivo y descargas), con "Ver en Mis cuentos", que también muestra el pedido en vivo.
- **Lámina del acompañante:** el planificador marca al personaje secundario que se repite (abuela, mascota) con un aspecto fijo en inglés. Al aprobar al protagonista se genera su lámina una vez (unos USD 0,07, solo si hay acompañante), y es la segunda referencia de la portada, las páginas, las regeneraciones y el libro completo (el worker la congela con el pedido). Se borra con el borrador o la cuenta, como el resto de la muestra.

## 118 · Preguntas frecuentes por tema y formulario de contacto

- **Fecha:** 2026-10-30.
- **Preguntas frecuentes:** agrupadas por tema ("## " en el Markdown): cómo funciona, fotos y privacidad, precios y envíos, Celebraciones y Profesionales. Se suman ver antes de pagar, protagonista reutilizable, sin fotos, borrar datos, cuánto cuesta, envíos por país, problemas con el libro (como dice la política de reembolsos), el kit y sus ocasiones, y Profesionales con descuento por volumen. Familias y la home las muestran igual.
- **Formulario de contacto** al final de la home (`#contact`). `POST /v1/contact`:
  - el mensaje queda en `contactMessages` y llega al equipo (`ADMIN_ALERT_EMAILS`) con la plantilla `contact_message`, y "Responder" contesta a quien escribió (`replyTo`);
  - nunca se manda nada a la dirección que carga la persona, así el formulario no sirve para spam;
  - un campo oculto descarta bots y hay un tope de 5 mensajes por conexión y por día (huella de la IP, sin guardar la IP).
- **El mail del equipo ya no está a la vista** en la home, Familias, el pie, envíos ni reembolsos: todo lleva al formulario. Queda en la política de privacidad y en los términos, donde la ley pide identificar al responsable con un medio de contacto.

## 119 · Preguntas frecuentes en su propia página

- **Fecha:** 2026-10-30.
- **`/preguntas-frecuentes`** (`/faq`, `/perguntas-frequentes`): todas las preguntas por tema y, al final, el formulario de contacto. Tiene los datos FAQPage para buscadores y está en el sitemap.
- **La home y Familias** muestran 4 destacadas (la primera de cada tema) y "Ver todas las preguntas". Así la landing no se alarga.
- **"Ayuda" del creador, el pie, "¿Otra duda?", envíos y reembolsos** llevan a esa página o a su formulario.

## 120 · Login en navegadores integrados, pasada en celular y temas que se pueden tocar

- **Fecha:** 2026-10-30.
- **Login en apps:** verificado en staging con los navegadores integrados de Instagram, Facebook y WhatsApp (user agent simulado): entran por redirección y llegan a Google sin error. Chrome sigue con el popup. La vuelta al sitio necesita una cuenta real.
- **Pasada en celular (390 px):** 13 páginas públicas sin scroll horizontal. Se corrigió:
  - **Ficha de historia:** abría desplazada hasta el visor, porque `scrollIntoView` de la miniatura movía toda la página. Ahora solo se desplaza la tira.
  - **Links de volver y del pie:** pasan a 44 px de área táctil.
  - **`/nuevo`:** el encabezado dice "Volver" en lugar de "Guardar y salir".
- **Temas y colecciones:**
  - cada tema de Celebraciones tiene "Diseñar el kit con este tema", que abre el creador con la temática de la fiesta cargada (`/crear?line=events&tema=…`);
  - cada colección de Profesionales tiene "Crear con esta colección", que abre el creador con su primera historia elegida.

## 121 · Selector de país, login medido por navegador y Cartoon 3D

- **Fecha:** 2026-10-30.
- **Selector de país** (`CountryOptions`), en "Enviar a", el pago, Mi cuenta y la activación Pro: arriba el país actual y los mercados principales (Argentina, México, Estados Unidos, España, Chile, Colombia, Uruguay, Perú y Brasil), después los 250 en orden alfabético. Es un select nativo: escribir salta al país.
- **Login por navegador:** en el login no corre Google Analytics, así que se cuenta en el servidor.
  - `POST /v1/events/login` suma contadores diarios (`loginMetrics/{día}`) por navegador (en apps o común), método (Google, Apple o enlace por mail), vía (popup, redirección o enlace) y etapa (empezó, entró o falló). No guarda datos de la persona.
  - El paso del segundo factor no cuenta como falla.
  - El panel del admin muestra "Login por navegador" con la tasa de éxito.
- **Cartoon 3D:** no se veía 3D porque la dirección de arte imponía "gouache pintado a mano con textura de papel" a todos los estilos y además pedía evitar "3D genérico brillante". Ahora la técnica sigue al estilo (`artDirection({ style })`): 3D de película animada para Cartoon 3D, lápices para Lápices de colores, tinta y gouache para Cuento clásico y gouache para el resto. Su `promptModifier` se reforzó (actualizado en staging). Las muestras del estilo se regeneran aparte.

## 122 · Idioma automático por IP que no se pisa solo

- **Fecha:** 2026-10-30.
- **Problema:** next-intl guardaba la cookie de idioma (`sn_locale`, un año) al visitar cualquier página con idioma en la URL. Bastaba abrir una vez un link en inglés para que `/` mandara siempre a inglés, sin mirar la IP.
- **Ahora:**
  - sin cookie automática (`localeCookie: false`);
  - solo se recuerda el idioma elegido a mano (`sn_lang`): en el pie, en Mi cuenta, el guardado en la cuenta o el aviso de idioma;
  - sin elección, `/` va al idioma del país de la IP (Argentina → español, Brasil → portugués, el resto → inglés) y, si no se sabe, al del navegador.
  - La cookie vieja `sn_locale` ya no se lee.
- **Aviso de idioma:** quien entra por un link en otro idioma que el de su país ve "Este sitio también está en español → Ver en español", escrito en el idioma sugerido. Elegir o cerrar queda recordado. No aparece en el creador ni en el pago.
- **Copy:** "We serve families worldwide" → "Available worldwide" (es: "Disponible en todo el mundo"), para que no se lea solo como un servicio para familias.

## 123 · Sin "Hojear un ejemplo" en las fichas

- **Fecha:** 2026-10-30.
- La sección "Hojear un ejemplo" de la ficha de cada historia se quita, con su atajo junto al título y su componente. Mostraba portada, dedicatoria, un fragmento y páginas vacías: parecía un libro de 4 páginas y terminaba la ficha sin una acción.
- La ficha termina en sus formatos y precios y en "Crear con esta historia". Los ejemplos ilustrados completos (libros de muestra por historia) pueden volver cuando existan.

## 124 · País de envío: detectado por IP en cada visita, elegido a mano si el usuario lo elige

- **Fecha:** 2026-10-30.
- **Problema:** el país detectado se guardaba en una cookie de un año. Si la primera visita lo detectaba mal (sin IP útil, o por el idioma del navegador), se quedaba fijo aunque después la IP dijera otro país: el auditor veía Estados Unidos desde Argentina.
- **Ahora, dos cookies:**
  - `sn_country`: el país detectado (IP, o idioma del navegador si no hay IP). Vive un día y el proxy lo vuelve a calcular; un valor viejo se corrige solo.
  - `sn_country_choice`: el país elegido a mano ("Enviar a", Mi cuenta o el país guardado en la cuenta). Dura un año y manda sobre la IP.
- El servidor decide el país de la request con la elegida y, si no hay, con la IP de esa request (no con la cookie detectada).
- Quien había elegido un país con el selector anterior lo vuelve a elegir una vez.

## 124 · País detectado por IP que se corrige solo

- **Fecha:** 2026-10-30.
- **Problema:** el proxy guardaba el país detectado en `sn_country` por un año. Un país mal detectado (VPN, viaje, IP vieja) quedaba pegado y se confundía con una elección del visitante.
- **Ahora, dos cookies:**
  - `sn_country`: país detectado por la IP; dura un día y el proxy lo recalcula (solo la reescribe si cambió);
  - `sn_country_choice`: país elegido a mano ("Enviar a", Mi cuenta o el guardado en la cuenta); dura un año y manda sobre la IP.
- Con país elegido el proxy no detecta nada. Sin elección, `preferredCountry` usa la IP de la request.
- El aviso de idioma mira primero la elección y después el país detectado.
- Los E2E que fijaban el país con `sn_country` usan `sn_country_choice`.

## 125 · Hero de la home: textos nuevos, mismo look ilustrado

- **Fecha:** 2026-10-30.
- Se mantiene el hero ilustrado (libro abierto, "Su foto" ilustrada y flecha a mano; nunca una foto real). Se adoptan del brief de heroes solo los textos: "De su foto a su libro", el párrafo nuevo, "Crear vista previa gratis" y "Ver historias". Claves nuevas solo de la home (`homeKicker`, `homeLead`, `homeCta`); las demás landings no cambian.
- La fila de confianza muestra "Digital desde {precio}" tomado de la configuración de precios del país (`offerHighlights`), no un número fijo. Por eso la home pasa a leer el país del visitante.
- No se copia "Envío a todo el mundo": el impreso solo se envía a los países habilitados. Se mantiene "Disponible en todo el mundo" (digital) y "El envío del impreso se calcula según tu país".
- El botón principal sigue llevando al selector de público (#audience), no directo al creador.
- Pendiente del brief: Familias (sin la leyenda "Foto real de Martina"), Celebraciones y Profesionales.

## 126 · Hero de Familias y botón de la home

- **Fecha:** 2026-10-30.
- **Familias:** mismo criterio que la home (DECISIONS 125): look ilustrado de antes, textos nuevos. "Su cara. Su nombre. Su aventura.", "Subes una foto y la convertimos en el personaje del cuento. Lo ves gratis antes de decidir.", botón "Ver su personaje gratis" y la nota "Usamos la foto solo para crear el personaje." (coincide con `PRIVACY.md`). La foto sigue rotulada "Su foto" (ilustrada): no se usa "Foto real de …", que sería falso porque el niño es inventado.
- **Home:** el botón principal baja al selector "¿Para quién es?", así que dice "Empezar mi cuento" y no promete la vista previa en ese clic; lo gratis queda en la fila de confianza.

## 127 · El logo vuelve al inicio de la home

- **Fecha:** 2026-10-30.
- **Problema:** desde la home, tras tocar el botón del hero la URL quedaba en `/es#audience`. El logo enlazaba a `/`, pero estando ya en la home Next conserva el scroll y no lo subía (medido en staging: quedaba a 168 px).
- **Ahora:** `LogoLink` (cliente). En la home saca el hash con `history.replaceState` y sube arriba; en cualquier otra página es un enlace normal a la home. Test E2E en `landings.spec.ts`.

## 128 · Hero de Celebraciones

- **Fecha:** 2026-10-30.
- Mismo criterio que la home y Familias: look ilustrado de antes, textos nuevos. "Toda la celebración, con un mismo protagonista" (no "el cumple": el público incluye bautismos, comuniones y egresos), botón "Armar mi kit" y, bajo el botón, el precio del kit completo del país (el que ya calcula la página, con "Precios en dólares").
- El párrafo nombra solo piezas que existen en el kit (invitación, mini cuento, stickers "y más"); "separadores" del brief no existe y no se promete.
- `LandingHero` suma `priceLine` opcional.
- La grilla de 4 tarjetas con fotos del brief no se hace: depende de imágenes que no existen y cambia el look.

## 129 · Hero de Profesionales

- **Fecha:** 2026-10-30.
- Mismo criterio que las otras landings: look ilustrado de antes, textos nuevos. Eyebrow "Para docentes y terapeutas", título "Un cuento para cada niño que acompañas", botón "Crear un proyecto" (con sesión: "Nuevo proyecto"; ya no aparece "Crear mi cuenta profesional") y enlace "Ver las colecciones".
- Se mantiene la lógica actual: primero los ejemplos (ancla a las colecciones) y la cuenta se pide recién al crear.
- El párrafo dice "nunca pedimos apellido ni datos clínicos" (coincide con `PRIVACY.md`) y no "no pedimos fotos": en Profesionales sí se pueden subir fotos con autorización del tutor.
- No se hace la tarjeta "Mis proyectos" con niños de ejemplo ni las fotos del brief (el look no cambia).
- **E2E:** `expectAccessible` espera a que la página tenga `<title>` antes de medir con axe; sin eso, bajo carga a veces medía antes de que llegara el metadata y daba un `document-title` falso.
- Con esto quedan hechos los 4 heroes del brief (DECISIONS 125 a 129). Las fotos de `05-prompt-imagenes.md` no se usan por ahora.

## 130 · Anclas sin historial roto y ficha de historias más simple

- **Fecha:** 2026-10-30.
- **Links de "¿Para quién es?" que no andaban:** el botón del hero era un `<a href="#audience">` nativo. Tras tocarlo y entrar a una landing, al volver atrás la URL decía `/es#audience` pero la página mostraba el contenido de Familias (Next no reconoce las entradas de historial creadas por un ancla nativa). `AnchorLink` baja con scroll sin crear entrada en el historial ni dejar el hash; se usa en la home, Profesionales, preguntas frecuentes y Mis cuentos. Test E2E del recorrido.
- **Ficha de la historia:** sin "Formatos y precios" ni "Enviar a" (precio y país se ven en el creador y el pago). En su lugar, una nota: "El costo de envío del libro impreso se calcula con tu dirección al pagar." Las extensiones pasan de tarjetas (parecían botones) a una lista de datos con los formatos tildados.
- **Botón de la ficha:** sin sesión dice "Inicia sesión para crear" (kit: "Inicia sesión para diseñar el kit"); con sesión, "Crear con esta historia".

## 131 · El E2E contra staging ya no manda mails reales

- **Fecha:** 2026-10-30.
- **Problema:** el job "E2E de humo contra staging" (`e2e.yml`) corre `landings.spec.ts` después de cada deploy, y el test de preguntas frecuentes enviaba el formulario de contacto. En staging eso manda un mail real por Resend a soporte ("Laura <laura@example.com>"): 2 mails (escritorio y móvil) por cada deploy, 24 acumulados.
- **Ahora:** el test solo envía el formulario con la API local (`E2E_START=1`, mails simulados). Contra staging verifica que el formulario exista y el botón esté habilitado, sin enviar. Regla: los tests que corren contra ambientes reales no escriben ni mandan nada.

## 132 · Formatos del pago, enseñanzas y hero de Profesionales

- **Fecha:** 2026-10-30.
- **Pago:** los formatos se agrupan en "Ebook · para leer en pantalla" (Ebook (PDF)) y "Libro físico · lo imprimimos y te lo enviamos" (tapa blanda y tapa dura), para que se entienda qué es digital y qué se imprime. Los precios y el "desde" no cambian.
- **Enseñanzas:** las aventuras de "Combínalo con cualquier aventura" van más chicas (`StoryCard` con `compact`, 5 por fila en escritorio) para que no le roben protagonismo al mensaje. Antes del pie hay un cierre con "Comenzar ahora", la misma acción que arriba.
- **Hero de Profesionales:** sin "Crear un proyecto"; queda solo "Ver las colecciones" (crear sigue en el cierre de la página).

## 133 · Sin "cuenta profesional", colores entre secciones y botón de Familias

- **Fecha:** 2026-10-30.
- **Sin "cuenta profesional" / "Cuenta Pro" en los textos:** una persona que trabaja con niños es un usuario más, con fin profesional, que puede pedir varios cuentos. Los textos pasan a "Crea tu cuenta", "Cuéntanos a qué te dedicas", "Tus proyectos" y "Descuentos por volumen", con el foco en descuentos por volumen y por pedidos recurrentes. **Solo es texto:** la lógica sigue igual (la activación por profesión y el descuento por recurrencia, con tope en impresos, siguen siendo del perfil Pro). Pendiente de decidir: que cualquier usuario acceda a los descuentos por volumen sin activar un perfil.
- **Home:** "Cómo funciona" sobre banda blanca y "Preguntas frecuentes" sobre menta suave, para alternar con el crema y la banda durazno de "¿Para quién es?".
- **Hero de Familias:** un solo botón, "Armar mi primer cuento"; se saca "Ver historias" (el catálogo está en el menú).
- **Cruce productos × imprentas:** `docs/PRODUCTOS-Y-IMPRENTAS.md`.

## 134 · Descuento por volumen para todos y kit de Celebraciones solo digital

- **Fecha:** 2026-10-30.
- **Descuento por volumen y recurrencia, de todas las cuentas.** Antes lo calculaba solo para quien activaba el perfil Pro. Ahora el checkout lo aplica a cualquier cuenta con sesión, contando sus compras elegibles en la ventana (5 compras 10 %, 10 compras 15 %, 20 compras 20 %; en impresos con tope de 15 %; un solo descuento, el mayor entre cupón, promoción y este).
- **Se mantiene** el descuento base del producto (`proPercentOff`), pero solo para quien tiene el perfil profesional: abrirlo a todos habría bajado el precio de Familias desde la primera compra. `quote()` recibe `pro.professional`; `ProService.context` ya no devuelve `null`.
- **Textos:** el resumen del pago dice "Descuento por volumen N %" (antes no tenía texto y mostraba "Pro N %" como etiqueta). `status` devuelve el descuento de cualquier cuenta.
- **Pendiente:** el descuento base y la activación del perfil (pantalla "Cuéntanos a qué te dedicas" al crear en Profesionales) siguen. Si se quieren eliminar, el precio de Profesionales pasa a ser el de todos.
- **Celebraciones: el kit es solo digital.** Se aclara en la landing (etiqueta "Digital · PDF listo para imprimir", "Kit digital completo", nota y preguntas frecuentes) y en el pago, donde un aviso fijo reemplaza el bloque "¿Las quieres impresas? / Pedir cotización". Se quita el ítem "Impresión profesional, por cotización". El endpoint `eventPrintQuote` queda en la API sin uso desde la web.

## 135 · Botón de acción en la garantía de la home

- **Fecha:** 2026-10-30.
- La tarjeta "Mira antes de comprar" (vista previa gratis y garantía) cierra con el botón "Empezar mi cuento", que baja a "¿Para quién es?" como el del hero. Los tests de la home apuntan al enlace del hero (`.first()`), porque ahora hay dos.

## 136 · Pasada de pendientes: formatos en la ficha, bandas en Familias y limpieza del concepto Pro

- **Fecha:** 2026-10-30.
- **Ficha de la historia:** las extensiones muestran "Ebook (PDF)" y "Libro físico: tapa blanda · tapa dura" (antes "Libro digital (PDF) / Tapa blanda / Tapa dura"). `Formats.digital` pasa a "Ebook (PDF)". Los nombres de formato guardados en la base (seed, `productPricing`) todavía dicen "Libro digital (PDF)": se ven en pedidos y mails, y se actualizan con un refresh del seed.
- **Familias:** mismas bandas de color que la home ("Cómo funciona" blanco, "Preguntas frecuentes" menta) y botón "Armar mi primer cuento" en la tarjeta de garantía.
- **Admin:** "Profesionales" pasa a "Descuentos por volumen" y desaparece "nivel Pro" de Clientes.
- **Logo:** sube de inmediato (`behavior: instant`) en vez de animar, para que no se corte si la página cambia de alto mientras baja. El test espera a que termine el scroll animado antes de volver (era una carrera del test).

## 137 · Productos verificados contra las imprentas

- **Fecha:** 2026-10-30.
- Se cotizó en las APIs reales de Gelato, Cloudprinter y Lulu (sandbox) cada formato, páginas y siete países; el detalle está en `docs/PRODUCTOS-Y-IMPRENTAS.md`. Los códigos de producto cotizan bien. Mini y Corto solo digitales es correcto (Gelato pide 28 páginas y Cloudprinter 24).
- En los 7 países probados hay al menos 2 imprentas para tapa blanda y tapa dura. Lulu falla para México, Argentina y Brasil porque pide el documento fiscal del destinatario.
- El PDF de impresión ya se arma por imprenta (tamaño, sangrado y relleno); la nota de "falta un PDF por imprenta" estaba desactualizada.
- Los textos de tamaño pasan de "21×28 cm" a "unos 21×28 cm": Lulu y Cloudprinter cortan US Letter (215,9×279,4 mm).
- **Posible producto nuevo:** cuento grapado de 8 a 24 páginas (cotiza en Gelato; 12 páginas 14,8×14,8 cm a USD 1,71 c/u en 30 ejemplares) para imprimir Mini y Corto y el souvenir. Pendiente de decidir.

## 138 · Países verificados por imprenta y cuento grapado

- **Fecha:** 2026-10-30.
- **Países verificados (riesgo "ofrecer impreso donde no entregamos").** El seed ya no crea la opción comodín `*` para Gelato, Cloudprinter y Lulu: cada imprenta tiene su lista de países con la cotización real del 2026-10-30 (costo de producción y plazo, 32 páginas). Gelato y Cloudprinter: EE. UU., México, Argentina, Uruguay, Brasil, España y Suiza (Cloudprinter no cotiza tapa dura a España). Lulu: EE. UU., Uruguay, España y Suiza; no México, Argentina ni Brasil, que piden documento fiscal. En un país fuera de la lista el libro queda solo digital hasta verificarlo. Solo la imprenta simulada (fuera de producción) conserva `*`. Los costos de Lulu pasan a los reales (USD 5,59 / 14,94 en EE. UU.).
- **`seed:cloud --refresh-print`** reescribe la matriz de imprentas (y borra las opciones que ya no existen) y deja los libros Mini y Corto con cuento grapado. Pisa lo editado en el admin sobre `printOptions` (desde DECISIONS 228, ya no: lo editado lleva `updatedBy` y el refresco lo respeta).
- **Entrega con comodín:** el worker buscaba las opciones de imprenta solo por el país exacto, así que una opción `*` nunca habilitaba el envío. Ahora busca la del país y la global (la del país pisa a la global de la misma imprenta).
- **Cuento grapado (`booklet`), nuevo formato impreso** para los libros que ningún fotolibro imprime (Mini y Corto). Solo Gelato: A5 vertical (148×210 mm), papel de 115 g y tapa de 250 g, un solo PDF con portada, páginas y contratapa (sin lomo), sangrado de 3 mm. Las páginas que cuenta la imprenta incluyen las tapas y cierran en múltiplo de 4 (8 a 24): Mini 12 → 16, Corto 16 → 20, con páginas para dibujar de relleno. Cotizado en los 7 países (producción USD 9,96 a 16 páginas; 10,30 a 20).
- **Qué cambia en el producto:** `booklet` en `BOOK_FORMATS` y `PRINT_FORMATS`; el país lo trae habilitado por defecto; precio de fábrica igual al de los demás (creación + impresión con margen mínimo de USD 8, editable en Precios); "Cuento grapado" en el admin de Países. El pago pide a la API los formatos que admite el libro (`availableFormats`) y solo muestra esos: un Mini ya no ofrece tapa blanda ni tapa dura (no se imprimen), y un Clásico no ofrece grapado. Cloudprinter y Lulu rechazan el grapado sin reintentar.
- **No incluido:** cantidad de ejemplares (souvenir). El precio actual cobra la creación por cada ejemplar; antes de abrir cantidad hay que cobrar la creación una vez y las copias al costo de imprenta por volumen (Gelato: 16 páginas, 30 ejemplares, USD 2,04 c/u de producción). Tampoco las tarjetas impresas: cotizan bien (A6, 30 unidades, producción USD 21,81 más envío de USD 6,65 a 20,56 a los 7 países; EE. UU. usa otro producto), pero el kit de Celebraciones es digital y necesita un pedido de impresión propio con su archivo A6.
- **Pendiente antes de vender en producción:** muestra física del grapado (`qaSamplePassed` queda en falso en producción) y confirmar con un pedido borrador de Gelato que acepta el PDF.

## 139 · Documento fiscal, confirmación de domicilio y ejemplares del cuento grapado

- **Fecha:** 2026-10-30.
- **Documento fiscal del destinatario (`address.taxId`).** Campo opcional de la dirección, visible solo si el envío es a México (RFC o CURP), Argentina (CUIT, CUIL o DNI) o Brasil (CPF). Se valida solo el formato (5 a 20 letras, números, punto, guion o barra). Va a Lulu como `recipient_tax_id`; con él Lulu cotiza y suma una tercera opción en esos países (producción USD 4,94 / 13,76, envío unos USD 19,6, 8 a 16 días: más barato que el envío de USD 30 de Gelato). Sin él, la cotización de Lulu falla y gana otra imprenta, como antes. Gelato y Cloudprinter no lo usan.
- **Privacidad:** se guarda con la dirección del pedido y la política de privacidad (es, en, pt) lo menciona: se usa solo para el envío y la aduana. Es opcional para que nadie tenga que darlo para comprar.
- **Confirmación de domicilio:** con la dirección completa y antes de pagar un impreso, una casilla "Confirmo que el domicilio de entrega es correcto", con la dirección debajo. Si la dirección cambia, hay que confirmar de nuevo. "Pagar" queda deshabilitado hasta confirmar.
- **Ejemplares del cuento grapado:** selector de cantidad (1 a 200) solo para este formato. El precio cobra la **creación una vez** (componente `book`) y cada ejemplar extra paga solo su impresión (componente `copy`, "Ejemplar extra"), con el costo por volumen que cotiza Gelato (30 ejemplares: USD 2,04 c/u de producción más el margen de impresión). El descuento base de profesionales se aplica a ambos. El digital sigue cobrando por unidad.
- **Seed:** Lulu en México, Argentina y Brasil (con el documento fiscal).
- **Pendiente:** tarjetas impresas del kit de Celebraciones (invitación y agradecimiento, A6). Cotizan bien (DECISIONS 138) pero necesitan un pedido de impresión propio dentro del kit: precio por pieza y cantidad, dirección en el pago del kit, archivo A6 con sangrado y entrega a Gelato.

## 140 · Tarjetas impresas del kit de Celebraciones (pedido aparte)

- **Fecha:** 2026-10-30.
- **Pedido aparte, enlazado al kit.** El kit sigue siendo 100 % digital. Desde el pedido del kit terminado, "Imprimir tarjetas" abre `/checkout/{libro}?cards={pedido}`: se elige cuántas invitaciones y/o tarjetas de agradecimiento (10 a 200 por diseño), la dirección (con documento fiscal no, no hace falta) y su confirmación. Crea un pedido nuevo (`items` con formato `card`, `sourceOrderId` y `cards`) que reutiliza el diseño aprobado del kit sin volver a la IA, como una recompra.
- **Producto:** Gelato, tarjeta 5R vertical (127×178 mm) a color de los dos lados: papel de 350 g en todos los países y de 130 lb en EE. UU. (el adaptador elige según el país). El archivo es un PDF de 2 páginas (frente y dorso) con 3 mm de sangrado, armado con el mismo diseño de las piezas digitales, sin marcas de corte ni leyenda de licencia.
- **Cotización real (2 diseños × 30 copias):** producción USD 13,62 (unos 23 centavos por tarjeta); envío USD 17,54 a 29,32 (EE. UU. 22,78); en los 7 países verificados. 10 copias por diseño: producción USD 4,54.
- **Precio:** producción cotizada + margen de impresión una sola vez (el de "cuento grapado" en Precios, mínimo USD 8) + envío al costo. Componente `cards` ("Tarjetas impresas"). Solo Gelato, por país verificado, con la muestra física aprobada (`qaSamplePassed`).
- **Resolución:** la portada de un kit digital es de pantalla (1K): si no llega a 150 dpi en 5×7", la maquetación se frena para revisión.
- **Mails y estados:** el pedido usa el pipeline y los estados de un impreso; el mail de pago dice "tarjetas impresas". El pedido no ofrece descarga ni recompra.
- **Probado:** test de API con emuladores (cotización con dos imprentas simuladas, pieza que el kit no incluye, mínimo de copias y creación del pedido). **Pendiente:** muestra física de las tarjetas y un pedido borrador en Gelato que confirme que acepta el PDF de 2 páginas.

## 141 · Direcciones de ilustración y orden de Mis cuentos

- **Fecha:** 2026-10-30.
- **Documento "5 direcciones de ilustración"** (reducir la apariencia "generada por IA"). Se aplica así:
  - **Estilos nuevos** en el catálogo: Collage de papel, Minimalismo gráfico y Gouache editorial (sin imagen de muestra hasta tener las miniaturas; el admin los puede apagar). Con Lápices de colores (trazo visible, grano de papel, coloreado incompleto a propósito) son los tres de la prueba A/B que propone el documento: collage contra lápiz contra minimalismo.
  - **Estilos actuales retocados:** Cuento clásico pasa a "editorial narrativa clásica" (tinta y pintura opaca con textura moderada) y Lápices de colores a líneas imperfectas con coloreado incompleto. Acuarela y Cartoon 3D se mantienen.
  - **Reglas "no IA" en todos los prompts de imagen** (`artDirection`): rostros únicos y parecidos a la foto (ojos de tamaño natural, expresiones variadas, nunca sonrisas idénticas); trazo y textura con intención, no un filtro uniforme; sin destellos, halos, degradados cinematográficos ni luces mágicas; mismas proporciones, paleta y ropa entre páginas; en los estilos no 3D, piel con variación natural (nada de aerógrafo). El Cartoon 3D conserva su acabado y recibe las mismas reglas, salvo la de piel.
- **Pendiente:** probar los estilos nuevos con muestras reales (costo de IA: avisar antes), cargar las miniaturas y decidir el estilo de la prueba A/B; testear portada, doble página y miniatura móvil, como pide el documento. Las imágenes del PDF son pruebas conceptuales: conviene revisión de un ilustrador antes de fijar un estilo.
- **Mis cuentos:** "Mis pedidos" va debajo de "¿Qué te gustaría crear?" (antes arriba).

## 142 · Mis cuentos sin estado vacío y botón "Comenzar" en las tarjetas de crear

- **Fecha:** 2026-10-30.
- En Mis cuentos desaparecen el aviso "Todavía no has creado ningún cuento" (con sus botones) y el botón "Nuevo": quien no tiene borradores ve directamente "¿Qué te gustaría crear?". Se borran los textos que ya no se usan.
- Las tarjetas de Familias, Celebraciones y Profesionales (Mis cuentos y la página de nuevo cuento) llevan el botón "Comenzar" al pie (es: Comenzar, en: Get started, pt: Começar). La tarjeta entera sigue siendo el enlace.

## 143 · Tarjetas de extensión del creador más claras

- **Fecha:** 2026-10-30.
- Las tarjetas "Mini / Corto / Clásico / Gran aventura" ya no dicen "Solo digital" (Mini y Corto ahora se imprimen como cuento grapado). Cada una muestra dos etiquetas que no se parten: "Ebook" y, si se imprime, "Cuento grapado" (libros cortos) o "Libro físico" (largos).
- Las etiquetas se alinean abajo de todas las tarjetas (misma altura), el título y el texto tienen interlineado más ajustado y los precios van separados por una línea: "Ebook USD …" y "Impreso desde USD …".

## 144 · Botones de crear: sin sesión van al login y de ahí a Mis cuentos

- **Fecha:** 2026-10-30.
- Nuevo `AuthLink`: sin sesión, el botón lleva siempre al login y, una vez dentro, la persona cae en Mis cuentos (no en el formulario del cuento); con sesión sigue directo al creador con la enseñanza o historia elegida. Se aplica a los dos botones de Lecciones ("Empezar a crear…" sin sesión; "Crear un cuento con esta enseñanza" y "Comenzar ahora" con sesión), al de la ficha de cada historia ("Inicia sesión para crear" / "Inicia sesión para diseñar el kit") y al de Profesionales ("Crear un proyecto").
- Familias y la home no cambian: ahí la vista previa gratis se puede empezar sin cuenta.
- El test de las fichas de Celebraciones y Profesionales ahora comprueba que el botón lleva al login.

## 145 · "Empezar mi cuento" de la home también va al login

- **Fecha:** 2026-10-30.
- Los dos botones "Empezar mi cuento" de la home (el del hero y el de "Mira antes de comprar") usan `StartStoryLink`: sin sesión llevan al login y de ahí a Mis cuentos; con sesión bajan a "¿Para quién es?", como antes (DECISIONS 135 y 144).
- Los tests del logo y de "¿Para quién es?" ya no usan ese botón para bajar (ahora van al login): bajan con scroll directo. Nuevo test: sin sesión, el botón lleva al login.

## 146 · Familias y Celebraciones también van al login

- **Fecha:** 2026-10-30.
- Los botones de crear de Familias (el del inicio, el de "Mira antes de comprar" y el del cierre), el de Celebraciones y los "armar con este tema" de las colecciones usan `AuthLink`: sin sesión llevan al login y de ahí a Mis cuentos; con sesión siguen al creador (DECISIONS 144). Con esto ningún botón de crear manda a una persona sin cuenta directo al formulario.
- Los tests de las landings comprueban que el botón de Familias lleva al login.

## 147 · Tras el enlace mágico se cae en Mis cuentos

- **Fecha:** 2026-10-30.
- La pantalla de confirmación del enlace mágico (`/ingresar/confirmar`) llevaba a Cuenta cuando no había una ruta guardada; ahora lleva a Mis cuentos, igual que el resto de los métodos de ingreso. Con una ruta guardada (por ejemplo, el creador) sigue volviendo a ella.
- El test del tema de Celebraciones inicia sesión primero en la página de login y comprueba que cae en Mis cuentos.

## 148 · Navbar de la app para quien ya es cliente

- **Fecha:** 2026-10-31.
- **Dos navegaciones.** Sin sesión, el navbar de visitante de siempre (los tres públicos). Con sesión, el navbar de la app: el logo lleva a **Mis cuentos**, enlaces "Mis cuentos" (con la cantidad de pedidos en curso) y "Explorar", el botón **Crear** con las tres opciones adentro (cuento para mi hijo, kit de celebración, proyecto profesional) y el menú de la cuenta. Ya no aparecen Familias, Celebraciones y Profesionales, que son páginas que venden. En el celular, la navegación pasa a una **barra inferior** (Mis cuentos, Crear, Pedidos, Cuenta) que no aparece mientras se crea o se paga.
- **Sin parpadeo.** El navegador escribe la marca `sn_session=1` al entrar con una cuenta real y la borra al salir; el servidor la lee y pinta el navbar correcto de entrada. Si la marca cambia, `router.refresh()` vuelve a pedir el encabezado. Es solo una pista de interfaz: los datos siguen protegidos por la sesión de Firebase y la API. Cuenta como cookie necesaria (inicio de sesión) en la política de cookies.
- **Páginas con sesión.** La home y Familias no se bloquean ni se redirigen (SEO y enlaces compartidos): el botón principal pasa a "Continuar mi cuento" (si hay un borrador con datos) o "Crear otro cuento".
- **Pedidos en curso:** pagados y todavía sin llegar; un digital listo cuenta como terminado.

## 149 · Estudio de catálogo: etapas de edad, nombre en el título y reordenamiento

- **Fecha:** 2026-10-31.
- **Fuente:** el documento "StoryNido · Estudio de catálogo de historias" (árbol de decisiones: amor y regalo primero, etapas de edad, nombre en el título, un catálogo por línea). Esta decisión aplica su **primera etapa** (reordenar lo que ya existe, sin escribir historias nuevas).
- **Cuatro etapas de lectura** en lugar de rangos amplios: Bebés 0–3, Pequeños 3–6, Lectores 6–9 y Grandes lectores 9–12 (`AGE_STAGES`, `stageOf`: cada historia cae en la etapa que contiene el centro de su rango). El filtro de edad del catálogo usa esas etapas y la tarjeta dice "Ideal de 3 a 6 años" (antes "Para 2 a 10 años"). Rangos nuevos: espacio, dinosaurios, reino, mar y primer día 3–6; superhéroe 3–7; gol de campeón y abuelos 5–9; lunes al revés 6–10; faro 9–12; selva 0–3.
- **Nombre del niño en el título** (la promesa del producto): "[Nombre] y el valle de los dinosaurios" y las demás (en: "[Name] …", pt: "[Nome] …"). En el catálogo se ve la marca; al generar, `withChildName` pone el nombre real en el título que va al prompt de la IA.
- **Reordenamiento:** se pausan "El invento que se escapó" y "La expedición del mapa perdido" (se superponen con el misterio del faro); "Amigos de la selva" pasa a ser "Hola, animales: [Nombre] en la selva", para 0–3. Las cuatro educativas siguen con Profesionales como casa principal y Familias como secundaria, y el cumpleaños con Celebraciones (el primer canal de `channels` es la casa principal).
- **Pendiente del estudio** (decisiones y trabajo aparte): las historias nuevas (Te quiero siempre, Buenas noches, La gran carrera, Hermano mayor, La Navidad de [Nombre], temática de unicornios para Celebraciones), los tres catálogos con rutas propias (`/familias/historias`, `/eventos/tematicas`, `/profesionales/plantillas`), el filtro por ocasión y el cambio del texto de la historia de selva a rima y repetición. Las historias nuevas necesitan texto, portada y su costo de ilustración: se avisa antes.

## 150 · Estrategia de catálogo por persona (Familias, Celebraciones, Profesionales)

- **Fecha:** 2026-10-31.
- **Fuente:** el documento "StoryNido · Estrategia de catálogo por persona". Se mantiene el modelo de **pago por cuento con descuento por volumen: no hay suscripciones** (ni plan Pro, ni prueba de 14 días). "Probar gratis" significa la vista previa gratis que ya existe.
- **Casa principal:** cada catálogo muestra solo las historias cuya primera línea (`channels[0]`) es la suya; una historia en dos líneas se ve en la otra por el buscador general y las enseñanzas.
- **Tres catálogos con ruta propia:** `/familias/historias` (etapas de lectura), `/eventos/tematicas` (temáticas con su kit) y `/profesionales/plantillas` (colecciones por objetivo), con sus equivalentes en inglés y portugués. `/historias` queda como **buscador general**: muestra todas las líneas y cada tarjeta dice de cuál es la historia. Las páginas de público y la home enlazan a su catálogo; el sitemap suma los tres.
- **Historias nuevas, en borrador (inactivas):** "Te quiero siempre, [Nombre]", "Buenas noches, [Nombre]" (0–3, solo Mini y Corto), "[Nombre] y la gran carrera", "[Nombre], hermano mayor", "La Navidad de [Nombre]" y, solo para Celebraciones, "[Nombre] y el unicornio del arcoíris". Tienen texto en los tres idiomas y portada provisoria (sin IA). **Se encienden desde el admin cuando haya portada real:** la ilustración con IA cuesta y se aprueba antes. La Navidad tiene fecha: tiene que estar publicada antes de mediados de noviembre.
- **Celebraciones:** la edad se pide una sola vez (en un cumpleaños, "la edad que cumple"); el pedido terminado de un kit muestra la tarjeta del **cuento grande en tapa dura** del cumpleañero (venta cruzada que lleva a crearlo en Familias con el mismo personaje, sin subir fotos de nuevo); los textos del kit ya no dicen que no se imprime nada (hay tarjetas impresas y mini cuento impreso en cantidad).
- **Profesionales:** página con **precio a la vista y sin suscripción** ("Desde USD X cada cuento", escalones de descuento por volumen, vista previa gratis), dos preguntas nuevas (editar el texto y "¿hay suscripción?") y el botón del encabezado en esa página dice "Probar gratis".
- **Pendiente del documento:** paso propio de piezas dentro del asistente de Celebraciones, "pedí antes del…" según la fecha de la fiesta, kit de egreso para el grupo (una copia por alumno), invitación digital para WhatsApp, link privado para compartir con la familia, recordatorio a los 11 meses, paquete institucional, y las historias de la tanda siguiente (mascota, nombre, egreso, serie). Tampoco está la separación del catálogo por profesión y objetivo.

## 151 · Reporte de navegación: navbar de visitante y de la app

- **Fecha:** 2026-10-31.
- **Fuente:** el documento "StoryNido · Reporte de navegación" (puntajes: visitante 6/10, con sesión 7,5/10).
- **Navbar de visitante:** el centro deja de ser "Para familias · Para celebraciones · Para profesionales" y pasa a **Historias ▾** (Familias por etapa de lectura, catálogo de Celebraciones y de Profesionales) · Celebraciones · Profesionales · **Cómo funciona**. A la derecha, **Ingresar** y un botón de crear que lleva al login y cambia según la sección: "Crear vista previa gratis", "Diseñar el kit" (Celebraciones) o "Probar gratis" (Profesionales). **En el celular quedan a la vista el logo, Ingresar, el botón (más corto, "Crear") y el menú**, en lugar de solo logo y menú. Además, un **botón fijo abajo** en las landings del celular después del hero, que espera a que se elijan las cookies para no taparlas.
- **Navbar con sesión:** Mis cuentos · **Pedidos** (solo si ya tiene alguno, con los que están en curso) · **Explorar ▾** (las tres líneas) · **Crear ▾** · avatar. El menú del avatar suma Pedidos, Ayuda y, solo para administradores, el Panel de administración (`NEXT_PUBLIC_ADMIN_URL`); en el celular el avatar también lleva a Explorar. **Se quita la barra inferior de pestañas** que se había agregado: el reporte la reserva para el espacio de Profesionales, que todavía no existe.
- **Carga:** "Cargando proyectos…" quedaba para siempre si la consulta fallaba (no tenía manejo de error). Ahora, si falla o tarda más de 12 s, avisa y ofrece reintentar; Mis cuentos hace lo mismo con su lista.
- **Descuento por volumen:** el aviso de descuento sigue apareciendo solo para quien tiene el perfil profesional (las familias no lo ven).
- **Pendiente:** el espacio de Profesionales (Pacientes · Plantillas · Compras) con su barra inferior, y la regla "si solo usó una línea, Explorar lleva directo a ese catálogo".

## 152 · Después de entrar se cae siempre en Mis cuentos, con "¿Qué quieres crear?" primero

- **Fecha:** 2026-10-31.
- **Destino único.** Tanto el login como la confirmación del enlace mágico llevan a **Mis cuentos**, nunca al creador ni a la página donde estaba la persona. Solo se vuelve a un pago o a un pedido (`afterLoginPath`). La ruta guardada se borra siempre; el link "Ingresar" del encabezado ya no manda `?next=`.
- **Mis cuentos arranca con "¿Qué quieres crear?"** (las tres líneas, cada una con su botón "Comenzar") arriba de todo; después lo que dejó a medias, los proyectos de Profesionales y los pedidos. El botón "Nuevo proyecto" de "Tus proyectos" baja a esa sección en vez de abrir el creador.
- **Tests:** el helper que inicia sesión en la puerta del creador comprueba que cae en Mis cuentos y vuelve a la página donde estaba.

## 153 · Auditoría completa del sitio: correcciones directas

- **Fecha:** 2026-10-31.
- **Fuente:** el documento "StoryNido · Auditoría completa del sitio" (puntajes: navegación 7,5/10, home 6,5, Familias 6,5, Celebraciones 7, Profesionales 6, área logueada 6, identidad visual 4). Esta decisión aplica lo que es un error claro; lo que choca con decisiones anteriores queda para decidir (abajo).
- **Profesionales:** "Desde {price} cada cuento" salía con la variable sin reemplazar (error mío: el título no recibía el precio); ahora muestra el precio real. Se borra "Publicamos las condiciones cuando abramos las ventas", que contradecía la sección de precio: el cuarto beneficio pasa a "El texto lo ajustas tú".
- **"[Nombre]" literal:** el catálogo público (tarjetas, fichas, títulos de página, datos para buscadores y para compartir) muestra un nombre de ejemplo neutro, "Alex" (`EXAMPLE_CHILD_NAME`), en lugar de la marca. El nombre real del niño se pone al generar el libro (DECISIONS 149).
- **Navbar sin sesión:** "Historias ▾" queda solo con Familias (etapas); Celebraciones y Profesionales ya tienen su link propio y no se repiten. Con sesión, "Explorar ▾" mantiene las tres líneas.
- **Mis cuentos:** "Mis pedidos" no aparece hasta que hay un primer pedido.
- **Estilos:** orden Gouache editorial, Collage de papel, Minimalismo gráfico, Cuento clásico, Lápices de colores, Acuarela, Cartoon 3D y, al final, Para colorear. Gouache editorial es el estilo de la casa para las portadas.
- **Para decidir (chocan con lo que pediste):** (1) el documento pide **dejar empezar el asistente sin cuenta y pedirla al generar la vista previa**, y **conservar la historia, temática o colección elegida tras el login**; hoy, por tu pedido, todos los botones de crear llevan al login y después se cae en Mis cuentos (DECISIONS 144 y 152). (2) El kit de egreso, la Navidad y las portadas reales dependen de la ilustración con IA (costo).
- **Pendiente del documento:** reemplazar las imágenes de hero (necesitan fotos reales), muestras de los tres estilos sin imagen, prueba social, precio por formato en las fichas, filtro y sección por ocasión, URL de fichas bajo `/familias/historias/`, página "Cómo funciona", links a redes en el footer, login de Google por redirección y revisión del área logueada en el celular.

## 154 · Portadas de las historias nuevas en gouache editorial

- **Fecha:** 2026-10-31.
- Se generaron con IA (Vertex, `gemini-3.1-flash-image`, 1K) las seis portadas de las historias nuevas, en **Gouache editorial** como estilo de la casa (auditoría del sitio): personaje al 40–60 % del cuadro, fondo simple, sin brillos ni degradados mágicos, sin texto. **Costo: USD 0,07 por imagen; USD 0,47 en total** (la del unicornio se repitió porque la IA dibujó una paleta de colores con códigos hexadecimales; el prompt ahora prohíbe paletas, muestras y texto).
- Las seis historias pasan a **activas** en el catálogo de ejemplo: "Te quiero siempre" y "Buenas noches" (Bebés), "La gran carrera", "Hermano mayor" y "La Navidad de [Nombre]" (Pequeños), y el unicornio (solo Celebraciones). El protagonista de las portadas es un chico genérico, no un personaje del catálogo.
- **Pendiente:** fecha límite de envío por país para la Navidad (el impreso tiene que llegar antes del 24 de diciembre), y probar cada historia nueva con una vista previa real (texto e ilustraciones de las páginas), que todavía no se hizo.

## 155 · La Navidad sale del catálogo

- **Fecha:** 2026-10-31.
- "La Navidad de [Nombre]" se **apaga** (`active: false`): el producto está arrancando y no conviene prometer entregas con fecha. Se conservan el texto en los tres idiomas y la portada (ya generada) por si se retoma. Lo que cierra el estudio sobre Navidad (fecha límite de envío por país) queda sin hacer.
- **No cambia:** el mail de postventa del 1 de diciembre que sugiere un regalo a quienes ya compraron (`post-sale`, ocasión `christmas`): es una sugerencia, no una promesa de entrega. Si también se quiere evitar, se apaga ahí.

## 156 · Sin mail de Navidad y chequeo de arranque más tolerante (aplicado)

- **Fecha:** 2026-10-31.
- **Postventa:** se apaga la sugerencia de regalo del 1 de diciembre (`christmas`); queda solo la del Día del Niño en México. El test comprueba que ese día ya no se manda `new_book_suggestion`.
- **Chequeo de arranque de Cloud Run (API y worker de staging):** aplicado con `terraform apply` (2 cambios, 0 destruidos). Espera hasta 2 minutos antes de dar por caída una instancia nueva: 24 intentos cada 5 segundos, con 3 s de espera por intento (antes, 3 intentos cada 10 s). Es la causa de las alertas "errores en los servicios" del worker en los arranques en frío. `terraform plan` quedó sin cambios.

## 157 · Rediseño de imágenes: portadas con título, heroes y muestras de estilo

- **Fecha:** 2026-10-31.
- **Fuente:** el paquete "Rediseño de imágenes" (archivos 00 a 05): una sola dirección de arte (Gouache editorial; Minimalismo gráfico en Profesionales; foto real para personas y piezas), un elenco fijo (Tomás, Martina, Benja, Lola, Sofi y Alex) y portadas con el tercio superior vacío para el título. Se aprobó el plan; la Navidad queda afuera y las portadas provisorias de las historias nuevas se reemplazaron por las del paquete.
- **Imágenes generadas con IA (USD 2,97 en total, 43 imágenes):** `packages/providers/scripts/generate-brand-images.ts` genera heroes, secciones, 21 portadas y 8 muestras de estilo con los prompts del paquete (tope de costo, no repite lo ya generado). **Las "fotos" son reemplazos con IA** (los prompts de respaldo del archivo 02) hasta tener las reales: **no deben salir a producción**; hay que reemplazarlas por fotos con autorización de los padres antes de lanzar. Las ilustraciones sí son definitivas si se aprueban.
- **`StoryCover`:** con el flag `coverTitleOverlay` superpone el título sobre el tercio vacío con la tipografía de la marca y el nombre más grande ("La gran aventura espacial de" + "TOMÁS"): el que escribió el visitante en la demo (se guarda solo en su navegador, `sn_demo_name`) o el del elenco de la historia (`castName`). Sin nombre (Profesionales) muestra el título en una línea. Se usa en tarjetas, fichas, landings, temáticas y plantillas, y en la demo de la home. Nunca se ve "[Nombre]".
- **Historia:** campos nuevos opcionales `coverTitleOverlay`, `coverInk` (tinta clara sobre portadas azul marino), `coverImagePro` y `titlePro` (versión Profesionales de "Mi primer día de clases"), `castName` y `defaultStyle`. La API pública devuelve el título partido (`titleParts`). "El cumpleaños más mágico" pasa a "El cumpleaños de [Nombre]".
- **Imagen al compartir:** `/api/og/story` genera la imagen de cada historia (portada y título con el nombre del elenco) y `og:title` sale sin "[Nombre]".
- **Heroes:** cada landing tiene su imagen y un lugar reservado (`ImageSlot`: un bloque de color con la proporción correcta si falta el archivo, nunca la imagen vieja). Home: `home-transformacion`; Familias: página del cuento y foto en círculo; Celebraciones: las cuatro piezas del kit; Profesionales: `pro-mesa`. "De su foto a su personaje" usa `foto-real`, `personaje` y una portada de muestra.
- **Estilos del asistente:** muestras de los ocho estilos, badge "Recomendado" (el `defaultStyle` de la historia o el de su línea: gouache en Familias y Celebraciones, minimalismo en Profesionales), preseleccionado, y una frase por estilo en es, en y pt. Los tres estilos nuevos usan su muestra en el visor de ejemplo hasta tener su librito de cuatro páginas.
- **No se borró nada viejo:** las imágenes anteriores siguen en git y `public/brand/` queda sin referencias hasta que se confirmen las nuevas en staging.
- **Pendiente:** fotos reales (reemplazar las generadas), el librito de ejemplo de cuatro páginas de los tres estilos nuevos, `defaultStyle` en el formulario del admin, y la portada de la Navidad (la historia está apagada).

### 157b. Fotos de landing rehechas (2026-10-31)

Se regeneraron con `gemini-3-pro-image` (más calidad, ≈ USD 0,17 por imagen; 8 variantes ≈ USD 1,39) y prompts "de cámara" (luz natural, grano, imperfecciones, encuadre casual): Home, Familias (foto), Eventos y Profesionales (sin caras de niños ni de adultos). Eventos pasa de 4 fotos de piezas a **una sola foto del kit completo** (`heroes/kit-completo.webp`; `HeroKit` mantiene sus props). Siguen siendo fotos generadas por IA: **reemplazar por fotos reales antes de producción**.

### 157c. Sin botón «Nuevo proyecto» en Mis cuentos (2026-10-31)

El panel «Tus proyectos» ya no tiene el botón «Nuevo proyecto»: crear se hace desde «¿Qué quieres crear?», que está arriba.

### 157d. Navbar de visitante: las tres líneas iguales (2026-10-31)

**Familias ▾** (menta, con las etapas de lectura) · **Celebraciones** (coral) · **Profesionales** (violeta), sin «Para»; **Cómo funciona** aparte y en gris; botón corto **«Crear gratis»** (en Celebraciones «Diseñar el kit», en Profesionales «Probar gratis»). Pendiente: «por ocasión» en el desplegable de Familias (Navidad, Cumpleaños, Hermanito…) hasta que exista el filtro por ocasión.

## 158 · Estudio de estilos, personajes y auditoría de flujos: lo aplicado

- **Fecha:** 2026-10-31.
- **Fuente:** el documento «StoryNido · Estilos, personajes y auditoría de flujos» (evidencia: bebés miran color saturado de alto contraste; 6–12 años piden historieta y novela gráfica; no «de chiquitos»).
- **Etapas sin pisarse:** 0–2, 3–5, 6–8 y 9–12 (`AGE_STAGES`; rangos de las historias ajustados: selva, Te quiero siempre y Buenas noches 0–2; 3–5 las de Pequeños, superhéroe incluido; gol de campeón, abuelos y lunes al revés 6–8).
- **Estilo recomendado por etapa** (`recommendedStyle`, usado por el seed y por el asistente): 0–2 collage de papel, 3–5 y 6–8 gouache editorial, 9–12 cuento clásico (tinta y color plano; hasta tener un estilo de novela gráfica propio) y Profesionales siempre minimalismo gráfico.
- **Dirección de arte por edad** (`ageDirection`): bebés con colores saturados y contorno grueso (sin pasteles), 3–5 proporciones redondeadas, 6–8 energía de historieta (líneas de movimiento, humor, diagonales) y 9–12 novela gráfica, nada tierno. Aplica a las muestras y libros nuevos; los ya congelados no cambian.
- **Asistente:** cada línea muestra solo las historias de su línea (las de Profesionales ya no aparecen en el asistente de Familias). En Mis cuentos, con un solo borrador ya no se repite arriba.
- **No aplicado todavía (decisiones y costo aparte):** el personaje primero en los tres asistentes, perfiles «Mis chicos» separados de «Pacientes», empezar sin cuenta, el elenco de 4 chicos a 2/5/8/11 años, las portadas regeneradas por etapa (≈ USD 2–3), la línea de tiempo «tu hijo, en cada etapa», el mensaje público sobre cómo se usa la IA y la página de Pedidos.

## 159 · El personaje primero en los tres asistentes y portadas por etapa

- **Fecha:** 2026-10-31.
- **Fuente:** el documento «Estilos, personajes y auditoría de flujos» (decisión 1: el personaje va primero; decisión 2: el estilo cambia con la edad). Los perfiles de pacientes Pro siguen en la misma cuenta que los de la familia (decisión del 2026-10-31); separarlos queda para más adelante.
- **Orden nuevo:** Familias `child → photos → story → lesson → memories → style → review`; Celebraciones `child → photos → story → memories → style → review`; Profesionales igual que Familias. Cuatro etapas visibles: **Su personaje** (protagonista y foto o rasgos), **La aventura**, **Ajustes** (enseñanza, recuerdos y estilo) y **Muestra**. El flujo es declarativo (`FLOWS`) y los borradores guardan el nombre del paso: los viejos retoman en el primer paso nuevo que les falta.
- **Qué mejora:** al llegar a «La aventura» ya se conoce la edad, así que «las ideales para su edad aparecen primero» y la lectura sugerida son verdad (no más «para 0 años»), y las portadas siguen con el nombre del elenco. Si se llegó desde una historia o temática del catálogo, queda elegida y se confirma en su paso.
- **Portadas por etapa (13 nuevas, USD 0,88):** bebés (Te quiero siempre con Martina a los 2, Buenas noches con Tomás a los 2, Hola animales con Benja a los 2) en colores saturados y contorno grueso; 3–5 con el elenco a los 5 (Benja, Martina, Sofi); 6–8 con energía de historieta (gol de campeón con Benja a los 8, abuelos con Martina a los 8, lunes al revés con Tomás a los 8); y el faro (Sofi a los 11) en tinta y color plano. Son ilustraciones con IA: se revisan antes de producción.
- **Pendiente:** empezar sin cuenta (pedirla al generar la lámina), perfiles «Mis chicos» y «Pacientes» separados, el elenco completo dibujado a 2/5/8/11 para el marketing, línea de tiempo «tu hijo, en cada etapa» y la página de Pedidos.

- **Nombre propio solo en la demo (2026-10-31):** un nombre escrito por el visitante podía quedar sobre un dibujo de otro género o aspecto (un nombre de varón sobre Martina). Por eso `StoryCover` muestra **siempre el nombre del elenco**, en el catálogo, la home y el asistente; el nombre propio solo se ve en la demo «Escribe su nombre» de la landing de Familias (con la advertencia de que es un ejemplo). El libro real sí lleva el nombre del chico y su personaje, que se dibuja desde su foto o rasgos.

- **Espera y personaje (2026-10-31):** mientras se dibuja al personaje ya no se muestra «Lee el cuento completo» ni la barra «Falta un paso» (se leía una historia con un personaje sin confirmar); el cuento se ve recién con la muestra. La pantalla de espera dice que dibujar al personaje **lleva unos minutos**, muestra los tres pasos (dibujamos → tú confirmas el parecido → ilustramos la portada y 2 páginas) y ofrece **«Volver a Mis cuentos»**: el trabajo sigue y el mail «tu muestra está lista» (`preview_ready`) avisa cuando está la muestra completa. Ese mail sale al terminar las ilustraciones, no al terminar el personaje.

- **Mis cuentos con solapas y sin repetidos (2026-10-31):** «En proceso» y «Personajes» pasan a ser solapas; se quita el bloque «Sigue donde lo dejaste» (repetía el primer borrador) y, en cuentas profesionales, los libros que ya se ven en «Tus proyectos» no vuelven a salir en «En proceso». Ambas listas se paginan de a **5** (`Pager`); `listDrafts` trae hasta 50. «Personajes» lista los chicos para quienes ya se creó un cuento (nombre y edad); todavía sin miniatura del dibujo (la imagen vive en el almacenamiento privado del libro y pide un endpoint propio).
- **Ilustraciones rechazadas por el control de calidad (2026-10-31):** al confirmar el personaje, una página de «Mi visita al dentista» fue rechazada dos veces (el control rechaza texto o números legibles y manos o caras deformes) y la muestra falló con «no pasó nuestro control de calidad». Ahora hay **tres intentos** y los reintentos suman al prompt la orden de no dibujar texto ni números (calendarios, relojes, carteles) y de simplificar manos y caras. El libro sigue en la revisión del personaje: se puede volver a tocar «Sí, es así».

- **Personajes: editar y borrar (2026-10-31):** en la solapa «Personajes» de Mis cuentos cada chico se puede **editar** (nombre y edad, con las reglas de Firestore ya existentes) o **borrar** sus datos (`deleteChild`: fotos y borradores; los libros ya pedidos se conservan); al borrar se recarga «En proceso». Editar no cambia los cuentos ya creados, solo los próximos.

- **Revisión del personaje sin botones repetidos (2026-10-31):** mientras falta confirmar al personaje se quita la barra de abajo («Cambiar mis elecciones» y un botón que mostraba la clave de traducción sin traducir): el único paso es «Sí, es así» arriba. La barra queda para cuando hay muestra completa.
- **Una creación nueva empieza vacía (2026-10-31):** lo que se escribe en un paso se guardaba en el navegador por 7 días atado al borrador, así que un perfil borrado («pepe») volvía a aparecer en el formulario al reutilizar un borrador vacío. Ahora esa copia local vence a los **30 minutos**, se limpia al reutilizar un borrador para algo nuevo y al borrar un borrador, un personaje o los datos de un chico.

## 160 · Recorrido historia → enseñanza

- **Fecha:** 2026-10-31.
- **Fuente:** el documento «Recorrido historia → enseñanza» (quien entra por una enseñanza es la intención de compra más clara del sitio y hoy la pierde en cada paso).
- **Página de cada enseñanza:** solo historias de **Familias** que la sugieren (`suggestedLessons`) y cuya edad se cruza con la de la enseñanza; la **hecha para ella** (`featuredStory`: Hermano mayor para «Llega un hermanito», Buenas noches para «Dormir solo», Mi primer día de clases para «Primer día de clases») va primero y destacada, y después las que la tienen en primer lugar de su lista. Si menos de 3 la sugieren, se completa con las compatibles por edad. Nunca Profesionales ni Celebraciones.
- **La elección viaja:** las tarjetas llevan `?lesson=` y el sello «Con: …»; la ficha dice «Vas a crear: historia + enseñanza», sus chips de enseñanza **eligen sin salir de la página** (`?lesson=`) y el botón lleva historia y enseñanza al asistente; en el asistente, un chip arriba en todos los pasos («Historia: X · Enseñanza: Y · Cambiar») y, en el paso de historias, las que sugieren la enseñanza van primero con «Ideal para …».
- **Links rotos:** «Todas las enseñanzas» abre el índice nuevo `/ensenanzas` (agrupado en Valores, Confianza, Momentos de la vida y Emociones) y «Todas las historias» de la ficha lleva al catálogo de Familias, no a la ruta vieja.
- **Creación nueva vacía:** resuelto en DECISIONS 159 (la copia local de lo escrito vence a los 30 minutos y se limpia al reutilizar o borrar).
- **Pendiente del documento:** fragmento de ejemplo por enseñanza («Cómo aparece en el cuento», texto a escribir en es/en/pt con tono de acompañar, nunca de solucionar), el fragmento de la ficha con el mismo chico de la portada (la de los dinosaurios cuenta «Leo» y la portada muestra a Benja), imagen propia por enseñanza, la línea para profesionales y la analítica del embudo (`lesson_view`, `lesson_story_click`, `preview_created`/`purchase` con `lessonId`).

## 161 · Login en celular por redirección

- **Fecha:** 2026-10-31.
- **Problema:** en el celular el login con Google/Apple abría un popup que mostraba que no se podía (el almacenamiento entre dominios suele estar bloqueado y los popups se pierden al volver a la app).
- **Decisión:** en celulares y tabletas (`prefersRedirect`) el login va **directo por redirección**, sin intentar el popup; en escritorio sigue el popup con redirección de respaldo. Con sesión anónima (borrador en curso) se guarda su token antes de salir y, al volver (`completeRedirectSignIn`), los borradores se pasan a la cuenta con `mergeAnonymous`.
- **A verificar en un celular real** (iPhone Safari y Android Chrome); depende de que el `authDomain` propio de staging siga bien configurado.

## 162 · Navbar: «Ingresar» y «Crear gratis» ya no van al mismo lado

- **Fecha:** 2026-10-31.
- **Problema:** los dos botones de la barra llevaban a `/login`.
- **Decisión:** «Ingresar» sigue yendo al login (y con sesión es el avatar); **«Crear gratis» abre el creador** (`/create`, que arranca sin cuenta y pide la cuenta recién para guardar o pedir), y en Celebraciones («Diseñar el kit») y Profesionales («Probar gratis») entra con su línea (`?line=events|professionals`), como los botones de cada landing.

## 163 · Filtros de Historias: la edad primero

- **Fecha:** 2026-10-31.
- **Problema:** dos filas con estilos distintos (las edades se cortaban a la derecha en pantallas angostas; los temas eran pestañas con íconos).
- **Decisión (opción B de la comparación):** buscador, después **«¿Para quién es?»** con las cuatro etapas como tarjetas (nombre, rango de años y cantidad) y debajo los temas como chips que se acomodan en varias líneas. Tocar la edad o el tema elegido lo quita; se retiró «Todas las edades» y «Todo» (sin filtro es el estado por defecto) y la barra fija al hacer scroll. Los conteos y el quitar con ✕ siguen igual.
- **Orden por edad (2026-10-31):** el catálogo de Historias se muestra de **menor a mayor edad** (`ageMin`, luego `ageMax`; a igual edad, el orden del catálogo).

## 164 · Cantidad de texto por edad (P0)

- **Fecha:** 2026-10-31.
- **Fuente:** el documento «Cantidad de texto por edad e historias»: el asistente daba 28 páginas y «Equilibrado» a todos, y a 9 a 12 años sugería 700 a 1.700 palabras (los libros de esa edad tienen 20.000 o más).
- **Hecho (P0):** `suggestedReading(edad)` ahora también sugiere la **extensión**: 0 a 2, Corto (16) muy visual; 3 y 4, Clásico equilibrado inicial; 5, Clásico en desarrollo; 6 a 8, Gran aventura (32) equilibrado; 9 a 12, Gran aventura con «Más lectura» y nivel avanzado. Celebraciones conserva su Mini. La historia «Hola, animales» (0 a 2) admite solo Mini/Corto, muy visual e inicial, como las demás de bebés.
- **Pendiente (P1/P2):** la pregunta única «¿Cómo lo van a leer?» con formatos por edad («Leo solo», «Mi primer libro con capítulos», «Novela corta»), precio por formato, novela corta de 64 a 96 páginas (confirmar Lulu/Gelato) e historieta.

## 165 · Celebraciones: la fiesta resuelta (auditoría de Eventos, PR 1)

- **Fecha:** 2026-10-31.
- **Fuente:** el documento «Auditoría de Eventos». La landing vendía archivos sueltos y mezclaba el regalo del cumpleañero con el souvenir de los invitados.
- **Landing:** título «La fiesta lista, con tu hijo como protagonista»; el hero ahora es una **invitación de muestra en vivo** (nombre del cumpleañero, que queda en el dispositivo, y tema) en lugar de la foto generada con «Name»; botón «Crear la invitación gratis» directo al creador, sin pasar por el login (se pide al guardar o descargar). Cuatro productos en orden de compra (invitación, kit, mini cuento para los invitados, libro del cumpleañero), «Cómo funciona» con tiempos, paquetes y preguntas frecuentes nuevas. Se sacaron «licencia por cantidad de copias», «Diseño: US$ …» y «bautismos, comuniones y egresos» (no hay temas propios).
- **Paquetes con precio real:** `eventPricing.bundlePercent` (admin → Eventos): descuento por llevar **todas** las piezas que se ofrecen; el checkout lo aplica como un descuento más (compite con cupón, promoción y Pro; rige el mayor) con el motivo `bundle`. Sembrado en 20 % para US (US$ 31,44 → 25,15).
- **«Fiesta completa» marcada «Próximamente»:** los libritos impresos con el nombre de cada invitado no existen todavía (necesitan costo y plazo de imprenta confirmados), y la landing no los vende.
- **No hecho de este documento:** nombre y URL «Cumpleaños y fiestas» (cambia menú, rutas en tres idiomas, sitemap y E2E, con redirecciones; se deja el nombre «Celebraciones»), calculadora de invitados (depende del costo de imprenta), foto real del hero, souvenir por invitado (PR 3), invitación de WhatsApp con firma y código de descuento (PR 4), aviso del año siguiente, temas por edad y libro de la clase.
- **Formatos «¿Cómo lo van a leer?» (2026-10-31, P1 parcial):** en el paso de la historia la extensión se reemplaza por **formatos por edad** (`READING_FORMATS`, `readingFormatsFor`): 0 a 2 «Primeras palabras»; 3 a 5 «Para mirar y contar», «Para leer juntos» y «Cuento largo de la noche»; 6 a 8 «Para leer juntos» y «Leo solo»; 9 en adelante «Cuento ilustrado largo». Cada uno fija páginas, cantidad de texto y nivel; se ve el recomendado primero, solo los que la historia admite, y «Ajustar la lectura» queda para afinar. Lo sugerido por edad (`suggestedReading`) es el formato recomendado. Celebraciones mantiene la extensión (su mini cuento no sigue la edad).
- **Todavía no:** «Mi primer libro con capítulos», «Novela corta» (necesitan maquetación de capítulos y texto corrido), «Rima para dormir» (15 a 30 palabras por página no calza con las densidades actuales), historieta, novela corta de 64 a 96 páginas (confirmar Lulu/Gelato) y precio distinto por formato.

## 166 · Etiquetas con el nombre de cada invitado (auditoría de Eventos, PR 3 parcial)

- **Fecha:** 2026-10-31.
- **Hecho:** al comprar el kit, si se elige «Etiquetas para la bolsita» aparece **«Nombres de los invitados (opcional)»** (uno por línea, hasta 60 de 30 caracteres; `kit.guests`). El PDF sale con **una etiqueta por invitado** («Para Juana», 9 por hoja y tantas hojas como hagan falta) con el mismo personaje; sin lista, la etiqueta genérica «¡Gracias por venir!» de siempre. Los nombres se escapan en el HTML; no cambia el precio.
- **Sigue sin hacerse:** el librito impreso con el nombre de cada invitado en la tapa y la página final con todos los nombres (necesita imprenta y costo confirmados), la invitación de WhatsApp con firma y el código de descuento en la contratapa (PR 4).

## 167 · Firma «Hecho con StoryNido» en la invitación (auditoría de Eventos, PR 4 parcial)

- **Fecha:** 2026-10-31.
- **Hecho:** el dorso de la invitación (PDF y tarjeta impresa) lleva una línea discreta «Hecho con StoryNido · storynido.com»; al comprar el kit hay una casilla para **quitarla** (`kit.signature`, por defecto incluida; pedidos anteriores sin el campo la llevan).
- **No hecho:** la invitación como imagen de WhatsApp de 1080×1350 (hoy es PDF; una imagen necesita un tipo de archivo nuevo en el contrato, la entrega y la página del pedido), el código de descuento en la contratapa del souvenir (necesita un sistema de códigos con atribución) y el aviso del cumpleaños del año siguiente (necesita un recordatorio programado con su consentimiento). La fecha del evento ya se guarda en el libro.

## 168 · Invitación como imagen para WhatsApp (auditoría de Eventos, PR 4)

- **Fecha:** 2026-10-31.
- **Hecho:** al comprar la invitación, el kit incluye también **la invitación como imagen PNG de 1080×1350** (4:5, la proporción de WhatsApp), con el personaje, el título, fecha, hora, lugar y la firma «Hecho con StoryNido» (DECISIONS 167, se puede quitar). Se descarga desde el pedido (`file=invitation_image`) y va dentro del ZIP del kit (`invitacion-whatsapp.png`). Se maqueta en el worker con el mismo Chromium del PDF (`renderPng`).
- **Sigue sin hacerse:** código de descuento en la contratapa del souvenir (sistema de códigos con atribución) y aviso del cumpleaños del año siguiente (recordatorio programado con consentimiento).
- **Muestra a todo el ancho (2026-10-31):** en la vista previa terminada, el recuadro «Personaje aprobado · Qué cambia en el libro final» (con las regeneraciones que quedan) pasa **arriba, a todo el ancho**, en una fila compacta, y el visor del libro ocupa todo el ancho debajo.

## 169 · La muestra del libro solo muestra al personaje del libro; la portada es su propia imagen

- **Fecha:** 2026-10-31.
- **Ejemplos de otro personaje fuera:** las páginas todavía sin ilustrar en la vista previa ya no muestran imágenes de ejemplo del estilo («Ejemplo del estilo · en tu libro, el protagonista será …»): confundían, porque el chico dibujado no era el del libro. Queda el recuadro vacío con su candado.
- **Portada ≠ página 1:** `coverScene(primeraEscena, título)` ya no repite la escena de la primera página. La portada pide «la imagen más emblemática del libro»: el protagonista grande, en pose de héroe, en el escenario más representativo, con más profundidad que una página interior y otra composición; la escena de la página 1 solo aporta el mundo y el ánimo («no copies esta composición»), y el **título** da la idea de la portada (sin dibujarlo ni escribir letras: sigue en la capa tipográfica). Rige para las muestras nuevas, la regeneración de portada y el libro final; las muestras ya creadas no cambian.
- **A verificar con una muestra real** (cuesta IA): que la portada se vea claramente distinta de la primera página y que no aparezcan letras.

## 170 · Auditoría de historias: fragmentos, bebés, precio «desde», elenco por idioma (parte 1)

- **Fecha:** 2026-11-01.
- **Fuente:** el documento «StoryNido · Auditoría de historias» (revisado en staging el 2026-10-31).
- **Fragmentos:** las 14 fichas con otro nombre ahora usan la marca `[Nombre]`, que la API reemplaza por el personaje del elenco de la historia; las de Profesionales ya no nombran a nadie (el chico es genérico). «Hola, animales» se reescribió como libro de bebé (una frase por página, repetición) y su resumen también. Se unificó «tu peque» en los resúmenes. «Buenas noches» ya no sugiere «Dormir solo» (esa enseñanza es de 3 a 10) y se quitó como su historia destacada. La opción Corto ya no dice «para leer antes de dormir» (no vale para el faro).
- **Tarjetas:** el título deja de repetirse debajo de la portada (queda solo para lectores de pantalla) y la puntuación viaja con el nombre en la portada («¡BENJA,» y «gol de campeón!», sin «¡» ni coma sueltas).
- **Precio «desde» por historia:** la oferta devuelve `lengthPrices` (precio digital por extensión) y cada tarjeta parte de la extensión más corta que admite su historia. Un libro de bebé de 12 páginas ya no dice lo mismo que una gran aventura. `pageCount` de las historias pasó de 12 a 26 (valor de los libros antiguos sin extensión).
- **Nombres del elenco por idioma:** Tomás → Tom (en), Benja → Ben (en) y Benjamim (pt) en títulos, resúmenes y portadas (`castNameFor`).
- **Brasil:** sección «Livros para colorir» en /families (solo con país BR) que abre el creador con «Para colorear» (`/create?tipo=coloring`).
- **Historias nuevas (texto en es/en/pt, sin sembrar todavía):** Cuando naciste, Los mejores del mundo (mamá y papá), Chau pañal, El volcán del enojo, El diente que se cayó (la tradición sigue al idioma: Ratón Pérez, Tooth Fairy, Fada do Dente), El club de detectives, Dentro del videojuego (9 a 12), Feliz cumpleaños (Familias) y La Navidad de Lola (vuelve, ahora como libro de bebé y con la noche de Reyes en español). Quedan en `PENDING_COVER_SLUGS`: **no se siembran hasta tener su portada** con Lola, Sofi, Tomás, Alex o Martina.
- **Portadas pendientes (≈ USD 1,00 con `gemini-3.1-flash-image`):** las 5 que muestran a otro chico (las 3 de Lola, el faro y el lunes al revés) y las 9 nuevas. Los prompts ya están en `generate-brand-images.ts`. La generación falló porque venció la sesión de gcloud de la config `storynido` (pide reautenticarse); las portadas viejas siguen en su lugar.
- **No hecho:** francés y alemán (Europa más allá del español y el inglés), ediciones por país del primer día de clases (queda como historia sin fecha), elenco con una versión por etapa para el marketing.

## 171 · Cantidad de texto por edad (P1 parcial): «Cuento largo» para 6 a 8

- **Fecha:** 2026-11-01.
- Se suma el formato **«Cuento largo»** (6 a 8 años: 32 páginas, «Más lectura», nivel en desarrollo). Con él, cada edad ve entre 1 y 3 formatos y uno solo recomendado.
- **Precio por formato:** ya sigue al formato. El checkout cobra por las páginas interiores de la muestra (`interiorPages`) y la tarjeta de cada historia parte de su extensión más corta (DECISIONS 170).
- **Sin hacer (y por qué):** «Mi primer libro con capítulos», «Novela corta» e «Historieta» necesitan páginas de solo texto (sin ilustración), que hoy el pipeline no admite (portada, páginas, calidad de imagen y ubicación del texto suponen una ilustración por página), y la novela corta de 64 o 96 páginas necesita confirmar con Lulu y Gelato el producto y una prueba impresa. No se nombra «con capítulos» a un formato que no los tiene.

## 172 · Portadas con el elenco correcto, historias nuevas publicadas e idioma del cuento

- **Fecha:** 2026-11-01.
- **Portadas (USD 1,08 en total, `gemini-3.1-flash-image`):** se rehicieron las 5 que mostraban a otro chico (las 3 de Lola, el faro y el lunes al revés, ahora con Lola y Alex) y se generaron las de las historias nuevas; «Cuando naciste» y «El diente que se cayó» se repitieron porque no dejaban el tercio superior libre para el título. `PENDING_COVER_SLUGS` quedó vacío: se sembraron Cuando naciste, Los mejores del mundo, Chau pañal, El volcán del enojo, El diente que se cayó, El club de detectives, Dentro del videojuego, Feliz cumpleaños y La Navidad de Lola (activa). «Chau pañal» y «El volcán del enojo» son ahora la historia destacada de sus enseñanzas.
- **Pendiente de la Navidad:** el impreso necesita llegar antes del 24 de diciembre (DECISIONS 155): conviene que el checkout avise la fecha límite de envío antes de vender impresos.
- **Idioma del cuento:** el paso «Elige la aventura» ofrece Español, English y Português, aparte del idioma del sitio (una familia de EE. UU. puede pedir el cuento en español; una de Argentina, en inglés). El backend ya usaba `book.language` para el texto, el título y la maqueta. Otros idiomas (francés, alemán) requieren traducir el catálogo y las plantillas: siguen pendientes.

### 172b. Familias: un solo llamado al final (2026-11-01)

La tarjeta «Mira antes de comprar» (garantía) ya no lleva botón: quedaba pegada al llamado final y se veían dos botones iguales seguidos. El único botón del cierre es «Crear una vista previa gratis».

### 172c. Navbar: «Familias» lleva a Familias (2026-11-01)

En el navbar de visitante, el nombre «Familias» es un link a la landing de Familias (también en el menú del celular, que antes iba al catálogo) y la flecha de al lado abre el desplegable con «Todas las historias» y las etapas de edad. El catálogo sigue a un clic, dentro del desplegable.

## 173 · Portadas: nombre del visitante en todo el sitio (PR 1 del plan de portadas)

- **Fecha:** 2026-11-01.
- Campo «¿Cómo se llama?» arriba del catálogo y bajo la portada de la ficha. El nombre se guarda solo en el navegador (`sn_demo_name`, con try/catch, hasta 14 caracteres, mayúsculas, espacios y tildes tal cual) y **todas** las portadas lo muestran (`useVisitorName`, `useSyncExternalStore`); sin nombre, cada portada sigue con el del elenco. Esto revierte la regla de la decisión 159 («siempre el nombre del elenco»): como el nombre puede no coincidir con el dibujo, el campo aclara «Es un ejemplo: el dibujo es de nuestro personaje; tu libro lleva a tu peque». La demo de la landing usa la misma clave.
- **Siguen los PR 2 a 6** del plan (título y layouts, libro y galería, catálogo, redes y A/B, portada del pedido).

## 174 · Portadas: tres maquetaciones del título (PR 2 del plan de portadas)

- **Fecha:** 2026-11-01.
- Campo `coverLayout` ('A' | 'B' | 'C') por historia, expuesto en la API pública y sembrado según la etapa (`coverLayoutOf`): bebés **A** (título centrado), pequeños **C** (nombre más grande en un arco suave, con SVG `textPath` que achica la letra según el largo para que entre entero) y lectores y grandes **B** (arriba a la izquierda, en dos niveles). Sin franja de color: el texto va directo sobre el tercio vacío de la imagen, con `coverInk`. Profesionales, sin nombre, sigue en una sola línea.
- La fuente de los títulos sale de `--font-cover` (hoy la de la marca): para usar la fuente propia solo hay que cargar el archivo y apuntar esa variable. Pendiente: el archivo y su licencia.
- Se puede cambiar a mano el layout de una historia en Firestore (`coverLayout`); el admin todavía no tiene el campo.

### 174b. Eventos: la invitación de muestra lleva la ilustración del tema (2026-11-01)

El hero de Celebraciones mostraba la invitación como un bloque rosa solo con texto. Ahora, bajo el nombre, lleva la ilustración del tema elegido (la portada de la primera historia de ese tema, recortada sin el tercio superior vacío) y cambia al cambiar el tema. Sigue diciendo «Muestra: tu invitación final lleva el diseño de tu hijo».

## 175 · Revisión de precios para salir a producción (2026-11-01)

- **Fuente:** documento «Auditoría para salir a producción» y la configuración real de staging (`productPricing`, `eventPricing`, imprentas).
- **Lo que hay:** creación = USD 0,15 de IA por página + USD 17 fijos; impresión = costo de la imprenta + 30 % con mínimo de USD 8; envío al costo; todo en USD. Digital: Mini 18,99 · Corto 19,99 · Clásico y Gran aventura 21,99. Tapa blanda Clásico a EE. UU. (Lulu USD 5,59): 21,20 + 5,59 + 8 = 34,99 más envío. Tapa dura (Lulu 14,94): 44,99. Eventos EE. UU.: diseño 14,99 una vez y piezas de 2,99 a 3,99; «Fiesta digital» 25,15 con 20 % de paquete.
- **Por qué había tres precios:** no eran errores de cálculo, sino lugares que mostraban cosas distintas: 21,99 (digital Clásico, precio de la oferta), 18,99 (digital Mini, «desde» de las tarjetas) y 34,99 (impreso). Se unificó la presentación sin tocar importes: **«Digital desde» es siempre el más bajo que se puede pagar** (la extensión más corta: 18,99), en la home, Familias, Profesionales, catálogo y fichas, e **«Impreso desde» 34,99**. En Eventos, «Invitación desde» pasa de 3,99 (la pieza sola, que no se vende sin el diseño) a 18,98 (diseño + pieza), y «Kit de la fiesta desde» a lo que cuesta de verdad el paquete (25,15).
- **Margen (órdenes de magnitud a validar la primera semana, no medidos):** digital Clásico: 21,99 − IA ≈ 3 − comisión de pago ≈ 0,9 (Stripe) a 2,7 (Gumroad) ≈ 16 a 18 por venta, antes del costo de las vistas previas gratis (≈ USD 0,45 cada una): con 8 % de compra son ≈ 5,6 por venta y con 4 %, ≈ 11. Impreso Clásico: ≈ 25 de margen bruto antes de lo mismo, más reimpresiones y reembolsos.
- **Riesgo principal:** no es el precio sino la conversión de la vista previa y el costo de adquisición. Medir desde el día uno costo por vista previa, vista previa → compra y costo por pedido.

### 175b. Eventos: ilustración completa y valor agregado explicado (2026-11-01)

- La invitación de muestra del hero deja de recortar el dibujo: es la portada completa del tema y el texto («¡Estás invitado!», el nombre en arco y «cumple años») va en su tercio superior vacío, con la tinta de cada portada.
- Sección nueva «Su cara, en toda la fiesta» antes de los productos: de la foto al personaje y al kit completo, con tres puntos (el mismo protagonista en cada pieza, el nombre de cada invitado en las etiquetas, y sin foto se dibuja con sus rasgos). Usa imágenes de muestra, nunca fotos de menores.

## 176 · Salir a producción: SEO y entorno (PR 1 de la lista de salida)

- **Fecha:** 2026-11-01.
- `/familias` tiene título, descripción y canónica propios (antes heredaba los de la home y Google la ignoraba); `/historias` (buscador general) apunta su canónica al catálogo de Familias para no duplicar contenido; se agregan `favicon.ico` (16, 32 y 48 px), `/manifest.webmanifest` e íconos de 192 y 512 px.
- **robots.txt:** en producción permite todo salvo las cuentas; depende de `NEXT_PUBLIC_SITE_ENV=production`. **Hay que confirmar esa variable en producción** y, de paso, que el sitemap use `storynido.com`.
- **Sin hacer todavía:** 301 de `/historias` (se resolvió con la canónica), descripción propia de las páginas legales, datos estructurados de producto y de preguntas, caché ISR y una instancia siempre encendida, monitor de errores, prueba de GA4 y Meta Pixel, CSP del proveedor de pago, fecha límite del impreso para Navidad.

## 177 · Errores del navegador en el log propio, eventos de conversión y ajustes de Eventos

- **Fecha:** 2026-11-01.
- **Errores del navegador (sin tercero):** `POST /v1/events/client-error` (público, sin sesión) registra con severidad de error en el log del servicio —donde ya miran Error Reporting y las alertas— el mensaje, el seguimiento, la ruta y el idioma, sin usuario ni IP. El navegador limpia antes de mandar (sin correos, parámetros de búsqueda ni ids largos, ruta con `:id`) y manda hasta 5 por visita (`ClientErrorReporter`, y los `error.tsx`).
- **Producción con `minInstances: 0` por ahora** (decisión de Sebastián): vuelve a 1 cuando haya tráfico de anuncios.
- **Invitación del hero de Eventos:** el texto va en su propio panel (ya no se sale de la franja del dibujo) y la ilustración muestra su parte inferior sin recortar al personaje; en el primer tema aparece la foto de muestra del mismo chico («Su foto →»), para ver el paso de la foto a la invitación. Texto en inglés: «is having a birthday!» (antes «is turning a year older», que suena a un año).

## 178 · Eventos: hero de la opción B, textos de la home, envíos y fecha límite de Navidad

- **Fecha:** 2026-11-01.
- **Hero de Eventos (opción B elegida por Sebastián):** «El kit de la fiesta, con su cuento incluido», tres razones, precio del kit completo (25,15 en EE. UU.) y la foto del kit; sale la invitación interactiva (confundía y daba protagonismo a lo gratis). El botón pasa a «Diseñar mi kit»; ver cómo queda la invitación sigue siendo parte del creador, sin cuenta.
- **Textos:** la tarjeta de Celebraciones en la home y la FAQ del kit ya no hablan de «bautismos, comuniones y egresos: un diseño, muchas copias» ni de licencia de copias; «Disponible en todo el mundo» → «Digital en todo el mundo; impreso en los países donde enviamos».
- **Envíos:** `catalogCountries` indica qué países tienen imprenta probada (`printed`); la página de envíos lista esos países y dice que en el resto va el libro digital.
- **Navidad:** la ficha avisa, de mediados de octubre al 23 de diciembre, hasta qué día hay que pedir el impreso para que llegue antes del 24 en el país elegido (`lastOrderDay`: producción + peor caso de envío), o que ya no llega y el digital sí.

## 179 · Eventos de conversión sin pasos nuevos (autorizado por Sebastián)

- **Fecha:** 2026-11-01.
- `preview_created` (la muestra quedó lista, una vez por libro), `begin_checkout` (la primera vez que hay precio para el libro) y `purchase` (el pedido ya está pagado, una vez por pedido). Son eventos que escuchan `Analytics`: solo salen con consentimiento, llevan valor, moneda, línea y el id opaco del pedido, y **nada del niño ni de la persona**. No agregan ningún paso ni clic a quien compra y no tocan el flujo de pago.
- **GA4:** los tres, con `page_location` y `page_referrer` genéricos (la dirección real lleva el id del libro o del pedido); el bloqueo de las rutas privadas se levanta solo mientras sale el evento.
- **Meta:** solo `Purchase` (valor y moneda). **Limitación:** el píxel de Meta manda la dirección de la página, que en esa pantalla (`/order/<id>`) lleva el id del pedido (opaco, de una página que exige sesión). Si no se quiere ni eso, se apaga ese evento.
- Cada evento se manda una sola vez por libro o pedido (clave en `localStorage`, con try/catch).
- También: portada de muestra de Familias igual a la historia real («La gran aventura espacial de Tomás»), descripción propia de las páginas legales y el consentimiento de la foto que ya existía (versión y registro en el servidor).

## 180 · Términos y privacidad ampliados (borrador de trabajo)

- **Fecha:** 2026-11-01.
- Sebastián pidió redactarlos («confío en ti»). Se ampliaron en español, inglés y portugués: base legal de cada uso, niños (cuentas solo de adultos, sin recopilar datos de niños), inteligencia artificial (Google Vertex AI, sin usar los datos para entrenar), transferencias internacionales, qué pasa con los datos al borrar la cuenta, reclamo ante la autoridad (URCDP en Uruguay, ANPD en Brasil), precios en USD, reembolsos de un libro hecho a medida, licencia de copias del kit, uso educativo de Profesionales y ley aplicable (Uruguay, sin perjuicio del consumidor).
- **Siguen siendo un borrador, no asesoramiento legal.** Antes de vender conviene que los lea un abogado y completar el **domicilio legal y el número de empresa (RUT)** de StoryNido SRL, que no están en el repositorio. Los impuestos (IVA en la UE, impuesto de venta en EE. UU.) los decide el contador o el proveedor de pagos.

### 180b. Foto del libro impreso en Familias (2026-11-01)

Sección «Un libro de verdad, para tener en las manos» en Familias, con una foto de muestra (`heroes/libro-impreso.webp`, USD 0,17 con `gemini-3-pro-image`, con la portada real de «La gran aventura espacial» como referencia y un prompt de cámara: luz natural, grano, migas, taza, mano de un niño sin cara). **Es una foto generada con IA y dice «Foto de muestra»: hay que reemplazarla por una foto real del primer libro impreso antes de producción.** También se recomprimieron los hero (de 266, 325 y 244 KB a 91, 118 y 67 KB) y las fuentes pasan a su versión variable (4 archivos en lugar de 9).

### 180c. Checkout: aviso de Navidad sin pasos nuevos (2026-11-01)

En el checkout del impreso, de mediados de octubre al 22 de diciembre aparece una línea que dice si el envío llega antes del 24 de diciembre (a tiempo, en riesgo o no llega), con la ventana estimada y la alternativa digital. No pide ninguna fecha ni agrega pasos; la fecha del regalo opcional sigue como estaba.

### 181. «Le encanta»: tres temas para las historias nuevas (2026-11-01)

Se suman «Los momentos de la vida» (nacimiento, pañal, diente, cumpleaños, Navidad, hermanito, mamá y papá), «Las emociones» (enojo y calma) y «Misterios y juegos» (detectives y videojuego): las 9 historias nuevas ya aparecen en algún tema. Antes los contadores eran 1, 4, 2 y 2.

### 181b. Historias: sin buscador hasta tener más historias (2026-11-01)

El catálogo oculta el buscador mientras la línea tenga menos de 40 historias (`SEARCH_MIN_STORIES`): con 24 alcanzan el filtro por edad y los temas. El buscador sigue funcionando si se llega con `?q=` y reaparece solo al llegar a las 40.

## 182 · Catálogo de historias: filtros a la izquierda (opción B) y sin campo de nombre

- **Fecha:** 2026-11-01.
- Sebastián eligió la opción B: columna lateral con «¿Para quién es?» (edad, con contador) y los temas de «Le encanta», y las historias a la derecha en tarjetas más chicas (2, 3 y hasta 4 por fila). En el celular los filtros pasan arriba.
- **Sale el campo «¿Cómo se llama?»** del catálogo y de la ficha, y las portadas vuelven a mostrar siempre el nombre del elenco: un nombre escrito podía quedar sobre un dibujo de otro género (por ejemplo, «Luis» sobre una nena). La demo de la landing de Familias sigue con su propio campo, con el aviso de que es un ejemplo. Queda sin uso el componente `VisitorNameField` y el hook `useVisitorName`, para retomarlos cuando nombre y dibujo puedan coincidir (por ejemplo, eligiendo antes el personaje).
- El buscador sigue oculto hasta las 40 historias (decisión 181b).

### 182b. Menú de Familias: acceso directo a Familias (2026-11-01)

El desplegable de Familias (y el de «Explorar» con sesión) arranca con «Inicio de Familias», que lleva a la landing, antes de «Todas las historias» y las etapas de edad.

## 183 · Familias: «Un universo de aventuras» con pestañas por edad (opción 2)

- **Fecha:** 2026-11-01.
- Sebastián eligió la opción 2: cuatro pestañas (Bebés, Pequeños, Lectores, Grandes lectores) y cinco historias de Familias de cada edad por fila (`AgeTabs`, con los paneles armados en el servidor y la pestaña «Pequeños» abierta). Salen las siete cajas de temas de esa sección; los temas siguen en el filtro del catálogo. «Ver todas las historias» lleva al catálogo.

## 184 · Profesionales: dos colecciones nuevas y las cuatro actuales a cuatro historias (auditoría de mercado)

- **Fecha:** 2026-11-01.
- **Fuente:** el documento «Profesionales: auditoría y estudio de mercado» (P0 de contenido).
- **Colecciones nuevas:** «Calmarme y regularme» (el rincón de la calma, respiro como un globo, mi termómetro verde-amarillo-rojo, cuando todo es demasiado ruido) e «Historias sociales para el día a día» (cuando cambia el plan, voy al supermercado, los ruidos fuertes, mi rutina de la mañana). «Prepararse para algo nuevo» pasa a llamarse **«Anticipar lo que viene»**.
- **Cuatro por colección:** Motivar la lectura (+ las letras de mi nombre, el sonido escondido, detective de palabras), Emociones (+ hoy estoy triste, lo que siento en el cuerpo y «El volcán del enojo», que ya existía en Familias), Frustración (+ me equivoqué y no pasa nada, esperar mi turno y «Chau pañal») y Anticipar (+ voy al médico y me vacunan y «Hermano mayor»). Las tres de Familias suman `professionals` como segunda línea.
- **16 historias nuevas** en es/en/pt, con chico genérico y título sin nombre, y 16 portadas en Minimalismo gráfico (**USD 1,08**, `gemini-3.1-flash-image`).
- **Sin hacer de ese documento:** guía para el profesional en PDF por historia (cambio en la generación), modo historia social con ilustración literal, versión para proyectar y en blanco y negro, precio profesional y packs de créditos con factura, libro de la clase, mejoras de la landing y **la persona con título que revise el contenido** (la tiene que aportar Sebastián). Hasta que alguien la revise, estas historias son borradores: conviene decirlo en la landing o revisarlas antes de venderlas.

## 185 · Las cuatro landings terminan con el mismo llamado a la acción

- **Fecha:** 2026-11-01.
- Home, Familias, Celebraciones y Profesionales cierran con la misma banda (`LandingFinalCta`: icono de regalo, título, texto y el mismo botón grande), cada una con su propio texto: Home «Elige tu línea y empieza gratis», Familias «Una historia para recordar siempre.», Celebraciones «Que cada invitado se lleve un recuerdo de la fiesta» y Profesionales con su título y un texto sobre cuentos para cada chico que acompañan, sin datos clínicos. La tarjeta de garantía de la home deja de llevar botón (ya no se repite).

## 186 · Eventos: auditoría de mercado (P0 de imágenes y promesa)

- **Fecha:** 2026-11-01.
- **Fuente:** el documento «Eventos: auditoría y estudio de mercado».
- **Hecho (P0):** el hero ya no usa la foto generada del kit (traía una etiqueta «Name» en inglés y objetos que el kit no incluye): `PartyKitRender` arma en código, con la ilustración real del cumpleaños, la invitación, el cuento como libro, la guirnalda con el nombre y las etiquetas con el nombre de cada invitado. «Su cara, en toda la fiesta» tampoco muestra la foto de un chico que no existe: un ícono de foto, el personaje ilustrado y el cuento. La promesa del hero ya decía «un cuento por invitado, con el nombre de cada uno en la etiqueta», que es lo que se entrega.
- **Pendiente de decisión (P0, precios):** la invitación sola a precio de entrada (US$ 7 a 12) y precios redondos (hoy 18,98 y 25,15 salen de sumar piezas). Toca el cálculo del checkout del kit, así que se propone aparte.
- **Sin hacer (P1 y P2):** nombre de cada invitado en la tapa del librito con PDF único, confirmación de asistencia con link, piezas nuevas del kit (topper, banderín, cartel, etiquetas de golosinas, fondo de fotos, juegos), temas por edad (primer añito, bosque mágico, circo, fútbol), pack de primera comunión, libritos impresos en packs, libro de la clase, versión para colorear, precio mayorista y ocasiones nuevas.

### 186b. Familias: el nombre en la portada, en el personaje y en el cuento (2026-11-01)

La demo «Escribe su nombre» ya no muestra solo la portada: al escribir el nombre cambia también el personaje (con su etiqueta) y un fragmento del cuento con el nombre resaltado, con una página interior nueva de la misma historia (`secciones/pagina-cohete.webp`, USD 0,07). Título nuevo: «Su nombre, en toda la historia».

### 186c. Familias: sin «Un libro de verdad» ni «Mira antes de comprar» (2026-11-01)

Se quitan de la landing de Familias la sección de la foto del libro impreso (que era una imagen de muestra generada con IA) y la tarjeta de garantía. La página termina en las preguntas frecuentes, el contacto y el cierre común. Los textos siguen en los archivos de idioma por si se retoman con una foto real.

## 187 · Precios coherentes en todo el sitio (Eventos y Profesionales)

- **Fecha:** 2026-11-01.
- **Auditoría:** ningún texto lleva un precio escrito a mano (salen de la configuración y del cálculo del servidor). Las inconsistencias eran de lógica: (1) en Eventos, las sumas de piezas daban 18,98 y 25,15 y la invitación sola era cara frente a las plantillas; (2) en Profesionales, la landing decía «desde 18,99» pero ese perfil paga con 10 % de descuento base.
- **Eventos (EE. UU., USD):** el diseño cuesta **US$ 9,99** e incluye el personaje, el mini cuento y la invitación (`invitation: 0`: incluida, no es un renglón del resumen y el checkout dice «Incluida en el diseño»). Las piezas extra son **en dólares enteros** (agradecimiento 3; actividades, stickers y etiquetas 4) para que **cualquier combinación termine en ,99** (12,99 · 13,99 · 17,99 …) y el **kit completo cueste US$ 24,99**, sin descuento aparte (`bundlePercent` sale; el cálculo del descuento sigue disponible). Dentro del rango de las invitaciones editables (US$ 7 a 12) y del kit de referencia.
- **Profesionales:** la API devuelve `proLengthPrices` (el digital por extensión con el descuento base, redondeado como el checkout) y la landing muestra «desde» con ese valor.
- **Regla general:** «Digital desde» = el digital más barato que de verdad se puede pagar (extensión más corta); «Impreso desde» = tapa blanda Clásico más barata; el catálogo, cada historia, la home, Familias y Profesionales usan las mismas funciones (`lowestPrice`). Nada se redondea en la web: lo que se ve es lo que cobra el servidor.
- **Margen (a validar la primera semana):** el kit de entrada (9,99) deja ≈ USD 6 después de la IA y las comisiones; el completo (24,99) ≈ USD 21, porque las piezas extra son PDF armados en código, sin costo de IA.

### 187b. Home sin la tarjeta «Mira antes de comprar» (2026-11-01)

La tarjeta de garantía («Crea una vista previa gratis… si el libro tiene un error o llega dañado, lo corregimos, lo reimprimimos o te devolvemos el dinero») sale de la home, como ya había salido de Familias. La política de reembolsos sigue en el pie y en las preguntas frecuentes.

### 186d. Eventos: visual del hero, opción 1 (2026-11-01)

Sebastián eligió «el libro, grande y limpio»: la portada del cumpleaños como libro sobre una mancha de color, la invitación asomando detrás y la guirnalda con el nombre colgando arriba. Salen las etiquetas del hero (siguen en el kit y en la landing).

### 188. Perfil del personaje: qué se guarda y qué se borra (2026-11-01)

Habrá una pantalla de perfil por personaje (después del 16 de nov): datos editables (nombre, edad, pronombres, gustos, mascota, mejor amigo), libros hechos con él, botón «Crear un cuento con [nombre]» y estado de la foto con botón para borrarla.

- **Se borra:** la foto original y la ficha derivada, a los 30 días o antes si hace falta (privacidad, sin cambios).
- **Se queda:** el personaje ilustrado aprobado (un dibujo generado, no una foto real) y sus datos. Decidido por Sebastián.
- **Hecho (2026-11-01):** pantalla `/my-stories/characters/[childId]` (es: `/mis-cuentos/personajes/…`), abierta desde el nombre en la solapa Personajes. La API suma `GET /v1/me/children/:childId/profile` (dibujo aprobado del libro más reciente con URL firmada de 30 min, fotos vigentes y cuándo vencen, libros con ese personaje) y `DELETE /v1/me/children/:childId/photos` (borra archivos y registros, deja perfil y dibujo; queda en auditoría). «Crear un cuento con [nombre]» deja el id en `sessionStorage` y el primer paso del wizard lo preselecciona (reutilización que ya existía). Ruta privada: sin analítica y fuera de `robots`.

### 189. Hero de la home «de la foto al libro» y pendientes de la auditoría de landings (2026-11-01)

- **Hero de la home:** el libro impreso de fondo y dos polaroids pegadas con cinta encima, la foto del chico y su personaje dibujado, con rótulos «su foto» / «su personaje» y una flecha (opción C elegida por Sebastián). Las dos imágenes son de muestra hasta tener fotos reales.
- **Franja de Navidad** (`ChristmasDeadline`) también en Home y Familias, arriba del hero, con la fecha límite del país elegido (solo del 15 de octubre al 23 de diciembre y si hay impreso).
- **Textos que prometían de más:** Eventos ya no dice «Sin cuenta ves cómo queda»: dice que se crea una cuenta gratis (Google o enlace al correo) y se ve la muestra antes de pagar. La nota del hero de la home avisa lo mismo. El cuento del kit es «un cuento de recuerdo para imprimir, uno por invitado, con su nombre en la etiqueta»: un PDF que se imprime una vez por invitado.
- **Banner de cookies** de una línea en escritorio (texto y botones lado a lado) y más bajo en celular.
- **No se cambia (a decidir):** que el login conserve historia/tema/línea y que los CTA vayan todos a `/crear`. Hoy el creador pide cuenta en todas las líneas (DECISIONS 106) y el login vuelve a Mis cuentos, nunca al creador (110); revertirlo es una decisión de producto. El precio del carrusel de Instagram (US$ 21,99 contra 18,99 del sitio) se corrige fuera del repo.

### 190. Sistema de fondos de las landings (2026-11-01)

De cinco cremas casi iguales a fondos con un rol (tokens `mint-soft` #e3f2ee, `coral-soft` #ffe6df, `lavender-soft` #eee8fa y `navy`; crema y blanco como base). Cada sección de las landings recibe `tone` (`cream`, `white`, `mint`, `coral`, `lavender`, `navy`) y dos secciones seguidas nunca comparten fondo.

- **Home:** crema · blanco («¿Para quién es?») · menta (cómo funciona) · crema (preguntas) · cierre terracota.
- **Familias:** crema · blanco · **navy** (galería de historias) · crema (enseñanzas) · blanco (la foto) · menta (preguntas) · cierre.
- **Celebraciones:** coral (hero) · crema · blanco · menta · crema · **navy** (temas) · crema · blanco · cierre.
- **Profesionales:** lavanda (hero) · crema · **navy** (precio y descuentos) · menta · blanco · crema · blanco · cierre.
- **Cierre de las cuatro:** banda terracota a todo el ancho con el botón en blanco (`LandingFinalCta`), como en las redes. Sale la tarjeta lavanda.
- **No se tocó:** `--muted` (#fbf1e8) sigue en la app para fondos de interfaz; solo dejó de usarse como fondo de sección. El botón principal sigue coral (probar terracota en una sola landing antes de generalizar) y los títulos siguen en Quicksand (decisión de marca v3).

## 191 — Colecciones y temas en carrusel en móvil

Las tarjetas de colecciones/temas (Celebraciones, Profesionales) se apilaban en móvil y alargaban la página. Ahora, bajo `lg`, son un carrusel horizontal con scroll-snap (tarjeta al 85 %, la siguiente asoma para indicar que hay más); en escritorio siguen en dos columnas.

## 192 — Revisión de pedidos con una página fallida

Un pedido con la página 18 rechazada por moderación quedaba en `qa_failed` sin miniaturas: el admin las leía del resultado del paso, que no existe si el paso falla. Ahora las lee de las tareas por página de la generación vigente: muestra las buenas y marca la fallida con su motivo. «Reintentar» desde `generate_illustrations` ya repinta solo las páginas fallidas; para que no repita la imagen rechazada, la semilla de cada página es distinta en cada pintada (antes era fija: `índice + 1`).

## 193 — Cerrar sesión lleva a la landing

Antes, cerrar sesión dejaba al visitante en la página donde estaba (a menudo una privada de Mis cuentos o Mi cuenta, que lo mandaba a iniciar sesión). Ahora el menú de cuenta y el botón de Mi cuenta lo llevan a la portada del idioma actual.

## 194 — Precios de Celebraciones: dos formas de comprar

Las cuatro tarjetas decían «desde» en la invitación ($9.99) y en el kit ($24.99), como si fueran compras sumables; en realidad el kit digital completo ya incluye la invitación y los cuentos de los invitados, y la invitación sola es el diseño del personaje más la pieza. Ahora la invitación dice «$9.99 · con el diseño del personaje», el kit «$24.99 · incluye invitación, decoración y cuentos», y el subtítulo explica las dos formas de comprar (invitación sola o kit completo) y que el libro del cumpleañero va aparte.

## 195 — Celebraciones: se quita «Packages»

Con «Cuatro regalos, una estrella» ya mostrando las cuatro piezas con su precio, la sección «Packages» repetía lo mismo. Se elimina; el ahorro por kit (si el porcentaje es mayor que 0) y la nota «precios en USD» pasan a la tarjeta del kit y al pie de la sección. El impreso por venir («Fiesta completa») deja de anunciarse en la página, porque no se vende.

## 196 — Revisión: el texto de cada página junto a su ilustración

En la revisión manual, cada miniatura muestra ahora el texto de la página (la portada, el título), para detectar errores de texto y de imagen a la vez. Queda pendiente la vista previa del libro maquetado completo (tapa incluida), que hoy solo existe después de `quality_check`.

## 197 — Admin: menú por áreas y antigüedad en la cola de revisión

Primeras dos etapas de la auditoría del admin: el menú lateral pasa de una lista plana de 24 secciones a siete áreas (Producción, Logística, Atención, Marketing, Administración, Contenido, Sistema), con Resumen arriba y las mismas pantallas y rutas; la búsqueda sigue filtrando y mantiene los grupos. La cola de Revisión manual muestra cuánto lleva esperando cada pedido (en rojo desde las 48 h). «Calidad y canales» queda en Producción hasta dividirse. No incluido todavía: unificar las cifras de Resumen contra Pedidos/Calidad, traducir los códigos técnicos, aclarar la etiqueta del margen, portadas por área, facturación/pagos reales/exportación y permisos por área.

## 198 — Sin manifest: la web móvil no se instala como app

El manifest (`display: standalone`) hacía que el navegador del celular ofreciera instalar StoryNido como app. Por ahora solo existe la web móvil: se quita el `manifest.webmanifest` y su enlace. Se conservan los íconos (favicon, 192 y 512 px). Si más adelante se quiere una app instalable, se vuelve a agregar junto con su experiencia sin conexión.

## 199 — Revisión: libro completo (PDF) con tapa, aunque falte una página

Un pedido trabado en una página no permitía ver cómo saldría el libro: la maqueta (`layout_pdf`) solo corre después del control de calidad. El admin tiene ahora «Armar libro completo (PDF)» en los pedidos en revisión o listos: el worker (evento `order.preview_book`, sin tocar el estado del pedido ni gastar IA) maqueta el PDF digital con las ilustraciones que existan y un marcador rosa donde falte alguna, y lo guarda en `pdfs` como `review-preview.pdf` (campo `reviewPreview` del pedido, con las páginas faltantes y los textos que no entran). El detalle del pedido muestra el enlace (15 minutos) y los avisos. Es el digital: no reemplaza la prueba de la imprenta.

## 200 — Revisión manual: la foto y el personaje a la vista

Para revisar si el libro se parece a la persona, el detalle de un pedido en revisión manual (`qa_failed`) muestra las fotos que subió el adulto (si no se borraron a los 30 días o a pedido) junto al personaje aprobado (la lámina congelada del pedido, o la de la vista previa). Mismo criterio que las ilustraciones: solo en revisión, enlaces de 15 minutos, nunca en la lista de pedidos ni en otros estados. Sustituye el «sin datos del niño» de la cola.

## 201 — Idioma y país de la cuenta: solo se imponen si los eligió la persona

Al iniciar sesión, el país y el idioma guardados en la cuenta se aplicaban siempre en el dispositivo (cookies de elección) y mandaban sobre la IP. Pero al crear la cuenta se guardaba lo que se había deducido en ese momento (por ejemplo inglés y Estados Unidos al probar desde un link en inglés), y desde entonces cada inicio de sesión desde Argentina volvía a fijar inglés y «Christmas in United States». Ahora el perfil lleva `localeChosen` y `countryChosen`: los escribe solo «Mi cuenta» al cambiar el idioma o el país, y solo esos valores se aplican al iniciar sesión. Las cuentas existentes no tienen la marca, así que vuelven a guiarse por la IP.

Además, las reglas de Firestore solo aceptaban siete países en el perfil (MX, US, ES, CO, CL, PE, BR): crear o editar el perfil con Argentina (u otro país) se rechazaba. Ahora vale cualquier código ISO de dos letras; el catálogo de países lo sigue gobernando la API.

## 202 — Sin aviso de idioma: se entra en el del país y se cambia en la configuración

Se elimina el aviso «Este sitio también está en español» que se mostraba al abrir un link en otro idioma. La entrada por la raíz ya usa el idioma del país de la IP (o del navegador); un link directo a /en o /pt se respeta tal cual, sin preguntar ni fijar nada; y el idioma (y el país) se cambian a mano desde el pie, el selector de idioma o «Mi cuenta», y esa elección sí se recuerda (DECISIONS 122 y 201).

## 203 — Menú Familias: «Todas las historias» como un filtro más

En el desplegable de Familias, «Todas las historias» tenía el mismo peso que «Inicio de Familias» (ícono y descripción) y competía con la landing. Ahora es una fila compacta, igual que las edades, y la única entrada destacada es el inicio de Familias.

## 204 — Familias: la edad elegida se ve sobre la banda navy

La pestaña de edad seleccionada se pintaba en el color del texto (navy) y desaparecía sobre la banda navy de la galería. Ahora la elegida es un botón durazno con texto navy y sombra; las demás siguen en blanco.

## 205 — Creador: al ajustar la lectura no se desmarca el formato

En «¿Cómo lo van a leer?», cambiar la cantidad de texto o el nivel en «Ajustar la lectura» dejaba una combinación que no coincidía con ninguna tarjeta, y las tres quedaban sin marcar (parecía que se había borrado la elección). Ahora queda marcada la tarjeta más parecida (primero por extensión, luego por cantidad de texto y nivel) y el aviso «Ajustado a mano» explica que se modificó. Además, «Sugerido para N años» muestra lo del formato recomendado, no lo que está elegido en ese momento.

## 206 — Creador: acentos más actuales (menos vino y lavanda)

El creador combinaba rojo vino y lavanda en casi todo (progreso, pasos, fichas, selección) y se sentía anticuado. Ahora: la barra de progreso es más fina y en coral claro; los pasos y las fichas de lo elegido (historia, enseñanza, rasgos) son blancos con borde fino y letra navy; el paso activo y la opción seleccionada van en navy (tarjetas con borde y tilde navy, chips rellenos); las etiquetas de línea conservan su color de fondo pero con letra navy. El rojo vino queda para el botón principal, los enlaces y los avisos.

## 207 — Integraciones: una fila por imprenta

La lista de proveedores de impresión llega como texto separado por comas («gelato,cloudprinter,lulu») y el panel la probaba como si fuera una sola imprenta, con el error «no está activa». Ahora se separa y hay una fila y una prueba de conexión por imprenta.

## 208 — Personajes: «Editar» abre el perfil completo, con la foto

En Mi cuenta → Personajes, «Editar» abría un formulario con solo nombre y edad. Ahora lleva al perfil del personaje (DECISIONS 188), donde se edita todo (nombre, edad, gustos) y se ve el dibujo aprobado, el libro hecho con él y, si subió fotos, las fotos vigentes (miniaturas; se borran a los 30 días o con «Borrar la foto»). Si el personaje se armó con rasgos y sin foto, lo dice y muestra solo el dibujo.

## 209 — Una muestra que falla no gasta el cupo diario

Cada intento de crear la vista previa reservaba un lugar del cupo diario (3 por persona) antes de llamar a la IA, y si la IA fallaba el lugar no se devolvía: tras tres fallos, la persona veía «Llegaste al límite… podrás crear otra mañana» sin haber recibido nunca una muestra. Ahora, si la generación falla por un error de IA, se devuelve el lugar (de la persona y de la IP). Los rechazos por límite no devuelven nada.

## 210 — El motivo real de una falla de IA queda en Auditoría

Cuando falla la creación de la muestra, la persona ve un aviso genérico y el motivo real (cuota o bloqueo de Vertex, modelo no disponible, error del proveedor) solo quedaba en los logs de Cloud Run. Ahora se guarda una entrada `ai.error` en la auditoría (libro, dónde falló, tipo y mensaje de hasta 500 caracteres), visible en Admin → Auditoría. No incluye datos del niño.

## 211 — Muestra fallida: causas halladas en los logs de staging y arreglos

Con acceso de lectura a los logs de staging se vieron tres causas distintas detrás del mismo aviso genérico:

1. **Foto bloqueada por seguridad** al describir al personaje (`[vertex] ficha del personaje: bloqueado por seguridad`, 2 veces): el modelo se niega con algunas fotos de menores. Sin arreglo en el código; el modo «sin foto» (rasgos) lo evita.
2. **Nombre con tildes cambiadas**: la persona escribió «Angelica», el modelo escribió «Angélica» dos veces y la muestra fallaba con «No logramos escribir el nombre tal cual». Ahora, si la única diferencia son las tildes, el texto se corrige al nombre tal cual lo escribió la persona (`repairNameAccents`); otras variantes siguen siendo un problema.
3. **Memoria de la API**: una instancia superó los 512 MiB (516 MiB) mientras procesaba imágenes. La API pasa a 1 GiB en Terraform (hay que aplicarlo).
   Además, los intentos fallidos agotaban el cupo diario (DECISIONS 209) y daban «Llegaste al límite»: se reinició el cupo de staging y los fallos ya lo devuelven.

## 212 — Foto rechazada por la IA: se informa el motivo y se ofrece otro camino (sin aflojar la seguridad)

Cuando Vertex bloquea la foto de un niño al describir al personaje:

- El mensaje de error ahora incluye los códigos del bloqueo (`blockReason`, `finishReason` y las categorías marcadas, sin contenido) para saber qué filtro actuó; queda en los logs y en Auditoría (`ai.error`).
- La persona ya no ve «no pudimos generar las ilustraciones» sino un aviso propio (`photo_unreadable`): probar otra foto (de frente, bien iluminada, solo el rostro) o elegir los rasgos del personaje; y ese intento no cuenta para su límite diario.
- **Decisión: no se aflojan los filtros de seguridad** (siguen en el nivel más estricto) ni se envían las fotos a otro proveedor para esquivar el bloqueo. Son fotos de menores, se suben con autorización del adulto, y la seguridad va antes que la tasa de éxito. Queda descartado aflojar umbrales y cualquier respaldo con otro modelo mientras no se revise su política de datos.

## 213 — La foto se verifica con la IA al subirla

Además de las comprobaciones de siempre (formato, tamaño, una cara, luz, nitidez), al subir la foto se pide la ficha del personaje, la misma que pide la muestra. Si la IA rechaza la foto, se trata como cualquier foto inválida: se borra el original en el momento, no se agrega al borrador y se le pide a la persona otra foto o elegir los rasgos (motivo `unreadable`). Si la IA la lee, la ficha queda guardada con la foto y la muestra la reutiliza (no se paga dos veces). Si la IA no responde (caída o presupuesto diario agotado) no se rechaza la foto: se lee después. El costo se registra en el presupuesto diario. No se tocan los filtros de seguridad (DECISIONS 212).

## 214 — Primeras acciones de la auditoría de conversión (sesión iniciada)

De la auditoría de producto y conversión (23 acciones priorizadas) se aplican las de impacto alto y esfuerzo bajo:

- **Nombre del chico en el creador** (acción 4): las tarjetas de historias, el chip de lo elegido y el resumen usan su nombre («Toto y el valle de los dinosaurios») en lugar del del personaje de ejemplo. La portada ilustrada sigue con el elenco (DECISIONS 157: un nombre escrito podría no corresponder al dibujo).
- **El checkout muestra el libro** (acción 1): portada y título del cuento aprobado arriba de «Tu libro».
- **CTA de la muestra** (acción 10): «Elegir formato» pasa a «Quiero este libro».
- **«Para mi hijo»** (acción 15): «Un cuento para un chico especial» (abuelos, tíos y quien regala también compran).
- **Personajes duplicados** (acción 8, parte): el selector de protagonista muestra uno solo por nombre y edad; y borrar un cuento avisa que el personaje sigue guardado (borrar un borrador no borra al personaje: eso se hace en Personajes).
  Quedan para después, en este orden: total con envío antes de la dirección (2, 3), kit completo preseleccionado y alineado con la landing (5), aviso del límite diario antes de bloquear (7b), Mis cuentos con portada y estado (9), y el resto de las acciones medias y bajas del informe. La pasada en móvil sigue pendiente.

## 215 — Muestra, dirección, Mis cuentos y portadas: ajustes pedidos en la revisión

- **Muestra:** el botón «Quiero este libro» va debajo del libro, más grande (alto 56 px, texto grande), y recién después la encuesta de mejoras. El cuadro «Qué cambia en el libro final» se rediseña: etiqueta «Personaje aprobado» en verde, la regeneración restante como una píldora, y tres puntos con ícono (páginas, marca de agua, edición) en lugar de tres párrafos.
- **Dirección de envío:** el estado solo es obligatorio donde las imprentas lo exigen (México y EE. UU.); en los demás países es opcional y se llama como corresponde («Provincia» en Argentina, «Departamento» en Colombia, Perú y Uruguay, «Región» en Chile, «Provincia, departamento o región» si no hay una etiqueta propia). «Colonia, piso o depto.» queda solo para México; los demás ven «Piso, depto. o barrio». La confirmación del domicilio ya no muestra el nombre de quien recibe: solo calle, ciudad, estado, código postal y país.
- **Mis cuentos:** un borrador cuya muestra se está dibujando muestra un círculo girando y «Ilustrando la portada y las primeras páginas…» y se actualiza solo cada 6 segundos; con la muestra lista, «Muestra lista». Una generación de más de 10 minutos se da por colgada y no muestra el círculo.
- **Portadas:** los títulos sobre las portadas usan Fraunces, la misma tipografía del libro impreso y del PDF, en lugar de Quicksand (más de libro y menos de interfaz).

## 216 — Ninguna página sin ilustrar; ropa según la situación; borrar proyectos

- **Ilustraciones que no pasaban la moderación:** hasta ahora, una escena que la moderación rechazaba una y otra vez dejaba el libro con páginas sin ilustrar y mandaba el pedido a revisión manual. Cada reintento de una página (4 como máximo, 2 generaciones cada uno) pide ahora una escena más simple: 1 normal; 2 sin texto legible (carteles, relojes, tapas) y manos simples; 3 con el protagonista como única persona y fondo limpio; 4 solo el protagonista en un entorno simple del mismo lugar. La moderación nunca se salta: lo que cambia es lo que se pide dibujar.
- **Una página fallida ya no frena a las demás:** el paso espera a que todas terminen, así las buenas quedan pintadas y «Reintentar» solo repinta las que fallaron. En el admin, una página que no llegó a pintarse lo dice («el pedido se detuvo antes de terminarla»).
- **Ropa:** el personaje lleva el mismo conjunto durante una escena o un día y lo cambia solo si la actividad, el lugar o el clima lo piden (deporte: ropa deportiva con short; natación: traje de baño; dormir: pijama; frío: abrigo; fiesta: ropa de fiesta); nunca pantalón largo para jugar al fútbol en verano. La ficha del personaje pasa de «suele usar X» a «conjunto de todos los días: X, si va con la escena».
- **Mis cuentos → Tus proyectos (Profesionales):** cada libro que no se pidió puede borrarse, con confirmación en la fila; un proyecto que se queda sin libros desaparece de la lista.
- **Alertas:** en staging se apaga el mail de «pedido en revisión manual» (producción lo conserva).

## 217 — Cierre de las acciones pendientes de la auditoría de conversión

- **Kit completo preseleccionado** (Celebraciones): el checkout del kit arranca con todas las piezas marcadas y una línea que dice «Kit completo: invitación, decoración y un cuento para cada invitado, US$ X» (el mismo precio de la landing); se desmarca lo que no se necesite. En una recompra se conserva lo que ya estaba.
- **Aviso del límite diario antes de bloquear:** el resumen antes de crear la muestra dice «Hoy te quedan N muestras gratis»; con 0, el botón se desactiva y explica que el cuento quedó guardado para terminarlo mañana. La API lo informa en `previewsLeftToday`.
- **Envío estimado antes de la dirección:** `GET /v1/catalog/shipping-estimate` cotiza una dirección de ejemplo del país (AR, MX, US, ES, CL, CO, PE, BR, UY) con las mismas imprentas y lo guarda 12 horas; el checkout muestra «Envío estimado: unos US$ X, total unos US$ Y, llega en N a M días hábiles; se confirma con tu dirección». Es una referencia: el precio exacto sigue saliendo con la dirección real.
- **Lulu y los datos del destinatario:** el teléfono ya es obligatorio en el pago y el documento fiscal sigue siendo opcional (con él se puede usar una imprenta más económica). Cuando Lulu no cotiza por falta de esos datos, el pedido guarda un motivo legible en lugar del error crudo; el resto de las imprentas cotiza igual.
- **Pasada en móvil:** solo las páginas públicas se revisaron a 390 px de ancho; el creador, la muestra y el pago con sesión iniciada siguen sin revisar en móvil.

## 218 — Teléfono obligatorio y carga desde el admin; ilustraciones y maqueta en el pedido de prueba

- **Teléfono obligatorio en todos los países:** Cloudprinter rechazó un pedido de Argentina por falta de teléfono («required parameter phone is missing»). El pago ya lo pedía pero lo dejaba vacío; ahora la validación (`addressProblems`) lo exige en cualquier país, en la web y en la API.
- **Corregirlo en un pedido ya hecho:** en el admin, un pedido en revisión o listo sin teléfono muestra «Teléfono: Falta» y el botón «Cargar teléfono» (`POST /v1/admin/orders/:id/shipping-contact`, solo con el pedido en `qa_failed` o `ready`); queda en la auditoría solo como «teléfono cargado», sin el número. Después se reintenta la entrega.
- **Personas secundarias:** el plan de la historia fija género y aspecto de quienes se repiten (el profesor, un compañero) y todas las páginas los dibujan igual.
- **Worker con 4 GiB y 2 pedidos a la vez:** la maqueta del impreso (30 ilustraciones a 2K) superaba los 2 GiB. Aplicado en staging con `gcloud run services update` (el valor de Terraform ya es el mismo).

## 219 — «Tus proyectos» solo con proyectos profesionales

En Mis cuentos, el bloque de Profesionales («Tus proyectos», el descuento por volumen y «Todavía no tienes proyectos») aparecía para cualquier cuenta marcada como profesional, aunque nunca hubiera creado un proyecto. Ahora solo se muestra cuando ya hay al menos un proyecto profesional; hasta entonces Mis cuentos queda igual de simple que para Familias y Celebraciones.

## 220 — Con sesión, el logo y el ingreso llevan a la home

La home con sesión (hero según el estado de cada persona, PR #1) tiene que ser a donde se llega: el logo del navbar con sesión y el destino tras iniciar sesión (enlace mágico o Google) pasan de Mis cuentos a `/`. Mis cuentos sigue en el navbar y en el menú de la cuenta. Cambia lo dicho en DECISIONS 110, 115 y 152 sobre el logo y la caída tras el ingreso; sigue valiendo que solo se vuelve a un pago o a un pedido, y que el ingreso nunca lleva al creador ni a los ajustes.

## 221 — Navbar con sesión: «Crear» como botón y avatar neutro

En el navbar de quien tiene sesión, «+ Crear» se veía como un enlace más (el estilo de botón coral nunca se aplicaba: apuntaba a un contenedor que ya no existía) y el avatar de la cuenta llevaba el color de la marca, compitiendo con él. Ahora «Crear» es un botón coral relleno y el avatar es gris azulado suave, de un solo color. `NavMenu` acepta `triggerClassName` para estilar el botón que abre el menú.

## 222 — Mis cuentos más simple y Mis pedidos en su propia página

- **«¿Qué quieres crear?» (las tres tarjetas «Comenzar»)** solo se muestra en Mis cuentos cuando la persona todavía no tiene cuentos en proceso ni pedidos; después, el botón «Crear» del navbar y la home con sesión ya llevan al siguiente paso, y las tarjetas dejaban los borradores abajo.
- **Pedidos** pasa a su propia página, `/mis-pedidos` (`/my-orders`, `/meus-pedidos`): la lista en vivo con su estado, la cronología y «Pedir de nuevo»; sin pedidos dice que todavía no hay. «Pedidos» del navbar y del menú de la cuenta apuntan ahí (con el contador de pedidos en curso). Mis cuentos queda para borradores, personajes y proyectos profesionales. La página es privada (sin analítica y fuera de los buscadores).

## 223 — Creador de Celebraciones: las preguntas de una fiesta, en las 4 etapas de siempre

El creador de Celebraciones era el formulario de Familias con otro nombre y no reflejaba lo que promete su landing. Se mantienen las 4 etapas, `WizardShell` y las tarjetas; cambian las preguntas. El objetivo es que quien organiza una fiesta con fecha vea su muestra y pague en la misma sesión.

- **Personaje:** nombre, edad que cumple, cómo nos referimos al protagonista (opcional; evita un cuento con el género equivocado) y foto o rasgos. Sin gustos, mascota ni amigo.
- **Aventura (paso `party`):** temática entre las 6 de la landing (llega elegida con `?tema=`), qué celebran, fecha y lugar. La historia y el estilo ya no se preguntan: salen de la temática y de la edad (`party.ts`).
- **Ajustes (paso `kit`):** kit digital completo (marcado) o solo la invitación, dedicatoria del cuento de recuerdo y tono de la invitación. Los precios son los mismos de la landing y el pago (`eventPricing`).
- **Vista previa:** resumen, aprobación del personaje y muestra gratis con la invitación armada en código con la portada aprobada (no genera imágenes ni gasta IA) y el cuento de recuerdo. Ahí mismo se ofrece el libro del cumpleañero (ahora no, digital o impreso) y un enlace para abuelos y tíos, sin datos del niño.
- **El libro del cumpleañero se paga aparte:** cada pedido es de un solo libro, así que no se suma al total del kit (el prototipo sí lo sumaba). Lo elegido queda en `event.bookChoice` y el libro se crea desde el pedido, con el botón que ya existía.
- **Al pago** llegan marcado lo elegido y el lugar; se pueden cambiar. «Solo la invitación» sigue incluyendo el mini cuento, porque el diseño lo trae (DECISIONS 187).
- **Tono:** los textos viven en `INVITATION_TONE_COPY`, usados por la muestra y por el PDF. `fun` es el texto de siempre, así los pedidos anteriores no cambian. Las ocasiones que no son cumpleaños conservan sus textos.
- **Reglas de Firestore:** `validEvent` aceptaba solo `birthday`, de modo que elegir bautismo, comunión o egreso fallaba al guardar; ahora acepta las 4 ocasiones y los campos nuevos. **Hay que desplegar las reglas junto con la web**, si no el creador no puede guardar `party` ni `kit`.
- **Borradores existentes:** `party` y `kit` van al final de `WIZARD_STEPS` para no mover el índice histórico; un borrador parado en un paso que Celebraciones ya no tiene retoma en la fiesta. Familias no cambia, salvo los nombres de etapa en español («Personaje», «Aventura», «Vista previa»).

## 224 — Creador de Profesionales: se parte de la situación a trabajar

Mismas 4 etapas y mismos componentes que Familias y Celebraciones (DECISIONS 223), con las preguntas de quien acompaña a varios niños. El objetivo es que el profesional vuelva por cada niño que atiende.

- **Personaje:** un solo alias, que es también el nombre del cuento (antes eran dos campos), edad, foto o rasgos con «Sin foto» recomendado y rasgos opcionales, con el aviso de no cargar diagnósticos. Un proyecto anterior con alias y nombre distintos conserva su nombre mientras no cambie el alias. Con foto sigue la autorización del tutor, sin cambios.
- **Aventura (paso `focus`):** colección, objetivo principal y cuento base. Los tres son obligatorios.
- **Ajustes (paso `reading`):** extensión, cantidad de texto y nivel de lectura por separado y a la vista, con lo sugerido para su edad y el aviso de material educativo no clínico. El estilo no se pregunta: sale de la historia. «Repetir configuración» conserva lo copiado.
- **Extensión inicial:** arranca en Mini (decisión de Sebas), no en la que Familias sugiere por edad: a los 6 años era Gran aventura, de 32 páginas, y subía el precio frente al «desde» de la landing. La cantidad de texto y el nivel siguen la edad.
- **Landing:** prometía regenerar la ilustración de cada página, pero la muestra ilustra la portada y las primeras páginas, con un límite de regeneraciones. Se ajustó el texto (decisión de Sebas) en lugar de ampliar el límite, que gasta IA.
- **Vista previa:** el texto editable y la nueva ilustración por página que ya existían, precio profesional de su extensión, una línea sobre el descuento por volumen sin cifras y el aviso no clínico.
- **Objetivos:** el objetivo sale de los temas de la colección, pero el servidor solo aceptaba los de la historia cuando esta tenía propios, así que se habría descartado sin aviso. `storyGoalOptions` acepta ambos. Siguen siendo textos del catálogo: no entra texto libre al prompt.
- **No se agrega** pregunta de disciplina ni ficha para el adulto. Enseñanzas, recuerdos y dedicatoria salen de esta línea.
- **Borradores existentes:** retoman en `focus`. **Hay que desplegar las reglas de Firestore junto con la web** (`focus` y `reading` son pasos nuevos) y la API (`storyGoalOptions`).

## 225 — Calidad antes de salir: control de clones, secundarios distinguibles, zona de texto y créditos

Dos evaluaciones del 2026-11-03 (kit de Celebraciones y cuento de Profesionales) repiten los mismos defectos. Antes del live se corrige lo que se arregla con instrucciones y sin tocar el pipeline:

- **Revisor de páginas:** un clon o gemelo del protagonista en el fondo, o un niño que ocupa su lugar, es `repair` (se regenera la ilustración), no `human_review`. Revisión humana queda para contenido inapropiado, datos sensibles o problemas del texto. Antes, una portada con un clon quedaba trabada en revisión manual.
- **Dirección de arte:** el protagonista aparece una vez por imagen; los demás son otras personas (otra cara, otro pelo, otra ropa). Se compone con las caras en la franja central y el tercio inferior (o superior) liso, que es donde la maquetación pone el texto (`textPlacements` elige la región más calma, pero no sabe dónde están las caras).
- **Planificador:** los secundarios se distinguen por silueta (pelo, piel o contextura, y un color de ropa propio que el protagonista no usa) y no se intercambian la ropa; un solo lugar u objeto central con un solo nombre y un solo aspecto, y una sola metáfora por libro.
- **Texto (Profesionales):** la emoción se nombra con una palabra y una señal del cuerpo; un adulto valida y acompaña; las técnicas llevan conteo y estribillo; el refugio es un lugar al que se va para volver; sin «mágicamente». Para todas las líneas: cada objeto importante se llama siempre igual.
- **Créditos:** la página final de todos los libros dice que texto e ilustraciones se crearon con ayuda de inteligencia artificial y revisadas por StoryNido, el © y la licencia de uso personal sin reventa.
- **Kit de Celebraciones:** actividades por edad con palabras del cuento (DECISIONS anteriores del kit), datos de la familia ordenados, hora y lugar obligatorios, y una guía de «cómo imprimir» en el pedido terminado.
- **Mis cuentos:** dos bloques, En curso y Terminados, igual para las tres líneas.

**Queda para después del live** (docs/PENDIENTES.md, sección H): guía para el adulto y fichas de Profesionales, libro de 24 páginas, formatos de imprenta (21×21, CMYK, PDF/X), 300 ppi y sangrado de 3 mm si el impreso no sale el 16, varias invitaciones por hoja y versión plegable, hojas de personaje para secundarios y objetos, dialecto por país, suscripción y referidos, catálogo de 12 temas.

## 226 — Home con sesión: ajustes de la revisión del 2026-11-03

De la revisión de la home con sesión (feedback del 2026-11-03), lo que entra antes del live y es chico:

- Sin la franja crema vacía antes del footer (el espacio para la barra fija es solo del celular).
- «Más aventuras» no repite la historia que ya compró o tiene en curso (si quedan menos de cuatro, completa con el resto).
- El hero de pedido usa la portada real del libro y, si no está, la portada de su historia con el nombre; nunca la foto genérica.
- El contador de «Pedidos» es neutro (no rojo: son pedidos en curso, no una alerta).
- El menú de cuenta del escritorio deja de repetir Mis cuentos y Pedidos, que ya están en la barra (en el celular siguen).

Se mantiene lo que la revisión proponía cambiar y ya estaba decidido: «Crear» como botón visible (DECISIONS 221) y el avatar gris.

**Queda para después del live:** navbar y footer en Figtree con la misma grilla, Explorar en tres columnas iguales, secciones según el estado del usuario (sin «Un libro de verdad» ni «Antes de decidir» con un pedido en curso), acordeón de preguntas del sitio, un solo fondo de página, y el criterio para no poner el nombre sobre la cara de otro chico.

## 227 — Una sola home con sesión para las tres líneas

La home con sesión deja de girar alrededor de un cuento de Familias. Es la misma para todos: saludo («Hola, {nombre}» en Caveat, si la cuenta tiene nombre), «Lo próximo» (lo que pide una acción, con el único botón durazno), «Crear algo nuevo» con las tres líneas y «Tus proyectos» con borradores y pedidos de todas las líneas (máximo 4 filas). Al pie, una línea de confianza. Se quitan el carrusel de historias, formatos y precios, «Cómo sigue», las tres preguntas y la barra fija del celular. La tipografía y el botón vuelven a la marca v3 (Quicksand y durazno con texto navy, sin Fraunces/Figtree propios).

Qué línea manda (`pickHomeLine`, función pura con pruebas): 1) la muestra sin comprar más cercana a la compra de cualquier línea; 2) un pedido en curso; 3) perfil profesional activado; 4) la línea por la que entró (RememberChannel); 5) la del último pedido, o Familias. Modo Pro (lista «Proyectos por niño» arriba, botón «Nuevo proyecto» y avance del descuento) cuando Profesionales gana por la regla 1 o 3, o todo lo de la cuenta es profesional. Celebraciones tiene sus propios textos del kit, y con un kit en curso la tarjeta de Familias ofrece «El libro del cumpleañero».

## 228 — Precios desde el admin: Imprentas, páginas de referencia y «Precio final»

Todo lo que forma un precio se ve y se edita en el admin, sin tocar importes:

- **Imprentas** (`/print-options`): la matriz `printOptions` (costo de producción por ejemplar, plazo, páginas, habilitada y muestra aprobada, por país, formato e imprenta) pasa a ser un tipo de configuración más, validado y auditado. Lo editado lleva `updatedBy`, y `seed:cloud --refresh-print` ya no lo pisa ni lo borra.
- **Páginas de referencia** (en Precios): `products` (las páginas con las que se calcula la tarjeta de cada formato en el checkout) también se edita.
- **Precio final** (en Precios): tabla país × formato × extensión con costo de IA, margen de creación, imprenta más barata activa, su costo y su margen, precio y precio Profesionales. La calcula la API (`GET /v1/admin/price-table`) con `quote`, la misma función del checkout, sobre el mismo catálogo (cache de un minuto) y las imprentas activas del ambiente. Sin envío, cupones ni promociones.

De la auditoría de precios: en Celebraciones, «El libro del cumpleañero» (tapa dura) mostraba el «desde» del ebook más corto; ahora muestra el de la tapa dura. En el checkout todas las tarjetas de formato dicen «desde» y la del ebook parte de la extensión más corta (la misma que las landings); el precio exacto es el del resumen.

## 229 — Consentimiento de fotos v2: «su personaje y sus cuentos»

Las fotos ya no son solo para un cuento: con «Agregar a otro chico» y el perfil del personaje se suben para crear su dibujo, sin cuento. El texto del consentimiento pasa de «solo para crear su cuento» a «solo para crear su personaje y sus cuentos» (es, en, pt) y la versión a `photo-upload-v2`. Los consentimientos guardados con `photo-upload-v1` dejan de valer: la API responde 403 y el creador lo vuelve a pedir (`consentAgain`); el que quedó recordado en la sesión no coincide con la versión y no se usa. El formulario y el perfil piden uno nuevo en cada subida. Los términos (sección 3) dicen lo mismo: las fotos se usan para crear el personaje del niño y sus libros, y se borran a los 30 días. La autorización del tutor de Profesionales no cambia (no habla del cuento). Para publicarlo en un ambiente ya creado: `seed:cloud --refresh-content terms` (pisa lo editado en el admin de ese texto).

## 230 — Otra copia: solo impresa

Quien ya compró un libro tiene el PDF y lo descarga gratis desde Mis cuentos: volver a pedirlo es pedir **otra copia impresa**. El checkout de la recompra ya no ofrece el ebook; arranca en el formato impreso que compró (o en el más barato que se imprima en su país) y dice «Pides otra copia impresa del mismo libro, tal como quedó». La API lo valida: la cotización y el pedido de una recompra rechazan el formato digital.

Un libro creado en digital tiene ilustraciones de pantalla y no se imprime (DECISIONS 074): en Mis cuentos y en el detalle del pedido solo se ve y se descarga (sin «Pedir de nuevo» ni «Pedirlo impreso»). Si igual se llega a su recompra, el checkout dice «Este libro se creó en digital y no se puede imprimir», sin botón Pagar (reemplaza el paso al ebook del arreglo de «Pedir de nuevo»). El kit de Celebraciones sigue igual: «Pedir más copias» son licencias digitales.

## 231 — Kit de cumpleaños, ola 1 (auditoría de Celebraciones)

- **Etiquetas y stickers:** el agujero de la etiqueta va en una franja crema arriba, fuera de la ilustración; etiquetas y stickers se encuadran en la cara (`object-position: 50% 25%`) y la franja del nombre del sticker ocupa el cuarto de abajo.
- **Texto sobre caras:** la maquetación prefiere el lado que el prompt pidió dejar calmo (arriba en las páginas impares del plan, abajo en las pares) y descarta las regiones que tapan una cara detectada con Cloud Vision (`photoAnalyzer`; con el analizador simulado, o si falla, solo el lado pedido). Completa lo que DECISIONS 225 dejaba pendiente («no sabe dónde están las caras»).
- **Mini cuento:** letra más grande, panel más liviano (sigue con contraste AA) y como máximo 60 palabras por página en los libros con evento. La tapa conserva la letra a mano (Amatic SC, nombre grande con el giro de cada letra), la misma de la muestra y del catálogo: se probó Fraunces, pero vende más que el librito sea igual a lo que se vio antes de pagar. La franja detrás del título es más compacta y opaca, con un halo de papel para que los trazos finos se lean.
- **Ropa:** acota DECISIONS 216. El personaje lleva la ropa de su lámina en todas las páginas y la cambia solo si el texto lo dice o la acción lo exige (nadar, dormir); la ropa entra en los rasgos que revisa el control de calidad. Los objetos que se repiten se describen igual en cada escena (`continuityFacts` ahora llega al prompt de cada página) y el equipo de deporte o de un pasatiempo se nombra con precisión.
- **Edad:** si la edad aparente de la foto (ficha del personaje) y la del cuento difieren mucho (un adulto que «cumple 12»), la muestra lo avisa antes de pagar. No bloquea: el personaje puede ser cualquiera de la familia.
- **Pedido del kit:** sin «Pedir más copias» (cobraba el kit otra vez y la cantidad de copias no cambia el precio). «Imprimir tarjetas» queda detrás de `NEXT_PUBLIC_KIT_PRINT_CARDS` (apagado) hasta tener la muestra física. El pie de cada hoja dice para qué fiesta es («Para el cumple de Sofi · storynido.com»), sin cantidad de copias.
- **Actividades:** la sopa de letras usa sustantivos del cuento (lo que sigue a un artículo y los nombres propios), conserva la Ñ y la Ç y no elige adverbios ni verbos largos. Desde 9 años, en lugar de «llegar a la torta» y «dibuja tu torta»: un laberinto más grande con el nombre del cuento y «palabras revueltas».
- **QR:** el de la contratapa apunta siempre a storynido.com, también en staging.

## 232 — Armado de página por edad

Lo que se ve en la muestra es lo que se imprime. Una sola regla (`pageLayout`, en `packages/shared/src/models/page-layout.ts`) decide el armado de cada página para el PDF, el visor de la muestra y el prompt de la ilustración:

- **Hasta 6 años:** el texto va directo en la zona calma de la ilustración, con un halo de papel (sin caja).
- **7 y 8 años, y cualquier página de más de 45 palabras hasta 8 años:** la ilustración ocupa el 70 % de arriba (o de abajo) y se funde suavemente en el papel crema, y el texto va centrado en ese tercio, sin taparla. El prompt pide ese tercio como papel crema, con bordes suaves y nada importante ahí.
- **Desde 9 años (y adultos):** página de texto con un detalle circular de la ilustración y, enfrente, la ilustración entera. Cada escena ocupa dos páginas, así que con las mismas páginas el libro tiene la mitad de escenas e ilustraciones: la imprenta y el precio no cambian, y el costo de IA baja.
- **Colorear** y los pedidos congelados antes de esto conservan el panel sobre la ilustración (la muestra guarda `pageLayout`; sin él, el armado de siempre).

Los umbrales (`DEFAULT_PAGE_LAYOUT`: 9 años, 6 años, 45 palabras) son configuración, no números sueltos en el código. La cantidad de palabras por edad la define otra decisión (texto por edad); este armado no la cambia.

## 233 — Dirección de envío: reglas por país y documento obligatorio donde la aduana lo pide

- **Fecha:** 2026-11-06.
- **Contexto:** la dirección era texto libre y solo México y EE. UU. tenían reglas. Lulu documenta que Argentina (CUIT o CUIL), Brasil (CPF), Chile (RUT), México (RFC, no CURP), Perú (RUC o DNI) y Ecuador piden el documento de quien recibe para cualquier envío del exterior; sin él, el paquete puede volver al origen. Gelato exige el CPF en Brasil (`federalTaxId`) y el estado en Brasil y Chile. Cloudprinter acepta el documento en `customer_identification`.
- **Decisión:** reemplaza lo de la decisión 139 sobre el documento. Es obligatorio en México, Argentina, Brasil, Chile y Perú, opcional en Uruguay (cédula), y se valida con el dígito verificador (CUIT/CUIL, CPF, RUT) o el formato (RFC, DNI/RUC, cédula). Se manda a las tres imprentas. Código postal con formato por país (AR, UY, BR, CL, CO, PE, ES, además de MX y US) y estado obligatorio también en Brasil y Chile. El checkout muestra el motivo debajo del campo con un ejemplo de código postal del país.
- **Alternativas:** dejarlo opcional (menos fricción, pero más envíos retenidos en la aduana) o pedirlo solo cuando gana Lulu (la aduana lo pide igual con cualquier imprenta).
- **Pendiente:** autocompletado de Google con mapa y pin (decidido por Sebas el 5 de noviembre de 2026), en un cambio aparte.

## 234 — Dirección con autocompletado de Google y mapa con pin

- **Fecha:** 2026-11-06. Decidido por Sebas el 5 de noviembre de 2026 (opción "Google con mapa y pin").
- **Contexto:** muchas calles y avenidas se llaman igual en distintas ciudades ("San Martín"); un error se descubre cuando el correo devuelve el libro. Comparamos Google, Mapbox y Loqate: Google tiene la mejor cobertura en Latinoamérica y, con los cupos gratis por mes (10.000 detalles de lugar y 10.000 cargas del mapa), cuesta USD 0 al volumen actual. Mapbox no deja guardar los resultados sin un plan aparte; Loqate cobra desde la primera búsqueda y no trae mapa.
- **Decisión:** si hay clave (`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`), el checkout del impreso suma un buscador con sugerencias de Google limitadas al país (cada una con ciudad y provincia) que completa calle, número, ciudad, provincia y código postal, y un mapa chico con un pin que se puede arrastrar. Si la sugerencia no trae número, se pide. Si el pin se mueve, hay que volver a confirmar. Los campos siguen editables y, si Google no carga, queda la carga manual de siempre. Una sesión de autocompletado por dirección (Google cobra solo el detalle). Se guarda el `placeId` y, solo si quien compra movió el pin, sus coordenadas (dato propio, no de Google: las coordenadas de Google no se guardan más de 30 días). La imprenta no recibe el pin; el admin muestra un enlace a Google Maps.
- **Infra:** Terraform habilita Maps JavaScript, Places y API Keys y crea una clave de navegador restringida a los dominios de la web. La clave va como secreto de App Hosting; la CSP suma los orígenes de Maps solo si hay clave.
- **Privacidad:** Google Maps Platform suma a la tabla de encargados (`docs/PRIVACY.md`). Falta actualizar la política de privacidad publicada antes de producción.

## 235 — Ecuador y validación de Google antes de la imprenta

- **Fecha:** 2026-11-06. Pedido por Sebas ("hacé ambos").
- **Ecuador:** cédula (10 dígitos, verificador módulo 10) o RUC (13) obligatorio, como pide Lulu para la aduana; código postal de 6 dígitos.
- **Validación antes de la imprenta:** en el paso `deliver`, el worker llama a Google Address Validation con su cuenta de servicio (OAuth, sin clave; factura al proyecto con `X-Goog-User-Project`). Si Google dice que hay que corregirla (`possibleNextAction: FIX`) o el pin que movió quien compra está a más de 300 m de donde Google ubica la dirección escrita, el pedido queda en revisión (`address_review`) y no se paga la impresión. El admin la corrige ("Corregir dirección") o la marca como revisada ("Dirección revisada") y reintenta desde `deliver`; una dirección revisada ya no se frena. Si Google no responde, no frena. Uruguay y Perú no tienen datos en Address Validation: ahí manda la confirmación de quien compra con el mapa.
- **Infra:** Terraform habilita `addressvalidation.googleapis.com` y suma `roles/serviceusage.serviceUsageConsumer` al worker.
- **Costo:** USD 17 cada 1.000 después de 5.000 gratis por mes; una llamada por impreso.

## 236 — Cantidad de texto, forma, letra y voz por edad («Cuentos que cuidan»)

- **Franjas de edad:** 0-2, 3-4, 5-6, 7-8 y 9+ (antes 0-2, 3-5, 6-8, 9+). Palabras por página (rango y tope): 0-8 (10), 10-25 (30), 20-40 (50), 40-70 (80), 70-120 (140). Están en `editorialConfig.ageBands`, editables en el admin («Palabras por edad»); un documento guardado antes toma las de fábrica. Sin edad conocida se usan las densidades de siempre.
- **«Ajustar» mueve un escalón:** la densidad pasa a ser un escalón sobre la franja de la edad (muy visual, una franja menos; más lectura, una más), así nunca se aleja más de uno.
- **Formatos:** 0-2 mini (10 páginas de cuento); 3-4 short (14); 5-8 classic (26); 9+ epic (30). Para 5-6 se sugieren 16 a 24 páginas, que no coincide con ninguna extensión: queda classic (26), la imprimible más cercana, sin cambiar las reglas de la imprenta. «Leo solo» (5-8) ahora es menos texto por página (un escalón menos), no un libro más largo.
- **Celebraciones:** el tope de 60 palabras (DECISIONS 231) pasa a ser el de la edad que se celebra (30 en un cumple de 4); 60 si no se sabe la edad.
- **Tope duro:** la página que pasa el tope se reescribe una vez con el modelo (`rewritePage`) y queda el evento `length_rewritten`. En el pedido, el texto es el que aprobó el adulto: se registra, no se cambia.
- **Forma para menores de 7:** una estructura para todo el libro (estribillo, cuartetas, días de la semana, acumulativo, pregunta y respuesta) que el planificador anota en el plan, una frase que se repite 3 veces, onomatopeyas, humor concreto sin adjetivos genéricos, el texto no describe el dibujo, giro final y primera persona posible. De 3 a 6, 1 o 2 páginas sin texto en el clímax (nunca la primera, la última ni dos seguidas); la maquetación las arma sin panel.
- **Letra:** de 0 a 6, Quicksand Bold, en MAYÚSCULAS en español y portugués (en inglés, mayúscula y minúscula); 7-8, Andika; 9+, Fraunces. Tamaños (pt): 30-36, 22-26, 18-22, 15-17 y 13-15; el tamaño sigue la cantidad de texto si el adulto subió un escalón, y en el grapado A5 se escala por el ancho de la página (0,75). Va con el armado por edad de DECISIONS 232 (zona calma, papel fundido, enfrentadas); una página en el tope que no entra en la zona calma puede bajar hasta el 80 % del mínimo de su franja antes de frenar el pedido. Reemplaza la escala por nivel y la del mini cuento. La vista previa web usa la misma letra.
- **Voz:** «vos» si la cuenta es de Argentina o Uruguay, «tú» en el resto o si no se sabe (también la revisión, las reescrituras y las actividades, con el país del pedido).
- Los libros ya generados no cambian: palabras, franjas y letra quedan congeladas en la muestra; sin franjas, el libro se arma como siempre.

## 237 — Sin presupuesto de IA, la muestra espera en la fila (sin mostrar un límite)

- **Fecha:** 2026-11-06. Pedido por Sebas: que el cliente nunca vea "Alcanzamos el límite de generación por hoy"; que la muestra quede en cola y arranque sola cuando se libere el cupo.
- **Estado nuevo `preview_queued`:** si el presupuesto diario de IA (`aiConfig/global.dailyBudgetUsd`) está agotado al crear la muestra o al aprobar el personaje, el libro queda en la fila (`queuedAt`, `queuedStep`: `preview` o `illustrations`) y la web muestra "Estamos preparando la muestra de {nombre}; te avisamos por correo". Si el presupuesto se acaba a mitad de camino, también vuelve a la fila en vez de fallar. El cupo diario de la persona se reserva al encolar (los documentos quedan en `previewQuotaDocs` para devolverlo aunque haya cambiado el día).
- **Trabajo programado:** Cloud Scheduler (`preview-queue`, cada 5 minutos) llama `POST /jobs/preview-queue` en la API con un token OIDC de `sn-invoker` (audiencia `storynido-api-jobs`; la API es pública, así que la ruta verifica el token). Toma hasta 4 libros en orden de llegada, cada uno con una transacción, y los genera en paralelo dentro de los 300 s del request; al terminar manda el correo `preview_ready`. Sin presupuesto, no toma nada.
- **Donde no hay fila** (corregir rasgos, regenerar una ilustración, dibujo del perfil), el aviso pasa a ser "Hay mucha demanda en este momento" en vez de hablar de un límite.
- **La alerta de Monitoring sigue igual:** el log `ai_budget_exhausted` se escribe cuando una muestra entra a la fila, no en cada pasada del trabajo.

## 238 — Continuidad de ilustraciones: biblia visual del plan

- **Fecha:** 2026-11-06. Pedido por Sebas (arreglos del generador, PR A).
- **Contexto:** en un cuento de kitesurf la tabla cambiaba de página a página (a veces con vela y mástil), la playa era otra en cada escena y el protagonista entraba al agua con jean y zapatillas. `continuityFacts` ya llegaba al prompt de cada página (DECISIONS 231), pero la revisión de la página no lo veía y nada fijaba el aspecto de los objetos, los lugares o la ropa especial.
- **Decisión:**
  - **Biblia visual en el plan:** `props` (hasta 4: nombre y aspecto fijo en inglés; en una actividad poco común, qué es y qué no es: «tabla chica con straps tirada por una cometa en arco con líneas largas, SIN vela ni mástil»), `places` (hasta 3) y `outfits` (hasta 3, solo para contextos donde la ropa de la lámina no sirve: en el agua, de noche, en la nieve; la ropa de todos los días sigue siendo la de la lámina). Cada escena nombra sus `props`, su `place`, su `outfit` y su encuadre (`shot`: general, medio, primer plano o picado; nunca el mismo tres veces seguidas, y si el modelo lo repite se corrige solo). Se guarda en la muestra y en el libro congelado como el elenco, y entra al prompt de cada página solo con lo que esa escena incluye (también en las páginas de la muestra).
  - **Revisión de cada página:** recibe `continuityFacts` y la biblia de la escena; un objeto, lugar o ropa dibujado distinto es una reparación.
  - **Planificador:** `notVisible` lista a los personajes que se repiten y no están en el lugar de esa escena.
  - **Dirección de arte:** regla de ropa para deportes de agua y de riesgo (traje de neopreno o malla, chaleco de impacto y casco cuando corresponde, descalzo o con botitas; nunca jean ni zapatos en el agua; casco en bici, patines y tablas), que también se suma a los libros congelados antes. De 9 a 12 años se saca la técnica («tinta firme y color plano»), que peleaba con el estilo elegido; quedan las proporciones, el encuadre cinematográfico y el tono.
- **Compatibilidad:** los planes y libros anteriores no traen la biblia: el prompt queda igual y su huella no cambia.
- **Costo:** ninguna llamada extra (el plan devuelve un poco más de texto).

## 239 — Oficio del texto: reglas, promesas, controles y ortografía aparte

- **Fecha:** 2026-11-06. Pedido por Sebas (arreglos del generador, PR B). Depende del tratamiento «vos»/«tú» del PR #55, que no se toca acá.
- **Reglas del redactor** (`craftRules`, en `narrativeRules`): mostrar, no contar; todo lo que se plantea se paga (un misterio con su pista plantada antes, un objeto importante que vuelve a servir); como máximo dos intentos fallidos y cada uno enseña algo distinto; el mentor ayuda, pero la solución la encuentra el protagonista; si hace algo imitable y riesgoso, usa equipo de seguridad y un adulto sabe dónde está; la última página termina en una imagen o una frase, nunca en una lección; cada detalle personal aparece donde cambia algo. Por edad: desde 6 años, diálogo en al menos una de cada tres páginas, con una voz distinta por personaje; desde 9, oraciones de 20 palabras como máximo y sin jerga técnica sin explicar. En un bautismo o un primer añito no van los intentos fallidos ni el mentor.
- **Promesas en el plan:** `promises` (qué se planta, en qué página y dónde se paga; hasta 3). El redactor las recibe en la lista del plan.
- **Controles deterministas** (`story-checks.ts`, sin IA):
  - Diálogo desde 6 años: raya, comillas o guion en al menos un tercio de las páginas con texto.
  - Palabras con contenido repetidas: más de 2 veces en una página, o más de 4 en el libro. Sin contar las palabras vacías ni los nombres de los personajes. En los libros de más de 12 páginas el tope del libro es una cada tres páginas: el objeto central se llama siempre igual y en 26 páginas vuelve más de cuatro veces.
  - Moralejas explícitas («aprendió que», «la lección», «perseverancia», «el verdadero valor»…).

  Si alguno falla, la revisión editorial recibe la lista concreta y reescribe una sola vez (`story_craft` en el control de calidad). La reescritura se acepta solo si no rompe los nombres ni empeora la densidad.

- **Ortografía aparte:** después de la revisión, una pasada a temperatura 0 que solo corrige ortografía, tildes, puntuación y concordancia. Si cambia la cantidad de páginas o rompe un nombre, queda el texto anterior.
- **Escenas desde el texto final:** con el texto ya corregido, se reescribe el `illustrationPrompt` de cada página: quién está y quién no, el lugar, la hora del día, el objeto clave y un solo momento.
- Si la ortografía o las escenas fallan en la IA, la muestra sigue con lo que había (no se cae).
- **Costo:** por muestra, 2 llamadas de texto más (ortografía y escenas) y 1 más solo si fallan los controles (reescritura). Con Gemini Flash son centavos por libro.

## 240 — Revisión del libro entero y lámina del elenco

- **Fecha:** 2026-11-06. Pedido por Sebas (arreglos del generador, PR C). Usa la biblia visual de DECISIONS 236.
- **Lámina del elenco:** la persona del elenco que más se repite (en dos escenas o más; por ejemplo, el profe) tiene su propia lámina, con la misma escena que la del acompañante. Va como referencia extra solo en las escenas que la incluyen, con la nota de dibujarla igual. En la muestra se dibuja solo si aparece en las páginas que se ilustran ahí. Si no, la dibuja el pedido al congelar el libro (`prepare_photo`), así no se gasta en muestras que no se compran. Si la moderación la rechaza, el libro sigue sin ella.
- **Revisión del libro entero:** en `quality_check`, después de revisar cada página, una sola llamada recibe las miniaturas de todas las ilustraciones (384 px, JPEG), la lámina del protagonista y la biblia visual con lo que tiene cada página. Devuelve las páginas que se apartan del resto (un objeto distinto, otro lugar, otra ropa, un personaje cambiado o de más). Cada una se vuelve a pintar una vez, dentro de los mismos topes de reparación del libro (cantidad y USD 1,5). La versión nueva tiene que pasar la revisión de su página: si no la pasa, queda la anterior, que ya la había pasado. Cada caso queda como `book_consistency`. Si la llamada falla, el libro sigue.
- **Muestras:** `quality_check` corre solo en los pedidos. La portada y las dos páginas de la muestra se moderan, pero no se revisan hasta que se paga (en el pedido se revisan como las demás). La nueva bandera `reviewPreviews` de `aiConfig` (apagada) revisa esas tres imágenes antes de mostrarlas y repinta una vez la que pide reparar el dibujo. Cuesta 3 revisiones por muestra y, a veces, una imagen más, también en las muestras que nunca se compran.
- **Costo por libro:** +1 llamada de texto multimodal (revisión del libro). Las reparaciones que pida (imagen, moderación y revisión de la página) salen del tope de reparaciones de siempre. Con elenco que se repite: +1 imagen y +1 moderación por la lámina.

## 241 — Precios claros: margen fijo, los precios siguen al costo

- **Fecha:** 2026-11-07. Pedido por Sebas ("quiero que me revisen de punta a punta el tema precios ... debe ser claro"; "quisiera que el margen no se toque, si los printers o mi servicio de google cambia costos, entonces el margen queda igual y los precios a clientes cambian automaticamente"; y la regla de margen acordada en el hilo).
- **Problema:** el mismo libro mostraba tres precios distintos (barra de la muestra con las páginas fijas del producto, tarjetas del checkout con el ebook más corto de todos y la matriz, resumen con las páginas reales y la imprenta cotizada). El resumen aplicaba el descuento profesional y la barra y las tarjetas no. La referencia en moneda local salía del país de la visita. El margen era el mismo para un libro de 12 páginas que para uno de 32, la comisión de cobro no estaba contemplada y un descuento podía comerse todo el margen.
- **Regla de precio** (valores de fábrica, editables en Admin → Precios):
  1. **Páginas que cuentan:** las que tienen ilustración generada. No cuentan las 2 fijas de cada extensión ni las de actividades que arma el sistema. El costo de IA también es por página generada.
  2. **Creación (ebook e impreso):** costo de IA + margen de creación = **USD 8 de base + USD 0,35 por página generada**, con un **margen mínimo por libro igual al del mini (USD 11,50)**: un libro de solo actividades (sin páginas generadas) salía 11,99; desde DECISIONS 242, 13,99.
  3. **Impreso:** creación + costo real de la imprenta que se usa + **margen de impresión del 30 % con piso de USD 8 (USD 10 en tapa dura)**.
  4. **Comisión de cobro (3,5 %) como costo:** precio = (costo + margen) ÷ (1 − comisión), redondeado a ,99 hacia arriba. El margen que se fija es lo que queda.
  5. **Envío:** al costo más su parte de la comisión, en renglón aparte ("Envío a México").
  6. **Descuentos** (cupón, promoción, profesional, recurrencia): nunca bajan el margen neto de **USD 8 en ebook y USD 12 en impreso**; el descuento se aplica hasta ese piso.
  7. **Margen fijo, el precio sigue al costo**, con estabilidad: el precio solo cambia si el costo se mueve más de 5 % y como mucho una vez por semana. La tarea diaria (`/jobs/daily`) mide: vuelve a cotizar la matriz de imprentas por API (dirección de ejemplo de cada país) y calcula el costo de IA por página generada de los libros pagados de los últimos 30 días (desde 20 libros; se puede "fijar a mano"). Con la dirección, si la cotización real está a 5 % o menos de la matriz se usa la matriz; si se movió más, la real. El pedido queda con su precio congelado al pagar.
  - Ebook resultante: mini 13,99 · corto 15,99 · clásico 21,99 · gran aventura 23,99. Tapa dura clásica con imprenta de USD 11,87: 44,99.
- **Un solo número por pantalla:** "desde" solo antes de elegir el libro (el del cuento; un libro de solo actividades cuesta menos y se ve al elegirlo). Con el libro elegido (barra de la muestra, tarjetas de extensión, tarjetas del checkout, resumen, "Lo próximo" de la home) el precio es exacto y es el mismo en todas, calculado por `bookPriceMinor` / `bookFormatPrices` (`packages/shared/src/models/book-price.ts`). Sin dirección, la imprenta es la que gana con la dirección de ejemplo del país (con "+ envío"); con la dirección, tarjetas y resumen se recalculan juntos con el ruteo real.
- **Otros:** la moneda de referencia es la del país del pedido (el de envío en un impreso). El aviso del descuento por recurrencia y la caja de compras de la home se muestran solo a cuentas profesionales. "Precios en dólares (USD)" visible en la muestra y en el pago.
- **API:** la oferta suma `printLengthPrices` y precios por extensión y tipo de contenido; la cotización del checkout suma `formatPrices` y `local`. `firebase/src/pricing-rule.ts` aplica la regla a los productos de un ambiente (una vez).
- **Tests:** `services/api/src/checkout/precios-claros.test.ts` (muestra = tarjeta = resumen; ebook por extensión; margen neto igual con más costo de imprenta o de IA), `packages/shared/src/models/pricing.test.ts` (comisión, envío, piso de descuentos) y `services/worker/src/jobs/price-costs.emulator.test.ts`.

## 242 — Ningún ebook baja del precio del mini

- **Fecha:** 2026-11-07. Elegido por Sebas en el hilo (opción "mínimo igual al mini").
- **Problema:** con la regla de DECISIONS 241, un libro de solo actividades no tiene páginas con ilustración generada y salía USD 11,99, más barato que el cuento mini (13,99).
- **Decisión:** piso de precio, no de margen. El precio se calcula con las páginas generadas, pero nunca con menos que las del cuento mini (`pricedPages`, hoy 10). Así ningún ebook (ni la creación de un impreso) sale más barato que el ebook mini calculado con la misma regla. El mini queda en 13,99 y el de solo actividades sube a 13,99; los demás no cambian. El costo de IA medido sigue usando las páginas generadas reales.
- **Test:** `packages/shared/src/models/editorial.test.ts` y `services/api/src/checkout/precios-claros.test.ts`.

## 243 — Celebraciones: el hero vuelve a ser una foto (mini cuento digital + invitación por WhatsApp)

- **Fecha:** 2026-11-10. Pedido por Sebas (fotos de muestra para las landings; aprobó la foto «cumple» como hero de Celebraciones).
- **Cambio:** el hero de `/events` muestra `heroes/cumple-digital.webp` (1400×1050, 4:3, como las otras fotos de hero): la mesa del cumpleaños con el mini cuento en una tablet y la invitación en un celular por WhatsApp. Reemplaza al kit armado en código (`PartyKitRender`, DECISIONS 186), que queda en el repo sin uso: volver atrás es cambiar una línea en `events/page.tsx`.
- **Todo el texto que se ve es real:** la página de la tablet es una página real del mini cuento y la pantalla del celular se dibujó en código (encabezado «Mamá de Angelica», «Hoy», «Mensaje») con la imagen real de la invitación, puesta con transformación de perspectiva. La escena (mesa, torta, globos, manos) es una foto generada con IA.
- **Rótulo:** `HeroPhoto` acepta `caption`; aquí lleva «Imagen ilustrativa» / «Imagem ilustrativa» / «Illustrative image» (`Landing.events.hero.imageCaption`), chico, en la esquina, sobre fondo blanco translúcido. El alt (`hero.photoAlt`) describe la foto nueva.
- **Sin cambio:** `kit-completo.webp` sigue en uso en la tarjeta de Celebraciones de la home con sesión (`LINE_IMAGES`) y en `dev-home`.
- **Pendiente:** cambiar por una foto real de un cliente antes de producción, si la hay.

## 244 — Pagos de lo digital con Dodo Payments (modo test en staging)

- **Fecha:** 2026-11-17. Aprobado por Sebas en el hilo ("si" a integrar Dodo Payments en staging, en modo test).
- **Proveedor:** Dodo Payments, merchant of record (cobra, factura y paga los impuestos de cada país). `DodoPaymentProvider` (`packages/providers/src/dodo/payment.ts`) implementa la misma interfaz que el simulado (DECISIONS 072).
- **Checkout (`POST /checkouts`):** un solo ítem, el producto "paga lo que quieras" de Dodo (`DODO_PRODUCT_ID`, mínimo USD 13,99, impuestos incluidos), con `amount` = el total que calculó el servidor. El cliente nunca manda montos. Se pasan el mail del comprador, `return_url` (la página del pedido), `cancel_url` y `metadata.orderId`. Solo USD (DECISIONS 097): otra moneda falla antes de llamar a Dodo. Dodo no informa vencimiento de la sesión: se guarda 24 h como referencia.
- **Webhook (`POST /v1/webhooks/payments/dodo`):** Standard Webhooks (`webhook-id`, `webhook-timestamp`, `webhook-signature` = `v1,<base64 HMAC-SHA256 de "id.timestamp.cuerpo">`, secreto `whsec_<base64>`), comparación en tiempo constante y ventana de 5 minutos. El ID del evento es `webhook-id`. `payment.succeeded` → pagado; `payment.failed` / `payment.cancelled` → cancelado; `refund.succeeded` → reembolsado; `dispute.opened` → aviso al admin; el resto se ignora (también un pago sin `orderId` en la metadata).
- **Reembolso (`POST /refunds`):** total sin ítems; parcial con `items: [{ item_id: <producto>, amount }]`. Dodo no documenta idempotencia: se manda `Idempotency-Key` igual y el estado del pedido evita el doble reembolso.
- **Ambientes:** `DODO_ENV` = `test_mode` (`test.dodopayments.com`, no cobra) salvo producción (`live_mode`). Terraform: `payment_provider` (por defecto `mock`); staging usa `dodo` con el producto de prueba `pdt_0Ns9WghE2X0qwP6OPfN7D`; producción sigue en `mock` hasta tener la cuenta en vivo. Los secretos `dodo-api-key` y `dodo-webhook-secret` solo los lee la API y solo con `dodo`. Con Dodo, "Simular el pago" no aparece (solo existe con el simulado).
- **Pendiente:** precios por debajo del mínimo del producto (USD 13,99: cupones, tarjetas o kits más baratos) los rechaza Dodo; hay que bajar el mínimo del producto en Dodo o definir otro producto. Los impresos siguen pasando por el mismo proveedor hasta decidir si Dodo los acepta.

## 245 — Admin: portada Hoy y contribución en lugar de «margen neto»

- **Fecha:** 2026-11-17. Pedido por Sebas (propuesta de la mesa para el dashboard; aprobó las etapas 1 y 2).
- **Problema:** «Margen neto estimado» decía «sin impuestos, IA ni impresión» pero los restaba, y no restaba la comisión de pago (con Gumroad, US$ 2 a 3 por ebook). Los días cerrados quedaban guardados y no veían reembolsos ni cambios de estado posteriores. El embudo no separaba líneas. Los avisos de `adminAlerts` (contracargos, cobros que no coinciden, fallas de imprenta y del pipeline) se guardaban pero el admin no los mostraba.
- **Decisión:** la portada pasa a ser **Hoy**: (1) lo que necesita atención (`GET /v1/admin/attention`: avisos sin resolver, revisión manual, pedidos pagados que no terminan de generarse en 2 h, cotizaciones nuevas, IA sobre el umbral de alerta), con «Marcar resuelto» para los avisos (`POST /v1/admin/alerts/:id/resolve`, queda en auditoría); (2) contribución, pedidos, conversión y contribución por venta contra el período anterior (`compare=true`, hasta 90 días); (3) cascada de ventas a contribución; (4) tabla por producto con el piso de US$ 8; (5) embudo por línea.
- **Contribución** = ventas − impuestos − comisión de pago − toda la IA del día − impresión y envío. La comisión se **estima** por proveedor (`PAYMENT_FEES`: Dodo 5,5 % + 0,40, Gumroad 12,9 % + 0,80, tarjeta no estadounidense, publicadas al 16 nov 2026); `mock` y desconocidos usan Dodo. Incluye la de los pedidos reembolsados, porque no se devuelve. `marginUsd` queda por compatibilidad.
- **Días:** se recalculan en cada visita hasta 35 días después (`METRICS_SETTLE_DAYS`) y recién ahí se guardan; un día guardado con otra versión del cálculo (`METRICS_VERSION` = 2) también se recalcula.
- **Por producto:** `metricsProductKey` (Celebraciones por lo cobrado: kit completo, invitación, piezas extra, tarjetas; libros por extensión, contenido, formato y `pro_`). La IA por producto es la gastada en cada pedido (`aiUsage.orderId`).
- **Pendiente (etapa 3):** guardar la comisión real de cada cobro cuando el adaptador de Dodo la informe, pagos sin pedido y conciliación.
- **Seguridad:** `pnpm audit` ignora solo GHSA-fc5q-39xc-vjpf (picomatch <=4.0.7, ReDoS), en `auditConfig.ignoreGhsas` de `pnpm-workspace.yaml`, hasta que se publique picomatch 4.0.8 (hoy no existe en npm). Entra por next-intl > @parcel/watcher, el watcher de archivos que next-intl usa al compilar, no en el manejo de pedidos. Sacar el ignore cuando salga la 4.0.8. OK de Sebas el 2026-11-17.

## 246 — Creador: las 4 extensiones en todos los tipos, ningún ebook debajo de 13,99, actividades con precio por extensión y solo los impresos del país

- **Fecha:** 2026-11-17. Pedido por Sebas en el hilo tras probar staging; eligió "las 4 extensiones con recomendada", "precio por extensión" para actividades y ocultar los impresos mientras el cobro sea solo digital.
- **Problema 1 (12,99):** DECISIONS 242 puso el piso en las páginas, pero el descuento base profesional (10 %) se aplicaba después: una cuenta profesional pagaba 12,99 por el mini y por el libro de actividades. Cupones, promociones y recurrencia también podían dejar un ebook debajo de 13,99, y Dodo (DECISIONS 244) no cobra menos.
- **Decisión 1:** el precio de lista del ebook mini (misma regla, hoy 13,99; `ebookMinimumMinor` con `miniPricedPages`) es el mínimo de cualquier ebook: con descuento profesional (`bookPriceMinor`) y como piso del subtotal frente a cupones, promociones y recurrencia (`quote`). Los impresos no cambian.
- **Problema 2 (mismo precio):** el libro de actividades costaba 13,99 en las 4 extensiones porque sus páginas no contaban para el precio.
- **Decisión 2:** las páginas de actividades pagan el margen por página (USD 0,35) pero no la IA de ilustración: `pages` = páginas de contenido (`contentPages`, sin las fijas), `aiPages` = las generadas. La IA nunca cuenta menos páginas que el mini (DECISIONS 242). Ebook: actividades 13,99 · 14,99 · 19,99 · 20,99; cuento con actividades 13,99 · 14,99 · 20,99 · 22,99; cuento y para colorear sin cambio.
- **Problema 3 (Mini solo en actividades):** en cuento ilustrado y cuento con actividades el creador mostraba los formatos de lectura por edad (5 a 8 años: solo Clásico y Gran aventura); la ficha prometía las 4 extensiones.
- **Decisión 3:** todos los tipos muestran las 4 extensiones de la historia, con la marca "Ideal para N años" en la del formato recomendado para la edad. Densidad y nivel quedan en "Ajustar la lectura" (con lo sugerido por edad).
- **Problema 4:** las tarjetas de extensión mostraban "Cuento grapado" / "Libro físico" con la config del admin aunque el país no tuviera imprenta. **Decisión 4:** con precios del país, solo los impresos que la oferta permite pedir (`orderablePrintFormats`), igual que la ficha. En staging, además, los impresos quedaron "Se vende: No" en Admin → Precios mientras el cobro sea solo digital (se reactivan con un clic).
- **CI:** `pnpm audit` ignora GHSA-fc5q-39xc-vjpf (picomatch ≤ 4.0.7, sin 4.0.8 publicada), igual que en la rama dashboard-hoy.
- **Tests:** `services/api/src/checkout/precios-claros.test.ts`, `packages/shared/src/models/price-table.test.ts`, `services/api/src/preview/preview.emulator.test.ts`, `apps/web/src/lib/offer.test.ts`, `e2e/tests/purchase.spec.ts`.

## 247 — Comisión de Dodo (porcentaje + fijo por libro) e IVA siempre incluido con Dodo

- **Fecha:** 2026-11-17. Pedido por Sebas en el hilo: "si corrige lo de dodo".
- **Problema:** Dodo cobra 4 % + USD 0,40 por transacción + 1,5 % en pagos internacionales (dodopayments.com/pricing). El precio solo contemplaba un porcentaje (3,5 %) y no la parte fija; y Dodo, como merchant of record, incluye el IVA en el cobro, pero los países configurados con IVA aparte lo sumaban encima.
- **Decisión 1:** `paymentFeeFixedUsdMinor` en `productPricing` (centavos de USD, sin valor 0). `withBookPaymentFee` lo suma una vez por libro antes de aplicar el porcentaje (precio de lista, mínimo del ebook y piso con descuentos). El envío y los ejemplares extra siguen solo con el porcentaje. Para Dodo se usa 5,5 % + 0,40 (se carga en Admin → Precios).
- **Decisión 2:** con un cobrador `taxInclusive` (Dodo) todos los países se tratan como IVA incluido (`FirestoreCatalog` con `taxIncluded`): el impuesto sale del margen, como se decidió el 7 Nov.
- **Decisión 3:** el webhook `payment.succeeded` guarda el impuesto real que informa Dodo (`tax`) en `payment.taxMinor` y `amounts.taxMinor` del pedido.
- **Tests:** `packages/providers/src/dodo/payment.test.ts`, `packages/shared/src/models/product-pricing.test.ts`, `services/api/src/checkout/precios-claros.test.ts`, `services/api/src/firebase.emulator.test.ts`.

## 248 — Imágenes de cada tipo de libro, del ebook, del libro impreso («Muy pronto») y de las piezas del kit

- **Fecha:** 2026-11-17. Pedido por Sebas; la mesa decidió el enfoque (páginas reales antes que IA).
- **Problema:** el creador y la ficha describían los tipos de libro y los formatos solo con texto: no se veía qué se recibe.
- **Decisión:** una imagen 4:3 por tipo (en cada tarjeta de «¿Qué tipo de libro?») y un bloque compartido «Así lo recibes» (`components/formats/format-showcase.tsx`) bajo las extensiones del creador y en la ficha: ebook en tablet y celular, y el libro impreso. Los impresos que el país no puede pedir se ven con «Muy pronto», sin precio ni opción para elegirlos; el cuento grapado es una tarjeta de texto (no hay foto aprobada). En «¿Qué llevas?» y en la muestra del kit, una miniatura por pieza. En el pago, una miniatura chica en Ebook y en los impresos.
- **Fuentes (todas ilustrativas, rótulo «Imagen ilustrativa», alt en es/en/pt):** páginas reales de PDFs de staging del cuento «El rincón de la calma» (personaje creado por avatar, sin foto de un niño real) compuestas por código; hojas reales de actividades, invitación, stickers y portada del mini cuento de un kit de Celebraciones de staging; la foto del regalo aprobada el 10 Nov (`.fotos-mockups/final2/regalo.png`). Para colorear: dos páginas de ese cuento pasadas a línea negra con Gemini (Vertex, staging, 2 llamadas, unos USD 0,27), igual que hace el producto.
- **Archivos:** `apps/web/public/images/formatos/*.webp` (1000×750 o 480×360, todos debajo de 100 KB).

## 249 — Home: «Así lo recibes» con fotos de cada formato y sin prometer impresos que no se venden

- **Fecha:** 2026-11-18. Pedido por Sebas en el hilo ("pon a la mesa a trabajar… y agrega esta sección con imágenes generadas"); la mesa (diseño/UX, producto, marketing, usuario familia, legales, CEO) revisó la home de staging.
- **Problema:** la home no mostraba qué se compra, y el hero y el paso 3 prometían tapa dura y tapa blanda aunque hoy solo se vende digital. La foto de muestra del hero no decía que era ilustrativa.
- **Decisión 1:** sección `FormatGallery` (`components/home/format-gallery.tsx`) después de «Cómo funciona»: primero lo que se vende hoy (ebook en celular, con el «desde» del país, y kit de Celebraciones), y debajo tapa blanda, tapa dura y grapado con «Muy pronto» hasta que la oferta del país los permita (`printFormatsOnSale`).
- **Decisión 2:** sin impreso en el país (`canOrderPrinted`), el texto del hero, el paso 3 (home y /families) y los datos del hero hablan del digital al instante y de la privacidad de las fotos, no del envío.
- **Decisión 3:** rótulo «Imagen ilustrativa» en la escena del hero y en cada foto. «Ver historias» pasa a Quicksand (BRAND.md v3).
- **Fotos:** generadas con Gemini (Vertex, staging) a partir de Tomás, el personaje inventado de la home (`secciones/personaje.webp`, `pagina-cohete.webp`, `heroes/libro-impreso.webp`). Sin caras de niños reales. Archivos `apps/web/public/images/formatos/landing-*.webp`.
- **Pendiente (propuesto por la mesa):** imagen del hero arriba en celular, un solo nombre para el botón principal y variante con voseo para AR/UY.

## 250 — Home en el celular con imagen arriba, un solo botón «Empezar gratis» y voseo para AR y UY

- **Fecha:** 2026-11-18. Propuesto por la mesa en la revisión de la home (DECISIONS 249) y aprobado por Sebas en el hilo ("Haz e implementa los cambios que se sugieren").
- **Decisión 1 (celular):** en el hero, el orden en pantallas chicas es título, imagen (más chica, hasta 19 rem), botón, texto y datos. En escritorio no cambia. Se hace con `display: contents` y `order`, sin duplicar imágenes.
- **Decisión 2 (botón):** el botón principal se llama «Empezar gratis» (en «Start free», pt «Começar grátis») en el menú, el hero de la home y de /families, el botón fijo del celular y el cierre. Antes había tres nombres («Crear gratis», «Empezar mi cuento», «Crear vista previa gratis»). La mesa eligió uno corto que entra en el menú del celular y no promete que el libro sea gratis; la vista previa gratis se explica al lado.
- **Decisión 3 (voseo):** para el español con país preferido Argentina o Uruguay (`preferredCountry`: el elegido o el de la IP), `i18n/request.ts` aplica `messages/es-voseo.json` sobre `es.json`. Ese archivo lo genera `scripts/voseo/generar.py` con un diccionario tú → vos y correcciones a mano para palabras ambiguas (crea, usa, prueba…); el test `i18n/voseo.test.ts` verifica que cada clave exista en es.json y conserve variables y etiquetas. El resto del español sigue con «tú». Cuando cambie un texto de es.json, hay que volver a correr el script y revisar el diff.
- **Fuera de alcance:** los textos que vienen de la API (FAQ, legales, correos) siguen con «tú».

## 251 — Página «Cómo funciona» con productos, precios, entrega y fotos

- **Fecha:** 2026-11-18. Pedido por Sebas en el hilo ("armar sección especial de cómo funciona… foco en logística, envíos, productos, precios… sin tirar data de más e intentar un call to action a loguearse"); la mesa (todos los roles) opinó antes de armarla.
- **Problema:** «Cómo funciona» del menú y del pie llevaba a un ancla de la home, que solo tenía los tres pasos. Las dudas que frenan la compra (qué recibo, cuánto cuesta, cuándo llega, qué pasa con la foto) quedaban repartidas entre la home, las landings y las preguntas frecuentes.
- **Decisión:** página `/how-it-works` (`/es/como-funciona`, `/en/how-it-works`, `/pt/como-funciona`) en cinco bloques cortos: promesa y «Empezar gratis»; tres pasos («pagas solo si te encanta»); qué recibes y cuánto cuesta (ebook con el precio de cada extensión y kit «desde», ambos de la API del país; impresos en una fila chica con «Muy pronto» hasta que el país los pueda pedir); entrega, pago y fotos (al instante, impreso pronto o plazo de la oferta, precio en dólares con impuestos incluidos si la oferta lo dice, fotos borradas a los 30 días); cierre con «Empezar gratis». Sin sesión el botón lleva a ingresar; con sesión, a `/new`.
- **Menú y pie:** «Cómo funciona» apunta a la página. La home conserva su sección de pasos.
- **Medición:** `how_cta_top`, `how_cta_bottom` y `how_kit`.
- **Voseo:** claves nuevas en `es-voseo.json` (con `generar.py` y tres arreglos manuales).
- **Test:** `e2e/tests/landings.spec.ts` («Cómo funciona: página propia…»).

## 252 — «Empezar gratis» sin sesión: siempre a ingresar y, después, al creador

- **Fecha:** 2026-11-18. Pedido en el hilo de la landing al ver que el mismo botón llevaba a dos lugares (el del menú al creador, el del hero a ingresar).
- **Decisión:** sin sesión, todos los «Empezar gratis» (menú, hero de la home y de /families, botón fijo del celular y cierre de /families) llevan a `/ingresar?next=/<idioma>/crear` (`useStartFreeHref`). Después de entrar, `afterLoginPath` vuelve a la portada del creador (`creatorReturn` en `lib/after-login.ts`), también con el enlace mágico (lee el `next` de la página de ingresar guardada). Solo se acepta la portada del creador, nunca un borrador ni otra página; pago y pedido siguen teniendo prioridad y todo lo demás cae en la home con sesión (DECISIONS 110, 152 y 220).
- **Sin cambios:** «Diseñar el kit» (Celebraciones) y «Probar gratis» (Profesionales) siguen arrancando el creador en su línea.
- **Tests:** `apps/web/src/lib/after-login.test.ts`, `e2e/tests/landings.spec.ts`.

## 253 — «Así lo recibes» muestra solo lo que se recibe, y las imágenes de formato son con Tomás

- **Fecha:** 2026-11-18. Propuesto por la mesa y aprobado por Sebas en el hilo: en el paso de extensión del creador, la tarjeta del ebook al lado de «Libro impreso · Muy pronto» y «Cuento grapado · Muy pronto» confundía.
- **Decisión 1 (qué se ve):** «Así lo recibes» (`FormatShowcase`, en el creador y en la ficha de la historia) lista las piezas que entrega el formato: el ebook, que es el formato de Familias mientras se elige la extensión (el formato se elige en el pago), y el libro impreso o el cuento grapado solo si el país los vende (`printFormatsOnSale` / la oferta del país, vía `showcasePieces`). Con solo el ebook, una sola tarjeta (horizontal en escritorio). Sin «Muy pronto», tapa blanda, tapa dura ni grapado en el flujo de compra; los impresos que vienen se siguen anunciando en la home (`FormatGallery`) y en «Cómo funciona». Cuando un impreso salga a la venta, su tarjeta aparece sola. En Celebraciones el creador ya muestra las piezas del kit elegido (`KitIncludes`: kit completo o solo invitación).
- **Decisión 2 (tarjetas de extensión):** con solo el ebook a la venta se quita el chip «Ebook» y el precio va solo («US$ 14,99» en vez de «Ebook: US$ 14,99»). Con impresos a la venta sigue igual (chips y «Ebook: …» / «Impreso: …»).
- **Decisión 3 (imágenes):** ninguna imagen de formato muestra a Angelica (un libro hecho con la foto de un niño real, que no se muestra nunca). Ebook e impreso usan `landing-ebook.webp` y `landing-tapa-dura.webp` (y el grapado `landing-grapado.webp`); se borraron `formato-ebook.webp` y `formato-libro-fisico.webp`. Las piezas del kit (`kit-*.webp`) son recortes de `landing-kit.webp` (invitación, banderín, laberinto) y `landing-grapado.webp` (mini cuento). Los tipos de contenido (`tipo-*.webp`) no tienen equivalente con Tomás: se usan los más cercanos (cuento: `landing-ebook`; cuento y actividades: `landing-grapado`; para colorear: `landing-tapa-blanda`, con crayones; actividades: el laberinto de `landing-kit`). Queda pendiente generar imágenes propias con Tomás para los cuatro tipos.
- **Hero de /events:** `heroes/cumple-digital.webp` mostraba una página y la invitación de Angelica; se reemplazó por `formatos/landing-kit.webp` (el kit de Tomás, 4:3, con su «Imagen ilustrativa») y se borró el archivo. Cambia lo decidido en DECISIONS 243 sobre esa foto.
- **Impreso + PDF:** mientras Sebas no decida si el impreso incluye el PDF, la tarjeta del impreso muestra solo el libro.

## 254 — Visor de cuentos: leer el libro comprado en línea, desde Terminados

- **Fecha:** 2026-11-18. Pedido por Sebas en el hilo ("estaría bueno que acá en los terminados pueda tener un visor de cuentos online"); la mesa (todos los roles) opinó antes de armarlo.
- **Problema:** en Terminados, «Ver» llevaba a la página del pedido (estado, pasos y opinión). El libro solo se podía mirar descargando el PDF, incómodo en el celular, que es donde se lee a la hora de dormir.
- **Decisión:** ruta `/my-stories/read/[orderId]` (`/es/mis-cuentos/leer/…`, `/pt/minhas-historias/ler/…`), sin indexar. Muestra el **mismo PDF limpio** que se descarga (`orderDownload` con `file=book`, URL firmada de 15 minutos, solo el dueño y solo cuando el libro está listo), dibujado con pdf.js en el navegador. Así sirve igual para el cuento, el libro de actividades y el librito del kit, sin marca de agua y sin otra copia de las ilustraciones.
- **Cómo se lee:** a pantalla completa sobre fondo azul noche. En el celular, una página por vez: deslizar o tocar los costados (tercio izquierdo vuelve, el resto avanza) y botones grandes abajo. En una pantalla ancha, a doble página como un libro abierto (la portada sola). Teclado (flechas, espacio, Inicio), pantalla completa del navegador si existe (en iPhone no), barra de avance y «Página X de N». Recuerda la página en este navegador («Volviste a la página 7 · Desde el principio»). Al final, «Fin» con «Crear otro cuento», «Leer de nuevo» y «Descargar PDF».
- **Estante:** «Ver» pasa a «Leer» (portada y enlace abren el visor). Un impreso suma «Ver pedido» (envío y opinión). Las tarjetas impresas del kit siguen yendo al pedido.
- **Sin costo nuevo:** no hay almacenamiento ni IA extra; los buckets ya permiten GET desde los orígenes de la web (CORS en `infra`). Dependencia nueva: `pdfjs-dist` 6.4.299 (worker propio, sin wasm ni eval, compatible con la CSP).
- **Fuera por ahora (propuestas de la mesa):** compartir un enlace de lectura con la familia (pide consentimiento, son imágenes de un menor), lectura en voz alta y modo «a dormir» con brillo bajo.
- **Tests:** `apps/web/src/lib/reader.test.ts`, `e2e/tests/purchase.spec.ts` (abre el visor desde Terminados).

## 255 — Gumroad como puente de pagos mientras Dodo revisa la apelación

- **Fecha:** 2026-11-18. Aprobado por Sebas en el hilo ("ok, 3 lo haces").
- **Contexto:** Dodo Payments rechazó la cuenta el 18 Nov por vender productos físicos; se mandó la apelación. El código de Dodo (DECISIONS 244 y 247) queda en el repo para volver con `payment_provider = "dodo"`.
- **Proveedor:** Gumroad (merchant of record), `GumroadPaymentProvider` (`packages/providers/src/gumroad/payment.ts`), con la misma interfaz (DECISIONS 072). Verificado contra la página de Ping de Gumroad y su código abierto (`antiwork/gumroad`).
- **Checkout:** Gumroad no tiene API de sesiones. Se arma la URL del producto "paga lo que quieras" (`GUMROAD_PRODUCT_URL`; staging: `https://storynidoar.gumroad.com/l/cjlkhc`) con `wanted=true` (va directo al pago), `price=<total en dólares, p. ej. 13.99>` (Gumroad lo lee en unidades y lo pasa a centavos) y `order_id=<pedido>`, que vuelve en el ping como `url_params[order_id]`. El mail no va en la URL: Gumroad no lo precarga desde ahí y quedaría en logs. Solo USD. La sesión es el mismo pedido; vence a las 24 h como referencia.
- **Ping (`POST /v1/webhooks/payments/gumroad`):** form-encoded (`x-www-form-urlencoded`, la API ya lo acepta crudo en esa ruta). Firma `X-Gumroad-Signature: t=<segundos>,v1=<hex HMAC-SHA256 de "t.cuerpo crudo">` con el secreto de "Sign pings" (`GUMROAD_PING_SECRET`), comparación en tiempo constante y ventana de 5 minutos. El evento se deduplica con `sale_id` + `resource_name` (venta y reembolso comparten `sale_id`). `sale` con `order_id` → pagado (`price`, centavos de USD **sin** el IVA que suma Gumroad); `refund` → reembolsado; `dispute` → aviso al admin; `dispute_won` y el resto se ignoran, igual que una venta sin `order_id` (otro link de la tienda).
- **Monto:** el cobrado tiene que ser igual al total congelado del pedido. Si el comprador cambia el precio (o Gumroad aplica un descuento), el pedido no se fabrica y avisa al admin. En el producto hay que dejar apagados los descuentos por paridad de poder adquisitivo (PPP) y los códigos de oferta.
- **Ventas de prueba:** Gumroad no tiene modo de prueba. La compra del propio vendedor llega con `test=true` y no cobra: fuera de producción cuenta como pago (así se prueba staging); en producción se ignora. Cualquier otra compra en staging cobra de verdad.
- **Reembolso:** `PUT https://api.gumroad.com/v2/sales/<sale_id>/refund` con `access_token` (`GUMROAD_ACCESS_TOKEN`) y `amount_cents` si es parcial. Gumroad no da un ID de reembolso: se guarda el de la venta y el ping `refund` lo confirma.
- **Impuestos y comisión:** Gumroad suma el IVA encima en UE y Reino Unido (no va incluido), así que `taxInclusive` es falso. La comisión de una venta directa es 10 % + USD 0,50 más el procesamiento (2,9 % + USD 0,30): se carga en Admin → Precios (`paymentFeePercent` y `paymentFeeFixedUsdMinor`).
- **Infra:** `payment_provider = "gumroad"` y `gumroad_product_url` en staging; secretos `gumroad-access-token` y `gumroad-ping-secret` (solo los lee la API y solo con `gumroad`). Producción sigue en `mock`.
- **Pendiente:** después de pagar, el comprador queda en el recibo de Gumroad (no vuelve solo a `/pedido/<pedido>`); el enlace al pedido le llega por el mail de pago confirmado.

## 256 — El libro impreso incluye el PDF

- **Fecha:** 2026-11-18. Decidido por Sebas en el hilo de «Así lo recibes» (DECISIONS 253): cuando el impreso salga a la venta, trae también el ebook (PDF).
- **Entrega (ya existía):** el worker siempre maqueta el PDF digital, también en pedidos impresos (`layout_pdf`, `formats` empieza con `digital`); la descarga desde el pedido y la biblioteca está habilitada desde `ready` hasta `delivered` (`DOWNLOADABLE` en `orders/fulfillment.ts`), y el correo `print_sent` ya avisa que se puede descargar la versión digital. No hizo falta tocar el cumplimiento.
- **Interfaz:** en «Así lo recibes» (`deliveredPieces` / `showcasePieces`) y en el checkout, cada impreso (tapa blanda, tapa dura, cuento grapado) muestra «Incluye el ebook (PDF)» (no en «Pedir otra copia», donde el PDF ya se tiene). Hoy staging vende solo digital, así que no se ve hasta que el impreso salga a la venta.
- **Test:** `apps/web/src/components/formats/format-showcase.test.ts`.

## 257 — Ilustraciones menos chillonas: contraste por valor, no por saturación

- **Fecha:** 2026-11-18. Pedido por Sebas («colores muy chillones, muy AI») y revisado por la mesa (diseño/UX, marketing, usuario familia, ventas, CEO).
- **Causa:** la regla de bebés de DECISIONS 158 pedía «saturated, high-contrast colors (red, blue, turquoise, yellow), thick clear outlines, NO pastels» y la paleta general decía «rich… never washed-out pastels». Las 7 portadas de Bebés (las primeras del catálogo) salieron con primarios puros, contorno negro de vector y cachetes redondos: el look de clip-art de IA. El contraste alto que miran los bebés es de valor (oscuro contra claro), no de saturación, y el que compra es un adulto que regala.
- **Cambio:** `ageDirection` 0–2 pide contraste oscuro contra claro, colores cálidos algo suavizados con un acento por escena, sin primarios puros y con contorno a mano en marrón oscuro; la línea de paleta pide «warm and harmonious like printed paint, slightly softened» sin primarios, neón ni colores caramelo (los pasteles lavados siguen prohibidos); `Avoid` suma brillos en los ojos, cachetes redondos perfectos y caras de muñeca simétricas; `STORY_PALETTES` baja la saturación de magic, adventure, bedtime, nature y celebration (explorer y learning quedan). El Cartoon 3D ya no pide «vibrant colors».
- **Portadas:** las 7 de Bebés se regeneran con el estilo nuevo (`generate-brand-images.ts`, BABY y fondos nuevos).
- **Alcance:** libros y muestras nuevos. Los congelados (muestra aprobada o pedido) conservan su dirección de arte.
- **Celebraciones y Profesionales (misma fecha):** la regla se extiende a los estilos `GOUACHE` y `MINIMAL` de las portadas: paleta algo suavizada, sin primarios puros, neón ni amarillo saturado en grandes áreas, ojos sin brillo y sin cachetes en círculo perfecto. Se regeneran solo las 8 portadas que se salían: las más saturadas («Superhéroe por un día», «El secreto del fondo del mar», «El volcán del enojo», «Las letras de mi nombre», «El jardín de las emociones») y las 4 de Profesionales que dibujaban un libro o una tarjeta dentro de la portada (Detective de palabras, Hermano mayor pro, El jardín de las emociones, Mi visita al dentista; ahora «full-bleed», sin marco). Las demás quedan; la nena genérica repetida de Profesionales queda pendiente.

## 258 — Bebés sugiere gouache, como su portada del catálogo

- **Fecha:** 2026-11-18. Pedido por Sebas: que la portada del catálogo y el libro que se recibe tengan el mismo estilo.
- **Causa:** `recommendedStyle` sugería collage de papel para 0–2 (DECISIONS 158), pero las portadas de Bebés del catálogo son gouache suave (DECISIONS 257). Se veía un gouache en la vitrina y se recibía un collage.
- **Cambio:** para la etapa bebés, `recommendedStyle` devuelve `gouache-editorial`. El collage de papel sigue disponible en el paso «Estilo». Las demás etapas no cambian (profesionales minimal, 3–8 gouache, 9+ cuento clásico).
- **Datos:** el seed guarda `defaultStyle` en cada historia y en la nube solo crea lo que falta. En staging se actualizó `defaultStyle` de collage a gouache solo en las historias que lo tenían en collage, sin `--refresh-catalog`, para no pisar lo editado en el admin.

## 259 — Un solo consentimiento de fotos para todas las líneas

- **Fecha:** 2026-11-18. Pedido por Sebas al ver dos textos en el diálogo de fotos del perfil de un personaje de Profesionales ("¿no debería ser el mismo tratamiento?"); la mesa (legales, producto, diseño/UX, usuario profesional, usuario familia) opinó.
- **Problema:** para Profesionales se pedía, además del consentimiento de fotos, una declaración aparte de autorización del tutor (`guardian_authorization`). El consentimiento común ya dice «Soy el padre, la madre o el tutor legal de este niño o niña, o tengo su autorización», así que la segunda casilla repetía lo mismo. Esa doble regla causó el error del perfil (PR #88: el perfil no la pedía y la API respondía 403).
- **Decisión:** un solo consentimiento (`photo_upload`, `photo-upload-v2`) para Familias, Celebraciones y Profesionales, en el creador, en «Agregar a otro chico» y en el perfil. La API ya no exige `guardian_authorization`; el tipo sigue aceptado en `/v1/consents` y los registros viejos se conservan. Se revierte la casilla que agregó el PR #88 en el perfil.
- **Personajes:** son un solo modelo para todas las líneas; el alias es solo una etiqueta del proyecto profesional (para no usar el nombre real). Lo que cambia por línea es el libro (canal, lectura, precios), no el personaje.
- **Pendiente:** la revisión de abogado de `LAUNCH.md` cubre este texto único (que sirva para un profesional con autorización de los padres).

## 260 — Staging se publica solo: web y admin desde GitHub Actions

- **Fecha:** 2026-11-18. Pedido por Sebas («¿por qué tarda tanto en subir?»).
- **Problema:** el CI de `main` ya desplegaba Firestore, `api` y `worker`, pero la web y el admin (App Hosting sin repositorio conectado, DECISIONS 148) se publicaban con `firebase deploy --only apphosting` desde la Mac de Sebas. Cada cambio esperaba a que la Mac estuviera prendida, conectada y con los permisos de la terminal aprobados.
- **Cambio:** `_deploy.yml` suma el job `apphosting` (solo staging) que corre `firebase deploy --only apphosting` con la identidad del deployer (Workload Identity Federation, sin claves). Corre en paralelo con Firestore, `api` y `worker`, y el E2E de humo contra staging ahora corre con la web nueva ya publicada.
- **Permisos (Terraform, `apphosting_ci_deploy = true` solo en staging):** `roles/firebaseapphosting.admin`; un rol propio con `storage.buckets.get/list` (el CLI busca el bucket de fuentes); `roles/storage.objectAdmin` con condición, solo en los buckets `firebaseapphosting-sources-<número>-*`; y `iam.serviceAccountUser` sobre `firebase-app-hosting-compute@`. Producción no cambia: sigue a mano hasta que se decida.
- **CI más rápido:** lint, tipos, tests y build van en una sola corrida de Turborepo (en paralelo entre paquetes) con la caché local guardada en GitHub (`actions/cache`), así los paquetes que no cambiaron no se vuelven a chequear.
- **Ajuste (misma fecha):** con las tareas en paralelo, la prueba de fotos con sharp de `packages/providers` pasó los 5 s de Vitest en `main`; ese paquete usa 30 s de límite por prueba.
- **Ajuste (misma fecha):** en `web` y `admin`, lint, tipos y build escriben los tipos de Next en `.next` (`next typegen`); en paralelo se pisaban y ESLint veía `any`. En esas dos apps `turbo.json` los corre en orden (lint → tipos → build); el resto sigue en paralelo.
- **Ajuste final (misma fecha):** igual falló por tiempo la prueba de reglas de Firestore (emulador). El CI corre Turborepo con `--concurrency=1`: las tareas van de a una y la ganancia queda en la caché (los paquetes sin cambios no se vuelven a correr).

## 261 — «Ajustar la lectura» ofrece siempre las tres cantidades de texto y los tres niveles

- **Fecha:** 2026-11-18. Pedido por Sebas: en una historia de Bebés elegida para un chico de 5, «Ajustar la lectura» mostraba solo «Muy visual» e «Inicial», así que no se podía ajustar nada. Revisado por la mesa (producto, diseño/UX, usuario familia, usuario profesional).
- **Causa:** el creador filtraba cantidad de texto y nivel por lo que admite cada historia (`textDensities`, `readingLevels`). Las de Bebés (0–2) admiten solo «Muy visual» e «Inicial», y las de Grandes lectores no admiten «Muy visual» ni «Inicial». Ese límite venía de cuando la densidad era fija en palabras; desde DECISIONS 236 la densidad es un escalón sobre la franja de la edad del chico, así que «Más lectura» en una historia de Bebés para un chico de 5 da 40–70 palabras por página, no un libro de bebé con texto de 9 años.
- **Cambio:** el creador (Familias, Celebraciones y la etapa Ajustes de Profesionales) ofrece siempre las tres cantidades y los tres niveles, en cualquier historia. Queda preseleccionado lo sugerido para la edad (`suggestedReading`) y esa opción lleva la etiqueta «Sugerido». El resumen «Sugerido para 5 años: …» sale de la edad aunque la extensión recomendada no entre en la historia. La extensión y el tipo de libro siguen limitados por la historia (son páginas y formatos de imprenta).
- **Mesa:** producto y usuario profesional, abrir todo (una fonoaudióloga o docente adapta por el chico, no por la edad); diseño/UX, dejar la sugerencia preseleccionada y marcada para que no sea una decisión obligada; usuario familia, que el padre pueda subir o bajar el texto (chico que ya lee o que todavía no).
- **Admin:** los campos «Densidades» y «Niveles» de la historia ya no limitan al creador; quedan como referencia.

## 262 — Tiempo estimado y barra de avance de cada generación

- **Fecha:** 2026-11-18. Pedido por Sebas («llevar un registro aprox de cuánto lleva cada tipo de generación para dar tiempo estimado o una barra de avance; mismo para el cuento completo»).
- **Antes:** la espera de la muestra decía «Suele estar en unos N minutos» con números fijos medidos a mano una vez (`PREVIEW_WAIT_MINUTES`, 24/10–05/11). El dibujo del perfil, «Corregir rasgos», regenerar una ilustración y el libro completo no decían nada; el pedido mostraba solo «Estamos creando tu libro».
- **Registro:** cada generación que sale bien guarda su duración en `generationTimings/{tipo}` (las últimas 50, solo servidor). Tipos: `preview` (cuento + lámina), `preview_story` (cuento con su dibujo guardado), `illustrate` (portada y 2 páginas), `character_fix`, `regenerate`, `child_drawing`, `book` (pago → listo) y cada paso del pipeline (`book_generate_story`, `book_generate_illustrations`, …). Lo escriben la API (muestras) y el worker (pasos y libro). Duraciones de menos de 1 s o más de 3 h se descartan.
- **Estimado:** mediana de las últimas; «tarda más de lo normal» pasado el percentil 80. Con menos de 3 muestras se usan valores de partida (`DEFAULT_GENERATION_TIMES`). `GET /v1/generation-times` (público, caché de 5 min) los publica.
- **Barra (opinión de la mesa):** nunca miente. Por tiempo, llega al 90 % en el tiempo típico y después se acerca despacio sin llegar al final; no vuelve atrás ni muestra segundos que corren («Faltan unos 2 minutos», «Falta poco…», «Está tardando un poco más de lo normal»). En el libro completo hay avance real: cada paso pesa lo que suele tardar y las ilustraciones avanzan por páginas pintadas («Ilustrando la página 7 de 16»), y se aclara que no hace falta esperar porque llega el correo. Con su dibujo guardado, escribir e ilustrar son una sola barra que sigue donde quedó.
- **Dónde:** espera de la muestra (con y sin dibujo), lámina al corregir rasgos, botón de regenerar, dibujo del perfil y página del pedido (`progress` en `PublicOrder`).
- **Datos iniciales:** `services/worker/scripts/seed-generation-times.ts` mide lo ya generado en un ambiente (libro: exacto, de los pasos; muestras: aproximado, por las llamadas de `aiUsage`) y con `--write` lo carga.

## 263 — CI: tests en un runner aparte

- **Fecha:** 2026-11-18. Para bajar el tiempo del merge a staging (DECISIONS 260) sin pagar runners más grandes.
- **Cambio:** el job de chequeos se parte en dos que corren al mismo tiempo: «Lint, tipos y build» (más `audit` y `format:check`) y «Tests» (con Java y los emuladores). Cada uno sigue con Turborepo de a una tarea (`--concurrency=1`) y su propia caché, así no vuelve la saturación del runner de 2 CPU.
- **Efecto esperado:** el CI pasa de la suma (~6 min) al más largo de los dos (~4 min, los tests). El Deploy de staging sigue esperando al CI completo.

## 264 — Vista previa: un solo artista por libro, la edad del cuento y el idioma del perfil

- **Fecha:** 2026-11-18. Pedido por Sebas, a partir de su muestra de «Lu» en staging (diagnóstico en `.claude-previa/diagnostico.md`, fuera del repo).
- **Problema:** el cuento de una nena de 5 años, en estilo «Cuento clásico», salió con:
  - la portada en tinta de historieta, anteojos de sol y un lago con montañas;
  - las páginas en otro estilo;
  - Lu dibujada como adulta;
  - todo en inglés.
    Las causas:
  1. con «Usamos el dibujo de…», la lámina era el dibujo del perfil (siempre gouache, hecho desde la foto adulta y sin regla de edad), y el prompt pedía copiar «the same art style» de esa referencia;
  2. la descripción decía `child (around 35-40 years old)`;
  3. la portada pedía «more dramatic»;
  4. el idioma del libro salía solo de la URL (`/en`), aunque el perfil dijera español.
- **Un solo artista por libro:** la lámina se dibuja en el estilo elegido. El dibujo del perfil y la foto van solo como referencia de rasgos: `IllustrationRequest.traitReferences`, con la nota «IGNORE their technique… and age». El dibujo se usa tal cual solo si ya está en ese estilo y esa edad: los dibujos nuevos guardan `styleId` y `age`. La lámina queda en `children.styleSheets.<estilo>`, con una clave de estilo, edad, rasgos, fotos, dibujo y dirección de arte, y se reutiliza en los próximos cuentos del personaje. Con «Usamos el dibujo de…» se sigue aprobando sola. Al borrar el personaje se borran sus láminas.
- **La edad del cuento manda:** el texto de la imagen es `Lu: a 5-year-old child (draw them exactly as they would look at 5 years old…)`; en un cumpleaños, cuenta la edad que cumple.
  - De la foto solo se toman rasgos.
  - No se copian anteojos de sol, gorros ni marcas de la edad (arrugas, barba).
  - Los anteojos son «clear prescription glasses (never sunglasses)», y la ficha de la foto ya no cuenta los de sol como anteojos.
  - El dibujo del perfil también usa las proporciones de su edad.
  - El aviso «la foto parece de otra edad» ahora dice que la dibujamos con la edad del cuento.
- **Portada:** va en el lugar del cuento que más se repite (biblia visual), en medio de la actividad central o del momento más feliz, nunca con la pose quieta de la lámina. Usa exactamente la técnica de las páginas, sin «more dramatic» ni paisajes inventados. Igual en el pedido (worker).
- **Familia:** los familiares que el adulto no describió se parecen al protagonista (tono de piel parecido, color de pelo posible, sin estereotipos) y se distinguen por edad, cuerpo, peinado y color de ropa. El planificador recibe el aspecto del protagonista. Antes se le pedía que todo personaje que se repite fuera distinto en piel y pelo, y así salió un papá que no se parecía a Lu.
- **Zona del texto:** la regla general ya no deja elegir «abajo (o arriba)». La nota de cada página dice qué tercio lleva el texto y que el personaje entero (cabeza, manos y acción) va en los otros dos, del mismo lado que pone la maqueta.
- **Idioma:** el libro nuevo toma el idioma del perfil (`users.locale`) antes que el de la URL (que sale de la elección manual o de la IP). El selector «Idioma del cuento» arranca con el del perfil. La revisión muestra la fila «Idioma del cuento» y el título en el idioma del libro.
- **Historias de otra edad:** si la historia elegida no es para la edad del protagonista, el paso de historia lo avisa y el prompt pide adaptar el conflicto, el vocabulario y la estructura a su edad.
- **Casos fijos:** `previa-casos.test.ts` cubre foto adulta con 5 años, portada, zona del texto, historia de otra edad e idioma. Los tests de la API cubren el dibujo en otro estilo y la reutilización de la lámina. `pnpm eval:preview --case lu|lu-otro-estilo|adulto-5|familia` arma la muestra con IA real como la API.
- **Verificación:** el caso de Lu (foto y dibujo de Sebas, «Buenas noches, Lu», clásico y lápices de colores, español de Argentina) costó US$ 1,41 en tres corridas. Lu sale con 5 años, portada y páginas en el mismo estilo, texto en español con voseo y mamá con su mismo tono de piel.

## 265 — Candado de estilo: cada imagen usa solo el estilo elegido

Sebas, 18 nov 2026: «¿podrías asegurar que cada prompt usa el estilo que selecciona el usuario?». Revisamos todos los caminos que generan imágenes (lámina del personaje, ajuste del parecido, acompañante, elenco, portada, páginas, «Probar otra ilustración», pedido en el worker). Todos pasaban el estilo elegido, pero partes comunes de la dirección de arte imponían otra técnica:

- **Edad sin técnica:** 0-2 pedía contornos marrones siempre (ahora «si el estilo usa contornos»); 3-5, «textured brush work»; 6-8, «comic-book touches such as motion lines and the occasional panel» (de ahí la tinta de historieta). Ahora la edad solo define proporciones, encuadre y tono.
- **Paleta:** «like printed paint» se quitó.
- **Técnica por estilo:** cada estilo tiene su bloque (`STYLE_MEDIUM`). Acuarela y Para colorear no lo tenían y caían en el gouache de la casa. Un estilo nuevo del admin usa su propio modificador, nunca el gouache.
- **Candado:** la dirección de arte suma «Style lock: …» con la técnica elegida para la lámina, la portada, las páginas, el elenco y cada nueva versión.
- **Muestras y pedidos anteriores:** `withCurrentGuards` cambia las frases viejas por las nuevas y suma el candado; la API ahora también lo aplica (antes solo el worker).
- **Muestras del selector:** `generate-brand-images.ts` arma las muestras de estilo con la misma dirección de arte y el mismo modificador que los libros (antes cada una tenía su frase y no se parecía al libro).
- **Texto:** el cuento nunca se narra en segunda persona (nada de «tú/vos/you» fuera de un diálogo; tercera persona o primera con la voz del protagonista). Las imágenes dejan en blanco lomos de libros, carteles, etiquetas y ropa.
- **Tests:** `art-direction.test.ts` falla si alguna edad o estilo mete otra técnica; el test de la API «candado de estilo» falla si alguna imagen del libro sale sin el estilo elegido.

## 266 — Estilo «Novela gráfica» para 9 a 12

Sebas, 18 nov 2026 («1 estilo propio ok»): la mesa y el estudio de mercado (Amazon, 5 nov) muestran que de 9 a 12 se lee novela gráfica. Antes eso entraba como «toques de historieta» en la dirección de arte de 6-8 y se mezclaba con cualquier estilo (DECISIONS 265). Ahora es un estilo propio (`novela-grafica`): tinta segura de grosor variable, color plano con sombreado suave y encuadres de cine, siempre una sola imagen por página, sin viñetas ni globos. Es el recomendado para las historias de 9+ (antes Cuento clásico). Su muestra del selector sale de `generate-brand-images.ts` con el mismo prompt que los libros.

## 267 — Coherencia del elenco, la ropa y los objetos en todo el cuento

Sebas, 18 nov 2026: «revisa la totalidad de los prompts… personajes que tengan relación con el personaje principal, cosas que aparecen en los cuentos, ropas de acuerdo a las situaciones». Revisión con la mesa sobre planificador, redactor, escenas, lámina, páginas y revisión. Lo que ya estaba (DECISIONS 236, 264): biblia visual de objetos, lugares y ropa especial; familia recurrente parecida al protagonista; elenco con género y aspecto fijo; regla de ropa de agua y deportes. Huecos que se cierran:

- **Familia que aparece una sola vez:** el que escribe las escenas no sabía cómo era el protagonista. Ahora recibe su aspecto y la regla: un familiar se parece (tono de piel parecido, color de pelo posible, sin estereotipos); cualquier otra persona es claramente distinta. Dice su edad y un color de ropa.
- **Ropa según la situación:** escenas, planificador y dirección de arte piden ropa acorde al lugar, el clima y la actividad (pijama en la cama, piloto en la lluvia, abrigo en el frío, malla en el agua, ropa deportiva); en casa, sin camperas ni zapatillas de calle salvo al llegar o salir. El planificador define ropa especial también para lluvia, frío, deportes y disfraces o uniformes del cuento.
- **Ropa de una foto de adulto:** la ropa de todos los días sale «en versión de su edad» (antes Lu, de 5, llevaba la campera de abrigo de la foto adulta adentro de su cuarto).
- **Lo que hace y usa según su edad:** el que escribe las escenas sabe la edad; lo riesgoso, con un adulto cerca.
- **Revisión de cada página:** también marca ropa que no va con el lugar y familiares que no se parecen.
- **Registro:** el plan dentro del prompt decía «seguilo» en un prompt en «tú»; ahora «síguelo».

## 268 — Métricas por estilo de ilustración

Sebas, 18 nov 2026 («2 ok»): medir qué estilo eligen y cuál compran, para decidir con datos y no solo con estudios de mercado. Las métricas del día suman `styles` por slug: elegido (libros que llegaron a la lámina), muestras completas, compras pagadas y ventas en USD. Los libros sin estilo van como `sin-estilo`. La portada del admin muestra la tabla «Por estilo de ilustración». `METRICS_VERSION` pasa a 3 para que los días asentados se recalculen con el estilo.

## 269 — Profesionales: el niño genérico con pelo castaño, no gris

- **Fecha:** 2026-11-18. Pedido por Sebas: en unas 20 portadas de Profesionales el niño genérico salía con pelo gris o ceniza y parecía un adulto mayor.
- **Cambio:** `GENERIC` en `generate-brand-images.ts` pide «short warm chestnut-brown hair (clearly a child, never grey or ash hair)». Cuatro escenas que dibujaban un libro maqueta dentro de la portada (El rincón de la calma, Mi termómetro, El sonido escondido, Chau pañal pro) piden ahora «full-bleed», sin libro, tarjeta ni marco adentro.
- **Portadas:** se regeneran las 21 que usaban el niño genérico con pelo gris. «Cuando todo es demasiado ruido» y «Las letras que bailan» ya tenían pelo castaño y quedan. Costo: USD 1,68 (21 más 4 reintentos).

## 270 — Pantalla de espera de la muestra: pasos que no parecen botones y la lámina de este cuento

- **Fecha:** 2026-11-18. Pedido por Sebas («se ven pasos que parecen botones»), revisado por la mesa (diseño/ux, producto, usuario familia y profesional, marketing).
- **Pasos:** las tres tarjetas con borde se cambiaron por una línea de tiempo sin cajas (punto que late en el paso actual, tilde en los hechos, círculo vacío en los que siguen; en el celular, en columna). «Si te gusta, hacemos el libro completo» ya no es un paso de la espera (lo decide la persona): va como nota debajo.
- **Personaje:** ya no se muestra el dibujo viejo del perfil (podía ser de otra edad o de otro estilo, DECISIONS 264). Mientras se escribe, un lugar «Dibujando a su personaje»; cuando la lámina de ESTE cuento está lista (etapa `character`), aparece con «Así quedó {name} en este cuento» y el título del cuento. El texto dice que lo dibujamos con la edad y el estilo del cuento.
- **Mientras tanto:** un consejo que se turna cada 9 s (editar textos, pedir otra ilustración, la muestra es gratis, releer, el personaje queda guardado; WhatsApp en Celebraciones), fuera del aviso de lectores de pantalla.
- **Salir:** «Podés cerrar esta pantalla» queda abajo, sin caja, con el correo al que avisamos. En el flujo con revisión del parecido, la primera parte no manda correo: el texto dice que lo encuentra listo para revisar en Mis cuentos (antes prometía un correo que no salía).
- La barra de avance de DECISIONS 262 sigue igual.

## 271 — Pago con Gumroad: explicación antes, pago en otra pestaña y el pedido que se actualiza solo

- **Fecha:** 2026-11-18. Pedido por Sebas: después de pagar quedaba en una página pelada de Gumroad (recibo y biblioteca) y nunca volvía a StoryNido.
- **Lo que permite Gumroad** (revisado en su código abierto, `antiwork/gumroad`):
  - El overlay de `gumroad.js` no sirve con `wanted=true`: con ese parámetro el enlace navega directo al checkout (no abre modal). El modal sin `wanted` muestra la ficha del producto, no el pago. El script solo emite mensajes internos (`loaded`, `height`, `translations`): no hay evento de compra exitosa para escuchar.
  - El comprador no necesita cuenta: paga con mail y tarjeta. Después ve el recibo y una biblioteca temporal con la invitación (opcional) a crear cuenta. El vendedor que compra su propio producto, logueado, ve su biblioteca.
  - No hay redirección por producto después de la compra. El recibo tiene el botón para ver el contenido del producto (con texto configurable): ahí se puede poner un enlace de vuelta a StoryNido, igual para todos los pedidos.
  - Medios: tarjeta, Apple Pay, Google Pay y PayPal (si el vendedor lo tiene); métodos locales (iDEAL, Bancontact, UPI, Pix con QR) existen detrás de flags de Gumroad, sin control del vendedor.
- **Decisión:** con un cobrador que no vuelve solo (Gumroad), «Pagar» abre primero un diálogo que explica el pago (procesador seguro, sin crear cuenta, tarjeta o Apple/Google Pay, en USD, volver a esta pestaña). «Ir a pagar» abre Gumroad en una pestaña nueva y lleva esta a `/pedido/<id>`, que muestra «Esperando tu pago», consulta cada 4 s y pasa sola a «pago confirmado» cuando llega el ping. «Ya pagué» consulta en el momento; «Abrir el pago otra vez» reabre la URL guardada en `sessionStorage`. Dodo y el simulado siguen yendo directo (`components/checkout/payment-handoff.tsx`, `awaiting-payment.tsx`).
- **Textos:** es (tú), voseo para AR/UY (`es-voseo.json`, a mano), pt y en.

## 272 — La mesa revisa el pago con Gumroad: avisos en el diálogo y ayuda si tarda

- **Fecha:** 2026-11-18. Pedido por Sebas ("que participe toda la mesa"); revisaron diseño/UX, producto, marketing, usuario familia, legales y CEO.
- **Hecho en la web:** el diálogo previo avisa que en el resumen de la tarjeta figura Gumroad (no StoryNido), que la invitación de Gumroad a crear cuenta (en inglés) no hace falta, y que en la UE y el Reino Unido Gumroad suma el IVA. Íconos: candado para «sin cuenta», flecha de vuelta para «volvé a esta pestaña». En la espera, el aviso de «Ya pagué» aparece solo si a los 6 s sigue sin confirmarse; a los 3 minutos se ofrece ayuda (revisar el correo y escribirnos).
- **Para configurar en Gumroad (lo hace Sebas, en su cuenta):** perfil «StoryNido» con el avatar del logo; fondo `#FFF8F1`, resaltado `#A33F33`, fuente Inter, bordes grandes (Settings → Profile; tiñe la ficha y el checkout); producto «Pedido StoryNido» (sirve para libros, kits y tarjetas) con miniatura del logo, portada 1280×720 en crema y descripción corta en es/pt/en; texto del recibo y botón «Volver a StoryNido» con el contenido que enlaza a `/mis-pedidos`; producto oculto de Discover/perfil; precio mínimo igual al ebook más barato.
- **Pendiente (propuesto por la mesa):** conciliar con `GET /v2/sales` los pedidos pendientes si un ping se pierde; reembolsar solo cuando el monto no coincide; mails de pago abandonado; cobrar impresos por Gumroad solo con su OK por escrito (legales); términos §5 («los impuestos se indican antes de pagar») y privacidad con Gumroad como vendedor de registro.
- **Salida definitiva:** el CEO propone PayPal integrado en nuestra página; producto propone LLC + Stripe. Lo decide Sebas.

## 273 — El país de los precios, a la vista y con vuelta a la ubicación

- **Fecha:** 2026-11-18. Pedido por Sebas: desde Argentina el pago mostraba la referencia en COP y los textos en «tú».
- **Causa:** su navegador tenía guardado a mano Colombia (`sn_country_choice=CO`, de algún «Enviar a» o prueba anterior). Esa elección dura un año y manda sobre la IP, que sí detecta Argentina (verificado en staging), pero no se veía en ningún lado: Mi cuenta mostraba Argentina (el país deducido al crear la cuenta) mientras el sitio usaba Colombia.
- **Orden:** cuenta con país elegido > elegido a mano en este navegador > ubicación (IP) > idioma del navegador. Al iniciar sesión, si la cuenta tiene país elegido se aplica y la página se refresca enseguida.
- **Pago:** junto al total digital (y en el kit) se ve «Precios para: …» con la opción «Según mi ubicación (país)», que borra la elección y vuelve a la IP. Con sesión, el cambio queda también en la cuenta. En el impreso el país sigue saliendo de la dirección.
- **Mi cuenta:** si la cuenta no eligió país, muestra el que usa el sitio, así coincide con los precios.

## 274 — «Leer el cuento» también en «Tu pedido»

- **Fecha:** 2026-11-18. Pedido por Sebas: el detalle del pedido entregado solo ofrecía «Descargar el PDF»; el visor de DECISIONS 254 estaba solo en Terminados.
- **Decisión:** el detalle del pedido muestra «Leer el cuento» cuando el pedido ya tiene el PDF limpio del libro (`canDownload` y el archivo `book`), igual que la estantería: ebook, impreso y el librito del kit. Las tarjetas impresas no. En un libro, leer es el botón principal y la descarga pasa a secundario; en el kit, «Descargar todo» sigue principal y leer queda al lado.
- **Volver:** el enlace lleva `?desde=pedido` y la X del visor vuelve al pedido (desde Terminados sigue volviendo a Terminados).

## 275 — «Tu pedido» rediseñado: el libro primero, sin pasos repetidos y una columna útil

- **Fecha:** 2026-11-18. Pedido por Sebas («esta también se podría mejorar»); revisaron diseño/UX, usuario familia, producto y marketing.
- **Lo que veía la mesa:** con el libro entregado, la portada era chica; los tres pasos («Pagado», «Creando», «Entregado») tenían el mismo tilde y no decían nada; la columna derecha era solo el precio y quedaba vacía; la caja de opinión, con un comentario grande vacío, pesaba más que el libro.
- **Decisión:**
  - Libro ya recibido (digital listo o impreso entregado): portada grande, el estado con un tilde verde y las acciones («Leer el cuento» principal, «Descargar el PDF» al lado). Los pasos se ocultan; mientras el pedido avanza siguen igual, con el paso en curso girando.
  - Columna del costado (fija al bajar en compu): número corto y fecha del pedido arriba del precio; «¿Otra aventura?» con «Crear otro cuento» cuando ya lo tiene; ayuda con enlace a preguntas frecuentes.
  - Opinión: título y estrellas en una línea; el comentario y «Enviar» aparecen al elegir las estrellas.
- **Textos:** es (vale también para AR/UY), pt y en.

## 276 — Revisión de página bloqueada por el filtro de seguridad: se redibuja, no va a una persona

- **Fecha:** 2026-11-18. Pedido por Sebas: el pedido de «Goodnight, Lu» (cuento para dormir) quedó en revisión manual. El dibujo de la página 10 (Lu en pijama, en la cama) había pasado la moderación, pero el revisor automático de Vertex devolvió `blockReason=PROHIBITED_CONTENT` dos veces (la misma llamada vuelve a bloquear) y la página fue a una persona con «revisión automática no disponible».
- **Cambio:** un bloqueo del filtro de seguridad es `ContentBlockedError` (no reintentable). El control de calidad no repite la misma llamada: redibuja esa página una vez, con ropa completa y pudorosa (si está en la cama, tapada hasta los hombros), plano tranquilo y escena simple, y revisa el dibujo nuevo. No se intenta esquivar el filtro con la misma imagen. Si también bloquea, la página va a una persona como antes. Cuenta dentro de los topes de reparación. Código de calidad nuevo `page_review_blocked`.
- **Avisos:** cuando un pedido termina bien (por ejemplo, tras la revisión manual y el reintento), los avisos `pipeline_failed` abiertos de ese pedido se cierran solos (`resolvedBy: 'system'`). La portada Hoy tampoco muestra avisos viejos de pedidos que ya no están en revisión.

## 277 — La idea de la ficha entra al prompt del cuento y manda sobre los gustos

- **Fecha:** 2026-11-18. La mesa revisó el PDF de «Goodnight, Lu» (Buenas noches, 5 años, gusto «gimnasia»). La ficha promete «la rutina de dormir contada con rima: el baño, el pijama, el último abrazo y las cosas que también se van a dormir». El libro salió de acrobacias: salta en la cama para alcanzar un estante, se cae, hace la vertical contra la pared y un puente. No hay rima, baño ni cosas que se van a dormir.
- **Causa:** las historias con la plantilla genérica (`TEXT_PROMPT`) solo le pasaban a la IA el título, los gustos y «un pequeño desafío y un final feliz». El resumen de la ficha no llegaba al planificador ni al redactor, así que el único tema real era el gusto del chico.
- **Cambio:** `buildStoryPrompt` recibe `premise` (el resumen de la ficha en el idioma del libro) como «Idea de esta historia»: hay que respetarla, y los gustos se suman como detalles sin cambiar la idea. Las historias con la etiqueta «dormir» cambian la regla del desafío por una de energía que baja hasta terminar en la cama. Dos reglas nuevas para todas: lo que lleva el protagonista se llama siempre igual (antes: «frames», «spectacles» y «glasses» en el mismo libro) y no se muestra como bueno lo que un chico podría imitar y lastimarse (saltar en la cama para alcanzar algo, trepar, la vertical contra la pared).

## 278 — Sin páginas mudas en el libro mini ni en los cuentos para dormir

- **Fecha:** 2026-11-19. Elegido por Sebas, a partir del pedido «Goodnight, Lu». La página 8 salió sin texto a propósito (el plan marca 1 o 2 páginas sin palabras en el clímax, de 3 a 6 años, DECISIONS de «Cuentos que cuidan»). Pero cayó en un momento tranquilo de un libro de 10 páginas, y para quien lee parecía un error.
- **Cambio:** el libro mini y las historias con la etiqueta «dormir» no tienen páginas sin texto: si el planificador marca alguna, se escribe igual (y si la dejó con presupuesto 0, recupera el mínimo de palabras). En los libros más largos de 3 a 6 años sigue la regla del clímax.

## 279 — PayPal como cobrador (sandbox en staging)

- **Fecha:** 2026-11-19. Pedido por Sebas («paypal podría ser»), después de la mesa de DECISIONS 272 (el CEO propuso PayPal en nuestra página).
- **Cómo cobra:** Orders v2 con `intent: CAPTURE`, en USD, marca «StoryNido» e idioma según el sitio (`es-MX`, `pt-BR`, `en-US`), sin envío (`NO_SHIPPING`) y «Pagar ahora». El comprador paga con su cuenta PayPal o con tarjeta sin cuenta, en la página de PayPal, y **PayPal lo devuelve solo** a `/pedido/<id>`: no hace falta el diálogo ni la otra pestaña de Gumroad (DECISIONS 271).
- **Confirmación:** el webhook `CHECKOUT.ORDER.APPROVED` captura el pago desde la API (idempotente con `PayPal-Request-Id: capture-<orden>`); `PAYMENT.CAPTURE.COMPLETED` confirma. Los dos dan `checkout.completed` y el pedido pasa a pagado una sola vez (el monto se compara con el congelado). Captura pendiente (revisión de PayPal): se espera. Reembolsos (`PAYMENT.CAPTURE.REFUNDED`) y disputas (`CUSTOMER.DISPUTE.CREATED`) igual que con los otros cobradores. La firma se verifica con `POST /v1/notifications/verify-webhook-signature`, mandando el cuerpo crudo sin volver a serializarlo.
- **Impuestos:** PayPal no es merchant of record: el IVA va incluido en el precio y sale del margen (`taxInclusive`, como Dodo). Las obligaciones de IVA por país quedan de nuestro lado: consulta con contador pendiente.
- **Interfaz:** `PaymentProvider.parseWebhook` puede ser asíncrono (como el de las imprentas).
- **Espera del pedido:** sin URL de pago guardada (PayPal ya volvió), «Esperando tu pago» dice «Estamos confirmando tu pago» en vez de mandar a la pestaña de Gumroad.
- **Infra:** `payment_provider = "paypal"` con los secretos `paypal-client-id`, `paypal-client-secret` y `paypal-webhook-id`; fuera de producción `PAYPAL_ENV=sandbox` siempre. Staging sigue en Gumroad hasta cargar las credenciales del sandbox y aplicar Terraform.

## 280 — Ebook en 2K, título de la tapa más grande y aviso de la dedicatoria en otro idioma

- **Fecha:** 2026-11-19. Pedido por Sebas («si, has»): las tres propuestas que quedaron de la mesa sobre el pedido «Goodnight, Lu».
- **2K también en digital:** las páginas del pedido se dibujaban en 1K en el digital (896 px, ~108 ppi a 21 cm), al lado de la tapa y las páginas de la muestra en 2K (recortadas a 1600 px), y se notaba la diferencia de nitidez. Ahora todo pedido se ilustra en 2K (≈ +USD 0,03 por imagen, DECISIONS 069); el PDF digital sigue con tope de 1600 px. Los precios siguen al costo real (DECISIONS de precios del 7 nov).
- **Tapa:** el nombre llega a 124 pt (antes 78) y reparte 820 pt de ancho entre sus letras (antes 560); lo de antes y después del nombre pasa de 34 a 46 pt. En tapas más angostas que 21 cm baja en proporción.
- **Dedicatoria:** se imprime tal cual la escribe el adulto. Si parece estar en otro idioma que el cuento (detección simple de palabras frecuentes en es, en y pt; con menos de 3 palabras o sin un ganador claro no avisa), se avisa debajo del campo y en el paso de revisión, junto al idioma. No se traduce ni se bloquea.

## 281 — Para colorear siempre en blanco y negro

- **Fecha:** 2026-11-19. Pedido por Sebas: la muestra mini «Para colorear» de Lu salió con páginas pintadas a color.
- **Causa:** el pedido de imagen mezcla el estilo con la foto y la lámina a color, la ropa con colores de la ficha y la «luz cálida» de la plantilla; solo una frase defendía los contornos y nada revisaba el resultado.
- **Regla:** cuando el estilo es el de colorear (o el pedido lo marca con `coloring`), el proveedor suma al final una regla de página para colorear (los colores nombrados son solo formas; se ignoran los colores de la foto y de las referencias). Si la imagen vuelve con color (colorfulness > 15), se pide una vez más; la que quede se pasa siempre a blanco y negro con fondo blanco limpio. Así nunca llega una página a color.
- **Siguiente paso:** fichas por estilo y por tipo de libro, con un control automático propio de cada estilo (elegido por Sebas el mismo día).

## 282 — Fichas de ilustración por estilo y por tipo de libro, con control automático

- **Fecha:** 2026-11-19. Pedido por Sebas («Colorear ya + fichas para todos»), después de la página pintada del libro para colorear de Lu (DECISIONS 281): lo mismo podía pasar con cualquier estilo.
- **Mesa:** no hacen falta skills de ilustradores para la generación (las imágenes las hace Gemini dentro del producto y un skill de Claude no llega ahí). Lo que sirve son fichas como datos en el código, combinadas en vez de escribir cada combinación.
- **Fichas de estilo** (`packages/shared/src/models/style-sheets.ts`, una por cada uno de los 9 estilos): técnica, si usa la paleta de la historia, qué se toma de la foto y de las referencias, qué nunca hace y su control automático. La ficha manda sobre las reglas generales: colorear no tiene paleta y, para 0-2 años, la edad tampoco habla de colores.
- **Fichas de tipo de libro** (cuento, cuento con actividades, actividades, colorear): cuánto detalle y qué composición. Los bebés siguen en la dirección por edad.
- **Control automático de cada imagen**, en el proveedor (cubre muestra, pedido y scripts): píxeles (color mínimo para los estilos a color, color máximo para colorear, tope de saturación) y, en la misma llamada de moderación, rechazo si la técnica es claramente otra (categoría «style»). Si falla se pide una vez más con el motivo; la que quede se usa (colorear siempre en blanco y negro).
- **Calibración y set fijo de pruebas:** los topes salen de las muestras aprobadas de cada estilo (estilos a color 33-60 de color y 0,16-0,58 de saturación; colorear 0,1). `style-checks.test.ts` corre cada muestra contra su ficha; `art-direction.test.ts` combina cada estilo con cada tipo de libro.
- **Pendiente:** medir en el admin cuántas imágenes reintenta el control por estilo, para ajustar topes.

## 283 — El texto nunca tapa el dibujo; tapas con su franja de título y tapa a color en colorear

- **Fecha:** 2026-11-19. Pedido por Sebas («Todo, para todos los tipos»), después de la muestra de colorear de Lu: el panel tapaba media página, «LU» caía sobre la cara y la marca de agua se confundía con las líneas.
- **Colorear:** armado nuevo `strip`: el dibujo arriba (80 %) y el texto en una franja blanca debajo, con letra de epígrafe (el mínimo de la franja). Una sola frase de hasta 12 palabras por página (`COLORING_MAX_WORDS`; tope duro 14). Igual en el PDF y en la vista previa.
- **Cuentos de 0 a 6 años:** la zona calma admite según la letra 12 palabras (0-2), 22 (3-4) o 32 (5-6). Con más, la página pasa sola a papel fundido (antes, recién con más de 45).
- **Actividades:** sin cambios; la consigna ya va en su encabezado, separada del juego.
- **Tapas (todos los tipos):** el pedido de imagen suma una regla de diseño (tercio superior libre, ninguna cara ahí) y la moderación, la categoría «title_zone». «style» y «title_zone» son rechazos blandos: se rehace, pero en el último intento se acepta, para no perder la muestra ni frenar el pedido.
- **Tapa del libro para colorear:** va a color (los mismos contornos, pintados como ya coloreados), con el sello «Para colorear» en la web y en el PDF. El interior sigue en blanco y negro. Es lo que hacen los superventas del rubro (Bobbie Goods, Coco Wyo).
- **Marca de agua:** en las páginas de colorear de la muestra, al 40 %. El libro comprado no la lleva.

## 284 — Muestras por libro: ir y volver no gasta, dos por libro y el doble con compras

- **Fecha:** 2026-11-19. Pedido por Sebas (aprobó la propuesta de la mesa con «ok»): se podía ir y volver en el asistente y rehacer la muestra varias veces, y a veces aparecía «Algo salió mal».
- **Ir y volver sin cambios no rehace:** la muestra guarda una huella de lo que la define (niño, historia, estilo, personajes, ajustes de lectura, idioma, enseñanzas, recuerdos, evento, meta y dibujo). Si al volver la huella es la misma, se muestra la que ya está y no se gasta cupo.
- **Dos muestras completas por libro** (`maxPreviewsPerBook`, editable en Admin → IA). La tercera devuelve `limit_reached_book` con un mensaje amable. Si la generación falla, se devuelve el cupo del libro.
- **Compradores, el doble:** con al menos un pedido pagado, se duplican las muestras por libro y los cupos diario y semanal.
- **Nunca un «Algo salió mal» seco:** la carga de la muestra se reintenta sola una vez; si sigue fallando, un mensaje que dice que la muestra se está terminando y un botón «Reintentar».

## 285 — Tapa de colorear pintada en dos pasos y tope de palabras garantizado en todos los tipos

- **Fecha:** 2026-11-19. Pedido por Sebas después de la muestra de colorear de Lu: «¿no iba a salir a color la tapa?», «texto fuera de hoja» y «revisá todos los prompts en todas las ilustraciones y tipos de cuentos para evitar esto».
- **Tapa de colorear:** pedida a color de una vez, el modelo la devolvía en blanco y negro (la dirección de arte, la ficha y la lámina de referencia son de líneas) y quedaba la de líneas. Ahora se dibuja como una página más (líneas negras, franja del título libre) y un segundo pedido la pinta sin tocar sus líneas, con los colores del personaje; se controla que vuelva a color (si no, se pide otra vez). Cuesta una imagen más por tapa (≈ USD 0,07).
- **Franja de colorear que se adapta:** hasta 14 palabras, 80 % de dibujo; con más (textos viejos o editados), la franja crece (70 % o 62 % de dibujo) y la letra baja hasta un 20 %. Igual en el PDF y en la vista.
- **Tope de palabras garantizado (todos los estilos y tipos de libro):** los prompts ya pedían el rango y el tope de cada edad y tipo (colorear, una frase de hasta 12), y una página pasada se reescribía una vez; pero nada garantizaba el resultado final. Ahora, al terminar el texto de la muestra, la página que todavía pasa el tope se queda con las oraciones enteras que entran (`fitToCap`; evento `length_trimmed` para medir cuántas veces pasa).
- **Texto editado por el adulto:** el mismo tope vale al editar una página (`text_too_long`, con mensaje amable), así el texto siempre entra en su lugar del libro.
- **Armado por tipo:** cuento (zona calma / papel fundido según palabras), colorear (franja que se adapta), 9+ (página de texto con ajuste de letra) y actividades (consigna en su encabezado). El test del PDF prueba el tope de cada franja y un pie largo de colorear sin desborde.

## 286 — El personaje se dibuja con lo de ahora: fotos vigentes, rasgos corregidos y la nota del adulto primero

- **Fecha:** 2026-11-19. Pedido por Sebas con Lu: borró la foto con anteojos, quedaron dos sin anteojos y «Actualizar su dibujo» volvió a salir con anteojos; el texto escrito en «Ajustar el parecido» no se tomaba.
- **Rasgos de una foto borrada:** el dibujo nuevo del perfil partía de los rasgos del dibujo anterior (leídos de la foto con anteojos), con los anteojos fijados como «obligatorios». Ahora cada dibujo guarda de qué foto (o rasgos) salió (`source`) y sus rasgos solo se reusan si el dibujo nuevo sale de esa misma foto; si no, se parte de lo que se ve en la foto vigente.
- **«Ajustar el parecido» del perfil estaba al revés:** las casillas de «¿Qué ajustamos?» se mandaban como rasgos que tienen que quedar iguales, así que marcar «Los anteojos» los fijaba. Ahora, como en la muestra, cada casilla abre la elección del rasgo (pelo, piel, ojos, anteojos, rasgo distintivo) y se manda el valor corregido. También se puede ajustar el dibujo actual, no solo uno nuevo.
- **La nota del adulto manda:** antes iba pegada al final de la ficha del personaje, después de la regla de accesorios, y el modelo la ignoraba. Ahora va aparte y última en el pedido de imagen (`correction`), con prioridad sobre la foto y los dibujos de referencia.
- **Anteojos solo por el rasgo:** la foto y los dibujos de referencia ya no dicen «copiá los anteojos»; los anteojos siguen lo que dice la ficha (leída de la foto o corregida por el adulto).
- **Lo corregido sigue:** al corregir en una muestra o aprobar un dibujo del perfil, los rasgos quedan guardados en el personaje para esa foto (`correctedTraits`) y los próximos cuentos con esa foto parten de ahí (antes cada cuento volvía a lo leído de la foto y a la lámina guardada sin corregir).

## 287 — PayPal dentro de StoryNido: botones en un diálogo y confirmación inmediata

- **Fecha:** 2026-11-19
- **Contexto:** con PayPal (279), «Pagar» llevaba a la página de PayPal (pedía iniciar sesión y parecía que se salía de StoryNido). Sebas pidió que el pago quede en nuestra página y preguntó qué hace quien no tiene cuenta de PayPal.
- **Decisión:** la API sigue creando la orden (precio congelado, idempotencia por pedido) y la web la paga con el SDK de PayPal en un diálogo sobre el checkout: botón «PayPal» (ventanita encima) y botón «Tarjeta de débito o crédito» (formulario dentro de la página, sin cuenta; PayPal lo muestra según el país del comprador y de la cuenta). La orden usa `application_context` en vez de `payment_source.paypal` para que sirva a los dos botones y al enlace de respaldo. Al aprobar, la web llama a `POST /v1/orders/:orderId/confirm-payment`: la API cobra la orden guardada en el pedido (`PaymentProvider.confirm`, opcional) y la marca pagada en el momento; el webhook queda de red (el pedido pasa a pagado una sola vez). La captura ya no usa `PayPal-Request-Id`, para que un intento antes de aprobar no quede guardado; cobrar dos veces no es posible (ORDER_ALREADY_CAPTURED). Si el SDK no carga (bloqueador de anuncios) o falta `NEXT_PUBLIC_PAYPAL_CLIENT_ID`, se usa el enlace a PayPal como hasta ahora.
- **Alternativas:** campos de tarjeta propios (Advanced Card Fields): exige aprobación de PayPal por país y cuenta comercial; se puede sumar después sobre el mismo diálogo. Esperar solo al webhook: tarda segundos o minutos en sandbox.
- **Motivo:** el comprador no sale de StoryNido, puede pagar con tarjeta sin crear cuenta y ve el pedido confirmado al instante.

## 287 — Las notas de «Ajustar el parecido» se moderan como pedidos al dibujante

- **Fecha:** 2026-11-19. Sebas escribió «no usa anteojos. saca mano de cara» y el filtro respondió «Ese texto no es apto para un cuento infantil».
- **Causa:** la nota pasaba por las reglas de moderación del texto del cuento, que rechazan «instrucciones a la IA», y una nota de ajuste es justamente una instrucción.
- **Cambio:** `moderateText(text, { purpose: 'correction' })` para la nota y el rasgo distintivo, con reglas propias: el aspecto, la pose, la ropa, la edad, el pelo o los anteojos se permiten; se sigue frenando lo peligroso, la burla al cuerpo y los intentos de cambiar otras instrucciones.
- **Pose de la foto:** el pedido de imagen ahora dice que no se copien la pose ni los gestos de la foto (p. ej. la mano en la cara).

## 288 — La lámina aprobada manda: el ajuste la edita, la nota sigue y la foto no entra en las páginas

- **Fecha:** 2026-11-19. Mesa completa sobre el parecido, pedida por Sebas («el parecido es casi la clave del éxito»). Arreglos P0, sin costo extra. Documento: «Parecido del personaje: propuesta de la mesa».
- **Recorte de la foto:** 1,8 veces la cara (antes 2,4). Entra el pelo y el cuello, no las manos ni la pose. Vale para las fotos que se suban desde ahora.
- **Lámina sin reglas de página:** `characterSheetDirection` saca el tercio para el texto, el plano general, las diagonales y el encuadre de cine, que achicaban la cara y cambiaban la pose.
- **El ajuste edita:** «Ajustar el parecido» (en la muestra y en el perfil) manda el dibujo actual (`editOf`) y pide cambiar solo lo pedido. Antes dibujaba otro personaje desde cero.
- **La nota sigue:** las notas se suman (`joinCorrections`), quedan en la lámina (`preview.character.correction`), en el libro (`characterNote`) y en el personaje (`correctedTraits.note`), y van en cada página de la muestra y del libro final.
- **Páginas sin la foto cruda:** con lámina aprobada, la portada y las páginas de la muestra usan solo la lámina, como el libro final. La foto envejecía al personaje o deshacía lo corregido.
- **Dibujo del perfil como referencia:** solo con «Usamos el dibujo de…» o si salió de la misma foto que el libro.
- **Rasgos de adulto:** pómulos, mandíbula marcada, «adult», tatuajes y piercings no pasan a la ficha.
- **Al corregir** se borra la lámina guardada de ese estilo: el próximo cuento la redibuja con lo corregido.

## 289 — Parecido P1: todas sus fotos, control de parecido y edad, y 3 versiones para quien ya compró

- **Fecha:** 2026-11-19. Sebas eligió el paquete P1 de la mesa («ok, hacé A»), con un límite: un solo dibujo para quien todavía no compró; las 3 versiones, solo para quien ya compró.
- **Todas sus fotos:** la lámina y el dibujo del perfil reciben hasta 3 fotos vigentes (`character.morePhotos`), no solo la primera. La ficha de rasgos sigue saliendo de la primera.
- **Control de parecido y edad** (`checkLikeness`): un modelo de texto barato compara la lámina con las fotos (puntaje 1 a 5, edad aparente y anteojos). No usa reconocimiento facial ni guarda vectores de la cara. Si el puntaje es menor a 4, la edad no coincide o los anteojos no son los de la ficha, se redibuja una vez con lo que falta y se queda la mejor. Corre en la lámina del libro, el ajuste y el dibujo del perfil. Cuesta ≈ US$0,005 por control y una imagen más (≈ US$0,07) solo cuando falla. El puntaje queda en los logs («likeness checked») para medir cuántas pasan a la primera.
- **3 versiones para elegir:** en «Crear / Actualizar su dibujo» del perfil, quien tiene un pedido pagado recibe 2 versiones más (`drawingAlternatives`) y elige con `chooseChildDrawing`. Al ajustar se edita una sola.

## 290 — PayPal: leer la orden antes de cobrarla (sin errores 422 en el panel)

- **Fecha:** 2026-11-19. Pedido por Sebas ("¿no podés arreglar esos errores en PayPal?"): el panel del sandbox mostraba errores 422 en `POST /v2/checkout/orders/<id>/capture`, aunque el pago había pasado.
- **Causa:** la vuelta a la página del pedido (`confirm-payment`) y el webhook `CHECKOUT.ORDER.APPROVED` intentaban cobrar la misma orden; el segundo recibía `ORDER_ALREADY_CAPTURED`. Y al volver de un pago no terminado se intentaba cobrar una orden sin aprobar (`ORDER_NOT_APPROVED`). Los dos se toleraban, pero quedaban como errores en PayPal.
- **Decisión:** antes de cobrar se lee la orden (`GET /v2/checkout/orders/<id>`). `COMPLETED`: se usa la captura que ya tiene, sin volver a cobrar. Distinta de `APPROVED`: no se intenta. Solo con `APPROVED` se cobra, ahora con `PayPal-Request-Id: capture-<orden>` (seguro porque nunca se manda antes de aprobar): dos cobros simultáneos reciben la misma captura. Si igual llega un 422 por una carrera, se vuelve a leer la orden.
- **Tests:** `packages/providers/src/paypal/payment.test.ts` (orden ya cobrada sin llamada a `/capture`, sin aprobar sin llamada a `/capture`, carrera con 422).

## 291 — Colores suaves en todos los estilos y tipos; título sin tapar la cara

- **Fecha:** 2026-11-19. Pedido por Sebas con el libro de Luli (Para colorear): colores chillones (verde lima, azul y rojo puros) y el título tapaba la cara en la tapa.
- **Causa:** la regla de pintura de la tapa de colorear (DECISIONS 285) pedía «bright, cheerful flat colors» y su tope de saturación era 0,75; los demás estilos solo recibían la paleta suave en la dirección de arte, sin una regla al final del pedido ni un tope bajo. La franja del título se pedía en «el tercio de arriba», pero título y subtítulo ocupan cerca del 40%.
- **Decisión:** `SOFT_COLOR_RULE` va al final de todo pedido a color (cualquier estilo y tipo de libro); la tapa de colorear se pinta con colores suaves y apagados, tope 0,5; topes de las fichas 0,7/0,62 → 0,6 (las muestras aprobadas llegan a 0,58). La zona del título pasa a ser el 40% de arriba, también en el control `title_zone` y en el segundo paso de la tapa.
- **Tests:** `style-checks.test.ts`, `vertex.test.ts` (tapa de colorear con colores suaves).

## 293 — Tarjeta rechazada al cobrar con PayPal: se avisa y se elige otra, sin quedar «esperando el pago»

- **Fecha:** 2026-11-19. Sebas pagó con una tarjeta de prueba y el pedido quedó en «Esperando la confirmación del pago» para siempre.
- **Causa:** PayPal aprobó la orden pero rechazó la tarjeta al cobrarla (422 INSTRUMENT_DECLINED). La API lo trataba como falla del cobrador (500) en la confirmación y en el webhook, así que el comprador no se enteraba y PayPal reintentaba el aviso muchas veces.
- **Decisión:** el adaptador lanza `PaymentDeclinedError` (nuevo) en ese caso. La confirmación (`confirm-payment`) responde 402 `payment_declined`; el webhook acepta el aviso y lo ignora (PayPal deja de reintentar). En el cuadro de pago, la web muestra «tu tarjeta fue rechazada» y llama a `actions.restart()` para elegir otra tarjeta o PayPal sobre la misma orden. Si el comprador vuelve a la página del pedido (enlace de respaldo), se muestra el aviso con el botón «Probar con otra tarjeta».
- **Motivo:** una tarjeta rechazada es algo normal de la compra; el comprador tiene que saberlo y poder reintentar, y los registros no deben llenarse de falsos errores.

## 292 — El título siempre sobre la portada de un libro listo

Sebas vio en «Tu pedido» la portada sin título (la ilustración nunca lo trae). Ahora toda portada generada de un libro con título lo lleva encima, igual que el visor y el PDF: cabecera del pedido, estantes de Mis cuentos (borradores con portada, pedidos, terminados), tarjeta «Lo próximo» de la home y de Mis cuentos. Escala con el ancho de la portada, así que también se ve en miniaturas. Quedan sin título las fotos del personaje y la lista compacta de 44 px.

## 294 — Sin contacto físico con quien no es de la familia directa, en texto y dibujos

- **Fecha:** 2026-11-19. Sebas vio «Luli y el volcán del enojo» (para colorear, 6–8): una página con un abrazo apretado de un amigo, dibujado con los cuerpos fundidos y sin caras. La mesa (legales, usuario familia, usuario profesional, producto) coincidió: es un riesgo de confianza y de percepción para un producto con fotos de menores, y más en Profesionales. La causa era la ficha del catálogo («con un abrazo y un amigo») y que ningún prompt decía nada del contacto.
- **Regla (todas las líneas y tipos de libro):** el protagonista no abraza, besa, carga ni se sienta en el regazo de nadie fuera de su familia directa (mamá, papá, abuelos, hermanos), y nadie fuera de la familia lo toca. El consuelo con amigos, docentes o profesionales va con palabras, estar al lado, un objeto compartido o chocar los cinco. Con la familia, un abrazo corto solo si el pedido lo pide, como mucho uno por libro (salvo cuentos de cariño familiar), contado por lo que siente; sin besos en la boca, cosquillas ni secretos adulto–niño. Quien quiere un abrazo lo pide y el otro puede decir que no.
- **Dónde:** `TOUCH_STORY_RULE` (reglas narrativas del cuento), plan editorial y describeScenes (la escena muestra el momento antes o después, nunca el abrazo), `BODY_CONTACT` en la dirección de arte (distancia personal, abrazo familiar de costado con ambas caras, ropa completa y modesta; se suma a pedidos viejos con `withCurrentGuards`), revisión de página (un abrazo es motivo de redibujo), `touchPages` en los controles de oficio (reescribe si hay contacto sin familia en la página) y fichas del catálogo («Volcán» y «Te quiero» sin cosquillas ni abrazo de amigo; la rutina de dormir mantiene el último abrazo con mamá o papá).
- **Datos:** las fichas de Volcán y Te quiero se actualizaron en staging a mano, solo esos textos, sin `--refresh-catalog`, para no pisar lo editado en el admin.

## 295 — Libros impresos apagados con un solo interruptor hasta tener cobro y muestra

- **Fecha:** 2026-11-19. Sebas vio en el kit de cumpleaños «¿Y un libro solo para…?» con «Libro impreso» sin precio. Todavía no hay proveedor de pago para físicos ni muestra aprobada.
- **Interruptor:** `PRINT_ENABLED` en la API (por defecto apagado en staging y producción, prendido en local/test). Apagado, el registro de proveedores no tiene imprentas activas: la oferta del país, el creador, la ficha, el checkout, la landing y Cómo funciona dejan de ofrecer o cobrar impresos, y el servidor rechaza pedirlos. Para reabrir: `PRINT_ENABLED=true` en la API más las opciones de impresión habilitadas.
- **Kit:** la sección del libro aparte se oculta mientras no haya impresos a la venta; Eventos no muestra impresos sin precios.

## 296 — Comprobante de compra en PDF (no es una factura)

- **Fecha:** 2026-11-19. Sebas todavía no tiene sociedad (SRL/LLC) para facturar y quiere probar que todo funcione. Mientras tanto, cada cliente recibe un comprobante de compra con la marca.
- **Decisión:** al confirmarse el pago, el mail «Recibimos tu pago» lleva adjunto el PDF (A4, una página, es/en/pt) con marca v3 (Quicksand, Lora, Caveat, durazno y salvia): número de pedido (`SN-` + 8 caracteres), fecha del pago, medio de pago y su referencia, libro y formato, descuento, envío, impuestos incluidos y total, en la moneda cobrada. El mismo PDF se baja desde «Tu pedido» («Descargar comprobante», `GET /v1/orders/:id/receipt`, solo el dueño, con pago confirmado). Se arma al momento, no se guarda.
- **Aviso fijo en el documento:** «Este comprobante no es una factura»: constancia de compra sin validez fiscal; quien necesite factura escribe desde el contacto con su número de pedido. Sin CUIT, razón social ni datos fiscales hasta que exista la sociedad que factura; entonces se cambia por la factura real (ARCA si vende desde Argentina).
- **Dónde:** `packages/emails/src/receipt.ts` (PDF con pdf-lib, fuentes embebidas en `receipt-fonts.ts` para que viajen dentro del bundle de la API), `EmailNotifier.receiptData`, adjunto en el proveedor Resend (si el PDF falla, el mail sale igual), `paidAt` en el pedido.

## 297 — Textos del sitio sin promesa de impreso mientras `PRINT_ENABLED` esté apagado

- **Fecha:** 2026-11-19. Barrido de la mesa (legales, producto, marketing) tras DECISIONS 295.
- **Cambios:** descripción de la web, pie, Familias, «Así lo recibes», Cómo funciona (se quita la fila de impresos y «Impreso: muy pronto»), FAQ del kit, kit y «El cuento grande del cumpleañero» ya no dicen impreso, tapa dura ni envío. En es, en, pt y voseo.
- **Pendiente (Sebas / contenido):** términos, reembolsos, envíos y FAQ general viven en Firestore y siguen describiendo el impreso; es texto legal y se edita desde el admin, no desde código.

## 298 — Si el modelo no devuelve imagen al reparar una página, no se cae todo el control de calidad

- **Fecha:** 2026-11-20. Pedido de staging `J6tlGKkq…` (kit Celebraciones, PayPal): `quality_check` falló con «[vertex] El modelo no devolvió ninguna imagen» (HTTP 500 de Vertex) y quedó «En revisión» con 24,99 US$ cobrados.
- **Causa:** al reparar una página, `illustrate` dejaba subir el error del proveedor cuando el modelo respondía sin imagen (o bloqueaba la escena). Solo se capturaba el rechazo de la moderación, así que un único dibujo vacío tumbaba el paso entero, dos veces, en vez de afectar a una página.
- **Arreglo:** nuevo `ImageNotReturnedError` (vertex lo lanza al no haber imagen o bloquear la escena). `illustrate` lo cuenta como intento fallido, anota `image_not_returned` y el intento siguiente pide una escena más simple. Si no sale ninguno, rige lo de siempre: reparación → revisión humana de esa página (no del libro).
- **Prevención:** prueba de emulador con reparaciones sin imagen.

## 300 — Revisión de precios y márgenes de todo el sitio

- **Revisado en staging:** API de oferta (AR, BR, CL, ES, MX, US, UY), Admin → Precios, Países y Kit, home, Familias, Profesionales, Celebraciones, Cómo funciona, historias, FAQ y legales. Los 16 precios de ebook (extensión × tipo) salen del mismo cálculo que el checkout y coinciden: mini 14,99, corto 16,99, clásico 22,99, gran aventura 24,99 (actividades y profesional más bajos, nunca debajo de 13,99). Ningún texto lleva un precio escrito a mano.
- **Desajuste corregido:** la estimación de comisión del panel (contribución, «Hoy») no conocía PayPal y lo calculaba como Dodo (5,5 % + 0,40). Ahora PayPal 5,4 % + 0,30 y es el proveedor por defecto para `mock` y desconocidos.
- **Prueba nueva:** `price-closes.test.ts` fija que cada precio de lista deja el margen objetivo después de la comisión, que el profesional no baja del margen neto mínimo ni de 13,99 y la tabla de listas.
- **Abierto (decisión de Sebas):** IVA real por país (solo México cargado; ES, CL, CO, PE, BR, AR y UY figuran 0 % y el recibo dice «impuestos incluidos» sin monto); el kit de Celebraciones tiene precio manual, no derivado de costo + comisión.

## 299 — El interruptor del impreso entra en Terraform y se documenta cómo activarlo

- **Fecha:** 2026-11-20. Sebas quiere salir con digital y tener el impreso listo para prender en pocos días.
- **Cambio:** variable `print_enabled` (por defecto `false`) que fija `PRINT_ENABLED` en la API de cada ambiente; ya no hace falta tocar variables de Cloud Run a mano. Guía de activación y prueba de punta a punta en [`IMPRESO-ACTIVACION.md`](IMPRESO-ACTIVACION.md).
- **Ojo:** producción tiene `print_providers = ["mock"]`; al activar hay que ponerle las imprentas reales y cargar los secretos de Lulu, Gelato y Cloudprinter.

## 301 — Panel «Visitas y campañas» en el admin (contadores propios, sin cookies)

- **Fecha:** 2026-11-20. Sebas quiere ver, por cada página pública, de dónde llega la gente (redes, campañas), qué ve, de qué país es y qué termina en muestra o compra. La mesa (marketing, ventas, legales, diseño-ux) descartó la Data API de GA4 para esto: pide cuenta, propiedad y credenciales de Google (las crea Sebas), solo cuenta a quien aceptó cookies, y sus datos no se cruzan con nuestros pedidos. GA4 y Meta Pixel siguen igual (con consentimiento) para anuncios.
- **Decisión:** contadores diarios propios en Firestore `trafficDaily/{día}` (un mapa por dimensión, como `loginMetrics`). **Sin cookies, sin IP, sin identificadores y sin guardar el navegador**: del navegador solo se saca celular/tableta/computadora y se descartan robots. Solo páginas públicas (nunca creador, cuenta ni pago) y respeta «No rastrear» y Global Privacy Control. País: el que ya detecta el sitio (cookie `sn_country`); **ciudad no**: con país alcanza y es más privado.
- **Qué cuenta:** vistas por ruta (sin idioma ni parámetros), «entradas» (la primera página de la visita, con dominio de la página de origen y UTM), país, dispositivo e idioma. Red de origen por `utm_source` o dominio (WhatsApp, Instagram, TikTok, Facebook, YouTube, X, Google…). WhatsApp e Instagram a veces no mandan origen y caen en «Directo»: por eso el panel trae un armador de enlaces con UTM.
- **Embudo:** empezó, muestra, pago y compra (`create_started`, `preview_created`, `begin_checkout`, `purchase`) salen **solo con consentimiento de analítica**, porque usan el origen guardado en el navegador (`sn_attr`, 30 días). Sin consentimiento no se manda el paso. El panel lo aclara. La compra cuenta pedidos, no dinero: el dinero sigue en «Hoy».
- **Dónde:** contrato `trafficHit` (público) y `adminTraffic` en `packages/shared`; API `services/api/src/routes/traffic.ts` y `traffic/`; web `apps/web/src/lib/traffic.ts` + `Analytics`; admin `/traffic` (área Marketing).
- **Pendiente legal:** sumar una línea a la política de privacidad pública (en Firestore, se edita desde el admin): «Contamos visitas de forma agregada, sin cookies ni datos personales». Revisión del abogado junto con `docs/PRIVACY.md`.
- **Fase 2 posible:** guardar el origen en el pedido para ver ingresos por campaña; alertas cuando una campaña convierte mal.

## 300 — Seguimiento de PayPal en el admin («Cobros PayPal»), solo lectura

**Qué.** Pantalla nueva en Administración con: cobrado, comisión real, neto, reembolsado; saldo de la billetera (disponible, retenido, total); conciliación pedido ↔ PayPal; cobros por pedido; disputas; reembolsos y retiros; todos los movimientos. Ruta `GET /v1/admin/paypal?days=7|30|90`.

**Comisión real.** Al capturar, PayPal informa `seller_receivable_breakdown` (comisión y neto). Se guarda en el pedido (`payment.feeMinor`, `payment.netMinor`) y el dashboard «Hoy» usa esa comisión en vez de la estimada (METRICS_VERSION 4 recalcula los días guardados). Para los pedidos anteriores sin dato se estima con `PAYMENT_FEES.paypal` = 5,4 % + US$ 0,30 (cuenta de Argentina verificada el 19 nov 2026).

**Lectura de PayPal.** `PaymentProvider.reporting` (opcional) con saldo (`/v1/reporting/balances`), movimientos (`/v1/reporting/transactions`, tramos de 30 días, hasta 90 días) y disputas (`/v1/customer/disputes`). Solo GET. Cada sección falla por separado y el error explica el permiso que falta (activar «Transaction Search» y «Disputes» en la app REST de PayPal).

**Conciliación.** Se cruza por el ID de la captura (`payment.paymentId`). Marcas: coincide, no aparece en PayPal (solo si pasaron más de 3 h, el atraso de PayPal), otro importe, y cobros de PayPal sin pedido nuestro (webhook perdido).

**Límites a propósito.** Desde el admin no se reembolsa ni se retira nada: el reembolso sigue en el detalle del pedido (con confirmación y auditoría) y los retiros se hacen en PayPal (en USD: convertir a pesos dentro de PayPal cuesta 3,5 % extra). El aviso de disputa ahora dice el monto en dólares y el pedido.

**Pendiente de Sebas.** Activar «Transaction Search» y «Disputes» en la app de PayPal (sandbox ahora; en vivo cuando exista la app). Webhooks a suscribir: `CHECKOUT.ORDER.APPROVED`, `PAYMENT.CAPTURE.COMPLETED`, `PAYMENT.CAPTURE.REFUNDED`, `CUSTOMER.DISPUTE.CREATED`.

## 302 — El kit de Celebraciones tiene piso de costo (2026-11-20)

- **Decisión de Sebas (20 nov 2026):** el precio del kit sigue el costo + comisión como los libros, con la opción «piso por costo».
- **Regla:** el diseño (trae el mini cuento y la invitación) no se cobra por debajo de IA del mini + margen neto mínimo del ebook + comisión del producto digital, redondeado a ,99 hacia arriba (`withKitCostFloor`, aplicada en las dos implementaciones del catálogo, así que la oferta, el checkout y la landing leen el mismo valor). El precio cargado a mano manda si es mayor; las piezas extra no cambian.
- **Efecto con PayPal 5,4 % + 0,30:** diseño 9,99 → 10,99; invitación sola 10,99; kit completo 24,99 → 25,99. Antes la invitación sola dejaba ~7,65 netos, bajo el piso de 8.
- **Pendiente de revisar:** el costo real de IA del kit (se supone el del mini; si hay contornos de colorear con IA, el piso sube).

## 303 — Mail al cliente cuando su pedido pasa a revisión manual

- **Fecha:** 2026-11-20. La mesa (usuario eventos, producto) vio que «Tu pedido» promete «te avisamos por correo» cuando una persona revisa el libro, pero ese mail no existía: solo se avisaba al equipo.
- **Decisión:** plantilla `order_in_review` (es/en/pt): «Estamos revisando tu pedido», sin plazos inventados, con el link al pedido. Sale una sola vez, cuando el pedido cae en `qa_failed` (`orderStatus`), y si el libro termina bien después llega el de «listo» como siempre.
- **Queda para después (mesa):** entrega parcial de piezas listas, reembolso automático tras 24 h en revisión, alerta por tasa de `image_not_returned`.

## 305 — Reparaciones de ilustraciones: el redibujo sabe qué corregir y el gasto se cuenta

- **Fecha:** 2026-11-20. Pedido de prueba OKeC6QiRy63O62IzPoY1 (Gran aventura, imprimible): el control de calidad redibujó varias páginas y terminó en revisión manual (luz del faro encendida cuando debía estar apagada, dos faros, ropa equivocada).
- **Causa 1:** el redibujo solo recibía los rasgos de personaje que no coincidían (o «the scene matches the page»). El motivo real del fallo (luz, objeto duplicado, ropa) no llegaba al modelo, así que repetía el error y se gastaban los 2 intentos por página.
- **Causa 2:** el gasto de las reparaciones de un QA que termina en revisión manual no se sumaba a `costsUsdMicros.ai` del pedido (solo se sumaba si el paso terminaba bien). El margen en el admin se veía mejor de lo real.
- **Cambios:** `reviewPage` devuelve `repairInstructions` (instrucciones en positivo, lo que la nueva imagen debe mostrar) y el redibujo las usa primero; `HumanReviewError` lleva el costo gastado y el pipeline lo suma al pedido y al paso.
- **No cambia:** topes de reparación (2 por página, 30 % del libro, US$1,50), reglas de estilo/contacto/colores.
- **Pasa al hilo de prompts (planStory):** expresar estados como «linterna apagada» en mustBeVisible, un solo faro/edificio por escena, y ropa especial de la escena siempre en `outfits`.

## 304 — El detalle del pedido muestra el costo de IA real (2026-11-20)

- **Pregunta de Sebas:** en «Márgenes por producto» un Gran aventura en tapa blanda mostraba IA US$ 19,96 y margen por unidad US$ 3,58, mientras el detalle del pedido decía IA US$ 4,00.
- **Causa:** el detalle sumaba `costsUsdMicros.ai` (solo la primera pasada de ilustraciones); la tabla suma `aiUsage` por pedido, que incluye reparaciones, revisión humana y rehechos de página. La tabla era la correcta.
- **Arreglo:** el detalle usa el mayor entre `costsUsdMicros.ai` y la suma de `aiUsage` del pedido.
- **Conclusión de costos:** ese pedido (2 de nov, pago simulado, revisión humana con reparaciones) gastó ~US$ 20 de IA, unas 4 veces lo previsto (US$ 0,15 × 30 páginas). Aun así no perdió: 63,05 − comisión 3,70 − IA 19,96 − imprenta y envío 35,81 = +3,58. Con las reglas de hoy el mismo libro costaría ~US$ 70,76 (39,99 + envío 31,77) y dejaría ~US$ 26 con IA prevista y ~US$ 11 con ese gasto atípico; el punto de equilibrio está en unos US$ 30 de IA.
- **Corrección (20 Nov):** el primer despliegue leía las fuentes del disco con `import.meta.url`; el bundle de la API no incluye esos archivos y el comprobante daba error en staging. Ahora las fuentes van embebidas en el código.

## 306 — El margen del detalle del pedido descuenta la comisión de pago (2026-11-20)

- **Problema:** en el detalle de un pedido impreso de prueba el margen mostraba US$ 21,54 porque no restaba la comisión de PayPal (~2,94); el neto real era ~18,60. La portada «Hoy» y la tabla por producto ya restaban la comisión.
- **Arreglo:** el detalle muestra «Comisión de pago» (la real si PayPal la informó, si no la estimada del proveedor) y el margen es ingreso − impuestos − comisión − IA − impresión y envío.

## 307 — El admin se organiza por áreas de trabajo (2026-11-20)

- **Pedido de Sebas:** un menú superior con lo más importante y, al elegir una opción, el menú vertical de siempre con sus secciones, pensado por puestos operativos (CEO, marketing, operaciones, administración, usuarios).
- **Cambio:** barra superior con 7 áreas: General (Hoy), Marketing (Visitas y campañas, Cupones, Promociones, Descuentos por volumen), Operaciones (Revisión manual, Calidad y canales, Imprentas, IA), Administración (Pedidos, Cobros PayPal, Precios y márgenes, Eventos, Países e impuestos), Usuarios (Clientes, Cotizaciones, Equipo del panel), Contenido (Historias, Colecciones, Estilos, Enseñanzas, Opciones editoriales, Textos del sitio) y Sistema (Sitio, Modelos de IA, Integraciones, Auditoría). El área sale de la ruta; General no muestra menú vertical porque solo tiene Hoy.
- **Avisos:** cada área muestra un punto (rojo si hay urgentes) según `/v1/admin/attention`: pagos y disputas en Administración, revisión, atascados, impresión e IA en Operaciones, cotizaciones en Usuarios.
- **Búsqueda:** pasó a la barra superior y recorre todo el panel, con el área de cada resultado. Imprentas pasó de Administración a Operaciones, y IA de Producción a Operaciones. Nada se borra; solo cambia dónde se ve.
- **Portadas (paso 2):** cada área abre en «Resumen» (`/areas/<área>`) con avisos del área, cuatro números de los últimos 30 días, un gráfico de barras y las secciones: Marketing (tráfico y embudo), Operaciones (cola de revisión, IA de hoy, calidad, pedidos en proceso), Administración (ventas, comisión, contribución, reembolsos), Usuarios (clientes, cotizaciones, equipo), Contenido (catálogos) y Sistema (modo del sitio y últimos cambios). General sigue siendo Hoy. Solo lectura: usan rutas del admin que ya existían.

## 308 — Las direcciones de ejemplo llevan documento para cotizar con Lulu

- **Fecha:** 2026-11-20. En la prueba del impreso, la actualización diaria de costos de Lulu fallaba en Argentina, México y Brasil con `recipient_tax_id` requerido: las direcciones de ejemplo no tenían documento. El pago real ya lo pide (DECISIONS 233).
- **Cambio:** `SAMPLE_PRINT_ADDRESSES` suma un documento de ejemplo válido en AR, MX, CL, PE y BR. Solo se usa para cotizar, nunca para pedidos.

## 309 — Marketing → Redes sociales y mejor atribución de visitas

- **Fecha:** 2026-11-21. **Pedido de Sebas:** ver en el admin, dentro de Marketing, las estadísticas de Instagram, TikTok y Pinterest.
- **Qué hace:** `Marketing → Redes sociales` (`/social`) muestra por red seguidores (y cuánto cambiaron), impresiones, alcance y clics, más las entradas al sitio, los cuentos empezados y las compras que cada red trajo (del panel «Visitas y campañas»). Una lectura diaria (Cloud Scheduler `social-sync`, 06:30 UTC → `POST /jobs/social-sync`) guarda los números en `socialDaily/{día}`; el botón «Actualizar ahora» la dispara a mano. Solo lectura: no publica nada en ninguna red.
- **Por red:** Pinterest API v5 (`user_account` + `analytics`, días READY; token de renovación automático); Instagram Graph API (seguidores, `views`, `reach`, `website_clicks`, `profile_views`, cada uno aparte para que uno sin permiso no tire el resto); TikTok Display API (seguidores y vistas de los últimos 20 videos; no da números por día, el token dura 24 h y se renueva en cada lectura).
- **Credenciales:** en Secret Manager y variables de la API (`PINTEREST_*`, `INSTAGRAM_*`, `TIKTOK_*`); Terraform las expone solo para las redes listadas en `social_networks` (por defecto ninguna). Cada red se activa sola cuando tiene sus claves; sin ellas el panel la muestra «sin conectar» con los pasos que faltan. Excepción: el token de renovación rotado de Pinterest y TikTok se guarda en `socialTokens/{red}` (solo servidor, sin reglas de lectura) porque una API no puede escribir en Secret Manager sin permisos nuevos.
- **Atribución:** el panel de visitas ahora cuenta `utm_content` y `utm_term` (tablas «Piezas» y «Palabras») y reconoce el origen por identificador de clic (`fbclid` → Facebook/Meta, `ttclid` → TikTok, `epik` → Pinterest) cuando no hay UTM ni página de origen. Solo se envía cuál identificador traía el enlace, nunca su valor.
- **Cuentas:** Instagram y TikTok @storynido.redes, Pinterest storynido.

## 310 — Marketing → Google Analytics (lectura de GA4 en el admin)

- **Fecha:** 2026-11-22. **Pedido de Sebas:** que los datos de Google Analytics lleguen a las estadísticas del admin.
- **Qué hace:** `Marketing → Google Analytics` (`/analytics`) muestra usuarios, sesiones, vistas, compras e ingresos, usuarios por día, pasos del embudo (`create_started`, `preview_created`, `begin_checkout`, `purchase`), fuentes, países y páginas más vistas. Son solo las visitas de quienes aceptaron la analítica (por eso da menos que «Visitas y campañas», que cuenta sin cookies). Solo lectura.
- **Cómo:** `GET /v1/admin/analytics` llama a la API de datos de GA4 (`runReport`) con la cuenta de servicio de la API (credenciales por defecto, sin claves nuevas) y guarda 10 minutos en memoria cada período. No se guarda nada en Firestore.
- **Configuración:** `GA4_PROPERTY_ID` (ID numérico de la propiedad StoryNido, `565435245`; Terraform `ga4_property_id`). Hace falta activar la API «Google Analytics Data» en el proyecto y dar a la cuenta de servicio de la API acceso de **Lector** en la propiedad. Sin eso el panel avisa qué falta, sin romper nada.

## 311 — El texto se mide antes de elegir dónde va (sin tapar caras)

Sebas (23 nov 2026, «Angelica y el secreto del fondo del mar» en staging): el texto en MAYÚSCULAS
tapaba la cara de la nena. Causa: la zona calma (un tercio) se elegía por cantidad de palabras, pero
la letra de 3-6 años es ancha y 20 palabras ocupan ~45 % de la hoja; el visor además mostraba la
letra máxima sin achicarla (el PDF sí la achicaba), y la muestra no controlaba caras bajo el texto.

- `page-layout.ts`: `textHeightPct` / `fitTextPt` estiman el alto del texto con la letra de la edad
  (ancho por fuente, mayúsculas, alto de línea). `pageLayout` elige zona calma (30 %) si entra; si no,
  papel fundido de 30, 40 o 45 % con la letra achicada hasta que entre (piso 85 % del mínimo).
  La zona y la letra (`zonePct`, `fontPt`) viajan en el contrato y las usan la muestra, el visor y el PDF.
- El prompt de la ilustración pide la zona completa (+5 % de margen) y el personaje entero en el resto.
- Control automático (misma llamada de moderación, sin costo extra): categoría `text_zone`, blanda
  como `title_zone`: se rehace y en el último intento se acepta. Rechaza caras o cabezas dentro de la zona.
- No se tocó la tabla «Cuánto texto por edad»: con 3-4 años y 25 palabras el texto sigue ocupando
  ~45 % aun con letra mínima. Propuesta pendiente de Sebas: bajar tope a 20 (3-4) y 32 (5-6).

## 312 — Sin poses invertidas ni planos bajos de chicos (pedido de Angelica)

Sebas (24 nov 2026): en «Angelica y el secreto del fondo del mar» (3 años, gusto «vertical puente») salió
la nena en puente con la cara dada vuelta (páginas 3 y 8) y un plano bajo en malla. «Este tipo de cosas no
pueden salir.» La mesa (producto, diseño, familia, legales, marketing y CEO) revisó el libro.

- **Causa:** el planificador exigía «al menos dos detalles personales que cambien la acción»; con una sola
  etiqueta la usó como herramienta para resolver la trama, y ninguna regla prohibía la pose ni el encuadre.
- **Dibujo:** `BODY_POSE` en la dirección de arte (y en `withCurrentGuards`, así también en pedidos y
  regeneraciones anteriores): nunca al revés, en puente, vertical, rueda o voltereta; siempre a la altura de
  los ojos, a distancia media o larga, y nunca un plano bajo o de cerca al cuerpo; malla solo en el agua.
- **Texto:** `POSE_STORY_RULE` (y la regla de imitación incluye puente, vertical y voltereta): la gimnasia
  se cuenta de pie y con lo que siente; un gusto es un detalle en una o dos escenas, nunca la solución.
- **Planificador:** cada gusto en como mucho dos escenas, la idea de la historia manda, y nunca planea poses
  invertidas aunque el gusto las nombre.
- **Revisión de páginas:** una pose invertida o un plano bajo/cerrado al cuerpo de un chico es `repair`.
- **Pendiente (propuesto, sin hacer):** misma ropa en portada e interior, control de edad aparente y de
  expresión contra el texto, aviso de fantasía de la burbuja, dedicatoria como paso con ejemplo.

## 313 — Marketing → Redes: se suma la página de Facebook

- **Qué:** cuarta red del panel (`facebook`). Seguidores de la página «StoryNido · Cuentos para niños», vistas
  (`page_media_view`) y visitas a la página (`page_views_total`) por día. Solo lectura.
- **Cómo:** se usa el mismo token de usuario del sistema de Meta que Instagram, sin secretos ni variables
  nuevos: `/me/accounts` entrega la página (la vinculada a la cuenta de Instagram) y su token, que es el único
  que lee `/insights`. Se activa sola donde Instagram está conectado.
- **Límites:** Meta no da alcance ni clics de la página con estos permisos (`page_impressions_unique` ya no
  existe en v21), así que esos quedan en «—». Con 0 seguidores los días vienen vacíos, no es un error.

---

## 314 — Ficha de historia: llamado a crear arriba, portada fija, redes

- **Contexto:** en la ficha (`/historias/[slug]`, las tres líneas) la columna izquierda quedaba vacía al bajar, el botón «Crear con esta historia» estaba al final de una lista larga y compartir al último.
- **Decisión:** el botón principal sube justo debajo del título y el resumen, con una línea de apoyo; en el celular aparece además una barra fija abajo cuando el botón original sale de la pantalla (`StickyCta`). La portada queda fija en pantallas anchas. Al final, un bloque con WhatsApp, copiar enlace y los íconos de nuestras redes (Instagram, Pinterest, TikTok, Facebook; `NEXT_PUBLIC_SOCIAL_FACEBOOK` nueva, también se ve en el pie y el blog).
- **Motivo:** un solo llamado claro y siempre a mano; las redes ayudan a seguirnos sin competir con el botón.

## 315 — Misma ropa de la tapa a la última página, QA de edad y expresión, fantasía marcada y más gustos

Sebas (24 nov 2026), después de la revisión de la mesa del libro de Angelica (3 años): «1 con lo que sugiere
la mesa, 2 mejorar, 3 con ejemplos similares, 4 y 5 ok».

- **Ropa (1):** `coverOutfit(plan)`: si la ropa especial del plan (en el agua, de noche) vale para la mitad o
  más de las escenas, la portada la lleva también (`coverScene` recibe `outfit`). Si no, la portada sigue con
  la ropa de la lámina. Antes: tapa con remera a rayas y 10 páginas con malla amarilla.
- **QA (2):** la revisión de cada página pide `repair` si la edad aparente difiere dos o más años de la del
  protagonista (bebé o escolar de 6–7 para una de 3) o si las proporciones no son las de la lámina, y si la
  expresión de la cara contradice el texto o la emoción de la escena (cara enojada en una página alegre).
- **Fantasía (3):** `FANTASY_STORY_RULE` y regla del planificador: un poder mágico peligroso en la vida real
  (respirar bajo el agua, volar, saltar desde alturas, no quemarse, cruzar la calle solo, probar cosas
  desconocidas, irse con un desconocido) se marca como magia del cuento y la última página vuelve a la vida
  real con un adulto cerca.
- **Gustos y dedicatoria (4 y 5):** el creador avisa que con un solo gusto el cuento se repite y que
  «vertical puente» son dos gustos; la dedicatoria tiene «Usar un ejemplo», que llena el campo con el nombre.
- **Pendiente:** regenerar el libro de Angelica en staging para ver el antes y el después.

## 316 — «Regenerar» ya no dibuja poses peligrosas que venían en el texto aprobado

- **Causa (pedido de Angelica, generación 1):** «Regenerar libro» reutiliza el texto aprobado en la compra,
  y ese texto pedía el «puente invertido». Los arreglos del redactor (312, 315) solo valen para cuentos
  nuevos; el QA lo vio pero lo mandó a revisión manual porque el problema estaba en el texto.
- **Qué hace ahora:** antes de dibujar, `generate_story` busca puentes, verticales, volteretas y poses con
  la cabeza abajo en el texto, la escena y el prompt de cada página; reescribe esa página con algo seguro y
  de pie, limpia la escena, guarda el libro congelado nuevo y registra `pose_rewritten`. Si la reescritura
  sigue pidiéndola, va a revisión manual.
- **Pendiente:** tapa nadando contra interior en burbuja (fantasía), y ropa en el agua.

## 317 — La hoja del personaje no se cae por texto en la ropa

- **Qué pasaba:** en staging la muestra de un mismo borrador fallaba una y otra vez con «quality control rejected 3 attempts: text» al dibujar la hoja del personaje (probable causa: letras o estampados de la ropa de la foto que el modelo copia).
- **Qué hace ahora:** el reintento pide ropa, mochila y zapatillas lisas, sin estampas ni letras aunque la foto las tenga, y la hoja admite un intento más (4). La imagen rechazada sigue guardándose en debug/rejected en staging.

## 318 — La misma ropa entre páginas y la tapa con lo que se repite adentro

- **Qué pasaba (Angelica regenerado, 25 nov):** el puente desapareció, pero las páginas 7, 8 y 10 la dibujaron con remera a rayas bajo el agua, entre páginas con la malla amarilla; el plan dejaba esas escenas sin ropa especial y el control no tenía con qué compararlas. La tapa la mostraba nadando libre y adentro iba siempre en una burbuja.
- **Qué hace ahora:** una escena sin ropa especial entre dos con la misma ropa especial la hereda (también al regenerar un libro ya aprobado: se guarda el libro congelado nuevo y se registra `outfit_gap_filled`); así la página pide esa ropa y la revisión rechaza otra. Un objeto de la biblia visual que aparece en la mitad o más de las escenas va también en la tapa.
- **Límite:** si la burbuja del cuento no quedó como objeto de la biblia visual, la tapa no la conoce; se ve al regenerar.

## 319 — Dos historias nuevas para 9 a 12 y dos estilos de su edad

Sebas, 25 nov 2026 («¿convendría tener 2 cuentos más para chicos grandes de 12? otro estilo, alguno para chica?»), con la mesa (producto, familia, marketing, diseño):

- **Qué había:** en «Para grandes lectores» quedaban activas solo dos historias de 9 a 12 (Faro y Videojuego; Invento y Mapa en pausa por DECISIONS 149, Lunes al revés es de 6 a 8). Las dos son de misterio o lógica y en las dos portadas hay un varón.
- **Qué se suma:** _El diario de [Nombre]_ (vida real de escuela en primera persona, formato diario; estilo recomendado **Cuaderno**) y _[Nombre] y la academia de dragones_ (fantasía en capítulos sin violencia; estilo recomendado **Manga**, genérico y sin personajes existentes). Las dos portadas tienen a una chica del elenco (Sofi y Martina a los 11), sin clichés de color ni de tema: las dos historias sirven para cualquier chico o chica.
- **Por qué esos géneros:** a esta edad se leen diarios ilustrados, fantasía y manga (MX, AR/UY e hispanos de EE. UU.); otra aventura de misterio no sumaba.
- **Cómo:** cada historia trae su propio `textPromptTemplate` (formato y límites: sin romance, sin batallas, sin contacto físico de adultos fuera de la familia) y su `defaultStyle`. Los dos estilos tienen ficha propia (`style-sheets.ts`) y muestra del selector generada con el mismo prompt que los libros.

## 320 — El visor de la muestra cuenta páginas del libro, no pantallas

- **Qué pasaba (Tino, 25 nov):** el libro de 16 páginas (9 años o más: texto y dibujo enfrentados, 7 escenas × 2 + dedicatoria + fin) mostraba «Fin · 10 de 10», y parecía que faltaban páginas.
- **Qué hace ahora:** en la muestra el contador dice las páginas del libro: «Dedicatoria · Página 1 de 16», «Página 3 · Páginas 6 y 7 de 16», «Fin · Página 16 de 16»; la tapa no lleva número. Los demás visores siguen contando pantallas.

## 321 — El largo dice cuántas ilustraciones trae

- **Decisión (Sebas, 25 nov):** «16 páginas» son 16 páginas impresas, también de 9 años en adelante, donde texto y dibujo van enfrentados (7 escenas × 2 + dedicatoria + fin). Opciones descartadas: texto sobre el dibujo en las 16 (se lee peor con ~90 palabras) o 16 escenas a doble página (el doble de costo de IA y otro precio).
- **Qué cambia:** el selector de largo, el paso de lectura y el resumen dicen «16 páginas · 7 ilustraciones» (o 14, para menores de 9) cuando se conoce la edad; colorear y actividades siguen solo con las páginas. Junto con el contador de la muestra en páginas del libro (DECISIONS 322).

## 322 — Marketing → Redes: «Conectar Pinterest» desde el admin

- **Qué:** Pinterest aprobó la app «StoryNido SRL Stats Reader» (Trial, 25 nov). En vez de generar a mano un
  token de renovación y cargarlo como secreto, el admin tiene «Conectar Pinterest» (OAuth, como TikTok): Sebas
  autoriza la cuenta una vez y el token de renovación se guarda en Firestore (`socialTokens/pinterest`).
- **Permisos:** solo lectura (`user_accounts:read`, `pins:read`, `boards:read`).
- **Infra:** `social_networks = ["pinterest"]` ahora solo necesita `pinterest-app-id` y `pinterest-app-secret`.
  La dirección de vuelta (`<admin>/social`) se registra en la app de Pinterest para cada admin.
- También «Desconectar Pinterest», que borra el token guardado.

## 323 — La muestra no se cae por un aula con pizarrón

- **Qué pasaba (El diario de Luli, staging, 25 nov):** la página 1 era un aula y las tres imágenes salieron con pizarrón y carteles con pseudo-letras; el control las rechazó por «text» (bien) y la muestra entera falló, también al reintentar. El pedido completo ya tenía una escalera de reintentos que saca los objetos con letras; la muestra solo repetía «sin texto».
- **Qué hace ahora:** el tercer intento de cada imagen de la muestra suma `NO_TEXT_OBJECTS_HINT` (compartido con el pedido): misma escena, sin pizarrón, carteles, pantallas ni papeles con letras. El Diario además pide en su plantilla que el pizarrón quede fuera de cuadro o vacío.
- **El aviso de edad de la foto no frena:** solo avisa y se dibuja con la edad del cuento.

## 324 — El cupón del pago es un enlace chico, y el código del enlace se aplica solo

- **Qué pasaba (Sebas, 25 nov):** el campo «CUPÓN» arriba de todo en el resumen del pago daba la sensación de que había un precio más bajo y mandaba a buscar códigos afuera (fuga clásica del campo de cupón).
- **Qué hace ahora (la mesa: ventas, producto, diseño/UX, marketing, familia):** el resumen arranca con el precio. El cupón queda como un enlace chico «¿Tenés un código?» debajo del total, que abre el campo solo si alguien lo toca. Si la visita llegó con `?cupon=CODIGO` (también `coupon`/`cupom`) en cualquier página, se guarda en la pestaña (sessionStorage) y se aplica solo en el pago, mostrado como «Código X aplicado · Quitar». Igual en el kit de Celebraciones.
- **Por qué no sacarlo del todo:** sirve para códigos de amigas/referidos, regalos de soporte y campañas orgánicas; sin campo, quien recibió un código no tendría dónde usarlo.

## 325 — Plantillas de Profesionales por tipo de profesional

- **Qué pasaba (Sebas, 25 nov):** /profesionales/plantillas solo ordenaba por objetivo y los títulos de las tapas del estante se leían de unos 8 px. Una odontopediatra tenía que recorrer seis tarjetas para encontrar el único cuento del dentista.
- **Qué hace ahora (mesa completa):** arriba, «¿Cuál es tu trabajo?» con siete perfiles (Docentes, Psicopedagogía, Psicología infantil, Fonoaudiología, Terapia ocupacional, Pediatría, Odontopediatría). Cada perfil tiene su página `/profesionales/plantillas/<perfil>` (slug por idioma, en el sitemap y con hreflang) con sus historias en orden, tapa grande, título legible, edades, tres usos y chips a los otros perfiles. Las colecciones por objetivo siguen abajo («O buscá por objetivo») y el estante muestra el título legible debajo de cada tapa.
- **Dónde se edita:** `apps/web/src/lib/professional-personas.ts` (qué historias y en qué orden) y `Landing.professionals.personas` en los mensajes. Una historia inactiva se saltea sola.
- **Legales:** sin promesas clínicas; cada perfil aclara que acompaña el trabajo y no reemplaza una evaluación ni un tratamiento. Mismo precio para todos.
- **Cuento a medida (Sebas, mismo día):** la página parecía de cuentos ya armados. El H1 pasa a «Cuentos con tu paciente o alumno como protagonista» y, en la página general y en cada perfil, va la franja «Así se hace cada cuento a medida» (elegir historia → crear al protagonista con 1 a 3 fotos o sin foto, con alias y fotos borradas a los 30 días → ajustar y vista previa gratis). Sobre las tapas de cada perfil: «Son ejemplos».

## 326 — Un contacto físico en una página se repara solo

- **Qué pasaba (El diario de Luli, staging, 25 nov):** la página 9 salió con la amiga apoyándole la mano en el brazo; la revisión lo marcó y el libro quedó en revisión manual.
- **Qué hace ahora:** si la revisión de una página menciona contacto (abrazo, beso, mano sobre otra persona, a upa…), la página siempre se redibuja dentro de los topes de reparación, aunque la revisión pida revisión manual, y el redibujo empieza por `CONTACT_FIX_HINT` (misma escena, con aire entre las personas; la cercanía con miradas y objetos compartidos). Solo si fallan los redibujos va a revisión manual.
- **Prevención:** el Diario pide amistad sin contacto (miradas, risas, compartir algo) y la Academia, festejos desde su lugar sin tocarse (puño en alto, un salto).

## 327 — El Diario suena a 12 años y el Manga se ve manga

Revisión con la mesa de «El diario de Luli» (staging, 25 nov): las páginas no se veían en el estilo elegido (Manga), el amigo no tenía nombre («mi compañero», «él»), el texto repetía expresiones («alivio enorme» tres veces) y nombraba emociones de adulto («mi vulnerabilidad era total»), y había dos entradas seguidas con «Sábado».

- **Manga:** la ficha describe los rasgos que lo hacen reconocible (pelo en mechones con brillo, ojos grandes con brillo, sombreado de dos tonos con tramas) y evita el cómic occidental y el lápiz suave. La ficha manda sobre las reglas generales (ojos de tamaño natural).
- **Diario:** la plantilla pide escribir como alguien de 11 o 12 años, emociones con el cuerpo y las acciones, sin repetir expresiones, nombre propio para todo amigo recurrente y días que avanzan.

## 328 — Reglas de oficio para todos los cuentos (de la revisión del Diario)

Sebas, 25 nov: «¿arreglás prompts de fondo? ¿este y otros?». Las fallas de texto de «El diario de Luli» pasan a ser reglas de `craftRules` para todas las historias: todo personaje recurrente con nombre propio; ninguna expresión repetida y emociones con el vocabulario de la edad del lector; nada de días o escenas repetidos en páginas seguidas; la ropa especial dicha en cada página donde se lleva (para que el plan la ponga en la escena).

## 329 — La mesa completa revisa los prompts: el estilo manda y los personajes que vuelven tienen nombre

Sebas, 25 nov: «quiero que toda la mesa completa trabaje en los prompts». La revisión (sobre 326-328) encontró que casi todas las fallas de «El diario de Luli» venían de reglas de la casa que contradicen al estilo elegido o se contradicen entre sí, no de reglas que faltaran.

- **El estilo manda (Manga):** la dirección de arte de cada página pedía «ojos de tamaño natural», «sin brillo en los ojos», paleta apagada y piel con textura natural: lo opuesto al manga. Las fichas de estilo ahora pueden traer `overrides` (va al final de la dirección de arte y de cada pedido de imagen, también en libros con la dirección congelada) y `color` (reemplaza la paleta suave de la casa). El Manga los usa, y la dirección de arte deja de mandarle las reglas que lo contradicen. El control de la imagen trata un look de cómic occidental o de cuento pintado como «otra técnica» cuando el estilo es manga, y la revisión del libro entero ahora marca una página o una tapa dibujada en otra técnica (antes decía «ignorá la variación de estilo»).
- **Personajes que vuelven con nombre:** el plan arma el elenco con un nombre propio para cada chico o amigo (null solo para un adulto que se llama por su rol), y el redactor recibe el acompañante y el elenco con esos nombres. En los libros de fiesta, los invitados siguen siendo un grupo sin nombre; solo el mejor amigo del pedido tiene nombre (antes «no nombres a los invitados» chocaba con la regla 328).
- **Controles nuevos del texto (sin IA):** frases de emoción repetidas en dos páginas o más («alivio enorme»), palabras de adulto («vulnerabilidad», «abrumada») y un amigo sin nombre que vuelve («mi compañero») pasan a la lista de problemas de la reescritura. El control de contacto suma manos, brazos y hombros («me tomó del brazo», «la mano en el hombro»).
- **Ropa:** el dibujante nunca ve el texto, así que «la misma ropa salvo que el texto diga otra cosa» pasa a «salvo que la escena lo diga», y las escenas escriben la ropa que nombra el texto.
- **Profesionales:** el ejemplo de emoción era «me siento abrumada» (vocabulario adulto); ahora es «estoy nerviosa».
- **Diario:** solo con días de la semana y sin fechas, un año escolar repetía días a la fuerza. Las entradas empiezan por el momento del año («Primer día de clases», «Semana 6, martes», «Tres días antes del festival»), sin meses (el año escolar cambia por país), y ningún encabezado se repite. Cambia la plantilla del seed: en staging hay que actualizar el documento de la historia.

## 330 — Lo que dejó la prueba paga de la revisión de prompts

Prueba del 25 nov (golden set de main contra la rama en 14 casos, con muestras del Diario en Cuaderno y de Dragones en Manga, unos US$3,30). El texto empató (4,63 contra 4,61). Subió la coherencia de escenas (de 4,71 a 5,00) y bajó un poco lo concreto (de 4,21 a 3,86, a seguir con dos corridas por caso). En el Diario, los amigos con nombre y las emociones distintas salieron bien, pero las entradas salieron sin encabezado. En el Manga, la lámina salió manga, pero la tapa y las páginas quedaron a mitad de camino (sombreado suave, ojos medianos, dragón de película occidental).

- **Encabezados del Diario:** control sin IA (`diaryHeadingIssues`) para las historias con la etiqueta «diario». Toda entrada empieza con «momento: título» y ningún encabezado se repite; si falta, va a la lista de la reescritura.
- **Manga en páginas y tapa:** la prioridad del estilo pide que los animales y las criaturas también sean manga y que cada página tenga la técnica de la lámina aunque la escena tenga muchos elementos. En 9-12, la dirección por edad pide las proporciones del estilo en vez de «proporciones realistas». El cierre del pedido dice «illustration for a children's book» en lugar de «picture book», que tiraba al álbum occidental.

## 331 — Celebraciones por ocasión: «¿Qué celebrás?» y una página por ocasión

- **Qué pasaba (Sebas, 25 nov):** /eventos/tematicas abría con nueve temáticas de cumpleaños y las otras ocasiones (graduación, bautizo, comunión) quedaban abajo como «Otras celebraciones». Quien organiza un egreso o una comunión tenía que recorrer todo el cumpleaños para encontrarla, y no quedaba claro que el cuento se hace a medida.
- **Qué hace ahora (mesa completa, mismo patrón que la DECISIONS 325):** arriba, «¿Qué celebrás?» con cinco ocasiones: Cumpleaños, Graduación, Primer añito, Bautizo y Primera comunión (graduación segunda por la temporada de egresos de fin de año). Cada ocasión tiene su página `/eventos/tematicas/<ocasion>` (slug por idioma, en el sitemap y con hreflang) con sus temáticas y el botón «Diseñar el kit»; Cumpleaños suma «O buscá por cuento» con todos sus cuentos, tapa grande y título legible. Debajo de las ocasiones siguen todas las temáticas («O buscá por temática»). El estante de Celebraciones muestra el título legible bajo cada tapa, como Profesionales.
- **A medida:** un bloque en el catálogo y en cada ocasión explica que el chico es el protagonista, dibujado a partir de una foto o de rasgos elegidos, que el mismo personaje va en todas las piezas, que la muestra es gratis y que el nombre de las tapas es un ejemplo.
- **Dónde se edita:** `apps/web/src/lib/event-occasions.ts` (ocasiones, orden y slugs). Las temáticas se asignan solas por el `eventType` de la colección (sin él, cumpleaños); el primer añito se separa por su slug. Textos en `Landing.events.occasions`.
- **Sigue igual:** Celebraciones 100 % digital, mismos precios, sin promesas religiosas (DECISIONS de temas del 4 nov).
- **Landings (Sebas, mismo día):** /eventos muestra «¿Qué celebrás?» en lugar de la lista de temáticas, y /profesionales muestra «¿Cuál es tu trabajo?» (los perfiles de la DECISIONS 325) en lugar de las colecciones. Cada una termina con un enlace a todas las temáticas o plantillas, donde siguen las listas completas.

## 332 — «El sonido escondido» contra su pedido: sonido para practicar, sin familia inventada, sin abrazo no pedido, estribillo igual y página sin texto entera

- **Qué pasaba (mesa, 25 nov, pedido de Angélica en staging):** la ropa y la cara salieron iguales en todo el libro, pero la plantilla de Profesionales prometía «el profesional elige el sonido» y no había dónde elegirlo: el cuento no traía ningún sonido para repetir. El planificador sumó un papá que nadie pidió, el libro terminó con «Papá me abraza fuerte», el estribillo «Oigo, oigo, ¿quién será?» se reescribió como «Escucho, escucho» y «Presto oído», y una página quedó sin texto con la franja calma vacía arriba.
- **Sonido para practicar (Profesionales):** en el paso del objetivo, los cuentos de sonidos, lenguaje, vocabulario o letras muestran «Sonido o palabras para practicar (opcional)» (`book.practice`, hasta 60 caracteres, se modera). El prompt pide 2 o 3 palabras con ese sonido en cada página, el estribillo con el sonido y onomatopeyas para repetir, sin corregir ni burlarse. Se ve en el resumen. Sin práctica, la clave de la muestra no cambia.
- **Onomatopeya:** para menores de 7, un sonido que mueve la historia se escribe como onomatopeya (FIU, FIU) cada vez que suena.
- **Sin familia inventada:** el planificador no suma padres, hermanos ni abuelos que el pedido no nombra o que la idea no necesita; quien guía es un rol del cuento. En Profesionales el prompt lo dice explícito (el profesional no conoce a la familia).
- **Abrazo:** si el pedido no lo pide (cuento para dormir, de familia o un recuerdo que lo nombra), la escena del plan que lo describe pasa a «uno al lado del otro» (`withoutUnaskedHug`, `services/api/src/preview/plan-guards.ts`), y el control del oficio marca el abrazo con la familia en el texto (`familyTouchPages`).
- **Estribillo:** el control del oficio cuenta las páginas con el estribillo letra por letra (`refrainPages`, mínimo `REFRAIN_MIN` = 3) y, si faltan, la revisión lo repone. La reescritura por largo recibe el estribillo para no cambiarlo.
- **Página sin texto:** una escena que lleva texto ya no conserva «Texto: ''» del plan (`withTextGoal`). Si una página queda sin texto igual, la ilustración va entera, sin franja calma, y el control de la zona de texto no se aplica (`sceneNoteFor`, `textZoneOf(layout, text)`).

## 333 — Contrato del pedido: cada pedido se controla contra lo que pidió, no contra sus borradores

- **Qué pasaba (Sebas, 25 nov):** todos los controles comparaban el libro contra sus propios borradores (el plan, la biblia visual, la lámina). Si el plan inventaba un papá, todo lo que seguía era coherente con ese error y pasaba todas las revisiones. Sebas revisaba cada libro contra su pedido y cada fallo terminaba en un parche de prompt sin control (remera con letras, ropa que cambia, abrazos, familia inventada, estribillo reescrito, Diario sin encabezados, Manga que no es manga).
- **Qué hace ahora (mesa completa, PR 1 de 3, sin costo de IA fijo):** `buildOrderContract` (`packages/shared/src/providers/order-contract.ts`) arma las cláusulas del pedido con el formulario, la plantilla y las reglas fijas: elenco cerrado (ningún familiar que el pedido o la plantilla no nombren; dura en Profesionales, blanda en Familias y Celebraciones), sin contacto físico (con la familia solo si el pedido la trae), estribillo idéntico en al menos 3 páginas, mascota y mejor amigo con su nombre, gustos presentes (blanda), promesa de la plantilla (hoy, encabezados del Diario), edad dentro del rango de la plantilla (blanda) y las cláusulas de imagen (misma ropa, estilo elegido, sin letras) declaradas para el juez del PR 2.
- **Dónde se controla:** en la muestra, después del plan (un familiar no pedido se saca del plan en código, gratis) y después del texto, antes de la ortografía y las escenas: si una cláusula dura falla, una sola pasada de `reviewStory` con la lista concreta (≈US$0,01, solo cuando falla) y se queda con ella si arregla más de lo que rompe. Al final se registra un evento `contract_violation` por cláusula (paso, dura o blanda, páginas, si quedó reparada).
- **Admin:** «Reportar fallo» en el detalle del pedido (solo el código de la cláusula, nunca texto libre; queda en auditoría como `contract_report`). Calidad suma la tabla «Contrato del pedido» por cláusula y tres tasas: limpias a la primera, con cláusula dura sin reparar y fallos que se escaparon a un libro pedido.
- **Regla de la mesa:** cada fallo nuevo se cierra con tres cosas: una cláusula (o un control dentro de una), un caso del golden set y un test. Nunca más una regla solo en el prompt.
- **Sigue:** PR 2 jueces de plan, texto e imagen con redibujo selectivo y tope (≈US$0,15 a 0,35 por libro, OK de Sebas del 25 nov); PR 3 golden set de pedidos con imágenes (US$6 a 7 por corrida, tope US$8). Cuando entre el PR #230, el sonido objetivo (`book.practice`) se suma como promesa de plantilla y el estribillo usa `refrainPages`.
- **Juez de imagen (mismo PR):** la revisión de cada página y la del libro entero reciben `imageContractNote` (quiénes permite el pedido, con el plan ya saneado, y las cláusulas closed_cast, no_touch, same_outfit, chosen_style y no_text_in_image) y devuelven `contractClauses`. Lo que falla se redibuja con los topes que ya existían (2 por página, 30 % del libro, tope de gasto); el resto va a revisión manual. Cada cláusula de imagen queda como `contract_violation` con paso `image`. No es una llamada nueva: suma unos cientos de tokens por revisión (≈US$0,01 por libro); el gasto real son los redibujos (≈US$0,08 a 0,10 cada uno).
- **Golden set de pedidos (mismo PR):** `pnpm eval:pedidos` corre 8 pedidos fijos con chicos inventados (Angélica, mascota y amigo, mamá pedida, estribillo, Diario, Manga, cumpleaños, dentista): texto como la muestra con el contrato, y lámina, tapa y 3 páginas revisadas con el contrato. Tabla por cláusula (cumple, se reparó, blanda o no cumple); con `--compare` una cláusula que empeora es regresión y el script termina con error. ≈US$4 por corrida, tope US$8; sin `--yes` solo estima. Corre antes de cada «pasa a producción».
- **Mesa:** rol nuevo `storynido-qa-pedido` (QAP) en `/mnt/project-files/skills/`.
- **Con el #230 (DECISIONS 332):** el sonido para practicar de Profesionales (`book.practice`) es una promesa de la plantilla: tiene que aparecer en palabras de al menos la mitad de las páginas con texto (`practiceMissingPages`; con una letra sola, dos palabras por página). El estribillo usa `refrainPages` y `REFRAIN_MIN` de la revisión, así los dos controles miden lo mismo.

## 334 — Plantilla para otra edad y un solo gusto físico (puntos F y G de la mesa del 25 nov)

- **Edad (F):** cuando el cuento de Profesionales viene elegido desde el catálogo y la edad del chico no entra en la de la plantilla, el resumen del paso del objetivo avisa en rojo que está pensado para otra edad y que se adapta, con «Cambiar» al lado. Es solo un aviso para quien compra: el control que lo registra dentro del pedido es la cláusula de edad del contrato del pedido (PR #231).
- **Gusto físico (G):** el planificador usa el gusto como un juego corto y seguro que el chico hace de verdad en esa escena, y el texto lo nombra con sentido para esa acción. Nunca convierte la etiqueta en una comparación literal que no encaja: «me estiro como un puente» para una nena a la que le gusta hacer el puente pasa a «me estiro alta como una jirafa».

## 335 — Prueba de punta a punta del 25 nov: recuerdos dentro del mundo de la historia, edad del acompañante, abrazo que no se dibuja y datos de otro chico

- **Selva armada en un living (Hola, animales, 2 años, mini):** los recuerdos (jirafa del zoológico, espuma en la bañera, baile en pijama) se escribían como escenas en casa. El bloque de recuerdos del prompt ahora pide llevarlos al lugar y los personajes de la historia elegida (la espuma se vuelve un chapuzón en el río), y la idea de la ficha dice que el lugar del título es el escenario del libro.
- **Clara «de 7» dibujada adolescente:** el planificador elegía la edad del acompañante. Se le pide la edad exacta que da el pedido (un hermano sin edad es un chico cercano a la edad del protagonista), y en la muestra `statedAge` busca la edad cerca del nombre (amigo y recuerdos) y `withStatedAge` la deja al principio del aspecto fijo (lámina y cada página).
- **Abrazo que el dibujo no muestra (Joaquín, página 7):** la revisión decía «no muestra al papá abrazándolo» y el redibujo pedía justo sin contacto, así que el pedido iba a revisión manual. Si lo único que falla es un contacto que cuenta el texto y el dibujo no muestra, se reescribe el texto de esa página una vez sin contacto (`rewritePage`), el dibujo queda y se registra `contact_text_rewritten`. Inventar al papá lo cubre la DECISIONS 332.
- **Datos de otro chico (Renata, Mostaza, ajedrez en libros de Valentina, Ximena y Benicio):** el borrador en memoria no tiene id y todos usaban la misma clave local (`storynido:draft::child`), así que el primer paso recuperaba los datos de otro chico y guardaba también los campos que esa línea no muestra. Ahora sin id no se guarda nada en el dispositivo, los campos ocultos (gustos en Celebraciones; mascota y amigo en Celebraciones y Profesionales) se guardan como estaban en ese chico o vacíos, y la muestra solo usa mascota y amigo en Familias y gustos fuera de Celebraciones.
- **Textos:** el tono «Aventurero» y el «Emotivo» de bautismo y comunión se dicen igual con «tú» y con voseo; la enseñanza «Lograr lo que se propone» (hay que volver a sembrar el catálogo); voseo para «¿Conocés a otra familia…? Contales.» y «¿Conocés a alguien…?»; la fila sin «La tuya» (no concordaba con «el cuento»).
- **Entre cuentas y control de nombres (mismo día):** al cerrar sesión o al entrar otra cuenta en el mismo navegador se borra todo lo guardado del creador (`syncStepDraftOwner`). En la muestra, el control del oficio marca los nombres de otros chicos de la cuenta (nombre, mascota y amigo) que aparecen en el texto y que el pedido no trae, ni en los recuerdos, la dedicatoria, el plan o la plantilla (`foreignNames`), y la pasada de revisión los saca.

## 336 — Primera corrida del golden set de pedidos (25 nov): arreglos del propio eval y elenco cerrado en el dibujo

La primera corrida pagada (`pnpm eval:pedidos --yes`, US$3,32, 8 pedidos) queda como base para `--compare`. Antes de confiar en ella se arreglaron los falsos fallos del eval y se ajustó lo que sí falló:

- **Cláusulas sin motivo:** el juez de página a veces devolvía todas las cláusulas con la lista de problemas críticos vacía (Diario, página 1, con un dibujo correcto). `reviewPage` ahora descarta `contractClauses` si no hay ningún problema crítico que las explique. Vale también para el worker.
- **Ropa que el texto cambia:** el eval revisaba siempre contra la ropa de la lámina, aunque el texto dijera «con su casco puesto» o «se pone su pijama». Ahora usa la misma regla que el worker (la ropa de la lámina salvo que el texto la cambie) y la biblia visual de la escena, y la cláusula `same_outfit` dice que el plan o el texto de la página pueden nombrar otra ropa.
- **Invitados de Celebraciones:** el contrato de imagen no nombraba a los invitados, así que una tapa de cumpleaños con chicos invitados salía como elenco roto. `imageContractNote({ partyGuests })` los permite como grupo sin nombre en Celebraciones (worker y eval).
- **Errores que cortaban el caso:** en el eval, una revisión bloqueada por el filtro de seguridad queda anotada «sin revisar» y el caso sigue (el worker ya redibuja esa página más pudorosa), y un dibujo que no responde se reintenta una vez. El informe guarda las escenas del plan y motivos más largos.
- **Gente de más en el dibujo (real):** en manga y en Profesionales aparecían un clon del protagonista y personas de fondo (una enfermera, gente en el pasillo). `ONE_PROTAGONIST` ahora dice que solo se dibujan las personas que nombra la escena, sin chicos, adultos, personal ni transeúntes de fondo salvo que la escena pida un grupo.
- Queda medido y abierto: el contacto en el texto del pedido del dentista, que la pasada de reparación no sacó.

## 337 — «vos» o «tú» según el país del pedido y guarda en el digital de texto frente a lámina

- **Tratamiento (Sebas, 25 nov):** la muestra se sigue escribiendo con el país de la cuenta, pero al generar el libro pagado, si `spanishVoiceFor(order.country)` es distinto, cada página se reescribe solo en el tratamiento (`rewritePage` con `voiceOnly`) y se registra `voice_rewritten`. Si una página pierde un nombre, queda como estaba. Los libros de México y Chile de una cuenta argentina salían en voseo.
- **Láminas corridas (Sebas, 25 nov):** en el PDF digital con texto frente a lámina (9 años en adelante), la portada era la página 1 y cada ilustración quedaba frente al texto de la escena siguiente. Ahora va una guarda en blanco después de la portada (`needsEndpaper`), así cada texto queda a la izquierda y su lámina a la derecha. El grapado comparte el PDF pero va sin guarda: su cantidad de páginas la fija la imprenta.
- **Pedido de prueba (staging):** `devPaidOrder` pasa el libro a `ordered` como el pago real, así Mis cuentos muestra la portada sin marca de agua.

## 338 — Segunda corrida del golden set (25 nov): lo que se repite se cierra en la regla, y el examen mide lo que recibe el cliente

La v2 (US$3,65) pasó de 1 a 3 pedidos limpios de 8 (69% de los dibujos limpios a la primera). Lo que falló en las dos corridas se cierra como regla, no dibujo por dibujo:

- **Lugares con gente (aula, sala de espera, consultorio):** `ONE_PROTAGONIST` pide sillas y bancos vacíos en vez de compañeros o pacientes que la escena no nombra, y la tapa (`coverScene`) solo muestra al protagonista, al acompañante y a los personajes nombrados (en una fiesta, los invitados).
- **El profesional que toca:** `BODY_CONTACT` dice que médicos, dentistas, enfermeras y terapeutas trabajan a un brazo de distancia con una herramienta y nunca apoyan la mano en la cara, la cabeza, los brazos o las piernas del chico. La reparación del texto (`no_touch`) dice lo mismo: quien atiende muestra, explica o alcanza una herramienta.
- **Ropa de los secundarios:** `castNote` pide el mismo peinado y la misma ropa en todas las páginas, aunque el protagonista se cambie.
- **Letras en objetos** (alfombra, panel, lomos): `PLAIN_SURFACES` en la dirección de arte, también sumada a las direcciones guardadas (`withCurrentGuards`).
- **Mascota dibujada como un nene:** `companionNote` dice que el acompañante nunca cambia de especie ni de tamaño. El eval no le pasaba la nota del acompañante al dibujo y ahora sí.

**El examen:** mide el primer dibujo y también el resultado después de un redibujo con las instrucciones de la revisión, como hace el worker (`--no-redraw` lo apaga). El resumen da dibujos limpios a la primera, después del redibujo y pedidos sin fallos duros. `--runs 2` corre cada pedido dos veces, y una regresión cuenta solo si falla en todas las vueltas y antes pasaba en alguna: un dibujo solo puede salir mal por azar. Meta: 90% de dibujos limpios a la primera y ningún fallo duro después del redibujo.

## 339 — Tercera corrida del golden set (25 nov): ropa que inventa el plan, contacto que no se repara, letras en juguetes y bloqueo de moderación

La ronda 3 (código del #236, 2 vueltas con redibujo, US$8,52) dio 74% de dibujos limpios a la primera y 90% después del redibujo. Lo que quedó abierto se cierra así:

- **Ropa inventada por el plan** (túnica de academia, chaleco de explorador): el planificador no inventa uniformes ni equipo para un lugar si el texto no dice que el protagonista se lo pone. Cuando la escena sí tiene ropa especial, `sceneOutfit` dice que reemplaza a la de la lámina en esa página, así el dibujo y la revisión piden lo mismo.
- **Contacto que la pasada general deja igual** (dentista, manga): en la muestra, las páginas que siguen con contacto después de la reparación del contrato se reescriben una por una con `rewritePage` y `TOUCH_FREE_REWRITE`, y la reescritura queda solo si ya no hay contacto (`hasTouch`).
- **Letras en bloques de juguete y tapas de cuadernos:** `PLAIN_SURFACES` los nombra.
- **Bloqueo de moderación en una ilustración** (Diario, PROHIBITED_CONTENT): en el eval, el reintento saca los objetos con letras (`NO_TEXT_OBJECTS_HINT`), como el worker.

## 340 — Texto y papel fundido que tapaban el dibujo (Benicio en el médico, 25 nov)

En el papel fundido, el dibujo se recortaba en la zona del texto y además se fundía en el 30 % restante de su caja. La cabeza de la doctora (página 8) y los cuerpos de la página 9 quedaban borrados justo debajo de la zona que el prompt dejaba libre. El control de la zona solo buscaba caras, y como `text_zone` era una categoría blanda, el segundo intento se aceptaba igual.

- **Armado (PDF y lector):** la caja del dibujo llega hasta la zona del texto y solo se funde en una franja de `VIGNETTE_FADE_PCT` (10 % de la hoja), dentro del margen libre que pide el prompt (`vignetteArtPct`, `vignetteMaskStop`). Lo que el dibujo pone fuera de la zona se ve entero.
- **Control:** en el papel fundido, `textZoneOf` marca la zona como `whole` y la moderación rechaza cualquier persona, animal u objeto clave adentro, no solo caras. `text_zone` deja de ser blanda: un dibujo tapado nunca se acepta; se rehace y, si no sale, la página va a revisión.
- **Contrato:** cláusula nueva `text_layout` («Texto o fundido que tapan el dibujo»), y el examen dibuja con el armado de cada página y la controla con la misma zona.

## 341 — Juez comprador: el que paga mira las páginas armadas y dice si lo compraría (25 nov)

Los jueces del contrato miran cada dibujo suelto contra una regla. Nadie miraba el libro como lo recibe el cliente, y así se escaparon el texto y el fundido que tapaban el dibujo (DECISIONS 340). Sebas: «que el comprador evalúe si esto es algo que compra».

- **`reviewAsBuyer`** (vertex.ts): con la tapa, las páginas armadas, el texto completo y el pedido en palabras, una persona por línea (madre o padre en Familias, psicóloga o dentista en Profesionales, padre del cumpleañero en Celebraciones) responde compra 1-5, regalo 1-5, veredicto (`compra`, `duda`, `no`), lo que le encantó, lo que le haría pedir un reembolso y qué cambiaría para un 5. No corre en producción.
- **`compose-page.ts`:** arma la página con la misma geometría que el PDF y el lector (zona calma con panel, papel fundido con la franja angosta), para que el juez y quien lea el informe vean lo que ve el cliente.
- **En el golden set:** cada página se dibuja con su armado (`sceneNoteFor`), se controla la zona del texto como la moderación del worker (`textZoneOf`, un redibujo si falla, si no `text_layout` ✗), se guarda armada (`-armada.webp`) y el juez comprador da su veredicto por pedido. El resumen suma «lo compraría X/N» y el promedio. Caso fijo nuevo `pro-medico-4` (médico y vacuna, 4 años, texto largo en papel fundido).
- **Sobre pedidos reales:** `pnpm --filter @storynido/providers judge:pedidos --project … --yes` pasa el juez por los últimos pedidos terminados. El informe queda en la Mac (tiene textos y dibujos de chicos reales) y a la mesa llega resumido sin nombres.
- **Meta:** que el comprador diga «compra» en al menos 8 de cada 10 pedidos, y que ningún motivo de reembolso se repita entre pedidos. Cada motivo que se repite se convierte en cláusula, caso del golden set y test.

## 342 — Calidez: cariño con la familia pedida, lógica del texto y página de texto de 9 a 12 (25 nov)

El juez comprador pasó por los 13 últimos libros de staging (promedio 3,3 sobre 5). Lo que más baja la nota es el armado, los secundarios que cambian, el texto con fallas de lógica y la falta de calidez; los mejores libros tienen afecto con la familia, un objeto querido que vuelve y un cierre tierno.

- **Cariño con la familia que nombra el pedido** (Sebas, 25 nov 2026, reemplaza la regla de DECISIONS 294 de un solo abrazo breve de costado): abrazos, ir de la mano, upa, leer juntos, un beso en la frente o la mejilla, en el texto y en el dibujo. A la hora de dormir el adulto arropa sentado al lado de la cama. Sigue prohibido cualquier contacto con adultos inventados, profesionales, docentes, amigos y desconocidos, y un familiar que el pedido no nombra no aparece. En la muestra, `familyHug` es ahora «el pedido nombra familia» (`contract.allowedFamily`), y el control del oficio ya no cuenta abrazos con esa familia.
- **Calidez y lógica en el cuento:** reglas nuevas de calidez (un vínculo, un objeto o gesto querido que vuelve, cierre tierno y concreto) y de lógica (sentido físico, nada sin motivo, el mismo género para cada persona). La revisión del cuento lo lee en voz alta como el padre que pagó y arregla lo que rompe el encanto.
- **Página de texto de 9 a 12:** el detalle de la ilustración deja de ser un avatar redondo de 34 mm y pasa a una viñeta fundida de 66 × 44 mm con una línea debajo, en el PDF y en el lector.

## 343 — Mesa de jueces: cada libro entregado queda juzgado en el pedido (26 nov)

Sebas pidió que, además del juez comprador, el libro lo miren ventas y marketing, y que la mesa dé su opinión sobre cada libro generado y quede registrada en Operaciones. La mesa (`judge-panel.ts` en shared) junta cuatro jueces:

- **Comprador**, que ahora suma ventas y marketing. La nota de la **muestra gratis** responde si habría pagado viendo solo la tapa y las primeras `PREVIEW_ILLUSTRATED_PAGES` páginas, y qué lo frenaría. La nota de **compartir** responde si lo subiría a una historia o lo mandaría por WhatsApp, y qué página compartiría.
- **Continuidad**: todas las ilustraciones juntas contra las láminas (protagonista, secundarios, acompañante, objetos, estilo elegido).
- **El chico que escucha**: solo el texto, leído en voz alta a un chico de la edad del pedido (qué entiende, si quiere dar vuelta la página, palabras difíciles, dónde se pierde).
- **Profesional**, solo en Profesionales: si cumple el objetivo con pasos concretos, sin datos falsos ni promesas como «no va a doler», y si lo usaría.

La nota de la mesa es la del juez más bajo, porque un problema grave alcanza para que el padre no vuelva. Los tres arreglos más importantes salen primero de los jueces que pusieron menos, y cada uno dice si lo arregla el texto, el dibujo o el armado.

- **En cada libro:** el worker corre la mesa mientras arma el PDF, así no suma espera. Tiene un tope de 2 minutos, nunca falla el paso y no corre en recompras ni en libros para colorear. Queda en `orders/{id}.judgePanel` y el admin la muestra en el detalle del pedido. Cuesta unos centavos por libro (8 páginas armadas) y se anota como IA de revisión.
- **En el examen:** `eval:pedidos` y `judge:pedidos` usan la misma mesa. `judge:ronda --dir …` juzga una corrida ya hecha del golden set sin volver a dibujar.
- **Todavía no frena entregas:** primero se mide. Cuando la mesa esté calibrada con familias reales, la misma nota puede ser el filtro antes de entregar.

## 344 — Lo que la mesa encontró en la ronda 3 pasa a reglas del dibujo (26 nov)

La mesa juzgó los 11 libros de la ronda 3 (US$0,26). Las notas fueron de 1,7 y 2,8 sobre 5, el comprador no compraría ninguno, y casi todos los arreglos eran de dibujo. Sebas dio el OK para convertirlos en reglas y medirlos en la ronda 4.

- **El personaje respeta lo pedido:** la revisión de cada página solo conocía el largo, el tipo y el color del pelo. Ahora también recibe el **peinado de la lámina** (trenzas, colita, rodete). Si aparece pelo suelto en lugar de trenzas, la página se redibuja.
- **Lo que dice el texto está dibujado, y a tiempo:** la escena para el ilustrador nombra cada persona, animal y objeto que el texto dice que está, con el color o rasgo que el texto le da, y nada que todavía no apareció en la historia (antes de que el huevo se rompa, solo el huevo). La revisión de cada página lee el texto frase por frase contra el dibujo. Si falta algo, si un color no coincide o si se adelanta algo, la página se redibuja.
- **El texto no tapa caras:** el control de la zona del texto ahora recibe además **la franja recortada** con un margen del 5 %. Sobre la imagen entera, el modelo adivinaba mal el porcentaje.
- **El examen hace lo mismo que el worker:** se redibuja con cualquier «repair» de la revisión, no solo cuando falla una cláusula del contrato. Antes el examen daba por limpias páginas que la mesa después reprobaba.
- **La página muda no es una página vacía:** los jueces leían la página sin texto del clímax como «página 8 vacía». Ahora se les aclara que es a propósito. Si solo ven algunas ilustraciones, se les avisa que el resto lo juzguen por el texto.

## 345 — Ficha visual fija: la lámina aprobada es la única versión del personaje (26 nov)

En la ronda 4 las páginas copiaron bien el pelo de la lámina, pero la lámina ya había perdido el peinado pedido, y la ropa cambiaba sin motivo en 5 de 8 libros. La causa: la tapa y las páginas se dibujaban con la lámina y con un texto armado desde el formulario (`describeCharacter`), y ese texto no traía el peinado y decía «la misma ropa, salvo que…». Sebas pidió trabajar a fondo la generación de personajes y dio el OK para medirlo (hasta US$3,70).

- **La lámina respeta el peinado del pedido:** la lectura de la foto ahora anota también el peinado (antes solo el color, el largo y la textura). Si trae un peinado (trenzas, colita, rodete, flequillo, moño), `describeCharacter` lo pide de forma explícita.
- **Ficha visual fija:** cuando se aprueba la lámina, un modelo barato (≈ US$0,003, `describeLook`) la lee una sola vez y anota el pelo con su peinado, cada prenda con su color, los anteojos, las marcas (pecas, un diente menos) y la edad aparente. Queda en `preview.character.look` y en el snapshot del pedido. Desde ahí, la tapa, las páginas de la muestra, las del pedido y «rehacer página» se dibujan con `describeLookCharacter`, y la revisión de cada página compara con `lookMustKeep` usando las mismas palabras. La piel y los ojos siguen saliendo del formulario confirmado. Si la lectura falla, todo sigue como antes.
- **Una sola ropa por página:** cada página dice exactamente qué lleva el protagonista, sin «salvo que». Es la ropa especial del plan (en el agua, en el espacio) o, si no hay, la de la ficha prenda por prenda, «sin otra ropa ni capas».
- **Prueba A/B en el examen:** `eval:pedidos --arms base,ficha --laminas <carpeta>` dibuja cada pedido con y sin la ficha, con el mismo texto, la misma lámina (la de una corrida anterior) y las mismas semillas. La revisión usa la ficha como vara en los dos brazos y el informe agrega «fieles a la ficha a la primera». El estimador sube un 15 % por las reglas 344 (ronda 4: 0,69 reales contra 0,60 estimados).

## 346 — Peinado opcional en el formulario (26 nov)

Sebas aprobó sumar el peinado. El formulario daba solo largo, tipo y color del pelo, y un chico con colita o trenzas salía con el pelo suelto, sobre todo en los pedidos sin foto.

- **Campo opcional «Peinado»** junto a los rasgos del pelo: suelto, colita, dos colitas, una trenza, dos trenzas, rodete o con flequillo. Aparece al elegir los rasgos sin foto, en el perfil del personaje y en «no se parece → el pelo».
- **Va a la ficha** (`avatarToSheet`): «long, straight, black hair in two braids». Si el adulto lo eligió, manda sobre el peinado que se leyó de la foto.
- **No desactualiza muestras viejas:** la clave de los rasgos suma el peinado solo si está. Las reglas de Firestore aceptan solo los valores de la lista.

## 347 — El plan y el texto usan la ropa del dibujo (26 nov)

En la prueba A/B de la ficha (US$3,20), el cuento de mamá cambiaba el pijama celeste por uno «azul con estrellas» en el texto de la p. 3, y el comprador lo marcó como motivo de reembolso con y sin ficha. El plan y el texto no sabían qué ropa tiene el protagonista en su lámina.

- El pedido le pasa al plan, al texto y a las escenas la ropa de todos los días del protagonista (`protagonistOutfit`, la de la ficha de la foto o de los rasgos).
- **Texto:** si nombra la ropa, usa esas mismas prendas y colores. No inventa prendas, colores ni estampados, y solo cambia de ropa si la historia lo pide.
- **Plan:** esa ropa se usa donde encaje (si ya es un pijama, sirve para la cama). Las ropas especiales llevan colores fijos y coinciden con el texto.
- **Escenas:** nunca describen esa ropa con otros colores.

## 348 — Libros de ejemplo aprobados por la mesa: «Así queda un libro real» (26 nov)

Sebas: «los cuentos que pasan la mesa, convendría ponerlos en algún lugar de ejemplo?». Un libro completo, como lo recibe el cliente, convence más que el fragmento de texto de la ficha.

- **Qué se puede mostrar:** solo libros del golden set (`eval:pedidos`, chicos inventados, nunca fotos ni pedidos reales y nunca el libro de Angelica, DECISIONS 253), con nota de la mesa 4 o más, el comprador lo compraría (`compra`) y sin fallas duras del contrato del pedido. La regla vive en `showcaseReasons` (shared/models/showcase.ts).
- **Tal cual salió:** la tapa y las páginas armadas de la corrida, sin retoques. `pnpm --filter @storynido/providers showcase:import <corrida> --yes` las sube a Storage (assets/showcase/…) y a `showcaseBooks` como «por aprobar». Sin `--yes` solo lista qué califica.
- **Sebas aprueba cada uno** en el admin (Contenido → Ejemplos de la mesa). El admin no deja aprobar uno que no califica y puede retirarlo de la web. Cada cambio queda en auditLog.
- **Dónde se ve:** en la ficha de cada cuento (el de esa historia; si no hay, uno de la misma línea) y en «Cómo funciona» (hasta 4 tapas). Las imágenes las sirve la API (`/v1/catalog/showcase/:id/:file`) solo mientras el libro está aprobado.
- **Sección oculta hasta tener 3 aprobados en el idioma** (`SHOWCASE_MIN_BOOKS`). Con uno solo no se abre: un único ejemplo parece elegido a mano.

## 349 — Abrazar una cosa no es contacto, y en la bañera va sin ropa ni toalla (26 nov)

En la medición del 26 nov (ficha2) los dos libros tuvieron una falla dura de texto y fam-mama-5 se reprobó por el baño.

- **Abrazar una cosa no es contacto:** «abraza fuerte a su almohada» y «abrazando mi guitarra» contaban como contacto físico no pedido. `hasTouch` y `touchPages` borran antes los abrazos a una cosa (almohada, peluche, libro, guitarra, manta, pelota…, en es, en y pt). Un abrazo a una persona en la misma página se sigue marcando: «Lucía y Mateo me abrazaron» sigue siendo una falla dura.
- **La bañera:** con la ropa que inventaba el plan, el chico salía en el agua con la toalla con capucha o con la manga del pijama, y la revisión lo reprobaba. Cuando la escena pasa dentro de la bañera (la ropa del plan dice baño, o lo que tiene que verse lo pone dentro de la bañera), la ropa es siempre `BATH_OUTFIT`: sin ropa, sin pijama y sin toalla en el agua, tapado por la espuma hasta los hombros, a la altura de los ojos y nunca en primer plano del cuerpo. Manda sobre lo que diga el plan. Secarse con la toalla o estar en el baño fuera del agua no cuenta.

## 350 — Login: Apple oculto mientras no esté habilitado y aviso en los navegadores de apps (26 nov)

Pedido por Sebas en el hilo «Lograr que los visitantes se registren». En producción (30 días) Google tuvo 7 intentos y 2 entradas, y «Continuar con Apple» respondía «Ese método de inicio de sesión todavía no está disponible».

- **Apple:** el botón se muestra solo con `NEXT_PUBLIC_AUTH_APPLE=true` (`appleSignInEnabled`). Hoy no está en ningún entorno: el proveedor necesita la cuenta de Apple Developer (ver `docs/SETUP.md`).
- **Navegadores de apps (Instagram, Facebook, TikTok…):** Google no permite su login dentro de ellos, ni con redirección. Ahí el panel oculta Google y muestra un aviso: en Android «Abrir en Chrome» (enlace `intent://`), en iPhone cómo abrir en Safari, «Copiar enlace» y el enlace por mail, que funciona en el mismo lugar.
- **Medición:** `loginEvent` suma la etapa `viewed` (método y vía `none`), una vez por pestaña. El admin («Login por navegador») muestra cuántos vieron la página de ingresar, en apps y en navegadores comunes.
- **Sin cambios por decisión de Sebas:** el texto de la página de ingresar y el login antes del creador (no se empieza sin cuenta).

## 351 — Las tarjetas de público y los pasos muestran personas y lo que pasa (26 nov)

Sebas: hoy el primer desafío es que quien visita la página quiera entrar. La mesa (diseño/UX, marketing, producto) miró «¿Para quién es?» y los «Cómo funciona».

- **«¿Para quién es?»:** cada tarjeta muestra a la persona que compra en su escena, no el producto (la primera maqueta con fotos de producto la rechazó Sebas): mamá e hija leyendo en la cama, el cumple con amigos y una maestra con una nena **sin contacto físico**. Acuarelas de muestra en `images/audiencias/` (dos generadas con gemini-3-pro-image, ~US$0,27, con referencias de estilo de marca; nunca libros de clientes). Escritorio: imagen arriba; celular: miniatura a la izquierda.
- **Pasos con imagen:** `LandingSteps` acepta `visuals` (`StepVisual`: foto → personaje, abanico de 3 tapas que se abre al pasar el mouse, o una imagen) y se usa en la home, Familias, Cómo funciona, Celebraciones y Profesionales. Las imágenes de cada línea están en `landing/step-visuals.ts`. Sin carrusel automático: pesa en el celular y distrae.
- **Botón debajo de los pasos:** `cta` pone «Empezar gratis» (o el de la línea) al final de los pasos: después de ver lo fácil que es, el paso siguiente queda a mano. Sin sesión lleva a ingresar y después al creador (DECISIONS 252).

## 352 — Arreglos del paso 2: cosquilleo, bañera en el texto, reescrito de contacto y marcas pedidas (26 nov)

El paso 2 de la medición del 26 nov (tapa y 3 páginas de fam-mama-5, diario-11 y eve-cumple-6) dejó cuatro cosas para arreglar sin gastar IA.

- **«Cosquilleo» no es contacto:** el control buscaba «cosquill-» y marcaba «un cosquilleo de emoción en el estómago». Ahora busca «cosquillas», que sí es contacto. Además se suma chocar los cinco («chocó su mano con la mía», high five).
- **El plan y el texto cuentan el mismo lugar:** el plan ponía la página 3 «en la bañera» y el texto ya la sacaba del agua, así que el dibujo y la revisión no coincidían. Cada página que el plan pone dentro de la bañera le llega al texto como «pasa DENTRO de la bañera: en esta página no sale del agua ni se seca». La ropa del plan se reconoce también con guiones bajos (bath_time).
- **El reescrito de contacto:** el arreglo del texto se aceptaba solo si desaparecía una cláusula entera. Con dos páginas marcadas (una era el falso «cosquilleo»), sacar el abrazo de la otra no contaba y el arreglo se descartaba. Ahora se acepta si baja `hardWeight`, que cuenta cada página de cada cláusula dura. `eval:pedidos` suma la misma pasada página por página que ya hacía la muestra para el contacto que queda, así el examen mide lo mismo que el producto.
- **Marcas pedidas que la lámina no tiene:** si el pedido trae pecas, hoyuelos, un lunar, una mancha de nacimiento o un diente de menos, y la ficha de la lámina no los anota, `withRequestedMarks` los suma a la ficha, así las páginas y la revisión los siguen pidiendo. Además queda un aviso en el log de la muestra y del pedido, y una nota en el examen. La lámina ya no se acepta en silencio sin esas marcas.

## 353 — La mesa de jueces frena la entrega (26 nov)

Sebas, con la mesa 360 «libros siempre comprables»: el libro que la mesa no compraría no tiene que llegar solo a la familia. Hasta acá la mesa (DECISIONS 343) solo medía.

- **Cuándo frena:** al armar el PDF, si la mesa da menos de 4, si el comprador dice «no» o si, en Profesionales, el profesional no lo usaría (`judgeGate` en judge-panel.ts). Si la mesa no llegó a opinar (tiempo o error), no frena: un juez caído no puede dejar a una familia sin su libro.
- **Qué pasa:** el pedido queda en revisión (`qa_failed`, paso `layout_pdf`, error que empieza con `judge_panel_low` y nombra los motivos y los arreglos de la mesa). Sale el aviso de siempre al equipo y el correo de «estamos revisando» a quien pagó. Queda el evento `judge_gate_blocked`.
- **En el admin:** «Entregar igual» (el mismo endpoint de aprobar, que con el freno guarda `pipeline.judgeApproval` y vuelve a correr desde la maqueta sin volver a juzgar) o «Regenerar» para rehacerlo. Al soltarlo queda `judge_gate_released`.
- **Tope de 24 h:** el vigía (cada 30 minutos) entrega como está el libro frenado que nadie miró en 24 h, con `judgeApproval.by = 'tope-24h'`, y avisa al equipo para ofrecer rehacerlo.
- **Dónde está encendido:** en staging por ambiente. En producción está apagado hasta calibrar a los jueces contra los veredictos de Sebas; se enciende sin deploy con `aiConfig.judgeGate = 'on'` (y `'off'` lo apaga en cualquier ambiente).
- **Queda para después:** que el freno rehaga solo las páginas que marcan los jueces antes de pedir revisión. Hoy los arreglos de la mesa no traen página, salvo los de continuidad.

## 354 — Dibujo arriba, texto abajo: el texto no va más sobre la ilustración (26 nov)

Sebas: «el principal problema que veo continuamente es el texto sobre la imagen» y pidió arreglarlo de fondo, en todos los formatos y con cualquier cantidad de texto. Eligió la opción B de la maqueta de la mesa (auditorias/texto-fuera-del-dibujo-2026-11-26.html).

- **Causa:** la zona calma y el papel fundido (DECISIONS 300, 311) pedían a la IA que dejara una parte del dibujo libre para poner el texto encima. La IA no siempre la deja, y con la letra de cada edad el texto ocupa del 25 % al 45 % de la hoja (medido en las 5 edades × 3 densidades × 21×28 y A5), más que el 30 % de la zona.
- **Armado nuevo `band`:** en los cuentos de hasta 8 años (también con actividades y el librito de Celebraciones), el dibujo va arriba, a sangre y con su forma real, y el texto debajo en su franja de papel. La forma se pide al modelo: apaisada 4:3 (franja de 44 % en 21×28, 47 % en A5) o cuadrada cuando la letra es la de bebés (30-36 pt). El prompt ya no pide huecos: pide la escena entera, de borde a borde, con el protagonista en plano medio. Con la medida física de la letra, el texto entra en todas las combinaciones sin achicarse; el PDF igual ajusta midiendo.
- **Sin cambios:** 9-12 años (texto en la página de enfrente), colorear (franja), páginas sin texto (dibujo entero, 3:4), tapa (título arriba) e invitación digital.
- **Tarjeta impresa del kit:** el frente pasa de franja degradé sobre la tapa a dibujo arriba (72 %, recorta la zona libre del título) y franja de papel abajo.
- **Sin control `text_zone`:** las páginas `band` no tienen zona que vigilar, así que no hay rechazos ni reintentos por caras bajo el texto.
- **Libros anteriores:** conservan su armado (`pageLayout` sin `band`). Aplica a muestras nuevas y a sus pedidos. La muestra, la página rehecha y el pedido piden la misma forma.
- **27 nov, ronda band (6 casos, 18 páginas):** el texto no tocó el dibujo en ninguna. Pero 4 dibujos traían un pie pintado adentro (la escena en inglés), porque el prompt decía «el texto va impreso debajo». Ahora el pedido no menciona el texto: pide una ilustración a sangre, sin marco, pie, franja en blanco ni letras.

## 355 — Calibración con los votos de Sebas: texto sobre el dibujo y situaciones peligrosas (26 nov)

Sebas votó 10 libros del golden set (página de calibración, colección `calibracion`). Coincidió con la mesa en 6 de 10. El desacuerdo grave: un libro con 4 y «compra» de la mesa que Sebas no compraría por el texto encima del dibujo, su motivo en 5 de 10 notas. Otro «no» fue un biberón en la bañera.

- El juez comprador ahora marca `textOverArt` (páginas con texto sobre la escena, también sobre una franja con degradé, o texto enorme o en mayúsculas) y `unsafe` (situaciones peligrosas para un chico).
- `calibrateBuyerReview` (judge-panel.ts) aplica la regla en código: con texto sobre el dibujo, comprador máximo 3 y nunca «compra»; con algo peligroso, «no» y máximo 2. Así el freno (353) los detiene.
- El armado del texto en su propia franja lo resuelve otro trabajo (opción B); esto solo hace que los jueces lo vean como lo ve Sebas.
- Antes de encender el freno en producción: volver a juzgar los 10 libros y pedir al menos 8 de 10 de coincidencia con Sebas.

## 356 — La invitación de WhatsApp es gratis con una franja de StoryNido; al pagar, sin marca (27 nov)

- **Qué pasaba:** en la muestra de Celebraciones la invitación se veía pero no se podía mandar; la imagen de WhatsApp (DECISIONS 168) salía solo al pagar (invitación sola 10,99, kit 25,99).
- **Decisión de Sebas (27 nov, con la mesa: marketing, adquisición, producto, legales y usuario eventos):** la invitación es el gancho gratis. Cada una llega a 15 a 30 familias con chicos de esa edad. En vez del mosaico «StoryNido ✦» sobre la cara (los padres no lo mandan al grupo o lo recortan), lleva abajo una **franja de marca** coral (`#A33F33`) con la fecha, la hora y el lugar adentro y «✦ StoryNido · Invitación gratis · creá la tuya en storynido.com»: recortar la marca es perder los datos de la fiesta.
- **Cómo:** la API devuelve `preview.invitationArtUrl` (portada limpia, solo Celebraciones). El navegador arma la imagen 1080×1350 en un canvas (`free-invitation.ts`, sin IA ni servidor; el bucket de ilustraciones ya tiene CORS para la web) y en el celular abre el menú de compartir con la imagen; en la compu la descarga. Va solo el dibujo, nunca la foto ni el apellido.
- **Al pagar:** la invitación del kit (PNG y PDF del worker) sigue saliendo sin franja. «Solo la invitación» pasa a llamarse «Invitación sin marca» (con el mini cuento, como antes); la landing dice que la invitación con franja es gratis.

## 357 — Slugs de otro idioma redirigen en vez de dar 404 (27 nov)

- **Qué pasaba:** Search Console (27 nov) marcaba 10 páginas «no encontradas»: `/es/legal/privacy`, `/en/legal/termos`, `/pt/legal/privacy`, `/es/blog/personalized-books-and-reading`, `/blog/livros-personalizados-e-leitura`… Son slugs válidos en un idioma pegados a otro (los rastreadores sin idioma van a `/es`).
- **Cómo:** la página legal busca el slug en todos los idiomas y redirige (308) al mismo documento con el slug del idioma de la URL; el artículo del blog redirige al idioma donde existe (cada uno está en uno solo). Un slug que no existe en ningún idioma sigue dando 404.
- **Lo demás del informe es normal:** páginas con `?lesson=` / `?line=` (canónica sin parámetros), `/crear` y `/ingresar` con noindex, `/mis-cuentos`, admin y staging bloqueados en robots, y redirecciones de rutas sin idioma o de `www`/`http`.

## 358 — Ronda band del 27 nov: el comprador no marca texto encima cuando va en su franja (27 nov)

La ronda de 6 libros con el armado band (US$3,93) mostró que el texto ya no cae sobre el dibujo en ninguna de las 18 páginas, pero el comprador igual marcaba «texto encima» en todas y bajaba la nota: la regla de 355 mezclaba posición con tamaño y mayúsculas.

- `textOverArt` ahora es solo posición. Con armado band o facing (`textOwnBandLayout`), la mesa recibe `textOwnBand` y `calibrateBuyerReview` descarta esa marca: el armado no deja que el texto tape el dibujo.
- La letra demasiado grande va a `textTooBig` y solo se anota en los reembolsos. Las mayúsculas son elección editorial para lectores chicos y el juez no las cuenta.
- Comprador y continuidad (muchas imágenes) usan el tiempo largo con un reintento, y un corte de red («fetch failed») se reintenta hasta 3 veces: en la ronda se perdieron 5 juicios por eso.
- Siguen reales y fuera de este cambio: texto pintado dentro del dibujo que `no_text_in_image` no detectó (4 de 18 páginas) y dos situaciones peligrosas (borde de piscina vacía, irse de la mano con una desconocida).
- El freno se maneja desde Admin → IA («Freno de la mesa de jueces»: según el ambiente, encendido o apagado), con auditoría como el resto de la configuración de IA. Sebas pidió encenderlo en producción el 28 nov con estos arreglos.

## 359 — MAYÚSCULAS solo de 5 a 6 años (28 nov)

En la ronda band del 27 nov, el juez comprador se quejó de que todo el texto salía en MAYÚSCULAS en 3 de los 6 libros. Sebas eligió MAYÚSCULAS solo de 5 a 6 años (español y portugués), porque a esa edad el chico empieza a leer solo con la imprenta mayúscula. De 0 a 4 años lee el adulto: el texto va en mayúscula y minúscula, que se lee mejor y ocupa menos. Sigue Quicksand de 0 a 6. Reemplaza el punto de mayúsculas de la tipografía por edad (de 0 a 6). Aplica a muestras y pedidos nuevos; los ya generados toman la letra de su franja al rearmar el PDF.

## 360 — El panel de visitas separa robots (30 nov)

- **Problema**: el panel «Visitas y campañas» contaba como personas a rastreadores que ejecutan JavaScript con navegador común (el 81 % de las vistas eran «Canadá», recorriendo todas las páginas de historias). Solo se descartaban los que se declaraban «bot» en el navegador.
- **Decisión**: una vista es de robot si el navegador se declara robot, si se declara automatizado (`navigator.webdriver`, «HeadlessChrome», sin idiomas), si Sec-CH-UA dice headless o si el pedido no trae Accept-Language. Los robots se cuentan aparte (`robots` y `robotCountries` en `trafficDaily`) y no suman a visitas, entradas, páginas ni fuentes. Nada de esto se guarda: ni IP ni navegador.
- **Límite**: los días anteriores al 30 nov quedan como estaban. Un rastreador que imita del todo a una persona sigue pasando; si vuelve a pasar, el siguiente paso es contar solo vistas con la página visible un par de segundos.
- **GA4**: el mismo día se activó el filtro de tráfico interno (IP de la casa de Sebas, que también usan los hilos de Claude en su Chrome).

## 361 — La revisión de cada página controla también a los secundarios (30 nov)

- **Problema**: en la primera revisión manual del lunes (circuito de mejora), el patrón abierto que más se repetía eran los secundarios que cambian de una página a otra: el perro Tino dibujado como nene (golden v2), el dentista con otra cara y el perro de otro color (ronda band del 27 nov), «el doctor» dibujado mujer y secundarios que cambian género, color o ropa en los libros de staging. Con el protagonista ya fijo (DECISIONS 345), eran 2 de los 5 bloqueos de la última ronda.
- **Causa**: la revisión de cada página solo recibía al protagonista («rasgos esenciales»). El acompañante y el elenco iban en el prompt del dibujo, pero nadie controlaba que salieran iguales; solo la persona del elenco que más se repite tiene lámina.
- **Decisión**: la revisión de cada página recibe la ficha de los secundarios que la escena incluye (`secondaryCheck`: el acompañante y cada persona del elenco con su aspecto fijo del plan). Si alguno cambia de especie, género, edad aparente, pelo, colores o ropa, es una reparación crítica que nombra quién cambió y la página se redibuja como cualquier otra reparación. Aplica a la muestra, al pedido y a `eval:pedidos`. Sin costo nuevo: es más texto en la revisión que ya corría.
- **Medición**: casos del golden set con secundarios (`fam-…` con Tino, `pro-dentista-5`), antes y después.

## 362 — Sin hreflang en la cabecera HTTP (30 nov)

- **Problema**: Search Console avisó el 28 nov «Duplicada: Google ha elegido una versión canónica diferente» (2 páginas: `/en/blog/personalized-books-and-reading` → Google eligió `/blog/personalized-books-and-reading`; `/en/stories/los-ruidos-fuertes` → `/historias/los-ruidos-fuertes`) y los 404 subieron de 10 a 18 con slugs de un idioma en otro (`/pt/eventos/temas/graduacion`, `/en/events/themes/primeiro-aninho`, `/es/eventos/tematicas/aniversario`).
- **Causa**: el middleware de next-intl manda en cada respuesta una cabecera `Link` con hreflang para los tres idiomas. En rutas con slug traducido (ocasiones, legales, blog) repite el mismo slug en los tres idiomas, y su `x-default` es la URL sin idioma (`/blog/…`, `/historias/…`), que redirige con 307. Google rastreaba esas URLs: las primeras dan 404 y las segundas, al ser redirección temporal, Google las tomaba como canónicas.
- **Decisión**: `alternateLinks: false` en `i18n/routing.ts`. El hreflang correcto (con el slug de cada idioma y `x-default` a `/es`) ya va en el `<head>` de cada página pública (`localizedAlternates`, DECISIONS 357 para legales y blog). Las URLs viejas con slug cruzado de legales y blog ya redirigen (DECISIONS 357); las de ocasiones dan 404 y Google las olvida solas.
- **Después de producción**: en Search Console, «Validar corrección» en «Duplicada: Google ha elegido…».

## 363 — Muestra del kit: rótulos del kit, un solo número de página y sin hueco (1 dic)

- **Problema** (mesa 360 sobre la muestra de Celebraciones, `/crear/dkg8m2yFx5nXFvou3m9W`): la muestra de un kit decía «Muestra de la historia» y «Se ilustra cuando confirmes tu libro», aunque lo que se compra es un kit. El visor mostraba dos números distintos para la misma página («Página 8 · Página 9 de 12») y las miniaturas iban de 3 a 10 mientras el contador decía «de 12». Entre «Cambiar mis elecciones» y la encuesta quedaba un hueco en blanco de ~110 px.
- **Decisión**: en eventos, rótulo «Muestra de tu kit» y «Se ilustra cuando confirmes tu kit». Cuando el visor conoce el total del libro, la página se nombra solo con el número del libro («Página 9 de 12») y las miniaturas usan ese mismo número. El espacio que reserva la barra fija va al final de la página.
- **Sin cambios de prompts ni de costo.**
- **CI**: la auditoría (`pnpm audit --audit-level=high`) empezó a fallar el 1 dic por GHSA-ghv9-86vm-4v8m (crítica, `cross-spawn` 7.0.x, transitiva de `firebase-admin`). Override `cross-spawn@>=7.0.0 <7.1.0 → 7.1.2` en `pnpm-workspace.yaml` (misma major, sin cambios de API).

## 364 — «Qué trae tu kit» con el dibujo del kit (1 dic)

- **Problema**: en la muestra de un kit, las miniaturas de «Qué trae tu kit» eran fotos fijas de otro kit (un nene, Tomás). La mesa (Marketing, Ventas, Usuario Eventos) lo marcó: la madre ve a otro chico justo donde se convence de que el kit es de su hija.
- **Decisión**: en la muestra, la invitación (en un celular), la decoración (tres stickers con su cara) y el cuento de recuerdo (la tapa con el título) se arman en la página con el dibujo de ese kit: la portada limpia de la invitación gratis o, si falta, la de la muestra. Solo CSS sobre la imagen que ya existe: costo de IA cero. Las actividades siguen con su foto fija (no muestran al protagonista). En el paso de elegir el kit, antes de la muestra, siguen las fotos fijas porque todavía no hay dibujo. Se mantiene «Imagen ilustrativa».

## 365 — Muestra del kit con el orden de la maqueta (1 dic)

- **Problema** (mesa 360 del 1 dic, Diseño/UX y Usuario Eventos): en escritorio la invitación quedaba sola a la izquierda con dos tercios vacíos; había que bajar casi una pantalla para llegar a «Mandar por WhatsApp»; la invitación tenía un tercio de cielo vacío y marcas de agua en diagonal sobre la cara; el título era el del cuento y no el del kit; las miniaturas de páginas sin dibujar eran cuadrados blancos.
- **Decisión** (Sebas aprobó la maqueta, `auditorias/kit-valentina-2026-12-01/maqueta-*.jpg`):
  - Encabezado «El kit del cumple de {nombre}» (según la ocasión) y debajo «Mini cuento: «título»».
  - Invitación con la portada limpia (la misma de la invitación gratis, sin marcas en diagonal), el título sobre el cielo libre, cuadrada en el celular y 4:5 en escritorio, y la franja de StoryNido abajo, igual que la que se manda gratis.
  - En escritorio, invitación a la izquierda y a la derecha: WhatsApp y Descargar, «Qué trae tu kit» y una tarjeta con el precio, qué pasa al pagar («Listo en minutos después de pagar · sin marca de agua · editás los textos antes de pagar») y el botón. Mientras esa tarjeta está a la vista, la barra fija se esconde.
  - Miniaturas de páginas sin dibujar con el mismo fondo suave de la página bloqueada.
- **Pendiente**: visor con dos páginas lado a lado en escritorio (cambio del visor compartido con Familias).

## 366 — En la muestra del kit, un solo botón relleno (1 dic)

- **Problema** (Sebas): «Mandar por WhatsApp» era un botón relleno coral, igual que «Quiero este kit», y competía con la compra.
- **Decisión**: WhatsApp pasa a botón chico con contorno y el ícono en verde; «Descargar imagen», chico y sin borde. El único botón relleno de la pantalla es «Quiero este kit».

## 367 — «Qué trae tu kit»: cada pieza se abre en grande (1 dic)

Sebas: tocar lo que recibís debería abrirlo en grande, con una X arriba a la derecha, y el libro
también, sacándolo de abajo. Cada miniatura es ahora un botón: la invitación, la decoración y las
actividades se abren en una vista grande (Esc o tocar afuera también cierran). El cuento de recuerdo
dice «Leer el mini cuento» y abre el visor completo, con la edición de textos y lo que cambia al pagar.
En la muestra del kit el visor ya no ocupa la página debajo: arriba queda la invitación, lo que trae el
kit y el precio. En Familias y Profesionales el libro sigue igual. Sin costo de IA.

## 368 — Muestras de Familias y Profesionales con el diseño del kit (1 dic)

- **Pedido** (Sebas): rediseñar también las otras muestras, como la del kit.
- **Decisión**: debajo del título, una línea con qué es («Cuento ilustrado de 16 páginas, con Joaquín de protagonista»). En escritorio, el libro a la izquierda (sigue siendo lo principal, no se esconde) y al lado una columna fija con «Qué recibís» y la tarjeta de precio con «Quiero este libro» / «Aprobar y pagar». «Qué recibís» se arma con el dibujo de este libro: la tapa en un celular y una página en una tablet (más la foto del impreso solo si el país lo vende); cada pieza se abre en grande con X. Mientras la tarjeta de precio está a la vista, la barra fija se esconde en todas las líneas. En el celular, la columna queda debajo del libro. Sin costo de IA.

## 369 — Vistas grandes del kit con lo que de verdad se recibe (1 dic)

- **Problema** (Sebas, con capturas): en grande, la invitación era solo el dibujo (sin título, fecha ni lugar); la decoración, tres caritas sueltas («medio básico»); el mini cuento no entraba en la pantalla; y «Decoración» juntaba tres piezas que al pagar se tildan por separado.
- **Decisión**: la invitación en grande es la invitación real (la misma de la izquierda, con su texto). «Qué trae tu kit» muestra las seis piezas del pago con sus nombres: invitación, mini cuento, actividades, tarjeta de agradecimiento, stickers (hoja de 12 con su nombre) y etiquetas para la bolsita (hoja de 9, con el agujero marcado), cada una armada con el dibujo y el nombre del protagonista. El visor del mini cuento se achica según el alto de la pantalla para entrar entero. En el creador («¿Qué llevás?», sin dibujo todavía) siguen las cuatro piezas resumidas. Sin costo de IA.

## 370 — Muestra del kit: ajustes de la mesa de diseño y UX (1 dic)

- **Pedido** (Sebas, «casi estamos»): la invitación de la izquierda hasta abajo, las piezas que no parezcan botones, el celular menos grueso, «Quiero este kit» más claro y WhatsApp/Descargar a la derecha; que lo piense la mesa de diseño y UX.
- **Decisión de la mesa**: (1) En escritorio la invitación ocupa todo el alto de la columna derecha; el dibujo crece (recorte desde arriba, el título sigue en el cielo) y el texto queda abajo, alineado con la tarjeta de precio. (2) Las piezas son objetos sobre papel: sin borde ni caja de color, mismo fondo suave para todas, la lupa solo al pasar el mouse (tenue en el celular) y «Leer el mini cuento» como enlace bajo el nombre, no pastilla. (3) Marco del celular más fino (2,5 px chico, 6 px grande), también en Familias. (4) La tarjeta de precio es el cierre: borde durazno, precio más grande y «Quiero este kit» alto con flecha; sigue siendo el único botón relleno. (5) El texto de la invitación gratis a la izquierda y WhatsApp/Descargar alineados a la derecha en pantallas anchas. Sin costo de IA.
- **Seguridad**: CI falló en todo main por avisos nuevos (1 crítico, 4 altos) de `websocket-driver` <0.8.1, que entra por firebase > faye-websocket. Override a 0.8.1 en `pnpm-workspace.yaml` (faye-websocket acepta >=0.5.1).

## 371 — WhatsApp y Descargar dentro de la tarjeta de la invitación (1 dic)

- **Pedido** (Sebas): no le gustaba la primera fila de la columna derecha (texto largo apretado + WhatsApp + Descargar); propuso ponerlo en las tarjetas.
- **Decisión**: los dos botones van dentro de la tarjeta de la invitación, debajo de su texto y arriba de la franja «Invitación gratis · hacé la tuya en storynido.com», con etiquetas cortas («WhatsApp», «Descargar»; el nombre completo queda para lectores de pantalla). Se saca el texto largo: la franja ya dice que es gratis y la tarjeta de precio dice «sin marca de agua». La columna derecha arranca con «Qué trae tu kit». Sin costo de IA.

## 372 — Visor: la página de texto enfrentada nunca más larga que el dibujo (1 dic)

- **Problema** (Sebas, muestra de Joaquín, 9-12 años): con mucho texto, la página de texto del libro abierto se estiraba hacia abajo y quedaba mucho más larga que la ilustración de enfrente. El visor usaba la letra de la edad a 0,25 cqw y la página no tenía forma fija; el PDF, en cambio, achica la letra hasta que entra (`data-max-mm`, mínimo de la edad).
- **Decisión**: en el visor la página de texto tiene la misma forma 3:4 que la ilustración y la letra se achica sola hasta entrar (hasta 55 % de la letra de la edad), como el PDF. El detalle del dibujo arriba baja de 70 % a 60 % del ancho para dejar más lugar al texto. Solo el visor web; el PDF no cambia. Sin costo de IA.

## 373 — «Qué recibís» de Familias y Profesionales: un solo producto (2 dic)

- **Problema** (Sebas): el celular y la tablet en dos tarjetas parecían dos productos, pero es uno solo (el ebook en PDF); el impreso todavía no se vende.
- **Decisión**: una sola tarjeta con la tablet (una página) y el celular (la tapa) juntos y un solo texto: «Ebook en PDF: se lee en el celular, la tablet o la compu, y se puede imprimir en casa». El libro impreso sigue apareciendo como segunda tarjeta solo donde se vende. Sin costo de IA.
- **Marcos** (Sebas, mismo día): los marcos azul marino del celular y la tablet se veían muy marcados; pasan a marcos blancos con sombra suave y un filo apenas visible, en el kit y en Familias/Profesionales.

## 374 — Marca v4 «editorial cálido»: el sitio deja de verse plantilla (2 dic)

- **Problema** (Sebas: «¿el branding hace que se vea vieja?»). La mesa (diseño/UX, marketing, usuario familia) vio un sitio genérico más que viejo: títulos en Quicksand (redonda fina, muy 2016–2020), tres letras que no conversan (Quicksand + Lora + Caveat), botón durazno pastel que parece desactivado, bloques pastel con el mismo peso, hero con mucho texto y el libro chico, y un cierre rojo ladrillo que cambia de paleta. Análisis y maquetas: https://claude.ai/artifact/Q8zpeY4J3hkDSvAnu6WMA8
- **Decisión** (Sebas eligió la dirección A entre dos): títulos y logo en **Fraunces**; interfaz y textos en **Figtree**; botón principal **terracota sólido (#B84A31) con texto blanco** (5,2:1) y esquinas de 10 px; fondo papel (#F8F3EA) y fondos de sección papel, sin pasteles; hero de la home con las **tapas de tres cuentos de muestra** en abanico y la foto de quien se ve en la del medio; «¿Para quién es?» sin tarjetas de color; login con el libro de muestra abierto al lado; cierre de todas las landings en **azul noche con estrellas** (lo único que se toma de la dirección B, el mismo fondo que las piezas de redes).
- **Lo que no cambia**: el producto. El texto del cuento de 0 a 6 años y las piezas del kit de Celebraciones siguen en Quicksand (`--font-rounded`) para verse igual que el PDF; Amatic SC en las portadas y Caveat para rótulos cortos. El logo mantiene los dos corazones (uno pasa a terracota). Sin costo de IA.

## 375 — «¿Para quién es?» muestra el producto, no escenas en acuarela (2 dic)

- **Problema** (Sebas): las tres acuarelas de personas (mamá con hija, cumpleaños, profesional) no le gustaban: poco limpias y no se entiende el producto. Reemplaza lo de DECISIONS 351 de mostrar a la persona que compra.
- **Decisión**: cada tarjeta muestra el producto de la línea armado en código con piezas del catálogo de muestra sobre un fondo liso de su tono: Familias, la tapa y una página en la tablet; Celebraciones, la invitación en el celular, el banderín y el mini cuento; Profesionales, tres cuentos de una colección en abanico. Sin imágenes nuevas ni costo de IA; las acuarelas quedan en `public/images/audiencias/` por si vuelven.

## 376 — Producto en vez de escenas en todo el sitio, sin repetir tapas (2 dic)

- **Problema** (Sebas, tras aprobar 375): quedaban fotos de escenas (manos con el celular y una taza, el kit sobre una mesa con tijeras, el escritorio de una terapeuta) y la acuarela de Profesionales, y la misma foto se repetía en lugares parecidos (el ebook en el paso 3, «Así lo recibes» y Cómo funciona; el kit en el hero de Celebraciones, «Así lo recibes» y la home con sesión; `pro-mesa` en el hero y el paso 3 de Profesionales). Las tapas del hero se repetían en el paso 2 de la home.
- **Decisión**: composiciones de producto en código (`components/landing/product-art.tsx`), con piezas del catálogo de muestra sobre fondo liso, sin palabras salvo alias y «PDF»:
  - Paso 3 de Familias y checkout: el celular con el cuento + ficha PDF. «Así lo recibes» y la tapa del ebook en el visor de formatos: la tablet abierta (tapa + texto).
  - Kit: hojas imprimibles (stickers, banderín, laberinto); el paso 3 de Celebraciones les suma el PDF. Paso 2: personaje + mini cuento con el visto. Hero: invitación en el celular, banderín, stickers y dos mini cuentos.
  - Profesionales: hero = biblioteca de la cuenta (8 tapas pro con etiqueta); paso 1 = cuenta con carpetas; paso 3 = alias Leo/Mía/Sam con su nivel de lectura.
  - Home con sesión: las mismas imágenes de «¿Para quién es?» (esa home nunca se ve junto a la de visitas).
  - Ninguna tapa se repite en la misma página: paso 2 de la home pasa a dragones/isla/fútbol y la tarjeta Familias usa otra tapa que el hero.
- Quedan como están: las fotos de impresos (ocultos con `print_enabled`), las miniaturas del kit en el creador (ya se arman con el dibujo del kit, DECISIONS 364) y el hero de Familias (página + foto, la transformación).

## 377 — Ocasiones y plantillas por profesional con el slug de otro idioma redirigen en vez de 404 (3 dic)

- **Problema** (Search Console, aviso «No se ha encontrado (404)»: la validación iniciada el 27 Nov falló el 1 Dic, 29 páginas): Google sigue pidiendo `/es/eventos/tematicas/birthday`, `/pt/eventos/temas/bautizo`, `/en/professionals/templates/fonoaudiologia`, `/pt/profissionais/modelos/pediatricians`… Son mezclas de idioma que conoció por el encabezado `Link` de next-intl (ya quitado en 362) y quedaron en su lista. Legal y blog ya redirigen (357); ocasiones y profesionales no.
- **Decisión**: igual que legal: si el slug no es del idioma de la URL pero sí de otro, redirección permanente (308) a la misma ocasión / el mismo profesional con el slug del idioma de la URL (`occasionFromAnySlug`, `personaFromAnySlug`). Un slug que no existe en ningún idioma sigue siendo 404.
- Quedan como están: `/$`, `api.storynido.com/` y `/en/opengraph-image?<hash>` (nunca existió esa ruta en el sitio; 404 inofensivo).

## 378 — Cupón de cortesía: un libro sin cargo para quien lo prueba (3 dic)

- **Contexto:** una maestra de inicial (Instagram) respondió al comentario de la marca y pidió que le escribamos. Sebas quiere que pruebe un libro gratis y nos dé su opinión, con un código que se pasa por mensaje.
- **Problema:** los cupones nunca bajan el subtotal del piso de margen (DECISIONS 241): un 100 % deja el libro casi al precio de lista. Y un pedido de 0 no se puede cobrar con PayPal.
- **Decisión:** los cupones tienen `courtesy` (Admin → Cupones → «Cortesía»). Un cupón de cortesía sí puede llegar a cero (el envío del impreso se paga igual). Si el total queda en 0, el pedido se confirma sin pasar por el cobrador (`payment.provider = 'courtesy'`), por el mismo camino que un pago: una sola vez, suma el uso del cupón, arranca la fabricación y el comprador va a la página del pedido. No se informa conversión de compra con valor 0 y no se puede reembolsar.
- **Uso:** siempre con 1 uso, país y vencimiento; no se asocia a un email (el código se pasa por mensaje y deja de servir al usarse).

## 379 — Personaje gratis sin cuenta para la portada: topes propios (4 dic)

- **Contexto:** la web tiene 1 visita por día y 0 registros; el muro de login de «Empezar gratis» (DECISIONS 252) frena antes de mostrar nada y Google no deja entrar dentro del navegador de Instagram. La mesa completa propuso un personaje gratis en la portada (foto o rasgos → su dibujo en ~30 s) y Sebas eligió dibujarlo **sin cuenta**, como excepción: el cuento completo sigue pidiendo cuenta.
- **Decisión (API):** `POST /v1/me/children/{id}/drawing` con una sesión anónima es el personaje gratis.
  - Tope de gasto propio `aiConfig.freeCharacterDailyBudgetUsd` (US$ 3 por defecto; 0 lo apaga), dentro del presupuesto diario: el gasto marcado `free` suma también a `aiBudget/{día}.freeSpentUsdMicros`. Al llegar, el mismo aviso de mucha demanda (`ai_budget_exhausted`) y nunca frena los pedidos.
  - Siempre con foto (sin foto no se comparte, Sebas 4 dic). Por sesión, un dibujo y un ajuste (`previewQuota/free_{uid}`); después, `account_required` («guárdalo en tu cuenta»). Por IP y por día, `aiConfig.freeCharacterPerIpPerDay` personajes nuevos (2 por defecto). Si el dibujo falla, se devuelven.
  - Las fotos de una sesión sin cuenta vencen a las 24 h; al crear la cuenta, el traspaso (DECISIONS 056) las lleva a los 30 días desde que se subieron.
  - Admin → IA edita los dos topes.
- **Web:** página propia `/personaje-gratis` (`/free-character`, `/personagem-gratis`) y la misma sección de 4 tarjetas que se desbloquean en la portada (debajo del hero, con un enlace «Dibuja a tu peque gratis»), Familias y Celebraciones (debajo del hero) y Profesionales (al final). La tarjeta para WhatsApp se arma en el navegador con la franja de StoryNido abajo y sin la foto real; la API devuelve `shareImageUrl` (dibujo limpio) solo al visitante sin cuenta. «Crear su cuento» lleva a `/nuevo?personaje=<id>` tras el login.
- **Pendiente:** el texto del permiso sin cuenta revisado por el abogado y el embudo en Visitas y campañas. Nada de esto pasa a producción sin el «pasa a producción» de Sebas.

## 380 — Ropa de los chicos: nada que parezca ropa interior y calzado afuera (4 dic)

- **Contexto:** la mesa 360 sobre la muestra del kit de Valentina (1 dic) marcó como P0 que la protagonista salía con una parte de abajo que parecía ropa interior y descalza en la tapa, la invitación y las páginas, mientras sus amigos tenían short y zapatillas. Sebas aprobó cambiar el prompt y regenerar la muestra (4 dic).
- **Decisión:** la lámina del personaje pide ropa de todos los días con calzado y short, pollera o vestido hasta la mitad del muslo como mínimo. La regla general de ilustración agrega lo mismo para todas las páginas y la tapa: nada que parezca ropa interior, bombacha o pañal, y calzado afuera, en fiestas, la escuela o cualquier salida (descalzos solo en la playa, el agua, la cama o el baño). El revisor de cada página lo marca para rehacer.

## 381 — Personaje gratis: la revelación en un solo panel grande (4 dic)

- **Contexto:** con el personaje listo, las cuatro tarjetas en fila dejaban el dibujo chico, dos tarjetas hechas casi vacías y la del cuento bloqueada aunque ya se podía seguir (Sebas, 4 dic: «se ve horrible»). La mesa (diseño/UX, producto, usuario familia y marketing) coincidió en que es el momento mágico y tiene que lucir.
- **Decisión:** los pasos 1 y 2 siguen como tarjetas. Desde que su personaje está listo, una línea de progreso arriba (Su foto ✓ · Dibujado y revisado ✓ · Su personaje · Su cuento) y un solo panel: a la izquierda el personaje grande con la franja de StoryNido y su foto chiquita de «antes»; a la derecha «¡Acá está {nombre}!», WhatsApp y Descargar, las opciones (nombre, borrar la foto, ajustar) y un bloque «Lo que sigue: su cuento» con un único botón que entra gratis (o sigue al cuento si ya hay sesión). Ya no hay paso 4 aparte ni dos botones para lo mismo.

## 382 — La muestra no se pierde por la portada, y el libro sale en el idioma de la página (4 dic)

- **Contexto:** en producción (v1.0.35) Sebas tocó «Sí, es así» en un cuento de fútbol y vio «No pudimos terminar la muestra», dos veces (16:44 y 19:49). La auditoría decía `quality control rejected 3 attempts: text, title_zone`: la portada salía con números en las camisetas o el marcador, o con la cara en la zona del título, y como ninguno de los tres intentos pasaba, se tiraba la muestra entera (portada y páginas ya pagadas en IA). Además el título salió en inglés («Sebas, Champion's Goal!») con el sitio en español: el libro tomaba el idioma guardado en la cuenta al crearla aunque la persona nunca lo hubiera elegido.
- **Decisión:**
  1. Portada y páginas de la muestra (también al rehacer una): si ningún intento pasa y **todos** los rechazos fueron solo de calidad (`text`, `title_zone`, `text_zone`, `style`, `deformed`), se muestra el último intento en vez de fallar. La imagen queda con `redraw: true` y el pedido la dibuja de nuevo en vez de reutilizarla; queda el evento `preview_quality_fallback`. Cualquier categoría de seguridad, de marcas o desconocida sigue rechazando como antes.
  2. Los reintentos piden camisetas, gorras y marcadores sin números ni letras (los cuentos de deporte eran los que más fallaban por `text`).
  3. Idioma del libro nuevo: manda el que la persona **eligió** en Mi cuenta (`localeChosen`); si no eligió, el de la página donde está. Ajusta la 264, que tomaba también el deducido al crear la cuenta.

## 383 — Pagar no cambia el idioma de la página, y el avance del pedido no va para atrás (4 dic)

- **Contexto:** Sebas pidió un libro en inglés desde la web en español y, al pagar, toda la web pasó a /en/: la API armaba la vuelta del pago (y la del cupón de cortesía) con el idioma del libro. En la página del pedido, «Illustrating page 4 of 6» pasó a «page 3 of 6»: contaba dibujos terminados, que bajan cuando la revisión rehace uno, y decía «página» cuando eran dibujos (portada incluida), no páginas del libro.
- **Decisión:** el pago (libro, kit, tarjetas y recompra) manda `siteLocale`, el idioma de la página; la vuelta del pago y la página del pedido siguen en ese idioma. El libro sigue en el suyo. El avance dice «Dibujos listos: 4 de 6» y en pantalla nunca baja (ni el contador ni la barra); arranca de nuevo solo si cambia el total.
- **Revisión de la portada:** cuando la tapa se dibuja con la ropa especial del cuento (`coverOutfit`, p. ej. la camiseta del equipo en un cuento de fútbol), la revisión del pedido lo sabe y no lo marca como «no es la ropa de la lámina». El pedido de prueba de Sebas (6ZPEHGW3) fue a revisión manual en parte por eso.

## 384 — Un pedido pagado se entrega siempre; solo la seguridad lo frena (4 dic)

- **Contexto:** Sebas, 4 dic: los pedidos quedaban «en revisión» continuamente y había que aprobarlos a mano. Su pedido de prueba (6ZPEHGW3) se frenó porque la revisión de cada página marcó detalles de continuidad (la camiseta en la tapa, el pelo del entrenador, dos defensores que faltaban) que las reparaciones no alcanzaron a corregir. La mesa de jueces (freno de la DECISIONS 353) también frenaba libros por nota baja.
- **Decisión:** solo frena la entrega lo que es de seguridad: el filtro de seguridad que bloquea la revisión aun después de redibujar la página más pudorosa, y un contacto físico que no se pudo sacar. Todo lo demás (continuidad, ropa, colores, secundarios, letras, personaje distinto, revisión que no responde) se intenta reparar dentro de los topes de siempre y, si no alcanza, el libro sale con el mejor dibujo que hay, con el evento `page_accepted_with_issues`. «Personaje equivocado» ya no salta las reparaciones. La mesa de jueces sigue opinando y queda registrada (`judge_gate_blocked` con `delivered: true`), pero ya no frena: el switch `aiConfig.judgeGate` no cambia la entrega. La maquetación rota y la imprenta siguen frenando, porque no hay libro que entregar.

## 385 — El cuento no copia la ficha del personaje, y el título de la tapa no se corta en la coma (5 dic)

- **Contexto:** Sebas revisó su libro pagado «Sebas, Champion's Goal!» (pedido 6ZPEHGW3, 12 años, en inglés a propósito). La tapa del PDF partía el título en «SEBAS» y abajo «, Champion's Goal!» (la web ya pegaba la coma al nombre; el PDF no). El texto enumeraba la ropa de la lámina en tres páginas («dark baseball cap with a rectangular patch, charcoal crew-neck t-shirt, dark beaded necklace, silver chain») y hasta contaba que la dejaba en el locker; usaba los gustos del formulario (squash, kitesurf) como técnicas para jugadas de fútbol; llamaba a la pelota «the sphere» y «the leather»; y Mateo, compañero de equipo, salía con camiseta verde mientras Sebas tenía la roja del equipo.
- **Causas:** (1) el PDF usaba `splitCoverTitle` sin la puntuación pegada; (2) el prompt decía «si el texto nombra la ropa, usa esas prendas» y «si se pone ropa especial, dilo en cada página», lo que invitaba a describirla; (3) el control de palabras repetidas pedía «cambia algunas por sinónimos»; (4) el plan le da a cada secundario «un color de ropa que el protagonista nunca usa», también a los compañeros de equipo.
- **Decisión:**
  1. Tapa (web y PDF con la misma regla, `coverTitleParts`): la puntuación de antes y de después del nombre («¡», «,», «!», el «'s» del inglés) va pegada al nombre; el nombre se busca como palabra entera («Lu» en «La luna de Lu»).
  2. La ropa de la lámina es para el dibujo: el texto no describe la ropa ni el aspecto del protagonista ni enumera prendas; un cambio de ropa se dice una vez y en pocas palabras, sin contar dónde deja la otra.
  3. Los gustos del pedido van (Sebas: «si los puse»), pero como parte de quién es el chico (un recuerdo, su cuarto, cómo habla), nunca como técnica que explica una jugada de otra cosa.
  4. Un objeto se llama siempre igual: nada de sinónimos rebuscados para no repetir («the sphere», «el esférico», «el cuero»); si se repite, pronombre o reescribir la frase.
  5. Compañeros de equipo o de uniforme escolar: el mismo equipo que el protagonista (camiseta, short y medias), el rival de otro color; se distinguen por pelo, piel, contextura y número.
  6. Controles deterministas nuevos en el texto (van a la reescritura de la revisión): página que nombra 3 prendas o accesorios distintos y sinónimos rebuscados de la lista. La revisión editorial también los saca.

## 386 — El libro impreso se muestra como objeto, «Muy pronto», sin venderlo (6 dic)

- **Fecha:** 2026-12-06. Sebas preguntó si sumar imágenes de libro físico en todo el sitio, con «próximamente», para que StoryNido se asocie a libros. La mesa completa (negocio, crecimiento y usuarios) dijo sí al objetivo y no a «en todos lados»: un rótulo en cada imagen ensucia la marca v4, confunde en el creador y el pago (DECISIONS 256) y vuelve a prometer lo que DECISIONS 297 sacó.
- **Decisión:**
  1. Una sola franja por página, `PrintSoon` (`components/home/print-soon.tsx`), en la home, Familias y Cómo funciona, y solo mientras el país no pueda pedir impresos: «Muy pronto, también en papel», el libro de tapa dura como composición de producto (`PrintedBookArt`, tapas del catálogo de muestra, sin foto de escena, DECISIONS 376), sin precio, sin fecha y sin reserva, y lo que hoy sí se recibe (el PDF, que se puede imprimir en casa). Nunca en el creador, el pago ni Celebraciones (100 % digital).
  2. «Avisame cuando salga»: solo el correo, `POST /v1/print-waitlist`, colección `printWaitlist` (un documento por correo, mismo tope diario por conexión que el contacto, sin mails). Se usa una sola vez, cuando el impreso salga en el país, y después se borra.
  3. Las tapas del hero de la home llevan el bloque de hojas (grosor) para leerse como libros y no como dibujos sueltos.
- **Pendiente:** cuando exista la muestra física (paso 4 de `IMPRESO-ACTIVACION.md`), fotos reales en vez de la composición; una línea en la política de privacidad sobre la lista de aviso (texto legal en Firestore); ver el conteo de la lista en el admin.
- **6 dic, más tarde:** Sebas eligió una foto realista para la franja en vez de la composición dibujada: tapa dura parada sobre una mesa de madera (`images/formatos/libro-impreso-muy-pronto.webp`, generada con IA desde la tapa «gol de campeón», sin chicos ni texto en la tapa, con «Imagen ilustrativa»). Las mismas fotos se pueden usar en redes solo como «Muy pronto, también en papel».

## 387 — La tapa usa la lámina del secundario, y el examen dibuja con las mismas láminas que el pedido (7 dic)

- **Problema**: en la medición del 30 nov (DECISIONS 361) la dentista de la tapa salía distinta a la de las páginas. La tapa no tiene escena del plan, así que nunca llevaba la lámina de la persona del elenco que más se repite, y su revisión no miraba a los secundarios. Además, `eval:pedidos` dibujaba todo solo con la lámina del protagonista: sin la del acompañante ni la del secundario que usa el pedido. El examen medía un proceso que los clientes no reciben.
- **Decisión**: si el libro tiene lámina del secundario, la tapa la lleva como referencia opcional («si aparece, igual a su lámina»), en la muestra y en el pedido. La revisión de la tapa recibe a los secundarios «solo si aparecen» (`coverSecondaryCheck`). `eval:pedidos` dibuja la lámina del acompañante y la del secundario (una vez por pedido, para los dos brazos) y las usa como el pedido: el acompañante en todas las imágenes, el secundario en la tapa y en sus escenas. El estimador suma hasta dos dibujos por pedido.
- **Límite**: el secundario sin lámina (los que aparecen en una sola escena) sigue dibujándose desde el texto.

## 388 — El admin cuenta el embudo del personaje gratis (7 dic)

- **Problema**: el personaje gratis sin cuenta salió el 3–4 dic, pero en el admin no había forma de saber cuántos se hacían ni si alguno terminaba en cuenta, muestra o compra. La revisión del lunes 7 dic no pudo medir la novedad de la semana.
- **Decisión**: cada gasto de IA del personaje gratis se anota con `free: true` en `aiUsage`. Calidad y canales suma tres tasas, con su numerador y denominador: personajes gratis que después entraron con su cuenta (por el registro `account.merge_anonymous`), los que empezaron una muestra y los que compraron. El denominador es la cantidad de personajes gratis hechos en el período. Sin datos de chicos: solo cuentas y totales.
- **Límite**: cuenta desde que esto llega a producción; los personajes gratis anteriores no tienen la marca.

## 389 — Personaje gratis: «antes y después» en lugar de cuatro tarjetas (7 dic)

- **Problema**: en la home, el bloque del personaje gratis eran cuatro tarjetas y tres estaban vacías (cajas grises, una silueta borrosa, el libro en gris). El visitante no veía cómo queda un personaje antes de subir la foto, el botón desactivado color durazno parecía roto y el título «Su libro empieza por su personaje» mezclaba «su» con tú/vos.
- **Decisión** (mesa diseño/UX, producto, marketing y usuario familia; Sebas eligió entre dos maquetas): pasos 1 y 2 en dos columnas. A la izquierda el título («El libro de tu peque empieza por su personaje»), una línea de tres pasos y el formulario; a la derecha un ejemplo fijo (foto → personaje → página del libro, rotulado «Así queda · ejemplo», chico inventado con IA). Mientras dibuja, la polaroid pasa a ser su foto y el personaje del ejemplo se tapa con «Dibujando a…»; el progreso va en la tarjeta del formulario. En el celular el ejemplo es una tira de tres imágenes arriba del formulario (≈850 px el bloque, antes ≈1.370). El botón siempre se ve activo: si falta el nombre, la foto o el permiso, lo dice y lleva ahí. La revelación (pasos 3 y 4) no cambia.
- **Límite**: el ejemplo es siempre Tomás; si se aprueba la vitrina de libros reales (DECISIONS 348), puede rotar.

## 390 — Compartir por WhatsApp desde la compu: copiamos la imagen, no la bajamos (7 dic)

- **Contexto:** Sebas, con WhatsApp Web abierto en la compu, tocó «WhatsApp» en su personaje gratis y el sitio le bajó la imagen en vez de dejarlo elegir dónde compartirla (DECISIONS 381 abría WhatsApp Web y bajaba el archivo para adjuntarlo con el clip). La invitación gratis de Celebraciones abría el menú del sistema de la Mac, que no trae WhatsApp Web, o bajaba el archivo.
- **Decisión:** en la compu (puntero que no es táctil), «WhatsApp» copia la imagen al portapapeles dentro del mismo clic y abre WhatsApp, que pide elegir el chat (con el mensaje y el enlace ya escritos en el personaje gratis); un aviso dice «pégala con ⌘V / Ctrl+V». Si el navegador no deja copiar imágenes, recién ahí se baja como antes; si bloquea la pestaña, el aviso trae el enlace para abrirla. Debajo, en el personaje gratis: «Copiar imagen», «Copiar enlace» y «Otras apps» (el menú del sistema, solo si el navegador puede pasarle archivos). En el celular sigue el menú del sistema con la imagen. La tarjeta se dibuja apenas aparece el personaje para que copiar sea inmediato. Código en `apps/web/src/lib/share-image.ts`.
- **Privacidad:** no se sube nada nuevo: la imagen se arma y se copia en el navegador. No hay página pública del personaje.

## 391 — Lo compartido gratis siempre trae un enlace medido, y un embudo semanal limpio (7 dic)

- **Problema**: la mesa del 7 dic («¿por qué no hay usuarios?») encontró que el personaje gratis y la invitación gratis de Celebraciones salían como imagen sola: la invitación no llevaba ningún enlace, en el celular WhatsApp a veces deja caer el texto que acompaña a la imagen, y la imagen bajada o reenviada solo decía «storynido.com» (sin medir). Además, el panel de visitas propio contaba el navegador de Sebas y de los hilos de Claude (GA4 ya lo filtra por IP; el panel no), y no había un número semanal limpio de visitas → personaje → cuenta → vista previa → compra.
- **Decisión (Sebas, 7 dic)**:
  - Enlaces medidos (`apps/web/src/lib/share-links.ts`): el mensaje del personaje y de la invitación lleva `utm_source=whatsapp&utm_medium=share&utm_campaign=personaje|invitacion-gratis` y en `utm_content` el canal (`whatsapp-web`, `menu`, `enlace`). La invitación gratis ahora manda mensaje con enlace (antes, solo la imagen). En el celular el mensaje también queda copiado por si WhatsApp no lo pega. La imagen lleva impresa una dirección corta (storynido.com/gratis, /free, /invitacion, /invite, /convite) que el proxy redirige al idioma de quien entra con `utm_source=imagen`.
  - Tráfico propio: un navegador queda marcado (`sn_internal` en localStorage) al entrar con una cuenta del panel o abriendo una vez `?interno=1` (`?interno=0` lo desmarca). Sus vistas van a un contador aparte (`internal` en `trafficDaily`) y cada sesión, también la anónima del personaje gratis, se anota en `internalUids` (`POST /v1/me/internal`). Sin IP ni identificadores nuevos.
  - Embudo semanal (`GET /v1/admin/funnel/weekly`, Admin → Marketing → Embudo semanal): por semana lunes–domingo UTC, personas distintas en cada paso (la sesión anónima y la cuenta en la que entró son la misma persona), sin tráfico propio, cuentas admin/superadmin, robots ni pedidos simulados; con las visitas que llegaron por lo compartido y lo que quedó afuera.
- **Límite**: lo propio se separa desde que llega a cada ambiente; las semanas anteriores incluyen a Sebas y Claude. Un celular donde Sebas no entra con su cuenta del panel necesita abrir `?interno=1` una vez.

## 392 — storynido.com/tiktok: la dirección que se dice en los videos (8 dic)

- **Problema**: TikTok (@storynido.redes, 0 seguidores) no deja links en videos ni comentarios, y la bio con link pide seguidores. La única forma de traer gente es que escriba la dirección. Si los videos dijeran storynido.com/gratis, esas visitas se contarían como «imagen compartida» (DECISIONS 391) y no sabríamos si TikTok trae gente.
- **Decisión (Sebas, 8 dic)**: `storynido.com/tiktok` redirige, como las direcciones cortas, al personaje gratis en el idioma de quien entra, con `utm_source=tiktok&utm_medium=video&utm_campaign=personaje`. Se dice y se ve al final de cada video, en la bio y en un comentario fijado. Código: `CHANNEL_LINKS` y `shortLinkMatch` en `apps/web/src/lib/share-links.ts`.
- **Límite**: solo cuenta a quien escribe la dirección; si TikTok habilita el link en la bio, ese link lleva `utm_medium=bio`.

## 393 — En la portada, «Nuestra propuesta» antes que el personaje gratis, con Profesionales primero (9 dic)

- **Decisión (Sebas, 9 dic)**: tras el estudio de competencia (la mesa propone entrar por Profesionales y Celebraciones; Familias llega por esas puertas), la sección «Nuestra propuesta» («¿Para quién es?») va justo bajo el hero y antes del personaje gratis, y sus tarjetas van en orden Profesionales, Celebraciones, Familias. Reemplaza el orden del 6 dic (personaje gratis bajo el hero).
- **Riesgo que miramos**: en el celular el personaje gratis baja unos 750 px (empieza a ~1.730 px). El link «Empezá por su personaje, gratis» del hero sigue bajando directo a `#personaje-gratis`, y las direcciones cortas (/gratis, /tiktok) llevan a la página propia del personaje gratis, así que quien viene de redes por ese gancho no lo pierde. Medir en el Embudo semanal si caen los personajes iniciados desde la portada.
- Código: `apps/web/src/app/[locale]/page.tsx` y `apps/web/src/components/landing/audience-selector.tsx`.

## 394 — Visitas y campañas: ver un solo día (12 dic)

- **Problema**: con 1 visita real por día, Sebas quería saber qué páginas vio esa persona y de dónde era, pero el panel solo sumaba 7, 30 o 90 días.
- **Decisión (Sebas, 12 dic)**: Admin → Marketing → Visitas y campañas tiene «Hoy», «Ayer», un selector de fecha y las barras de «Visitas por día» se pueden clicar para ver ese día solo. Las tablas (páginas, fuentes, campañas, país, dispositivo, idioma, embudo) salen del mismo documento diario `trafficDaily/{AAAA-MM-DD}`, así que mantienen los mismos filtros: robots y tráfico propio (`?interno=1`, cuentas del panel) quedan afuera, contados aparte. API: `GET /v1/admin/traffic?day=AAAA-MM-DD`.
- **Límites**: el día es UTC (de 21:00 a 21:00 en Argentina y Uruguay). Los contadores son por día, no por persona: con varias visitas en el mismo día no se puede saber qué páginas vio cada una (a propósito, sin cookies ni identificadores).

## 395 — Recorrido de cada visita de un día (12 dic)

- **Pedido (Sebas, 12 dic)**: además de los totales del día, ver cada visita: a qué hora llegó (hora de Argentina), de qué país, con qué dispositivo, de dónde vino y qué páginas vio en orden.
- **Cómo**: la web guarda en `sessionStorage` un número al azar de la pestaña (`sn_visit`). Se pierde al cerrar la pestaña, no es cookie, no viaja a otros sitios y no une visitas de pestañas o días distintos; tras 30 minutos quieta, empieza otra visita. La API anota cada vista en `trafficVisits/{visita}` (hora, país, dispositivo, idioma, origen, campaña y pasos; los pasos del embudo solo con consentimiento). Robots y tráfico propio no se anotan, igual que en los contadores. Sin IP, sin cuenta, sin navegador.
- **Cuánto se guarda**: 60 días (`expiresAt` con TTL de Firestore, `google_firestore_field.traffic_visits_ttl`; el TTL se activa con el próximo `terraform apply` de cada entorno).
- **Dónde se ve**: Admin → Marketing → Visitas y campañas, al elegir un día (DECISIONS 394). `GET /v1/admin/traffic/visits?day=AAAA-MM-DD`.
- **Pendiente**: el texto de privacidad («Medición de visitas») dice «sin identificadores»; conviene sumar una línea sobre este número temporal de la pestaña cuando lo revise el abogado.

## 396 — «Así se hace cada cuento a medida» con Sofía, y cada foto con su propio libro (13 dic)

- **Pedido (Sebas, 13 dic)**: el bloque de los 3 pasos de las plantillas de Profesionales tenía que verse más real (foto del niño → personaje → su libro), parecido a la página y simple. La mesa (diseño/UX, usuario profesional, legales) pasó por 6 maquetas; Sebas eligió la más simple, con una nena («se sienten más identificadas las profesionales»).
- **Bloque** (`MadeToMeasure`, `components/professionals/personas.tsx`): panel lavanda, 3 imágenes del mismo tamaño unidas por flechas: la tapa de «Mi visita al dentista» (la historia del ejemplo, siempre la misma), la foto de Sofía con su personaje y la tapa de «Sofía y su visita al dentista». Una línea por paso, la privacidad en una sola frase (alias, sin datos clínicos, permiso de la familia, fotos borradas a los 30 días) y «Ejemplo con Sofía, una nena inventada». Va en las plantillas, en cada perfil y como «Cómo funciona» de /profesionales (reemplaza los pasos «Crea tu cuenta / Elige una colección / Personaliza»).
- **Sofía** es inventada: la foto y el dibujo de Familias (`heroes/familias-foto.webp`, `heroes/familias-pagina.webp`) y una tapa generada con esa referencia (`images/profesionales/sofia-dentista.webp`, gemini-3-pro-image, dentista mujer, sin contacto, sin texto en la imagen). Nunca fotos ni libros reales.
- **Regla nueva: la foto del chico va con su propio libro.** Revisión del sitio: el hero decía «Mateo y el cohete de cartón» con Tomás en la tapa y su foto al lado (ahora «Tomás y…»); en «¿Para quién es?» la foto de Tomás iba con un libro de otro chico (Familias, sacado) y la de Sofía con tres tapas de otros (Profesionales, ahora su libro del dentista); en Celebraciones el kit de Tomás mostraba mini cuentos de otros chicos (hero y paso 2, ahora tapas de Tomás). Los abanicos de catálogo («elige la historia») pueden tener chicos distintos porque no van junto a una foto.

## 397 — Personaje gratis: al volver, la página arranca de cero (13 dic)

- **Antes:** el personaje gratis quedaba guardado en el navegador (`localStorage` `storynido.freeCharacter` + la sesión anónima) y cada visita lo volvía a mostrar en el paso 3, sin vencimiento. Sebas: «no se resetea de ninguna forma».
- **Ahora:** al recargar o volver, la página muestra el formulario vacío (paso 1). Si dibujó uno hace menos de 24 h (lo que dura la foto), abajo aparece una línea chica «Ya dibujaste a Ignacio. Verlo otra vez» que lo vuelve a mostrar. Pasadas las 24 h se olvida solo; lo guardado antes de este cambio (sin fecha) se olvida al entrar.
- Si empieza otro sin cuenta, se cierra la sesión anónima del anterior (el tope es un dibujo por sesión; el tope por IP por día sigue igual). «Hacer otro personaje» (#308) queda igual.

## 398 — «Nuestra propuesta»: libros con título, qué se lleva y orden Profesionales, Familias, Celebraciones (14 dic)

- **Antes:** las tapas de muestra se veían sin título (la franja de arriba viene vacía) y se leían como escenas: Profesionales parecía un dibujo del dentista y Familias era una página en una tablet. El subtítulo («Una misma magia, tres formas de usarla») no decía qué hace el producto y cada tarjeta terminaba en una flecha suelta.
- **Ahora (Sebas eligió la opción A de la mesa, 14 dic):** cada tarjeta muestra la foto del chico, una flecha y SU libro con título (Sofía y su visita al dentista; Tomás y el cohete de cartón; El cumple de Tomás + la invitación), siguiendo DECISIONS 396. Subtítulo «Su foto se convierte en su propio libro. Elige para qué lo quieres.» Cada una suma una línea de qué se lleva (historias por objetivo; vista previa gratis y ebook al instante; invitación gratis antes de pagar) y un link con texto.
- **Orden:** Profesionales, Familias, Celebraciones (Sebas, 14 dic). Reemplaza el orden de las tarjetas de DECISIONS 393; el lugar del bloque en la portada no cambia.
- Maquetas y mesa: `auditorias/nuestra-propuesta-2026-12-13/` en los archivos del proyecto.

## 399 — Los cuentos con objetivo terminan con el logro, no con el estribillo (14 dic)

- **Problema**: en la medición del 7 dic (dentista, mesa 4/5) y en la ronda 3, la última página repetía el estribillo y el libro se quedaba sin cierre. La mesa pedía terminar con lo que el chico logró («¡Lo lograste, Gael!»).
- **Decisión**: en los cuentos con objetivo, la última página celebra el logro con una frase propia y concreta. Si hay estribillo, puede sonar en esa página, pero la última frase es el logro. Sale de la revisión semanal del loop de mejora (14 dic).
- **Límite**: solo cambia la regla del redactor; se mide en la próxima corrida del examen, sin gasto extra ahora.

## 400 — Serie «Las travesuras de Tomás y Sofía»: cuentos cortos gratis en el blog (14 dic)

- **Por qué:** el estudio de mercado del 14 dic dice que falta tráfico, no producto. La mesa eligió las travesuras («macanas») con enseñanza como ángulo orgánico: se comparten, se buscan («cuentos cortos divertidos», «cuento corto de Navidad/Reyes») y llevan a «El día que…». Sebas aprobó el plan el 14 dic.
- **Qué:** 3 cuentos completos (pared, arbolito con medias, lechuga para los camellos) y una página de la serie en `/es/blog/`. Cada uno de 600 palabras o más, con preguntas para charlar y el botón «Empezar gratis». Solo en español: sin versiones en otros idiomas con el slug en español (ver la indexación de nov/dic).
- **Palabra:** el nombre público es «travesuras» (en México «macana» es un garrote); «macana» queda para los textos de Argentina y Uruguay en redes.
- **Reglas:** reír con el chico, nunca de él; ningún peligro como chiste; adultos sin gritos ni vergüenza; la enseñanza se ve en la historia; solo el elenco inventado.
- **Tapas:** tipográficas con la paleta de la marca y formas simples, sin IA, hasta tener las ilustraciones del elenco (pendiente del OK de gasto de Sebas).
- Plan de la mesa: Claude Doc «Macanas con enseñanza: plan de redes y tráfico»; carpeta `redes/travesuras-2026-12/` en los archivos del proyecto.

## 401 — Tono del cuento: «Como viene el cuento», más divertido, más tierno, más aventura o tranquilo para dormir (14 dic)

- **Pedido de Sebas (14 dic):** sumar un tono al formulario («divertidos, macana, serio, aprendizaje, otros»). La mesa: «aprendizaje» ya es el paso Enseñanza; «macana» es un tipo de cuento («El día que…», la travesura real es toda la historia), no un tono; «serio» no se elige para un regalo.
- **Qué:** `book.storyTone` (`STORY_TONES`: `story` por defecto, `funny`, `tender`, `adventure`, `calm`). En Familias es una fila de botones arriba del paso «Recuerdos», no un paso nuevo. El tono cambia cómo se cuenta; la idea de la historia, la enseñanza y las reglas fijas no cambian (`toneSection` en el prompt del planificador y del redactor).
- **Qué historias lo aceptan (`storyTonesFor`):** duelo, tristeza, dormir, calma y regulación solo `story`, `tender` y `calm`; bebés sin `adventure`; Profesionales nunca elige tono (sus cuentos tienen que ser claros y literales). Si el tono guardado no corresponde, el libro usa el de la historia (`effectiveStoryTone`).
- **Celebraciones:** no suma pregunta; el cuento sigue el tono que ya se elige para la invitación (dulce → tierno, aventurero → aventura; divertido deja el texto de siempre).
- **«Tranquilo, para dormir»** activa las reglas del cuento para dormir (`bedtime`).
- **Humor:** el de la serie de travesuras (DECISIONS 400): con el protagonista, nunca de él; ningún peligro ni lastimadura como chiste.
- **Pendiente:** el juez del pedido todavía no controla el tono. Antes de producción se mide con 2 cuentos (cerca de US$1,50, con OK de Sebas).

## 402 — «El día que…»: «La gran travesura de [Nombre]», la travesura real es toda la historia (14 dic)

- **Idea de Sebas (14 dic):** la familia cuenta una travesura real («el día que Pepe hizo…») y se escribe un cuento entero alrededor. Hasta ahora el «momento especial» de «Recuerdos» solo sumaba una escena.
- **Qué:** historia de catálogo `la-gran-travesura-de-nombre` (3 a 8 años, Familias, colección «Nuestros recuerdos») con la etiqueta `travesura` (`isMischiefStory`). Con esa etiqueta:
  - En «Recuerdos» el momento pasa a ser obligatorio y se pregunta «¿Qué travesura hizo?» («¿Qué macana se mandó?» con voseo); no hay «Saltar este paso».
  - El prompt (`anecdoteSection`) cuenta la travesura completa y donde pasó de verdad: la buena razón, el lío, la familia tranquila, el arreglo juntos y un final gracioso. Mismas reglas que DECISIONS 400; si la travesura real tuvo un peligro, no se cuenta como chiste.
  - La muestra no arranca sin la travesura (error 422 antes de gastar IA).
  - Tonos: el de la historia (divertido), más tierno o para dormir.
- **Portada:** generada el 14 dic con el OK de gasto de Sebas (`generate-brand-images.ts`, Sofi en el pasillo con el sol pintado, US$ 0,07); la historia ya se siembra (DECISIONS 405). En el filtro «Elige la aventura» va en «Momentos» (etiqueta `travesura`).

## 403 — Carta de los Reyes gratis con el personaje (storynido.com/reyes) (14 dic)

- **Por qué:** el estudio de mercado del 14 dic eligió la carta de los Reyes para la temporada (Sebas, 14 dic). Primero la versión gratis, porque trae gente: como el personaje gratis (DECISIONS 379), se comparte por WhatsApp con la franja de StoryNido.
- **Qué:** en el resultado del personaje gratis, del 1 de diciembre al 6 de enero (o si se entra por `storynido.com/reyes`, `/three-kings`, `/reis`), se elige «Su personaje» o «Carta de los Reyes». La carta (1080×1350, `reyes-card.ts`) lleva su dibujo en un marco dorado, «Para {nombre}:», uno de 3 mensajes y la firma de Melchor, Gaspar y Baltasar. Se arma en el navegador: sin IA, sin servidor y sin la foto.
- **Mensajes cerrados:** la familia elige entre 3 textos, sin texto libre, así no hay nada que moderar.
- **Medición:** campaña `carta-reyes` (`utm_source=imagen` con la dirección impresa, `whatsapp` con el mensaje), contada en el embudo semanal como lo compartido.
- **Pendiente:** la versión paga (carta limpia para imprimir + mini cuento, US$4,99) necesita un producto que no sea un libro en el checkout; se propone aparte.

## 404 — Pack consultorio: 10 cuentos en PDF por US$ 99 (14 dic)

- **Por qué:** el estudio de mercado del 14 dic propuso un pack para profesionales, y Sebas aprobó el de 10 cuentos por US$ 99 (14 dic) aunque cada cuento (US$ 9,90) quede debajo del piso de 13,99 por ebook (DECISIONS 246). Es la única excepción al piso.
- **Qué:** `PACK_OFFERS` (`consultorio-10`: 10 cuentos, US$ 99, vence a los 365 días, devolución completa en 14 días si no se usó ninguno). La colección `packs/{id}` guarda el saldo; solo la API la lee y la escribe.
- **Compra:** página `/pack-consultorio` (`/practice-pack`, `/pacote-consultorio`) con el mismo PayPal embebido que un pedido. La referencia del cobro es `pack_<id>`: el webhook y la confirmación en la página activan el pack si el monto coincide (si no, alerta al admin y no se activa).
- **Uso:** en el checkout de un cuento en PDF (Familias o Profesionales; no el kit de Celebraciones, ni impresos, ni otra copia) aparece «Usar 1 cuento de mi pack», marcado por defecto. El pedido queda en cero, con el libro descontado (`withPack`, motivo `pack`), sin cupón, y se confirma sin pasar por el cobrador (proveedor `pack`). El cuento se descuenta en la misma transacción que crea el pedido, del pack que vence antes.
- **Devoluciones:** reembolsar desde el admin un pedido pagado con el pack devuelve el cuento al pack (auditado como `pack.release`). Un reembolso del pack en PayPal lo deja sin saldo; si ya se habían usado cuentos, avisa al admin.
- **Números:** en el margen por producto y en el detalle del pedido, el ingreso de un cuento del pack es US$ 9,90 y la comisión, la parte que le toca del cobro del pack. Los packs aparecen en «Cobros PayPal» como `pack_<id>`.
- **Profesionales:** el bloque de precios suma el pack con un botón a la página, y el checkout de una cuenta profesional sin pack lo menciona en una línea.

## 405 — «Hojeá las primeras páginas» en la ficha de cada cuento (14 dic)

- **Por qué:** Sebas (14 dic): «para los cuentos que tenemos armados, no convendría poner un visor de vista previa?». El visor de libros completos de la mesa (DECISIONS 348) nunca se abrió: pide 3 libros enteros aprobados y en producción hay 0. Las corridas de la mesa dibujan la tapa y de 3 a 5 páginas, y varias pasaron (4/5, «lo compraría»).
- **Qué:** un libro de ejemplo puede ser `kind: 'preview'`: la tapa y las primeras páginas dibujadas, con `totalPages` del cuento entero. Pasa por las mismas reglas (golden set o elenco de la marca, nota 4 o más, comprador «compra», sin fallas duras) y Sebas lo aprueba en el admin (Contenido → Ejemplos de la mesa, rótulo «Primeras páginas»). No cuenta para abrir «Así queda un libro real».
- **Web:** la ficha del cuento muestra «Hojeá las primeras páginas» apenas hay uno aprobado (botón «Hojear el cuento» bajo la tapa): el mismo visor de la muestra, rótulo «Ejemplo», las páginas tal cual salieron y al final una página bloqueada con cuántas faltan y el botón para crear el de tu hijo. Hasta 3 ejemplos por cuento (`PREVIEW_MAX_PER_STORY`), con botones por protagonista. Si el cuento se arma con una anécdota (la travesura, DECISIONS 402), se muestra lo que contó la familia.
- **Cómo se hacen:** `eval:pedidos --set primeras --only <caso>` dibuja con el chico del elenco de la tapa del catálogo (`PREVIEW_STORIES`, estilo gouache editorial, `PREVIEW_PAGES` = 4) y `showcase:import <corrida> --primeras-paginas --yes` los sube «por aprobar». Las corridas ya hechas del golden set también se suben así, sin gastar IA. Solo en español por ahora (el texto va armado en la imagen).
- **Primeros:** Sebas eligió «La gran travesura, con 2 ejemplos» (14 dic): Tomás y el arbolito de medias, y Sofi y el sol en la pared, las travesuras de la serie de redes (DECISIONS 400). Cada cuento nuevo se dibuja con su OK de gasto (~US$ 1 por cuento).
- **Primera prueba (14 dic, US$ 1,81):** los dos ejemplos de «La gran travesura» sacaron 2/5 en la mesa y no se subieron. Tomás: la tapa mostró una llave en la chimenea en vez del arbolito con medias, y en dos páginas aparecía descalzo. Sofi: en la página 4 se subía sola a una escalera. Arreglos:
  - `eval:pedidos` no pasaba `anecdote`, así que no medía el mismo cuento que el pedido real. Ahora lo pasa, igual que la tapa con su ropa y sus objetos.
  - `coverScene` recibe la travesura que contó la familia y la tapa la muestra, en la muestra y en el redibujo de la tapa.
  - La regla de seguridad del cuento nombra las escaleras y los bancos altos. La de la anécdota prohíbe agregar peligros que la familia no contó.
  - El elenco de marca lleva calzado en su ficha.

## 406 — La ficha con ejemplo: un solo libro para hojear y la columna derecha liviana (14 dic)

- **Por qué:** Sebas vio «Hojeá las primeras páginas» en producción (14 dic): «no me gusta cómo se ve», «mucha info a la derecha», «no sé qué es cada cosa». La mesa (diseño, producto, familia, ventas) encontró dos tapas distintas a la vez (la del catálogo y la del ejemplo), unos diez bloques apilados a la derecha con el visor apretado en el medio, un «Fragmento de muestra» con otro texto, el botón «Hojear el cuento» que solo bajaba, el contador «Página 1 · 2 de 6», páginas de distinto tamaño (las flechas saltaban) y la página bloqueada armada como doble, con media hoja en blanco.
- **Qué:** con un ejemplo aprobado, el libro para hojear (`ExampleBook`) va en el lugar de la tapa del catálogo, grande y fijo en la compu (en el celular, primero). Todas las pantallas tienen la misma forma 3:4, se apilan cargadas y se ve la actual: tapa, páginas, y al final el candado de las que faltan o el fin si el ejemplo está completo, siempre con el botón de crear. Puntos y «Página 2 de 10» debajo; «Ver en grande» (o tocar la página) abre la pantalla completa, con flechas del teclado y Esc. El rótulo «Ejemplo» va una vez, en la esquina. Abajo, quién es el protagonista (inventado, sin retoques) y, si el cuento sale de una anécdota, «Así se pidió este cuento» (antes «Lo que contó la familia», que sonaba a testimonio real).
- **Derecha:** título, texto, botón y enseñanzas. Las extensiones, los formatos y el aviso de envío pasan a un bloque plegado «Extensiones y formato» con el resumen a la vista («De 12 a 32 páginas · Ebook (PDF)»), en todas las fichas salvo Celebraciones. Con ejemplo no se muestran el «Fragmento de muestra» ni «Así queda un libro real».
- **Libros completos:** Sebas pidió dibujar completos los 5 ejemplos aprobados (Sofi, Gael en el dentista, Martina en el cumpleaños, Simón y Bruno en la aventura espacial; ~US$ 9). Cuando un ejemplo tiene todas sus páginas, el visor termina en «Así termina el cuento» en lugar del candado. Pasaron Estribillo (Simón) y Cumpleaños (Martina), 4/5; se subieron como libros completos, así que `/v1/catalog/previews` devuelve también los libros completos aprobados de cada cuento (`storyExamples`): se hojean enteros en la ficha apenas se aprueban, y si el mismo chico tiene primeras páginas y libro completo, queda el completo. Siguen contando para abrir «Así queda un libro real» (3). Después del pase (v1.0.62), el rótulo «Ejemplo» bajó al renglón de la página (en el celular tapaba una letra del título de la tapa), y la descripción de «La gran travesura» dejó el «Nos cuentas» por una frase sin tú ni vos (el catálogo no pasa por el voseo de AR/UY).

## 407 — Libros largos: pijama solo en la cama, objetos sin letras, la gente justa y más reparaciones (14 dic)

- **Por qué:** Sebas (14 dic): «¿por qué hoy seguimos con puntajes tan bajos?» y «¿habría que fortalecer los prompts?». Los 5 ejemplos dibujados enteros (10 páginas) sacaron 1/5 (Sofi), 3/5 (Mascota, Dentista) y 4/5 (Estribillo, Cumpleaños). Siempre por continuidad a lo largo del libro: ropa que cambia, una persona que nadie pidió, objetos que cambian de forma y letras en una caja de crayones. Con 4 páginas no se veía.
- **Sofi entera (US$ 1,68):** el plan la puso en pijama en 7 de 10 páginas de un domingo a la mañana por la casa y en vestido en la 8. El dibujo sigue la lámina (el vestido), la revisión pedía la pijama del plan y reprobó la tapa y 4 páginas aun después de redibujarlas. Un redibujo sumó un adulto con suéter amarillo y otro, letras en la caja de crayones. Alcanzaba para redibujar una vez 4 de las 11 imágenes.
- **Qué:**
  - **Pijama solo en la cama** (`sleepwearOnlyInBed`, después de `fillOutfitGaps`): una escena con ropa de dormir que no pasa en la cama ni a la hora de dormir (acostarse, dormir, despertarse en la cama, una pijamada) vuelve a la ropa de la lámina. La frase de la pijama sale del objetivo, de lo que tiene que verse y de los hechos de continuidad. El planificador lo dice también: de día por la casa, la ropa de siempre, y conviene la de siempre porque el dibujo copia la lámina.
  - **El texto y la ropa:** cada página del plan con ropa especial va marcada «ropa: …» para el escritor, y el texto nombra otra ropa (pijama, malla, abrigo, disfraz) solo en esas páginas.
  - **Objetos sin letras desde el primer dibujo:** los objetos de la biblia visual que suelen llevar letras (cajas, libros, carteles, crayones, frascos, mapas, cartas) van con «superficies lisas, sin letras, números ni logos». Antes eso aparecía recién en el tercer intento (DECISIONS 323).
  - **La gente justa:** cada página del plan pide dibujar solo a las personas que nombra la escena; ningún otro adulto o chico a la vista, ni en una puerta. En un lugar lleno de gente (escuela, plaza, fiesta), el resto chico, lejos y sin detalle.
  - **Más reparaciones:** `repairShare` pasa de 0,3 a 0,5. En 10 páginas son 6 redibujos en vez de 4, dentro del tope de US$ 1,50 por libro. Todo pedido pagado se sigue entregando (DECISIONS 384).
- **Pendiente con OK de gasto:** dibujar cada página con la anterior (o la tapa) como segunda referencia, para que los objetos y los personajes secundarios no cambien (el extraterrestre con 3 ojos y después 2, el cohete, el autito que desaparece). Se mide con libros de 10 páginas, no de 4.

## 408 — Fichas de cuentos con texto propio para Google (22 dic)

- **Por qué:** en Search Console, del 23 nov al 7 dic hubo 300 impresiones (las de «cuentos con foto» en /es/familias, en la posición ~91) y las fichas aparecían en las posiciones 5–9 por su propio título. Desde el 8 dic, todas las páginas cayeron a la vez: 23 impresiones y 0 clics en 14 días. No hay acción manual, el sitemap está bien, el 99 % del rastreo da 200 y entre el 6 y el 8 dic no hubo cambios de SEO. Lo más probable: un dominio nuevo con ~300 páginas finas (cada ficha, ~170 palabras, en ES/EN/PT) que Google probó y después bajó.
- **Qué:** cada ficha (menos Celebraciones, que vende el kit) suma abajo `StoryAbout`: «Sobre este cuento» (edad, foto → personaje, cómo se hace, PDF), enlace al personaje gratis, «Qué puede aprender» con las enseñanzas sugeridas o de su edad (nombre y frase, no solo chips), preguntas frecuentes con `FAQPage` en JSON-LD (edad, páginas, imprimir, foto, regalo) y hasta 4 cuentos parecidos de Familias (etiquetas en común y edad que se cruza) como enlaces internos. Todo sale de datos que la historia ya tiene: nada inventado por cuento. Los textos de la foto y del PDF repiten los ya aprobados en la home y el personaje gratis. Voseo cargado a mano en `es-voseo.json` (el generador está desfasado y pisa textos).
- **Búsquedas clave:** artículo «Carta de los Reyes Magos personalizada para tu hijo, gratis» (blog ES, para México hasta el 6 ene) que lleva a `/es/personaje-gratis?carta=reyes`, con los tres mensajes reales de la carta. Familias usaba el mismo kicker, título y bajada que la home (casi duplicadas): ahora su kicker dice «Cuentos personalizados con foto para niños» (EN/PT igual), la búsqueda por la que aparecía. Medir en Search Console el 5 ene.

## 409 — El revisor mira el cuerpo entero, no solo manos y caras (27 dic)

- **Contexto:** en el carrusel «Simón, de la foto al cuento» (27 dic) salió publicada la página 5 con Simón gateando al borde del cráter y el cuerpo roto: torso retorcido, piernas que no encajaban y un brazo que salía del pecho. La revisión de página la dio por buena después del redibujo: pedía «anatomía improbable (manos, extremidades, caras)» y la moderación solo rechazaba caras o manos deformes. Sebas: «mirá el cuerpo… agregalo a reglas».
- **Decisión:** la revisión de página sigue cada figura de la cabeza a los pies, sobre todo en poses de gatear, arrodillarse, estar acostado, agacharse o estirarse, y pide redibujo si el cuerpo no encaja (torso retorcido, caderas o piernas que no salen del torso, un brazo que sale del pecho, un brazo o una pierna de más o de menos, rodillas al revés). La moderación de la imagen también lo rechaza como «deformed». Código en `packages/providers/src/gcp/vertex.ts`.
- **Redes:** antes de publicar un carrusel, mirar el cuerpo de cada personaje en cada página, no solo la cara y la ropa.

## 410 — Las páginas armadas con la letra del PDF (27 dic)

- **Por qué:** en el carrusel de Simón (27 dic), Sebas preguntó por la letra. Las páginas armadas (las que miran los jueces, los ejemplos de la web y las piezas de redes) pedían «Quicksand, Arial» en un SVG, y como ni el worker ni la Mac tienen Quicksand instalada, salían en Arial. El PDF que recibe el cliente sí usa Quicksand Bold de 0 a 6 años (DECISIONS 359). Mostrábamos una letra que no se vende. Sebas eligió «Quicksand, como el PDF».
- **Qué:** `composePage` dibuja el texto con el archivo de la fuente del cuento (Quicksand Bold, Andika o Fraunces, según `storyTypography`) mediante el texto de sharp (`fontfile`), no con la letra que tenga la máquina. Los archivos TTF (OFL) están en `packages/providers/fonts/`, y el worker los copia a `/app/fonts`. Si un archivo falta, se arma con el SVG de siempre. Las piezas de redes muestran las páginas con la letra del PDF.

## 411 — El hero de la home es una foto de sus libros impresos (31 dic)

- **Por qué:** Sebas quería que el hero de la home se entienda como libro físico y que muestre, además del chico, a su personaje, en más de un libro, con una línea que diga que el PDF está disponible. Las tres tapas sueltas en abanico (DECISIONS 374) se leían como dibujos, y dos eran de otros chicos al lado de la foto de Tomás.
- **Qué:** `HeroBooks` (components/home/hero-photo.tsx) reemplaza a `HeroCovers`: una foto realista (`images/heroes/libros-personaje.webp`, gemini-3-pro-image, US$1,35 por 5 llamadas) de un estante con la polaroid de Tomás, su personaje recortado, tres tapas duras de Tomás y una tablet con otro de sus cuentos. Todo es del elenco de muestra, con su rótulo «Imagen ilustrativa», y respeta DECISIONS 396 (la foto va con sus propios libros). Debajo, «PDF · Su cuento en PDF, al instante» y «Libro impreso, muy pronto» (o «También impreso en tapa dura» si `canOrderPrinted`). Sebas eligió la maqueta C y después la foto «estante A» de cuatro.
- **Maquetas y fotos:** carpeta del proyecto `auditorias/personaje-libro-fisico-2026-12-31/`. El script es `.fotos-mockups/gen_hero.py` en la Mac.
