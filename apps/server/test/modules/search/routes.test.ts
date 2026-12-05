// SPDX-License-Identifier: AGPL-3.0-or-later
// Recherche globale (P4.5, lot 37) : recherche locale tolérante (accents,
// fautes, titre original), films, séries, artistes Lidarr et livres Chaptarr,
// filtres de type et d'état, année en fin de requête, « Vouliez-vous dire… »,
// champs internes retirés, 16 résultats au plus ; recherche en ligne, limitée
// aux instances lisibles ; vocabulaire de correction (`SearchVocabularyTest`).

import type { LocalSearchResponse, OnlineSearchHit } from '@hubarr/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { createInstance } from '../../../src/modules/instances/instances';
import { normalize } from '../../../src/modules/search/ranker';
import { searchLocal, type IndexRow } from '../../../src/modules/search/routes';
import { applyServicePatch } from '../../../src/modules/services/config';
import { VOCABULARY_KEY_PREFIX } from '../../../src/modules/search/vocabulary';
import { noDns } from '../movies/radarr-env';
import { NOW, mediaEnv, movie, series, type MediaEnv } from '../media-env';
import { fakeUpstream } from '../torrents/torrent-env';

let env: MediaEnv | undefined;
afterEach(async () => {
  await env?.close();
  env = undefined;
});

function row(
  title: string,
  options: { type?: IndexRow['hit']['type']; year?: number; hasFile?: boolean } = {},
): IndexRow {
  return {
    title,
    keys: [normalize(title)],
    service: 'radarr',
    tmdbId: null,
    tvdbId: null,
    hit: {
      type: options.type ?? 'film',
      id: 1,
      title,
      originalTitle: null,
      detail: null,
      year: options.year ?? null,
      hasFile: options.hasFile ?? true,
      poster: null,
      inLibrary: true,
      instance: { slug: 'films', name: 'Films' },
    },
  };
}
const titles = (r: ReturnType<typeof searchLocal>) => r.items.map((i) => i.title);
const all = { type: 'all', state: 'all' } as const;

describe('recherche locale', () => {
  it('accents, casse et fautes de frappe ; meilleure correspondance d’abord', () => {
    const rows = [
      row('Le Retour'),
      row('Été indien'),
      row('Zèbre été'),
      row('bête'),
      row('Interstellar'),
    ];
    expect(titles(searchLocal(rows, { ...all, q: 'ETE' }))).toEqual([
      'Été indien',
      'Zèbre été',
      'bête',
    ]);
    const typo = searchLocal(rows, { ...all, q: 'intersteller' });
    expect(typo.items.map((i) => [i.title, i.match])).toEqual([['Interstellar', 'fuzzy']]);
    expect(typo.suggestion).toBeNull();
  });

  it('filtres de type et d’état', () => {
    const rows = [
      row('Alien', { hasFile: false }),
      row('Alien Nation', { type: 'serie' }),
      row('Alien Ant Farm', { type: 'artiste' }),
      row('Alienist', { type: 'livre' }),
    ];
    expect(titles(searchLocal(rows, { ...all, q: 'alien', type: 'serie' }))).toEqual([
      'Alien Nation',
    ]);
    expect(titles(searchLocal(rows, { ...all, q: 'alien', state: 'missing' }))).toEqual(['Alien']);
    expect(titles(searchLocal(rows, { ...all, q: 'alien', state: 'available' }))).toHaveLength(3);
  });

  it('année en fin de requête : filtre si elle correspond, sinon partie du titre', () => {
    const rows = [
      row('Dune', { year: 1984 }),
      row('Dune', { year: 2021 }),
      row('Blade Runner 2049', { year: 2017 }),
    ];
    const dune = searchLocal(rows, { ...all, q: 'dune 2021' });
    expect([dune.year, dune.items.map((i) => i.hit.year)]).toEqual([2021, [2021]]);
    const blade = searchLocal(rows, { ...all, q: 'blade runner 2049' });
    expect([blade.year, titles(blade)]).toEqual([null, ['Blade Runner 2049']]);
    const none = searchLocal(rows, { ...all, q: 'dune 1999' });
    expect(none.year).toBeNull();
  });

  it('« Vouliez-vous dire… » seulement sans résultat', () => {
    const rows = [row('Interstellar'), row('Inception'), row('Port'), row('Mort')];
    expect(titles(searchLocal(rows, { ...all, q: 'mort' }))).toEqual(['Mort']);
    expect(titles(searchLocal(rows, { ...all, q: 'gort' }))).toEqual(['Mort', 'Port']);
    expect(searchLocal(rows, { ...all, q: 'inceptoin' })).toMatchObject({ suggestion: null });
    // Mots coupés autrement : aucun mot ne correspond, le titre entier est proche.
    expect(searchLocal(rows, { ...all, q: 'intre stellar' })).toEqual({
      items: [],
      suggestion: 'Interstellar',
      year: null,
    });
    expect(searchLocal(rows, { ...all, q: 'zzzzzz' }).suggestion).toBeNull();
  });
});

describe('routes', () => {
  it('toutes les instances, 16 résultats, statut des sous-titres absent sans Bazarr', async () => {
    env = await mediaEnv();
    env.up.radarr.on('GET /api/v3/movie', {
      body: Array.from({ length: 14 }, (_, i) =>
        movie(i + 1, { title: `Matrix ${String(i + 1).padStart(2, '0')}` }),
      ),
    });
    env.up.radarr4k.on('GET /api/v3/movie', {
      body: [movie(50, { title: 'The Matrix', originalTitle: 'Matrice' })],
    });
    env.up.sonarr.on('GET /api/v3/series', {
      body: [series(1, { title: 'Matrix Show' }), series(2, { title: 'Autre' })],
    });
    const current = env;
    const local = async (q: string) =>
      (
        await current.browser.get(`/api/medias/${current.radarr.slug}/search?q=${q}`)
      ).json<LocalSearchResponse>();
    const { items: hits } = await local('matrix');
    expect(hits).toHaveLength(16);
    expect(hits[0]).toMatchObject({
      type: 'film',
      title: 'Matrix 01',
      inLibrary: true,
      match: 'prefix',
      instance: { slug: env.radarr.slug, name: 'Films' },
    });
    expect(hits.map((h) => h.title)).not.toContain('Autre');
    expect(hits.map((h) => h.title)).toContain('The Matrix');
    expect(Object.keys(hits[0] ?? {})).not.toContain('keys');
    expect(hits[0]).not.toHaveProperty('subtitle');
    expect((await local('matrice')).items.map((h) => h.id)).toEqual([50]);
    expect(await local('m')).toEqual({ items: [], suggestion: null, year: null });
  });

  it('artistes Lidarr et livres Chaptarr, auteur cherché, lien vers les images proxifiées', async () => {
    env = await mediaEnv();
    const lidarrUp = fakeUpstream(env.agent, 'http://lidarr.test');
    const lidarr = await createInstance(
      env.database.db,
      'lidarr',
      { name: 'Musique', url: 'http://lidarr.test', apiKey: 'k' },
      noDns,
    );
    lidarrUp.on('GET /api/v1/artist', {
      body: [
        {
          id: 7,
          artistName: 'Daft Punk',
          sortName: 'daft punk',
          images: [{ coverType: 'poster', url: '/MediaCover/7/poster.jpg?lastWrite=1' }],
          statistics: { albumCount: 1, trackFileCount: 0, trackCount: 10, sizeOnDisk: 0 },
        },
      ],
    });
    const chaptarrUp = fakeUpstream(env.agent, 'http://chaptarr.test');
    applyServicePatch(env.database.db, 'chaptarr', { url: 'http://chaptarr.test', apiKey: 'c' });
    chaptarrUp.on('GET /api/v1/author', {
      body: [
        { id: 1, authorName: 'Terry Pratchett', sortName: 'pratchett, terry', statistics: {} },
      ],
    });
    chaptarrUp.on('GET /api/v1/book', {
      body: [
        {
          id: 3,
          authorId: 1,
          title: 'Mort',
          releaseDate: '1987-11-12T00:00:00Z',
          statistics: { bookFileCount: 1, sizeOnDisk: 10 },
          images: [{ coverType: 'cover', url: '/MediaCover/Books/3/cover.jpg' }],
        },
      ],
    });
    const current = env;
    const get = async (q: string) =>
      (
        await current.browser.get(`/api/medias/${current.radarr.slug}/search?q=${q}`)
      ).json<LocalSearchResponse>();
    const { items } = await get('daft punck');
    expect(items).toEqual([
      expect.objectContaining({
        type: 'artiste',
        id: 7,
        title: 'Daft Punk',
        hasFile: false,
        match: 'fuzzy',
        poster: `api/medias/${lidarr.slug}/musique/images/artist/7/poster-250.jpg`,
        instance: { slug: lidarr.slug, name: 'Musique' },
      }),
    ]);
    expect((await get('pratchet')).items).toEqual([
      expect.objectContaining({
        type: 'livre',
        id: 3,
        title: 'Mort',
        detail: 'Terry Pratchett',
        year: 1987,
        hasFile: true,
        poster: 'api/livres/images/book/3/cover-250.jpg',
        instance: null,
      }),
    ]);
    expect((await get('mort&type=artiste')).items).toEqual([]);
  });

  it('en ligne : déjà présent comparé par id TMDB / TheTVDB sur toutes les instances', async () => {
    env = await mediaEnv();
    env.up.radarr4k.on('GET /api/v3/movie', { body: [movie(9, { tmdbId: 603 })] });
    env.up.sonarr.on('GET /api/v3/series', { body: [series(1, { tvdbId: 81189 })] });
    env.up.radarr.on('GET /api/v3/movie/lookup', {
      body: [
        movie(0, { id: undefined, tmdbId: 603, title: 'The Matrix' }),
        movie(0, { id: undefined, tmdbId: 604, title: 'Reloaded' }),
      ],
    });
    env.up.sonarr.on('GET /api/v3/series/lookup', {
      body: [series(0, { id: undefined, tvdbId: 81189, title: 'Breaking Bad' })],
    });
    const hits = (
      await env.browser.get(`/api/medias/${env.radarr.slug}/search/online?q=matrix`)
    ).json<OnlineSearchHit[]>();
    expect(hits.map((h) => [h.type, h.id, h.inLibrary])).toEqual([
      ['film', 603, true],
      ['film', 604, false],
      ['serie', 81189, true],
    ]);
  });

  it('utilisateur simple : instances lisibles seulement, en local comme en ligne', async () => {
    env = await mediaEnv({
      role: 'user',
      permissions: ({ radarr4k }) => ({ [`radarr:${radarr4k.slug}`]: 'read' }),
    });
    env.up.radarr.on('GET /api/v3/movie', { body: [movie(1, { title: 'Matrix A' })] });
    env.up.radarr4k.on('GET /api/v3/movie', { body: [movie(2, { title: 'Matrix B' })] });
    env.up.sonarr.on('GET /api/v3/series', { body: [series(1, { title: 'Matrix Show' })] });
    env.up.radarr4k.on('GET /api/v3/movie/lookup', {
      body: [movie(0, { id: undefined, tmdbId: 700, title: 'Matrix C' })],
    });
    const local = (
      await env.browser.get(`/api/medias/${env.radarr.slug}/search?q=matrix`)
    ).json<LocalSearchResponse>().items;
    expect(local.map((h) => [h.title, h.instance?.slug])).toEqual([
      ['Matrix B', env.radarr4k.slug],
    ]);
    // Instance du slug fermée : la recherche en ligne passe par l'instance lisible.
    const online = (
      await env.browser.get(`/api/medias/${env.radarr.slug}/search/online?q=matrix`)
    ).json<OnlineSearchHit[]>();
    expect(online.map((h) => h.title)).toEqual(['Matrix C']);
  });
});

describe('vocabulaire de recherche', () => {
  it('lecture sans appel, reconstruction en file, puis valeur fraîche', async () => {
    env = await mediaEnv();
    let calls = 0;
    const list = (results: unknown[]) => () => {
      calls += 1;
      return { body: { results } };
    };
    env.up.tmdb.on(
      'GET /3/movie/popular',
      list([{ title: 'Interstellar', original_title: 'Interstellar', popularity: 150 }]),
    );
    env.up.tmdb.on('GET /3/tv/popular', list([{ name: 'Pokémon', popularity: 152 }]));
    env.up.tmdb.on('GET /3/movie/top_rated', list([]));
    env.up.tmdb.on('GET /3/tv/top_rated', list([]));
    env.up.tmdb.on('GET /3/person/popular', list([{ name: 'Christopher Nolan', popularity: 25 }]));
    env.up.tmdb.on('GET /3/trending/all/week', list([{ title: 'interstellar', popularity: 10 }]));
    const vocabulary = env.app.cache.vocabulary;
    expect(vocabulary.read()).toEqual([]);
    expect(calls).toBe(0);
    await env.app.cache.queue.idle();
    const words = vocabulary.read();
    expect(words).toEqual(
      expect.arrayContaining([
        { label: 'Interstellar', popularity: 150 },
        { label: 'Pokémon', popularity: 152 },
        { label: 'Christopher Nolan', popularity: 25 },
      ]),
    );
    expect(words.filter((w) => w.label.toLowerCase() === 'interstellar')).toHaveLength(1);
    expect(vocabulary.key()).toBe(`${VOCABULARY_KEY_PREFIX}en-US`);
  });

  it('une reconstruction en échec garde l’ancienne valeur', async () => {
    env = await mediaEnv();
    const key = `${VOCABULARY_KEY_PREFIX}en-US`;
    // Entrée périmée (2 jours) mais encore servie (14 jours).
    env.app.cache.swr.write(key, [{ label: 'Ancien', popularity: 1 }], 14 * 86_400_000, {
      fetchedAt: NOW - 2 * 86_400_000,
    });
    env.up.tmdb.on('GET /3/movie/popular', { status: 500, text: 'boom' });
    await env.app.cache.queue.run(key);
    expect(env.app.cache.swr.read(key, 1)?.value).toEqual([{ label: 'Ancien', popularity: 1 }]);
  });
});
