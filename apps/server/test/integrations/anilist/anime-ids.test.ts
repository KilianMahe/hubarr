// SPDX-License-Identifier: AGPL-3.0-or-later
// Table d'ids des animés de Fribb (#608, #610) : lecture du fichier (TVDB,
// IMDb, TMDB), saison la plus ancienne retenue, cache de 24 h, échec sans
// perte de la table précédente.

import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ANIME_IDS_RETRY_MS,
  ANIME_IDS_TTL_MS,
  AnimeIdsTable,
  parseAnimeIds,
} from '../../../src/integrations/anilist/anime-ids';
import { HttpClient, ServiceHealthCache } from '../../../src/integrations/http';
import { fakeUpstream, type FakeUpstream } from '../../modules/torrents/torrent-env';

describe('lecture du fichier', () => {
  it('ids TVDB, IMDb et TMDB ; fiches sans id AniList ou sans id utile ignorées', () => {
    const index = parseAnimeIds([
      {
        type: 'TV',
        anidb_id: 19479,
        anilist_id: 196187,
        imdb_id: ['tt37614297', 'bruit'],
        themoviedb_id: { tv: 296286 },
        tvdb_id: 483430,
        season: { tvdb: 1, tmdb: 1 },
      },
      // Suite : saison TVDB 2 ; TMDB en liste.
      { anilist_id: 11, tvdb_id: 100, season: { tvdb: 2 }, themoviedb_id: { tv: [7, 8] } },
      // Sans saison : inconnue.
      { anilist_id: 21, tvdb_id: 81797, imdb_id: ['tt0388629'] },
      // Spéciaux avant la saison normale dans le fichier : la saison 1 l'emporte.
      { anilist_id: 13, tvdb_id: 300, season: { tvdb: 0 } },
      { anilist_id: 13, tvdb_id: 301, season: { tvdb: 1 } },
      // Film (TMDB `movie`), sans id AniList, sans aucun id : ignorés.
      { anilist_id: 14, themoviedb_id: { movie: [5] } },
      { anidb_id: 1, tvdb_id: 400 },
      { anilist_id: 15 },
      'bruit',
    ]);
    expect([...index.entries()]).toEqual([
      [196187, { tvdbId: 483430, tvdbSeason: 1, imdbIds: ['tt37614297'], tmdbTvId: 296286 }],
      [11, { tvdbId: 100, tvdbSeason: 2, imdbIds: [], tmdbTvId: 7 }],
      [21, { tvdbId: 81797, tvdbSeason: null, imdbIds: ['tt0388629'], tmdbTvId: null }],
      [13, { tvdbId: 301, tvdbSeason: 1, imdbIds: [], tmdbTvId: null }],
    ]);
    expect(parseAnimeIds(null).size).toBe(0);
    expect(parseAnimeIds({ '1': { anilist_id: 1, tvdb_id: 2 } }).size).toBe(0);
  });
});

describe('table en cache', () => {
  const ORIGIN = 'http://ids.test';
  let agent: MockAgent;
  let up: FakeUpstream;
  let now: number;
  let errors: number;
  let table: AnimeIdsTable;

  beforeEach(() => {
    agent = new MockAgent();
    agent.disableNetConnect();
    up = fakeUpstream(agent, ORIGIN);
    now = 0;
    errors = 0;
    const health = new ServiceHealthCache();
    table = new AnimeIdsTable({
      source: () => ({
        client: new HttpClient({ service: 'anilist', baseUrl: ORIGIN, health, dispatcher: agent }),
        path: '/anime-list-full.json',
      }),
      now: () => now,
      onError: () => {
        errors += 1;
      },
    });
  });
  afterEach(async () => {
    await agent.close();
  });

  const file = (tvdbId: number) =>
    JSON.stringify([{ tvdb_id: tvdbId, season: { tvdb: 1 }, anilist_id: 10 }]);

  it('chargée une fois (texte brut), relue après 24 h', async () => {
    up.on('GET /anime-list-full.json', { text: file(100) });
    const [a, b] = await Promise.all([table.get(), table.get()]);
    expect(a?.get(10)?.tvdbId).toBe(100);
    expect(b).toBe(a);
    expect(up.callsTo('GET /anime-list-full.json')).toHaveLength(1);
    up.on('GET /anime-list-full.json', { text: file(200) });
    now += ANIME_IDS_TTL_MS;
    expect((await table.get())?.get(10)?.tvdbId).toBe(200);
  });

  it('échec : table précédente gardée, nouvel essai au bout de 10 minutes', async () => {
    up.on('GET /anime-list-full.json', { status: 503, text: 'down' });
    expect(await table.get()).toBeNull();
    expect(errors).toBe(1);
    up.on('GET /anime-list-full.json', { text: file(100) });
    expect(await table.get()).toBeNull();
    now += ANIME_IDS_RETRY_MS;
    expect((await table.get())?.get(10)?.tvdbId).toBe(100);
    up.on('GET /anime-list-full.json', { text: '{}' });
    now += ANIME_IDS_TTL_MS;
    expect((await table.get())?.get(10)?.tvdbId).toBe(100);
    expect(errors).toBe(2);
  });
});
