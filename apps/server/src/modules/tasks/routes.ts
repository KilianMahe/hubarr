// SPDX-License-Identifier: AGPL-3.0-or-later
// Tâches planifiées (Paramètres › Tâches planifiées), réservées aux admins :
// - `GET /api/admin/settings/tasks` : réglages, dernier et prochain passage ;
// - `POST /api/admin/settings/tasks/:id/save` : activation et horaire ;
// - `POST /api/admin/settings/tasks/:id/run` : passage immédiat, rendu une fois terminé.

import {
  scheduledTaskParamsSchema,
  scheduledTaskSaveRequestSchema,
  scheduledTaskSchema,
  scheduledTasksResponseSchema,
} from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from '../../http/zod';
import { guardAdminModule } from '../../plugins/access';

export const taskRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardAdminModule(app);

  app.get(
    '/api/admin/settings/tasks',
    { schema: { response: { 200: scheduledTasksResponseSchema } } },
    async (_request, reply) => {
      void reply.header('cache-control', 'no-store');
      return { tasks: app.tasks.list() };
    },
  );

  app.post(
    '/api/admin/settings/tasks/:id/save',
    {
      config: {
        audit: {
          action: 'settings.update',
          fields: ['enabled', 'mode', 'intervalMinutes', 'dailyTime', 'weeklyDay'],
        },
      },
      schema: {
        params: scheduledTaskParamsSchema,
        body: scheduledTaskSaveRequestSchema,
        response: { 200: scheduledTaskSchema },
      },
    },
    async (request) => app.tasks.save(request.params.id, request.body),
  );

  app.post(
    '/api/admin/settings/tasks/:id/run',
    {
      config: { audit: { action: 'task.run' } },
      schema: { params: scheduledTaskParamsSchema, response: { 200: scheduledTaskSchema } },
    },
    async (request) => {
      await app.tasks.run(request.params.id);
      return app.tasks.state(request.params.id);
    },
  );
};
