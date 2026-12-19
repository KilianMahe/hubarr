// SPDX-License-Identifier: AGPL-3.0-or-later
// « Mon Audiobookshelf » (#619) : statistiques d'écoute du compte connecté
// (`/api/activite/mon-audiobookshelf`, chemin de la page comme les autres
// routes d'Activité) et celles d'une période (`…/periode?period=`), ses
// écoutes en cours, les livres qu'il a terminés et leurs couvertures
// (`…/livres/:id/couverture`), lus avec sa clé Audiobookshelf personnelle ; et
// gestion de cette clé dans le Profil (`/api/profil/audiobookshelf`). Niveau
// `personal` au moins sur Audiobookshelf, mutations comprises.
//
// Toutes les statistiques se calculent sur les sessions d'écoute du compte
// (`listening.ts`), lues une fois et gardées une minute par compte, comme
// les autres lectures ; changer de clé les oublie.

import {
  audiobookshelfCoverQuerySchema,
  audiobookshelfHistorySchema,
  audiobookshelfInProgressSchema,
  audiobookshelfItemParamsSchema,
  audiobookshelfKeyRequestSchema,
  audiobookshelfKeyStatusSchema,
  audiobookshelfListeningStatsSchema,
  audiobookshelfPeriodStatsSchema,
  bookorbitPeriodQuerySchema,
  type AudiobookshelfBook,
  type AudiobookshelfFinishedBook,
  type AudiobookshelfKeyStatus,
} from '@hubarr/shared';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import type { AudiobookshelfClient } from '../../integrations/audiobookshelf/client';
import {
  listeningStats,
  periodStats,
  type ListeningSession,
} from '../../integrations/audiobookshelf/listening';
import type { ItemProgress } from '../../integrations/audiobookshelf/normalize';
import { PersonalCache, personalKey, savePersonalKey } from '../books/personal';
import { audiobookshelfClient } from '../services/clients';
import { sendImage } from './images';

const personal = { service: 'audiobookshelf' as const, permission: 'personal' as const };

interface Listening {
  sessions: ListeningSession[];
  progress: Map<string, ItemProgress>;
}

export interface AudiobookshelfPersonalRoutesOptions {
  now?: () => number;
}

export const audiobookshelfPersonalRoutes: FastifyPluginAsync<
  AudiobookshelfPersonalRoutesOptions
> = async (instance, options) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const now = options.now ?? Date.now;
  // Sessions et avancement : base de toutes les statistiques.
  const listening = new PersonalCache<Listening>(now);
  const inProgress = new PersonalCache<AudiobookshelfBook[]>(now);
  const history = new PersonalCache<AudiobookshelfFinishedBook[]>(now);
  const caches = [listening, inProgress, history];

  function userIdOf(request: FastifyRequest): number {
    if (request.user === null) throw new ApiError(401, 'UNAUTHENTICATED');
    return request.user.id;
  }

  /** Compte connecté, sa clé et un client Audiobookshelf avec cette clé ; 409 sans clé. */
  function personalOf(request: FastifyRequest): {
    userId: number;
    key: string;
    mine: () => AudiobookshelfClient;
  } {
    const userId = userIdOf(request);
    const key = personalKey(app.db, 'audiobookshelf', userId);
    if (key === null) {
      throw new ApiError(409, 'AUDIOBOOKSHELF_KEY_MISSING', { service: 'audiobookshelf' });
    }
    return { userId, key, mine: () => audiobookshelfClient(instance, key) };
  }

  function listeningOf(request: FastifyRequest): Promise<Listening> {
    const { userId, key, mine } = personalOf(request);
    return listening.get(userId, key, 'sessions', async () => {
      const client = mine();
      const [sessions, progress] = await Promise.all([
        client.listeningSessions(),
        client.progress(),
      ]);
      return { sessions, progress };
    });
  }

  /** État de la clé du compte ; avec une clé, son utilisateur Audiobookshelf (`/api/me`). */
  async function keyStatus(key: string | null): Promise<AudiobookshelfKeyStatus> {
    if (key === null) return { hasKey: false, account: null, problem: null };
    const account = await audiobookshelfClient(instance, key).account();
    return account.status === 'ok'
      ? { hasKey: true, account: account.name, problem: null }
      : { hasKey: true, account: null, problem: account.status };
  }

  app.get(
    '/api/activite/mon-audiobookshelf',
    { config: personal, schema: { response: { 200: audiobookshelfListeningStatsSchema } } },
    async (request) => {
      const { sessions, progress } = await listeningOf(request);
      return listeningStats(sessions, progress, now());
    },
  );

  app.get(
    '/api/activite/mon-audiobookshelf/periode',
    {
      config: personal,
      schema: {
        querystring: bookorbitPeriodQuerySchema,
        response: { 200: audiobookshelfPeriodStatsSchema },
      },
    },
    async (request) => {
      const { sessions, progress } = await listeningOf(request);
      return periodStats(sessions, progress, request.query.period, now());
    },
  );

  app.get(
    '/api/activite/mon-audiobookshelf/en-cours',
    { config: personal, schema: { response: { 200: audiobookshelfInProgressSchema } } },
    async (request) => {
      const { userId, key, mine } = personalOf(request);
      return { books: await inProgress.get(userId, key, 'books', () => mine().listening()) };
    },
  );

  app.get(
    '/api/activite/mon-audiobookshelf/historique',
    { config: personal, schema: { response: { 200: audiobookshelfHistorySchema } } },
    async (request) => {
      const { userId, key, mine } = personalOf(request);
      const { sessions } = await listeningOf(request);
      return { books: await history.get(userId, key, 'books', () => mine().finished(sessions)) };
    },
  );

  // Couverture avec la clé personnelle : 404 pour un livre hors des
  // bibliothèques de la clé, comme pour un livre sans couverture.
  app.get(
    '/api/activite/mon-audiobookshelf/livres/:id/couverture',
    {
      config: personal,
      schema: {
        params: audiobookshelfItemParamsSchema,
        querystring: audiobookshelfCoverQuerySchema,
      },
    },
    async (request, reply) => {
      const { t } = request.query;
      return sendImage(reply, await personalOf(request).mine().cover(request.params.id, t), t);
    },
  );

  app.get(
    '/api/profil/audiobookshelf',
    { config: personal, schema: { response: { 200: audiobookshelfKeyStatusSchema } } },
    async (request) => keyStatus(personalKey(app.db, 'audiobookshelf', userIdOf(request))),
  );

  // Clé vérifiée par `/api/me` avant d'être enregistrée : une clé refusée ne
  // l'est jamais. Le journal ne consigne pas le corps (la clé).
  app.post(
    '/api/profil/audiobookshelf',
    {
      config: { ...personal, audit: { action: 'profile.update' } },
      schema: {
        body: audiobookshelfKeyRequestSchema,
        response: { 200: audiobookshelfKeyStatusSchema },
      },
    },
    async (request) => {
      const userId = userIdOf(request);
      const { apiKey } = request.body;
      const status = await keyStatus(apiKey);
      if (status.problem === 'invalid_key') {
        throw new ApiError(400, 'AUDIOBOOKSHELF_KEY_INVALID', { service: 'audiobookshelf' });
      }
      if (status.problem === 'unreachable') {
        throw new ApiError(502, 'SERVICE_UNREACHABLE', { service: 'audiobookshelf' });
      }
      savePersonalKey(app.db, 'audiobookshelf', userId, apiKey);
      for (const cache of caches) cache.forget(userId);
      return status;
    },
  );

  app.post(
    '/api/profil/audiobookshelf/delete',
    {
      config: { ...personal, audit: { action: 'profile.update' } },
      schema: { response: { 200: audiobookshelfKeyStatusSchema } },
    },
    async (request) => {
      const userId = userIdOf(request);
      savePersonalKey(app.db, 'audiobookshelf', userId, null);
      for (const cache of caches) cache.forget(userId);
      return keyStatus(null);
    },
  );
};
