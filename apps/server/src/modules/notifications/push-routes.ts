// SPDX-License-Identifier: AGPL-3.0-or-later
// Web push du compte connecté (Profil, lot 14.2), ouvert à tous les comptes :
//   GET  /api/profil/notifications              clé VAPID, types permis, appareils
//   POST /api/profil/notifications/subscribe    abonnement de ce navigateur
//   POST /api/profil/notifications/:id/edit     types d'événements d'un appareil
//   POST /api/profil/notifications/:id/delete   désabonnement d'un appareil
//   POST /api/profil/notifications/:id/test     message de test vers un appareil
// Un compte ne voit et ne modifie que ses propres appareils.

import {
  notificationTestResponseSchema,
  webPushResponseSchema,
  webPushSubscribeSchema,
  webPushUpdateSchema,
  type WebPushResponse,
} from '@hubarr/shared';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { isP256PublicKey, webPushEndpointBlocked } from '../../integrations/notify/webpush';
import {
  allowedEvents,
  deleteDevice,
  findDevice,
  listDevices,
  subscribeDevice,
  toPublicDevice,
  updateDeviceEvents,
  vapidKeys,
  type DeviceRow,
} from './web-push';
import { importSourcesFor } from '../media-imports/sources';

const BASE = '/api/profil/notifications';
const idParams = z.object({ id: z.coerce.number().int().positive() });

export const pushRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();

  const userId = (request: FastifyRequest): number => {
    if (request.user === null) throw new ApiError(401, 'UNAUTHENTICATED');
    return request.user.id;
  };
  const snapshot = (request: FastifyRequest): WebPushResponse => {
    const id = userId(request);
    return {
      publicKey: vapidKeys(app.db).publicKey,
      events: allowedEvents(app.db, id),
      importSources: importSourcesFor(app.db, request.access),
      devices: listDevices(app.db, id).map(toPublicDevice),
    };
  };
  const find = (request: FastifyRequest, id: number): DeviceRow => {
    const device = findDevice(app.db, userId(request), id);
    if (device === null)
      throw new ApiError(404, 'NOT_FOUND', { message: 'profile.push.not_found' });
    return device;
  };
  const response = { response: { 200: webPushResponseSchema } };

  app.get(BASE, { config: { access: 'user' }, schema: response }, async (request, reply) => {
    void reply.header('cache-control', 'no-store');
    return snapshot(request);
  });

  app.post(
    `${BASE}/subscribe`,
    {
      config: { access: 'user', audit: false },
      schema: { body: webPushSubscribeSchema, ...response },
    },
    async (request) => {
      const id = userId(request);
      // Adresse choisie par le compte : Internet public en HTTPS seulement, et
      // clé du navigateur vérifiée maintenant plutôt qu'au premier envoi (#236).
      if (
        (await webPushEndpointBlocked(request.body.endpoint, app.upstream.resolve)) ||
        !isP256PublicKey(request.body.keys.p256dh)
      ) {
        throw new ApiError(400, 'VALIDATION', {
          message: 'profile.push.error.invalid_subscription',
        });
      }
      app.db.transaction((tx) => subscribeDevice(tx, id, request.body));
      return snapshot(request);
    },
  );

  app.post(
    `${BASE}/:id/edit`,
    {
      config: { access: 'user', audit: false },
      schema: { params: idParams, body: webPushUpdateSchema, ...response },
    },
    async (request) => {
      updateDeviceEvents(
        app.db,
        find(request, request.params.id),
        request.body.events,
        request.body.importSources,
      );
      return snapshot(request);
    },
  );

  app.post(
    `${BASE}/:id/delete`,
    { config: { access: 'user', audit: false }, schema: { params: idParams, ...response } },
    async (request) => {
      deleteDevice(app.db, find(request, request.params.id).id);
      return snapshot(request);
    },
  );

  app.post(
    `${BASE}/:id/test`,
    {
      config: { access: 'user', audit: false },
      schema: { params: idParams, response: { 200: notificationTestResponseSchema } },
    },
    async (request) => app.notifications.testDevice(find(request, request.params.id)),
  );
};
