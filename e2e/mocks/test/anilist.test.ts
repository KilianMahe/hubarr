// SPDX-License-Identifier: AGPL-3.0-or-later
// Faux AniList (#608) : saison paginée à l'année demandée, affiches, table de
// correspondance de Kometa servie en texte, limite de requêtes simulée,
// candidats animés du faux Sonarr, et animés du faux TMDB pour le
// rapprochement manuel (#633).

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildMocks } from '../src/app';
import { SONARR_API_KEY } from '../src/sonarr/routes';
import { TMDB_KEY } from '../src/tmdb/routes';

let app: ReturnType<typeof buildMocks>;
beforeEach(async () => {
  app = buildMocks();
  await app.inject({ method: 'POST', url: '/anilist/__reset' });
});
afterEach(async () => {
  await app.inject({ method: 'POST', url: '/anilist/__reset' });
  await app.close();
});

interface PageBody {
  data: {
    Page: { pageInfo: { hasNextPage: boolean }; media: { id: number; seasonYear: number }[] };
  };
}

const page = (n: number) =>
  app.inject({
    method: 'POST',
    url: '/anilist/graphql/',
    payload: { query: 'query', variables: { season: 'WINTER', seasonYear: 2031, page: n } },
  });

describe('faux AniList', () => {
  it('saison par pages de deux, à l’année demandée', async () => {
    const ids: number[] = [];
    for (let n = 1; ; n += 1) {
      const body = (await page(n)).json<PageBody>();
      ids.push(...body.data.Page.media.map((m) => m.id));
      expect(body.data.Page.media.every((m) => m.seasonYear === 2031)).toBe(true);
      if (!body.data.Page.pageInfo.hasNextPage) break;
    }
    expect(ids).toEqual([9001, 9002, 9003, 9004, 9005, 9006, 9007, 9008]);
  });

  it('limite de requêtes simulée, puis rétablie', async () => {
    await app.inject({ method: 'POST', url: '/anilist/__state', payload: { rateLimited: 1 } });
    const limited = await page(1);
    expect(limited.statusCode).toBe(429);
    expect(limited.headers['retry-after']).toBe('1');
    expect((await page(1)).statusCode).toBe(200);
  });

  it('affiche et table de correspondance', async () => {
    const cover = await app.inject({
      method: 'GET',
      url: '/anilist/covers/medium/bx9001-mock.png',
    });
    expect(cover.headers['content-type']).toBe('image/png');
    const ids = await app.inject({ method: 'GET', url: '/anilist/anime-list-full.json' });
    expect(ids.headers['content-type']).toContain('text/plain');
    expect(ids.json<{ anilist_id?: number }[]>()[0]?.anilist_id).toBe(9001);
  });

  it('candidats animés du faux Sonarr, par id TVDB ou par titre', async () => {
    const lookup = async (term: string) =>
      (
        await app.inject({
          method: 'GET',
          url: `/sonarr/api/v3/series/lookup?term=${encodeURIComponent(term)}`,
          headers: { 'x-api-key': SONARR_API_KEY },
        })
      ).json<{ tvdbId: number }[]>();
    expect((await lookup('tvdb:91001')).map((s) => s.tvdbId)).toEqual([91_001]);
    expect((await lookup('Hoshizora Kitchen')).map((s) => s.tvdbId)).toEqual([91_004, 91_005]);
    // « Moonlit Bakery » (9007) : introuvable par ses titres, trouvé par son id TVDB.
    expect(await lookup('Moonlit Bakery')).toEqual([]);
    expect(await lookup('Tsukiakari Bakery')).toEqual([]);
    expect((await lookup('tvdb:91007')).map((s) => s.tvdbId)).toEqual([91_007]);
  });

  it('animés du faux TMDB : recherche de séries, fiche et `/find`', async () => {
    const tmdb = async <T>(path: string) =>
      (
        await app.inject({
          method: 'GET',
          url: `/tmdb/3${path}${path.includes('?') ? '&' : '?'}api_key=${TMDB_KEY}`,
        })
      ).json<T>();
    const found = await tmdb<{ results: { id: number }[] }>('/search/tv?query=moonlit');
    expect(found.results.map((r) => r.id)).toEqual([9701, 9702]);
    const ids = async (id: number) =>
      (await tmdb<{ external_ids: { tvdb_id: number | null } }>(`/tv/${String(id)}`)).external_ids;
    expect(await ids(9701)).toEqual({ tvdb_id: 91_007 });
    expect(await ids(9702)).toEqual({ tvdb_id: null });
    expect(await ids(9601)).toEqual({ tvdb_id: 81_000 + 9601 });
    const find = (id: number) =>
      tmdb<{ tv_results: { id: number }[] }>(`/find/${String(id)}?external_source=tvdb_id`);
    expect((await find(91_007)).tv_results.map((r) => r.id)).toEqual([9701]);
    expect((await find(81_000 + 9601)).tv_results).toEqual([]);
  });
});
