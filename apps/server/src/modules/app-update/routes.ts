// SPDX-License-Identifier: AGPL-3.0-or-later
// Avis de nouvelle version de Hubarr (page À propos, pastille de l'icône ⓘ),
// réservé aux admins :
// - `GET /api/a-propos/update` : état de la vérification et release proposée.
// La vérification elle-même suit le monitoring (`AppUpdateChecker`).

import { appUpdateResponseSchema } from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from '../../http/zod';
import { guardAdminModule } from '../../plugins/access';

export const appUpdateRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardAdminModule(app);

  app.get(
    '/api/a-propos/update',
    { schema: { response: { 200: appUpdateResponseSchema } } },
    async (_request, reply) => {
      void reply.header('cache-control', 'no-store');
      return app.appUpdate.snapshot();
    },
  );
};
