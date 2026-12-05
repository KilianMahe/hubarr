// SPDX-License-Identifier: AGPL-3.0-or-later
// Alertes de lecture (admins) :
// - `GET|POST /api/admin/settings/playback-alerts` : règles et seuils, avec le
//   dernier relevé du sondeur ;
// - `POST …/playback-alerts/check` : relevé immédiat, même sans règle active.

import { playbackAlertSettingsSaveSchema, playbackAlertsResponseSchema } from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from '../../http/zod';
import { guardAdminModule } from '../../plugins/access';
import { readPlaybackAlertSettings, savePlaybackAlertSettings } from './settings';

const URL = '/api/admin/settings/playback-alerts';

export const playbackAlertRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardAdminModule(app);

  app.get(
    URL,
    { schema: { response: { 200: playbackAlertsResponseSchema } } },
    async (_request, reply) => {
      void reply.header('cache-control', 'no-store');
      return {
        settings: readPlaybackAlertSettings(app.db),
        snapshot: app.playbackAlerts.snapshot(),
      };
    },
  );

  app.post(
    URL,
    {
      config: { audit: { action: 'settings.update' } },
      schema: {
        body: playbackAlertSettingsSaveSchema,
        response: { 200: playbackAlertsResponseSchema },
      },
    },
    async (request) => ({
      settings: savePlaybackAlertSettings(app.db, request.body),
      snapshot: app.playbackAlerts.snapshot(),
    }),
  );

  app.post(
    `${URL}/check`,
    { config: { audit: false }, schema: { response: { 200: playbackAlertsResponseSchema } } },
    async () => {
      await app.playbackAlerts.tick(true);
      return {
        settings: readPlaybackAlertSettings(app.db),
        snapshot: app.playbackAlerts.snapshot(),
      };
    },
  );
};
