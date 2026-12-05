// SPDX-License-Identifier: AGPL-3.0-or-later
// Calcul du résumé de la semaine (lot 39), pour la page `/resume-semaine` et la
// notification `weekly_digest`.
//
// - Ajouts : l'historique des imports des sept derniers jours de chaque
//   instance lisible (`/history/since`) — films Radarr et épisodes Sonarr
//   (`downloadFolderImported`), pistes Lidarr (`trackFileImported`, groupées
//   par album), livres Chaptarr (`bookFileImported`). Titres et affiches des
//   films et séries viennent de la bibliothèque en cache (l'historique ne les
//   porte pas sans `include…`) ; albums et livres, de l'historique lui-même.
//   Une instance en panne est nommée dans `failed`, sans vider la section.
// - Les plus regardés : résumé sur sept jours d'une seule source, Tracearr, à
//   défaut Tautulli, à défaut Plex. Le classement des spectateurs et des
//   clients n'est pas renvoyé : la page est ouverte à tous les comptes.
//
// `scope` : périmètre du compte (page) ; `null` : tout (notification).

import {
  WEEKLY_DIGEST_DAYS,
  WEEKLY_DIGEST_ITEM_LIMIT,
  WEEKLY_DIGEST_WATCH_SOURCES,
  bookImagePath,
  musicImagePath,
  type InstanceType,
  type WatchSummary,
  type WeeklyDigest,
  type WeeklyDigestAdditions,
  type WeeklyDigestItem,
  type WeeklyDigestWatchSource,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { coverFile as chaptarrCover } from '../../integrations/chaptarr/normalize';
import { coverFile as lidarrCover } from '../../integrations/lidarr/normalize';
import { TautulliClient } from '../../integrations/activity/tautulli';
import { TracearrClient } from '../../integrations/activity/tracearr';
import { tmdbSized } from '../../integrations/tmdb/client';
import { httpFor } from '../activity/routes';
import { plexHistoryScan, plexWatchSummary } from '../activity/plex-history';
import { listEnabledInstances, type InstanceRow } from '../instances/instances';
import { collectMovies, collectSeries } from '../media/library';
import { chaptarrClient, lidarrClient, radarrClient, sonarrClient } from '../services/clients';
import { isServiceConfigured } from '../services/config';
import type { AccessScope } from '../users/access-scope';

const DAY_MS = 24 * 60 * 60_000;

/** Import d'un titre lu dans l'historique, avant regroupement. */
export interface ImportEvent {
  /** Clé de regroupement (`<slug>:<id>`). */
  key: string;
  id: number;
  slug: string | null;
  title: string;
  subtitle: string | null;
  poster: string | null;
  /** Date de l'import (ISO 8601). */
  date: string;
}

/**
 * Regroupe les imports par titre (épisodes d'une série, pistes d'un album) :
 * nombre de fichiers et dernier import ; du plus récent au plus ancien.
 */
export function groupImports(events: readonly ImportEvent[]): WeeklyDigestItem[] {
  const groups = new Map<string, WeeklyDigestItem>();
  for (const event of events) {
    const current = groups.get(event.key);
    if (current === undefined) {
      groups.set(event.key, {
        id: event.id,
        slug: event.slug,
        title: event.title,
        subtitle: event.subtitle,
        poster: event.poster,
        count: 1,
        importedAt: event.date,
      });
      continue;
    }
    current.count += 1;
    if (event.date > current.importedAt) current.importedAt = event.date;
  }
  return [...groups.values()].sort((a, b) => b.importedAt.localeCompare(a.importedAt));
}

/** Date ISO valide et dans la période, sinon `null`. */
function dateIn(value: string | null | undefined, sinceMs: number): string | null {
  if (typeof value !== 'string') return null;
  const ms = Date.parse(value);
  if (Number.isNaN(ms) || ms < sinceMs) return null;
  return new Date(ms).toISOString();
}

function section(
  available: boolean,
  items: WeeklyDigestItem[],
  total: number,
  failed: string[],
): WeeklyDigestAdditions {
  return { available, total, items: items.slice(0, WEEKLY_DIGEST_ITEM_LIMIT), failed };
}

const unavailable = (): WeeklyDigestAdditions => section(false, [], 0, []);

/** Instances actives lisibles (toutes sans périmètre). */
function instancesOf(app: FastifyInstance, type: InstanceType, scope: AccessScope | null) {
  return scope === null ? listEnabledInstances(app.db, type) : scope.instances(type);
}

/**
 * Lit les imports de chaque instance ; une instance en panne est ignorée et
 * nommée dans `failed`.
 */
async function perInstance(
  app: FastifyInstance,
  rows: readonly InstanceRow[],
  read: (row: InstanceRow) => Promise<ImportEvent[]>,
): Promise<{ events: ImportEvent[]; failed: string[] }> {
  const failed: string[] = [];
  const lists = await Promise.all(
    rows.map(async (row) => {
      try {
        return await read(row);
      } catch (error) {
        app.log.warn(
          { err: error, instance: row.slug },
          'résumé de la semaine : imports illisibles',
        );
        failed.push(row.name);
        return [];
      }
    }),
  );
  return { events: lists.flat(), failed };
}

async function movieAdditions(
  app: FastifyInstance,
  scope: AccessScope | null,
  since: Date,
): Promise<WeeklyDigestAdditions> {
  const rows = instancesOf(app, 'radarr', scope);
  if (rows.length === 0) return unavailable();
  const [movies, imports] = await Promise.all([
    collectMovies(app, scope ?? undefined),
    perInstance(app, rows, async (row) => {
      const records = await radarrClient(app, row).historySince(since, 'downloadFolderImported');
      return records.flatMap((record): ImportEvent[] => {
        const date = dateIn(record.date, since.getTime());
        const id = record.movieId ?? 0;
        if (date === null || id <= 0 || record.eventType !== 'downloadFolderImported') return [];
        return [
          {
            key: `${row.slug}:${id}`,
            id,
            slug: row.slug,
            title: '',
            subtitle: null,
            poster: null,
            date,
          },
        ];
      });
    }),
  ]);
  const library = new Map(movies.map(({ item, slug }) => [`${slug}:${item.id}`, item]));
  const events = imports.events.flatMap((event) => {
    const movie = library.get(event.key);
    // Film retiré de la bibliothèque depuis son import : ignoré.
    if (movie === undefined) return [];
    return [
      {
        ...event,
        title: movie.title || '—',
        subtitle: movie.year === null ? null : String(movie.year),
        poster: tmdbSized(movie.poster, 'w342'),
      },
    ];
  });
  const items = groupImports(events);
  return section(true, items, items.length, imports.failed);
}

async function episodeAdditions(
  app: FastifyInstance,
  scope: AccessScope | null,
  since: Date,
): Promise<WeeklyDigestAdditions> {
  const rows = instancesOf(app, 'sonarr', scope);
  if (rows.length === 0) return unavailable();
  const [series, imports] = await Promise.all([
    collectSeries(app, scope ?? undefined),
    perInstance(app, rows, async (row) => {
      const records = await sonarrClient(app, row).importsSince(since);
      return records.flatMap((record): ImportEvent[] => {
        const date = dateIn(record.date, since.getTime());
        const id = record.seriesId ?? 0;
        if (date === null || id <= 0 || record.eventType !== 'downloadFolderImported') return [];
        return [
          {
            key: `${row.slug}:${id}`,
            id,
            slug: row.slug,
            title: '',
            subtitle: null,
            poster: null,
            date,
          },
        ];
      });
    }),
  ]);
  const library = new Map(series.map(({ item, slug }) => [`${slug}:${item.id}`, item]));
  const events = imports.events.flatMap((event) => {
    const show = library.get(event.key);
    if (show === undefined) return [];
    return [{ ...event, title: show.title || '—', poster: tmdbSized(show.poster, 'w342') }];
  });
  // Total : les épisodes importés, pas les séries.
  return section(true, groupImports(events), events.length, imports.failed);
}

async function albumAdditions(
  app: FastifyInstance,
  scope: AccessScope | null,
  since: Date,
): Promise<WeeklyDigestAdditions> {
  const rows = instancesOf(app, 'lidarr', scope);
  if (rows.length === 0) return unavailable();
  const imports = await perInstance(app, rows, async (row) => {
    const records = await lidarrClient(app, row).importsSince(since);
    return records.flatMap((record): ImportEvent[] => {
      const date = dateIn(record.date, since.getTime());
      const id = record.albumId ?? 0;
      if (date === null || id <= 0 || record.eventType !== 'trackFileImported') return [];
      return [
        {
          key: `${row.slug}:${id}`,
          id,
          slug: row.slug,
          title: record.album?.title ?? '—',
          subtitle: record.artist?.artistName ?? null,
          poster: musicImagePath(
            row.slug,
            'album',
            id,
            lidarrCover(record.album?.images, 'cover'),
            250,
          ),
          date,
        },
      ];
    });
  });
  const items = groupImports(imports.events);
  return section(true, items, items.length, imports.failed);
}

async function bookAdditions(
  app: FastifyInstance,
  scope: AccessScope | null,
  since: Date,
): Promise<WeeklyDigestAdditions> {
  const readable =
    scope === null ? isServiceConfigured(app.db, 'chaptarr') : scope.configured('chaptarr');
  if (!readable) return unavailable();
  try {
    const records = await chaptarrClient(app).importsSince(since);
    const events = records.flatMap((record): ImportEvent[] => {
      const date = dateIn(record.date, since.getTime());
      const id = record.bookId ?? 0;
      if (date === null || id <= 0 || record.eventType !== 'bookFileImported') return [];
      return [
        {
          key: `chaptarr:${id}`,
          id,
          slug: null,
          title: record.book?.title ?? '—',
          subtitle: record.author?.authorName ?? null,
          poster: bookImagePath(
            'book',
            id,
            chaptarrCover(record.book?.images, ['cover', 'poster']),
            250,
          ),
          date,
        },
      ];
    });
    const items = groupImports(events);
    return section(true, items, items.length, []);
  } catch (error) {
    app.log.warn({ err: error }, 'résumé de la semaine : imports Chaptarr illisibles');
    return section(true, [], 0, ['Chaptarr']);
  }
}

/** Première source lisible et configurée des titres les plus regardés. */
export function watchSource(
  app: FastifyInstance,
  scope: AccessScope | null,
): WeeklyDigestWatchSource | null {
  return (
    WEEKLY_DIGEST_WATCH_SOURCES.find((service) =>
      scope === null ? isServiceConfigured(app.db, service) : scope.configured(service),
    ) ?? null
  );
}

async function watchSummary(
  app: FastifyInstance,
  source: WeeklyDigestWatchSource,
  nowMs: number,
): Promise<WatchSummary> {
  if (source === 'tracearr') {
    return new TracearrClient(httpFor(app, 'tracearr'), app.cache.store).summary(
      WEEKLY_DIGEST_DAYS,
      nowMs,
    );
  }
  if (source === 'tautulli') {
    return new TautulliClient(httpFor(app, 'tautulli')).summary(WEEKLY_DIGEST_DAYS);
  }
  const scan = await plexHistoryScan(app);
  if (scan === null) {
    return {
      range: WEEKLY_DIGEST_DAYS,
      available: false,
      totals: { plays: 0, watchTimeMs: 0, viewers: 0, transcodePercent: null },
      topUsers: [],
      topMovies: [],
      topShows: [],
      topClients: [],
      truncated: false,
    };
  }
  return plexWatchSummary(scan, WEEKLY_DIGEST_DAYS, Math.floor(nowMs / 1000));
}

async function watched(
  app: FastifyInstance,
  scope: AccessScope | null,
  nowMs: number,
): Promise<WeeklyDigest['watched']> {
  const source = watchSource(app, scope);
  if (source === null) return null;
  const summary = await watchSummary(app, source, nowMs).catch((error: unknown) => {
    app.log.warn({ err: error, service: source }, 'résumé de la semaine : visionnage illisible');
    return null;
  });
  if (summary === null) return null;
  // Ni spectateurs ni clients : la page est ouverte à tous les comptes.
  return { source, summary: { ...summary, topUsers: [], topClients: [] } };
}

/** Résumé des sept jours qui précèdent `nowMs`. */
export async function buildWeeklyDigest(
  app: FastifyInstance,
  scope: AccessScope | null,
  nowMs = Date.now(),
): Promise<WeeklyDigest> {
  const since = new Date(nowMs - WEEKLY_DIGEST_DAYS * DAY_MS);
  const [movies, episodes, albums, books, watch] = await Promise.all([
    movieAdditions(app, scope, since),
    episodeAdditions(app, scope, since),
    albumAdditions(app, scope, since),
    bookAdditions(app, scope, since),
    watched(app, scope, nowMs),
  ]);
  return {
    from: since.toISOString(),
    to: new Date(nowMs).toISOString(),
    additions: { movies, episodes, albums, books },
    watched: watch,
  };
}
