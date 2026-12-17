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
// d'Activité) et celles d'une période (`…/periode?period=`, #578), ses livres
// en cours, la suite de ses séries, son historique et son bilan (#579), et
// leurs couvertures (`…/livres/:id/couverture`), lus avec sa clé personnelle,
// et gestion de cette clé dans le Profil (`/api/profil/bookorbit`) ; niveau
// `personal` au moins. Ces lectures sont gardées une minute par compte (et
// par période ou année), sauf les pages de l'historique, lues à la demande ;
// changer de clé les oublie.

import {
  bookorbitBookParamsSchema,
  bookorbitHistoryPageSchema,
  bookorbitHistoryQuerySchema,
  bookorbitHistorySummaryQuerySchema,
  bookorbitHistorySummarySchema,
  bookorbitKeyRequestSchema,
  bookorbitKeyStatusSchema,
  bookorbitNightstandSchema,
  bookorbitPeriodQuerySchema,
  bookorbitPeriodStatsSchema,
  bookorbitReadingSchema,
  bookorbitReadingStatsSchema,
  bookorbitRecentSchema,
  bookorbitStatsSchema,
  bookorbitThumbnailQuerySchema,
  bookorbitUpNextSchema,
  type BookorbitBook,
  type BookorbitHistorySummary,
  type BookorbitKeyStatus,
  type BookorbitLibraryBook,
  type BookorbitNightstand,
  type BookorbitPeriodStats,
  type BookorbitReadingStats,
  type BookorbitStats,
} from '@hubarr/shared';
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import type { BookorbitClient } from '../../integrations/bookorbit/client';
import type { ProxiedImage } from '../../integrations/activity/common';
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
/** Lectures gardées par compte et par cache (périodes, années). */
const MAX_ENTRIES = 12;
/** Routes de « Mon BookOrbit » : niveau `personal` au moins, mutations comprises. */
const personal = { service: 'bookorbit' as const, permission: 'personal' as const };

/**
 * Lectures d'un compte avec sa clé personnelle, gardées une minute par compte
 * et par entrée (période, année…) ; une autre clé repart de zéro, et
 * quelques entrées par compte suffisent : au-delà, on vide celles du compte.
 */
class PersonalCache<T> {
  readonly #users = new Map<number, { key: string; entries: Map<string, SharedTtlStore<T>> }>();

  constructor(private readonly now: () => number) {}

  get(userId: number, key: string, entry: string, load: () => Promise<T>): Promise<T> {
    let user = this.#users.get(userId);
    if (user?.key !== key) {
      user = { key, entries: new Map() };
      this.#users.set(userId, user);
    }
    let store = user.entries.get(entry);
    if (store === undefined) {
      if (user.entries.size >= MAX_ENTRIES) user.entries.clear();
      store = new SharedTtlStore(load, this.now);
      user.entries.set(entry, store);
    }
    return store.get();
  }

  forget(userId: number): void {
    this.#users.delete(userId);
  }
}

/** Image proxifiée ; avec la version de la couverture dans l'URL, elle ne change jamais. */
function sendImage(reply: FastifyReply, image: ProxiedImage | null, version: string | undefined) {
  if (image === null) throw new ApiError(404, 'NOT_FOUND', { service: 'bookorbit' });
  return reply
    .type(image.contentType)
    .header(
      'cache-control',
      version === undefined ? 'private, max-age=86400' : 'private, max-age=31536000, immutable',
    )
    .send(Buffer.from(image.body));
}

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
  // « Mon BookOrbit », par compte (clé personnelle) : statistiques, celles
  // d'une période (#578), livres en cours, suite des séries et bilan d'une
  // année (#579).
  const readingStats = new PersonalCache<BookorbitReadingStats>(now);
  const periodStats = new PersonalCache<BookorbitPeriodStats>(now);
  const nightstand = new PersonalCache<BookorbitNightstand>(now);
  const upNext = new PersonalCache<BookorbitLibraryBook[]>(now);
  const historySummary = new PersonalCache<BookorbitHistorySummary>(now);
  const personalCaches = [readingStats, periodStats, nightstand, upNext, historySummary];

  /** Clé personnelle du compte connecté ; 409 sans clé. */
  function requireKey(userId: number): string {
    const key = personalBookorbitKey(app.db, userId);
    if (key === null) throw new ApiError(409, 'BOOKORBIT_KEY_MISSING', { service: 'bookorbit' });
    return key;
  }

  /** Oublie les lectures gardées d'un compte (clé changée ou retirée). */
  function forgetStats(userId: number): void {
    for (const cache of personalCaches) cache.forget(userId);
  }

  /** Compte connecté, sa clé et un client BookOrbit avec cette clé ; 409 sans clé. */
  function personalOf(request: FastifyRequest): {
    userId: number;
    key: string;
    mine: () => BookorbitClient;
  } {
    const userId = userIdOf(request);
    const key = requireKey(userId);
    return { userId, key, mine: () => personalBookorbitClient(instance, key) };
  }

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
      const { userId, key, mine } = personalOf(request);
      return readingStats.get(userId, key, 'stats', () => mine().readingStats());
    },
  );

  app.get(
    '/api/activite/mon-bookorbit/periode',
    {
      config: personal,
      schema: {
        querystring: bookorbitPeriodQuerySchema,
        response: { 200: bookorbitPeriodStatsSchema },
      },
    },
    async (request) => {
      const { userId, key, mine } = personalOf(request);
      const { period } = request.query;
      return periodStats.get(userId, key, period, () => mine().periodStats(period));
    },
  );

  app.get(
    '/api/activite/mon-bookorbit/en-cours',
    { config: personal, schema: { response: { 200: bookorbitNightstandSchema } } },
    async (request) => {
      const { userId, key, mine } = personalOf(request);
      return nightstand.get(userId, key, 'books', () => mine().nightstand());
    },
  );

  app.get(
    '/api/activite/mon-bookorbit/series',
    { config: personal, schema: { response: { 200: bookorbitUpNextSchema } } },
    async (request) => {
      const { userId, key, mine } = personalOf(request);
      return { books: await upNext.get(userId, key, 'books', () => mine().upNext()) };
    },
  );

  // Pages de l'historique lues à la demande (filtres et pagination).
  app.get(
    '/api/activite/mon-bookorbit/historique',
    {
      config: personal,
      schema: {
        querystring: bookorbitHistoryQuerySchema,
        response: { 200: bookorbitHistoryPageSchema },
      },
    },
    async (request) => personalOf(request).mine().history(request.query),
  );

  app.get(
    '/api/activite/mon-bookorbit/historique/bilan',
    {
      config: personal,
      schema: {
        querystring: bookorbitHistorySummaryQuerySchema,
        response: { 200: bookorbitHistorySummarySchema },
      },
    },
    async (request) => {
      const { userId, key, mine } = personalOf(request);
      const { year } = request.query;
      return historySummary.get(userId, key, String(year ?? 'all'), () =>
        mine().historySummary(year),
      );
    },
  );

  // Couverture d'un livre avec la clé personnelle : BookOrbit répond 404 pour
  // un livre hors des bibliothèques de la clé, comme pour un livre sans
  // couverture.
  app.get(
    '/api/activite/mon-bookorbit/livres/:id/couverture',
    {
      config: personal,
      schema: { params: bookorbitBookParamsSchema, querystring: bookorbitThumbnailQuerySchema },
    },
    async (request, reply) => {
      const { t } = request.query;
      const image = await personalOf(request).mine().thumbnail(request.params.id, t);
      return sendImage(reply, image, t);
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
      forgetStats(userId);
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
      forgetStats(userId);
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
      const { t } = request.query;
      return sendImage(reply, await client().thumbnail(request.params.id, t), t);
    },
  );

  // Portrait d'un auteur (onglet Auteurs, fiche auteur, #508).
  app.get(
    `${BASE}/authors/:id/thumbnail`,
    { config, schema: { params: bookorbitBookParamsSchema } },
    async (request, reply) => {
      return sendImage(reply, await client().authorThumbnail(request.params.id), undefined);
    },
  );
};
