// SPDX-License-Identifier: AGPL-3.0-or-later
// Import automatique (lot 12) : décision fichier par fichier, sans réseau.

import { describe, expect, it } from 'vitest';
import {
  decideDownload,
  episodesByNumbers,
  isSample,
  normalizeTitle,
  titleMatch,
  type DownloadFacts,
  type FileFacts,
  type LibraryTitle,
  type ParsedName,
  type SeriesEpisode,
} from '../../../src/modules/auto-import/match';

const movie = (id: number, title: string, year: number, alternates: string[] = []) =>
  ({
    id,
    title,
    year,
    years: [year],
    titles: [title, ...alternates].map(normalizeTitle),
  }) satisfies LibraryTitle;

const LIBRARY: LibraryTitle[] = [
  movie(1, 'Brise-Glace', 2022, ['Icebreaker']),
  movie(2, 'Les Veilleurs de Lune', 2025),
  movie(3, 'Minuit à Valparaíso', 2023),
  movie(4, 'Dune', 1984),
  movie(5, 'Dune', 2021),
];

const parsed = (overrides: Partial<ParsedName> = {}): ParsedName => ({
  matchId: null,
  titles: [],
  year: null,
  seasonNumber: null,
  episodeNumbers: [],
  absoluteEpisodeNumbers: [],
  airDate: null,
  episodeIds: [],
  ...overrides,
});

const file = (name: string, overrides: Partial<FileFacts> = {}): FileFacts => ({
  path: `/downloads/release/${name}`,
  name,
  size: 1_000,
  appId: null,
  appEpisodeIds: [],
  rejections: [],
  parse: null,
  ...overrides,
});

const download = (files: FileFacts[], overrides: Partial<DownloadFacts> = {}): DownloadFacts => ({
  downloadId: 'HASH',
  title: 'Release',
  message: null,
  grabIds: [],
  grabEpisodeIds: [],
  releaseParse: null,
  files,
  ...overrides,
});

const noEpisodes = () => [];

describe('titres', () => {
  it('normalise accents, casse, ponctuation et « & »', () => {
    expect(normalizeTitle('Minuit à Valparaíso')).toBe(normalizeTitle('minuit.a.valparaiso'));
    expect(normalizeTitle('Fast & Furious')).toBe('fastandfurious');
  });

  it("rapproche un film par titre exact et année, jamais sans l'année", () => {
    expect(titleMatch('radarr', LIBRARY, [parsed({ titles: ['Icebreaker'], year: 2022 })])).toBe(1);
    expect(titleMatch('radarr', LIBRARY, [parsed({ titles: ['Brise Glace'] })])).toBeNull();
    expect(titleMatch('radarr', LIBRARY, [parsed({ titles: ['Dune'], year: 2021 })])).toBe(5);
    expect(titleMatch('radarr', LIBRARY, [parsed({ titles: ['Brise Glace'], year: 2019 })])).toBe(
      null,
    );
  });

  it('une série au titre ambigu (deux séries) ne donne rien', () => {
    const series = [movie(1, 'Dune', 1984), movie(2, 'Dune', 2021)];
    expect(titleMatch('sonarr', series, [parsed({ titles: ['Dune'] })])).toBeNull();
    expect(titleMatch('sonarr', series, [parsed({ titles: ['Dune'], year: 1984 })])).toBe(1);
  });

  it('reconnaît un échantillon par son nom ou un refus de l’application', () => {
    expect(isSample(file('Sample/movie.sample.mkv'))).toBe(true);
    expect(isSample(file('movie-sample.mkv'))).toBe(true);
    expect(isSample(file('Samples.Of.Life.2020.mkv'))).toBe(false);
    expect(isSample(file('movie.mkv', { rejections: ['Sample'] }))).toBe(true);
  });
});

describe('films', () => {
  it("prend la correspondance de l'application en premier", () => {
    const [decision] = decideDownload(
      'radarr',
      download([file('a.mkv', { appId: 1 })], { grabIds: [1] }),
      LIBRARY,
      noEpisodes,
    );
    expect(decision).toMatchObject({ import: true, source: 'app', targetId: 1 });
  });

  it('retombe sur le grab, puis l’analyseur, puis le titre exact', () => {
    const grab = decideDownload(
      'radarr',
      download([file('a.mkv')], { grabIds: [2] }),
      LIBRARY,
      noEpisodes,
    );
    expect(grab[0]).toMatchObject({ import: true, source: 'grab', targetId: 2 });

    const parse = decideDownload(
      'radarr',
      download([file('a.mkv', { parse: parsed({ matchId: 3, titles: ['x'], year: 2023 }) })]),
      LIBRARY,
      noEpisodes,
    );
    expect(parse[0]).toMatchObject({ import: true, source: 'parse', targetId: 3 });

    const title = decideDownload(
      'radarr',
      download([file('a.mkv')], {
        releaseParse: parsed({ titles: ['Minuit a Valparaiso'], year: 2023 }),
      }),
      LIBRARY,
      noEpisodes,
    );
    expect(title[0]).toMatchObject({ import: true, source: 'title', targetId: 3 });
  });

  it('ignore un fichier quand les sources se contredisent', () => {
    const [decision] = decideDownload(
      'radarr',
      download([file('a.mkv', { appId: 1 })], { grabIds: [2] }),
      LIBRARY,
      noEpisodes,
    );
    expect(decision).toMatchObject({ import: false, reason: 'conflict', source: 'app' });
  });

  it("ignore un film dont l'année ne correspond pas à la release", () => {
    const [decision] = decideDownload(
      'radarr',
      download([file('a.mkv')], {
        grabIds: [2],
        releaseParse: parsed({ titles: ['Les Veilleurs de Lune'], year: 2019 }),
      }),
      LIBRARY,
      noEpisodes,
    );
    expect(decision).toMatchObject({ import: false, reason: 'year_mismatch', targetId: 2 });
  });

  it('écarte les échantillons, puis refuse un téléchargement à plusieurs vidéos', () => {
    const withSample = decideDownload(
      'radarr',
      download([file('movie.mkv'), file('Sample/sample.mkv')], { grabIds: [1] }),
      LIBRARY,
      noEpisodes,
    );
    expect(withSample.map((decision) => [decision.import, decision.reason])).toEqual([
      [true, null],
      [false, 'sample'],
    ]);

    const parts = decideDownload(
      'radarr',
      download([file('cd1.mkv'), file('cd2.mkv')], { grabIds: [1] }),
      LIBRARY,
      noEpisodes,
    );
    expect(parts.map((decision) => decision.reason)).toEqual([
      'multiple_videos',
      'multiple_videos',
    ]);
  });

  it('sans aucune source : pas de correspondance', () => {
    const [decision] = decideDownload('radarr', download([file('a.mkv')]), LIBRARY, noEpisodes);
    expect(decision).toMatchObject({ import: false, reason: 'no_match', targetId: null });
  });
});

describe('séries et épisodes', () => {
  const SERIES: LibraryTitle[] = [movie(10, 'Les Veilleurs', 2021), movie(11, 'Brume', 2016)];
  const EPISODES: SeriesEpisode[] = [
    { id: 101, seasonNumber: 1, episodeNumber: 1, absoluteEpisodeNumber: 1, airDate: '2021-01-01' },
    { id: 102, seasonNumber: 1, episodeNumber: 2, absoluteEpisodeNumber: 2, airDate: '2021-01-08' },
    { id: 103, seasonNumber: 2, episodeNumber: 1, absoluteEpisodeNumber: 3, airDate: '2022-01-01' },
  ];
  const episodesOf = (id: number) => (id === 10 ? EPISODES : []);

  it('rapproche les épisodes par saison et épisode, numérotation absolue ou date', () => {
    expect(
      episodesByNumbers(parsed({ seasonNumber: 1, episodeNumbers: [1, 2] }), EPISODES),
    ).toEqual([101, 102]);
    expect(episodesByNumbers(parsed({ absoluteEpisodeNumbers: [3] }), EPISODES)).toEqual([103]);
    expect(episodesByNumbers(parsed({ airDate: '2021-01-08' }), EPISODES)).toEqual([102]);
    // Un épisode inconnu : aucun rapprochement partiel.
    expect(
      episodesByNumbers(parsed({ seasonNumber: 1, episodeNumbers: [2, 9] }), EPISODES),
    ).toEqual([]);
  });

  it('série par le titre, épisodes par les numéros du fichier', () => {
    const decisions = decideDownload(
      'sonarr',
      download(
        [
          file('Les.Veilleurs.S01E01.mkv', {
            parse: parsed({ titles: ['Les Veilleurs'], seasonNumber: 1, episodeNumbers: [1] }),
          }),
          file('Les.Veilleurs.S01E02.mkv', {
            parse: parsed({ titles: ['Les Veilleurs'], seasonNumber: 1, episodeNumbers: [2] }),
          }),
        ],
        { releaseParse: parsed({ titles: ['Les Veilleurs'], seasonNumber: 1 }) },
      ),
      SERIES,
      episodesOf,
    );
    expect(decisions.map((decision) => [decision.source, decision.episodeIds])).toEqual([
      ['title', [101]],
      ['title', [102]],
    ]);
  });

  it("épisodes de l'aperçu en priorité ; contradiction avec les numéros : ignoré", () => {
    const agree = decideDownload(
      'sonarr',
      download([
        file('x.mkv', {
          appId: 10,
          appEpisodeIds: [103],
          parse: parsed({ seasonNumber: 2, episodeNumbers: [1] }),
        }),
      ]),
      SERIES,
      episodesOf,
    );
    expect(agree[0]).toMatchObject({ import: true, source: 'app', episodeIds: [103] });

    const disagree = decideDownload(
      'sonarr',
      download([
        file('x.mkv', {
          appId: 10,
          appEpisodeIds: [103],
          parse: parsed({ seasonNumber: 1, episodeNumbers: [1] }),
        }),
      ]),
      SERIES,
      episodesOf,
    );
    expect(disagree[0]).toMatchObject({ import: false, reason: 'conflict' });
  });

  it('un seul fichier sans numéros : épisodes du grab, sinon introuvables', () => {
    const grabbed = decideDownload(
      'sonarr',
      download([file('episode.mkv')], { grabIds: [10], grabEpisodeIds: [102] }),
      SERIES,
      episodesOf,
    );
    expect(grabbed[0]).toMatchObject({ import: true, source: 'grab', episodeIds: [102] });

    const pack = decideDownload(
      'sonarr',
      download([file('a.mkv'), file('b.mkv')], { grabIds: [10], grabEpisodeIds: [101, 102] }),
      SERIES,
      episodesOf,
    );
    expect(pack.map((decision) => decision.reason)).toEqual(['no_episodes', 'no_episodes']);
  });
});
