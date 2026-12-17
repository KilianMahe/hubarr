// SPDX-License-Identifier: AGPL-3.0-or-later
// Livre de Chaptarr retrouvé dans BookOrbit (#528) : clés de comparaison
// (titre, auteur, ISBN), ordre des méthodes (ASIN, ISBN, titre et auteur du
// même type), identifiants des éditions de Chaptarr, et route
// `GET /api/livres/:id/bookorbit` contre un Chaptarr et un BookOrbit simulés
// (ASIN lu sur la fiche seulement quand il peut servir, cache de dix minutes,
// BookOrbit non configuré, droits de lecture sur les deux services).

import { bookorbitMatchResponseSchema, type BookorbitLibraryBook } from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import type { BookorbitCandidate } from '../../../src/integrations/bookorbit/library';
import { bookIdentifiers } from '../../../src/integrations/chaptarr/normalize';
import {
  MATCH_TTL_MS,
  authorWords,
  isbnKey,
  pickMatch,
  sameAuthor,
  searchTerm,
  titleKey,
  type MatchTarget,
} from '../../../src/modules/books/bookorbit-match';
import { applyServicePatch } from '../../../src/modules/services/config';
import {
  TestBrowser,
  UNUSED_DATA_DIR,
  createTestDatabase,
  createUser,
  demoteUser,
} from '../../helpers';
import { EMAIL, PASSWORD, fakeRadarr, noDns, type FakeRadarr } from '../movies/radarr-env';

const book = (id: number, overrides: Partial<BookorbitLibraryBook> = {}): BookorbitLibraryBook => ({
  id,
  title: `Book ${String(id)}`,
  authors: ['Author'],
  format: 'epub',
  kind: 'ebook',
  progress: null,
  hasCover: false,
  coverVersion: '',
  addedAt: null,
  readAt: null,
  libraryId: 1,
  seriesId: null,
  seriesName: null,
  seriesIndex: null,
  readStatus: null,
  publishedYear: null,
  ...overrides,
});

const candidate = (
  id: number,
  overrides: Partial<BookorbitLibraryBook> = {},
  ids: Partial<Omit<BookorbitCandidate, 'book'>> = {},
): BookorbitCandidate => ({ book: book(id, overrides), isbns: [], ...ids });

const target = (overrides: Partial<MatchTarget> = {}): MatchTarget => ({
  title: 'Les Marées de septembre',
  authors: ['Adèle Marronnier'],
  kind: 'audiobook',
  asin: null,
  isbns: [],
  ...overrides,
});

describe('clés de comparaison', () => {
  it('titre : sans sous-titre, précision, accent ni ponctuation', () => {
    expect(searchTerm('Moby Dick; Or, The Whale')).toBe('Moby Dick');
    expect(searchTerm('Les Marées (Saga des côtes #1)')).toBe('Les Marées');
    expect(searchTerm('(Sans titre)')).toBe('(Sans titre)');
    expect(titleKey('Orbite basse : roman')).toBe(titleKey('ORBITE  BASSE'));
    expect(titleKey('Éloge de la lenteur')).toBe('eloge de la lenteur');
    expect(titleKey("Alice's Adventures")).toBe('alice s adventures');
  });

  it('auteur : ordre des mots, initiales et accents ignorés', () => {
    const same = (a: string, b: string) => sameAuthor(authorWords(a), authorWords(b));
    expect(same('H. G. Wells', 'Wells, H.G.')).toBe(true);
    expect(same('Adèle Marronnier', 'marronnier adele')).toBe(true);
    expect(same('Jane Austen', 'Jane Eyre')).toBe(false);
    expect(same('', 'Jane Austen')).toBe(false);
  });

  it('auteur reconnu dans un nom qui en regroupe plusieurs', () => {
    const same = (a: string, b: string) => sameAuthor(authorWords(a), authorWords(b));
    expect(same('Domagoj Kurmaić', 'nobody103 & Domagoj Kurmaic')).toBe(true);
    expect(same('Shirtaloon, Travis Deverell', 'Shirtaloon .')).toBe(true);
    expect(same('Fuse', 'FUSE & Mitz Mitz Vah')).toBe(true);
    expect(same('Ryuto', 'Fred Berman')).toBe(false);
  });

  it('ISBN : tirets ignorés, ISBN-10 converti, invalide écarté', () => {
    expect(isbnKey('978-0-14-143951-8')).toBe('9780141439518');
    expect(isbnKey('0-14-143951-3')).toBe('9780141439518');
    expect(isbnKey('080442957X')).toBe('9780804429573');
    expect(isbnKey('12345')).toBeNull();
  });
});

describe('choix du candidat', () => {
  it('ASIN d’abord, puis ISBN, puis titre et auteur du même type', () => {
    const byTitle = candidate(1, {
      title: 'Les marées de Septembre',
      authors: ['Marronnier, Adèle'],
      kind: 'audiobook',
    });
    const byIsbn = candidate(2, { title: 'Autre' }, { isbns: ['9780141439518'] });
    const byAsin = candidate(3, { title: 'Encore autre' }, { asin: 'b0cotes101', isbns: [] });
    const all = [byTitle, byIsbn, byAsin];

    expect(pickMatch(target({ asin: 'B0COTES101', isbns: ['0141439513'] }), all)).toMatchObject({
      candidate: { book: { id: 3 } },
      method: 'asin',
    });
    expect(pickMatch(target({ isbns: ['0141439513'] }), all)).toMatchObject({
      candidate: { book: { id: 2 } },
      method: 'isbn',
    });
    expect(pickMatch(target(), all)).toMatchObject({
      candidate: { book: { id: 1 } },
      method: 'title',
    });
  });

  it('titre seul : même type de livre et un auteur commun exigés', () => {
    const ebook = candidate(1, { title: 'Les Marées de septembre', authors: ['Adèle Marronnier'] });
    expect(pickMatch(target(), [ebook])).toBeNull();
    expect(pickMatch(target({ kind: null }), [ebook])?.method).toBe('title');
    const stranger = candidate(2, {
      title: 'Les Marées de septembre',
      authors: ['Autre Plume'],
      kind: 'audiobook',
    });
    expect(pickMatch(target(), [stranger])).toBeNull();
    const anonymous = candidate(3, {
      title: 'Les Marées de septembre',
      authors: [],
      kind: 'audiobook',
    });
    expect(pickMatch(target(), [anonymous])).toBeNull();
    expect(pickMatch(target({ authors: [] }), [stranger])).toBeNull();
    const grouped = candidate(4, {
      title: 'Les Marées de septembre',
      authors: ['Autre Plume & Adèle Marronnier'],
      kind: 'audiobook',
    });
    expect(pickMatch(target(), [grouped])?.method).toBe('title');
  });
});

describe('identifiants d’un livre de Chaptarr', () => {
  it('ASIN du livre, sinon de l’édition suivie ; ISBN des éditions, sans doublon', () => {
    expect(bookIdentifiers({ audibleASIN: 'B01', editions: [] })).toEqual({
      asin: 'B01',
      isbns: [],
    });
    expect(
      bookIdentifiers({
        editions: [
          { monitored: false, asin: 'B0OLD', isbn13: '9780000000002' },
          { monitored: true, audibleASIN: 'B0NEW', isbn13: '9780141439518', isbn10: '0141439513' },
          { isbn13: '9780141439518' },
        ],
      }),
    ).toEqual({ asin: 'B0NEW', isbns: ['9780141439518', '0141439513', '9780000000002'] });
    expect(bookIdentifiers({})).toEqual({ asin: null, isbns: [] });
  });
});

// ── Route ───────────────────────────────────────────────────────────────────

const CHAPTARR = 'http://chaptarr.test:8789';
const BOOKORBIT = 'http://bookorbit.test:3000';

const card = (id: number, overrides: Record<string, unknown> = {}) => ({
  id,
  libraryId: 2,
  status: 'present',
  title: 'Les Marées de septembre',
  authors: ['Adèle Marronnier'],
  files: [{ id: id * 10, format: 'm4b', role: 'primary', sizeBytes: 1000 }],
  readingProgress: 64,
  readStatus: { status: 'reading' },
  addedAt: '2026-12-13T08:00:00.000Z',
  coverVersion: `audio:${String(id)}`,
  hasCover: true,
  isbn13: null,
  ...overrides,
});

describe('GET /api/livres/:id/bookorbit', () => {
  let database: AppDatabase;
  let agent: MockAgent;
  let app: FastifyInstance;
  let browser: TestBrowser;
  let chaptarr: FakeRadarr;
  let bookorbit: FakeRadarr;
  let now = Date.UTC(2026, 11, 14, 12, 0, 0);
  const url = (id = 12) => `/api/livres/${String(id)}/bookorbit`;
  const match = async (id = 12) => {
    const response = await browser.get(url(id));
    expect(response.statusCode).toBe(200);
    return bookorbitMatchResponseSchema.parse(response.json()).match;
  };

  beforeEach(async () => {
    now = Date.UTC(2026, 11, 14, 12, 0, 0);
    database = await createTestDatabase();
    agent = new MockAgent();
    agent.disableNetConnect();
    chaptarr = fakeRadarr(agent, CHAPTARR);
    bookorbit = fakeRadarr(agent, BOOKORBIT);
    app = buildApp({
      database,
      dataDir: UNUSED_DATA_DIR,
      dispatcher: agent,
      now: () => now,
      watchSyncIntervalMs: 0,
      ...noDns,
    });
    await createUser(database, { email: EMAIL, password: PASSWORD });
    applyServicePatch(database.db, 'chaptarr', { url: CHAPTARR, apiKey: 'chaptarr-key' });
    applyServicePatch(database.db, 'bookorbit', { url: BOOKORBIT, apiKey: 'bok_read' });
    chaptarr.on('GET', '/api/v1/book/12', {
      id: 12,
      authorId: 1,
      title: 'Les Marées de septembre',
      mediaType: 'audiobook',
      audibleASIN: 'B0COTES101',
    });
    chaptarr.on('GET', '/api/v1/book/21', {
      id: 21,
      authorId: 2,
      title: 'Orbite basse',
      mediaType: 'ebook',
    });
    chaptarr.on('GET', '/api/v1/author/1', { id: 1, authorName: 'Adèle Marronnier' });
    chaptarr.on('GET', '/api/v1/author/2', { id: 2, authorName: 'Bastien Ardoise' });
    bookorbit.on('POST', '/api/v1/books/query', {
      items: [
        card(100, { title: 'Les Marées de septembre (abrégé)', authors: ['Autre'] }),
        card(101),
        card(102, {
          title: 'Orbite basse : roman',
          authors: ['Bastien Ardoise'],
          files: [{ id: 1020, format: 'epub', role: 'primary' }],
          readingProgress: null,
          readStatus: { status: 'read' },
        }),
      ],
      total: 3,
      page: 0,
      size: 10,
    });
    bookorbit.on('GET', '/api/v1/books/100', { id: 100, providerIds: { audible: null } });
    bookorbit.on('GET', '/api/v1/books/101', {
      id: 101,
      folderPath: '/books/audio/101',
      providerIds: { audible: 'B0COTES101' },
    });
    browser = new TestBrowser(() => app);
    const login = await browser.login({ email: EMAIL, password: PASSWORD });
    if (login.statusCode !== 200) throw new Error(`connexion refusée (${login.statusCode})`);
  });

  afterEach(async () => {
    await app.close();
    await agent.close();
  });

  it('ASIN lu sur les fiches des livres audio candidats ; recherche par titre', async () => {
    expect(await match()).toEqual({
      id: 101,
      title: 'Les Marées de septembre',
      kind: 'audiobook',
      progress: 64,
      readStatus: 'reading',
      method: 'asin',
    });
    expect(bookorbit.callsTo('POST', '/api/v1/books/query')[0]?.body).toMatchObject({
      q: 'Les Marées de septembre',
      pagination: { page: 0, size: 10 },
    });
    expect(bookorbit.callsTo('GET', '/api/v1/books/101')).toHaveLength(1);
    expect(bookorbit.callsTo('GET', '/api/v1/books/102')).toHaveLength(0);
  });

  it('sans ASIN : titre et auteur, aucune fiche lue', async () => {
    expect(await match(21)).toMatchObject({ id: 102, method: 'title', readStatus: 'read' });
    expect(bookorbit.calls.filter((call) => call.method === 'GET')).toHaveLength(0);
  });

  it('absent de BookOrbit : `null`, gardé dix minutes comme un résultat trouvé', async () => {
    bookorbit.on('POST', '/api/v1/books/query', { items: [], total: 0 });
    expect(await match()).toBeNull();
    expect(await match()).toBeNull();
    expect(bookorbit.callsTo('POST', '/api/v1/books/query')).toHaveLength(1);
    now += MATCH_TTL_MS;
    await match();
    expect(bookorbit.callsTo('POST', '/api/v1/books/query')).toHaveLength(2);
  });

  it('BookOrbit en panne : erreur, jamais gardée', async () => {
    bookorbit.on('POST', '/api/v1/books/query', { message: 'boom' }, 500);
    expect((await browser.get(url())).statusCode).toBe(502);
    bookorbit.on('POST', '/api/v1/books/query', { items: [card(101)], total: 1 });
    expect(await match()).toMatchObject({ id: 101 });
  });

  it('livre inconnu de Chaptarr : 404', async () => {
    expect((await browser.get(url(99))).statusCode).toBe(404);
  });

  it('BookOrbit non configuré : 409 sans appel', async () => {
    applyServicePatch(database.db, 'bookorbit', { url: '', apiKey: '' });
    const response = await browser.get(url());
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ code: 'SERVICE_NOT_CONFIGURED', service: 'bookorbit' });
    expect(bookorbit.calls).toHaveLength(0);
  });

  it('lecture de Chaptarr et de BookOrbit exigée', async () => {
    demoteUser(database, EMAIL, { chaptarr: 'read', bookorbit: 'read' });
    expect((await browser.get(url())).statusCode).toBe(200);
    demoteUser(database, EMAIL, { chaptarr: 'read' });
    expect((await browser.get(url())).statusCode).toBe(403);
    demoteUser(database, EMAIL, { bookorbit: 'read' });
    expect((await browser.get(url())).statusCode).toBe(403);
  });
});
