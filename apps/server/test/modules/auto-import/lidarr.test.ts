// SPDX-License-Identifier: AGPL-3.0-or-later
// Import automatique Lidarr (lot 35d) : seuls les fichiers que Lidarr
// identifie lui-même (album, édition, pistes, sans refus) et dont l'album est
// celui du grab sont importés ; revalidation par un aperçu relu juste avant
// l'import ; décision pure (`decideMusicDownload`) et passage de bout en bout.

import { autoImportPreviewSchema, autoImportRunResponseSchema } from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../src/app';
import { decideMusicDownload, type FileFacts } from '../../../src/modules/auto-import/match';
import { createInstance, type InstanceRow } from '../../../src/modules/instances/instances';
import { TestBrowser, UNUSED_DATA_DIR, createTestDatabase, createUser } from '../../helpers';
import { EMAIL, PASSWORD, fakeRadarr, noDns, type FakeRadarr } from '../movies/radarr-env';

const PATH = '/downloads/Artiste-Album-2026-FLAC';
const SETTINGS = '/api/admin/settings/tasks/arr_auto_import/instances';

const file = (name: string, overrides: Partial<FileFacts> = {}): FileFacts => ({
  path: `${PATH}/${name}`,
  name,
  size: 30_000_000,
  appId: 5,
  appEpisodeIds: [501],
  appReleaseId: 50,
  rejections: [],
  parse: null,
  ...overrides,
});

describe('décision (sans réseau)', () => {
  it('identifié par Lidarr, album du grab : importé ; sinon la raison', () => {
    const decided = decideMusicDownload({
      downloadId: 'HASHL',
      title: 'Artiste-Album-2026-FLAC',
      message: null,
      grabIds: [5],
      grabEpisodeIds: [],
      releaseParse: null,
      files: [
        file('01.flac'),
        file('02.flac', { appId: 6 }),
        file('03.flac', { rejections: ['Album match is not close enough'] }),
        file('04.flac', { appId: null, appEpisodeIds: [] }),
        file('05.flac', { appEpisodeIds: [] }),
        file('06.flac', { appReleaseId: null }),
        file('sample.flac'),
      ],
    });
    expect(decided.map((d) => [d.file.name, d.import, d.reason, d.targetId])).toEqual([
      ['01.flac', true, null, 5],
      ['02.flac', false, 'conflict', 6],
      ['03.flac', false, 'rejected', 5],
      ['04.flac', false, 'no_match', null],
      ['05.flac', false, 'no_tracks', 5],
      ['06.flac', false, 'no_tracks', 5],
      ['sample.flac', false, 'sample', null],
    ]);
    expect(decided[0]?.episodeIds).toEqual([501]);
    expect(decided[2]?.rejections).toEqual(['Album match is not close enough']);
  });

  it('sans grab connu : rien n’est importé', () => {
    const [decision] = decideMusicDownload({
      downloadId: 'HASHL',
      title: 'x',
      message: null,
      grabIds: [],
      grabEpisodeIds: [],
      releaseParse: null,
      files: [file('01.flac')],
    });
    expect(decision).toMatchObject({ import: false, reason: 'no_grab', targetId: 5 });
  });
});

/** Fichier de l'aperçu de Lidarr. */
const preview = (name: string, overrides: Record<string, unknown> = {}) => ({
  path: `${PATH}/${name}`,
  name,
  size: 30_000_000,
  artist: { id: 1, artistName: 'Artiste' },
  album: { id: 5, title: 'Album', releaseDate: '2026-03-01T00:00:00Z' },
  albumReleaseId: 50,
  tracks: [{ id: 501, trackNumber: '1', title: 'Titre' }],
  quality: { quality: { id: 6, name: 'FLAC' }, revision: { version: 1, real: 0 } },
  indexerFlags: 0,
  downloadId: 'HASHL',
  rejections: [],
  ...overrides,
});

describe('passage de bout en bout', () => {
  let app: FastifyInstance;
  let agent: MockAgent;
  let lidarr: FakeRadarr;
  let row: InstanceRow;
  let browser: TestBrowser;
  let base: string;
  /** Aperçus successifs (le dernier est répété). */
  let previews: unknown[][];

  beforeEach(async () => {
    const database = await createTestDatabase();
    agent = new MockAgent();
    agent.disableNetConnect();
    lidarr = fakeRadarr(agent, 'http://lidarr.test');
    app = buildApp({ database, dataDir: UNUSED_DATA_DIR, dispatcher: agent, ...noDns });
    await createUser(database, { email: EMAIL, password: PASSWORD });
    row = await createInstance(
      database.db,
      'lidarr',
      { name: 'Musique', url: 'http://lidarr.test', apiKey: 'k' },
      noDns,
    );
    browser = new TestBrowser(() => app);
    expect((await browser.login({ email: EMAIL, password: PASSWORD })).statusCode).toBe(200);
    base = `${SETTINGS}/lidarr/${row.slug}`;

    lidarr.on('GET', '/api/v1/queue', {
      page: 1,
      pageSize: 100,
      totalRecords: 2,
      records: [
        {
          id: 9,
          artistId: 1,
          albumId: 5,
          title: 'Artiste-Album-2026-FLAC',
          downloadId: 'HASHL',
          trackedDownloadState: 'importPending',
          trackedDownloadStatus: 'warning',
          statusMessages: [{ title: 'x', messages: ['Has missing tracks'] }],
        },
        // En cours : jamais concerné.
        {
          id: 10,
          albumId: 7,
          downloadId: 'HASH2',
          trackedDownloadState: 'downloading',
          trackedDownloadStatus: 'ok',
        },
      ],
    });
    lidarr.on('GET', '/api/v1/history', {
      records: [{ id: 1, albumId: 5, eventType: 'grabbed', downloadId: 'HASHL' }],
    });
    previews = [
      [
        preview('01.flac'),
        preview('02.flac', { album: { id: 6, title: 'Autre album' } }),
        preview('cover.jpg', { artist: null, album: null, albumReleaseId: 0, tracks: [] }),
      ],
    ];
    let reads = 0;
    lidarr.onCall('GET', '/api/v1/manualimport', () => {
      const body = previews[Math.min(reads, previews.length - 1)];
      reads += 1;
      return { status: 200, body };
    });
    lidarr.on('POST', '/api/v1/command', { id: 77, name: 'ManualImport' }, 201);
  });

  afterEach(async () => {
    await app.close();
    await agent.close();
  });

  it('aperçu : album identifié et grabbé, sans effet', async () => {
    const instances = await browser.get(SETTINGS);
    expect(instances.json()).toMatchObject({
      instances: [{ service: 'lidarr', slug: row.slug, name: 'Musique', enabled: false }],
    });
    const response = await browser.get(base);
    expect(response.statusCode).toBe(200);
    const { items } = autoImportPreviewSchema.parse(response.json());
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ downloadId: 'HASHL', message: 'Has missing tracks' });
    expect(items[0]?.files.map((f) => [f.name, f.import, f.source, f.reason])).toEqual([
      ['01.flac', true, 'app', null],
      ['02.flac', false, 'app', 'conflict'],
      ['cover.jpg', false, null, 'no_match'],
    ]);
    expect(items[0]?.files[0]?.target).toEqual({ id: 5, title: 'Artiste — Album', year: 2026 });
    // File complète, artistes inconnus compris.
    expect(lidarr.callsTo('GET', '/api/v1/queue')[0]?.query.get('includeUnknownArtistItems')).toBe(
      'true',
    );
    expect(lidarr.callsTo('POST', '/api/v1/command')).toHaveLength(0);
  });

  it('passage : aperçu relu, commande ManualImport avec l’identification de Lidarr', async () => {
    const response = await browser.post(`${base}/run`);
    expect(response.statusCode).toBe(200);
    const { run, items } = autoImportRunResponseSchema.parse(response.json());
    expect(run).toMatchObject({ imported: 1, skipped: 2, failed: false });
    expect(items[0]?.imported).toBe(true);
    // Plan, puis revalidation.
    expect(lidarr.callsTo('GET', '/api/v1/manualimport')).toHaveLength(2);
    const [command] = lidarr.callsTo('POST', '/api/v1/command');
    expect(command?.body).toEqual({
      name: 'ManualImport',
      importMode: 'auto',
      replaceExistingFiles: false,
      files: [
        {
          path: `${PATH}/01.flac`,
          artistId: 1,
          albumId: 5,
          albumReleaseId: 50,
          trackIds: [501],
          quality: { quality: { id: 6, name: 'FLAC' }, revision: { version: 1, real: 0 } },
          indexerFlags: 0,
          downloadId: 'HASHL',
          disableReleaseSwitching: false,
        },
      ],
    });
    expect(
      app.audit.page({ action: 'auto_import.import' }, undefined, 10).entries[0],
    ).toMatchObject({ service: 'lidarr', instance: 'Musique', result: 'success' });
  });

  it('identification changée à la revalidation : rien n’est importé', async () => {
    previews.push([preview('01.flac', { tracks: [{ id: 502, trackNumber: '2' }] })]);
    const { run, items } = autoImportRunResponseSchema.parse(
      (await browser.post(`${base}/run`)).json(),
    );
    expect(run.imported).toBe(0);
    expect(items[0]?.files[0]).toMatchObject({ import: false, reason: 'check_failed' });
    expect(lidarr.callsTo('POST', '/api/v1/command')).toHaveLength(0);
  });

  it('refus apparu à la revalidation : rien n’est importé', async () => {
    previews.push([preview('01.flac', { rejections: [{ reason: 'Not an upgrade' }] })]);
    const { items } = autoImportRunResponseSchema.parse((await browser.post(`${base}/run`)).json());
    expect(items[0]?.files[0]).toMatchObject({
      import: false,
      reason: 'rejected',
      rejections: ['Not an upgrade'],
    });
    expect(lidarr.callsTo('POST', '/api/v1/command')).toHaveLength(0);
  });
});
