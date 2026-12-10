// SPDX-License-Identifier: AGPL-3.0-or-later
// Accueil en widgets (lot 9) : disposition enregistrée par compte, corrigée à
// l'enregistrement, réinitialisable ; sans disposition propre, celle par
// défaut (sections choisies par l'admin). Les widgets d'admin sont retirés de
// la disposition d'un compte `user` (ticket #396).

import type { DashboardPage, HomeLayout } from '@hubarr/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { userHomeLayouts } from '../../../src/db/schema';
import { createUser, TestBrowser } from '../../helpers';
import { mediaEnv, type MediaEnv } from '../media-env';

let env: MediaEnv | undefined;
afterEach(async () => {
  await env?.close();
  env = undefined;
});

const page = async (browser: TestBrowser) =>
  (await browser.get('/api/tableau-de-bord')).json<DashboardPage>().home;

const layout = (widgets: HomeLayout['widgets']): HomeLayout => ({ version: 2, widgets });

describe('disposition de l’accueil', () => {
  it('enregistrée pour le seul compte connecté, puis réinitialisée', async () => {
    env = await mediaEnv({ role: 'user' });
    await createUser(env.database, {
      email: 'autre@example.com',
      password: 'motdepasse2',
      role: 'user',
    });
    const { app } = env;
    const other = new TestBrowser(() => app);
    await other.login({ email: 'autre@example.com', password: 'motdepasse2' });

    const mine = layout([
      { id: 'queue', w: 12, h: 2, m: 's' },
      { id: 'stats', w: 6, h: 2, m: 'l' },
    ]);
    const saved = await env.browser.post('/api/tableau-de-bord/disposition', mine);
    expect(saved.statusCode).toBe(200);
    expect(await page(env.browser)).toMatchObject({ layout: mine, custom: true });

    // L'autre compte garde la disposition par défaut.
    const theirs = await page(other);
    expect(theirs.custom).toBe(false);
    expect(theirs.layout).toEqual(theirs.default);

    const reset = await env.browser.post('/api/tableau-de-bord/disposition/reinitialiser');
    expect(reset.statusCode).toBe(200);
    const after = await page(env.browser);
    expect(after.custom).toBe(false);
    expect(after.layout).toEqual(after.default);
  });

  it('widgets en double ignorés, tailles ramenées dans les bornes du widget', async () => {
    env = await mediaEnv({ role: 'user' });
    await env.browser.post(
      '/api/tableau-de-bord/disposition',
      layout([
        { id: 'stats', w: 1, h: 6, m: 'm' },
        { id: 'stats', w: 12, h: 2, m: 'm' },
        { id: 'disks', w: 3, h: 3, m: 'l' },
      ]),
    );
    expect((await page(env.browser)).layout.widgets).toEqual([
      { id: 'stats', w: 6, h: 2, m: 'm' },
      { id: 'disks', w: 3, h: 3, m: 'l' },
    ]);
  });

  it('widget inconnu, version inconnue ou requête anonyme refusés', async () => {
    env = await mediaEnv({ role: 'user' });
    const unknown = await env.browser.post('/api/tableau-de-bord/disposition', {
      version: 2,
      widgets: [{ id: 'nope', w: 6, h: 4, m: 'l' }],
    });
    expect(unknown.statusCode).toBe(400);
    // L'ancienne version n'est plus acceptée à l'enregistrement (seulement relue).
    const v1 = await env.browser.post('/api/tableau-de-bord/disposition', {
      version: 1,
      widgets: [{ id: 'queue', w: 6, h: 4 }],
    });
    expect(v1.statusCode).toBe(400);
    const version = await env.browser.post('/api/tableau-de-bord/disposition', {
      version: 3,
      widgets: [],
    });
    expect(version.statusCode).toBe(400);

    const { app } = env;
    const anonymous = new TestBrowser(() => app);
    await anonymous.fetchCsrf();
    const denied = await anonymous.post('/api/tableau-de-bord/disposition', layout([]));
    expect(denied.statusCode).toBe(401);
  });

  it('disposition illisible en base : disposition par défaut', async () => {
    env = await mediaEnv({ role: 'user' });
    const [user] = env.database.db.select().from(userHomeLayouts).all();
    expect(user).toBeUndefined();
    await env.browser.post('/api/tableau-de-bord/disposition', layout([]));
    env.database.db
      .update(userHomeLayouts)
      .set({ layout: { version: 99 } })
      .run();
    const home = await page(env.browser);
    expect(home.custom).toBe(false);
    expect(home.layout).toEqual(home.default);
  });

  it('disposition de la version 1 en base : convertie à la lecture, réécrite en version 2', async () => {
    env = await mediaEnv({ role: 'user' });
    await env.browser.post('/api/tableau-de-bord/disposition', layout([]));
    env.database.db
      .update(userHomeLayouts)
      .set({
        layout: {
          version: 1,
          widgets: [
            { id: 'attention', w: 6, h: 8 },
            { id: 'recent', w: 12, h: 6 },
          ],
        },
      })
      .run();
    const converted = layout([
      { id: 'attention', w: 6, h: 2, m: 'l' },
      { id: 'recent', w: 12, h: 2, m: 'm' },
    ]);
    expect(await page(env.browser)).toMatchObject({ custom: true, layout: converted });

    await env.browser.post('/api/tableau-de-bord/disposition', converted);
    const [row] = env.database.db.select().from(userHomeLayouts).all();
    expect(row?.layout).toEqual(converted);
  });

  it('une disposition vide est une disposition propre (tous les widgets retirés)', async () => {
    env = await mediaEnv({ role: 'user' });
    await env.browser.post('/api/tableau-de-bord/disposition', layout([]));
    expect(await page(env.browser)).toMatchObject({ custom: true, layout: layout([]) });
  });

  it('widgets d’admin retirés de la disposition d’un compte user (enregistrement et lecture)', async () => {
    env = await mediaEnv({ role: 'user' });
    const mixed = layout([
      { id: 'updates', w: 4, h: 2, m: 'l' },
      { id: 'queue', w: 6, h: 2, m: 's' },
      { id: 'server_load', w: 6, h: 2, m: 's' },
      { id: 'notifications', w: 6, h: 2, m: 'l' },
    ]);
    const onlyQueue = layout([{ id: 'queue', w: 6, h: 2, m: 's' }]);
    expect((await env.browser.post('/api/tableau-de-bord/disposition', mixed)).statusCode).toBe(
      200,
    );
    const [row] = env.database.db.select().from(userHomeLayouts).all();
    expect(row?.layout).toEqual(onlyQueue);

    // Disposition écrite en base avant la règle (ou quand le compte était admin).
    env.database.db.update(userHomeLayouts).set({ layout: mixed }).run();
    expect(await page(env.browser)).toMatchObject({ custom: true, layout: onlyQueue });
  });

  it('un admin garde ses widgets d’admin', async () => {
    env = await mediaEnv({ role: 'admin' });
    const mine = layout([
      { id: 'updates', w: 4, h: 2, m: 'l' },
      { id: 'indexer_stats', w: 6, h: 2, m: 's' },
    ]);
    await env.browser.post('/api/tableau-de-bord/disposition', mine);
    expect(await page(env.browser)).toMatchObject({ custom: true, layout: mine });
  });
});
