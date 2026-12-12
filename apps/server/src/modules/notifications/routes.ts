// SPDX-License-Identifier: AGPL-3.0-or-later
// Notifications (Paramètres › Notifications), réservées aux admins :
// - `GET /api/admin/settings/notifications` : adresse publique, canaux (sans
//   secret) et historique ;
// - `POST /api/admin/settings/notifications` : adresse publique, jour et heure
//   du résumé de la semaine (lot 39, replanifié aussitôt) ;
// - `POST …/channels/add`, `…/channels/:id/edit`, `…/channels/:id/delete` :
//   canaux (création, modification partielle, suppression) ;
// - `POST …/channels/:id/test` : envoi d'un message de test avec les réglages
//   enregistrés du canal (résultat dans la réponse et l'historique) ;
// - `POST …/channels/:id/secret` : nouveau secret de signature d'un webhook.
// Création et régénération renvoient le secret d'un webhook, une seule fois.

import {
  notificationChannelCreateSchema,
  notificationChannelResponseSchema,
  notificationChannelUpdateSchema,
  notificationGeneralSaveSchema,
  notificationsResponseSchema,
  notificationTestResponseSchema,
  type NotificationChannelResponse,
  type NotificationsResponse,
} from '@hubarr/shared';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { guardAdminModule } from '../../plugins/access';
import { auditDetails, auditTarget } from '../../plugins/audit';
import {
  ChannelError,
  createChannel,
  deleteChannel,
  findChannel,
  listChannels,
  regenerateSecret,
  toPublicChannel,
  updateChannel,
  type ChannelRow,
} from './channels';
import { readGeneral, saveGeneral } from './config';
import { importSourcesFor } from '../media-imports/sources';

const BASE = '/api/admin/settings/notifications';
const idParams = z.object({ id: z.coerce.number().int().positive() });

/** Saisie refusée → 400 `VALIDATION`, clé i18n `admin.notifications.error_save.<raison>`. */
function channelErrorToApi(error: ChannelError): ApiError {
  return new ApiError(400, 'VALIDATION', {
    details: [
      {
        path: error.reason === 'limit' ? 'name' : 'config.type',
        code: error.reason,
        message: `admin.notifications.error_save.${error.reason}`,
      },
    ],
  });
}

export const notificationRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  guardAdminModule(app);

  const snapshot = (): NotificationsResponse => ({
    publicUrl: readGeneral(app.db).publicUrl,
    digest: { ...readGeneral(app.db).digest, nextAt: app.weeklyDigest.nextAt().toISOString() },
    channels: listChannels(app.db).map(toPublicChannel),
    importSources: importSourcesFor(app.db, null),
    log: app.notifications.log(),
  });
  const channelResponse = (id: number, secret: string | null): NotificationChannelResponse => ({
    ...snapshot(),
    channelId: id,
    secret,
  });
  const find = (id: number): ChannelRow => {
    const channel = findChannel(app.db, id);
    if (channel === null) {
      throw new ApiError(404, 'NOT_FOUND', { message: 'admin.notifications.not_found' });
    }
    return channel;
  };
  const guard = <T>(action: () => T): T => {
    try {
      return action();
    } catch (error) {
      if (error instanceof ChannelError) throw channelErrorToApi(error);
      throw error;
    }
  };
  const channelResponseSchema = { response: { 200: notificationChannelResponseSchema } };

  app.get(
    BASE,
    { schema: { response: { 200: notificationsResponseSchema } } },
    async (_request, reply) => {
      void reply.header('cache-control', 'no-store');
      return snapshot();
    },
  );

  app.post(
    BASE,
    {
      config: { audit: { action: 'settings.update', fields: ['publicUrl', 'digest'] } },
      schema: {
        body: notificationGeneralSaveSchema,
        response: { 200: notificationsResponseSchema },
      },
    },
    async (request) => {
      saveGeneral(app.db, {
        publicUrl: request.body.publicUrl,
        ...(request.body.digest === undefined ? {} : { digest: request.body.digest }),
      });
      app.weeklyDigest.reschedule();
      return snapshot();
    },
  );

  app.post(
    `${BASE}/channels/add`,
    {
      config: { audit: { action: 'settings.update', fields: ['name', 'enabled'] } },
      schema: { body: notificationChannelCreateSchema, ...channelResponseSchema },
    },
    async (request) => {
      const { channel, secret } = app.db.transaction((tx) =>
        guard(() => createChannel(tx, request.body)),
      );
      auditTarget(request, { id: channel.id, label: channel.name });
      auditDetails(request, { channel: channel.type });
      return channelResponse(channel.id, secret);
    },
  );

  app.post(
    `${BASE}/channels/:id/edit`,
    {
      config: { audit: { action: 'settings.update', fields: ['name', 'enabled'] } },
      schema: { params: idParams, body: notificationChannelUpdateSchema, ...channelResponseSchema },
    },
    async (request) => {
      const channel = find(request.params.id);
      auditTarget(request, { label: channel.name });
      auditDetails(request, { channel: channel.type });
      app.db.transaction((tx) => guard(() => updateChannel(tx, channel, request.body)));
      return channelResponse(channel.id, null);
    },
  );

  app.post(
    `${BASE}/channels/:id/delete`,
    {
      config: { audit: { action: 'settings.update' } },
      schema: { params: idParams, response: { 200: notificationsResponseSchema } },
    },
    async (request) => {
      const channel = find(request.params.id);
      auditTarget(request, { label: channel.name });
      auditDetails(request, { channel: channel.type, deleted: true });
      deleteChannel(app.db, channel.id);
      return snapshot();
    },
  );

  app.post(
    `${BASE}/channels/:id/secret`,
    {
      config: { audit: { action: 'settings.update' } },
      schema: { params: idParams, ...channelResponseSchema },
    },
    async (request) => {
      const channel = find(request.params.id);
      auditTarget(request, { label: channel.name });
      auditDetails(request, { channel: channel.type, secret: 'regenerated' });
      const secret = guard(() => regenerateSecret(app.db, channel));
      return channelResponse(channel.id, secret);
    },
  );

  app.post(
    `${BASE}/channels/:id/test`,
    {
      config: { audit: false },
      schema: { params: idParams, response: { 200: notificationTestResponseSchema } },
    },
    async (request) => app.notifications.test(find(request.params.id)),
  );
};
