// SPDX-License-Identifier: AGPL-3.0-or-later
// Rapprochement manuel d'une ligne « à vérifier » (#633) : recherche par titre
// ou par identifiant (TVDB, TMDB) dans Sonarr ou TMDB, conversion TMDB → TVDB
// par les ids externes, série déjà dans la bibliothèque, validation des
// critères, droits (Sonarr, et TMDB quand il est interrogé), TMDB non
// configuré. Sonarr et TMDB sont simulés.

import type { AnimeMatchResult, AnimeMatchResults } from '@hubarr/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { tmdbMatchResult } from '../../../src/modules/anime-season/manual-match';
import { libraryIndex } from '../../../src/modules/anime-season/matching';
import { mediaEnv, series, type MediaEnv } from '../media-env';

let env: MediaEnv | undefined;
afterEach(async () => {
  await env?.close();
  env = undefined;
});

const SONARR_LOOKUP: Record<string, unknown[]> = {
  hoshi: [
    { title: 'Hoshi', year: 2019, tvdbId: 504, tmdbId: 7504, firstAired: '2019-04-02', images: [] },
    { title: 'Hoshi Deluxe', year: 2027, tvdbId: 505, images: [] },
    { title: 'Sans TVDB', year: 2027, tvdbId: 0, images: [] },
  ],
  'tvdb:504': [{ title: 'Hoshi', year: 2019, tvdbId: 504, images: [] }],
  'tvdb:1001': [{ title: 'Series 1', year: 2001, tvdbId: 1001, images: [] }],
};

const tmdbTv = (id: number, extra: Record<string, unknown> = {}) => ({
  id,
  name: `Série ${String(id)}`,
  original_name: `シリーズ ${String(id)}`,
  first_air_date: '2027-01-09',
  poster_path: `/p${String(id)}.jpg`,
  external_ids: { tvdb_id: 80000 + id },
  ...extra,
});

async function setup(options: Parameters<typeof mediaEnv>[0] = {}): Promise<MediaEnv> {
  const current = await mediaEnv(options);
  current.up.sonarr.on('GET /api/v3/series', { body: [series(1)] });
  current.up.sonarr.on('GET /api/v3/series/lookup', (call) => ({
    body: SONARR_LOOKUP[(call.query.get('term') ?? '').toLowerCase()] ?? [],
  }));
  current.up.tmdb.on('GET /3/search/tv', () => ({
    body: {
      page: 1,
      total_pages: 1,
      total_results: 2,
      results: [
        { id: 77, name: 'Série 77', first_air_date: '2027-01-09' },
        { id: 78, name: 'Série 78', first_air_date: '2026-10-01' },
      ],
    },
  }));
  current.up.tmdb.on('GET /3/tv/77', { body: tmdbTv(77) });
  // Série TMDB sans id TVDB : affichée, non importable.
  current.up.tmdb.on('GET /3/tv/78', { body: tmdbTv(78, { external_ids: { tvdb_id: null } }) });
  // Série de la bibliothèque (TMDB 9001 → TVDB 1001).
  current.up.tmdb.on('GET /3/tv/9001', { body: tmdbTv(9001, { external_ids: { tvdb_id: 1001 } }) });
  current.up.tmdb.on('GET /3/find/80077', { body: { tv_results: [{ id: 77 }] } });
  current.up.tmdb.on('GET /3/find/12345', { body: { tv_results: [] } });
  current.up.tmdb.on('GET /3/tv/404', { status: 404, body: { status_code: 34 } });
  return current;
}

const matchUrl = (current: MediaEnv, query: string) =>
  `/api/decouverte/animes/${current.sonarr.slug}/match?${query}`;
const search = async (current: MediaEnv, query: string) => {
  const response = await current.browser.get(matchUrl(current, query));
  expect(response.statusCode).toBe(200);
  return response.json<AnimeMatchResults>().results;
};
const ids = (results: AnimeMatchResult[]) => results.map((r) => [r.tvdbId, r.seriesId]);

describe('rapprochement manuel : Sonarr', () => {
  it('par titre : fiches TVDB sans doublon, sans fiche sans id TVDB', async () => {
    env = await setup();
    const results = await search(env, 'source=sonarr&q=Hoshi');
    expect(ids(results)).toEqual([
      [504, null],
      [505, null],
    ]);
    expect(results[0]).toMatchObject({
      tmdbId: 7504,
      title: 'Hoshi',
      year: 2019,
      firstAired: '2019-04-02',
      originalTitle: null,
    });
  });

  it('par id TVDB : recherche `tvdb:<id>`, série déjà dans la bibliothèque signalée', async () => {
    env = await setup();
    expect(ids(await search(env, 'source=sonarr&tvdbId=504'))).toEqual([[504, null]]);
    expect(ids(await search(env, 'source=sonarr&tvdbId=1001'))).toEqual([[1001, 1]]);
    expect(await search(env, 'source=sonarr&tvdbId=999')).toEqual([]);
  });

  it('par id TMDB : converti en id TVDB par la fiche TMDB', async () => {
    env = await setup();
    expect(ids(await search(env, 'source=sonarr&tmdbId=9001'))).toEqual([[1001, 1]]);
    // Fiche TVDB inconnue de Sonarr : la série TMDB, avec son id TVDB.
    const [tmdb] = await search(env, 'source=sonarr&tmdbId=77');
    expect(tmdb).toMatchObject({ tvdbId: 80077, tmdbId: 77, title: 'Série 77' });
    // Série TMDB sans id TVDB : rendue non importable.
    expect(ids(await search(env, 'source=sonarr&tmdbId=78'))).toEqual([[null, null]]);
    // Id TMDB inconnu : aucun résultat.
    expect(await search(env, 'source=sonarr&tmdbId=404')).toEqual([]);
  });
});

describe('rapprochement manuel : TMDB', () => {
  it('par titre : fiche de chaque résultat pour son id TVDB', async () => {
    env = await setup();
    const results = await search(env, 'source=tmdb&q=Serie');
    expect(results).toEqual([
      {
        tvdbId: 80077,
        tmdbId: 77,
        title: 'Série 77',
        originalTitle: 'シリーズ 77',
        year: 2027,
        firstAired: '2027-01-09',
        poster: 'https://image.tmdb.org/t/p/w185/p77.jpg',
        seriesId: null,
      },
      expect.objectContaining({ tvdbId: null, tmdbId: 78 }),
    ]);
  });

  it('par id TMDB ou TVDB (`/find`), série de la bibliothèque, id inconnu', async () => {
    env = await setup();
    expect(ids(await search(env, 'source=tmdb&tmdbId=77'))).toEqual([[80077, null]]);
    expect(ids(await search(env, 'source=tmdb&tmdbId=9001'))).toEqual([[1001, 1]]);
    expect(ids(await search(env, 'source=tmdb&tvdbId=80077'))).toEqual([[80077, null]]);
    expect(await search(env, 'source=tmdb&tvdbId=12345')).toEqual([]);
    expect(await search(env, 'source=tmdb&tmdbId=404')).toEqual([]);
  });

  it('TMDB non configuré : 409, la recherche Sonarr par titre reste possible', async () => {
    env = await setup({ tmdb: false });
    const response = await env.browser.get(matchUrl(env, 'source=tmdb&q=Serie'));
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ code: 'SERVICE_NOT_CONFIGURED', service: 'tmdb' });
    expect((await env.browser.get(matchUrl(env, 'source=sonarr&tmdbId=77'))).statusCode).toBe(409);
    expect(ids(await search(env, 'source=sonarr&q=Hoshi'))).toHaveLength(2);
  });
});

describe('rapprochement manuel : validation et droits', () => {
  it('un seul critère, identifiant entier positif', async () => {
    env = await setup();
    for (const query of [
      'source=sonarr',
      'source=sonarr&q=Hoshi&tvdbId=504',
      'source=sonarr&tvdbId=0',
      'source=sonarr&tvdbId=-3',
      'source=sonarr&tvdbId=12.5',
      'source=sonarr&tvdbId=abc',
      'source=sonarr&q=%20%20',
      'source=anidb&q=Hoshi',
    ]) {
      expect((await env.browser.get(matchUrl(env, query))).statusCode, query).toBe(400);
    }
  });

  it('lecture Sonarr exigée ; TMDB en plus quand il est interrogé', async () => {
    env = await setup({
      role: 'user',
      permissions: ({ sonarr }) => ({ [`sonarr:${sonarr.slug}`]: 'read' }),
    });
    expect((await env.browser.get(matchUrl(env, 'source=sonarr&q=Hoshi'))).statusCode).toBe(200);
    expect((await env.browser.get(matchUrl(env, 'source=tmdb&q=Serie'))).statusCode).toBe(403);
    expect((await env.browser.get(matchUrl(env, 'source=sonarr&tmdbId=77'))).statusCode).toBe(403);
    const anonymous = await env.app.inject({
      method: 'GET',
      url: matchUrl(env, 'source=sonarr&q=Hoshi'),
    });
    expect(anonymous.statusCode).toBe(401);
  });

  it('sans droit sur Sonarr : 403', async () => {
    env = await setup({ role: 'user', permissions: () => ({ tmdb: 'read' }) });
    expect((await env.browser.get(matchUrl(env, 'source=tmdb&q=Serie'))).statusCode).toBe(403);
  });
});

describe('résultat TMDB', () => {
  const library = libraryIndex([{ id: 3, tvdbId: 1003, tmdbId: 9003 }]);

  it('id TVDB absent mais série de la bibliothèque par son id TMDB', () => {
    expect(
      tmdbMatchResult({ id: 9003, name: 'Dans Sonarr', external_ids: {} }, library),
    ).toMatchObject({ tvdbId: 1003, seriesId: 3, year: null, poster: null });
  });

  it('titre d’origine identique omis ; sans id : `null`', () => {
    expect(
      tmdbMatchResult({ id: 5, name: 'Same', original_name: 'Same' }, library)?.originalTitle,
    ).toBeNull();
    expect(tmdbMatchResult({ name: 'Sans id' }, library)).toBeNull();
  });
});
