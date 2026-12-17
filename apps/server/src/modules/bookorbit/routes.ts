// SPDX-License-Identifier: AGPL-3.0-or-later
// Module BookOrbit (#507) : lectures des widgets de l'accueil (« Livres
// récents », « Lecture en cours ») et de la tuile des Indicateurs, et
// miniatures des livres et portraits des auteurs (#508) proxifiés (aucune URL
// BookOrbit dans le navigateur). Droit de lecture sur BookOrbit contrôlé par
// la garde de service. Ces données sont celles du propriétaire de la clé de
// l'administration, les mêmes pour tous les comptes Hubarr qui ont le droit
// de lire le service : chaque lecture est gardée une minute (une nouvelle clé
// ou URL est donc suivie en une minute au plus) et partagée entre les
// requêtes simultanées.
//
// « Mon BookOrbit » (#527) : statistiques de lecture du compte connecté
// (`/api/activite/mon-bookorbit`, chemin de la page comme les autres routes
// d'Activité), lues avec sa clé personnelle, et gestion de cette clé dans le
// Profil (`/api/profil/bookorbit`) ; niveau `personal` au moins. Les
// statistiques sont gardées une minute par compte ; changer de clé les oublie.

import {
  bookorbitBookParamsSchema,
  bookorbitKeyRequestSchema,
  bookorbitKeyStatusSchema,
  bookorbitReadingSchema,
  bookorbitReadingStatsSchema,
  bookorbitRecentSchema,
  bookorbitStatsSchema,
  bookorbitThumbnailQuerySchema,
  type BookorbitBook,
  type BookorbitKeyStatus,
  type BookorbitReadingStats,
  type BookorbitStats,
} from '@hubarr/shared';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { guardServiceModule } from '../../plugins/access';
import { SharedTtlStore } from '../books/library-store';
import { bookorbitClient } from '../services/clients';
import {
  personalBookorbitClient,
  personalBookorbitKey,
  savePersonalBookorbitKey,
} from './personal';

const BASE = '/api/bookorbit';
const config = { service: 'bookorbit' as const };
/** Routes de « Mon BookOrbit » : niveau `personal` au moins, mutations comprises. */
const personal = { service: 'bookorbit' as const, permission: 'personal' as const };

export interface BookorbitRoutesOptions {
  now?: () => number;
}

export const bookorbitRoutes: FastifyPluginAsync<BookorbitRoutesOptions> = async (
  instance,
  options,
) => {
  guardServiceModule(instance);
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const now = options.now ?? Date.now;
  const client = () => bookorbitClient(instance);
  const recent = new SharedTtlStore<BookorbitBook[]>(() => client().recent(), now);
  const reading = new SharedTtlStore<BookorbitBook[]>(() => client().reading(), now);
  const stats = new SharedTtlStore<BookorbitStats>(() => client().stats(), now);
  // Statistiques de « Mon BookOrbit », par compte (clé personnelle).
  const readingStats = new Map<
    number,
    { key: string; store: SharedTtlStore<BookorbitReadingStats> }
  >();

  function userIdOf(request: FastifyRequest): number {
    if (request.user === null) throw new ApiError(401, 'UNAUTHENTICATED');
    return request.user.id;
  }

  /** État de la clé du compte ; avec une clé, son utilisateur BookOrbit (`auth/me`). */
  async function keyStatus(key: string | null): Promise<BookorbitKeyStatus> {
    if (key === null) return { hasKey: false, account: null, problem: null };
    const account = await personalBookorbitClient(instance, key).account();
    return account.status === 'ok'
      ? { hasKey: true, account: account.name, problem: null }
      : { hasKey: true, account: null, problem: account.status };
  }

  app.get(
    `${BASE}/recent`,
    { config, schema: { response: { 200: bookorbitRecentSchema } } },
    async () => ({ books: await recent.get() }),
  );

  app.get(
    `${BASE}/reading`,
    { config, schema: { response: { 200: bookorbitReadingSchema } } },
    async () => ({ books: await reading.get() }),
  );

  app.get(
    `${BASE}/stats`,
    { config, schema: { response: { 200: bookorbitStatsSchema } } },
    async () => stats.get(),
  );

  app.get(
    '/api/activite/mon-bookorbit',
    { config: personal, schema: { response: { 200: bookorbitReadingStatsSchema } } },
    async (request) => {
      const userId = userIdOf(request);
      const key = personalBookorbitKey(app.db, userId);
      if (key === null) throw new ApiError(409, 'BOOKORBIT_KEY_MISSING', { service: 'bookorbit' });
      let entry = readingStats.get(userId);
      if (entry?.key !== key) {
        entry = {
          key,
          store: new SharedTtlStore(
            () => personalBookorbitClient(instance, key).readingStats(),
            now,
          ),
        };
        readingStats.set(userId, entry);
      }
      return entry.store.get();
    },
  );

  app.get(
    '/api/profil/bookorbit',
    { config: personal, schema: { response: { 200: bookorbitKeyStatusSchema } } },
    async (request) => keyStatus(personalBookorbitKey(app.db, userIdOf(request))),
  );

  // Clé vérifiée par `auth/me` avant d'être enregistrée : une clé refusée ne
  // l'est jamais. Le journal ne consigne pas le corps (la clé).
  app.post(
    '/api/profil/bookorbit',
    {
      config: { ...personal, audit: { action: 'profile.update' } },
      schema: { body: bookorbitKeyRequestSchema, response: { 200: bookorbitKeyStatusSchema } },
    },
    async (request) => {
      const userId = userIdOf(request);
      const { apiKey } = request.body;
      const status = await keyStatus(apiKey);
      if (status.problem === 'invalid_key') {
        throw new ApiError(400, 'BOOKORBIT_KEY_INVALID', { service: 'bookorbit' });
      }
      if (status.problem === 'unreachable') {
        throw new ApiError(502, 'SERVICE_UNREACHABLE', { service: 'bookorbit' });
      }
      savePersonalBookorbitKey(app.db, userId, apiKey);
      readingStats.delete(userId);
      return status;
    },
  );

  app.post(
    '/api/profil/bookorbit/delete',
    {
      config: { ...personal, audit: { action: 'profile.update' } },
      schema: { response: { 200: bookorbitKeyStatusSchema } },
    },
    async (request) => {
      const userId = userIdOf(request);
      savePersonalBookorbitKey(app.db, userId, null);
      readingStats.delete(userId);
      return keyStatus(null);
    },
  );

  app.get(
    `${BASE}/books/:id/thumbnail`,
    {
      config,
      schema: { params: bookorbitBookParamsSchema, querystring: bookorbitThumbnailQuerySchema },
    },
    async (request, reply) => {
      const { id } = request.params;
      const { t } = request.query;
      const image = await client().thumbnail(id, t);
      if (image === null) throw new ApiError(404, 'NOT_FOUND', { service: 'bookorbit' });
      return (
        reply
          .type(image.contentType)
          // Avec la version de la couverture dans l'URL, l'image ne change jamais.
          .header(
            'cache-control',
            t === undefined ? 'private, max-age=86400' : 'private, max-age=31536000, immutable',
          )
          .send(Buffer.from(image.body))
      );
    },
  );

  // Portrait d'un auteur (onglet Auteurs, fiche auteur, #508).
  app.get(
    `${BASE}/authors/:id/thumbnail`,
    { config, schema: { params: bookorbitBookParamsSchema } },
    async (request, reply) => {
      const image = await client().authorThumbnail(request.params.id);
      if (image === null) throw new ApiError(404, 'NOT_FOUND', { service: 'bookorbit' });
      return reply
        .type(image.contentType)
        .header('cache-control', 'private, max-age=86400')
        .send(Buffer.from(image.body));
    },
  );
};
