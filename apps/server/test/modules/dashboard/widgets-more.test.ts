// SPDX-License-Identifier: AGPL-3.0-or-later
// Widgets du lot 9.3 : débit en direct et VPN Gluetun (services lisibles par
// le compte), dernières notifications (admins), raccourcis enregistrés par
// compte.

import type { DashboardNotifications, DashboardThroughput, HomeShortcuts } from '@hubarr/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { notificationLog, userHomeShortcuts } from '../../../src/db/schema';
import { applyServicePatch } from '../../../src/modules/services/config';
import { createUser, TestBrowser } from '../../helpers';
import { fakeUpstream } from '../torrents/torrent-env';
import { mediaEnv, type MediaEnv } from '../media-env';

const QBIT = 'http://qbit.test:8080';
const SAB = 'http://sab.test:8080';
const GLUETUN = 'http://gluetun.test:8000';

let env: MediaEnv | undefined;
afterEach(async () => {
  await env?.close();
  env = undefined;
});

describe('débit en direct', () => {
  it('débits par client, client injoignable signalé, état du VPN', async () => {
    env = await mediaEnv();
    applyServicePatch(env.database.db, 'qbittorrent', { url: QBIT, user: 'u', password: 'p' });
    applyServicePatch(env.database.db, 'sabnzbd', { url: SAB, apiKey: 'sab' });
    applyServicePatch(env.database.db, 'gluetun', { url: GLUETUN, apiKey: 'g' });
    const qbit = fakeUpstream(env.agent, QBIT);
    qbit.on('POST /api/v2/auth/login', {
      text: 'Ok.',
      headers: { 'set-cookie': 'SID=s; HttpOnly' },
    });
    qbit.on('GET /api/v2/torrents/info', {
      body: [
        { hash: 'a'.repeat(40), name: 'A', state: 'downloading', dlspeed: 3000, upspeed: 100 },
        { hash: 'b'.repeat(40), name: 'B', state: 'uploading', dlspeed: 0, upspeed: 400 },
      ],
    });
    fakeUpstream(env.agent, SAB).on('GET /api', { status: 500 });
    const gluetun = fakeUpstream(env.agent, GLUETUN);
    gluetun.on('GET /v1/publicip/ip', {
      body: { public_ip: '203.0.113.7', country: 'Netherlands', city: 'Amsterdam' },
    });
    gluetun.on('GET /v1/vpn/status', { body: { status: 'running' } });
    gluetun.on('GET /v1/portforward', { body: { port: 51413 } });

    const body = (
      await env.browser.get('/api/tableau-de-bord/widget/throughput')
    ).json<DashboardThroughput>();
    expect(body.clients).toEqual([
      { id: 'qbittorrent', ok: true, down: 3000, up: 500, active: 1 },
      { id: 'sabnzbd', ok: false, down: 0, up: 0, active: 0 },
    ]);
    expect(body.vpn).toEqual({
      ok: true,
      status: 'running',
      publicIp: '203.0.113.7',
      country: 'Netherlands',
      city: 'Amsterdam',
      forwardedPort: 51413,
    });
  });

  it('compte sans droit sur les clients ni sur Gluetun : rien', async () => {
    env = await mediaEnv({ role: 'user' });
    applyServicePatch(env.database.db, 'qbittorrent', { url: QBIT, user: 'u', password: 'p' });
    applyServicePatch(env.database.db, 'gluetun', { url: GLUETUN, apiKey: 'g' });
    const body = (
      await env.browser.get('/api/tableau-de-bord/widget/throughput')
    ).json<DashboardThroughput>();
    expect(body).toEqual({ clients: [], vpn: null });
  });
});

describe('dernières notifications', () => {
  it('derniers envois pour un admin, refusées aux autres comptes', async () => {
    env = await mediaEnv();
    const db = env.database.db;
    for (let i = 0; i < 10; i++) {
      db.insert(notificationLog)
        .values({
          createdAt: new Date(Date.UTC(2026, 10, 20, 10, i)),
          event: i === 9 ? 'service_down' : 'test',
          title: `Envoi ${i}`,
          status: i === 9 ? 'failed' : 'sent',
          error: i === 9 ? 'network' : null,
        })
        .run();
    }
    const body = (
      await env.browser.get('/api/tableau-de-bord/widget/notifications')
    ).json<DashboardNotifications>();
    expect(body.enabled).toBe(false);
    expect(body.items).toHaveLength(8);
    expect(body.items[0]).toMatchObject({
      title: 'Envoi 9',
      event: 'service_down',
      status: 'failed',
      error: 'network',
    });

    await createUser(env.database, {
      email: 'autre@example.com',
      password: 'motdepasse2',
      role: 'user',
    });
    const { app } = env;
    const other = new TestBrowser(() => app);
    await other.login({ email: 'autre@example.com', password: 'motdepasse2' });
    expect((await other.get('/api/tableau-de-bord/widget/notifications')).statusCode).toBe(403);
  });
});

describe('raccourcis', () => {
  const read = async (browser: TestBrowser) =>
    (await browser.get('/api/tableau-de-bord/widget/shortcuts')).json<HomeShortcuts>();

  it('enregistrés pour le seul compte connecté ; liste vide effacée', async () => {
    env = await mediaEnv({ role: 'user' });
    await createUser(env.database, {
      email: 'autre@example.com',
      password: 'motdepasse2',
      role: 'user',
    });
    const { app } = env;
    const other = new TestBrowser(() => app);
    await other.login({ email: 'autre@example.com', password: 'motdepasse2' });

    expect(await read(env.browser)).toEqual({ items: [] });
    const items = [
      { label: 'Films', url: '/films' },
      { label: ' NAS ', url: 'https://nas.example.com:8443/ui' },
    ];
    const saved = await env.browser.post('/api/tableau-de-bord/raccourcis', { items });
    expect(saved.statusCode).toBe(200);
    const expected = {
      items: [
        { label: 'Films', url: '/films' },
        { label: 'NAS', url: 'https://nas.example.com:8443/ui' },
      ],
    };
    expect(saved.json()).toEqual(expected);
    expect(await read(env.browser)).toEqual(expected);
    expect(await read(other)).toEqual({ items: [] });

    await env.browser.post('/api/tableau-de-bord/raccourcis', { items: [] });
    expect(await read(env.browser)).toEqual({ items: [] });
    expect(env.database.db.select().from(userHomeShortcuts).all()).toHaveLength(0);
  });

  it('adresses refusées : autre protocole, chemin `//…`, libellé vide, trop de raccourcis', async () => {
    env = await mediaEnv({ role: 'user' });
    for (const item of [
      { label: 'X', url: 'javascript:alert(1)' },
      { label: 'X', url: '//evil.example.com' },
      { label: 'X', url: 'films' },
      { label: '  ', url: '/films' },
    ]) {
      const response = await env.browser.post('/api/tableau-de-bord/raccourcis', {
        items: [item],
      });
      expect(response.statusCode, item.url).toBe(400);
    }
    const many = Array.from({ length: 13 }, (_, i) => ({ label: `L${i}`, url: '/films' }));
    expect(
      (await env.browser.post('/api/tableau-de-bord/raccourcis', { items: many })).statusCode,
    ).toBe(400);
  });

  it('entrée illisible en base ignorée à la relecture', async () => {
    env = await mediaEnv({ role: 'user' });
    await env.browser.post('/api/tableau-de-bord/raccourcis', {
      items: [{ label: 'Films', url: '/films' }],
    });
    env.database.db
      .update(userHomeShortcuts)
      .set({ items: [{ label: 'Films', url: '/films' }, { label: 'X', url: 'ftp://x' }, null] })
      .run();
    expect(await read(env.browser)).toEqual({ items: [{ label: 'Films', url: '/films' }] });
  });
});
