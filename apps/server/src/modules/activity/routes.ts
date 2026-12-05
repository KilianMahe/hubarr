// SPDX-License-Identifier: AGPL-3.0-or-later
// Module d'activité des serveurs média (P3e) : les 19 routes de
// `TautulliController`, les 8 de `TracearrController` et les 3
// d'`EmbyController`, sous `/api/<service>` (R1), reprises pour Jellyfin
// (lot 28), et celles de Plex (lot 6). Garde de service : droit
// de lecture sur le service (l'original : tout utilisateur connecté).
//
// Écarts : les fragments HTML de l'original (en cours,
// statistiques, historique, bibliothèques, utilisateurs, métadonnées) sont
// des réponses JSON rendues par des composants Vue ; `now-playing` renvoie
// l'activité normalisée. Comme l'original, une panne du service donne une
// forme vide (200) plutôt qu'une erreur, sauf pour la garde « non configuré »
// (409 commun). Les affiches passent par les proxys d'images (types
// matriciels seulement, cache privé d'un jour).

import {
  arrOkSchema,
  activitySchema,
  type Activity,
  chartSchema,
  mediaLatestSchema,
  mediaLibrariesSchema,
  plexLocateQuerySchema,
  plexLocateSchema,
  quickLookSchema,
  tautulliChartQuerySchema,
  tautulliHistorySchema,
  tautulliMetadataSchema,
  tautulliStatsSchema,
  tautulliUserNamesSchema,
  tautulliUsersSchema,
  TRACEARR_COMPARISON_PERIODS,
  tracearrChartsSchema,
  tracearrComparisonSchema,
  tracearrHistorySchema,
  terminateSessionRequestSchema,
  tracearrStatsSchema,
  tracearrUserDetailSchema,
  tracearrUsersSchema,
  watchSummaryQuerySchema,
  watchSummarySchema,
  PLEX_HISTORY_PAGE_SIZE,
  plexHistoryQuerySchema,
  plexHistorySchema,
  plexStatsQuerySchema,
  plexStatsSchema,
} from '@hubarr/shared';
import type { FastifyInstance, FastifyPluginAsync, FastifyReply } from 'fastify';
import { z } from 'zod';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { emptyWatchSummary, type ProxiedImage } from '../../integrations/activity/common';
import { EmbyClient, embyBaseUrl } from '../../integrations/activity/emby';
import {
  JellyfinClient,
  jellyfinAuth,
  jellyfinBaseUrl,
} from '../../integrations/activity/jellyfin';
import { PlexClient, isPlexRatingKey, locateInIndex } from '../../integrations/activity/plex';
import { TautulliClient } from '../../integrations/activity/tautulli';
import { TracearrClient, isUuid } from '../../integrations/activity/tracearr';
import { HttpClient, apiKeyHeader, apiKeyQuery, bearer } from '../../integrations/http';
import { hasRequiredFields, readServiceConfig } from '../services/config';
import {
  emptyPlexStats,
  plexHistoryPage,
  plexHistoryScan,
  plexStats,
  plexWatchSummary,
} from './plex-history';

type Service = 'tautulli' | 'tracearr' | 'emby' | 'jellyfin' | 'plex';

/** Serveurs de la famille Emby : Emby et Jellyfin (lot 28), mêmes routes. */
export const EMBY_FAMILY = ['emby', 'jellyfin'] as const;
export type EmbyFamilyService = (typeof EMBY_FAMILY)[number];

/** Client d'activité d'Emby ou de Jellyfin. */
export function embyFamilyClient(app: FastifyInstance, service: EmbyFamilyService): EmbyClient {
  const http = httpFor(app, service);
  return service === 'jellyfin' ? new JellyfinClient(http) : new EmbyClient(http);
}

/**
 * Client du service configuré ; `apiKey` remplace son jeton (Plex : jeton d'un
 * utilisateur partagé pour le suivi de lecture, lot 8.2).
 */
export function httpFor(
  app: FastifyInstance,
  service: Service,
  apiKey?: string,
): HttpClient | null {
  const stored = readServiceConfig(app.db, service);
  if (!hasRequiredFields(service, stored)) return null;
  const config = apiKey === undefined ? stored : { ...stored, apiKey };
  return new HttpClient({
    service,
    baseUrl:
      service === 'emby'
        ? embyBaseUrl(config.url)
        : service === 'jellyfin'
          ? jellyfinBaseUrl(config.url)
          : config.url,
    auth:
      service === 'tautulli'
        ? apiKeyQuery('apikey', config.apiKey)
        : service === 'tracearr'
          ? bearer(config.apiKey)
          : service === 'plex'
            ? apiKeyHeader('X-Plex-Token', config.apiKey)
            : service === 'jellyfin'
              ? jellyfinAuth(config.apiKey)
              : apiKeyHeader('X-Emby-Token', config.apiKey),
    health: app.upstream.health,
    logger: app.log,
    ...(app.upstream.dispatcher ? { dispatcher: app.upstream.dispatcher } : {}),
  });
}

function sendImage(reply: FastifyReply, image: ProxiedImage | null, service: Service) {
  if (image === null) throw new ApiError(404, 'NOT_FOUND', { service });
  return reply
    .type(image.contentType)
    .header('cache-control', 'private, max-age=86400')
    .send(Buffer.from(image.body));
}

/** Fraîcheur de l'activité partagée (relue toutes les 10 s par les pages). */
export const ACTIVITY_SHARED_TTL_MS = 5_000;

/**
 * Activité normalisée d'un serveur média, partagée entre les pages, le
 * tableau de bord, la pastille du tiroir et le flux temps réel (P5.1).
 */
export function sharedActivity(app: FastifyInstance, service: Service): Promise<Activity> {
  return app.live.shared(`activity.${service}`, ACTIVITY_SHARED_TTL_MS, () => {
    const config = readServiceConfig(app.db, service);
    const configured = hasRequiredFields(service, config);
    const http = httpFor(app, service);
    if (service === 'tautulli')
      return new TautulliClient(http).activity(config.enabled, configured);
    if (service === 'emby') return new EmbyClient(http).activity(config.enabled, configured);
    if (service === 'jellyfin')
      return new JellyfinClient(http).activity(config.enabled, configured);
    if (service === 'plex') return new PlexClient(http).activity(config.enabled, configured);
    return new TracearrClient(http, app.cache.store).activity(config.enabled, configured);
  });
}

/** Fraîcheur des bibliothèques Plex (comptes) et de l'index « Ouvrir dans Plex ». */
export const PLEX_LIBRARIES_TTL_MS = 5 * 60_000;
export const PLEX_INDEX_TTL_MS = 15 * 60_000;

/** Fraîcheur du résumé du visionnage de Tautulli. */
export const TAUTULLI_SUMMARY_TTL_MS = 60_000;

const metricOf = (metric: string) => (metric === 'duration' ? 'duration' : 'plays');

export const activityRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const tautulli = () => new TautulliClient(httpFor(instance, 'tautulli'));
  const tracearr = () => new TracearrClient(httpFor(instance, 'tracearr'), instance.cache.store);
  const plex = () => new PlexClient(httpFor(instance, 'plex'));

  // ── Tautulli (n° 531-549) ────────────────────────────────────────────────
  const tConfig = { service: 'tautulli' as const };
  const tActivity = () => sharedActivity(instance, 'tautulli');
  for (const path of ['activity', 'now-playing']) {
    app.get(
      `/api/tautulli/${path}`,
      { config: tConfig, schema: { response: { 200: activitySchema } } },
      tActivity,
    );
  }
  app.get(
    '/api/tautulli/image',
    { config: tConfig, schema: { querystring: z.object({ img: z.string().catch('') }) } },
    async (request, reply) =>
      sendImage(reply, await tautulli().image(request.query.img), 'tautulli'),
  );
  app.get(
    '/api/tautulli/metadata/:ratingKey',
    {
      config: tConfig,
      schema: {
        params: z.object({ ratingKey: z.string().regex(/^\d+$/) }),
        response: { 200: tautulliMetadataSchema },
      },
    },
    async (request) => tautulli().metadata(request.params.ratingKey),
  );
  app.get(
    '/api/tautulli/quicklook/:ratingKey',
    {
      config: tConfig,
      schema: {
        params: z.object({ ratingKey: z.string().regex(/^\d+$/) }),
        response: { 200: quickLookSchema },
      },
    },
    async (request) =>
      (await tautulli().resolveTmdbId(request.params.ratingKey)) ?? { type: null, id: null },
  );
  app.get(
    '/api/tautulli/stats',
    {
      config: tConfig,
      schema: { querystring: tautulliChartQuerySchema, response: { 200: tautulliStatsSchema } },
    },
    async (request) =>
      tautulli().homeStats(request.query.range, request.query.metric, request.query.user),
  );
  app.get(
    '/api/tautulli/plays',
    {
      config: tConfig,
      schema: { querystring: tautulliChartQuerySchema, response: { 200: chartSchema } },
    },
    async (request) => {
      const { range, metric, user, mode } = request.query;
      return tautulli().chart(
        mode === 'stream' ? 'get_plays_by_stream_type' : 'get_plays_by_date',
        range,
        metricOf(metric),
        user,
      );
    },
  );
  const charts: [string, string][] = [
    ['activity-hour', 'get_plays_by_hourofday'],
    ['activity-dow', 'get_plays_by_dayofweek'],
    ['clients-stream-type', 'get_stream_type_by_top_10_platforms'],
    ['plays-source-res', 'get_plays_by_source_resolution'],
    ['plays-stream-res', 'get_plays_by_stream_resolution'],
    ['users-stream-type', 'get_stream_type_by_top_10_users'],
  ];
  for (const [path, cmd] of charts) {
    app.get(
      `/api/tautulli/${path}`,
      {
        config: tConfig,
        schema: { querystring: tautulliChartQuerySchema, response: { 200: chartSchema } },
      },
      async (request) =>
        tautulli().chart(
          cmd,
          request.query.range,
          metricOf(request.query.metric),
          request.query.user,
        ),
    );
  }
  app.get(
    '/api/tautulli/concurrent',
    {
      config: tConfig,
      schema: { querystring: tautulliChartQuerySchema, response: { 200: chartSchema } },
    },
    async (request) =>
      tautulli().chart(
        'get_concurrent_streams_by_stream_type',
        request.query.range,
        null,
        request.query.user,
      ),
  );
  // Résumé du visionnage (lot 8.1), partagé une minute ; une panne n'est pas gardée.
  app.get(
    '/api/tautulli/summary',
    {
      config: tConfig,
      schema: { querystring: watchSummaryQuerySchema, response: { 200: watchSummarySchema } },
    },
    async (request) => {
      const key = `tautulli.summary.${request.query.range}`;
      const summary = await instance.live.shared(key, TAUTULLI_SUMMARY_TTL_MS, () =>
        tautulli().summary(request.query.range),
      );
      if (!summary.available) instance.live.invalidate(key);
      return summary;
    },
  );
  app.get(
    '/api/tautulli/history',
    {
      config: tConfig,
      schema: {
        querystring: z.object({
          length: z.coerce.number().int().catch(25),
          start: z.coerce.number().int().catch(0),
          user: z.string().catch(''),
        }),
        response: { 200: tautulliHistorySchema },
      },
    },
    async (request) =>
      tautulli().history(request.query.length, request.query.start, request.query.user),
  );
  app.get(
    '/api/tautulli/libraries',
    { config: tConfig, schema: { response: { 200: mediaLibrariesSchema } } },
    () => tautulli().libraries(),
  );
  app.get(
    '/api/tautulli/users',
    { config: tConfig, schema: { response: { 200: tautulliUsersSchema } } },
    () => tautulli().usersTable(),
  );
  app.get(
    '/api/tautulli/user-names',
    { config: tConfig, schema: { response: { 200: tautulliUserNamesSchema } } },
    () => tautulli().userNames(),
  );

  // ── Tracearr (n° 570-576) ────────────────────────────────────────────────
  const trConfig = { service: 'tracearr' as const };
  const trActivity = () => sharedActivity(instance, 'tracearr');
  for (const path of ['activity', 'now-playing']) {
    app.get(
      `/api/tracearr/${path}`,
      { config: trConfig, schema: { response: { 200: activitySchema } } },
      trActivity,
    );
  }
  // Arrêt d'une lecture en cours (droit d'écriture sur Tracearr) : la lecture partagée est oubliée
  // pour que la prochaine relève reflète l'arrêt.
  app.post(
    '/api/tracearr/streams/:id/terminate',
    {
      config: trConfig,
      schema: {
        params: z.object({ id: z.string().refine(isUuid) }),
        body: terminateSessionRequestSchema,
        response: { 200: arrOkSchema },
      },
    },
    async (request) => {
      const done = await tracearr().terminate(request.params.id, request.body.reason);
      instance.live.invalidate('activity.tracearr');
      if (!done) throw new ApiError(404, 'NOT_FOUND', { service: 'tracearr' });
      return { ok: true as const };
    },
  );
  app.get(
    '/api/tracearr/stats',
    { config: trConfig, schema: { response: { 200: tracearrStatsSchema } } },
    () => tracearr().stats(),
  );
  app.get(
    '/api/tracearr/charts',
    {
      config: trConfig,
      schema: {
        querystring: z.object({ period: z.string().catch('month') }),
        response: { 200: tracearrChartsSchema },
      },
    },
    async (request) => tracearr().charts(request.query.period),
  );
  // Résumé du visionnage (lot 8.1), calculé sur l'historique (gardé 10 min).
  app.get(
    '/api/tracearr/summary',
    {
      config: trConfig,
      schema: { querystring: watchSummaryQuerySchema, response: { 200: watchSummarySchema } },
    },
    async (request) => tracearr().summary(request.query.range),
  );
  app.get(
    '/api/tracearr/history',
    {
      config: trConfig,
      schema: {
        querystring: z.object({ cursor: z.string().catch('') }),
        response: { 200: tracearrHistorySchema },
      },
    },
    async (request) => {
      const cursor = request.query.cursor.trim();
      return tracearr().history(cursor === '' ? null : cursor);
    },
  );
  // Comparaison des utilisateurs sur une période (lectures, durée, plateformes).
  app.get(
    '/api/tracearr/comparison',
    {
      config: trConfig,
      schema: {
        querystring: z.object({ period: z.enum(TRACEARR_COMPARISON_PERIODS).catch('30d') }),
        response: { 200: tracearrComparisonSchema },
      },
    },
    async (request) => tracearr().comparison(request.query.period),
  );
  app.get(
    '/api/tracearr/users',
    { config: trConfig, schema: { response: { 200: tracearrUsersSchema } } },
    () => tracearr().users(),
  );
  // Fiche d'un utilisateur (P5d.2, V23) : historique et statistiques.
  app.get(
    '/api/tracearr/users/:id',
    {
      config: trConfig,
      schema: {
        params: z.object({ id: z.string() }),
        response: { 200: tracearrUserDetailSchema },
      },
    },
    async (request) => {
      const detail = await tracearr().userDetail(request.params.id);
      if (detail === null) throw new ApiError(404, 'NOT_FOUND', { service: 'tracearr' });
      return detail;
    },
  );
  app.get(
    '/api/tracearr/image',
    {
      config: trConfig,
      schema: {
        querystring: z.object({ server: z.string().catch(''), img: z.string().catch('') }),
      },
    },
    async (request, reply) =>
      sendImage(reply, await tracearr().image(request.query.server, request.query.img), 'tracearr'),
  );

  // ── Emby (n° 64-66) et Jellyfin (lot 28) : mêmes routes ─────────────────
  for (const service of EMBY_FAMILY) {
    const client = () => embyFamilyClient(instance, service);
    const eConfig = { service };
    // Affiches et aperçu rapide servent aussi l'onglet « Mon Emby » d'un compte
    // au niveau `personal` (lot 26.3) ; le reste exige la lecture.
    const ePersonal = { service, permission: 'personal' as const };
    app.get(
      `/api/${service}/activity`,
      { config: eConfig, schema: { response: { 200: activitySchema } } },
      () => sharedActivity(instance, service),
    );
    // Derniers ajouts (page Emby, plan des écarts D2) : liste vide si le
    // serveur ne répond pas, comme les autres lectures de ce module.
    app.get(
      `/api/${service}/latest`,
      { config: eConfig, schema: { response: { 200: mediaLatestSchema } } },
      async () =>
        (await instance.live.shared(`${service}.latest`, 60_000, () => client().latest())) ?? [],
    );
    app.get(
      `/api/${service}/image`,
      { config: ePersonal, schema: { querystring: z.object({ item: z.string().catch('') }) } },
      async (request, reply) => sendImage(reply, await client().image(request.query.item), service),
    );
    app.get(
      `/api/${service}/quicklook/:itemId`,
      {
        config: ePersonal,
        schema: {
          params: z.object({ itemId: z.string().regex(/^[0-9a-fA-F]{1,32}$/) }),
          response: { 200: quickLookSchema },
        },
      },
      async (request) =>
        (await client().resolveTmdbId(request.params.itemId)) ?? { type: null, id: null },
    );
  }

  // ── Plex (lot 6) ─────────────────────────────────────────────────────────
  const pConfig = { service: 'plex' as const };
  const pPersonal = { service: 'plex' as const, permission: 'personal' as const };
  app.get(
    '/api/plex/activity',
    { config: pConfig, schema: { response: { 200: activitySchema } } },
    () => sharedActivity(instance, 'plex'),
  );
  app.get(
    '/api/plex/latest',
    { config: pConfig, schema: { response: { 200: mediaLatestSchema } } },
    async () => (await instance.live.shared('plex.latest', 60_000, () => plex().latest())) ?? [],
  );
  app.get(
    '/api/plex/libraries',
    { config: pConfig, schema: { response: { 200: mediaLibrariesSchema } } },
    async () => {
      const libraries = await instance.live.shared('plex.libraries', PLEX_LIBRARIES_TTL_MS, () =>
        plex().libraries(),
      );
      // Panne : rien n'est gardé, la lecture suivante réessaie.
      if (libraries === null) instance.live.invalidate('plex.libraries');
      return libraries ?? [];
    },
  );
  app.get(
    '/api/plex/image',
    { config: pPersonal, schema: { querystring: z.object({ item: z.string().catch('') }) } },
    async (request, reply) => sendImage(reply, await plex().image(request.query.item), 'plex'),
  );
  app.get(
    '/api/plex/quicklook/:ratingKey',
    {
      config: pPersonal,
      schema: {
        params: z.object({ ratingKey: z.string().refine(isPlexRatingKey) }),
        response: { 200: quickLookSchema },
      },
    },
    async (request) =>
      (await plex().resolveTmdbId(request.params.ratingKey)) ?? { type: null, id: null },
  );
  // Résumé, statistiques et historique (lot 26.2), tirés de l'historique de
  // Plex : lecture partagée des 90 derniers jours (`plex-history.ts`).
  app.get(
    '/api/plex/summary',
    {
      config: pConfig,
      schema: { querystring: watchSummaryQuerySchema, response: { 200: watchSummarySchema } },
    },
    async (request) => {
      const scan = await plexHistoryScan(instance);
      return scan === null
        ? emptyWatchSummary(request.query.range)
        : plexWatchSummary(scan, request.query.range, Math.floor(Date.now() / 1000));
    },
  );
  app.get(
    '/api/plex/stats',
    {
      config: pConfig,
      schema: { querystring: plexStatsQuerySchema, response: { 200: plexStatsSchema } },
    },
    async (request) => {
      const scan = await plexHistoryScan(instance);
      return scan === null
        ? emptyPlexStats(request.query.range)
        : plexStats(scan, request.query.range, request.query.user, Math.floor(Date.now() / 1000));
    },
  );
  app.get(
    '/api/plex/history',
    {
      config: pConfig,
      schema: { querystring: plexHistoryQuerySchema, response: { 200: plexHistorySchema } },
    },
    async (request) =>
      plexHistoryPage(instance, request.query.start, PLEX_HISTORY_PAGE_SIZE, request.query.user),
  );
  // « Ouvrir dans Plex » depuis une fiche film ou série : index des
  // bibliothèques partagé (une relecture complète au plus toutes les 15 min).
  app.get(
    '/api/plex/locate',
    {
      config: pConfig,
      schema: { querystring: plexLocateQuerySchema, response: { 200: plexLocateSchema } },
    },
    async (request) => {
      const index = await instance.live.shared('plex.index', PLEX_INDEX_TTL_MS, () =>
        plex().index(),
      );
      if (index === null) {
        instance.live.invalidate('plex.index');
        return { url: null };
      }
      return { url: locateInIndex(index, request.query) };
    },
  );
};
