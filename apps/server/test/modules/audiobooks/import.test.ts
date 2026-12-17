// SPDX-License-Identifier: AGPL-3.0-or-later
// Import dans BookOrbit (#511) : téléchargement lu chez le client (torrent
// fini ou non, usenet par l'historique), fichiers lus dans le dossier monté
// d'après les correspondances, envoi en morceaux (reprise d'un morceau
// refusé), livre en plusieurs fichiers (dernière partie d'abord), ASIN et série,
// états et motifs d'échec, droits, journal, reprise après redémarrage.

import { audibleFollowsResponseSchema, audiobookDownloadSchema } from '@hubarr/shared';
import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { auditLog, audiobookDownloads } from '../../../src/db/schema';
import { latestDownload } from '../../../src/modules/audiobooks/download-store';
import { recoverInterruptedImports } from '../../../src/modules/audiobooks/import';
import { applyServicePatch } from '../../../src/modules/services/config';
import { BOOK_ASIN } from './audiobooks-env';
import { NZO, closeImport, importUrl, readyImport, settled, torrent } from './import-env';

let fixture: Awaited<ReturnType<typeof readyImport>> | undefined;
afterEach(async () => {
  await closeImport(fixture);
  fixture = undefined;
});

async function ready(...args: Parameters<typeof readyImport>) {
  fixture = await readyImport(...args);
  return fixture;
}

describe('import d’un torrent fini', () => {
  it('envoie le m4b en morceaux, vérifie le livre, état importé et journal', async () => {
    const content = Buffer.from('m4b-content-'.repeat(10));
    const { env, qbit, followId, bookorbit } = await ready(
      { 'audiobooks/The Way of Kings/The Way of Kings.m4b': content },
      { chunkSize: 32, dropChunk: 2 },
    );
    torrent(qbit);

    const follows = audibleFollowsResponseSchema.parse(
      (await env.browser.get('/api/audible')).json(),
    );
    expect(follows.audiobooksImport).toBe(true);

    const response = await env.browser.post(importUrl(followId), {});
    expect(response.statusCode).toBe(200);
    expect(audiobookDownloadSchema.parse(response.json())).toMatchObject({
      state: 'importing',
      importError: null,
    });

    const row = await settled(env);
    expect(row).toMatchObject({
      state: 'imported',
      bookorbitBookId: 500,
      importedFiles: 1,
      importError: null,
    });
    // Envoyé en 4 morceaux de 32 octets au plus, le 2e refusé une fois puis renvoyé.
    expect(bookorbit.received('The Way of Kings.m4b').equals(content)).toBe(true);
    const chunks = bookorbit.calls.filter((call) => call.path.endsWith('/chunks'));
    expect(chunks).toHaveLength(5);
    expect(chunks.map((call) => call.headers['upload-offset'])).toEqual([
      '0',
      '32',
      '32',
      '64',
      '96',
    ]);
    const [session] = bookorbit.sessions();
    expect(session).toMatchObject({
      target: { kind: 'library', libraryId: 2, folderId: 20 },
      sha256: createHash('sha256').update(content).digest('hex'),
      status: 'completed',
    });
    // Clé sans `library_edit_metadata` : l'ASIN n'est pas enregistré, l'import réussit.
    expect(bookorbit.books.get(500)?.audibleId).toBeNull();
    // Rien n'est retiré du client : le torrent continue d'être partagé.
    expect(qbit.callsTo('POST /api/v2/torrents/delete')).toHaveLength(0);

    const audit = env.database.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.action, 'audiobook.import'))
      .all();
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ targetId: BOOK_ASIN, service: 'bookorbit' });

    const tome = audibleFollowsResponseSchema
      .parse((await env.browser.get('/api/audible')).json())
      .follows[0]?.books.find((book) => book.asin === BOOK_ASIN);
    expect(tome?.download).toMatchObject({ state: 'imported', importedFiles: 1 });

    // Un second appel rend l'état sans rien renvoyer.
    expect((await env.browser.post(importUrl(followId), {})).json()).toMatchObject({
      state: 'imported',
    });
    expect(bookorbit.sessions()).toHaveLength(1);
  });

  it('livre en plusieurs fichiers : dernière partie d’abord, puis les autres numérotées ; ASIN et série', async () => {
    const { env, qbit, followId, bookorbit } = await ready(
      {
        'audiobooks/Book/Part 1.mp3': 'one',
        'audiobooks/Book/Part 2.mp3': 'two',
        'audiobooks/Book/Part 10.mp3': 'ten',
        'audiobooks/Book/sample.mp3': 'sample',
      },
      { permissions: ['library_upload', 'library_edit_metadata'] },
    );
    torrent(qbit, {
      files: ['Book/Part 2.mp3', 'Book/Part 10.mp3', 'Book/Part 1.mp3', 'Book/sample.mp3'],
    });
    expect((await env.browser.post(importUrl(followId), {})).statusCode).toBe(200);
    expect(await settled(env)).toMatchObject({ state: 'imported', importedFiles: 3 });
    expect(bookorbit.sessions().map((session) => [session.filename, session.target.kind])).toEqual([
      ['Part 10.mp3', 'library'],
      ['01 - Part 1.mp3', 'existing_book'],
      ['02 - Part 2.mp3', 'existing_book'],
    ]);
    expect(bookorbit.sessions()[1]?.target).toMatchObject({ bookId: 500 });
    expect(bookorbit.books.get(500)).toEqual({
      files: ['The Book.mp3', '01 - Part 1.mp3', '02 - Part 2.mp3'],
      audibleId: BOOK_ASIN,
      seriesName: 'The Stormlight Archive',
      seriesIndex: '1',
    });
  });
});

describe('import usenet', () => {
  it('lit le dossier final de l’historique de SABnzbd', async () => {
    const { env, sab, followId, bookorbit } = await ready(
      { 'complete/Book/Book.m4b': 'audio', 'complete/Book/Book.nfo': 'info' },
      {},
      'sabnzbd',
    );
    sab.onCall('GET', '/api', (call) => {
      const mode = call.query.get('mode');
      if (mode === 'queue') return { status: 200, body: { queue: { slots: [] } } };
      if (mode === 'history') {
        return {
          status: 200,
          body: {
            history: {
              slots: [
                {
                  nzo_id: NZO,
                  name: 'Book',
                  status: 'Completed',
                  storage: '/downloads/complete/Book',
                },
              ],
            },
          },
        };
      }
      return { status: 200, body: { categories: ['audiobooks'] } };
    });
    expect((await env.browser.post(importUrl(followId), {})).statusCode).toBe(200);
    expect(await settled(env)).toMatchObject({ state: 'imported', importedFiles: 1 });
    expect(bookorbit.sessions().map((session) => session.filename)).toEqual(['Book.m4b']);
  });
});

describe('échecs', () => {
  it('téléchargement pas fini : 422, motif gardé, état inchangé', async () => {
    const { env, qbit, followId, bookorbit } = await ready({ 'audiobooks/a.m4b': 'x' });
    torrent(qbit, { progress: 0.5, state: 'downloading' });
    const response = await env.browser.post(importUrl(followId), {});
    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({
      service: 'qbittorrent',
      message: 'audiobooks.import_error.not_finished',
    });
    expect(latestDownload(env.database.db, 'us', BOOK_ASIN)).toMatchObject({
      state: 'downloading',
      importError: 'not_finished',
    });
    expect(bookorbit.sessions()).toHaveLength(0);
    const [audit] = env.database.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.action, 'audiobook.import'))
      .all();
    expect(audit).toMatchObject({ service: 'qbittorrent', errorCode: 'UPSTREAM_ERROR' });
    expect(audit?.details?.importError).toBe('not_finished');
  });

  it.each([
    [{ canUpload: false, permissions: ['library_upload'] }, 'key_read_only'],
    [{ canUpload: false, permissions: [] }, 'key_permission'],
    [{ organization: 'book_per_file' as const }, 'library_single_file'],
  ])('clé ou bibliothèque inadaptée (%o) : %s', async (options, code) => {
    const { env, qbit, followId } = await ready(
      { 'audiobooks/Book/1.mp3': 'a', 'audiobooks/Book/2.mp3': 'b' },
      options,
    );
    torrent(qbit, { files: ['Book/1.mp3', 'Book/2.mp3'] });
    const response = await env.browser.post(importUrl(followId), {});
    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({
      service: 'bookorbit',
      message: `audiobooks.import_error.${code}`,
    });
    expect(latestDownload(env.database.db, 'us', BOOK_ASIN)?.importError).toBe(code);
  });

  it('chemin hors des correspondances, archives, dossier absent', async () => {
    const { env, qbit, followId } = await ready({ 'audiobooks/Book/Book.rar': 'rar' });
    torrent(qbit, { files: ['Book/Book.rar'] });
    expect((await env.browser.post(importUrl(followId), {})).json()).toMatchObject({
      message: 'audiobooks.import_error.archive',
    });

    torrent(qbit, { files: ['../../etc/passwd.m4b'] });
    expect((await env.browser.post(importUrl(followId), {})).json()).toMatchObject({
      message: 'audiobooks.import_error.path_unmapped',
    });

    torrent(qbit, { files: ['Missing/Missing.m4b'] });
    const unreadable = await env.browser.post(importUrl(followId), {});
    expect(unreadable.statusCode).toBe(422);
    // Motif local : ni BookOrbit ni le client en cause.
    expect(unreadable.json()).toEqual({
      code: 'VALIDATION',
      message: 'audiobooks.import_error.path_unreadable',
      details: { importError: 'path_unreadable' },
    });

    // Le journal d'activité garde le motif de chaque échec.
    const audit = env.database.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.action, 'audiobook.import'))
      .all();
    expect(audit.map((entry) => [entry.errorCode, entry.details?.importError])).toEqual([
      ['VALIDATION', 'archive'],
      ['VALIDATION', 'path_unmapped'],
      ['VALIDATION', 'path_unreadable'],
    ]);
  });

  it('livre déjà dans BookOrbit : import en échec, motif gardé', async () => {
    const { env, qbit, followId, bookorbit } = await ready(
      { 'audiobooks/a.m4b': 'x' },
      { failImport: 'UPLOAD_DESTINATION_CONFLICT' },
    );
    torrent(qbit, { files: ['a.m4b'] });
    expect((await env.browser.post(importUrl(followId), {})).statusCode).toBe(200);
    expect(await settled(env)).toMatchObject({
      state: 'completed',
      importError: 'already_exists',
      bookorbitBookId: null,
    });
    expect(bookorbit.sessions()[0]?.status).toBe('failed');
  });

  it('aucun téléchargement, import non réglé', async () => {
    const { env, followId } = await ready({ 'audiobooks/a.m4b': 'x' });
    env.database.db.delete(audiobookDownloads).run();
    expect((await env.browser.post(importUrl(followId), {})).json()).toMatchObject({
      message: 'audiobooks.import.no_download',
    });
    applyServicePatch(env.database.db, 'bookorbit', { url: '', apiKey: '' });
    expect((await env.browser.post(importUrl(followId), {})).json()).toMatchObject({
      message: 'audiobooks.import_error.not_configured',
    });
  });
});

describe('droits et reprise', () => {
  it.each([
    [{ qbittorrent: 'read', bookorbit: 'read' }, 'bookorbit'],
    [{ bookorbit: 'write' }, 'qbittorrent'],
  ] as const)(
    'écriture sur BookOrbit et lecture du client exigées (%o)',
    async (rights, service) => {
      const { env, followId, bookorbit } = await ready(
        { 'audiobooks/a.m4b': 'x' },
        {},
        'qbittorrent',
        {
          role: 'user',
          permissions: { audible: 'read', prowlarr: 'write', ...rights },
        },
      );
      const follows = audibleFollowsResponseSchema.parse(
        (await env.browser.get('/api/audible')).json(),
      );
      expect(follows.audiobooksImport).toBe(false);
      const response = await env.browser.post(importUrl(followId), {});
      expect(response.statusCode).toBe(403);
      expect(response.json()).toMatchObject({ service });
      // Seule la lecture de la bibliothèque (présence des tomes, #533) est permise.
      expect(bookorbit.calls.filter((call) => !call.path.endsWith('/books/query'))).toHaveLength(0);
    },
  );

  it('un import coupé par un arrêt est marqué en échec au démarrage', async () => {
    const { env, row } = await ready({ 'audiobooks/a.m4b': 'x' });
    env.database.db
      .update(audiobookDownloads)
      .set({ state: 'importing' })
      .where(eq(audiobookDownloads.id, row.id))
      .run();
    expect(recoverInterruptedImports(env.database.db)).toBe(1);
    expect(latestDownload(env.database.db, 'us', BOOK_ASIN)).toMatchObject({
      state: 'completed',
      importError: 'upload_failed',
    });
  });
});
