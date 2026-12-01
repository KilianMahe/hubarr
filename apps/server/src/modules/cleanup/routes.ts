// SPDX-License-Identifier: AGPL-3.0-or-later
// Suggestions de nettoyage (lot 15), réservées aux admins :
// - `GET /api/nettoyage` : dernier résultat, calcul en cours, erreur ;
// - `POST /api/nettoyage/refresh` : nouveau calcul (tâche `cleanup_suggestions`) ;
// - `POST /api/nettoyage/<delete|unmonitor|exclude>` : action sur un titre,
//   consignée au journal avec le titre, le service et l'instance ;
// - `GET|POST /api/admin/settings/cleanup` : règles, exclusions, comptes proposés.

import {
  cleanupActionRequestSchema,
  cleanupActionResponseSchema,
  cleanupResponseSchema,
  cleanupSettingsResponseSchema,
  cleanupSettingsSaveSchema,
  type CleanupAction,
} from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from '../../http/zod';
import { guardAdminModule } from '../../plugins/access';
import { auditDetails, auditTarget } from '../../plugins/audit';
import { CLEANUP_TASK, cleanupLabel } from './service';
import { cleanupUsers, readCleanupSettings, saveCleanupSettings } from './settings';

export const cleanupRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardAdminModule(app);

  app.get(
    '/api/nettoyage',
    { schema: { response: { 200: cleanupResponseSchema } } },
    async (_request, reply) => {
      void reply.header('cache-control', 'no-store');
      return app.cleanup.response();
    },
  );

  app.post(
    '/api/nettoyage/refresh',
    { config: { audit: false }, schema: { response: { 200: cleanupResponseSchema } } },
    async () => {
      await app.tasks.run(CLEANUP_TASK);
      return app.cleanup.response();
    },
  );

  const actions: Record<CleanupAction, 'cleanup.delete' | 'cleanup.unmonitor' | 'cleanup.exclude'> =
    { delete: 'cleanup.delete', unmonitor: 'cleanup.unmonitor', exclude: 'cleanup.exclude' };
  for (const [action, audit] of Object.entries(actions) as [
    CleanupAction,
    typeof actions.delete,
  ][]) {
    app.post(
      `/api/nettoyage/${action}`,
      {
        config: { audit: { action: audit } },
        schema: {
          body: cleanupActionRequestSchema,
          response: { 200: cleanupActionResponseSchema },
        },
      },
      async (request) => {
        // Cible lue avant l'action (le titre quitte ensuite le résultat).
        const item = app.cleanup.find(request.body.key);
        auditTarget(request, {
          id: item.key,
          label: cleanupLabel(item),
          service: action === 'exclude' ? null : item.service,
          instance: action === 'exclude' ? null : item.instance,
        });
        if (action === 'delete') {
          auditDetails(request, {
            deleteFiles: item.kind === 'season' || request.body.deleteFiles,
            deleteSeerrRequests: item.kind !== 'season' && request.body.deleteSeerrRequests,
            sizeBytes: item.sizeBytes,
          });
        }
        await app.cleanup.act(action, item.key, request.body);
        return { ok: true as const };
      },
    );
  }

  app.get(
    '/api/admin/settings/cleanup',
    { schema: { response: { 200: cleanupSettingsResponseSchema } } },
    async (_request, reply) => {
      void reply.header('cache-control', 'no-store');
      return { settings: readCleanupSettings(app.db), users: cleanupUsers(app.db) };
    },
  );

  app.post(
    '/api/admin/settings/cleanup',
    {
      config: { audit: { action: 'settings.update' } },
      schema: {
        body: cleanupSettingsSaveSchema,
        response: { 200: cleanupSettingsResponseSchema },
      },
    },
    async (request) => ({
      settings: saveCleanupSettings(app.db, request.body),
      users: cleanupUsers(app.db),
    }),
  );
};
