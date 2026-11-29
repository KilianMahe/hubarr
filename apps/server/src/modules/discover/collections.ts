// SPDX-License-Identifier: AGPL-3.0-or-later
// Onglet « Collections » de la découverte (plan des écarts D1) : collections
// TMDB des films possédés (collection connue de Radarr) et des films tendance
// (`belongs_to_collection` de leur fiche). Chaque collection est lue sur TMDB
// (nom, affiche, nombre de films), fiches et collections gardées par le cache
// du client TMDB ; l'ensemble est partagé une heure par périmètre d'accès.

import type { DiscoverCollection, DiscoverCollections } from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { tmdbImage, type TmdbClient } from '../../integrations/tmdb/client';
import { collectMovies } from '../media/library';
import type { AccessScope } from '../users/access-scope';
import { int, obj, objects, str } from './enrich';

const COLLECTIONS_TTL_MS = 3_600_000;
/** Collections montrées par rangée. */
export const OWNED_COLLECTIONS_MAX = 18;
export const TRENDING_COLLECTIONS_MAX = 12;
/** Appels TMDB simultanés. */
const PARALLEL = 6;

/** `task` sur chaque élément, `PARALLEL` à la fois ; un échec donne `null`. */
async function each<T, R>(
  items: readonly T[],
  task: (item: T) => Promise<R>,
): Promise<(R | null)[]> {
  const out: (R | null)[] = [];
  for (let start = 0; start < items.length; start += PARALLEL) {
    const chunk = items.slice(start, start + PARALLEL);
    out.push(...(await Promise.all(chunk.map((item) => task(item).catch(() => null)))));
  }
  return out;
}

/** Collection TMDB lue : nom, affiche, films ; possédés comptés dans `ownedIds`. */
async function describe(
  client: TmdbClient,
  id: number,
  ownedIds: ReadonlySet<number>,
): Promise<DiscoverCollection | null> {
  const data = await client.collection(id);
  const parts = objects(data.parts);
  if (parts.length === 0) return null;
  return {
    id,
    name: str(data.name) ?? '',
    poster: tmdbImage(data.poster_path, 'w342'),
    total: parts.length,
    owned: parts.filter((part) => ownedIds.has(int(part.id))).length,
  };
}

export function discoverCollections(
  app: FastifyInstance,
  client: TmdbClient,
  scope: AccessScope,
): Promise<DiscoverCollections> {
  return app.live.shared(`discover.collections${scope.cacheKey}`, COLLECTIONS_TTL_MS, async () => {
    const movies = await collectMovies(app, scope);
    const ownedIds = new Set<number>();
    const perCollection = new Map<number, number>();
    for (const { item } of movies) {
      if (item.tmdbId !== null && item.tmdbId > 0) ownedIds.add(item.tmdbId);
      const id = item.collection?.id ?? null;
      if (id !== null && id > 0) perCollection.set(id, (perCollection.get(id) ?? 0) + 1);
    }
    // Possédées : celles qui comptent le plus de films de la bibliothèque.
    const ownedCollectionIds = [...perCollection.entries()]
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .slice(0, OWNED_COLLECTIONS_MAX)
      .map(([id]) => id);
    // Tendances : collections des films tendance, hors celles déjà montrées.
    const trending = objects(obj(await client.trendingMovies().catch(() => ({}))).results);
    const fromTrending = await each(trending, async (movie) => {
      const detail = await client.movie(int(movie.id));
      return int(obj(detail.belongs_to_collection).id);
    });
    const shown = new Set(ownedCollectionIds);
    const trendingIds: number[] = [];
    for (const id of fromTrending) {
      if (id === null || id <= 0 || shown.has(id)) continue;
      shown.add(id);
      trendingIds.push(id);
      if (trendingIds.length >= TRENDING_COLLECTIONS_MAX) break;
    }
    const read = (ids: number[]) =>
      each(ids, (id) => describe(client, id, ownedIds)).then((list) =>
        list.filter((item): item is DiscoverCollection => item !== null),
      );
    const [owned, fromTrends] = await Promise.all([read(ownedCollectionIds), read(trendingIds)]);
    return { owned, trending: fromTrends };
  });
}
