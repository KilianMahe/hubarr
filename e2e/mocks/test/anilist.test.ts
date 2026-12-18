// SPDX-License-Identifier: AGPL-3.0-or-later
// Faux AniList (#608) : saison paginée à l'année demandée, affiches, table de
// correspondance de Kometa servie en texte, limite de requêtes simulée, et
// candidats animés du faux Sonarr.

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildMocks } from '../src/app';
import { SONARR_API_KEY } from '../src/sonarr/routes';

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
    expect(ids).toEqual([9001, 9002, 9003, 9004, 9005, 9006]);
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
  });
});
