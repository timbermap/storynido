import { apiRoutes } from '@storynido/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { z } from 'zod';

import { addRoute } from '../plugins/route';
import type { PreviewService } from '../preview/service';

type Routes = typeof apiRoutes;
type BodyOf<K extends keyof Routes> = Routes[K] extends { body: infer B extends z.ZodType }
  ? z.output<B>
  : never;
type ParamsOf<K extends keyof Routes> = Routes[K] extends { params: infer P extends z.ZodType }
  ? z.output<P>
  : never;

function uid(request: FastifyRequest): string {
  // requireAccess('user') garantiza la sesión.
  if (!request.user) throw new Error('Ruta protegida sin usuario');
  return request.user.uid;
}

export function registerPreviewRoutes(app: FastifyInstance, previews: PreviewService): void {
  // Generar gasta IA: App Check obligatorio (en producción) además de las cuotas.
  addRoute(app, apiRoutes.generatePreview, { appCheck: true }, async (request) =>
    previews.generate(
      uid(request),
      (request.params as ParamsOf<'generatePreview'>).bookId,
      request.ip,
      request.user?.anonymous ?? true,
    ),
  );

  // Cuánto suele tardar cada generación (público: es un promedio, sin datos de nadie).
  addRoute(app, apiRoutes.generationTimes, {}, async (_request, reply) => {
    void reply.header('cache-control', 'public, max-age=300');
    return { times: await previews.timings.times() };
  });

  addRoute(app, apiRoutes.bookPreview, {}, async (request) =>
    previews.get(uid(request), (request.params as ParamsOf<'bookPreview'>).bookId),
  );

  addRoute(app, apiRoutes.updatePreviewPage, { appCheck: true }, async (request) => {
    const params = request.params as ParamsOf<'updatePreviewPage'>;
    return previews.updatePageText(
      uid(request),
      params.bookId,
      params.index,
      (request.body as BodyOf<'updatePreviewPage'>).text,
    );
  });

  addRoute(app, apiRoutes.deleteDraft, {}, async (request) =>
    previews.deleteDraft(uid(request), (request.params as ParamsOf<'deleteDraft'>).bookId),
  );

  addRoute(app, apiRoutes.previewFeedback, { appCheck: true }, async (request) =>
    previews.feedback(
      uid(request),
      (request.params as ParamsOf<'previewFeedback'>).bookId,
      (request.body as BodyOf<'previewFeedback'>).reasons,
    ),
  );

  addRoute(app, apiRoutes.approveCharacter, { appCheck: true }, async (request) =>
    previews.approveCharacter(
      uid(request),
      (request.params as ParamsOf<'approveCharacter'>).bookId,
      request.user?.anonymous ?? true,
    ),
  );

  addRoute(app, apiRoutes.updateCharacter, { appCheck: true }, async (request) => {
    const body = request.body as BodyOf<'updateCharacter'>;
    return previews.updateCharacter(
      uid(request),
      (request.params as ParamsOf<'updateCharacter'>).bookId,
      body.traits,
      body.mustKeep,
      body.note,
    );
  });

  // Dibujo del personaje en su perfil (sin cuento).
  addRoute(app, apiRoutes.generateChildDrawing, { appCheck: true }, async (request) => {
    const body = request.body as BodyOf<'generateChildDrawing'>;
    return previews.generateChildDrawing(
      uid(request),
      (request.params as ParamsOf<'generateChildDrawing'>).childId,
      body,
      // Sin cuenta = personaje gratis de la portada (DECISIONS 379).
      { anonymous: request.user?.anonymous ?? true, ip: request.ip },
    );
  });

  // Volver a mostrar el personaje gratis si recarga o vuelve más tarde (no gasta IA).
  addRoute(app, apiRoutes.getChildDrawing, {}, async (request) =>
    previews.childDrawing(uid(request), (request.params as ParamsOf<'getChildDrawing'>).childId, {
      free: request.user?.anonymous ?? false,
    }),
  );

  addRoute(app, apiRoutes.acceptChildDrawing, {}, async (request) =>
    previews.acceptChildDrawing(
      uid(request),
      (request.params as ParamsOf<'acceptChildDrawing'>).childId,
    ),
  );

  addRoute(app, apiRoutes.chooseChildDrawing, {}, async (request) =>
    previews.chooseChildDrawing(
      uid(request),
      (request.params as ParamsOf<'chooseChildDrawing'>).childId,
      (request.body as BodyOf<'chooseChildDrawing'>).index,
    ),
  );

  addRoute(app, apiRoutes.discardChildDrawing, {}, async (request) =>
    previews.discardChildDrawing(
      uid(request),
      (request.params as ParamsOf<'discardChildDrawing'>).childId,
    ),
  );

  addRoute(app, apiRoutes.setChildAvatar, {}, async (request) =>
    previews.setChildAvatar(
      uid(request),
      (request.params as ParamsOf<'setChildAvatar'>).childId,
      (request.body as BodyOf<'setChildAvatar'>).avatar,
    ),
  );

  addRoute(app, apiRoutes.regeneratePreviewIllustration, { appCheck: true }, async (request) => {
    const params = request.params as ParamsOf<'regeneratePreviewIllustration'>;
    return previews.regenerate(uid(request), params.bookId, params.target, request.ip);
  });
}
