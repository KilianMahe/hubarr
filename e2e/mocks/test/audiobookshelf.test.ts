// SPDX-License-Identifier: AGPL-3.0-or-later
// Faux Audiobookshelf (#616) : `/status` public avec la version, clé exigée
// sur `/api` (401 en texte brut), utilisateur et droits de chaque clé,
// couvertures publiques et 404 d'un livre sans couverture ; bibliothèques,
// livres triés par date d'ajout et écoutes en cours (#617) ; livres d'une
// série, rayons personnalisés, auteurs, séries et fiches (#618).

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildMocks } from '../src/app';
import {
  AUDIOBOOKSHELF_KEYS,
  AUTHORS,
  ITEMS,
  SERIES,
  SERVER_VERSION,
} from '../src/audiobookshelf/fixtures';

let app: ReturnType<typeof buildMocks>;
beforeEach(() => {
  app = buildMocks();
});
afterEach(async () => {
  await app.close();
});

const get = (url: string, key?: string) =>
  app.inject({
    method: 'GET',
    url: `/audiobookshelf${url}`,
    headers: key === undefined ? {} : { authorization: `Bearer ${key}` },
  });

describe('faux Audiobookshelf', () => {
  it('/status public, avec la version', async () => {
    const response = await get('/status');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ app: 'audiobookshelf', serverVersion: SERVER_VERSION });
  });

  it('exige une clé valide sur /api', async () => {
    const missing = await get('/api/me');
    expect(missing.statusCode).toBe(401);
    expect(missing.body).toBe('Unauthorized');
    expect((await get('/api/me', 'nope')).statusCode).toBe(401);
  });

  it('utilisateur et droits de chaque clé', async () => {
    expect((await get('/api/me', AUDIOBOOKSHELF_KEYS.read)).json()).toMatchObject({
      type: 'user',
      permissions: { update: false, delete: false, upload: false },
    });
    expect((await get('/api/me', AUDIOBOOKSHELF_KEYS.write)).json()).toMatchObject({
      type: 'user',
      permissions: { upload: true },
    });
    expect((await get('/api/me', AUDIOBOOKSHELF_KEYS.admin)).json()).toMatchObject({
      type: 'root',
    });
  });

  it('couvertures publiques, 404 sans couverture', async () => {
    const withCover = ITEMS.find((item) => item.hasCover);
    const withoutCover = ITEMS.find((item) => !item.hasCover);
    const cover = await get(`/api/items/${withCover?.id ?? ''}/cover?width=400`);
    expect(cover.statusCode).toBe(200);
    expect(cover.headers['content-type']).toBe('image/png');
    expect((await get(`/api/items/${withoutCover?.id ?? ''}/cover`)).statusCode).toBe(404);
    expect((await get('/api/items/unknown/cover')).statusCode).toBe(404);
  });

  it('bibliothèques, livres du plus récent au plus ancien, écoutes en cours', async () => {
    const key = AUDIOBOOKSHELF_KEYS.read;
    const libraries = (await get('/api/libraries', key)).json<{
      libraries: { mediaType: string }[];
    }>();
    expect(libraries.libraries.map((library) => library.mediaType)).toEqual([
      'book',
      'book',
      'podcast',
    ]);
    const items = await get('/api/libraries/lib-classics/items?sort=addedAt&desc=1&limit=2', key);
    const page = items.json<{ results: { addedAt: number }[]; total: number }>();
    expect(page.total).toBe(3);
    expect(page.results).toHaveLength(2);
    expect(page.results[0]?.addedAt).toBeGreaterThan(page.results[1]?.addedAt ?? 0);
    expect((await get('/api/libraries/nope/items', key)).statusCode).toBe(404);
    const progress = (await get('/api/me/items-in-progress', key)).json<{
      libraryItems: { progressLastUpdate: number }[];
    }>();
    expect(progress.libraryItems).toHaveLength(2);
    const admin = (await get('/api/me/items-in-progress', AUDIOBOOKSHELF_KEYS.admin)).json<{
      libraryItems: unknown[];
    }>();
    expect(admin.libraryItems).toHaveLength(0);
  });

  it('pages : série, rayons, auteurs, séries et fiches', async () => {
    const key = AUDIOBOOKSHELF_KEYS.read;
    const series = SERIES[0];
    const filter = `series.${Buffer.from(series.id).toString('base64')}`;
    const inSeries = (
      await get(`/api/libraries/lib-audiobooks/items?minified=1&limit=0&filter=${filter}`, key)
    ).json<{ results: { media: { metadata: { series: { sequence: string } } } }[] }>();
    expect(inSeries.results.map((item) => item.media.metadata.series.sequence).sort()).toEqual([
      '1',
      '2',
    ]);
    const shelves = (await get('/api/libraries/lib-audiobooks/personalized', key)).json<
      { id: string; entities: { media: { metadata: { title: string } } }[] }[]
    >();
    const titles = (id: string) =>
      shelves.find((shelf) => shelf.id === id)?.entities.map((e) => e.media.metadata.title);
    expect(titles('continue-listening')).toEqual(['The Martian']);
    expect(titles('continue-series')).toEqual(['The Well of Ascension']);
    const authors = (await get('/api/libraries/lib-audiobooks/authors', key)).json<{
      authors: { name: string; numBooks: number }[];
    }>();
    expect(authors.authors.find((a) => a.name === 'Andy Weir')?.numBooks).toBe(2);
    const list = (
      await get('/api/libraries/lib-audiobooks/series?minified=1&limit=500', key)
    ).json<{
      results: { books: unknown[] }[];
      total: number;
    }>();
    expect(list.total).toBe(1);
    expect(list.results[0]?.books).toHaveLength(2);
    const book = (
      await get(`/api/items/${ITEMS[0]?.id ?? ''}?expanded=1&include=progress`, key)
    ).json<{ media: { chapters: unknown[]; metadata: { authors: unknown[] } } }>();
    expect(book.media.chapters).toHaveLength(3);
    expect(book.media.metadata.authors).toHaveLength(1);
    expect((await get('/api/items/unknown', key)).statusCode).toBe(404);
    expect((await get(`/api/series/${series.id}`, key)).json()).toMatchObject({ name: 'Mistborn' });
    const author = (await get(`/api/authors/${AUTHORS[0].id}?include=items`, key)).json<{
      libraryItems: unknown[];
    }>();
    expect(author.libraryItems).toHaveLength(2);
    expect((await get(`/api/authors/${AUTHORS[0].id}/image`)).statusCode).toBe(200);
    expect((await get(`/api/authors/${AUTHORS[1].id}/image`)).statusCode).toBe(404);
  });
});
