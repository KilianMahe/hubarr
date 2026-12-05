// SPDX-License-Identifier: AGPL-3.0-or-later
// Client Chaptarr (lot 36) : API native v1, réponses propres à l'ajout (202,
// 409, 422, 503), profils par type de média, normalisation (type de média,
// images réduites à un nom de fichier local).

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ChaptarrClient } from '../../../src/integrations/chaptarr/client';
import { coverFile, normalizeBook } from '../../../src/integrations/chaptarr/normalize';
import { UpstreamError } from '../../../src/integrations/http';
import { fakeArr, type FakeArr } from '../arr/fake-arr';

let chaptarr: FakeArr;
let client: ChaptarrClient;

beforeEach(() => {
  chaptarr = fakeArr('chaptarr', 'chaptarr');
  client = new ChaptarrClient(chaptarr.http);
});
afterEach(async () => {
  await chaptarr.agent.close();
});

const callsTo = (method: string, path: string) =>
  chaptarr.calls.filter((call) => call.method === method && call.path === path);

const ADD = {
  term: 'marées',
  foreignBookId: 'hc:1',
  mediaType: 'audiobook' as const,
  rootFolderPath: '/audiobooks',
  qualityProfileId: 2,
  metadataProfileId: 3,
  monitored: true,
  searchForNewBook: true,
};

describe('ChaptarrClient', () => {
  it('ressources communes en /api/v1 (statut, commandes, file)', async () => {
    chaptarr.on('GET', '/api/v1/system/status', { version: '0.9.1000' });
    chaptarr.on('POST', '/api/v1/command', { id: 5 });
    chaptarr.on('DELETE', '/api/v1/queue/4', {});
    expect((await client.systemStatus()).version).toBe('0.9.1000');
    expect(await client.searchBooks([2])).toBe(5);
    await client.deleteQueueItem(4, { blocklist: true });
    expect(chaptarr.calls.every((call) => call.path.startsWith('/api/v1/'))).toBe(true);
    expect(callsTo('POST', '/api/v1/command')[0]?.body).toEqual({
      name: 'BookSearch',
      bookIds: [2],
    });
  });

  it('ajout : ressource de la recherche, auteur et options, type de média en requête', async () => {
    chaptarr.on('GET', '/api/v1/book/lookup', [
      { id: 7, foreignBookId: 'hc:1', title: 'Copie locale', mediaType: 'ebook' },
      {
        id: 0,
        foreignBookId: 'hc:1',
        title: 'Les Marées',
        author: { authorName: 'A', foreignAuthorId: 'hc:9' },
      },
    ]);
    chaptarr.on('POST', '/api/v1/book', { id: 40, title: 'Les Marées', mediaType: 'audiobook' });
    await expect(client.addBook(ADD)).resolves.toEqual({
      status: 'added',
      id: 40,
      title: 'Les Marées',
    });
    const call = callsTo('POST', '/api/v1/book')[0];
    expect(call?.query.get('mediaType')).toBe('audiobook');
    expect(call?.body).toMatchObject({
      id: 0,
      title: 'Les Marées',
      monitored: true,
      addOptions: { searchForNewBook: true },
      author: {
        foreignAuthorId: 'hc:9',
        rootFolderPath: '/audiobooks',
        qualityProfileId: 2,
        metadataProfileId: 3,
        addOptions: { monitor: 'none' },
      },
    });
  });

  it('ajout : 202 en attente, 409 candidats, 422 refus', async () => {
    chaptarr.on('GET', '/api/v1/book/lookup', [{ id: 0, foreignBookId: 'hc:1', title: 'T' }]);
    chaptarr.on('POST', '/api/v1/book', { pendingId: 3, message: 'preparing' }, 202);
    await expect(client.addBook(ADD)).resolves.toEqual({
      status: 'pending',
      message: 'preparing',
    });
    chaptarr.on(
      'POST',
      '/api/v1/book',
      {
        error: 'ambiguous',
        candidates: [
          { id: 11, title: 'T', mediaType: 'ebook', monitored: true, hasFiles: false },
          { id: 0, title: 'sans id local' },
        ],
      },
      409,
    );
    const ambiguous = await client.addBook(ADD);
    expect(ambiguous).toMatchObject({
      status: 'ambiguous',
      candidates: [{ id: 11, mediaType: 'ebook', monitored: true, hasFiles: false }],
    });
    chaptarr.on('POST', '/api/v1/book', { error: 'refused', message: 'omnibus' }, 422);
    await expect(client.addBook(ADD)).resolves.toEqual({ status: 'refused', message: 'omnibus' });
  });

  it('recherche : un 503 reste une erreur upstream de statut 503', async () => {
    chaptarr.on('GET', '/api/v1/book/lookup', { message: 'down' }, 503);
    const error = await client.lookup('x').catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(UpstreamError);
    expect((error as UpstreamError).info.status).toBe(503);
  });

  it('profils et dossiers filtrés par type de média', async () => {
    chaptarr.on('GET', '/api/v1/qualityprofile', [
      { id: 1, name: 'eBook', profileType: 'ebook' },
      { id: 2, name: 'Audio', profileType: 'audiobook' },
    ]);
    const profiles = await client.qualityProfilesFor('audiobook');
    expect(profiles.map((profile) => profile.id)).toEqual([2]);
    expect(callsTo('GET', '/api/v1/qualityprofile')[0]?.query.get('mediaType')).toBe('audiobook');
  });

  it('suivi d’un auteur par format', async () => {
    chaptarr.on('PUT', '/api/v1/author/4/monitor/ebook', {});
    await client.setAuthorMonitored(4, 'ebook', false);
    expect(callsTo('PUT', '/api/v1/author/4/monitor/ebook')[0]?.body).toEqual({ monitored: false });
  });
});

describe('normalisation', () => {
  it('type de média validé, nom d’auteur complété, couverture locale seulement', () => {
    const book = normalizeBook(
      {
        id: 1,
        authorId: 3,
        title: 'T',
        mediaType: 'Audiobook',
        durationMinutes: 61.6,
        images: [{ coverType: 'cover', url: '/MediaCover/Books/1/cover.jpg?lastWrite=2' }],
      },
      new Map([[3, 'Autrice']]),
    );
    expect(book).toMatchObject({
      mediaType: 'audiobook',
      authorName: 'Autrice',
      durationMinutes: 62,
      cover: 'cover.jpg',
    });
    expect(normalizeBook({ id: 2, mediaType: 'comic' }).mediaType).toBeNull();
    expect(coverFile([{ coverType: 'cover', remoteUrl: 'https://x/y.jpg' }], ['cover'])).toBeNull();
    expect(coverFile([{ coverType: 'cover', url: '/x/../../etc' }], ['cover'])).toBeNull();
  });
});
