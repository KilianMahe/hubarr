// SPDX-License-Identifier: AGPL-3.0-or-later
// Recherche globale de la barre du haut (P4.5) : `MediaController::globalSearch`
// et `globalSearchOnline`, sous `/api/medias/:slug/search` (n° 232, 233).
// Résultats limités aux instances que le compte peut lire (admins : toutes).
//
// - Locale (lot 37) : index des bibliothèques de **toutes** les instances
//   actives, films (Radarr), séries (Sonarr), artistes (Lidarr) et livres
//   (Chaptarr), gardé 60 s en mémoire avec ses titres déjà normalisés.
//   Correspondance tolérante aux accents et aux fautes de frappe (`fuzzy.ts`) ;
//   l'auteur et le cycle d'un livre comptent aussi, après les titres. Filtres
//   par type et par état (fichiers présents ou non) ; une année en fin de
//   requête (« dune 2021 ») filtre aussi, sauf si aucun titre de cette année
//   ne correspond (« 1917 », « blade runner 2049 »). Pas de rapprochement par
//   fautes de frappe quand un titre est identique. 16 résultats, avec le
//   statut des sous-titres (Bazarr) ; sans résultat, « Vouliez-vous dire… »
//   propose le titre le plus proche de la bibliothèque.
// - En ligne : recherche Radarr (instance du slug, sinon par défaut) et Sonarr
//   (instance par défaut), 6 de chaque ; pour un utilisateur, la première
//   instance lisible si celle-ci lui est fermée.
//
// Écart : « déjà dans la bibliothèque » d'un résultat en ligne
// compare l'id TMDB (film) ou TheTVDB (série) à toutes les instances, au lieu
// de l'id interne renvoyé par l'instance interrogée.

import {
  bookImagePath,
  globalSearchQuerySchema,
  localSearchQuerySchema,
  localSearchResponseSchema,
  musicImagePath,
  onlineSearchResponseSchema,
  type LocalSearchHit,
  type LocalSearchQuery,
  type LocalSearchResponse,
  type OnlineSearchHit,
} from '@hubarr/shared';
import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import type { ZodTypeProvider } from '../../http/zod';
import type { InstanceRow } from '../instances/instances';
import type { AccessScope } from '../users/access-scope';
import { collectArtists, collectMovies, collectSeries } from '../media/library';
import { isServiceConfigured } from '../services/config';
import { radarrClient, sonarrClient } from '../services/clients';
import { fuzzyRank, type Rankable } from './fuzzy';
import { normalize, splitYear, suggest } from './ranker';

const INDEX_TTL_MS = 60_000;
const INDEX_KEY = 'search.index.v2';
const MAX_LOCAL = 16;
const MAX_ONLINE = 6;

type Service = 'radarr' | 'sonarr' | 'lidarr' | 'chaptarr';

export interface IndexRow extends Rankable {
  hit: Omit<LocalSearchHit, 'match' | 'subtitle'>;
  service: Service;
  tmdbId: number | null;
  tvdbId: number | null;
}

/** Titres normalisés distincts et non vides. */
const keysOf = (...titles: (string | null | undefined)[]): string[] => [
  ...new Set(titles.flatMap((t) => (t ? [normalize(t)] : [])).filter((t) => t !== '')),
];

const yearOfDate = (date: string | null): number | null =>
  date !== null && /^\d{4}/.test(date) ? Number(date.slice(0, 4)) : null;

async function collectBooks(app: FastifyInstance): Promise<IndexRow[]> {
  if (!isServiceConfigured(app.db, 'chaptarr')) return [];
  try {
    const { books } = await app.cache.books.get();
    return books.map((book) => ({
      service: 'chaptarr' as const,
      tmdbId: null,
      tvdbId: null,
      title: book.title,
      keys: keysOf(book.title),
      secondary: keysOf(book.authorName, book.seriesTitle),
      hit: {
        type: 'livre' as const,
        id: book.id,
        title: book.title,
        originalTitle: null,
        detail: book.authorName,
        year: yearOfDate(book.releaseDate),
        hasFile: book.bookFileCount > 0,
        poster: bookImagePath('book', book.id, book.cover, 250),
        inLibrary: true as const,
        instance: null,
      },
    }));
  } catch (error) {
    app.log.warn({ err: error }, 'bibliothèque chaptarr indisponible');
    return [];
  }
}

async function searchIndex(app: FastifyInstance): Promise<IndexRow[]> {
  const cached = app.cache.store.get(INDEX_KEY);
  if (cached !== undefined) return cached as IndexRow[];
  const [movies, series, artists, books] = await Promise.all([
    collectMovies(app),
    collectSeries(app),
    collectArtists(app),
    collectBooks(app),
  ]);
  const rows: IndexRow[] = [];
  for (const { item, slug, instanceName } of movies) {
    if (item.id === null) continue;
    rows.push({
      service: 'radarr',
      tmdbId: item.tmdbId,
      tvdbId: null,
      title: item.title,
      keys: keysOf(item.title, item.originalTitle, item.sortTitle),
      hit: {
        type: 'film',
        id: item.id,
        title: item.title,
        originalTitle: item.originalTitle,
        detail: null,
        year: item.year,
        hasFile: item.hasFile,
        poster: item.poster,
        inLibrary: true,
        instance: { slug, name: instanceName },
      },
    });
  }
  for (const { item, slug, instanceName } of series) {
    if (item.id === null) continue;
    rows.push({
      service: 'sonarr',
      tmdbId: item.tmdbId,
      tvdbId: item.tvdbId,
      title: item.title,
      keys: keysOf(item.title, item.sortTitle),
      hit: {
        type: 'serie',
        id: item.id,
        title: item.title,
        originalTitle: null,
        detail: null,
        year: item.year,
        // Une série compte « avec fichiers » dès son premier épisode présent.
        hasFile: item.episodeFileCount > 0,
        poster: item.poster,
        inLibrary: true,
        instance: { slug, name: instanceName },
      },
    });
  }
  for (const { item, slug, instanceName } of artists) {
    rows.push({
      service: 'lidarr',
      tmdbId: null,
      tvdbId: null,
      title: item.name,
      keys: keysOf(item.name, item.sortName),
      hit: {
        type: 'artiste',
        id: item.id,
        title: item.name,
        originalTitle: null,
        detail: item.disambiguation,
        year: null,
        hasFile: item.trackFileCount > 0,
        poster: musicImagePath(slug, 'artist', item.id, item.poster, 250),
        inLibrary: true,
        instance: { slug, name: instanceName },
      },
    });
  }
  rows.push(...books);
  // Un index vide (tout en panne) n'est pas gardé : la recherche suivante réessaie.
  if (rows.length > 0) app.cache.store.set(INDEX_KEY, rows, INDEX_TTL_MS);
  return rows;
}

/** Lignes de l'index des instances que le compte peut lire. */
function visibleRows(rows: IndexRow[], scope: AccessScope): IndexRow[] {
  if (scope.admin) return rows;
  return rows.filter((row) => scope.can(row.service, row.hit.instance?.slug ?? null));
}

/**
 * Recherche locale : filtres de type et d'état, année reconnue en fin de
 * requête, correspondance tolérante, « Vouliez-vous dire… » sans résultat.
 */
export function searchLocal(
  rows: readonly IndexRow[],
  query: Pick<LocalSearchQuery, 'q' | 'type' | 'state'>,
  now = new Date(),
): {
  items: (IndexRow & { match: LocalSearchHit['match'] })[];
  suggestion: string | null;
  year: number | null;
} {
  const term = query.q.trim();
  const pool = rows.filter(
    (row) =>
      (query.type === 'all' || row.hit.type === query.type) &&
      (query.state === 'all' || row.hit.hasFile === (query.state === 'available')),
  );
  const rank = (text: string, year: number | null) =>
    fuzzyRank(year === null ? pool : pool.filter((row) => row.hit.year === year), text);
  const [text, year] = splitYear(term, now);
  let ranked = year === null ? [] : rank(text, year);
  const appliedYear = ranked.length > 0 ? year : null;
  if (appliedYear === null) ranked = rank(term, null);
  // Un titre identique rend inutiles les rapprochements par fautes de frappe
  // (« mort » ne propose pas « Port » ni « Fort »).
  if (ranked[0]?.scored.match === 'exact') {
    ranked = ranked.filter((row) => row.scored.match !== 'fuzzy');
  }
  const items = ranked.slice(0, MAX_LOCAL).map((row) => ({ ...row, match: row.scored.match }));
  const suggestion =
    items.length === 0
      ? suggest(
          term,
          pool.map((row) => row.title),
          true,
        )
      : null;
  return { items, suggestion, year: appliedYear };
}

/** Instance du slug, sinon la par défaut, sinon la première (parmi les actives et lisibles). */
function pickInstance(rows: InstanceRow[], slug: string | null): InstanceRow | null {
  return (
    rows.find((row) => row.slug === slug) ?? rows.find((row) => row.isDefault) ?? rows[0] ?? null
  );
}

export const searchRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  const params = z.object({ slug: z.string().min(1).max(100) });

  app.get(
    '/api/medias/:slug/search',
    {
      config: { access: 'user' },
      schema: {
        params,
        querystring: localSearchQuerySchema,
        response: { 200: localSearchResponseSchema },
      },
    },
    async (request): Promise<LocalSearchResponse> => {
      if (request.query.q.trim().length < 2) return { items: [], suggestion: null, year: null };
      const index = visibleRows(await searchIndex(instance), request.access);
      const { items, suggestion, year } = searchLocal(index, request.query);
      const bazarr = request.access.can('bazarr', null);
      const movies = instance.cache.bazarr.movieStatusMap();
      const series = instance.cache.bazarr.seriesStatusMap();
      return {
        suggestion,
        year,
        items: items.map(({ hit, match }): LocalSearchHit => {
          if (!bazarr || (hit.type !== 'film' && hit.type !== 'serie')) return { ...hit, match };
          const map = hit.type === 'film' ? movies : series;
          const status = map.state === 'ready' ? map.items[String(hit.id)] : undefined;
          return status === undefined || status.state === 'hidden'
            ? { ...hit, match }
            : { ...hit, match, subtitle: status };
        }),
      };
    },
  );

  app.get(
    '/api/medias/:slug/search/online',
    {
      config: { access: 'user' },
      schema: {
        params,
        querystring: globalSearchQuerySchema,
        response: { 200: onlineSearchResponseSchema },
      },
    },
    async (request) => {
      const term = request.query.q.trim();
      if (term.length < 2) return [];
      const index = visibleRows(await searchIndex(instance), request.access);
      const movieIds = new Set(index.filter((r) => r.hit.type === 'film').map((r) => r.tmdbId));
      const seriesIds = new Set(index.filter((r) => r.hit.type === 'serie').map((r) => r.tvdbId));
      const radarr = pickInstance(request.access.instances('radarr'), request.params.slug);
      const sonarr = pickInstance(request.access.instances('sonarr'), null);

      const [movies, series] = await Promise.all([
        radarr?.enabled
          ? radarrClient(instance, radarr)
              .lookupMovies(term)
              .catch((error: unknown) => {
                request.log.warn({ err: error }, 'recherche en ligne Radarr en échec');
                return [];
              })
          : [],
        sonarr?.enabled
          ? sonarrClient(instance, sonarr)
              .lookup(term)
              .catch((error: unknown) => {
                request.log.warn({ err: error }, 'recherche en ligne Sonarr en échec');
                return [];
              })
          : [],
      ]);
      const results: OnlineSearchHit[] = [];
      for (const m of movies.slice(0, MAX_ONLINE)) {
        const id = m.tmdbId ?? m.id ?? 0;
        results.push({
          type: 'film',
          id,
          tmdbId: m.tmdbId,
          tvdbId: null,
          title: m.title || '—',
          year: m.year,
          poster: m.poster,
          hasFile: m.hasFile,
          inLibrary: m.tmdbId !== null && movieIds.has(m.tmdbId),
        });
      }
      for (const s of series.slice(0, MAX_ONLINE)) {
        results.push({
          type: 'serie',
          id: s.tvdbId ?? s.id ?? 0,
          tmdbId: s.tmdbId,
          tvdbId: s.tvdbId,
          title: s.title || '—',
          year: s.year,
          poster: s.poster,
          hasFile: false,
          inLibrary: s.tvdbId !== null && seriesIds.has(s.tvdbId),
        });
      }
      return results;
    },
  );
};
