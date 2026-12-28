// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages Sonarr (P3a.3) : file d'attente (suppression, grab, import des
// téléchargements bloqués, relecture des clients), manquants, cutoff,
// historique, liste de blocage, système, import par lot.

import type {
  ArrSystemResponse,
  MissingSeriesPage,
  SeriesBlocklistPage,
  WantedEpisodePage,
} from '@hubarr/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { demoteUser } from '../../helpers';
import { EMAIL } from '../movies/radarr-env';
import { rawSeries, sonarrEnv, warmSeries, type SonarrEnv } from './sonarr-env';

let env: SonarrEnv;
beforeEach(async () => {
  env = await sonarrEnv();
});
afterEach(async () => {
  await env.close();
});

describe('file d’attente (n° 201 à 206)', () => {
  it('file normalisée', async () => {
    env.sonarr.on('GET', '/api/v3/queue', {
      records: [
        {
          id: 3,
          seriesId: 1,
          series: { title: 'Dark' },
          episode: { seasonNumber: 1, episodeNumber: 2, title: 'Lies' },
          size: 100,
          sizeleft: 25,
          status: 'downloading',
        },
      ],
    });
    const response = await env.browser.get(env.url('/queue'));
    expect(response.json()).toEqual([
      expect.objectContaining({
        id: 3,
        seriesTitle: 'Dark',
        episode: 'S01E02 — Lies',
        sizeleft: 25,
      }),
    ]);
    const call = env.sonarr.callsTo('GET', '/api/v3/queue')[0];
    expect(call?.query.get('includeEpisode')).toBe('true');
  });

  it('suppression avec options, grab, relecture des clients', async () => {
    env.sonarr.on('DELETE', '/api/v3/queue/3');
    env.sonarr.on('POST', '/api/v3/queue/grab/3', {});
    env.sonarr.on('POST', '/api/v3/command', { id: 1 });
    await env.browser.post(env.url('/queue/3/delete'), { removeFromClient: true });
    const deletion = env.sonarr.callsTo('DELETE', '/api/v3/queue/3')[0];
    expect(deletion?.query.get('removeFromClient')).toBe('true');
    expect(deletion?.query.get('blocklist')).toBe('false');
    await env.browser.post(env.url('/queue/3/grab'));
    // Plus de grab groupé ni d'import des bloqués (actions retirées de l'interface).
    expect((await env.browser.post(env.url('/queue/grab/bulk'), { ids: [3] })).statusCode).toBe(
      404,
    );
    expect((await env.browser.post(env.url('/queue/import'), { items: [] })).statusCode).toBe(404);
    await env.browser.post(env.url('/queue/refresh'));
    expect(env.sonarr.callsTo('POST', '/api/v3/command')[0]?.body).toEqual({
      name: 'RefreshMonitoredDownloads',
    });
  });

  it('relecture des clients ouverte au droit de lecture ; suppression refusée', async () => {
    demoteUser(env.database, EMAIL, { [`sonarr:${env.instance.slug}`]: 'read' });
    env.sonarr.on('POST', '/api/v3/command', { id: 1 });
    expect((await env.browser.post(env.url('/queue/refresh'))).statusCode).toBe(200);
    expect((await env.browser.post(env.url('/queue/3/delete'), {})).statusCode).toBe(403);
    expect(env.sonarr.callsTo('POST', '/api/v3/command')).toHaveLength(1);
  });
});

describe('import manuel d’un élément de la file', () => {
  it('aperçu par downloadId puis import des épisodes choisis, cache invalidé', async () => {
    await warmSeries(env);
    env.sonarr.on('GET', '/api/v3/queue', {
      records: [{ id: 5, seriesId: 1, downloadId: 'HASH5', outputPath: '/dl/Show' }],
    });
    const quality = { quality: { id: 3, name: 'WEBDL-1080p' }, revision: { version: 1 } };
    env.sonarr.on('GET', '/api/v3/manualimport', [
      {
        path: '/dl/Show/E05.mkv',
        relativePath: 'E05.mkv',
        size: 500,
        series: { id: 1, title: 'Série' },
        seasonNumber: 2,
        episodes: [{ id: 25, seasonNumber: 2, episodeNumber: 5, title: 'Cinq' }],
        quality,
        languages: [{ id: 2, name: 'French' }],
        releaseType: 'singleEpisode',
        rejections: [{ reason: 'Unable to parse episode' }],
      },
    ]);
    const preview = await env.browser.get(env.url('/queue/5/manual-import'));
    expect(env.sonarr.callsTo('GET', '/api/v3/manualimport')[0]?.query.get('downloadId')).toBe(
      'HASH5',
    );
    expect(preview.json()).toEqual({
      files: [
        {
          path: '/dl/Show/E05.mkv',
          name: 'E05.mkv',
          size: 500,
          quality: { id: 3, name: 'WEBDL-1080p' },
          languages: [{ id: 2, name: 'French' }],
          releaseGroup: null,
          rejections: ['Unable to parse episode'],
          series: { id: 1, title: 'Série' },
          seasonNumber: 2,
          episodes: [{ id: 25, seasonNumber: 2, episodeNumber: 5, title: 'Cinq' }],
        },
      ],
    });

    env.sonarr.on('GET', '/api/v3/qualitydefinition', []);
    env.sonarr.on('POST', '/api/v3/command', { id: 41 });
    const response = await env.browser.post(env.url('/queue/5/manual-import'), {
      files: [
        {
          path: '/dl/Show/E05.mkv',
          seriesId: 1,
          episodeIds: [25, 26],
          qualityId: 3,
          languages: [{ id: 2, name: 'French' }],
          releaseGroup: 'GRP',
        },
      ],
    });
    expect(response.json()).toEqual({ ok: true, cmdId: 41 });
    expect(env.sonarr.callsTo('POST', '/api/v3/command')[0]?.body).toEqual({
      name: 'ManualImport',
      importMode: 'auto',
      files: [
        {
          path: '/dl/Show/E05.mkv',
          folderName: null,
          seriesId: 1,
          episodeIds: [25, 26],
          releaseType: 'multiEpisode',
          quality,
          languages: [{ id: 2, name: 'French' }],
          releaseGroup: 'GRP',
          indexerFlags: 0,
          downloadId: 'HASH5',
          customFormats: [],
          customFormatScore: 0,
        },
      ],
    });
    expect(env.libraryCached()).toBe(false);
  });

  it('téléchargement non terminé : aucun fichier, Sonarr n’est pas interrogé (500 de Sonarr 4)', async () => {
    env.sonarr.on('GET', '/api/v3/queue', {
      records: [{ id: 5, seriesId: 1, status: 'warning', downloadId: 'HASH5' }],
    });
    env.sonarr.on('GET', '/api/v3/qualitydefinition', []);
    const preview = await env.browser.get(env.url('/queue/5/manual-import'));
    expect(preview.statusCode).toBe(200);
    expect(preview.json()).toEqual({ files: [] });
    const refused = await env.browser.post(env.url('/queue/5/manual-import'), {
      files: [
        {
          path: '/dl/Show/E05.mkv',
          seriesId: 1,
          episodeIds: [25],
          qualityId: 3,
          languages: [],
          releaseGroup: null,
        },
      ],
    });
    expect(refused.statusCode).toBe(400);
    expect(env.sonarr.callsTo('GET', '/api/v3/manualimport')).toHaveLength(0);
    expect(env.sonarr.callsTo('POST', '/api/v3/command')).toHaveLength(0);
  });

  it('sans downloadId : aperçu du dossier ; fichier étranger → 400 ; sans épisode → 400', async () => {
    env.sonarr.on('GET', '/api/v3/queue', { records: [{ id: 5, outputPath: '/dl/Show' }] });
    env.sonarr.on('GET', '/api/v3/manualimport', [{ path: '/dl/Show/E05.mkv' }]);
    env.sonarr.on('GET', '/api/v3/qualitydefinition', []);
    await env.browser.get(env.url('/queue/5/manual-import'));
    expect(env.sonarr.callsTo('GET', '/api/v3/manualimport')[0]?.query.get('folder')).toBe(
      '/dl/Show',
    );
    const file = { seriesId: 1, qualityId: 3, languages: [], releaseGroup: null };
    const foreign = await env.browser.post(env.url('/queue/5/manual-import'), {
      files: [{ ...file, path: '/dl/Other/x.mkv', episodeIds: [1] }],
    });
    expect(foreign.statusCode).toBe(400);
    const noEpisode = await env.browser.post(env.url('/queue/5/manual-import'), {
      files: [{ ...file, path: '/dl/Show/E05.mkv', episodeIds: [] }],
    });
    expect(noEpisode.statusCode).toBe(400);
    expect(env.sonarr.callsTo('POST', '/api/v3/command')).toHaveLength(0);
  });
});

describe('manquants, cutoff (n° 154, 155)', () => {
  it('épisodes manquants : série, code, date locale ; tri et requête de l’original', async () => {
    env.sonarr.on('GET', '/api/v3/wanted/missing', {
      totalRecords: 120,
      records: [
        {
          id: 7,
          seriesId: 1,
          seasonNumber: 2,
          episodeNumber: 5,
          title: 'Five',
          airDate: '2024-03-03',
          airDateUtc: '2024-03-04T01:00:00Z',
          series: {
            title: 'Dark',
            images: [{ coverType: 'poster', remoteUrl: 'https://artworks.thetvdb.com/dark.jpg' }],
          },
        },
      ],
    });
    const body = (await env.browser.get(env.url('/manquants?page=3'))).json<WantedEpisodePage>();
    expect(body).toEqual({
      records: [
        {
          id: 7,
          seriesId: 1,
          seriesTitle: 'Dark',
          poster: 'https://artworks.thetvdb.com/dark.jpg',
          seasonNumber: 2,
          episodeNumber: 5,
          title: 'Five',
          airDate: '2024-03-03',
          airDateUtc: '2024-03-04T01:00:00.000Z',
          quality: null,
        },
      ],
      totalRecords: 120,
      page: 3,
      pageSize: 50,
    });
    const query = env.sonarr.callsTo('GET', '/api/v3/wanted/missing')[0]?.query;
    expect([query?.get('page'), query?.get('sortKey'), query?.get('monitored')]).toEqual([
      '3',
      'airDateUtc',
      'true',
    ]);
  });

  it('manquants par série : ordre de diffusion, épisodes récents d’abord, spéciaux à la fin', async () => {
    const episode = (id: number, seriesId: number, season: number, number: number) => ({
      id,
      seriesId,
      seasonNumber: season,
      episodeNumber: number,
      title: `Ep ${id}`,
      airDate: '2024-03-03',
      series: { title: seriesId === 1 ? 'Dark' : 'Severance' },
    });
    env.sonarr.on('GET', '/api/v3/wanted/missing', {
      totalRecords: 5,
      records: [
        episode(10, 2, 2, 1),
        episode(11, 1, 0, 3),
        episode(12, 1, 1, 1),
        episode(13, 1, 2, 4),
        episode(14, 1, 2, 5),
      ],
    });
    const body = (await env.browser.get(env.url('/manquants/series'))).json<MissingSeriesPage>();
    expect(
      body.records.map((group) => [group.seriesTitle, group.episodes.map(({ id }) => id)]),
    ).toEqual([
      ['Severance', [10]],
      ['Dark', [14, 13, 12, 11]],
    ]);
    expect(body).toMatchObject({
      totalRecords: 2,
      totalEpisodes: 5,
      allRecords: 2,
      page: 1,
      pageSize: 50,
    });
    // Tout est lu en une fois : la pagination porte sur les séries.
    expect(env.sonarr.callsTo('GET', '/api/v3/wanted/missing')).toHaveLength(1);
    const second = await env.browser.get(env.url('/manquants/series?page=2'));
    expect(second.json<MissingSeriesPage>()).toMatchObject({ records: [], totalRecords: 2 });

    // Recherche par titre : séries trouvées, et le total sans la recherche.
    const search = await env.browser.get(env.url('/manquants/series?q=dark'));
    expect(search.json<MissingSeriesPage>()).toMatchObject({
      records: [{ seriesTitle: 'Dark' }],
      totalRecords: 1,
      totalEpisodes: 4,
      allRecords: 2,
    });

    // Nombre d'épisodes manquants, seul ou avec la recherche ; valeur inconnue ignorée.
    const titles = async (query: string) =>
      (await env.browser.get(env.url(`/manquants/series?${query}`)))
        .json<MissingSeriesPage>()
        .records.map((group) => group.seriesTitle);
    expect(await titles('count=1')).toEqual(['Severance']);
    expect(await titles('count=2-5')).toEqual(['Dark']);
    expect(await titles('count=1&q=dark')).toEqual([]);
    expect(await titles('count=4')).toEqual(['Severance', 'Dark']);
    const tier = await env.browser.get(env.url('/manquants/series?count=2-5'));
    expect(tier.json<MissingSeriesPage>()).toMatchObject({
      totalRecords: 1,
      totalEpisodes: 4,
      allRecords: 2,
    });
    const episodes = (
      await env.browser.get(env.url('/manquants?q=dark'))
    ).json<WantedEpisodePage>();
    expect(episodes.records.map(({ id }) => id)).toEqual([11, 12, 13, 14]);
    expect(episodes.totalRecords).toBe(4);
  });

  it('manquants par série : tri par sortie, ajout ou titre, dates inconnues à la fin', async () => {
    const episode = (id: number, series: object) => ({
      id,
      seriesId: id,
      seasonNumber: 1,
      episodeNumber: 1,
      airDate: '2024-03-03',
      series,
    });
    env.sonarr.on('GET', '/api/v3/wanted/missing', {
      totalRecords: 4,
      records: [
        episode(1, { title: 'Inconnue', year: 0 }),
        episode(2, {
          title: 'Émeraude',
          year: 2017,
          firstAired: '2017-12-01T00:00:00Z',
          added: '2020-01-01T00:00:00Z',
        }),
        episode(3, { title: 'Zodiaque', year: 2022, added: '2023-01-01T00:00:00Z' }),
        episode(4, {
          title: 'Dark',
          year: 2017,
          firstAired: '2017-03-01T00:00:00Z',
          added: '2024-01-01T00:00:00Z',
        }),
      ],
    });
    const listed = async (sort: string) =>
      (await env.browser.get(env.url(`/manquants/series?sort=${sort}`))).json<MissingSeriesPage>()
        .records;
    const ids = async (sort: string) => (await listed(sort)).map(({ seriesId }) => seriesId);
    expect(await ids('aired-desc')).toEqual([1, 2, 3, 4]);
    expect(await ids('release-desc')).toEqual([3, 2, 4, 1]);
    expect(await ids('release-asc')).toEqual([4, 2, 3, 1]);
    expect(await ids('added-desc')).toEqual([4, 3, 2, 1]);
    expect(await ids('title-asc')).toEqual([4, 2, 1, 3]);
    expect((await listed('release-desc')).map(({ year }) => year)).toEqual([
      2022,
      2017,
      2017,
      null,
    ]);
  });

  it('cutoff : qualité actuelle du fichier (demandée à Sonarr)', async () => {
    env.sonarr.on('GET', '/api/v3/wanted/cutoff', {
      totalRecords: 1,
      records: [
        {
          id: 8,
          seasonNumber: 1,
          episodeNumber: 1,
          series: { title: 'Dark' },
          episodeFile: { quality: { quality: { name: 'HDTV-720p' } } },
        },
      ],
    });
    const body = (await env.browser.get(env.url('/cutoff'))).json<WantedEpisodePage>();
    expect(body.records[0]?.quality).toBe('HDTV-720p');
    expect(
      env.sonarr.callsTo('GET', '/api/v3/wanted/cutoff')[0]?.query.get('includeEpisodeFile'),
    ).toBe('true');
  });
});

describe('historique, liste de blocage (n° 156 à 159)', () => {
  it('historique paginé avec série et épisode', async () => {
    env.sonarr.on('GET', '/api/v3/history', {
      totalRecords: 1,
      records: [
        {
          id: 1,
          eventType: 'grabbed',
          series: { title: 'Dark' },
          episode: { seasonNumber: 1, episodeNumber: 1 },
        },
      ],
    });
    const body = (await env.browser.get(env.url('/historique'))).json<{ records: unknown[] }>();
    expect(body.records).toEqual([
      expect.objectContaining({ eventType: 'grabbed', series: { title: 'Dark' } }),
    ]);
    const query = env.sonarr.callsTo('GET', '/api/v3/history')[0]?.query;
    expect([query?.get('includeSeries'), query?.get('sortDirection')]).toEqual([
      'true',
      'descending',
    ]);
  });

  it('liste de blocage : titre de la série tiré de la bibliothèque s’il manque', async () => {
    await warmSeries(env, [rawSeries(1, { title: 'Dark' })]);
    env.sonarr.on('GET', '/api/v3/blocklist', {
      totalRecords: 1,
      records: [
        { id: 4, seriesId: 1, sourceTitle: 'Dark.S01', quality: { quality: { name: 'SD' } } },
      ],
    });
    const body = (await env.browser.get(env.url('/blocklist'))).json<SeriesBlocklistPage>();
    expect(body.records[0]).toMatchObject({ id: 4, seriesTitle: 'Dark', quality: 'SD' });
  });

  it('tri et recherche par titre de série (P5c.5, V5) ; rien trouvé → page vide', async () => {
    await warmSeries(env, [rawSeries(1, { title: 'Dark' }), rawSeries(2, { title: 'Darkwing' })]);
    env.sonarr.on('GET', '/api/v3/history', { totalRecords: 0, records: [] });
    env.sonarr.on('GET', '/api/v3/blocklist', { totalRecords: 0, records: [] });
    await env.browser.get(env.url('/historique?q=DARK&sort=title'));
    const history = env.sonarr.callsTo('GET', '/api/v3/history')[0]?.query;
    expect(history?.getAll('seriesIds')).toEqual(['1', '2']);
    expect([history?.get('sortKey'), history?.get('sortDirection')]).toEqual([
      'series.sortTitle',
      'ascending',
    ]);
    await env.browser.get(env.url('/blocklist?sort=indexer&dir=desc'));
    const blocklist = env.sonarr.callsTo('GET', '/api/v3/blocklist')[0]?.query;
    expect([blocklist?.get('sortKey'), blocklist?.get('sortDirection')]).toEqual([
      'indexer',
      'descending',
    ]);
    expect(blocklist?.has('seriesIds')).toBe(false);
    const none = (await env.browser.get(env.url('/blocklist?q=nope'))).json<SeriesBlocklistPage>();
    expect(none.totalRecords).toBe(0);
    expect(env.sonarr.callsTo('GET', '/api/v3/blocklist')).toHaveLength(1);
  });

  it('cutoff filtré par titre de série et profil (P5c.5, V6)', async () => {
    const episode = (id: number, title: string, profile: number) => ({
      id,
      seriesId: id,
      seasonNumber: 1,
      episodeNumber: id,
      series: { title, qualityProfileId: profile },
    });
    env.sonarr.on('GET', '/api/v3/wanted/cutoff', {
      totalRecords: 3,
      records: [episode(1, 'Dark', 4), episode(2, 'Dark', 1), episode(3, 'Brume', 4)],
    });
    const body = (
      await env.browser.get(env.url('/cutoff?q=dark&profile=4'))
    ).json<WantedEpisodePage>();
    expect(body.records.map((record) => record.id)).toEqual([1]);
    expect(body.totalRecords).toBe(1);
    expect(env.sonarr.callsTo('GET', '/api/v3/wanted/cutoff')[0]?.query.get('pageSize')).toBe(
      '2000',
    );
  });

  it('suppression unitaire et groupée', async () => {
    env.sonarr.on('DELETE', '/api/v3/blocklist/4');
    env.sonarr.on('DELETE', '/api/v3/blocklist/bulk');
    await env.browser.post(env.url('/blocklist/4/delete'));
    await env.browser.post(env.url('/blocklist/bulk-delete'), { ids: [4, 5] });
    expect(env.sonarr.callsTo('DELETE', '/api/v3/blocklist/bulk')[0]?.body).toEqual({
      ids: [4, 5],
    });
    expect(
      (await env.browser.post(env.url('/blocklist/bulk-delete'), { ids: [] })).statusCode,
    ).toBe(400);
  });
});

describe('système, import par lot (n° 160, 167)', () => {
  it('système réservé aux admins : un droit d’écriture ne suffit pas', async () => {
    demoteUser(env.database, EMAIL, { [`sonarr:${env.instance.slug}`]: 'write' });
    expect((await env.browser.get(env.url('/systeme'))).statusCode).toBe(403);
    expect(env.sonarr.callsTo('GET', '/api/v3/system/status')).toHaveLength(0);
  });

  it('sections indépendantes : une section en échec vaut `null`', async () => {
    env.sonarr.on('GET', '/api/v3/system/status', { version: '4.0.20.3014', osName: 'linux' });
    env.sonarr.on('GET', '/api/v3/health', [{ type: 'warning', source: 'X', message: 'Y' }]);
    env.sonarr.on('GET', '/api/v3/diskspace', [{ path: '/tv', freeSpace: 1, totalSpace: 2 }]);
    env.sonarr.on('GET', '/api/v3/downloadclient', { message: 'boom' }, 500);
    env.sonarr.on('GET', '/api/v3/indexer', [{ name: 'Idx', enableRss: true }]);
    env.sonarr.on('GET', '/api/v3/log', {
      records: [{ time: '2026-11-21T10:00:00Z', level: 'info', message: 'ok' }],
    });
    const body = (await env.browser.get(env.url('/systeme'))).json<ArrSystemResponse>();
    expect(body.status?.version).toBe('4.0.20.3014');
    expect(body.downloadClients).toBeNull();
    expect(body.indexers).toEqual([
      {
        name: 'Idx',
        enableRss: true,
        enableAutomaticSearch: false,
        enableInteractiveSearch: false,
      },
    ]);
    expect(body.logs?.[0]).toMatchObject({ level: 'info', message: 'ok' });
  });

  it('import par lot : ressources transmises telles quelles, cache invalidé ; liste vide → 400', async () => {
    await warmSeries(env);
    env.sonarr.on('POST', '/api/v3/series/import', []);
    const series = [{ title: 'Dark', tvdbId: 1, rootFolderPath: '/tv', qualityProfileId: 1 }];
    expect((await env.browser.post(env.url('/import/batch'), series)).json()).toEqual({ ok: true });
    expect(env.sonarr.callsTo('POST', '/api/v3/series/import')[0]?.body).toEqual(series);
    expect(env.libraryCached()).toBe(false);
    const empty = await env.browser.post(env.url('/import/batch'), []);
    expect(empty.statusCode).toBe(400);
  });
});
