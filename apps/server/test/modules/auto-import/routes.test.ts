// SPDX-License-Identifier: AGPL-3.0-or-later
// Import automatique (lot 12) : page d'une instance (état, activation, aperçu
// sans effet, passage), tâche planifiée, signal du sondeur, journal
// d'activité. Le refus des non-admins est couvert par
// `plugins/route-policies.test.ts`.

import {
  autoImportInstancesSchema,
  autoImportPreviewSchema,
  autoImportRunResponseSchema,
  type MovieQueueItem,
} from '@hubarr/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { rawMovie, radarrEnv, type RadarrEnv } from '../movies/radarr-env';
import { rawEpisode, rawSeries, sonarrEnv, type SonarrEnv } from '../series/sonarr-env';

const PATH = '/downloads/Brise.Glace.2022.1080p.WEB-DL-HUBARR';

const queueRecord = (overrides: Record<string, unknown> = {}) => ({
  id: 7,
  movieId: 0,
  title: 'Brise.Glace.2022.1080p.WEB-DL-HUBARR',
  downloadId: 'HASH1',
  status: 'completed',
  trackedDownloadState: 'importPending',
  trackedDownloadStatus: 'warning',
  statusMessages: [{ title: 'x', messages: ['Unknown Movie'] }],
  ...overrides,
});

const previewFile = (name: string, overrides: Record<string, unknown> = {}) => ({
  path: `${PATH}/${name}`,
  relativePath: name,
  folderName: PATH,
  size: 6_000,
  quality: { quality: { id: 3, name: 'WEBDL-1080p' }, revision: { version: 1, real: 0 } },
  languages: [{ id: 2, name: 'French' }],
  releaseGroup: 'HUBARR',
  indexerFlags: 0,
  downloadId: 'HASH1',
  rejections: [{ reason: 'Unknown Movie', type: 'permanent' }],
  ...overrides,
});

const SETTINGS = '/api/admin/settings/tasks/arr_auto_import/instances';

describe('import automatique — Radarr', () => {
  let env: RadarrEnv;
  let base: string;
  const include = (enabled: boolean) =>
    env.browser.post(`${SETTINGS}/save`, { service: 'radarr', slug: env.instance.slug, enabled });

  beforeEach(async () => {
    env = await radarrEnv();
    base = `${SETTINGS}/radarr/${env.instance.slug}`;
    env.radarr.on('GET', '/api/v3/queue', {
      page: 1,
      pageSize: 100,
      totalRecords: 2,
      records: [
        queueRecord(),
        // Téléchargement en cours : jamais concerné.
        queueRecord({ id: 8, downloadId: 'HASH2', trackedDownloadState: 'downloading' }),
      ],
    });
    env.radarr.on('GET', '/api/v3/movie', [
      rawMovie(1, { title: 'Brise-Glace', year: 2022 }),
      rawMovie(2, { title: 'Sel et Cendres', year: 2020, hasFile: true }),
    ]);
    env.radarr.on('GET', '/api/v3/manualimport', [
      previewFile('Brise.Glace.2022.1080p.WEB-DL-HUBARR.mkv'),
      previewFile('Sample/sample.mkv', { size: 40 }),
    ]);
    env.radarr.on('GET', '/api/v3/history', {
      records: [{ id: 1, movieId: 1, eventType: 'grabbed', downloadId: 'HASH1' }],
    });
    env.radarr.onCall('GET', '/api/v3/parse', (call) => ({
      status: 200,
      body: {
        title: call.query.get('title'),
        parsedMovieInfo: { movieTitles: ['Brise Glace'], year: 2022 },
      },
    }));
    env.radarr.onCall('POST', '/api/v3/manualimport', (call) => ({
      status: 200,
      body: (call.body as Record<string, unknown>[]).map((item) => ({ ...item, rejections: [] })),
    }));
    env.radarr.on('POST', '/api/v3/command', { id: 42, name: 'ManualImport' }, 201);
  });

  afterEach(async () => {
    await env.close();
  });

  it('réglage dans les tâches planifiées : instances listées et incluses une à une', async () => {
    const listed = await env.browser.get(SETTINGS);
    expect(listed.statusCode).toBe(200);
    expect(autoImportInstancesSchema.parse(listed.json()).instances).toEqual([
      { service: 'radarr', slug: env.instance.slug, name: 'Films', enabled: false, lastRun: null },
    ]);

    const saved = await include(true);
    expect(saved.statusCode).toBe(200);
    expect(autoImportInstancesSchema.parse(saved.json()).instances[0]?.enabled).toBe(true);
    // La tâche reste l'interrupteur général : inclure une instance ne l'active pas.
    expect(env.app.tasks.config('arr_auto_import').enabled).toBe(false);
    expect((await env.browser.get(`${SETTINGS}/radarr/nope`)).statusCode).toBe(404);
    expect(
      (
        await env.browser.post(`${SETTINGS}/save`, {
          service: 'radarr',
          slug: 'nope',
          enabled: true,
        })
      ).statusCode,
    ).toBe(404);
  });

  it("aperçu : correspondance du grab, échantillon écarté, rien n'est importé", async () => {
    const response = await env.browser.get(base);
    expect(response.statusCode).toBe(200);
    const { items } = autoImportPreviewSchema.parse(response.json());
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      downloadId: 'HASH1',
      message: 'Unknown Movie',
      imported: null,
    });
    expect(items[0]?.files.map((file) => [file.import, file.source, file.reason])).toEqual([
      [true, 'grab', null],
      [false, null, 'sample'],
    ]);
    expect(items[0]?.files[0]?.target).toEqual({ id: 1, title: 'Brise-Glace', year: 2022 });
    // Revalidation avec le film choisi, aucun import.
    expect(env.radarr.callsTo('POST', '/api/v3/manualimport')[0]?.body).toMatchObject([
      { path: `${PATH}/Brise.Glace.2022.1080p.WEB-DL-HUBARR.mkv`, movieId: 1, downloadId: 'HASH1' },
    ]);
    expect(env.radarr.callsTo('POST', '/api/v3/command')).toHaveLength(0);
  });

  it('passage : import par la commande ManualImport, bilan, journal et notification', async () => {
    const response = await env.browser.post(`${base}/run`);
    expect(response.statusCode).toBe(200);
    const { run, items } = autoImportRunResponseSchema.parse(response.json());
    expect(run).toMatchObject({ imported: 1, skipped: 1, failed: false });
    expect(items[0]?.imported).toBe(true);

    const [command] = env.radarr.callsTo('POST', '/api/v3/command');
    expect(command?.body).toMatchObject({
      name: 'ManualImport',
      importMode: 'auto',
      files: [
        {
          path: `${PATH}/Brise.Glace.2022.1080p.WEB-DL-HUBARR.mkv`,
          movieId: 1,
          downloadId: 'HASH1',
          quality: { quality: { id: 3 } },
          languages: [{ id: 2, name: 'French' }],
        },
      ],
    });
    expect(
      env.app.audit.page({ action: 'auto_import.import' }, undefined, 10).entries,
    ).toMatchObject([
      {
        role: 'system',
        actor: 'Hubarr',
        service: 'radarr',
        instance: 'Films',
        targetId: 'HASH1',
        targetLabel: 'Brise.Glace.2022.1080p.WEB-DL-HUBARR',
        result: 'success',
      },
    ]);
    expect(env.app.audit.page({ action: 'auto_import.run' }, undefined, 10).total).toBe(1);
    const listed = autoImportInstancesSchema.parse((await env.browser.get(SETTINGS)).json());
    expect(listed.instances[0]?.lastRun).toMatchObject({ imported: 1, skipped: 1, failed: false });
  });

  it("fichier refusé par l'application (« Not an upgrade ») : rien n'est importé", async () => {
    env.radarr.onCall('POST', '/api/v3/manualimport', (call) => ({
      status: 200,
      body: (call.body as Record<string, unknown>[]).map((item) => ({
        ...item,
        rejections: [{ reason: 'Not an upgrade for existing movie file(s)', type: 'permanent' }],
      })),
    }));
    const { run, items } = autoImportRunResponseSchema.parse(
      (await env.browser.post(`${base}/run`)).json(),
    );
    expect(run.imported).toBe(0);
    expect(items[0]?.files[0]).toMatchObject({
      import: false,
      reason: 'rejected',
      rejections: ['Not an upgrade for existing movie file(s)'],
    });
    expect(env.radarr.callsTo('POST', '/api/v3/command')).toHaveLength(0);
  });

  it('revalidation impossible : fichier écarté (check_failed)', async () => {
    env.radarr.on('POST', '/api/v3/manualimport', { message: 'boom' }, 500);
    const { items } = autoImportPreviewSchema.parse((await env.browser.get(base)).json());
    expect(items[0]?.files[0]).toMatchObject({ import: false, reason: 'check_failed' });
  });

  it("instance injoignable : l'aperçu échoue, le passage est noté en échec", async () => {
    env.radarr.on('GET', '/api/v3/queue', { message: 'boom' }, 500);
    expect((await env.browser.get(base)).statusCode).toBeGreaterThanOrEqual(500);
    const { run } = autoImportRunResponseSchema.parse(
      (await env.browser.post(`${base}/run`)).json(),
    );
    expect(run).toMatchObject({ imported: 0, failed: true });
  });

  it('tâche planifiée : seules les instances activées sont traitées', async () => {
    const skipped = await env.app.tasks.run('arr_auto_import');
    expect(skipped).toMatchObject({ processed: 0, failed: [] });
    expect(env.radarr.callsTo('GET', '/api/v3/queue')).toHaveLength(0);

    await include(true);
    const done = await env.app.tasks.run('arr_auto_import');
    expect(done).toMatchObject({ processed: 1, failed: [] });
    expect(env.radarr.callsTo('POST', '/api/v3/command')).toHaveLength(1);
  });

  it('signal du sondeur : tâche activée et instance incluse, un passage par nouvel import bloqué', async () => {
    const stuck = {
      downloadId: 'HASH1',
      trackedState: 'importPending',
      trackedStatus: 'warning',
    } as MovieQueueItem;
    const queues = [{ service: 'radarr' as const, slug: env.instance.slug, items: [stuck] }];

    await include(true);
    env.app.autoImport.nudge(queues);
    await env.app.autoImport.idle();
    expect(env.radarr.callsTo('GET', '/api/v3/queue')).toHaveLength(0);

    env.app.tasks.save('arr_auto_import', { enabled: true });
    env.app.autoImport.nudge(queues);
    await env.app.autoImport.idle();
    expect(env.radarr.callsTo('POST', '/api/v3/command')).toHaveLength(1);

    // Même téléchargement signalé de nouveau : les essais suivants suivent la tâche.
    env.app.autoImport.nudge(queues);
    await env.app.autoImport.idle();
    expect(env.radarr.callsTo('GET', '/api/v3/queue')).toHaveLength(1);
  });
});

describe('import automatique — Sonarr', () => {
  let env: SonarrEnv;
  let base: string;

  beforeEach(async () => {
    env = await sonarrEnv();
    base = `${SETTINGS}/sonarr/${env.instance.slug}`;
    env.sonarr.on('GET', '/api/v3/queue', {
      page: 1,
      pageSize: 100,
      totalRecords: 1,
      records: [
        {
          id: 3,
          title: 'Brume.S01.1080p.WEB-DL',
          downloadId: 'PACK',
          trackedDownloadState: 'importBlocked',
          trackedDownloadStatus: 'warning',
          statusMessages: [{ title: 'x', messages: ['Unknown Series'] }],
        },
      ],
    });
    env.sonarr.on('GET', '/api/v3/series', [rawSeries(4, { title: 'Brume', year: 2016 })]);
    env.sonarr.on('GET', '/api/v3/episode', [
      rawEpisode(41, { seriesId: 4, episodeNumber: 1 }),
      rawEpisode(42, { seriesId: 4, episodeNumber: 2 }),
    ]);
    env.sonarr.on('GET', '/api/v3/manualimport', [
      {
        path: '/dl/PACK/Brume.S01E01.mkv',
        relativePath: 'Brume.S01E01.mkv',
        size: 1,
        rejections: [],
      },
      {
        path: '/dl/PACK/Brume.S01E02.mkv',
        relativePath: 'Brume.S01E02.mkv',
        size: 1,
        rejections: [],
      },
    ]);
    env.sonarr.on('GET', '/api/v3/history', { records: [] });
    env.sonarr.onCall('GET', '/api/v3/parse', (call) => {
      const title = call.query.get('title') ?? '';
      const episode = /S01E(\d\d)/.exec(title)?.[1];
      return {
        status: 200,
        body: {
          title,
          parsedEpisodeInfo: {
            seriesTitle: 'Brume',
            seasonNumber: 1,
            episodeNumbers: episode === undefined ? [] : [Number(episode)],
          },
        },
      };
    });
    env.sonarr.onCall('POST', '/api/v3/manualimport', (call) => ({
      status: 200,
      body: (call.body as Record<string, unknown>[]).map((item) => ({ ...item, rejections: [] })),
    }));
    env.sonarr.on('POST', '/api/v3/command', { id: 43, name: 'ManualImport' }, 201);
  });

  afterEach(async () => {
    await env.close();
  });

  it('pack de saison : série par le titre exact, un épisode par fichier', async () => {
    const { items } = autoImportPreviewSchema.parse((await env.browser.get(base)).json());
    expect(
      items[0]?.files.map((file) => [file.source, file.episodes.map((episode) => episode.id)]),
    ).toEqual([
      ['title', [41]],
      ['title', [42]],
    ]);
    expect(env.sonarr.callsTo('POST', '/api/v3/manualimport')[0]?.body).toMatchObject([
      { seriesId: 4, seasonNumber: 1, episodeIds: [41] },
      { seriesId: 4, seasonNumber: 1, episodeIds: [42] },
    ]);

    await env.browser.post(`${base}/run`);
    expect(env.sonarr.callsTo('POST', '/api/v3/command')[0]?.body).toMatchObject({
      name: 'ManualImport',
      files: [
        { seriesId: 4, episodeIds: [41], releaseType: 'singleEpisode' },
        { seriesId: 4, episodeIds: [42], releaseType: 'singleEpisode' },
      ],
    });
  });
});
