// SPDX-License-Identifier: AGPL-3.0-or-later
// Suivi par tome des suivis Audible (#533) : règles du relevé (nouveaux tomes
// suivis selon l'option du suivi), présence des tomes dans BookOrbit (index,
// ASIN puis titre et auteur), routes `POST /api/audible/:id/suivi` et
// `POST /api/audible/:id/livres/suivi`, statut de chaque tome.

import { CSRF_HEADER, audibleFollowsResponseSchema, type AudibleFollow } from '@hubarr/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PresenceIndex } from '../../../src/modules/audible/bookorbit-presence';
import { applyServicePatch } from '../../../src/modules/services/config';
import { planSync, type KnownBook } from '../../../src/modules/audible/sync';
import { TestBrowser, createUser, grantPermissions } from '../../helpers';
import { fakeUpstream, type FakeUpstream } from '../torrents/torrent-env';
import { SERIES, audibleEnv, product, type Env } from './audible-env';

const TODAY = '2026-11-22';
const fetched = (asin: string, sequence: string, releaseDate: string) => ({
  asin,
  title: `Tome ${sequence}`,
  subtitle: null,
  sequence,
  releaseDate,
  image: null,
  authors: 'Autrice',
});

describe('règles du relevé : suivi des tomes', () => {
  it('un nouveau tome suit l’option du suivi, un tome connu garde son suivi', () => {
    const known: KnownBook[] = [
      { ...fetched('B01', '1', '2020-01-01'), releasedNotified: true, monitored: false },
    ];
    const next = [fetched('B01', '1', '2020-01-01'), fetched('B02', '2', '2027-01-01')];
    expect(
      planSync(known, next, TODAY, false, false).upserts.map((b) => [b.asin, b.monitored]),
    ).toEqual([
      ['B01', false],
      ['B02', false],
    ]);
    expect(
      planSync(known, next, TODAY, false, true).upserts.map((b) => [b.asin, b.monitored]),
    ).toEqual([
      ['B01', false],
      ['B02', true],
    ]);
    // Premier relevé : tous les tomes suivis par défaut.
    expect(planSync([], next, TODAY, true).upserts.every((b) => b.monitored)).toBe(true);
  });
});

describe('présence dans BookOrbit', () => {
  const index = new PresenceIndex([
    { id: 1, title: 'La Lanterne : roman', authors: ['Kerbrat, Maëlle'] },
    { id: 2, title: 'Autre titre', authors: ['Quelqu’un'], asin: 'b0phare103' },
    { id: 3, title: 'Le Dernier Gardien', authors: ['Autre Auteur'], asin: null },
  ]);

  it('ASIN d’abord, puis titre et un auteur commun', () => {
    expect(index.match({ asin: 'B0PHARE103', title: 'Le Dernier Gardien', authors: 'X' })).toBe(2);
    expect(
      index.match({ asin: 'B0PHARE101', title: 'La Lanterne', authors: 'Maëlle Kerbrat, Y' }),
    ).toBe(1);
  });

  it('série et numéro : titres irréguliers d’Audible (sans numéro, sans article, tiret)', () => {
    const primal = new PresenceIndex([
      {
        id: 10,
        title: 'Primal Hunter 1',
        authors: ['Zogarth'],
        series: 'Primal Hunter',
        seriesIndex: '1',
      },
      {
        id: 11,
        title: 'The Primal Hunter, Book 4',
        authors: ['Zogarth'],
        series: 'The Primal Hunter',
        seriesIndex: '4.0',
      },
      // Même série et numéro d'un autre auteur : écarté.
      { id: 12, title: 'X', authors: ['Autre'], series: 'The Primal Hunter', seriesIndex: '5' },
      // Hors série : reconnu par le titre, sans le sous-titre après le tiret.
      { id: 13, title: 'The Primal Hunter 7', authors: ['Zogarth'], series: null },
    ]);
    const tome = (asin: string, title: string, sequence: string) => ({
      asin,
      title,
      authors: 'Zogarth',
      series: { name: 'The Primal Hunter', sequence },
    });
    expect(primal.match(tome('B09MWP4277', 'The Primal Hunter', '1'))).toBe(10);
    expect(primal.match(tome('B0BK9W82PQ', 'Primal Hunter 4', '4'))).toBe(11);
    expect(primal.match(tome('B0C34GCYVT', 'The Primal Hunter 5', '5'))).toBeNull();
    expect(primal.match(tome('B0CLNJQQD7', 'The Primal Hunter 7 - A LitRPG Adventure', '7'))).toBe(
      13,
    );
    // Livre suivi seul : pas de règle de série.
    expect(
      primal.match({ asin: 'B09MWP4277', title: 'The Primal Hunter', authors: 'Zogarth' }),
    ).toBeNull();
  });

  it('un livre de BookOrbit ne marque qu’un seul tome, le mieux reconnu', () => {
    const tome = (asin: string, title: string, sequence: string) => ({
      asin,
      title,
      authors: 'Ernest Cline',
      series: { name: 'Ready Player One', sequence },
    });
    const tomes = [
      tome('B005FRGT44', 'Ready Player One', '1'),
      tome('0593396960', 'Ready Player Two', '2'),
    ];
    // Tome 1 seul dans BookOrbit, mal numéroté : son titre l’emporte sur la série.
    const misnumbered = new PresenceIndex([
      {
        id: 20,
        title: 'Ready Player One',
        authors: ['Ernest Cline'],
        series: 'Ready Player One',
        seriesIndex: '2',
      },
    ]);
    expect(misnumbered.matchAll(tomes)).toEqual([20, null]);
    // Même livre reconnu par l’ASIN : l’ASIN l’emporte.
    const byAsin = new PresenceIndex([
      { id: 21, title: 'Ready Player One', authors: ['Ernest Cline'], asin: 'b005frgt44' },
    ]);
    expect(byAsin.matchAll(tomes)).toEqual([21, null]);
    // Les deux tomes présents : chacun le sien.
    const both = new PresenceIndex([
      { id: 22, title: 'Ready Player One', authors: ['Ernest Cline'] },
      { id: 23, title: 'Ready Player Two', authors: ['Ernest Cline'] },
    ]);
    expect(both.matchAll(tomes)).toEqual([22, 23]);
  });

  it('livre pris par erreur rendu à son tome quand un autre reconnaît le premier (#582)', () => {
    const tome = (asin: string, title: string, sequence: string) => ({
      asin,
      title,
      authors: 'Shirtaloon',
      series: { name: 'He Who Fights with Monsters', sequence },
    });
    // Titré « 6 » mais numéroté 9 ; le vrai tome 6, lui, n'a que la série.
    const index = new PresenceIndex([
      {
        id: 40,
        title: 'He Who Fights with Monsters 6: A LitRPG Adventure',
        authors: ['Shirtaloon, Travis Deverell'],
        series: 'He Who Fights with Monsters',
        seriesIndex: '9',
      },
      {
        id: 41,
        title: 'He Who Fights With Monsters, Book 6',
        authors: ['Shirtaloon, Travis Deverell'],
        series: 'He Who Fights with Monsters',
        seriesIndex: '6',
      },
    ]);
    expect(
      index.matchAll([
        tome('B0A', 'He Who Fights with Monsters 6', '6'),
        tome('B0B', 'He Who Fights with Monsters 9', '9'),
      ]),
    ).toEqual([41, 40]);
  });

  it('auteurs regroupés dans un seul nom par BookOrbit : reconnus par la série', () => {
    const grouped = new PresenceIndex([
      {
        id: 30,
        title: 'Mother of Learning Arc 1',
        authors: ['nobody103 & Domagoj Kurmaic'],
        series: 'Mother of Learning',
        seriesIndex: '1',
      },
      {
        id: 31,
        title: 'He Who Fights With Monsters, Book 2',
        authors: ['Shirtaloon, Travis Deverell'],
        series: 'He Who Fights with Monsters',
        seriesIndex: '2',
      },
    ]);
    expect(
      grouped.match({
        asin: 'B09MXJQG1Z',
        title: 'Mother of Learning Arc 1',
        authors: 'Domagoj Kurmaić',
        series: { name: 'Mother of Learning', sequence: '1' },
      }),
    ).toBe(30);
    expect(
      grouped.match({
        asin: '1774249162',
        title: 'He Who Fights with Monsters 2',
        authors: 'Shirtaloon .',
        series: { name: 'He Who Fights with Monsters', sequence: '2' },
      }),
    ).toBe(31);
  });

  it('même titre d’un autre auteur, ou sans auteur : absent', () => {
    expect(
      index.match({ asin: 'B0PHARE199', title: 'Le Dernier Gardien', authors: 'Maëlle Kerbrat' }),
    ).toBeNull();
    expect(index.match({ asin: 'B0PHARE101', title: 'La Lanterne', authors: '' })).toBeNull();
  });
});

const BOOKORBIT = 'http://bookorbit.test';
const card = (id: number, title: string, authors: string[]) => ({
  id,
  libraryId: 1,
  status: 'present',
  title,
  authors,
  files: [{ id: id * 10, format: 'm4b', role: 'primary', sizeBytes: 1000 }],
  readingProgress: null,
  readStatus: null,
  addedAt: '2026-12-13T08:00:00.000Z',
  coverVersion: '',
  hasCover: false,
});

describe('routes du suivi par tome', () => {
  let env: Env;
  let follow: AudibleFollow;

  const list = async (browser: TestBrowser = env.browser) =>
    audibleFollowsResponseSchema.parse((await browser.get('/api/audible')).json());
  const statuses = (item: AudibleFollow | undefined) =>
    Object.fromEntries((item?.books ?? []).map((book) => [book.asin, book.status]));

  beforeEach(async () => {
    env = await audibleEnv();
    await env.browser.post('/api/audible/add', { kind: 'series', asin: SERIES, market: 'fr' });
    const first = (await list()).follows[0];
    if (first === undefined) throw new Error('suivi absent');
    follow = first;
  });
  afterEach(async () => {
    await env.close();
  });

  it('suivi ajouté : suivi actif, nouveaux tomes suivis, statuts manquant et à venir', () => {
    expect(follow).toMatchObject({ monitored: true, monitorNew: true });
    expect(follow.books.map((book) => book.monitored)).toEqual([true, true]);
    expect(statuses(follow)).toEqual({ B0PHARE101: 'missing', B0PHARE103: 'upcoming' });
    // BookOrbit non configuré : pas de correspondance, ni d'index.
    expect(follow.books[0]?.bookorbitId).toBeUndefined();
  });

  it('tome et plage de tomes : suivi retiré puis rendu', async () => {
    const path = `/api/audible/${String(follow.id)}/livres/suivi`;
    let response = await env.browser.post(path, { asins: ['B0PHARE101'], monitored: false });
    expect(response.statusCode).toBe(200);
    let updated = audibleFollowsResponseSchema.parse(response.json()).follows[0];
    expect(updated?.books.map((book) => [book.asin, book.monitored])).toEqual([
      ['B0PHARE101', false],
      ['B0PHARE103', true],
    ]);
    expect(statuses(updated)).toEqual({ B0PHARE101: 'unmonitored', B0PHARE103: 'upcoming' });

    // Plage (Maj+clic) : un ASIN inconnu du suivi est ignoré.
    response = await env.browser.post(path, {
      asins: ['B0PHARE101', 'B0PHARE103', 'B0AUTRE001'],
      monitored: true,
    });
    updated = audibleFollowsResponseSchema.parse(response.json()).follows[0];
    expect(updated?.books.every((book) => book.monitored === true)).toBe(true);

    // Corps invalide : 400.
    expect((await env.browser.post(path, { asins: [], monitored: true })).statusCode).toBe(400);
    expect((await env.browser.post(path, { asins: ['nope'], monitored: true })).statusCode).toBe(
      400,
    );
  });

  it('suivi inactif : tous les tomes non suivis, leur propre suivi gardé', async () => {
    const path = `/api/audible/${String(follow.id)}/suivi`;
    const response = await env.browser.post(path, { monitored: false });
    expect(response.statusCode).toBe(200);
    const updated = audibleFollowsResponseSchema.parse(response.json()).follows[0];
    expect(updated).toMatchObject({ monitored: false, monitorNew: true });
    expect(updated?.books.every((book) => book.monitored === true)).toBe(true);
    expect(statuses(updated)).toEqual({ B0PHARE101: 'unmonitored', B0PHARE103: 'unmonitored' });
    // Aucun champ : 400.
    expect((await env.browser.post(path, {})).statusCode).toBe(400);
  });

  it('nouveaux tomes non suivis : le tome découvert par le relevé reste non suivi', async () => {
    await env.browser.post(`/api/audible/${String(follow.id)}/suivi`, { monitorNew: false });
    env.tomes.push(product('B0PHARE104', 'La Relève', { release_date: '2026-11-01' }));
    const checked = audibleFollowsResponseSchema.parse(
      (await env.browser.post(`/api/audible/${String(follow.id)}/check`)).json(),
    ).follows[0];
    expect(checked?.books.find((book) => book.asin === 'B0PHARE104')).toMatchObject({
      monitored: false,
      status: 'unmonitored',
    });
    expect(checked?.books.find((book) => book.asin === 'B0PHARE101')?.monitored).toBe(true);
  });

  it('suivi d’un autre compte : 404 ; sans jeton CSRF ou anonyme : 403', async () => {
    const other = await createUser(env.database, {
      email: 'o@test',
      password: 'password-123',
      role: 'user',
    });
    grantPermissions(env.database, other, { audible: 'read' });
    const otherBrowser = new TestBrowser(() => env.app);
    await otherBrowser.login({ email: 'o@test', password: 'password-123' });
    expect(
      (await otherBrowser.post(`/api/audible/${String(follow.id)}/suivi`, { monitored: false }))
        .statusCode,
    ).toBe(404);
    expect(
      (
        await otherBrowser.post(`/api/audible/${String(follow.id)}/livres/suivi`, {
          asins: ['B0PHARE101'],
          monitored: false,
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await env.browser.post(
          `/api/audible/${String(follow.id)}/suivi`,
          { monitored: false },
          { [CSRF_HEADER]: 'faux' },
        )
      ).statusCode,
    ).toBe(403);
    // Anonyme : sans session ni jeton, refusé (le CSRF passe avant la session).
    const anonymous = new TestBrowser(() => env.app);
    expect(
      (await anonymous.post(`/api/audible/${String(follow.id)}/suivi`, { monitored: false }))
        .statusCode,
    ).toBe(403);
  });

  describe('avec BookOrbit', () => {
    let bookorbit: FakeUpstream;

    beforeEach(() => {
      bookorbit = fakeUpstream(env.agent, BOOKORBIT);
      applyServicePatch(env.database.db, 'bookorbit', { url: BOOKORBIT, apiKey: 'bok_read' });
      bookorbit.on('POST /api/v1/books/query', {
        body: {
          items: [
            card(7, 'Autre chose', ['Quelqu’un']),
            card(8, 'Le Dernier Gardien', ['Maëlle Kerbrat']),
          ],
          total: 2,
        },
      });
      bookorbit.on('GET /api/v1/books/7', {
        body: { id: 7, providerIds: { audible: 'B0PHARE101' } },
      });
      bookorbit.on('GET /api/v1/books/8', { body: { id: 8, providerIds: {} } });
    });

    it('présent par ASIN ou par titre et auteur ; index gardé entre deux lectures', async () => {
      const data = await list();
      expect(data.bookorbit).toBe(true);
      const item = data.follows[0];
      expect(item?.books.map((book) => [book.asin, book.bookorbitId, book.status])).toEqual([
        ['B0PHARE101', 7, 'present'],
        ['B0PHARE103', 8, 'present'],
      ]);
      // Filtre : livres audio présents ; fiches lues pour l'ASIN.
      const query = bookorbit.callsTo('POST /api/v1/books/query')[0]?.body;
      expect(JSON.stringify(query)).toContain('fileAvailability');
      expect(bookorbit.callsTo('GET /api/v1/books/7')).toHaveLength(1);

      await list();
      expect(bookorbit.callsTo('POST /api/v1/books/query')).toHaveLength(1);
      // « Vérifier » relit la bibliothèque ; les fiches déjà lues ne le sont plus.
      await env.browser.post(`/api/audible/${String(follow.id)}/check`);
      expect(bookorbit.callsTo('POST /api/v1/books/query')).toHaveLength(2);
      expect(bookorbit.callsTo('GET /api/v1/books/7')).toHaveLength(1);
    });

    it('un tome présent reste présent quand il n’est plus suivi', async () => {
      const response = await env.browser.post(`/api/audible/${String(follow.id)}/suivi`, {
        monitored: false,
      });
      expect(statuses(audibleFollowsResponseSchema.parse(response.json()).follows[0])).toEqual({
        B0PHARE101: 'present',
        B0PHARE103: 'present',
      });
    });

    it('sans droit de lecture sur BookOrbit : ni index, ni correspondance', async () => {
      const other = await createUser(env.database, {
        email: 'o@test',
        password: 'password-123',
        role: 'user',
      });
      grantPermissions(env.database, other, { audible: 'read' });
      const otherBrowser = new TestBrowser(() => env.app);
      await otherBrowser.login({ email: 'o@test', password: 'password-123' });
      await otherBrowser.post('/api/audible/add', { kind: 'series', asin: SERIES, market: 'fr' });
      const data = await list(otherBrowser);
      expect(data.bookorbit).toBe(false);
      expect(data.follows[0]?.books[0]?.bookorbitId).toBeUndefined();
      expect(bookorbit.callsTo('POST /api/v1/books/query')).toHaveLength(0);
    });

    it('BookOrbit injoignable : présence inconnue, page servie', async () => {
      bookorbit.on('POST /api/v1/books/query', { status: 500, text: 'boom' });
      const response = await env.browser.get('/api/audible');
      expect(response.statusCode).toBe(200);
      const data = audibleFollowsResponseSchema.parse(response.json());
      expect(data.bookorbit).toBe(false);
      expect(statuses(data.follows[0])).toEqual({
        B0PHARE101: 'missing',
        B0PHARE103: 'upcoming',
      });
    });
  });
});
