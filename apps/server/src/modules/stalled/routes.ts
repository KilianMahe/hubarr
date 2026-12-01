// SPDX-License-Identifier: AGPL-3.0-or-later
// Téléchargements bloqués :
// - `GET|POST /api/admin/settings/stalled` (admins) : seuil, action automatique ;
//   `POST …/stalled/check` : passage immédiat du sondeur ;
// - `POST /api/tableau-de-bord/stalled/<retry|remove|ignore>` (tout compte
//   connecté) : action sur une ligne d'« À traiter ». Chaque action vérifie
//   elle-même le droit d'écriture sur le client torrent (relancer) ou sur
//   l'instance Radarr/Sonarr (supprimer + liste noire + rechercher).

import {
  stalledActionRequestSchema,
  stalledActionResponseSchema,
  stalledSettingsResponseSchema,
  stalledSettingsSaveSchema,
} from '@hubarr/shared';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import type { ZodTypeProvider } from '../../http/zod';
import { guardAdminModule } from '../../plugins/access';
import { auditTarget, type AuditSpec } from '../../plugins/audit';
import { readStalledSettings, saveStalledSettings } from './settings';

export const stalledSettingsRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardAdminModule(app);

  app.get(
    '/api/admin/settings/stalled',
    { schema: { response: { 200: stalledSettingsResponseSchema } } },
    async (_request, reply) => {
      void reply.header('cache-control', 'no-store');
      return { settings: readStalledSettings(app.db) };
    },
  );

  app.post(
    '/api/admin/settings/stalled',
    {
      config: { audit: { action: 'settings.update' } },
      schema: {
        body: stalledSettingsSaveSchema,
        response: { 200: stalledSettingsResponseSchema },
      },
    },
    async (request) => ({ settings: saveStalledSettings(app.db, request.body) }),
  );

  // « Vérifier maintenant » : passage immédiat du sondeur.
  app.post(
    '/api/admin/settings/stalled/check',
    { config: { audit: false }, schema: { response: { 200: stalledSettingsResponseSchema } } },
    async () => {
      await app.stalled.tick();
      return { settings: readStalledSettings(app.db) };
    },
  );
};

export const stalledActionRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const schema = {
    body: stalledActionRequestSchema,
    response: { 200: stalledActionResponseSchema },
  };
  const options = (audit: AuditSpec) => ({ config: { access: 'user' as const, audit }, schema });
  /**
   * Action sur une ligne ; la cible du journal (téléchargement et source) est
   * lue avant l'action (« Supprimer » oublie la ligne) et consignée après elle
   * seulement, une fois le droit vérifié.
   */
  const act = async (
    request: FastifyRequest<{ Body: { key: string } }>,
    action: () => Promise<void> | void,
  ) => {
    const target = app.stalled.describe(request.body.key);
    await action();
    if (target !== null) auditTarget(request, target);
    return { ok: true as const };
  };

  app.post(
    '/api/tableau-de-bord/stalled/retry',
    options({ action: 'stalled.retry' }),
    async (request) => act(request, () => app.stalled.retry(request.body.key, request.access)),
  );
  app.post(
    '/api/tableau-de-bord/stalled/remove',
    options({ action: 'stalled.remove' }),
    async (request) => act(request, () => app.stalled.remove(request.body.key, request.access)),
  );
  app.post(
    '/api/tableau-de-bord/stalled/ignore',
    options({ action: 'stalled.ignore' }),
    async (request) =>
      act(request, () => {
        app.stalled.ignore(request.body.key, request.access);
      }),
  );
};
