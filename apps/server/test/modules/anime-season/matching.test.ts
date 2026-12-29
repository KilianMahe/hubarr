// SPDX-License-Identifier: AGPL-3.0-or-later
// Rapprochement AniList → TVDB (#608, refondu en #610 sur le modèle de Shoko) :
// titres et variantes, jugement titre + première diffusion, indices de la
// table vérifiés (bibliothèque, fiche TVDB), suites écartées, lignes à
// vérifier, statut lu dans la bibliothèque par TVDB, IMDb ou TMDB.

import { describe, expect, it } from 'vitest';
import type { AnilistMedia } from '../../../src/integrations/anilist/client';
import type { SonarrSeriesResource } from '../../../src/integrations/sonarr/types';
import type { AnimeIds } from '../../../src/integrations/anilist/anime-ids';
import {
  airGap,
  candidateOf,
  judge,
  libraryIndex,
  lookupTitles,
  normalizeTitle,
  resolveAnime,
  rowOf,
  searchTitles,
  titleScore,
  titleVariants,
  type LibraryIndex,
  type OriginIds,
  type ResolveDeps,
  type SonarrLookup,
} from '../../../src/modules/anime-season/matching';

function media(extra: Partial<AnilistMedia> = {}): AnilistMedia {
  return {
    id: 1,
    titleRomaji: 'Sousou no Frieren',
    titleEnglish: "Frieren: Beyond Journey's End",
    titleNative: '葬送のフリーレン',
    synonyms: ['Frieren', 'Sōsō no Furīren'],
    year: 2027,
    startDate: '2027-01-09',
    episodes: 12,
    genres: [],
    studio: null,
    cover: null,
    prequels: [],
    ...extra,
  };
}

const lookup = (
  title: string,
  year: number,
  tvdbId: number,
  extra: Partial<SonarrSeriesResource> = {},
): SonarrSeriesResource => ({
  title,
  year,
  tvdbId,
  images: [
    { coverType: 'poster', remoteUrl: `https://artworks.thetvdb.com/${String(tvdbId)}.jpg` },
  ],
  ...extra,
});

describe('titres', () => {
  it('normalisation : casse, accents, ponctuation, espaces', () => {
    expect(normalizeTitle("Frieren: Beyond Journey's End")).toBe('frierenbeyondjourneysend');
    expect(normalizeTitle('Sōsō no Furīren')).toBe('sosonofuriren');
    expect(normalizeTitle('Spy × Family & Co')).toBe('spyfamilyandco');
    expect(normalizeTitle('葬送のフリーレン')).not.toBe('');
  });

  it('titres cherchés : anglais, romaji, tous les synonymes, sans doublon', () => {
    const anime = media({ synonyms: ['sousou no frieren', 'A', 'B', 'C', 'c'] });
    expect(lookupTitles(anime)).toEqual([
      "Frieren: Beyond Journey's End",
      'Sousou no Frieren',
      'A',
      'B',
      'C',
    ]);
    // Les quatre premiers d'abord, les synonymes restants en dernier recours.
    expect(searchTitles(anime)).toEqual({
      full: ["Frieren: Beyond Journey's End", 'Sousou no Frieren', 'A', 'B'],
      variants: ['Frieren'],
      others: ['C'],
    });
  });

  it('écarte les titres sans lettre latine (SkyHook ne les cherche pas)', () => {
    expect(
      lookupTitles(
        media({ titleEnglish: null, synonyms: ['わたカタ', '葬送のフリーレン', 'Re:ゼロ'] }),
      ),
    ).toEqual(['Sousou no Frieren', 'Re:ゼロ']);
  });
});

describe('variantes et jugement', () => {
  it('variantes : sans suffixe de suite, sans sous-titre', () => {
    expect(titleVariants('Girls und Panzer: Motto Love Love Sakusen Desu!')).toEqual([
      'Girls und Panzer',
    ]);
    expect(titleVariants('Sakura Express 2nd Season')).toEqual(['Sakura Express']);
    expect(titleVariants('Re:Zero - Starting Life in Another World Season 3')).toEqual(
      ['Re:Zero - Starting Life in Another World', 'Re'].filter(
        (title) => normalizeTitle(title).length >= 3,
      ),
    );
    expect(titleVariants('86')).toEqual([]);
    expect(searchTitles(media({ synonyms: [] })).variants).toEqual(['Frieren']);
  });

  it('écart des premières diffusions en jours, dates complètes seulement', () => {
    expect(airGap(media(), lookup('X', 2027, 1, { firstAired: '2027-01-12T00:00:00Z' }))).toBe(3);
    expect(
      airGap(media({ startDate: '2027-01' }), lookup('X', 2027, 1, { firstAired: '2027-01-12' })),
    ).toBeNull();
    expect(airGap(media(), lookup('X', 2027, 1))).toBeNull();
  });

  // Sans synonyme : « Frieren » n'est qu'une variante (titre anglais sans sous-titre).
  const bare = media({ synonyms: [] });

  it('titre identique, variante, ou sans rapport', () => {
    expect(titleScore(bare, lookup('Sousou no Frieren', 2027, 1))).toBe('exact');
    expect(
      titleScore(bare, lookup('Autre', 2027, 1, { alternateTitles: [{ title: 'Frieren' }] })),
    ).toBe('close');
    expect(titleScore(bare, lookup('Frieren: The Movie', 2027, 1))).toBe('close');
    expect(titleScore(bare, lookup('Hoshi', 2027, 1))).toBe('none');
  });

  it('retenu : titre et première diffusion concordants ; dates inconnues : titre identique et même année', () => {
    const aligned = { firstAired: '2027-01-12' };
    expect(judge(bare, lookup('Sousou no Frieren', 2027, 1, aligned)).taken).toBe(true);
    expect(judge(bare, lookup('Frieren', 2027, 1, aligned)).taken).toBe(true);
    // Même titre, première diffusion des mois avant : une autre série (ou sa première saison).
    expect(
      judge(bare, lookup('Sousou no Frieren', 2023, 1, { firstAired: '2023-09-29' })).taken,
    ).toBe(false);
    expect(judge(bare, lookup('Sousou no Frieren', 2027, 1)).taken).toBe(true);
    expect(judge(bare, lookup('Frieren', 2027, 1)).taken).toBe(false);
    expect(judge(bare, lookup('Hoshi', 2027, 1, aligned)).taken).toBe(false);
  });

  it('candidat : année et première diffusion de TVDB, affiche', () => {
    expect(candidateOf(lookup('A', 0, 5, { firstAired: '2026-07-09T00:00:00Z' }))).toEqual({
      tvdbId: 5,
      title: 'A',
      year: 2026,
      firstAired: '2026-07-09',
      poster: 'https://artworks.thetvdb.com/5.jpg',
      seriesId: null,
    });
    expect(candidateOf(lookup('B', 2020, 0))).toBeNull();
  });
});

const EMPTY = libraryIndex([]);

/** Recherche Sonarr simulée : résultats par terme, `null` pour un échec ; termes cherchés. */
function fakeLookup(results: Record<string, SonarrSeriesResource[] | null>) {
  const terms: string[] = [];
  const run: SonarrLookup = (term) => {
    terms.push(term);
    return Promise.resolve(term in results ? (results[term] ?? null) : []);
  };
  return { run, terms };
}

const ids = (extra: Partial<AnimeIds> = {}): AnimeIds => ({
  tvdbId: 501,
  tvdbSeason: 1,
  imdbIds: [],
  tmdbTvId: null,
  ...extra,
});

describe('rapprochement', () => {
  const smoking = media({
    id: 196187,
    titleEnglish: 'Smoking Behind the Supermarket with You',
    titleRomaji: 'Super no Ura de Yani Suu Futari',
    synonyms: [],
    year: 2026,
    startDate: '2026-07-09',
  });
  const resolve = (
    anime: AnilistMedia,
    lookupResults: Record<string, SonarrSeriesResource[] | null>,
    deps: {
      ids?: AnimeIds;
      manual?: number;
      prequels?: ResolveDeps['prequels'];
      library?: LibraryIndex;
    } = {},
  ) => {
    const fake = fakeLookup(lookupResults);
    return resolveAnime(anime, {
      ids: deps.ids,
      manual: deps.manual,
      prequels: deps.prequels ?? [],
      library: deps.library ?? EMPTY,
      lookup: fake.run,
    }).then((result) => ({ result, terms: fake.terms }));
  };

  it('correspondance mémorisée : retenue sans recherche, même pour une suite', async () => {
    const { result, terms } = await resolve(media({ prequels: [3] }), {}, { manual: 9 });
    expect(result.match).toEqual({ tvdbId: 9, source: 'manual' });
    expect(terms).toEqual([]);
  });

  it('suites : saison TVDB > 1 de la table, ou relation PREQUEL', async () => {
    expect((await resolve(media(), {}, { ids: ids({ tvdbSeason: 2 }) })).result.sequelReason).toBe(
      'mapping',
    );
    expect((await resolve(media({ prequels: [3] }), {})).result.sequelReason).toBe('prequel');
  });

  it('suite : ids de la série d’origine, de la table puis des animés précédents', async () => {
    const own = await resolve(media(), {}, { ids: ids({ tvdbId: 5, tvdbSeason: 2 }) });
    expect(own.result.origin).toEqual({ tvdbIds: [5], imdbIds: [], tmdbIds: [] });
    const fromPrequels = await resolve(
      media({ prequels: [3, 4] }),
      {},
      {
        prequels: [
          { ids: ids({ tvdbId: null, imdbIds: ['tt0000003'], tmdbTvId: 33 }) },
          { manual: 44 },
        ],
      },
    );
    expect(fromPrequels.result.origin).toEqual({
      tvdbIds: [44],
      imdbIds: ['tt0000003'],
      tmdbIds: [33],
    });
    expect((await resolve(media({ prequels: [3] }), {})).result.origin).toBeNull();
    expect(fromPrequels.terms).toEqual([]);
    // Id TVDB de la série d'origine : correspondance de la suite, sans recherche.
    expect(own.result.match).toEqual({ tvdbId: 5, source: 'mapping' });
    expect(fromPrequels.result.match).toEqual({ tvdbId: 44, source: 'mapping' });
  });

  it('suite sans id TVDB d’origine : candidats de la recherche, variantes d’abord, aucun retenu', async () => {
    const sequel = media({
      titleEnglish: 'Sakura Express 2nd Season',
      titleRomaji: null,
      synonyms: [],
      prequels: [3],
    });
    const origin = lookup('Sakura Express', 2020, 81_002, { firstAired: '2020-04-02' });
    const { result, terms } = await resolve(sequel, { 'Sakura Express': [origin] });
    expect(terms).toEqual(['Sakura Express', 'Sakura Express 2nd Season']);
    expect(result.match).toBeNull();
    expect(result.candidates.map((c) => c.tvdbId)).toEqual([81_002]);
    expect(result.lookupFailed).toBe(false);
  });

  it('indice dans la bibliothèque par IMDb ou TMDB, même avec un id TVDB faux', async () => {
    const library = libraryIndex([
      { id: 12, tvdbId: 483_430, imdbId: 'tt37614297', tmdbId: 296_286 },
    ]);
    const byImdb = await resolve(
      smoking,
      {},
      {
        ids: ids({ tvdbId: 465_973, imdbIds: ['tt37614297'] }),
        library,
      },
    );
    expect(byImdb.result.match).toEqual({ tvdbId: 483_430, source: 'mapping' });
    expect(byImdb.terms).toEqual([]);
    const byTmdb = await resolve(
      smoking,
      {},
      {
        ids: ids({ tvdbId: 465_973, tmdbTvId: 296_286 }),
        library,
      },
    );
    expect(byTmdb.result.match?.tvdbId).toBe(483_430);
  });

  it('indice TVDB confirmé par sa fiche (titre ou date)', async () => {
    const { result, terms } = await resolve(
      smoking,
      {
        'tvdb:483430': [
          lookup('Smoking Behind the Supermarket with You', 0, 483_430, {
            firstAired: '2026-07-09',
            imdbId: 'tt37614297',
          }),
        ],
      },
      { ids: ids({ tvdbId: 483_430 }) },
    );
    expect(result.match).toMatchObject({
      tvdbId: 483_430,
      source: 'mapping',
      imdbId: 'tt37614297',
    });
    expect(terms).toEqual(['tvdb:483430']);
  });

  it('indice TVDB obsolète (fiche introuvable) ou d’un autre animé : écarté, recherche par titres', async () => {
    const right = lookup('Smoking Behind the Supermarket with You', 0, 483_430, {
      firstAired: '2026-07-09',
    });
    const dead = await resolve(
      smoking,
      { 'tvdb:465973': [], 'Smoking Behind the Supermarket with You': [right] },
      { ids: ids({ tvdbId: 465_973 }) },
    );
    expect(dead.result.match).toMatchObject({ tvdbId: 483_430, source: 'title' });
    expect(dead.terms).toEqual(['tvdb:465973', 'Smoking Behind the Supermarket with You']);

    const wrong = lookup('Lunch no Akko-chan', 2015, 296_286, { firstAired: '2015-05-18' });
    const other = await resolve(
      smoking,
      { 'tvdb:296286': [wrong] },
      { ids: ids({ tvdbId: 296_286 }) },
    );
    expect(other.result.match).toBeNull();
    // La fiche écartée reste proposée parmi les candidats.
    expect(other.result.candidates.map((c) => c.tvdbId)).toEqual([296_286]);
  });

  it('spéciaux de la table (saison 0) : indice ignoré', async () => {
    const { terms } = await resolve(media(), {}, { ids: ids({ tvdbSeason: 0 }) });
    expect(terms).not.toContain('tvdb:501');
  });

  it('recherche : titres complets puis variantes, arrêt au premier retenu', async () => {
    const gup = media({
      titleEnglish: 'Girls und Panzer: Motto Love Love Sakusen Desu!',
      titleRomaji: null,
      synonyms: [],
      startDate: '2026-07-03',
      year: 2026,
    });
    const found = lookup('Girls und Panzer', 2026, 777, { firstAired: '2026-07-04' });
    const { result, terms } = await resolve(gup, { 'Girls und Panzer': [found] });
    expect(result.match).toMatchObject({ tvdbId: 777, source: 'title' });
    expect(terms).toEqual(['Girls und Panzer: Motto Love Love Sakusen Desu!', 'Girls und Panzer']);
  });

  it('synonymes au-delà des premiers titres : cherchés en dernier, et reconnus comme titres', async () => {
    const anime = media({ synonyms: ['A', 'B', 'C', 'Elfe', 'D'] });
    const found = lookup('Elfe', 2027, 778, { firstAired: '2027-01-09' });
    expect(titleScore(anime, found)).toBe('exact');
    const { result, terms } = await resolve(anime, { Elfe: [found] });
    expect(result.match).toMatchObject({ tvdbId: 778, source: 'title' });
    expect(terms).toEqual([
      "Frieren: Beyond Journey's End",
      'Sousou no Frieren',
      'A',
      'B',
      'Frieren',
      'C',
      'Elfe',
    ]);
  });

  it('suite sans série d’origine connue : synonymes restants seulement sans aucun candidat', async () => {
    const sequel = media({ prequels: [3], synonyms: ['A', 'B', 'C', 'D'] });
    const found = lookup('Elfe', 2020, 779);
    const early = await resolve(sequel, { A: [found] });
    expect(early.terms).not.toContain('C');
    const late = await resolve(sequel, { C: [found] });
    expect(late.result.candidates.map((item) => item.tvdbId)).toEqual([779]);
    expect(late.terms.at(-1)).toBe('C');
  });

  it('à vérifier : candidats classés (titre puis date), sans doublon, six au plus', async () => {
    const results = [
      lookup('Hoshi', 2010, 1, { firstAired: '2010-04-01' }),
      lookup('Sousou no Frieren', 2023, 2, { firstAired: '2023-09-29' }),
      lookup('Sousou no Frieren', 2023, 2),
      ...[3, 4, 5, 6, 7, 8].map((id) => lookup(`Z${String(id)}`, 2027, id)),
    ];
    const { result } = await resolve(media(), { "Frieren: Beyond Journey's End": results });
    expect(result.match).toBeNull();
    expect(result.candidates).toHaveLength(6);
    expect(result.candidates[0]?.tvdbId).toBe(2);
  });

  it('recherche en échec sans aucun résultat : signalée', async () => {
    const { result } = await resolve(media({ synonyms: [] }), {
      "Frieren: Beyond Journey's End": null,
      'Sousou no Frieren': null,
      Frieren: null,
    });
    expect(result.lookupFailed).toBe(true);
  });
});

describe('ligne de l’aperçu', () => {
  const library = libraryIndex([{ id: 70, tvdbId: 7, imdbId: 'tt7', tmdbId: 77 }]);
  const base = {
    media: media(),
    candidates: [],
    lookupFailed: false,
    sequelReason: null,
    origin: null,
  };

  it('statuts : nouvelle, déjà présente (TVDB, IMDb ou TMDB), suite, à vérifier', () => {
    expect(rowOf({ ...base, match: { tvdbId: 8, source: 'title' } }, library).status).toBe('new');
    const existing = rowOf({ ...base, match: { tvdbId: 7, source: 'mapping' } }, library);
    expect(existing.match).toEqual({ tvdbId: 7, source: 'mapping', seriesId: 70 });
    // Autre fiche TVDB de la même série, reconnue par son id IMDb ou TMDB.
    expect(
      rowOf({ ...base, match: { tvdbId: 9, source: 'title', imdbId: 'tt7' } }, library).match,
    ).toEqual({ tvdbId: 7, source: 'title', seriesId: 70 });
    expect(
      rowOf({ ...base, match: { tvdbId: 9, source: 'title', tmdbId: 77 } }, library).status,
    ).toBe('existing');
    // Correspondance mémorisée : jamais remplacée.
    expect(
      rowOf({ ...base, match: { tvdbId: 9, source: 'manual', imdbId: 'tt7' } }, library).match,
    ).toEqual({ tvdbId: 9, source: 'manual', seriesId: null });
    expect(rowOf({ ...base, sequelReason: 'prequel', match: null }, library).status).toBe('sequel');
    expect(rowOf({ ...base, match: null }, library).status).toBe('review');
  });

  it('suite : série d’origine suivie par TVDB, IMDb ou TMDB, sinon absente ou inconnue', () => {
    const sequel = (origin: OriginIds | null) =>
      rowOf({ ...base, sequelReason: 'mapping', origin, match: null }, library).sequelFollowed;
    const none = { tvdbIds: [], imdbIds: [], tmdbIds: [] };
    expect(sequel({ ...none, tvdbIds: [7] })).toBe(true);
    expect(sequel({ ...none, imdbIds: ['tt7'] })).toBe(true);
    expect(sequel({ ...none, tmdbIds: [77] })).toBe(true);
    expect(sequel({ ...none, tvdbIds: [8] })).toBe(false);
    expect(sequel(null)).toBeNull();
    expect(rowOf({ ...base, match: null }, library).sequelFollowed).toBeNull();
  });

  it('candidat déjà dans la bibliothèque : id de sa série', () => {
    const candidate = (tvdbId: number) => ({
      tvdbId,
      title: `T${String(tvdbId)}`,
      year: 2027,
      firstAired: null,
      poster: null,
      seriesId: null,
    });
    const row = rowOf({ ...base, match: null, candidates: [candidate(7), candidate(9)] }, library);
    expect(row.candidates.map((c) => c.seriesId)).toEqual([70, null]);
  });

  it('titre affiché : anglais, sinon romaji ; lien vers AniList', () => {
    expect(rowOf({ ...base, match: null }, library).title).toBe("Frieren: Beyond Journey's End");
    expect(rowOf({ ...base, match: null }, library).url).toBe('https://anilist.co/anime/1');
    expect(
      rowOf({ ...base, media: media({ titleEnglish: null }), match: null }, library).title,
    ).toBe('Sousou no Frieren');
  });
});
