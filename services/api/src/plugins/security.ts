import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import type { FastifyInstance } from 'fastify';

import { AppError } from '../errors';

export async function registerSecurity(app: FastifyInstance): Promise<void> {
  const { config } = app.deps;

  await app.register(helmet, {
    // La API solo devuelve JSON y archivos; Swagger UI necesita CSP relajada en desarrollo.
    contentSecurityPolicy: config.devToolsEnabled ? false : undefined,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });

  await app.register(cors, {
    origin: config.corsOrigins,
    credentials: false,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['authorization', 'content-type', 'x-firebase-appcheck'],
    maxAge: 600,
  });

  // Por usuario si hay sesión, si no por IP. Corre después de autenticar.
  // En Cloud Run el contador es por instancia (suficiente como freno; ver DECISIONS).
  // Las lecturas públicas del catálogo las hace sobre todo el servidor de la web (una sola IP de
  // salida): llevan su propio cupo, más amplio, para que una ráfaga de buscadores no deje la web
  // en 500 por «Demasiadas solicitudes».
  await app.register(rateLimit, {
    global: true,
    hook: 'preHandler',
    max: (request) =>
      isPublicRead(request.method, request.url)
        ? config.rateLimitPerMinute * PUBLIC_READ_FACTOR
        : config.rateLimitPerMinute,
    timeWindow: '1 minute',
    keyGenerator: (request) => {
      if (isPublicRead(request.method, request.url)) return `read:${request.ip}`;
      return request.user ? `uid:${request.user.uid}` : `ip:${request.ip}`;
    },
    errorResponseBuilder: () =>
      new AppError(429, 'rate_limited', 'Demasiadas solicitudes. Prueba de nuevo en un momento.'),
  });
}

/** Cuántas veces el cupo normal tienen las lecturas públicas del catálogo. */
export const PUBLIC_READ_FACTOR = 20;

const PUBLIC_READ = /^\/v1\/(catalog\/|content\/|site-config(\?|$))/;

/** Lecturas públicas y cacheables que la web pide al renderizar páginas. */
export function isPublicRead(method: string, url: string): boolean {
  return method === 'GET' && PUBLIC_READ.test(url);
}
