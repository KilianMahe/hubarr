// SPDX-License-Identifier: AGPL-3.0-or-later
// Module Tableau de bord (P4.1) : `DashboardController`, ouvert à tout
// utilisateur connecté, limité aux services et aux instances qu'il peut lire
// (un service illisible est traité comme non configuré). Un endpoint JSON par carte (n° 31 à 42), chargé à part
// par le front : l'échec d'une carte n'affecte pas les autres. Chaque carte
// « échoue ouverte » (forme vide plutôt qu'une erreur) ; un service non
// configuré renvoie `available: false`, qui masque la carte.
//
// Les agrégats coûteux (prochaines sorties, historique d'activité) sont gardés
// 45 s en mémoire, partagés entre cartes et onglets ; un résultat vide n'est
// jamais gardé. Les bibliothèques passent par le cache partagé des pages
// Films/Séries (`modules/media/library.ts`).

import {
  dashboardAttentionSchema,
  homeLayoutSchema,
  okResponseSchema,
  MONITORED_FLAT_SERVICES,
  SERVICE_SETTINGS,
  TORRENT_CLIENTS,
  USENET_CLIENTS,
  addDays,
  dashboardActivitySchema,
  dashboardDisksSchema,
  dashboardDownloadsSchema,
  dashboardMediaServerSchema,
  dashboardHealthSchema,
  dashboardHeroSchema,
  dashboardPageSchema,
  dashboardRecentSchema,
  dashboardMyRequestsSchema,
  dashboardRequestsSchema,
  dashboardRequestTrackingSchema,
  REQUEST_TRACK_MAX_ITEMS,
  dashboardStatusSchema,
  dashboardNotificationsSchema,
  dashboardReclaimableSchema,
  dashboardThroughputSchema,
  DASHBOARD_NOTIFICATIONS_LIMIT,
  homeShortcutsSchema,
  dashboardTransmissionSchema,
  dashboardTrendingSchema,
  dashboardUpcomingSchema,
  dayInZone,
  quickLookDetailSchema,
  resolveActivitySource,
  type CalendarEpisode,
  type DashboardActivity,
  type DashboardDisks,
  type DashboardDownloads,
  type DashboardHealth,
  type DashboardMyRequests,
  type DashboardNotifications,
  type DashboardThroughput,
  type DashboardRequests,
  type DashboardRequestTracking,
  type RequestTrackItem,
  type Movie,
  type QuickLookDetail,
  type Series,
  UPCOMING_SCOPES,
  WATCH_PROGRESS_SERVICES,
} from '@hubarr/shared';
import { desc } from 'drizzle-orm';
import type { FastifyInstance, FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { watchlistItems } from '../../db/schema';
import { ApiError } from '../../http/errors';
import type { ZodTypeProvider } from '../../http/zod';
import { TautulliClient } from '../../integrations/activity/tautulli';
import { TracearrClient } from '../../integrations/activity/tracearr';
import { SeerrClient, seerrPersonOf } from '../../integrations/seerr/client';
import {
  linkedSeerrUser,
  ownSeerrUserId,
  seerrUserRequests,
  seerrUsers,
} from '../seerr-request/seerr-request';
import { findUserById } from '../users/users';
import { myBookorbitAvailable } from '../bookorbit/personal';
import { dashboardAttention } from './attention';
import { resultsOf, tmdbImage, tmdbSized, type TmdbClient } from '../../integrations/tmdb/client';
import { EMBY_FAMILY, embyFamilyClient, httpFor } from '../activity/routes';
import { type FromInstance } from '../calendar/events';
import { int, num, obj, str, text } from '../discover/enrich';
import { tmdbClient } from '../discover/tmdb';
import { getInstanceBySlug, type InstanceRow } from '../instances/instances';
import { collectMovies, collectSeries, type Owned } from '../media/library';
import { sharedMovieQueue, sharedSeriesQueue } from '../media/queue';
import { apiKeyServiceClient, radarrClient, sonarrClient } from '../services/clients';
import { readResolvedPreferences } from '../settings/preferences';
import {
  readHomeLayout,
  readHomeShortcuts,
  resetHomeLayout,
  saveHomeLayout,
  saveHomeShortcuts,
} from './home-layout';
import { isChannelReady, listChannels } from '../notifications/channels';
import { gluetunClient, torrentClient } from '../torrents/clients';
import { sharedTorrents } from '../torrents/live';
import type { AccessScope } from '../users/access-scope';
import { sharedUsenetQueue, usenetClient } from '../usenet/routes';
import { dashboardReclaimable } from './reclaimable';
import {
  indexLibraries,
  libraryTitle,
  trackRank,
  trackRequest,
  type TrackState,
} from './request-tracking';
import { bytesPerDay, diskUsage, periodStart, type CompletedItem } from './stats';
import {
  MAX_RECOMMENDATIONS,
  MAX_MY_REQUESTS,
  MAX_REQUESTS,
  myRequestState,
  MAX_TRANSMISSION,
  MAX_WATCHLIST,
  UPCOMING_DAYS,
  movieReleaseChips,
  pickHeroSpotlight,
  quickLookExtras,
  recentAdditions,
  seriesReleaseChips,
  tmdbMovieReleaseChips,
  mySeriesItems,
  upcomingItems,
} from './widgets';
import { hasViewedSource, watchedFor } from '../watched/watched';
import { audiobookQueueAllowed } from '../audiobooks/service';

export const WIDGET_CACHE_TTL_MS = 45_000;
/** Statistiques (téléchargements par jour, disques) : relues au plus toutes les 5 min. */
export const STATS_CACHE_TTL_MS = 300_000;
/** Historique Usenet lu par pages, jusqu'au début de la période ou à la limite. */
const USENET_HISTORY_PAGE = 200;
const USENET_HISTORY_MAX = 2_000;
/** Titre d'un média sans fiche TMDB lisible. */
const unknownTitle = (tmdbId: number) => `TMDb #${tmdbId}`;
/** Demandes Seerr lues pour le suivi (les plus récemment modifiées). */
const REQUEST_TRACK_TAKE = 100;

export interface DashboardRoutesOptions {
  now?: () => number;
}

/** Agrégat gardé 45 s ; un résultat vide expire aussitôt (la carte suivante réessaie). */
async function cached<T>(app: FastifyInstance, key: string, fn: () => Promise<T[]>): Promise<T[]> {
  const full = `dash.${key}`;
  const hit = app.cache.store.get(full);
  if (hit !== undefined) return hit as T[];
  const value = await fn();
  if (value.length > 0) app.cache.store.set(full, value, WIDGET_CACHE_TTL_MS);
  return value;
}

async function fanOut<T>(
  app: FastifyInstance,
  type: 'radarr' | 'sonarr',
  rows: InstanceRow[],
  load: (row: InstanceRow) => Promise<T[]>,
  /** Ids en file (films, épisodes) ; file illisible : aucune sortie « en cours ». */
  loadQueued?: (row: InstanceRow) => Promise<(number | null)[]>,
): Promise<FromInstance<T>[]> {
  const queuedOf = async (row: InstanceRow) => {
    if (loadQueued === undefined) return undefined;
    try {
      return new Set((await loadQueued(row)).filter((id): id is number => id !== null));
    } catch (error) {
      app.log.warn({ err: error, instance: row.slug }, `dashboard : file ${type} illisible`);
      return undefined;
    }
  };
  const lists = await Promise.all(
    rows.map(async (row) => {
      try {
        const [items, queued] = await Promise.all([load(row), queuedOf(row)]);
        const source: FromInstance<T> = { items, slug: row.slug, name: row.name };
        if (queued !== undefined) source.queued = queued;
        return source;
      } catch (error) {
        app.log.warn({ err: error, instance: row.slug }, `dashboard : calendrier ${type} en échec`);
        return null;
      }
    }),
  );
  return lists.filter((l): l is FromInstance<T> => l !== null);
}

const typeParams = z.object({
  type: z.enum(['movie', 'tv']),
  id: z.coerce.number().int().positive(),
});
const libraryParams = z.object({
  type: z.enum(['movie', 'series']),
  slug: z.string().min(1).max(100),
  id: z.coerce.number().int().positive(),
});

export const dashboardRoutes: FastifyPluginAsync<DashboardRoutesOptions> = async (
  instance,
  options,
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  /** Compte connecté (routes réservées aux comptes). */
  const userId = (request: FastifyRequest): number => {
    if (request.user === null) throw new ApiError(401, 'UNAUTHENTICATED');
    return request.user.id;
  };
  const nowDate = () => new Date((options.now ?? Date.now)());
  const timezone = () => readResolvedPreferences(instance.db).display_timezone;
  const today = () => dayInZone(nowDate(), timezone()) ?? nowDate().toISOString().slice(0, 10);
  const libraries = (scope: AccessScope) =>
    scope.configured('radarr') || scope.configured('sonarr');
  /** Client TMDB, si TMDB est configuré et lisible par le compte. */
  const tmdb = (scope: AccessScope): TmdbClient | null => {
    if (!scope.can('tmdb', null)) return null;
    const client = tmdbClient(instance);
    return client.configured ? client : null;
  };

  const upcoming = (scope: AccessScope) =>
    cached(instance, `upcoming${scope.cacheKey}`, async () => {
      const at = nowDate();
      const [movies, episodes] = await Promise.all([
        fanOut<Movie>(
          instance,
          'radarr',
          scope.instances('radarr'),
          (row) => radarrClient(instance, row).calendar(UPCOMING_DAYS, 0, at),
          async (row) => (await sharedMovieQueue(instance, row)).map((q) => q.movieId),
        ),
        fanOut<CalendarEpisode>(
          instance,
          'sonarr',
          scope.instances('sonarr'),
          (row) => sonarrClient(instance, row).calendar(UPCOMING_DAYS, 0, at),
          async (row) => (await sharedSeriesQueue(instance, row)).map((q) => q.episodeId),
        ),
      ]);
      return upcomingItems(movies, episodes, today(), at);
    });

  const trending = async (scope: AccessScope) => {
    const client = tmdb(scope);
    if (client === null) return [];
    try {
      return resultsOf(await client.trendingAll('week')).slice(0, MAX_RECOMMENDATIONS);
    } catch {
      return [];
    }
  };

  // n° 31 : données de la page (aucun appel à un service : la page s'affiche aussitôt).
  app.get(
    '/api/tableau-de-bord',
    { config: { access: 'user' }, schema: { response: { 200: dashboardPageSchema } } },
    async (request) => {
      const configured = (id: Parameters<AccessScope['configured']>[0]) =>
        request.access.configured(id);
      // La watchlist (TMDB) suit le droit de lecture sur TMDB.
      const watchlist = !request.access.can('tmdb', null)
        ? []
        : instance.db
            .select()
            .from(watchlistItems)
            .orderBy(desc(watchlistItems.addedAt))
            .limit(MAX_WATCHLIST)
            .all();
      return {
        home: readHomeLayout(instance.db, userId(request), request.access.admin),
        configured: {
          radarr: configured('radarr'),
          sonarr: configured('sonarr'),
          seerr: configured('seerr'),
          tmdb: configured('tmdb'),
          tautulli: configured('tautulli'),
          transmission: configured('transmission'),
          tracearr: configured('tracearr'),
          emby: configured('emby'),
          jellyfin: configured('jellyfin'),
          plex: configured('plex'),
          lidarr: configured('lidarr'),
          chaptarr: configured('chaptarr'),
          bazarr: configured('bazarr'),
          prowlarr: configured('prowlarr'),
          resume: WATCH_PROGRESS_SERVICES.some((service) =>
            request.access.configured(service, 'personal'),
          ),
          truenas: configured('truenas'),
          glances: configured('glances'),
          bookorbit: configured('bookorbit'),
          myBookorbit: myBookorbitAvailable(instance.db, request.access, userId(request)),
          gluetun: configured('gluetun'),
          downloads: [...TORRENT_CLIENTS, ...USENET_CLIENTS].some((id) => configured(id)),
          audiobooks: audiobookQueueAllowed(instance, request.user),
        },
        watchlist: watchlist.map((w) => ({
          tmdbId: w.tmdbId,
          mediaType: w.mediaType,
          title: w.title,
          poster: tmdbImage(w.posterPath, 'w342'),
          year: w.year,
          vote: w.vote,
        })),
      };
    },
  );

  // Disposition de l'accueil du compte (lot 9) : enregistrer, revenir au défaut.
  app.post(
    '/api/tableau-de-bord/disposition',
    {
      config: { access: 'user', audit: false },
      schema: { body: homeLayoutSchema, response: { 200: okResponseSchema } },
    },
    async (request) => {
      saveHomeLayout(instance.db, userId(request), request.body, request.access.admin);
      return { ok: true as const };
    },
  );
  app.post(
    '/api/tableau-de-bord/disposition/reinitialiser',
    { config: { access: 'user', audit: false }, schema: { response: { 200: okResponseSchema } } },
    async (request) => {
      resetHomeLayout(instance.db, userId(request));
      return { ok: true as const };
    },
  );

  // n° 32 : derniers ajouts.
  app.get(
    '/api/tableau-de-bord/widget/recent',
    { config: { access: 'user' }, schema: { response: { 200: dashboardRecentSchema } } },
    async (request) => {
      if (!libraries(request.access)) return { available: false, items: [] };
      const [movies, series] = await Promise.all([
        collectMovies(instance, request.access),
        collectSeries(instance, request.access),
      ]);
      return { available: true, items: recentAdditions(movies, series) };
    },
  );

  // n° 33 : tendances TMDB.
  app.get(
    '/api/tableau-de-bord/widget/recommendations',
    { config: { access: 'user' }, schema: { response: { 200: dashboardTrendingSchema } } },
    async (request) => {
      if (tmdb(request.access) === null) return { available: false, items: [] };
      const items = (await trending(request.access)).flatMap((r) => {
        const type =
          r.media_type === 'tv'
            ? ('tv' as const)
            : r.media_type === 'movie'
              ? ('movie' as const)
              : null;
        if (type === null) return [];
        const date = text(r.release_date) ?? text(r.first_air_date);
        return [
          {
            id: int(r.id),
            type,
            title: str(r.title) ?? str(r.name) ?? '',
            year: date !== null && date.length >= 4 ? Number(date.slice(0, 4)) : null,
            poster: tmdbImage(r.poster_path, 'w342'),
            vote: num(r.vote_average),
          },
        ];
      });
      return { available: true, items };
    },
  );

  // n° 34 : prochaines sorties sur 7 jours ; `scope=mine` (ticket #381) ne garde
  // que les épisodes des séries regardées par le compte (sources de « Vu »).
  app.get(
    '/api/tableau-de-bord/widget/upcoming',
    {
      config: { access: 'user' },
      schema: {
        querystring: z.object({ scope: z.enum(UPCOMING_SCOPES).default('all') }),
        response: { 200: dashboardUpcomingSchema },
      },
    },
    async (request) => {
      const day = today();
      const user = findUserById(instance.db, userId(request));
      const linked = user !== undefined && hasViewedSource(instance, user, request.access);
      const scope = linked ? request.query.scope : ('all' as const);
      const base = { today: day, days: UPCOMING_DAYS, scope, linked };
      if (!libraries(request.access)) return { ...base, available: false, items: [] };
      const last = addDays(day, UPCOMING_DAYS - 1);
      const week = (await upcoming(request.access)).filter((it) => it.day >= day && it.day <= last);
      if (scope === 'all' || user === undefined) return { ...base, available: true, items: week };
      const watched = await watchedFor(instance, user, request.access);
      return { ...base, available: true, items: mySeriesItems(week, watched.shows) };
    },
  );

  // « À traiter » : manquants surveillés et indexeurs en erreur (plan des écarts B1).
  app.get(
    '/api/tableau-de-bord/widget/attention',
    { config: { access: 'user' }, schema: { response: { 200: dashboardAttentionSchema } } },
    async (request) => dashboardAttention(instance, request.access),
  );

  /**
   * Média d'une demande Seerr : type, identifiant TMDB, titre et affiche
   * (par TMDB s'il est lisible, sinon par Seerr) ; `null` sans identifiant TMDB.
   */
  const requestMedia = async (
    req: Record<string, unknown>,
    seerr: SeerrClient,
    client: TmdbClient | null,
  ) => {
    const media = obj(req.media);
    const tmdbId = int(media.tmdbId);
    if (!tmdbId) return null;
    const type: 'movie' | 'tv' = (str(media.mediaType) ?? str(req.type)) === 'tv' ? 'tv' : 'movie';
    let title: string | null;
    let poster: string | null;
    if (client !== null) {
      const details = await (type === 'tv' ? client.tv(tmdbId) : client.movie(tmdbId)).catch(
        () => ({}),
      );
      const d = obj(details);
      title = str(d.title) ?? str(d.name);
      poster = tmdbImage(d.poster_path, 'w185');
    } else {
      const details = obj(await seerr.tmdb(req));
      title = str(details.title) ?? str(details.name);
      poster = tmdbImage(details.posterPath, 'w185');
    }
    return { type, tmdbId, title: title ?? unknownTitle(tmdbId), poster };
  };

  // n° 35 : demandes Seerr en attente (5 au plus), enrichies du titre et de l'affiche.
  app.get(
    '/api/tableau-de-bord/widget/requests',
    { config: { access: 'user' }, schema: { response: { 200: dashboardRequestsSchema } } },
    async (request) => {
      if (!request.access.configured('seerr')) return { available: false, total: 0, items: [] };
      const items: DashboardRequests['items'] = [];
      let total = 0;
      try {
        const seerr = new SeerrClient(apiKeyServiceClient(instance, 'seerr'));
        // Niveau « Demande » seul : ses propres demandes en attente.
        const own = await ownSeerrUserId(instance, request.user);
        let results: unknown[] = [];
        if (own === undefined) {
          const data = obj(await seerr.requests(MAX_REQUESTS, 0, 'pending', null));
          if (Array.isArray(data.results)) results = data.results;
          total = Math.max(int(obj(data.pageInfo).results), results.length);
        } else if (own !== null) {
          results = (await seerrUserRequests(instance, own)).filter((r) => r.status === 1);
          total = results.length;
        }
        const client = tmdb(request.access);
        for (const raw of results.slice(0, MAX_REQUESTS)) {
          const req = obj(raw);
          const media = await requestMedia(req, seerr, client);
          if (media === null) continue;
          items.push({
            id: int(req.id),
            ...media,
            // Nom seulement, jamais l'adresse du demandeur (#244).
            requestedBy: seerrPersonOf(req.requestedBy)?.displayName ?? '—',
            requestedAt: str(req.createdAt),
          });
        }
      } catch (error) {
        request.log.warn({ err: error }, 'dashboard : demandes Seerr en échec');
      }
      return { available: true, total: Math.max(total, items.length), items };
    },
  );

  // Mes demandes (lot 9.2) : dernières demandes de l'utilisateur Seerr relié
  // au compte (choisi par l'admin, sinon par compte Plex puis adresse), quel
  // que soit son niveau de droit sur Seerr.
  app.get(
    '/api/tableau-de-bord/widget/my-requests',
    { config: { access: 'user' }, schema: { response: { 200: dashboardMyRequestsSchema } } },
    async (request) => {
      if (!request.access.configured('seerr'))
        return { available: false, linked: false, items: [] };
      const account =
        request.user === null ? undefined : findUserById(instance.db, request.user.id);
      if (account === undefined) return { available: true, linked: false, items: [] };
      const items: DashboardMyRequests['items'] = [];
      try {
        const linked = linkedSeerrUser(account, await seerrUsers(instance)).user;
        if (linked === null) return { available: true, linked: false, items: [] };
        const seerr = new SeerrClient(apiKeyServiceClient(instance, 'seerr'));
        const client = tmdb(request.access);
        const rows = await seerrUserRequests(instance, linked.id);
        for (const req of rows.slice(0, MAX_MY_REQUESTS)) {
          const media = await requestMedia(req, seerr, client);
          if (media === null) continue;
          items.push({
            id: int(req.id),
            ...media,
            state: myRequestState(req),
            requestedAt: str(req.createdAt),
          });
        }
      } catch (error) {
        request.log.warn({ err: error }, 'dashboard : mes demandes Seerr en échec');
        return { available: false, linked: true, items: [] };
      }
      return { available: true, linked: true, items };
    },
  );

  // Suivi des demandes (#380) : étape réelle des demandes Seerr (Radarr ou
  // Sonarr, file d'attente). Un admin voit les demandes de tous, un autre
  // compte celles de son utilisateur Seerr relié. Le compteur porte sur toutes
  // les demandes en cours lues ; le titre et l'affiche, sur les premières.
  app.get(
    '/api/tableau-de-bord/widget/request-tracking',
    {
      config: { access: 'user' },
      schema: { response: { 200: dashboardRequestTrackingSchema } },
    },
    async (request): Promise<DashboardRequestTracking> => {
      const all = request.user?.role === 'admin';
      const empty = { all, linked: true, total: 0, blocked: 0, items: [] };
      if (!request.access.configured('seerr') || !libraries(request.access))
        return { available: false, ...empty };
      try {
        let rows: Record<string, unknown>[];
        if (all) {
          const seerr = new SeerrClient(apiKeyServiceClient(instance, 'seerr'));
          const data = obj(await seerr.requests(REQUEST_TRACK_TAKE, 0, null, 'modified'));
          rows = Array.isArray(data.results) ? data.results.map(obj) : [];
        } else {
          const account =
            request.user === null ? undefined : findUserById(instance.db, request.user.id);
          const linked =
            account === undefined
              ? null
              : linkedSeerrUser(account, await seerrUsers(instance)).user;
          if (linked === null) return { available: true, ...empty, linked: false };
          rows = (await seerrUserRequests(instance, linked.id, 'modified')).slice(
            0,
            REQUEST_TRACK_TAKE,
          );
        }
        const scope = request.access;
        const readQueue = async <T>(
          rowsOf: InstanceRow[],
          load: (row: InstanceRow) => Promise<T[]>,
        ): Promise<Map<string, T[]>> =>
          new Map(
            await Promise.all(
              rowsOf.map(
                async (row) => [row.slug, await load(row).catch(() => [] as T[])] as const,
              ),
            ),
          );
        const [movies, series, movieQueues, seriesQueues] = await Promise.all([
          collectMovies(instance, scope),
          collectSeries(instance, scope),
          readQueue(scope.instances('radarr'), (row) => sharedMovieQueue(instance, row)),
          readQueue(scope.instances('sonarr'), (row) => sharedSeriesQueue(instance, row)),
        ]);
        const sources = { ...indexLibraries(movies, series), movieQueues, seriesQueues };
        const now = nowDate().getTime();
        const tracked = rows
          .map((row, order) => ({ row, order, track: trackRequest(row, sources, now) }))
          .filter((t): t is typeof t & { track: TrackState } => t.track !== null)
          .sort((a, b) => trackRank(a.track) - trackRank(b.track) || a.order - b.order);
        const active = tracked.filter((t) => t.track.stage !== 'available');
        const seerr = new SeerrClient(apiKeyServiceClient(instance, 'seerr'));
        const client = tmdb(scope);
        const items: RequestTrackItem[] = [];
        for (const { row, track } of tracked.slice(0, REQUEST_TRACK_MAX_ITEMS)) {
          const media = await requestMedia(row, seerr, client);
          if (media === null) continue;
          // Sans fiche TMDB : titre de la fiche Radarr ou Sonarr.
          const title =
            media.title === unknownTitle(media.tmdbId)
              ? (libraryTitle(row, sources) ?? media.title)
              : media.title;
          items.push({
            id: int(row.id),
            ...media,
            title,
            // Nom seulement, jamais l'adresse du demandeur (#244).
            requestedBy: all ? (seerrPersonOf(row.requestedBy)?.displayName ?? null) : null,
            requestedAt: str(row.createdAt),
            ...track,
          });
        }
        return {
          available: true,
          ...empty,
          total: active.length,
          blocked: active.filter((t) => t.track.issue !== null).length,
          items,
        };
      } catch (error) {
        request.log.warn({ err: error }, 'dashboard : suivi des demandes en échec');
        return { available: false, ...empty };
      }
    },
  );

  // n° 36 : pastilles de santé, une par instance Radarr/Sonarr active puis par service.
  app.get(
    '/api/tableau-de-bord/widget/health',
    { config: { access: 'user' }, schema: { response: { 200: dashboardHealthSchema } } },
    async (request) => {
      const monitor = instance.serviceHealth;
      const chips: DashboardHealth['chips'] = [];
      for (const type of ['radarr', 'sonarr'] as const) {
        const rows = request.access.instances(type);
        const states = await Promise.all(
          rows.map((row) =>
            monitor
              .statusFor(type, row.slug)
              .catch(() => ({ status: 'down' as const, latencyMs: null })),
          ),
        );
        rows.forEach((row, i) => {
          const s = states[i];
          if (s?.status)
            chips.push({ id: type, name: row.name, status: s.status, latencyMs: s.latencyMs });
        });
      }
      const services = MONITORED_FLAT_SERVICES.filter((service) =>
        request.access.can(service, null),
      );
      const flat = await Promise.all(
        services.map((service) =>
          monitor.statusFor(service).catch(() => ({ status: null, latencyMs: null })),
        ),
      );
      services.forEach((service, i) => {
        const s = flat[i];
        if (s?.status) {
          chips.push({
            id: service,
            name: SERVICE_SETTINGS[service].label,
            status: s.status,
            latencyMs: s.latencyMs,
          });
        }
      });
      return { chips };
    },
  );

  // Statut des services (lot 9.2) : relevés du sondeur de fond (lot 3),
  // limités aux services et instances que le compte peut lire. Aucune sonde
  // n'est lancée ici ; la page Monitoring reste réservée aux admins.
  app.get(
    '/api/tableau-de-bord/widget/status',
    { config: { access: 'user' }, schema: { response: { 200: dashboardStatusSchema } } },
    (request) => {
      const { services } = instance.monitoring.snapshot();
      return {
        services: services
          .filter((s) => request.access.can(s.service, s.instance))
          .map((s) => ({ key: s.key, name: s.name, status: s.status, uptimeDay: s.uptime.day })),
      };
    },
  );

  // Débit en direct (lot 9.3) : débits des clients de téléchargement lisibles
  // par le compte, depuis les lectures partagées du flux temps réel (aucun
  // appel en plus quand une page de téléchargement est ouverte), et état du
  // VPN Gluetun (gardé 10 à 30 s par son client).
  app.get(
    '/api/tableau-de-bord/widget/throughput',
    { config: { access: 'user' }, schema: { response: { 200: dashboardThroughputSchema } } },
    async (request): Promise<DashboardThroughput> => {
      type Row = DashboardThroughput['clients'][number];
      const read = async (id: Row['id'], load: () => Promise<Omit<Row, 'id' | 'ok'>>) => {
        try {
          return { id, ok: true, ...(await load()) };
        } catch (error) {
          request.log.warn({ err: error, service: id }, 'dashboard : débit en échec');
          return { id, ok: false, down: 0, up: 0, active: 0 };
        }
      };
      const clients = await Promise.all([
        ...TORRENT_CLIENTS.filter((id) => request.access.configured(id)).map((id) =>
          read(id, async () => {
            const torrents = await sharedTorrents(instance, id);
            return {
              down: torrents.reduce((sum, t) => sum + Math.max(0, t.dlSpeed), 0),
              up: torrents.reduce((sum, t) => sum + Math.max(0, t.upSpeed), 0),
              active: torrents.filter((t) => t.state === 'downloading').length,
            };
          }),
        ),
        ...USENET_CLIENTS.filter((id) => request.access.configured(id)).map((id) =>
          read(id, async () => {
            const queue = await sharedUsenetQueue(instance, id);
            return { down: queue.paused ? 0 : queue.speed, up: 0, active: queue.active };
          }),
        ),
      ]);
      const gluetun = request.access.configured('gluetun') ? gluetunClient(instance) : null;
      const summary = gluetun === null ? null : await gluetun.summary();
      return {
        clients,
        vpn:
          summary === null
            ? null
            : {
                ok: summary.ok,
                status: summary.status,
                publicIp: summary.publicIp,
                country: summary.country,
                city: summary.city,
                forwardedPort: summary.forwardedPort,
              },
      };
    },
  );

  // Dernières notifications envoyées (lot 9.3), réservées aux admins comme
  // l'historique des Paramètres.
  app.get(
    '/api/tableau-de-bord/widget/notifications',
    { config: { access: 'admin' }, schema: { response: { 200: dashboardNotificationsSchema } } },
    (): DashboardNotifications => ({
      enabled: listChannels(instance.db).some(
        (channel) => channel.enabled && isChannelReady(channel.target),
      ),
      items: instance.notifications.log(DASHBOARD_NOTIFICATIONS_LIMIT),
    }),
  );

  // Place récupérable (ticket #377), réservée aux admins comme les pages
  // Nettoyage et Fichiers orphelins : derniers résultats, sans nouveau calcul.
  app.get(
    '/api/tableau-de-bord/widget/reclaimable',
    { config: { access: 'admin' }, schema: { response: { 200: dashboardReclaimableSchema } } },
    (_request, reply) => {
      void reply.header('cache-control', 'no-store');
      return dashboardReclaimable(instance.cleanup.response(), instance.orphans.response());
    },
  );

  // Raccourcis du compte (lot 9.3) : lecture et enregistrement de la liste entière.
  app.get(
    '/api/tableau-de-bord/widget/shortcuts',
    { config: { access: 'user' }, schema: { response: { 200: homeShortcutsSchema } } },
    (request) => readHomeShortcuts(instance.db, userId(request)),
  );
  app.post(
    '/api/tableau-de-bord/raccourcis',
    {
      config: { access: 'user', audit: false },
      schema: { body: homeShortcutsSchema, response: { 200: homeShortcutsSchema } },
    },
    (request) => {
      saveHomeShortcuts(instance.db, userId(request), request.body);
      return readHomeShortcuts(instance.db, userId(request));
    },
  );
  // n° 37 : activité en cours (Tautulli, ou Tracearr selon la préférence) et historique récent.
  app.get(
    '/api/tableau-de-bord/widget/plex',
    { config: { access: 'user' }, schema: { response: { 200: dashboardActivitySchema } } },
    async (request): Promise<DashboardActivity> => {
      const source = resolveActivitySource(
        readResolvedPreferences(instance.db).display_activity_source,
        (service) => request.access.configured(service),
      );
      if (source === null) return { available: false, source: null, activity: null, history: [] };
      if (source === 'tracearr') {
        const client = new TracearrClient(httpFor(instance, 'tracearr'), instance.cache.store);
        const [activity, history] = await Promise.all([
          client.activity(true, true),
          cached(instance, 'tracearr_history', async () =>
            (await client.history(null, 8).catch(() => ({ rows: [] }))).rows.map((r) => ({
              title: r.title,
              grandparentTitle: null,
              episodeCode: null,
              year: r.year,
              mediaType: r.mediaType,
              poster: r.poster,
              userDisplayName: r.userDisplayName,
              watchedAt: r.watchedAt,
              ratingKey: null,
              quickLook: r.quickLook,
            })),
          ),
        ]);
        return { available: true, source, activity, history };
      }
      const client = new TautulliClient(httpFor(instance, 'tautulli'));
      const [activity, history] = await Promise.all([
        client.activity(true, true),
        cached(instance, 'plex_history', async () =>
          (await client.history(8, 0, '').catch(() => [])).map((r) => ({
            title: r.title,
            grandparentTitle: r.grandparentTitle,
            episodeCode: r.episodeCode,
            year: r.year,
            mediaType: r.mediaType,
            poster: r.poster,
            userDisplayName: r.userDisplayName,
            watchedAt: r.watchedAt,
            ratingKey: r.ratingKey,
            quickLook: null,
          })),
        ),
      ]);
      return { available: true, source, activity, history };
    },
  );

  // n° 38 : Transmission (vitesses, compteurs, téléchargements actifs).
  app.get(
    '/api/tableau-de-bord/widget/transmission',
    { config: { access: 'user' }, schema: { response: { 200: dashboardTransmissionSchema } } },
    async (request) => {
      if (!request.access.configured('transmission'))
        return { available: false, error: false, stats: null, active: [] };
      try {
        const client = torrentClient(instance, 'transmission');
        const torrents = await client.torrents();
        const active = torrents
          .filter((t) => t.state === 'downloading')
          .sort((a, b) => b.dlSpeed - a.dlSpeed)
          .slice(0, MAX_TRANSMISSION);
        return { available: true, error: false, stats: await client.stats(torrents), active };
      } catch (error) {
        request.log.warn({ err: error }, 'dashboard : Transmission en échec');
        return { available: true, error: true, stats: null, active: [] };
      }
    },
  );

  // n° 39 : lecture en cours sur Emby ; même widget pour Jellyfin (lot 28).
  for (const service of EMBY_FAMILY) {
    app.get(
      `/api/tableau-de-bord/widget/${service}`,
      { config: { access: 'user' }, schema: { response: { 200: dashboardMediaServerSchema } } },
      async (request) => {
        if (!request.access.configured(service)) return { available: false, activity: null };
        return {
          available: true,
          activity: await embyFamilyClient(instance, service).activity(true, true),
        };
      },
    );
  }

  // n° 40 : bandeau (mise en avant, statistiques des bibliothèques, sorties à 7 jours).
  app.get(
    '/api/tableau-de-bord/widget/hero',
    { config: { access: 'user' }, schema: { response: { 200: dashboardHeroSchema } } },
    async (request) => {
      const scope = request.access;
      const [movies, series, trend, coming] = await Promise.all([
        collectMovies(instance, scope),
        collectSeries(instance, scope),
        trending(scope),
        libraries(scope) ? upcoming(scope) : Promise.resolve([]),
      ]);
      return {
        spotlight: pickHeroSpotlight(movies, trend),
        stats: {
          films: movies.length === 0 ? null : movies.length,
          series: series.length === 0 ? null : series.length,
        },
        upcomingCount: coming.length,
      };
    },
  );

  // Lot 13 : octets téléchargés par jour sur 30 jours, d'après les clients configurés et lisibles.
  app.get(
    '/api/tableau-de-bord/widget/downloads',
    { config: { access: 'user' }, schema: { response: { 200: dashboardDownloadsSchema } } },
    async (request): Promise<DashboardDownloads> => {
      const torrents = TORRENT_CLIENTS.filter((id) => request.access.configured(id));
      const usenet = USENET_CLIENTS.filter((id) => request.access.configured(id));
      if (torrents.length + usenet.length === 0)
        return { available: false, days: [], total: 0, average: 0, clients: [] };
      const cacheKey = `dash.downloads${request.access.cacheKey}`;
      const hit = instance.cache.store.get(cacheKey);
      if (hit !== undefined) return hit as DashboardDownloads;
      const since = periodStart(nowDate().getTime());
      const read = async (
        id: DashboardDownloads['clients'][number]['id'],
        load: () => Promise<CompletedItem[]>,
      ) => {
        try {
          return { id, ok: true, items: await load() };
        } catch (error) {
          request.log.warn({ err: error, service: id }, 'dashboard : téléchargements en échec');
          return { id, ok: false, items: [] as CompletedItem[] };
        }
      };
      const results = await Promise.all([
        ...torrents.map((id) =>
          read(id, async () =>
            (await torrentClient(instance, id).torrents())
              .filter((t) => t.progress >= 100)
              .map((t) => ({ client: id, completedAt: t.completedOn, bytes: t.size })),
          ),
        ),
        ...usenet.map((id) =>
          read(id, async () => {
            const client = usenetClient(instance, id);
            const items: CompletedItem[] = [];
            // Historique du plus récent au plus ancien : arrêt au début de la période.
            for (let offset = 0; offset < USENET_HISTORY_MAX; offset += USENET_HISTORY_PAGE) {
              const page = await client.historyPage(offset, USENET_HISTORY_PAGE);
              for (const item of page.items)
                if (item.status === 'completed')
                  items.push({ client: id, completedAt: item.completedAt, bytes: item.size });
              const oldest = page.items.at(-1)?.completedAt ?? null;
              if (
                page.items.length < USENET_HISTORY_PAGE ||
                offset + USENET_HISTORY_PAGE >= page.total ||
                (oldest !== null && oldest < since)
              )
                break;
            }
            return items;
          }),
        ),
      ]);
      const days = bytesPerDay(
        results.flatMap((r) => r.items),
        today(),
        timezone(),
      );
      const total = days.reduce((sum, d) => sum + d.bytes, 0);
      const value: DashboardDownloads = {
        available: true,
        days,
        total,
        average: days.length === 0 ? 0 : Math.round(total / days.length),
        clients: results.map(({ id, ok }) => ({ id, ok })),
      };
      if (results.every((r) => r.ok)) instance.cache.store.set(cacheKey, value, STATS_CACHE_TTL_MS);
      return value;
    },
  );

  // Lot 13 : disques des dossiers racines Radarr et Sonarr (instances lisibles).
  app.get(
    '/api/tableau-de-bord/widget/disks',
    { config: { access: 'user' }, schema: { response: { 200: dashboardDisksSchema } } },
    async (request): Promise<DashboardDisks> => {
      if (!libraries(request.access)) return { available: false, disks: [], failed: [] };
      const cacheKey = `dash.disks${request.access.cacheKey}`;
      const hit = instance.cache.store.get(cacheKey);
      if (hit !== undefined) return hit as DashboardDisks;
      const rows = [
        ...request.access.instances('radarr').map((row) => ({
          service: 'radarr' as const,
          row,
          client: radarrClient(instance, row),
        })),
        ...request.access.instances('sonarr').map((row) => ({
          service: 'sonarr' as const,
          row,
          client: sonarrClient(instance, row),
        })),
      ];
      const failed: string[] = [];
      const sources = await Promise.all(
        rows.map(async ({ service, row, client }) => {
          try {
            const [disks, roots] = await Promise.all([client.diskSpace(), client.rootFolders()]);
            return {
              service,
              instance: row.name,
              disks,
              roots: roots.map((r) => r.path ?? '').filter((p) => p !== ''),
            };
          } catch (error) {
            request.log.warn({ err: error, instance: row.slug }, 'dashboard : disques en échec');
            failed.push(row.name);
            return null;
          }
        }),
      );
      const value: DashboardDisks = {
        available: true,
        disks: diskUsage(sources.filter((s) => s !== null)),
        failed,
      };
      if (failed.length === 0) instance.cache.store.set(cacheKey, value, STATS_CACHE_TTL_MS);
      return value;
    },
  );

  const quickLookError = () =>
    new ApiError(404, 'NOT_FOUND', { details: { reason: 'dashboard.quicklook.error' } });

  // n° 41 : aperçu rapide d'un titre TMDB (tendances, watchlist).
  app.get(
    '/api/tableau-de-bord/quicklook/tmdb/:type/:id',
    {
      config: { access: 'user' },
      schema: { params: typeParams, response: { 200: quickLookDetailSchema } },
    },
    async (request): Promise<QuickLookDetail> => {
      const client = tmdb(request.access);
      if (client === null) throw quickLookError();
      const { type, id } = request.params;
      const isTv = type === 'tv';
      const data = await (isTv ? client.tv(id) : client.movie(id)).catch(() => ({}));
      if (!int(obj(data).id)) throw quickLookError();
      const d = obj(data);
      const date = str(isTv ? d.first_air_date : d.release_date) ?? '';
      const ended = isTv && ['Ended', 'Canceled'].includes(str(d.status) ?? '');
      const match = await libraryMatch(instance, type, id, request.access);
      const day = today();
      const networks = Array.isArray(d.networks) ? d.networks : [];
      return {
        title: str(d.title) ?? str(d.name) ?? '—',
        year: date.length >= 4 ? Number(date.slice(0, 4)) : null,
        poster: tmdbImage(d.poster_path, 'w342'),
        backdrop: tmdbImage(d.backdrop_path, 'w1280'),
        overview: str(d.overview),
        genres: (Array.isArray(d.genres) ? d.genres : [])
          .map((g) => str(obj(g).name) ?? '')
          .slice(0, 4),
        rating: num(d.vote_average),
        runtime: isTv ? null : num(d.runtime),
        network: isTv ? str(obj(networks[0]).name) : null,
        seasons: isTv ? num(d.number_of_seasons) : null,
        status: match?.status ?? null,
        action: match
          ? { kind: 'manage', type: isTv ? 'series' : 'movie', slug: match.slug, id: match.id }
          : { kind: 'discover', type, id },
        inLibrary: match !== null,
        radarrId: !isTv && match ? match.id : null,
        sonarrId: isTv && match ? match.id : null,
        airStatus: isTv ? (ended ? 'ended' : 'continuing') : null,
        ...quickLookExtras(d, client.locale),
        tmdbId: id,
        tmdbType: type,
        posterPath: str(d.poster_path),
        releaseDates: isTv
          ? seriesReleaseChips(
              text(d.first_air_date),
              str(obj(d.next_episode_to_air).air_date),
              str(obj(d.last_episode_to_air).air_date),
              ended,
              day,
            )
          : tmdbMovieReleaseChips(
              Array.isArray(obj(d.release_dates).results)
                ? (obj(d.release_dates).results as never[])
                : [],
              client.locale,
              day,
            ),
      };
    },
  );

  // n° 42 : aperçu rapide d'un titre d'une bibliothèque (instance exacte).
  app.get(
    '/api/tableau-de-bord/quicklook/:type/:slug/:id',
    {
      config: { access: 'user' },
      schema: { params: libraryParams, response: { 200: quickLookDetailSchema } },
    },
    async (request): Promise<QuickLookDetail> => {
      const { type, slug, id } = request.params;
      if (!request.access.can(type === 'series' ? 'sonarr' : 'radarr', slug))
        throw quickLookError();
      const row = await findLibraryRow(instance, type, slug, id, request.access);
      if (row === null) throw quickLookError();
      const day = today();
      const base = {
        cast: [],
        providers: [],
        trailerKey: null,
        imdbId: row.item.imdbId,
        tmdbId: row.item.tmdbId,
        tmdbType: type === 'series' ? ('tv' as const) : ('movie' as const),
        posterPath: null,
        inLibrary: true,
        action: { kind: 'manage' as const, type, slug: row.slug, id },
      };
      if (row.kind === 'series') {
        const s = row.item;
        const ended = s.ended || s.status === 'ended';
        return {
          ...base,
          title: s.title || '—',
          year: s.year,
          poster: tmdbSized(s.poster, 'w342'),
          backdrop: tmdbSized(s.fanart, 'w1280'),
          overview: s.overview,
          genres: s.genres.slice(0, 4),
          rating: s.ratings,
          runtime: null,
          network: s.network,
          seasons: null,
          status: s.monitored ? 'monitored' : 'missing',
          radarrId: null,
          sonarrId: id,
          airStatus: ended ? 'ended' : 'continuing',
          releaseDates: seriesReleaseChips(
            s.firstAired,
            s.nextAiring,
            s.previousAiring,
            ended,
            day,
          ),
        };
      }
      const m = row.item;
      return {
        ...base,
        title: m.title || '—',
        year: m.year,
        poster: tmdbSized(m.poster, 'w342'),
        backdrop: tmdbSized(m.fanart, 'w1280'),
        overview: m.overview,
        genres: m.genres.slice(0, 4),
        rating: m.ratings,
        runtime: m.runtime,
        network: null,
        seasons: null,
        status: m.hasFile ? 'downloaded' : m.monitored ? 'monitored' : 'missing',
        radarrId: id,
        sonarrId: null,
        airStatus: null,
        releaseDates: movieReleaseChips(m.inCinemasAt, m.digitalAt, m.physicalAt, day),
      };
    },
  );
};

type LibraryRow =
  { kind: 'movie'; item: Movie; slug: string } | { kind: 'series'; item: Series; slug: string };

/**
 * Ligne d'une bibliothèque pour l'aperçu : l'agrégat en cache d'abord (aucun
 * appel sur un dashboard chaud, l'instance demandée de préférence), sinon
 * lecture directe de l'instance.
 */
async function findLibraryRow(
  app: FastifyInstance,
  type: 'movie' | 'series',
  slug: string,
  id: number,
  scope: AccessScope,
): Promise<LibraryRow | null> {
  const pick = <T extends { id: number | null }>(rows: Owned<T>[]): Owned<T> | null =>
    rows.find((r) => r.item.id === id && r.slug === slug) ??
    rows.find((r) => r.item.id === id) ??
    null;
  if (type === 'series') {
    const hit = pick(await collectSeries(app, scope));
    if (hit) return { kind: 'series', item: hit.item, slug: hit.slug };
    const row = getInstanceBySlug(app.db, 'sonarr', slug);
    if (!row?.enabled) return null;
    const item = await sonarrClient(app, row)
      .series(id)
      .catch(() => null);
    return item === null ? null : { kind: 'series', item, slug };
  }
  const hit = pick(await collectMovies(app, scope));
  if (hit) return { kind: 'movie', item: hit.item, slug: hit.slug };
  const row = getInstanceBySlug(app.db, 'radarr', slug);
  if (!row?.enabled) return null;
  const item = await radarrClient(app, row)
    .movie(id)
    .catch(() => null);
  return item === null ? null : { kind: 'movie', item, slug };
}

/** Titre TMDB présent dans une bibliothèque (lien « Gérer » et badge d'état), sinon `null`. */
async function libraryMatch(
  app: FastifyInstance,
  type: 'movie' | 'tv',
  tmdbId: number,
  scope: AccessScope,
): Promise<{ slug: string; id: number; status: 'downloaded' | 'monitored' | 'missing' } | null> {
  if (type === 'movie') {
    const hit = (await collectMovies(app, scope)).find(
      (m) => m.item.tmdbId === tmdbId && m.item.id !== null,
    );
    if (hit?.item.id == null) return null;
    const status = hit.item.hasFile ? 'downloaded' : hit.item.monitored ? 'monitored' : 'missing';
    return { slug: hit.slug, id: hit.item.id, status };
  }
  const hit = (await collectSeries(app, scope)).find(
    (s) => s.item.tmdbId === tmdbId && s.item.id !== null,
  );
  if (hit?.item.id == null) return null;
  return { slug: hit.slug, id: hit.item.id, status: hit.item.monitored ? 'monitored' : 'missing' };
}
