// SPDX-License-Identifier: AGPL-3.0-or-later
// Découvrir du faux BookOrbit (Vikunja #298) : permission de la clé, réponses
// gardées puis pages suivies par curseur (409 s'il est périmé), couvertures.

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildMocks } from '../src/app';
import {
  BOOKORBIT_PERSONAL_KEY,
  BOOKORBIT_PERSONAL_WRITE_KEY,
  BOOKORBIT_READ_KEY,
} from '../src/bookorbit/fixtures';

let app: ReturnType<typeof buildMocks>;
beforeEach(() => {
  app = buildMocks();
});
afterEach(async () => {
  await app.close();
});

const get = (url: string, key = BOOKORBIT_PERSONAL_KEY) =>
  app.inject({
    method: 'GET',
    url: `/bookorbit/api/v1/discover${url}`,
    headers: { 'x-api-key': key },
  });
interface Page {
  suggestions: { title: string; reasons: { bookId: number }[] }[];
  nextCursor?: string;
}

describe('faux BookOrbit : Découvrir', () => {
  it('permission « Discover » exigée', async () => {
    const denied = await get('/status', BOOKORBIT_READ_KEY);
    expect(denied.statusCode).toBe(403);
    expect(denied.json()).toMatchObject({ message: 'Missing permission: discover_external' });
    expect((await get('/status')).json()).toMatchObject({ enabled: true, dashboard: true });
  });

  it('rien de gardé, puis deux pages ; curseur périmé refusé', async () => {
    const cached = (await get('/library?cached=true')).json<Page>();
    expect(cached.suggestions).toEqual([]);
    const first = (await get(`/library?cursor=${cached.nextCursor ?? ''}`)).json<Page>();
    expect(first.suggestions).toHaveLength(2);
    const second = (await get(`/library?cursor=${first.nextCursor ?? ''}`)).json<Page>();
    expect(second.suggestions).toHaveLength(1);
    expect(second.nextCursor).toBeUndefined();
    expect((await get('/library?cursor=0000000000000000.1')).statusCode).toBe(409);
  });

  it('sorties, suggestions d’un livre et couvertures', async () => {
    expect((await get('/releases?cached=true')).json<Page>().suggestions).toHaveLength(2);
    const book = (await get('/books/11')).json<Page>();
    expect(book.suggestions[0]?.reasons[0]?.bookId).toBe(11);
    expect((await get('/books/999')).statusCode).toBe(404);
    expect((await get('/covers/audible/51carmilla')).headers['content-type']).toBe('image/png');
    expect((await get('/covers/audible/inconnue')).statusCode).toBe(404);
  });
});

describe('faux BookOrbit : actions de Découvrir', () => {
  const send = (
    method: 'PUT' | 'POST',
    path: string,
    payload: object,
    key = BOOKORBIT_PERSONAL_WRITE_KEY,
  ) =>
    app.inject({
      method,
      url: `/bookorbit/api/v1/${path}`,
      headers: { 'x-api-key': key },
      payload,
    });
  const work = { workKey: 'B0MOCK0011', title: 'Gothic Tales: The Lost Letters', links: [] };
  const titles = async (url: string) =>
    (await get(url)).json<{ works: { title: string }[] }>().works.map(({ title }) => title);

  beforeEach(async () => {
    await app.inject({ method: 'POST', url: '/bookorbit/__reset' });
  });

  it('clé en lecture refusée ; livre enregistré, puis masqué, puis rétabli', async () => {
    const save = { workKey: work.workKey, saved: true, work };
    const denied = await send('PUT', 'discover/saved', save, BOOKORBIT_PERSONAL_KEY);
    expect(denied.json()).toMatchObject({ errorCode: 'API_KEY_READ_ONLY' });
    expect((await send('PUT', 'discover/saved', save)).statusCode).toBe(204);
    expect(await titles('/saved')).toEqual([work.title]);

    await send('PUT', 'discover/dismissal', { workKey: work.workKey, dismissed: true, work });
    expect(await titles('/saved')).toEqual([]);
    expect(await titles('/hidden')).toEqual([work.title]);
    expect((await get('/releases')).json<Page>().suggestions).toHaveLength(1);
    await send('PUT', 'discover/dismissal', { workKey: work.workKey, dismissed: false });
    expect((await get('/releases')).json<Page>().suggestions).toHaveLength(2);
    expect((await send('PUT', 'discover/saved', { saved: true })).statusCode).toBe(400);
  });

  it('auteur masqué', async () => {
    const mute = { kind: 'author', name: 'Mary Shelley' };
    await send('PUT', 'discover/mute', { ...mute, muted: true });
    expect((await get('/mutes')).json()).toEqual([mute]);
    expect((await get('/releases')).json<Page>().suggestions).toHaveLength(1);
  });

  it('demande créée puis rejointe, annoncée par type', async () => {
    const body = { title: 'Carmilla', mediaKind: 'audiobook' };
    expect((await send('POST', 'book-requests', body)).json()).toMatchObject({ subscribed: false });
    expect((await send('POST', 'book-requests', body)).json()).toMatchObject({ subscribed: true });
    const items = [{ title: 'Carmilla', mediaKind: 'ebook' }, body];
    expect((await send('POST', 'book-requests/availability', { items })).json()).toMatchObject([
      { existingRequestStatus: null },
      { existingRequestStatus: 'pending' },
    ]);
  });
});
