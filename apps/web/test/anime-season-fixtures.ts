// SPDX-License-Identifier: AGPL-3.0-or-later
// Données et montage communs aux tests de l'onglet « Saison d'animés » (#610) :
// aperçu factice (une ligne de chaque statut), compte rendu d'import, routes
// simulées de l'API et ouverture de l'écran.
import type {
  AnimeSeasonImportReport,
  AnimeSeasonPreview,
  AnimeSeasonRow,
  AuthUser,
  BootstrapServices,
} from '@hubarr/shared';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle, type FakeCall } from './helpers';

export const mounted: { unmount: () => void }[] = [];

export const SERVICES: BootstrapServices = {
  states: {
    tmdb: { configured: true, disabled: false },
    sonarr: { configured: true, disabled: false },
  },
  instances: {
    radarr: [],
    sonarr: [
      { slug: 'anime', name: 'Anime', enabled: true, isDefault: true },
      { slug: 'tv', name: 'TV', enabled: true, isDefault: false },
    ],
  },
  sidebar: {},
};

export function row(anilistId: number, overrides: Partial<AnimeSeasonRow> = {}): AnimeSeasonRow {
  return {
    anilistId,
    title: `Anime ${String(anilistId)}`,
    titleRomaji: null,
    titleEnglish: null,
    titleNative: null,
    year: 2027,
    startDate: '2027-01-10',
    episodes: 12,
    genres: [],
    studio: 'Studio',
    cover: `bx${String(anilistId)}-x.png`,
    url: `https://anilist.co/anime/${String(anilistId)}`,
    status: 'new',
    sequelReason: null,
    sequelFollowed: null,
    match: { tvdbId: 90_000 + anilistId, source: 'mapping', seriesId: null },
    candidates: [],
    lookupFailed: false,
    ...overrides,
  };
}

export const PREVIEW: AnimeSeasonPreview = {
  season: 'WINTER',
  year: 2027,
  mapping: true,
  rows: [
    row(1, { title: 'Lantern of the Tides' }),
    row(3, {
      title: 'Castle in the Clouds',
      match: { tvdbId: 91_003, source: 'title', seriesId: null },
    }),
    row(4, {
      title: 'Hoshizora Kitchen',
      status: 'review',
      match: null,
      candidates: [
        {
          tvdbId: 91_004,
          title: 'Hoshizora Kitchen',
          year: 2019,
          firstAired: null,
          poster: null,
          seriesId: 30,
        },
        {
          tvdbId: 91_005,
          title: 'Hoshizora Kitchen Deluxe',
          year: 2027,
          firstAired: '2027-01-20',
          poster: null,
          seriesId: null,
        },
      ],
    }),
    row(7, { title: 'Lost Lookup', status: 'review', match: null, lookupFailed: true }),
    row(5, {
      title: 'Les Veilleurs',
      status: 'existing',
      match: { tvdbId: 70_001, source: 'mapping', seriesId: 12 },
    }),
    row(2, {
      title: 'Sakura Express 2nd Season',
      status: 'sequel',
      sequelReason: 'mapping',
      sequelFollowed: true,
    }),
  ],
};

export const REPORT: AnimeSeasonImportReport = {
  results: [
    {
      anilistId: 1,
      title: 'Lantern of the Tides',
      outcome: 'added',
      tvdbId: 90_001,
      seriesId: 40,
      error: null,
    },
    {
      anilistId: 3,
      title: 'Castle in the Clouds',
      outcome: 'failed',
      tvdbId: 91_003,
      seriesId: null,
      error: 'UPSTREAM_ERROR',
    },
    {
      anilistId: 4,
      title: 'Hoshizora Kitchen',
      outcome: 'added',
      tvdbId: 91_005,
      seriesId: 41,
      error: null,
    },
    {
      anilistId: 7,
      title: 'Lost Lookup',
      outcome: 'review',
      tvdbId: null,
      seriesId: null,
      error: null,
    },
    {
      anilistId: 5,
      title: 'Les Veilleurs',
      outcome: 'existing',
      tvdbId: 70_001,
      seriesId: 12,
      error: null,
    },
    {
      anilistId: 2,
      title: 'Sakura Express 2nd Season',
      outcome: 'sequel',
      tvdbId: null,
      seriesId: null,
      error: null,
    },
  ],
  counts: { added: 2, failed: 1, review: 1, existing: 1, sequel: 1, skipped: 0 },
};

export function routes(
  extra: Record<string, (call: FakeCall) => { status?: number; body?: unknown }> = {},
) {
  return fakeFetch({
    'GET /api/decouverte/animes/anime': () => ({ body: PREVIEW }),
    'GET /api/medias/anime/sonarr/quality-profiles': () => ({
      body: [
        { id: 4, name: 'HD-1080p' },
        { id: 6, name: 'Any' },
      ],
    }),
    'GET /api/medias/anime/sonarr/root-folders': () => ({
      body: [{ id: 1, path: '/anime', accessible: true, freeSpace: null }],
    }),
    'GET /api/medias/anime/sonarr/tags-json': () => ({ body: [] }),
    'GET /api/decouverte/animes/anime/mappings': () => ({ body: { items: [] } }),
    ...extra,
  });
}

export async function open(
  user: AuthUser = ADMIN,
  path = '/decouverte/animes?season=WINTER&year=2027',
) {
  const app = await mountApp(path, bootstrapOf({ user, services: SERVICES }));
  mounted.push(app.wrapper);
  await settle();
  return app;
}

export const q = (selector: string) => document.querySelector(selector);
export const click = (selector: string) => {
  const element = q(selector);
  if (!(element instanceof HTMLElement)) throw new Error(`introuvable : ${selector}`);
  element.click();
};

/**
 * Choisit pour une ligne la série proposée par Sonarr d'id TVDB donné, dans la
 * fenêtre du rapprochement manuel (#633), laissée ouverte.
 */
export async function chooseCandidate(anilistId: number, tvdbId: number): Promise<void> {
  click(
    `[data-test="anime-season-row-${String(anilistId)}"] [data-test="anime-season-manual-open"]`,
  );
  await settle();
  const rows = [
    ...document.querySelectorAll(
      '[data-test="anime-season-manual-candidates"] [data-test="anime-season-manual-result"]',
    ),
  ];
  const row = rows.find((item) => item.textContent.includes(`TVDB ${String(tvdbId)}`));
  const button = row?.querySelector('[data-test="anime-season-manual-choose"]');
  if (!(button instanceof HTMLElement)) throw new Error(`candidat introuvable : ${String(tvdbId)}`);
  button.click();
  await settle();
}
