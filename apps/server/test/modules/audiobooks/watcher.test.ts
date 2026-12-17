// SPDX-License-Identifier: AGPL-3.0-or-later
// Surveillance des téléchargements de livres audio et import automatique dans
// BookOrbit (#541) : passage d'état lu chez le client, import à la fin,
// notifications et journal, pas de nouvel essai après un échec, activation
// par la tâche `audiobook_import`, dernier téléchargement de chaque livre seul.

import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { auditLog, audiobookDownloads } from '../../../src/db/schema';
import {
  insertDownload,
  latestDownload,
  type DownloadRow,
} from '../../../src/modules/audiobooks/download-store';
import { bookContext, pendingDownloads } from '../../../src/modules/audiobooks/watcher';
import { applyServicePatch } from '../../../src/modules/services/config';
import { BOOK_ASIN } from './audiobooks-env';
import { BOOKORBIT_ORIGIN } from './bookorbit-upload-fake';
import { HASH, closeImport, importUrl, readyImport, settled, torrent } from './import-env';

let fixture: Awaited<ReturnType<typeof readyImport>> | undefined;
afterEach(async () => {
  await closeImport(fixture);
  fixture = undefined;
});

async function ready(...args: Parameters<typeof readyImport>) {
  fixture = await readyImport(...args);
  const emit = vi.spyOn(fixture.env.app.notifications, 'emit');
  return { ...fixture, emit };
}

/** Nouvelle version du même livre, envoyée après `row`. */
function resend(
  db: NonNullable<typeof fixture>['env']['database']['db'],
  row: DownloadRow,
  downloadId: string,
): DownloadRow {
  return insertDownload(db, {
    asin: row.asin,
    market: row.market,
    userId: row.userId,
    guid: `${row.guid}-again`,
    release: row.release,
    indexerId: row.indexerId,
    indexer: row.indexer,
    protocol: row.protocol,
    size: row.size,
    client: row.client,
    category: row.category,
    downloadId,
    state: 'downloading',
    error: null,
  });
}

const imports = (current: NonNullable<typeof fixture>) =>
  current.env.database.db
    .select()
    .from(auditLog)
    .where(eq(auditLog.action, 'audiobook.import'))
    .all();

describe('passage d’état et import automatique', () => {
  it('suit le téléchargement en cours, puis importe le livre fini et le notifie', async () => {
    const current = await ready({ 'audiobooks/The Way of Kings/The Way of Kings.m4b': 'audio' });
    const { env, qbit, emit, bookorbit } = current;
    torrent(qbit, { progress: 0.4, state: 'downloading' });

    expect(await env.app.audiobookImports.tick()).toEqual({ processed: 0, failed: [] });
    expect(latestDownload(env.database.db, 'us', BOOK_ASIN)?.state).toBe('downloading');
    expect(bookorbit.sessions()).toHaveLength(0);

    torrent(qbit);
    expect(await env.app.audiobookImports.tick()).toEqual({ processed: 1, failed: [] });
    expect(await settled(env)).toMatchObject({
      state: 'imported',
      importedFiles: 1,
      importError: null,
    });
    await vi.waitFor(() => {
      expect(emit).toHaveBeenCalledWith('audiobook_imported', {
        key: String(current.row.id),
        values: { title: 'The Way of Kings', files: 1 },
        path: '/audible',
      });
    });
    // Journal : action de Hubarr, pas d'un compte.
    expect(imports(current)).toEqual([
      expect.objectContaining({
        actor: 'Hubarr',
        role: 'system',
        userId: null,
        service: 'bookorbit',
        targetId: BOOK_ASIN,
        targetLabel: 'The Way of Kings',
        success: true,
      }),
    ]);
    // Série et numéro du tome tirés du suivi, comme pour l'import manuel.
    expect(bookContext(env.database.db, current.row)).toEqual({
      title: 'The Way of Kings',
      series: { name: 'The Stormlight Archive', sequence: '1' },
    });

    // Livre importé : plus rien à suivre, aucun appel au client.
    const before = qbit.calls.length;
    expect(await env.app.audiobookImports.tick()).toEqual({ processed: 0, failed: [] });
    expect(qbit.calls).toHaveLength(before);
  });

  it('rattrape un téléchargement déjà fini, mais pas un livre déjà importé', async () => {
    const { env, qbit, row, bookorbit } = await ready({ 'audiobooks/a.m4b': 'x' });
    torrent(qbit, { files: ['a.m4b'] });
    env.database.db
      .update(audiobookDownloads)
      .set({ state: 'completed' })
      .where(eq(audiobookDownloads.id, row.id))
      .run();
    expect(await env.app.audiobookImports.tick()).toMatchObject({ processed: 1 });
    expect(await settled(env)).toMatchObject({ state: 'imported' });
    expect(bookorbit.sessions()).toHaveLength(1);
  });

  it('import en échec : motif gardé, notifié une fois, sans nouvel essai', async () => {
    const current = await ready(
      { 'audiobooks/a.m4b': 'x' },
      { failImport: 'UPLOAD_DESTINATION_CONFLICT' },
    );
    const { env, qbit, emit, bookorbit } = current;
    torrent(qbit, { files: ['a.m4b'] });
    await env.app.audiobookImports.tick();
    expect(await settled(env)).toMatchObject({
      state: 'completed',
      importError: 'already_exists',
    });
    await vi.waitFor(() => {
      expect(emit).toHaveBeenCalledWith('audiobook_import_failed', {
        key: `${String(current.row.id)}:already_exists`,
        values: {
          title: 'The Way of Kings',
          reason: 'This book is already in the BookOrbit library.',
        },
        path: '/audible',
      });
    });
    expect(imports(current)).toEqual([
      expect.objectContaining({
        role: 'system',
        success: false,
        errorCode: 'UPSTREAM_ERROR',
        service: 'bookorbit',
        details: { importError: 'already_exists' },
      }),
    ]);

    expect(await env.app.audiobookImports.tick()).toEqual({ processed: 0, failed: [] });
    expect(bookorbit.sessions()).toHaveLength(1);
  });

  it('échec de la préparation (archives) : motif local, journal et notification', async () => {
    const current = await ready({ 'audiobooks/Book/Book.rar': 'rar' });
    const { env, qbit, emit, bookorbit } = current;
    torrent(qbit, { files: ['Book/Book.rar'] });
    expect(await env.app.audiobookImports.tick()).toMatchObject({ processed: 0 });
    expect(latestDownload(env.database.db, 'us', BOOK_ASIN)).toMatchObject({
      state: 'completed',
      importError: 'archive',
    });
    expect(emit).toHaveBeenCalledWith(
      'audiobook_import_failed',
      expect.objectContaining({ key: `${String(current.row.id)}:archive` }),
    );
    expect(imports(current)).toEqual([
      expect.objectContaining({
        errorCode: 'VALIDATION',
        service: null,
        details: { importError: 'archive' },
      }),
    ]);
    await env.app.audiobookImports.tick();
    expect(imports(current)).toHaveLength(1);
    expect(bookorbit.sessions()).toHaveLength(0);
  });

  it('téléchargement en échec chez le client, ou inconnu du client : signalé, plus relu', async () => {
    const current = await ready({ 'audiobooks/a.m4b': 'x' });
    const { env, qbit, emit } = current;
    torrent(qbit, { progress: 0.2, state: 'error' });
    await env.app.audiobookImports.tick();
    expect(latestDownload(env.database.db, 'us', BOOK_ASIN)).toMatchObject({
      state: 'failed',
      importError: 'download_failed',
    });
    expect(emit).toHaveBeenCalledWith(
      'audiobook_import_failed',
      expect.objectContaining({ key: `${String(current.row.id)}:download_failed` }),
    );

    // Nouvelle version, supprimée du client hors de Hubarr (#582) : en échec.
    const again = resend(env.database.db, current.row, HASH);
    qbit.on('GET /api/v2/torrents/info', { body: [] });
    await env.app.audiobookImports.tick();
    expect(latestDownload(env.database.db, 'us', BOOK_ASIN)).toMatchObject({
      id: again.id,
      state: 'failed',
      error: 'missing',
      importError: 'download_missing',
    });
    const before = qbit.calls.length;
    await env.app.audiobookImports.tick();
    expect(qbit.calls).toHaveLength(before);
  });

  it('client injoignable : signalé dans le bilan, relu au passage suivant', async () => {
    const { env, qbit } = await ready({ 'audiobooks/a.m4b': 'x' });
    qbit.on('GET /api/v2/torrents/info', { status: 500, text: 'boom' });
    expect(await env.app.audiobookImports.tick()).toEqual({
      processed: 0,
      failed: ['qBittorrent'],
    });
    expect(latestDownload(env.database.db, 'us', BOOK_ASIN)).toMatchObject({
      state: 'downloading',
      importError: null,
    });
  });
});

describe('activation et périmètre', () => {
  it('tâche désactivée : le sondeur ne fait rien, « Lancer » si', async () => {
    const { env, qbit } = await ready({ 'audiobooks/a.m4b': 'x' });
    torrent(qbit, { files: ['a.m4b'] });
    env.app.tasks.save('audiobook_import', { enabled: false });
    expect(await env.app.audiobookImports.tick()).toEqual({ processed: 0, failed: [] });
    expect(qbit.calls).toHaveLength(0);

    const run = await env.app.tasks.run('audiobook_import');
    expect(run).toMatchObject({ processed: 1, failed: [] });
    expect(await settled(env)).toMatchObject({ state: 'imported' });
  });

  it('import non réglé : l’état suit (#539), sans import ni notification', async () => {
    const { env, qbit, emit, bookorbit, row } = await ready({ 'audiobooks/a.m4b': 'x' });
    applyServicePatch(env.database.db, 'bookorbit', { url: '', apiKey: '' });
    torrent(qbit, { files: ['a.m4b'] });
    expect(await env.app.audiobookImports.tick()).toEqual({ processed: 0, failed: [] });
    expect(latestDownload(env.database.db, 'us', BOOK_ASIN)).toMatchObject({
      state: 'completed',
      importError: null,
    });
    // Fini sans import : plus relu.
    const before = qbit.calls.length;
    expect(await env.app.audiobookImports.tick()).toEqual({ processed: 0, failed: [] });
    expect(qbit.calls).toHaveLength(before);
    expect(bookorbit.sessions()).toHaveLength(0);

    // Disparu du client : motif consigné, sans notification d'import.
    resend(env.database.db, row, 'cd'.repeat(20));
    await env.app.audiobookImports.tick();
    expect(latestDownload(env.database.db, 'us', BOOK_ASIN)).toMatchObject({
      state: 'failed',
      error: 'missing',
      importError: 'download_missing',
    });
    expect(emit).not.toHaveBeenCalled();
  });

  it('rien en cours : aucun appel au client', async () => {
    const { env, qbit, row } = await ready({ 'audiobooks/a.m4b': 'x' });

    applyServicePatch(env.database.db, 'bookorbit', {
      url: BOOKORBIT_ORIGIN,
      apiKey: 'bok_upload',
    });
    env.database.db
      .update(audiobookDownloads)
      .set({ state: 'imported' })
      .where(eq(audiobookDownloads.id, row.id))
      .run();
    expect(pendingDownloads(env.database.db)).toEqual([]);
    expect(await env.app.audiobookImports.tick()).toEqual({ processed: 0, failed: [] });
    expect(qbit.calls).toHaveLength(0);
  });

  it('seul le dernier téléchargement d’un livre est suivi', async () => {
    const { env, row } = await ready({ 'audiobooks/a.m4b': 'x' });
    const latest = resend(env.database.db, row, 'cd'.repeat(20));
    expect(pendingDownloads(env.database.db).map((item) => item.id)).toEqual([latest.id]);
  });

  it('import manuel : son issue est aussi notifiée, sans entrée « système »', async () => {
    const current = await ready({ 'audiobooks/a.m4b': 'x' });
    const { env, qbit, emit, followId } = current;
    torrent(qbit, { files: ['a.m4b'] });
    expect((await env.browser.post(importUrl(followId), {})).statusCode).toBe(200);
    expect(await settled(env)).toMatchObject({ state: 'imported' });
    await vi.waitFor(() => {
      expect(emit).toHaveBeenCalledWith(
        'audiobook_imported',
        expect.objectContaining({ values: { title: 'The Way of Kings', files: 1 } }),
      );
    });
    expect(imports(current).map((entry) => entry.role)).toEqual(['admin']);
  });
});
