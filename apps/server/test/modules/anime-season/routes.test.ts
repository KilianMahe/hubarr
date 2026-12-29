// SPDX-License-Identifier: AGPL-3.0-or-later
// Import d'une saison d'animés AniList dans Sonarr (#608) : aperçu (statuts,
// caches, table absente), droits et CSRF, import et compte rendu, proxy des
// affiches, AniList indisponible, correspondances mémorisées. AniList, la table de Kometa et Sonarr sont
// simulés.

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  AnimeMapping,
  AnimeMappingList,
  AnimeSeasonImportReport,
  AnimeSeasonPreview,
  AnimeSeasonProgress,
  AuthUser,
} from '@hubarr/shared';
import { animeSeasonTopic } from '@hubarr/shared';
import { resolveTopic } from '../../../src/modules/events/topics';
import { setAnilistApiOrigin } from '../../../src/integrations/anilist/origin';
import { demoteUser } from '../../helpers';
import { EMAIL } from '../movies/radarr-env';
import { rawSeries, sonarrEnv, type SonarrEnv } from '../series/sonarr-env';
import { fakeUpstream, type FakeUpstream } from '../torrents/torrent-env';

const ANILIST = 'http://anilist.test';

function media(id: number, romaji: string, english: string | null, prequel?: number) {
  return {
    id,
    title: { romaji, english, native: null },
    synonyms: [],
    startDate: { year: 2027, month: 1, day: 9 },
    seasonYear: 2027,
    episodes: 12,
    genres: ['Action'],
    coverImage: { large: `https://s4.anilist.co/x/cover/large/bx${String(id)}-a.jpg` },
    studios: { nodes: [{ name: 'Studio' }] },
    relations: {
      edges:
        prequel === undefined
          ? []
          : [{ relationType: 'PREQUEL', node: { id: prequel, type: 'ANIME' } }],
    },
  };
}

const SEASON = [
  media(1, 'Atarashii', 'New Show'), // table → 501, saison 1
  media(2, 'Atarashii 2', null), // table → 501, saison 2 : suite
  media(3, 'Kumo', 'Cloud Castle'), // titre exact → 503
  media(4, 'Hoshi', null), // candidats proches : à vérifier
  media(5, 'Mukashi', null), // table → 1001, déjà dans la bibliothèque
  media(6, 'Kumo 2', 'Cloud Castle II', 3), // PREQUEL : suite
];

/** Table d'ids de Fribb : une fiche par animé AniDB. */
const ANIME_IDS = [
  { anidb_id: 11, anilist_id: 1, tvdb_id: 501, season: { tvdb: 1 } },
  { anidb_id: 12, anilist_id: 2, tvdb_id: 501, season: { tvdb: 2 } },
  { anidb_id: 15, anilist_id: 5, tvdb_id: 1001, season: { tvdb: 1 } },
];

const LOOKUP: Record<string, unknown[]> = {
  'tvdb:501': [{ title: 'New Show', year: 2027, tvdbId: 501, images: [], seasons: [] }],
  'tvdb:503': [{ title: 'Cloud Castle', year: 2027, tvdbId: 503, images: [], seasons: [] }],
  'tvdb:504': [{ title: 'Hoshi', year: 2019, tvdbId: 504, images: [], seasons: [] }],
  'tvdb:505': [{ title: 'Hoshi Deluxe', year: 2027, tvdbId: 505, images: [], seasons: [] }],
  'Cloud Castle': [{ title: 'Cloud Castle', year: 2027, tvdbId: 503, images: [] }],
  Hoshi: [
    { title: 'Hoshi', year: 2019, tvdbId: 504, images: [] },
    { title: 'Hoshi Deluxe', year: 2027, tvdbId: 505, images: [] },
  ],
};

describe('import d’une saison d’animés', () => {
  let env: SonarrEnv;
  let anilist: FakeUpstream;

  beforeEach(async () => {
    setAnilistApiOrigin(ANILIST);
    env = await sonarrEnv();
    anilist = fakeUpstream(env.agent, ANILIST);
    anilist.on('POST /graphql/', (call) => {
      const page = (call.body as { variables: { page: number } }).variables.page;
      return {
        body: {
          data: {
            Page: {
              pageInfo: { hasNextPage: page === 1 },
              media: page === 1 ? SEASON.slice(0, 3) : SEASON.slice(3),
            },
          },
        },
      };
    });
    anilist.on('GET /anime-list-full.json', { text: JSON.stringify(ANIME_IDS) });
    env.sonarr.on('GET', '/api/v3/series', [rawSeries(1)]);
    env.sonarr.onCall('GET', '/api/v3/series/lookup', (call) => ({
      status: 200,
      body: LOOKUP[call.query.get('term') ?? ''] ?? [],
    }));
    let nextId = 50;
    env.sonarr.onCall('POST', '/api/v3/series', (call) => {
      nextId += 1;
      return { status: 201, body: { ...(call.body as object), id: nextId } };
    });
  });
  afterEach(async () => {
    await env.close();
    setAnilistApiOrigin(undefined);
  });

  const url = (path = '') => `/api/decouverte/animes/${env.instance.slug}${path}`;
  const preview = () => env.browser.get(url('?season=WINTER&year=2027'));
  const doImport = (items: { anilistId: number; tvdbId: number }[], extra: object = {}) =>
    env.browser.post(url('/import'), {
      season: 'WINTER',
      year: 2027,
      items,
      rootFolderPath: '/anime',
      ...extra,
    });

  it('aperçu : statut de chaque série, table chargée, affiche et lien', async () => {
    const response = await preview();
    expect(response.statusCode).toBe(200);
    const body = response.json<AnimeSeasonPreview>();
    expect(body.mapping).toBe(true);
    expect(body.rows.map((row) => [row.anilistId, row.status])).toEqual([
      [1, 'new'],
      [2, 'sequel'],
      [3, 'new'],
      [4, 'review'],
      [5, 'existing'],
      [6, 'sequel'],
    ]);
    const [first, second, third, fourth, fifth, sixth] = body.rows;
    expect(first?.match).toEqual({ tvdbId: 501, source: 'mapping', seriesId: null });
    expect(first?.cover).toBe('bx1-a.jpg');
    expect(first?.url).toBe('https://anilist.co/anime/1');
    expect(second?.sequelReason).toBe('mapping');
    // Série d'origine (TVDB 501) absente de la bibliothèque.
    expect(second?.sequelFollowed).toBe(false);
    expect(first?.sequelFollowed).toBeNull();
    expect(third?.match).toEqual({ tvdbId: 503, source: 'title', seriesId: null });
    expect(fourth?.candidates.map((c) => c.tvdbId)).toEqual([504, 505]);
    expect(fifth?.match?.seriesId).toBe(1);
    expect(sixth?.sequelReason).toBe('prequel');
    // Animé précédent sans ids connus : suivi inconnu.
    expect(sixth?.sequelFollowed).toBeNull();
    // Suite sans id TVDB connu (6) : candidats de la recherche par titres.
    expect(sixth?.match).toBeNull();
    expect(sixth?.candidates.map((c) => c.tvdbId)).toEqual([503]);
    expect(second?.match).toEqual({ tvdbId: 501, source: 'mapping', seriesId: null });
    const terms = env.sonarr
      .callsTo('GET', '/api/v3/series/lookup')
      .map((c) => c.query.get('term'));
    // Recherches menées en parallèle : ordre libre. L'indice de « New Show »
    // est vérifié par sa fiche (`tvdb:501`) ; le titre anglais exact
    // (« Cloud Castle ») suffit pour la série 3. La suite 2 (série d'origine
    // connue) ne cherche rien ; la suite 6 cherche tous ses titres et variantes.
    expect(terms.sort()).toEqual([
      'Cloud Castle',
      'Cloud Castle II',
      'Hoshi',
      'Kumo',
      'Kumo 2',
      'tvdb:501',
    ]);
  });

  it('id TVDB de la table obsolète : série de la bibliothèque reconnue par son id IMDb', async () => {
    // Table : TVDB 465 (fiche disparue) et IMDb tt0000501 ; Sonarr a la série sous TVDB 9501.
    anilist.on('GET /anime-list-full.json', {
      text: JSON.stringify([
        { anilist_id: 1, tvdb_id: 465, season: { tvdb: 1 }, imdb_id: ['tt0000501'] },
      ]),
    });
    env.sonarr.on('GET', '/api/v3/series', [
      rawSeries(1),
      rawSeries(2, { title: 'Autre titre', year: 2027, tvdbId: 9501, imdbId: 'tt0000501' }),
    ]);
    const row = (await preview()).json<AnimeSeasonPreview>().rows.find((r) => r.anilistId === 1);
    expect(row).toMatchObject({
      status: 'existing',
      match: { tvdbId: 9501, source: 'mapping', seriesId: 2 },
    });
    const terms = env.sonarr
      .callsTo('GET', '/api/v3/series/lookup')
      .map((c) => c.query.get('term'));
    expect(terms).not.toContain('tvdb:465');
    const report = (
      await doImport([{ anilistId: 1, tvdbId: 465 }])
    ).json<AnimeSeasonImportReport>();
    expect(report.results.find((r) => r.anilistId === 1)).toMatchObject({
      outcome: 'existing',
      seriesId: 2,
    });
    expect(env.sonarr.callsTo('POST', '/api/v3/series')).toHaveLength(0);
  });

  it('aperçu en cache : AniList et Sonarr interrogés une seule fois', async () => {
    await preview();
    await preview();
    expect(anilist.callsTo('POST /graphql/')).toHaveLength(2);
    expect(anilist.callsTo('GET /anime-list-full.json')).toHaveLength(1);
    expect(env.sonarr.callsTo('GET', '/api/v3/series/lookup')).toHaveLength(6);
  });

  it('avancement suivi pendant le chargement, retiré à la fin', async () => {
    const store = env.app.animeSeasonProgress;
    const seen: (AnimeSeasonProgress | null)[] = [];
    env.sonarr.onCall('GET', '/api/v3/series/lookup', (call) => {
      const current = store.get(env.instance.slug, 'WINTER', 2027);
      seen.push(current === null ? null : { ...current });
      return { status: 200, body: LOOKUP[call.query.get('term') ?? ''] ?? [] };
    });
    expect((await preview()).statusCode).toBe(200);
    expect(seen.length).toBeGreaterThan(0);
    for (const item of seen) {
      expect(item).toMatchObject({ anilist: true, mapping: true, library: true, total: 6 });
      expect(item?.title).not.toBeNull();
    }
    expect(seen.at(-1)?.matched).toBeGreaterThan(0);
    expect(store.get(env.instance.slug, 'WINTER', 2027)).toBeNull();
  });

  it('avancement retiré aussi après un échec', async () => {
    anilist.on('POST /graphql/', { status: 500, body: {} });
    expect((await preview()).statusCode).toBeGreaterThanOrEqual(500);
    expect(env.app.animeSeasonProgress.get(env.instance.slug, 'WINTER', 2027)).toBeNull();
  });

  it('sujet du flux temps réel : instance lisible, saison valide', () => {
    const user = { id: 1, role: 'user', permissions: {} } as unknown as AuthUser;
    const admin = { ...user, role: 'admin' } as AuthUser;
    const topic = animeSeasonTopic(env.instance.slug, 'WINTER', 2027);
    expect(resolveTopic(env.app, topic, admin)?.name).toBe(topic);
    expect(resolveTopic(env.app, topic, user)).toBeNull();
    expect(resolveTopic(env.app, `animes.${env.instance.slug}.monsoon-2027`, admin)).toBeNull();
    expect(resolveTopic(env.app, animeSeasonTopic('absente', 'WINTER', 2027), admin)).toBeNull();
  });

  it('table indisponible : recherche par titre seule', async () => {
    anilist.on('GET /anime-list-full.json', { status: 404, text: 'Not Found' });
    const body = (await preview()).json<AnimeSeasonPreview>();
    expect(body.mapping).toBe(false);
    expect(body.rows.map((row) => row.status)).toEqual([
      'review',
      'review',
      'new',
      'review',
      'review',
      'sequel',
    ]);
  });

  it('recherche Sonarr en échec : aperçu rendu, ligne à vérifier signalée', async () => {
    env.sonarr.onCall('GET', '/api/v3/series/lookup', (call) =>
      call.query.get('term') === 'Hoshi'
        ? { status: 500, body: { message: 'SkyHook down' } }
        : { status: 200, body: LOOKUP[call.query.get('term') ?? ''] ?? [] },
    );
    const response = await preview();
    expect(response.statusCode).toBe(200);
    const rows = response.json<AnimeSeasonPreview>().rows;
    expect(rows.find((row) => row.anilistId === 4)).toMatchObject({
      status: 'review',
      lookupFailed: true,
      candidates: [],
    });
    expect(rows.find((row) => row.anilistId === 3)?.lookupFailed).toBe(false);
  });

  it('paramètres validés', async () => {
    expect((await env.browser.get(url('?season=MONSOON&year=2027'))).statusCode).toBe(400);
    expect((await env.browser.get(url('?season=WINTER&year=1800'))).statusCode).toBe(400);
  });

  it('AniList indisponible : erreur du service `anilist`', async () => {
    anilist.on('POST /graphql/', { status: 500, text: 'boom' });
    const response = await preview();
    expect(response.statusCode).toBeGreaterThanOrEqual(500);
    expect(response.json()).toMatchObject({ code: 'UPSTREAM_ERROR', service: 'anilist' });
  });

  it('droits : lecture pour l’aperçu, écriture pour l’import ; anonyme refusé', async () => {
    demoteUser(env.database, EMAIL, { [`sonarr:${env.instance.slug}`]: 'read' });
    expect((await preview()).statusCode).toBe(200);
    expect((await doImport([{ anilistId: 1, tvdbId: 501 }])).statusCode).toBe(403);
    demoteUser(env.database, EMAIL, {});
    expect((await preview()).statusCode).toBe(403);
    const anonymous = await env.app.inject({ method: 'GET', url: url('?season=WINTER&year=2027') });
    expect(anonymous.statusCode).toBe(401);
  });

  it('import sans jeton CSRF refusé', async () => {
    const token = env.browser.csrf;
    env.browser.csrf = undefined;
    const response = await doImport([{ anilistId: 1, tvdbId: 501 }]);
    env.browser.csrf = token;
    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ code: 'CSRF' });
  });

  it('import : ajouts en anime, suites et lignes non cochées gardées au compte rendu', async () => {
    const response = await doImport(
      [
        { anilistId: 1, tvdbId: 999 }, // ligne sûre : la correspondance de l'aperçu l'emporte
        { anilistId: 2, tvdbId: 501 }, // suite de 1 : série d'origine ajoutée juste avant
        { anilistId: 4, tvdbId: 504 }, // « à vérifier » : candidat choisi
        { anilistId: 5, tvdbId: 1001 }, // déjà présente
        { anilistId: 77, tvdbId: 7 }, // hors saison
      ],
      { qualityProfileId: 3, searchForMissing: true },
    );
    expect(response.statusCode).toBe(200);
    const report = response.json<AnimeSeasonImportReport>();
    expect(report.results.map((r) => [r.anilistId, r.outcome, r.tvdbId])).toEqual([
      [77, 'failed', 7],
      [1, 'added', 501],
      [2, 'existing', 501],
      [3, 'skipped', 503],
      [4, 'added', 504],
      [5, 'existing', 1001],
      [6, 'sequel', null],
    ]);
    expect(report.results[0]?.error).toBe('NOT_IN_SEASON');
    expect(report.counts).toEqual({
      added: 2,
      existing: 2,
      sequel: 1,
      review: 0,
      skipped: 1,
      failed: 1,
    });
    const added = env.sonarr.callsTo('POST', '/api/v3/series').map((c) => c.body);
    expect(added).toHaveLength(2);
    expect(added[0]).toMatchObject({
      tvdbId: 501,
      seriesType: 'anime',
      qualityProfileId: 3,
      rootFolderPath: '/anime',
      monitored: true,
      seasonFolder: true,
      addOptions: { monitor: 'all', searchForMissingEpisodes: true },
    });
    expect(env.libraryCached()).toBe(false);
  });

  it('import d’une suite absente de Sonarr : série d’origine ou candidat choisi, toutes saisons surveillées', async () => {
    const response = await doImport(
      [
        { anilistId: 2, tvdbId: 999 }, // série d'origine connue : elle l'emporte
        { anilistId: 6, tvdbId: 503 }, // série d'origine inconnue : candidat choisi
      ],
      { monitor: 'firstSeason' },
    );
    expect(response.statusCode).toBe(200);
    const report = response.json<AnimeSeasonImportReport>();
    expect(
      report.results
        .filter((r) => r.anilistId === 2 || r.anilistId === 6)
        .map((r) => [r.anilistId, r.outcome, r.tvdbId]),
    ).toEqual([
      [2, 'added', 501],
      [6, 'added', 503],
    ]);
    const added = env.sonarr.callsTo('POST', '/api/v3/series').map((c) => c.body);
    expect(added).toHaveLength(2);
    for (const body of added) expect(body).toMatchObject({ addOptions: { monitor: 'all' } });
  });

  it('import : échec d’un ajout consigné, ligne « à vérifier » non cochée', async () => {
    env.sonarr.on('POST', '/api/v3/series', { message: 'boom' }, 500);
    const report = (
      await doImport([{ anilistId: 3, tvdbId: 503 }])
    ).json<AnimeSeasonImportReport>();
    const byId = new Map(report.results.map((r) => [r.anilistId, r]));
    expect(byId.get(3)).toMatchObject({ outcome: 'failed', error: 'UPSTREAM_ERROR' });
    expect(byId.get(4)?.outcome).toBe('review');
    expect(byId.get(1)?.outcome).toBe('skipped');
  });

  it('import : requête validée (au moins une ligne, dossier racine)', async () => {
    expect((await doImport([])).statusCode).toBe(400);
    expect(
      (await doImport([{ anilistId: 1, tvdbId: 501 }], { rootFolderPath: ' ' })).statusCode,
    ).toBe(400);
  });

  it('affiche : proxy du CDN, nom de fichier contrôlé, 404', async () => {
    anilist.on('GET /covers/medium/bx1-a.jpg', {
      text: 'JPEG',
      headers: { 'content-type': 'image/jpeg' },
    });
    const cover = await env.browser.get('/api/decouverte/animes/cover/bx1-a.jpg');
    expect(cover.statusCode).toBe(200);
    expect(cover.headers['content-type']).toBe('image/jpeg');
    expect(cover.body).toBe('JPEG');
    expect((await env.browser.get('/api/decouverte/animes/cover/bx9-z.jpg')).statusCode).toBe(404);
    expect((await env.browser.get('/api/decouverte/animes/cover/a..b')).statusCode).toBe(400);
  });

  describe('correspondances mémorisées', () => {
    const save = (body: object = {}) =>
      env.browser.post(url('/mappings'), {
        anilistId: 4,
        tvdbId: 505,
        title: 'Hoshi',
        tvdbTitle: 'Hoshi Deluxe',
        tvdbYear: 2027,
        season: 'WINTER',
        year: 2027,
        ...body,
      });
    const forget = (anilistId: number) =>
      env.browser.post(url(`/mappings/${String(anilistId)}/delete`));
    const list = async () =>
      (await env.browser.get(url('/mappings'))).json<AnimeMappingList>().items;

    it('mémorisée : ligne « à vérifier » résolue aux aperçus suivants, sans recherche', async () => {
      await preview();
      const saved = await save();
      expect(saved.statusCode).toBe(200);
      expect(saved.json<AnimeMapping>()).toMatchObject({
        anilistId: 4,
        tvdbId: 505,
        season: 'WINTER',
      });

      const before = env.sonarr.callsTo('GET', '/api/v3/series/lookup').length;
      const row = (await preview()).json<AnimeSeasonPreview>().rows.find((r) => r.anilistId === 4);
      expect(row).toMatchObject({
        status: 'new',
        match: { tvdbId: 505, source: 'manual', seriesId: null },
        candidates: [],
      });
      // Seules « Cloud Castle » et la suite sans id repassent par la recherche (cache vidé).
      const terms = env.sonarr
        .callsTo('GET', '/api/v3/series/lookup')
        .slice(before)
        .map((c) => c.query.get('term'));
      expect(terms.sort()).toEqual([
        'Cloud Castle',
        'Cloud Castle II',
        'Kumo',
        'Kumo 2',
        'tvdb:501',
      ]);

      const items = await list();
      expect(items).toHaveLength(1);
      expect(items[0]).toMatchObject({ anilistId: 4, tvdbTitle: 'Hoshi Deluxe', tvdbYear: 2027 });
    });

    it('prioritaire sur la table et les suites ; déjà présente si la série est dans Sonarr', async () => {
      await save({ anilistId: 2, tvdbId: 1001, title: 'Atarashii 2', tvdbTitle: 'Mukashi' });
      const row = (await preview()).json<AnimeSeasonPreview>().rows.find((r) => r.anilistId === 2);
      expect(row).toMatchObject({
        status: 'existing',
        sequelReason: null,
        match: { tvdbId: 1001, source: 'manual', seriesId: 1 },
      });
    });

    it('remplacée par un nouveau choix, puis oubliée : la ligne redevient « à vérifier »', async () => {
      await save();
      await save({ tvdbId: 504, tvdbTitle: 'Hoshi', tvdbYear: 2019 });
      expect((await list()).map((m) => m.tvdbId)).toEqual([504]);

      expect((await forget(4)).json()).toEqual({ ok: true });
      expect(await list()).toEqual([]);
      const row = (await preview()).json<AnimeSeasonPreview>().rows.find((r) => r.anilistId === 4);
      expect(row?.status).toBe('review');
      expect((await forget(4)).statusCode).toBe(404);
    });

    it('import : la correspondance mémorisée est importée', async () => {
      await save();
      const report = (
        await doImport([{ anilistId: 4, tvdbId: 505 }])
      ).json<AnimeSeasonImportReport>();
      expect(report.results.find((r) => r.anilistId === 4)).toMatchObject({
        outcome: 'added',
        tvdbId: 505,
      });
    });

    it('droits : lecture pour la liste, écriture pour mémoriser et oublier ; CSRF ; validation', async () => {
      expect((await save({ tvdbId: 0 })).statusCode).toBe(400);
      expect((await save({ season: 'MONSOON' })).statusCode).toBe(400);
      expect((await save({ tvdbTitle: ' ' })).statusCode).toBe(400);

      const token = env.browser.csrf;
      env.browser.csrf = undefined;
      expect((await save()).statusCode).toBe(403);
      env.browser.csrf = token;
      expect((await save()).statusCode).toBe(200);

      demoteUser(env.database, EMAIL, { [`sonarr:${env.instance.slug}`]: 'read' });
      expect((await env.browser.get(url('/mappings'))).statusCode).toBe(200);
      expect((await save()).statusCode).toBe(403);
      expect((await forget(4)).statusCode).toBe(403);
      demoteUser(env.database, EMAIL, {});
      expect((await env.browser.get(url('/mappings'))).statusCode).toBe(403);
      expect((await env.browser.get('/api/decouverte/animes/inconnue/mappings')).statusCode).toBe(
        403,
      );
    });
  });
});
