// SPDX-License-Identifier: AGPL-3.0-or-later
// Faux AniList (#608), monté sous `/anilist` : Hubarr l'appelle via
// `HUBARR_ANILIST_API_URL` pendant les E2E (`POST /anilist/graphql/` pour
// l'API, `/anilist/covers/medium/<fichier>` pour les affiches,
// `/anilist/anime-list-full.json` pour la table d'ids des animés de Fribb).
//
// Saison inventée, la même pour toutes les saisons demandées (`seasonYear` =
// l'année demandée ; les candidats du faux Sonarr sont de 2027) :
// - 9001 « Lantern of the Tides » : table → TVDB 91001, saison 1, fiche
//   confirmée par son titre → nouvelle ;
// - 9002 « Sakura Express 2nd Season » : table → TVDB 70002, saison 2 → suite
//   d'une série de la bibliothèque (suivie) ;
// - 9003 « Castle in the Clouds » : hors table, titre et première diffusion
//   concordants dans Sonarr (TVDB 91003) → nouvelle ;
// - 9004 « Hoshizora Kitchen » : hors table, candidats proches (même titre
//   mais diffusé en 2019, ou autre titre) → à vérifier ;
// - 9005 « Les Veilleurs » : table → TVDB 70001, déjà dans la bibliothèque ;
// - 9006 « Castle in the Clouds: Second Siege » : relation `PREQUEL` → suite,
//   série d'origine (9003, hors table) inconnue ;
// - 9007 « Moonlit Bakery » : hors table, aucun candidat dans Sonarr (fiche
//   TVDB 91007 sous un autre titre) → à vérifier, rapprochement manuel (#633)
//   par TMDB (9701) ou par son id TVDB ;
// - 9008 « The Café Beyond the Snow » : hors table, trouvé par son dernier
//   synonyme seulement (TVDB 91008) → nouvelle.
// Les fiches sont servies par pages de deux (`perPage` ignoré) pour exercer la
// pagination. `POST /anilist/__state` simule la limite de requêtes
// (`{ "rateLimited": n }` : les n requêtes suivantes reçoivent un 429) ;
// `POST /anilist/__reset` rétablit l'état.

import type { FastifyPluginAsync, RouteHandlerMethod } from 'fastify';

/** PNG 1 × 1 transparent. */
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

const PAGE_SIZE = 2;

interface State {
  rateLimited: number;
  requests: number;
}
const state: State = { rateLimited: 0, requests: 0 };

type Media = Record<string, unknown>;

function media(
  id: number,
  romaji: string,
  english: string | null,
  extra: { synonyms?: string[]; prequel?: number; studio?: string; episodes?: number } = {},
): (year: number) => Media {
  return (year) => ({
    id,
    format: 'TV',
    title: { romaji, english, native: null },
    synonyms: extra.synonyms ?? [],
    startDate: { year, month: 1, day: 8 + (id % 10) },
    seasonYear: year,
    episodes: extra.episodes ?? 12,
    genres: ['Adventure', 'Fantasy'],
    coverImage: {
      large: `https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx${String(id)}-mock.png`,
    },
    studios: { nodes: [{ name: extra.studio ?? 'Studio Kerbrat' }] },
    relations: {
      edges:
        extra.prequel === undefined
          ? []
          : [{ relationType: 'PREQUEL', node: { id: extra.prequel, type: 'ANIME', format: 'TV' } }],
    },
  });
}

const SEASON = [
  media(9001, 'Shiokaze no Lantern', 'Lantern of the Tides'),
  media(9002, 'Sakura Express 2', 'Sakura Express 2nd Season'),
  media(9003, 'Kumo no Shiro', 'Castle in the Clouds', { synonyms: ['Cloud Castle'] }),
  media(9004, 'Hoshizora Kitchen', null),
  media(9005, 'Les Veilleurs', null, { studio: 'Atelier Polaire' }),
  media(9006, 'Kumo no Shiro: Dai Ni Shou', 'Castle in the Clouds: Second Siege', {
    prequel: 9003,
  }),
  media(9007, 'Tsukiakari Bakery', 'Moonlit Bakery'),
  media(9008, 'Yukiguni no Kissaten', 'The Café Beyond the Snow', {
    synonyms: ['Yukikissa', 'Snow Country Coffee', 'Café des neiges', 'Snowbound Café'],
  }),
];

/** Table d'ids de Fribb : une fiche par animé AniDB, comme le vrai fichier. */
const ANIME_IDS = [
  { type: 'TV', anidb_id: 19_001, anilist_id: 9001, tvdb_id: 91_001, season: { tvdb: 1 } },
  { type: 'TV', anidb_id: 19_002, anilist_id: 9002, tvdb_id: 70_002, season: { tvdb: 2 } },
  { type: 'TV', anidb_id: 19_005, anilist_id: 9005, tvdb_id: 70_001, season: { tvdb: 1 } },
  // Film sans id AniList : ignoré.
  { type: 'MOVIE', anidb_id: 19_100, imdb_id: ['tt0000001'], themoviedb_id: { movie: [1] } },
];

export const anilistMock: FastifyPluginAsync = async (app) => {
  app.post('/__reset', async () => {
    state.rateLimited = 0;
    state.requests = 0;
    return { ok: true };
  });

  app.post('/__state', async (request) => {
    const body = (request.body ?? {}) as Partial<State>;
    if (typeof body.rateLimited === 'number') state.rateLimited = body.rateLimited;
    return { ...state };
  });

  const graphql: RouteHandlerMethod = async (request, reply) => {
    state.requests += 1;
    if (state.rateLimited > 0) {
      state.rateLimited -= 1;
      void reply
        .code(429)
        .header('retry-after', '1')
        .header('x-ratelimit-limit', '30')
        .header('x-ratelimit-remaining', '0');
      return { errors: [{ message: 'Too Many Requests.', status: 429 }], data: null };
    }
    const variables = ((request.body as { variables?: Record<string, unknown> } | null)
      ?.variables ?? {}) as { seasonYear?: number; page?: number };
    const year = typeof variables.seasonYear === 'number' ? variables.seasonYear : 2027;
    const page = typeof variables.page === 'number' && variables.page > 0 ? variables.page : 1;
    const all = SEASON.map((build) => build(year));
    const slice = all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    void reply.header('x-ratelimit-limit', '30').header('x-ratelimit-remaining', '29');
    return {
      data: {
        Page: {
          pageInfo: { hasNextPage: page * PAGE_SIZE < all.length },
          media: slice,
        },
      },
    };
  };
  app.post('/graphql', graphql);
  app.post('/graphql/', graphql);

  app.get('/covers/medium/:file', async (_request, reply) => reply.type('image/png').send(PIXEL));

  app.get('/anime-list-full.json', async (_request, reply) =>
    // Le vrai fichier est servi en `text/plain` par raw.githubusercontent.com.
    reply.type('text/plain; charset=utf-8').send(JSON.stringify(ANIME_IDS)),
  );
};
