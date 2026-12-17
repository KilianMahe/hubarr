// SPDX-License-Identifier: AGPL-3.0-or-later
// Ajout en deux étapes et modification en masse des suivis Audible (#544) :
// tomes suivis à l'ajout (tous, à venir seulement, aucun) et suivi des
// nouveaux tomes, puis `POST /api/audible/suivi` sur plusieurs suivis.

import { CSRF_HEADER, audibleFollowsResponseSchema } from '@hubarr/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { addMonitored } from '../../../src/modules/audible/sync';
import { TestBrowser, createUser, grantPermissions } from '../../helpers';
import { SERIES, audibleEnv, product, type Env } from './audible-env';

const TODAY = '2026-11-22';

describe('suivi d’un tome à l’ajout', () => {
  it('tous, à venir seulement (date inconnue comprise), aucun', () => {
    expect(addMonitored('all', '2020-01-01', TODAY)).toBe(true);
    expect(addMonitored('upcoming', '2020-01-01', TODAY)).toBe(false);
    expect(addMonitored('upcoming', TODAY, TODAY)).toBe(false);
    expect(addMonitored('upcoming', '2027-01-01', TODAY)).toBe(true);
    expect(addMonitored('upcoming', null, TODAY)).toBe(true);
    expect(addMonitored('none', '2027-01-01', TODAY)).toBe(false);
  });
});

describe('ajout et modification en masse', () => {
  let env: Env;

  const list = async (browser: TestBrowser = env.browser) =>
    audibleFollowsResponseSchema.parse((await browser.get('/api/audible')).json());
  const monitoredBooks = (data: Awaited<ReturnType<typeof list>>, kind: string) =>
    Object.fromEntries(
      (data.follows.find((item) => item.kind === kind)?.books ?? []).map((book) => [
        book.asin,
        book.monitored,
      ]),
    );

  beforeEach(async () => {
    env = await audibleEnv();
  });
  afterEach(async () => {
    await env.close();
  });

  it('sans choix : tous les tomes suivis, nouveaux tomes suivis', async () => {
    await env.browser.post('/api/audible/add', { kind: 'series', asin: SERIES, market: 'fr' });
    const data = await list();
    expect(data.follows[0]).toMatchObject({ monitored: true, monitorNew: true });
    expect(monitoredBooks(data, 'series')).toEqual({ B0PHARE101: true, B0PHARE103: true });
  });

  it('à venir seulement, sans les nouveaux tomes', async () => {
    const response = await env.browser.post('/api/audible/add', {
      kind: 'series',
      asin: SERIES,
      market: 'fr',
      monitor: 'upcoming',
      monitorNew: false,
    });
    expect(response.statusCode).toBe(200);
    const data = audibleFollowsResponseSchema.parse(response.json());
    expect(data.follows[0]).toMatchObject({ monitored: true, monitorNew: false });
    expect(monitoredBooks(data, 'series')).toEqual({ B0PHARE101: false, B0PHARE103: true });
  });

  it('aucun tome : suivi actif, tomes non suivis', async () => {
    await env.browser.post('/api/audible/add', {
      kind: 'series',
      asin: SERIES,
      market: 'fr',
      monitor: 'none',
    });
    const data = await list();
    expect(data.follows[0]).toMatchObject({ monitored: true, monitorNew: true });
    expect(monitoredBooks(data, 'series')).toEqual({ B0PHARE101: false, B0PHARE103: false });
    expect(
      (
        await env.browser.post('/api/audible/add', {
          kind: 'book',
          asin: 'B0PHARE101',
          market: 'fr',
          monitor: 'some',
        })
      ).statusCode,
    ).toBe(400);
  });

  it('modification en masse : seuls les champs donnés, seulement les suivis du compte', async () => {
    env.up.on('GET /fr/1.0/catalog/products/B0AUTRE001', {
      body: { product: product('B0AUTRE001', 'Hors série', { release_date: '2024-03-01' }) },
    });
    await env.browser.post('/api/audible/add', { kind: 'series', asin: SERIES, market: 'fr' });
    await env.browser.post('/api/audible/add', { kind: 'book', asin: 'B0AUTRE001', market: 'fr' });
    const ids = (await list()).follows.map((item) => item.id);
    expect(ids).toHaveLength(2);

    let response = await env.browser.post('/api/audible/suivi', { ids, monitored: false });
    expect(response.statusCode).toBe(200);
    let data = audibleFollowsResponseSchema.parse(response.json());
    expect(data.follows.map((item) => [item.monitored, item.monitorNew])).toEqual([
      [false, true],
      [false, true],
    ]);
    // Le suivi des tomes est gardé.
    expect(data.follows.every((item) => item.books.every((book) => book.monitored))).toBe(true);

    response = await env.browser.post('/api/audible/suivi', {
      ids: [ids[0]],
      monitored: true,
      monitorNew: false,
    });
    data = audibleFollowsResponseSchema.parse(response.json());
    expect(data.follows.find((item) => item.id === ids[0])).toMatchObject({
      monitored: true,
      monitorNew: false,
    });
    expect(data.follows.find((item) => item.id === ids[1])).toMatchObject({
      monitored: false,
      monitorNew: true,
    });

    // Corps invalide : 400.
    expect((await env.browser.post('/api/audible/suivi', { ids })).statusCode).toBe(400);
    expect(
      (await env.browser.post('/api/audible/suivi', { ids: [], monitored: true })).statusCode,
    ).toBe(400);
    // Sans jeton CSRF : 403.
    expect(
      (
        await env.browser.post(
          '/api/audible/suivi',
          { ids, monitored: true },
          { [CSRF_HEADER]: 'faux' },
        )
      ).statusCode,
    ).toBe(403);

    // Autre compte : ses identifiants ne touchent pas les suivis du premier.
    const other = await createUser(env.database, {
      email: 'o@test',
      password: 'password-123',
      role: 'user',
    });
    grantPermissions(env.database, other, { audible: 'read' });
    const otherBrowser = new TestBrowser(() => env.app);
    await otherBrowser.login({ email: 'o@test', password: 'password-123' });
    response = await otherBrowser.post('/api/audible/suivi', { ids, monitored: true });
    expect(response.statusCode).toBe(200);
    expect(audibleFollowsResponseSchema.parse(response.json()).follows).toEqual([]);
    expect((await list()).follows.find((item) => item.id === ids[1])?.monitored).toBe(false);
  });
});
