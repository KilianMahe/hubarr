// SPDX-License-Identifier: AGPL-3.0-or-later
// Import automatique Chaptarr (lot 36d), instance unique sans ligne
// d'instance : seuls les fichiers que Chaptarr identifie lui-même (livre et
// édition, sans refus) et dont le livre est celui du grab sont importés ;
// revalidation par un aperçu relu juste avant l'import ; décision pure
// (`decideBookDownload`), réglage et passage de bout en bout, signal du
// sondeur des téléchargements bloqués.

import {
  autoImportPreviewSchema,
  autoImportRunResponseSchema,
  type BookQueueItem,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../src/app';
import { decideBookDownload, type FileFacts } from '../../../src/modules/auto-import/match';
import { applyServicePatch } from '../../../src/modules/services/config';
import { TestBrowser, UNUSED_DATA_DIR, createTestDatabase, createUser } from '../../helpers';
import { EMAIL, PASSWORD, fakeRadarr, noDns, type FakeRadarr } from '../movies/radarr-env';

const PATH = '/downloads/Autrice-Livre-RETAIL';
const SETTINGS = '/api/admin/settings/tasks/arr_auto_import/instances';
const BASE = `${SETTINGS}/chaptarr/chaptarr`;

const file = (name: string, overrides: Partial<FileFacts> = {}): FileFacts => ({
  path: `${PATH}/${name}`,
  name,
  size: 2_000_000,
  appId: 13,
  appEpisodeIds: [],
  appReleaseId: 130,
  rejections: [],
  parse: null,
  ...overrides,
});

describe('décision (sans réseau)', () => {
  it('identifié par Chaptarr, livre du grab : importé ; sinon la raison', () => {
    const decided = decideBookDownload({
      downloadId: 'HASHC',
      title: 'Autrice-Livre-RETAIL',
      message: null,
      grabIds: [13],
      grabEpisodeIds: [],
      releaseParse: null,
      files: [
        file('livre.epub'),
        file('autre.epub', { appId: 14 }),
        file('refus.epub', { rejections: ['Book match is not close enough'] }),
        file('cover.jpg', { appId: null, appReleaseId: null }),
        file('sans-edition.epub', { appReleaseId: null }),
        file('sample.epub'),
      ],
    });
    expect(decided.map((d) => [d.file.name, d.import, d.reason, d.targetId])).toEqual([
      ['livre.epub', true, null, 13],
      ['autre.epub', false, 'conflict', 14],
      ['refus.epub', false, 'rejected', 13],
      ['cover.jpg', false, 'no_match', null],
      ['sans-edition.epub', false, 'no_edition', 13],
      ['sample.epub', false, 'sample', null],
    ]);
  });

  it('sans grab connu : rien n’est importé', () => {
    const [decision] = decideBookDownload({
      downloadId: 'HASHC',
      title: 'x',
      message: null,
      grabIds: [],
      grabEpisodeIds: [],
      releaseParse: null,
      files: [file('livre.epub')],
    });
    expect(decision).toMatchObject({ import: false, reason: 'no_grab', targetId: 13 });
  });
});

/** Fichier de l'aperçu de Chaptarr. */
const preview = (name: string, overrides: Record<string, unknown> = {}) => ({
  path: `${PATH}/${name}`,
  name,
  size: 2_000_000,
  author: { id: 1, authorName: 'Autrice' },
  book: { id: 13, title: 'Livre', releaseDate: '2026-03-01T00:00:00Z', mediaType: 'ebook' },
  editionId: 130,
  foreignEditionId: 'hc-ed:130',
  quality: { quality: { id: 3, name: 'EPUB' }, revision: { version: 1, real: 0 } },
  releaseGroup: 'RETAIL',
  indexerFlags: 0,
  downloadId: 'HASHC',
  rejections: [],
  ...overrides,
});

const blockedRecord = {
  id: 9,
  authorId: 1,
  bookId: 13,
  title: 'Autrice-Livre-RETAIL',
  downloadId: 'HASHC',
  trackedDownloadState: 'importPending',
  trackedDownloadStatus: 'warning',
  statusMessages: [{ title: 'x', messages: ['Book match is not close enough'] }],
};

describe('passage de bout en bout', () => {
  let app: FastifyInstance;
  let agent: MockAgent;
  let chaptarr: FakeRadarr;
  let browser: TestBrowser;
  /** Aperçus successifs (le dernier est répété). */
  let previews: unknown[][];

  beforeEach(async () => {
    const database = await createTestDatabase();
    agent = new MockAgent();
    agent.disableNetConnect();
    chaptarr = fakeRadarr(agent, 'http://chaptarr.test');
    app = buildApp({ database, dataDir: UNUSED_DATA_DIR, dispatcher: agent, ...noDns });
    await createUser(database, { email: EMAIL, password: PASSWORD });
    applyServicePatch(database.db, 'chaptarr', { url: 'http://chaptarr.test', apiKey: 'k' });
    browser = new TestBrowser(() => app);
    expect((await browser.login({ email: EMAIL, password: PASSWORD })).statusCode).toBe(200);

    chaptarr.on('GET', '/api/v1/queue', {
      page: 1,
      pageSize: 100,
      totalRecords: 2,
      records: [
        blockedRecord,
        // En cours : jamais concerné.
        {
          id: 10,
          bookId: 21,
          downloadId: 'HASH2',
          trackedDownloadState: 'downloading',
          trackedDownloadStatus: 'ok',
        },
      ],
    });
    chaptarr.on('GET', '/api/v1/history', {
      records: [{ id: 1, bookId: 13, eventType: 'grabbed', downloadId: 'HASHC' }],
    });
    previews = [
      [
        preview('Livre.epub'),
        preview('Autre.epub', { book: { id: 14, title: 'Autre livre' } }),
        preview('cover.jpg', { author: null, book: null, editionId: null }),
      ],
    ];
    let reads = 0;
    chaptarr.onCall('GET', '/api/v1/manualimport', () => {
      const body = previews[Math.min(reads, previews.length - 1)];
      reads += 1;
      return { status: 200, body };
    });
    chaptarr.on('POST', '/api/v1/command', { id: 77, name: 'ManualImport' }, 201);
  });

  afterEach(async () => {
    await app.close();
    await agent.close();
  });

  it('Chaptarr configuré : listé, inclus par son propre réglage', async () => {
    const instances = await browser.get(SETTINGS);
    expect(instances.json()).toEqual({
      instances: [
        { service: 'chaptarr', slug: 'chaptarr', name: 'Chaptarr', enabled: false, lastRun: null },
      ],
    });
    const saved = await browser.post(`${SETTINGS}/save`, {
      service: 'chaptarr',
      slug: 'chaptarr',
      enabled: true,
    });
    expect(saved.statusCode).toBe(200);
    expect(saved.json()).toMatchObject({ instances: [{ service: 'chaptarr', enabled: true }] });
    // Autre slug : aucune instance.
    expect((await browser.get(`${SETTINGS}/chaptarr/livres`)).statusCode).toBe(404);
  });

  it('aperçu : livre identifié et grabbé, sans effet', async () => {
    const response = await browser.get(BASE);
    expect(response.statusCode).toBe(200);
    const { items } = autoImportPreviewSchema.parse(response.json());
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      downloadId: 'HASHC',
      message: 'Book match is not close enough',
    });
    expect(items[0]?.files.map((f) => [f.name, f.import, f.source, f.reason])).toEqual([
      ['Livre.epub', true, 'app', null],
      ['Autre.epub', false, 'app', 'conflict'],
      ['cover.jpg', false, null, 'no_match'],
    ]);
    expect(items[0]?.files[0]?.target).toEqual({ id: 13, title: 'Autrice — Livre', year: 2026 });
    // File complète, auteurs inconnus compris.
    expect(
      chaptarr.callsTo('GET', '/api/v1/queue')[0]?.query.get('includeUnknownAuthorItems'),
    ).toBe('true');
    expect(chaptarr.callsTo('POST', '/api/v1/command')).toHaveLength(0);
  });

  it('passage : aperçu relu, commande ManualImport avec l’identification de Chaptarr', async () => {
    const response = await browser.post(`${BASE}/run`);
    expect(response.statusCode).toBe(200);
    const { run, items } = autoImportRunResponseSchema.parse(response.json());
    expect(run).toMatchObject({ imported: 1, skipped: 2, failed: false });
    expect(items[0]?.imported).toBe(true);
    // Plan, puis revalidation.
    expect(chaptarr.callsTo('GET', '/api/v1/manualimport')).toHaveLength(2);
    const [command] = chaptarr.callsTo('POST', '/api/v1/command');
    expect(command?.body).toEqual({
      name: 'ManualImport',
      importMode: 'auto',
      replaceExistingFiles: false,
      files: [
        {
          path: `${PATH}/Livre.epub`,
          authorId: 1,
          bookId: 13,
          editionId: 130,
          foreignEditionId: 'hc-ed:130',
          quality: { quality: { id: 3, name: 'EPUB' }, revision: { version: 1, real: 0 } },
          releaseGroup: 'RETAIL',
          indexerFlags: 0,
          downloadId: 'HASHC',
          disableReleaseSwitching: false,
        },
      ],
    });
    expect(
      app.audit.page({ action: 'auto_import.import' }, undefined, 10).entries[0],
    ).toMatchObject({ service: 'chaptarr', instance: 'Chaptarr', result: 'success' });
    // Dernier passage gardé pour Chaptarr.
    expect((await browser.get(SETTINGS)).json()).toMatchObject({
      instances: [{ service: 'chaptarr', lastRun: { imported: 1 } }],
    });
  });

  it('livre changé à la revalidation : rien n’est importé', async () => {
    previews.push([preview('Livre.epub', { book: { id: 15, title: 'Encore un autre' } })]);
    const { run, items } = autoImportRunResponseSchema.parse(
      (await browser.post(`${BASE}/run`)).json(),
    );
    expect(run.imported).toBe(0);
    expect(items[0]?.files[0]).toMatchObject({ import: false, reason: 'check_failed' });
    expect(chaptarr.callsTo('POST', '/api/v1/command')).toHaveLength(0);
  });

  it('signal du sondeur : un import bloqué lance un passage si Chaptarr est inclus', async () => {
    await browser.post('/api/admin/settings/tasks/arr_auto_import/save', { enabled: true });
    const item = {
      downloadId: 'HASHC',
      bookTitle: 'Livre',
      trackedDownloadState: 'importPending',
      trackedDownloadStatus: 'warning',
    };
    const queue = {
      service: 'chaptarr' as const,
      slug: 'chaptarr',
      // Champs lus par le signal seulement.
      items: [item] as unknown as BookQueueItem[],
    };
    // Pas encore inclus : aucun passage.
    app.autoImport.nudge([queue]);
    await app.autoImport.idle();
    expect(chaptarr.callsTo('POST', '/api/v1/command')).toHaveLength(0);

    await browser.post(`${SETTINGS}/save`, {
      service: 'chaptarr',
      slug: 'chaptarr',
      enabled: true,
    });
    app.autoImport.nudge([queue]);
    await app.autoImport.idle();
    expect(chaptarr.callsTo('POST', '/api/v1/command')).toHaveLength(1);
    // Même téléchargement signalé de nouveau : pas de second passage.
    app.autoImport.nudge([queue]);
    await app.autoImport.idle();
    expect(chaptarr.callsTo('POST', '/api/v1/command')).toHaveLength(1);
  });
});
