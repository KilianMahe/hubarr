// SPDX-License-Identifier: AGPL-3.0-or-later
// Demandes de livres du faux BookOrbit (#509) : permission « Manage book
// requests » exigée même en lecture, file par section et compteurs, décisions
// (clé en lecture refusée, demande déjà décidée, bibliothèque manquante,
// demande inconnue) et remise à zéro par `__reset`.

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildMocks } from '../src/app';
import {
  BOOKORBIT_READ_KEY,
  BOOKORBIT_REQUESTS_READ_KEY,
  BOOKORBIT_REQUESTS_WRITE_KEY,
} from '../src/bookorbit/fixtures';

let app: ReturnType<typeof buildMocks>;
beforeEach(() => {
  app = buildMocks();
});
afterEach(async () => {
  await app.close();
});

const get = (url: string, key: string) =>
  app.inject({ method: 'GET', url: `/bookorbit/api/v1${url}`, headers: { 'x-api-key': key } });
const post = (url: string, key: string, payload: object = {}) =>
  app.inject({
    method: 'POST',
    url: `/bookorbit/api/v1${url}`,
    headers: { 'x-api-key': key },
    payload,
  });
const ids = (response: { json: () => unknown }) =>
  (response.json() as { items: { id: number }[] }).items.map((item) => item.id);

describe('faux BookOrbit : demandes de livres', () => {
  it('permission des demandes exigée, même en lecture', async () => {
    const denied = await get('/admin/book-requests', BOOKORBIT_READ_KEY);
    expect(denied.statusCode).toBe(403);
    expect(denied.json()).toMatchObject({ message: 'Missing permission: manage_book_requests' });
    expect((await get('/auth/me', BOOKORBIT_REQUESTS_WRITE_KEY)).json()).toMatchObject({
      permissions: ['book_request_access', 'manage_book_requests'],
    });
    expect((await get('/admin/book-requests', BOOKORBIT_REQUESTS_READ_KEY)).statusCode).toBe(200);
  });

  it('file par section, type et recherche ; compteurs', async () => {
    const key = BOOKORBIT_REQUESTS_READ_KEY;
    expect(ids(await get('/admin/book-requests?view=needs_action&sortDir=asc', key))).toEqual([
      4, 1, 2, 3,
    ]);
    expect(ids(await get('/admin/book-requests?view=in_progress', key))).toEqual([5]);
    expect(ids(await get('/admin/book-requests?view=finished', key))).toEqual([6]);
    expect(ids(await get('/admin/book-requests?view=closed', key))).toEqual([7]);
    expect(ids(await get('/admin/book-requests?mediaKind=audiobook', key))).toEqual([2, 7]);
    expect(ids(await get('/admin/book-requests?q=herbert', key))).toEqual([1]);
    expect(ids(await get('/admin/book-requests?status=pending&limit=2', key))).toEqual([3, 2]);
    expect((await get('/admin/book-requests/view-counts', key)).json()).toEqual({
      active: 7,
      needs_action: 4,
      in_progress: 1,
      finished: 1,
      closed: 1,
      hidden: 0,
      awaitingManualPick: 0,
    });
  });

  it('décisions : refus reproduits, état modifié puis remis à zéro', async () => {
    const key = BOOKORBIT_REQUESTS_WRITE_KEY;
    const readOnly = await post('/admin/book-requests/2/approve', BOOKORBIT_REQUESTS_READ_KEY);
    expect(readOnly.statusCode).toBe(403);
    expect(readOnly.json()).toMatchObject({ errorCode: 'API_KEY_READ_ONLY' });

    const noLibrary = await post('/admin/book-requests/1/approve', key);
    expect(noLibrary.statusCode).toBe(400);
    expect(noLibrary.json()).toMatchObject({ errorCode: 'BOOK_REQUEST_DESTINATION_REQUIRED' });

    const approved = await post('/admin/book-requests/1/approve', key, { targetLibraryId: 1 });
    expect(approved.statusCode).toBe(200);
    expect(approved.json()).toMatchObject({
      status: 'approved',
      targetLibraryName: 'Ebooks',
      decidedByName: 'Reader',
    });
    const again = await post('/admin/book-requests/1/reject', key);
    expect(again.statusCode).toBe(400);
    expect(again.json()).toMatchObject({
      errorCode: 'BOOK_REQUEST_NOT_PENDING',
      errorMeta: { action: 'reject', status: 'approved' },
    });
    const rejected = await post('/admin/book-requests/3/reject', key, { decisionNote: 'Non' });
    expect(rejected.json()).toMatchObject({ status: 'rejected', decisionNote: 'Non' });
    expect((await post('/admin/book-requests/99/approve', key)).statusCode).toBe(404);

    await app.inject({ method: 'POST', url: '/bookorbit/__reset' });
    expect(
      ids(await get('/admin/book-requests?status=pending', BOOKORBIT_REQUESTS_READ_KEY)),
    ).toEqual([3, 2, 1]);
  });
});
