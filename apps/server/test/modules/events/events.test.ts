// SPDX-License-Identifier: AGPL-3.0-or-later
// Flux temps réel `GET /api/events` (P5.1) et test de charge du cache (P5.3) :
// serveur réellement en écoute, plusieurs connexions SSE simultanées (« cinq
// onglets »), un seul appel au client torrent par fenêtre ; sujets refusés
// selon le rôle ; lecture partagée invalidée par une mutation ; poller arrêté
// quand les onglets se ferment ; cadence de rafraîchissement par onglet (lot 25).

import { get, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { SESSION_COOKIE_NAME } from '@hubarr/shared';
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { users } from '../../../src/db/schema';
import { grantPermissions } from '../../helpers';
import { EMAIL } from '../movies/radarr-env';
import { torrentEnv, type FakeUpstream, type TorrentEnv } from '../torrents/torrent-env';

const H = 'a'.repeat(40);

let env: TorrentEnv | undefined;
afterEach(async () => {
  await env?.close();
  env = undefined;
});

function qbit(upstream: FakeUpstream): void {
  upstream.on('POST /api/v2/auth/login', {
    text: 'Ok.',
    headers: { 'set-cookie': 'QBT_SID_8080=sess1; HttpOnly' },
  });
  upstream.on('GET /api/v2/torrents/info', {
    body: [{ hash: H, name: 'Dune.2021.1080p', state: 'downloading', progress: 0.5, added_on: 2 }],
  });
  upstream.on('GET /api/v2/transfer/info', { body: { dl_info_speed: 1, up_info_speed: 0 } });
  upstream.on('GET /api/v2/sync/maindata', { body: { server_state: {} } });
  upstream.on('GET /api/v2/torrents/categories', { body: {} });
  upstream.on('GET /api/v2/torrents/tags', { body: [] });
  upstream.on('POST /api/v2/torrents/stop', { text: '' });
}

interface Stream {
  events: { topic?: string; data?: unknown; accepted?: string[]; rejected?: string[] }[];
  response: IncomingMessage;
  close(): void;
  waitFor(predicate: () => boolean): Promise<void>;
}

async function openStream(base: string, path: string, cookie: string): Promise<Stream> {
  return new Promise((resolve, reject) => {
    const request = get(`${base}${path}`, { headers: { cookie } }, (response) => {
      const events: Stream['events'] = [];
      let buffer = '';
      response.setEncoding('utf8');
      response.on('data', (chunk: string) => {
        buffer += chunk;
        let index = buffer.indexOf('\n\n');
        while (index >= 0) {
          const block = buffer.slice(0, index);
          buffer = buffer.slice(index + 2);
          const data = block
            .split('\n')
            .filter((line) => line.startsWith('data: '))
            .map((line) => line.slice(6))
            .join('');
          if (data !== '') events.push(JSON.parse(data) as Stream['events'][number]);
          index = buffer.indexOf('\n\n');
        }
      });
      resolve({
        events,
        response,
        close: () => request.destroy(),
        waitFor: async (predicate) => {
          for (let i = 0; i < 200 && !predicate(); i++) {
            await new Promise((r) => setTimeout(r, 10));
          }
          if (!predicate()) throw new Error('événement attendu non reçu');
        },
      });
    });
    request.on('error', reject);
  });
}

async function listen(current: TorrentEnv): Promise<string> {
  await current.app.listen({ port: 0, host: '127.0.0.1' });
  return `http://127.0.0.1:${(current.app.server.address() as AddressInfo).port}`;
}

describe('flux temps réel', () => {
  it('cinq onglets : un poller, un appel au client, données diffusées à tous', async () => {
    env = await torrentEnv();
    qbit(env.upstream.qbittorrent);
    const base = await listen(env);
    const cookie = `${SESSION_COOKIE_NAME}=${env.browser.cookie ?? ''}`;
    const streams = await Promise.all(
      Array.from({ length: 5 }, () =>
        openStream(base, '/api/events?topics=downloads.qbittorrent,health', cookie),
      ),
    );
    expect(streams[0]?.response.headers['content-type']).toBe('text/event-stream; charset=utf-8');
    for (const stream of streams) {
      await stream.waitFor(() => stream.events.some((e) => e.topic === 'downloads.qbittorrent'));
    }
    expect(streams[0]?.events[0]).toEqual({
      accepted: ['downloads.qbittorrent', 'health'],
      rejected: [],
    });
    const update = streams[0]?.events.find((e) => e.topic === 'downloads.qbittorrent');
    expect(update?.data).toEqual({
      active: 1,
      dlSpeed: 0,
      items: [{ hash: H, state: 'downloading', name: 'Dune.2021.1080p', size: 0 }],
    });
    expect(env.app.live.subscribers('downloads.qbittorrent')).toBe(5);
    // Les cinq onglets relisent aussi la liste : servie par la lecture partagée.
    const browser = env.browser;
    await Promise.all(Array.from({ length: 5 }, () => browser.get('/api/qbittorrent/torrents')));
    expect(env.upstream.qbittorrent.callsTo('GET /api/v2/torrents/info')).toHaveLength(1);

    // Une mutation invalide la lecture partagée : la liste suivante relit le client.
    expect((await env.browser.post(`/api/qbittorrent/torrent/${H}/pause`)).statusCode).toBe(200);
    await env.browser.get('/api/qbittorrent/torrents');
    expect(env.upstream.qbittorrent.callsTo('GET /api/v2/torrents/info')).toHaveLength(2);

    // Onglets fermés : plus d'abonné, le poller s'arrête.
    for (const stream of streams) stream.close();
    for (let i = 0; i < 100 && env.app.live.subscribers('downloads.qbittorrent') > 0; i++) {
      await new Promise((r) => setTimeout(r, 10));
    }
    expect(env.app.live.subscribers('downloads.qbittorrent')).toBe(0);
  });

  it('sujets refusés : sans droit, service non configuré, nom invalide ; session exigée', async () => {
    env = await torrentEnv({ role: 'user' });
    const base = await listen(env);
    const cookie = `${SESSION_COOKIE_NAME}=${env.browser.cookie ?? ''}`;
    const stream = await openStream(
      base,
      '/api/events?topics=downloads.qbittorrent,activity.tautulli,queue.radarr.films,BAD!,health,vpn.gluetun,library.counts',
      cookie,
    );
    await stream.waitFor(() => stream.events.length > 0);
    expect(stream.events[0]).toEqual({
      accepted: ['health'],
      rejected: [
        'downloads.qbittorrent',
        'activity.tautulli',
        'queue.radarr.films',
        'BAD!',
        'vpn.gluetun',
        'library.counts',
      ],
    });
    stream.close();
    expect(
      (await env.app.inject({ method: 'GET', url: '/api/events?topics=health' })).statusCode,
    ).toBe(401);
  });

  it('droit de lecture sur le client : sujet accepté ; santé limitée aux services lisibles', async () => {
    env = await torrentEnv({ role: 'user', permissions: { qbittorrent: 'read' } });
    qbit(env.upstream.qbittorrent);
    const base = await listen(env);
    const cookie = `${SESSION_COOKIE_NAME}=${env.browser.cookie ?? ''}`;
    const stream = await openStream(
      base,
      '/api/events?topics=downloads.qbittorrent,downloads.transmission,health',
      cookie,
    );
    await stream.waitFor(() => stream.events.some((e) => e.topic === 'health'));
    expect(stream.events[0]).toEqual({
      accepted: ['downloads.qbittorrent', 'health'],
      rejected: ['downloads.transmission'],
    });
    const health = stream.events.find((e) => e.topic === 'health')?.data as {
      services: Record<string, unknown>;
    };
    expect(Object.keys(health.services).sort()).toEqual([
      'lidarr',
      'qbittorrent',
      'radarr',
      'sonarr',
    ]);
    stream.close();
  });

  it('cadence Rapide : le poller suit l’onglet le plus pressé, puis revient au Normal', async () => {
    env = await torrentEnv();
    qbit(env.upstream.qbittorrent);
    const base = await listen(env);
    const cookie = `${SESSION_COOKIE_NAME}=${env.browser.cookie ?? ''}`;
    const interval = (name: string) =>
      env?.app.live.stats().topics.find((topic) => topic.name === name)?.intervalMs;
    const normal = await openStream(
      base,
      '/api/events?topics=downloads.qbittorrent,health',
      cookie,
    );
    await normal.waitFor(() => normal.events.some((e) => e.topic === 'downloads.qbittorrent'));
    expect(interval('downloads.qbittorrent')).toBe(3_000);
    expect(interval('health')).toBe(60_000);

    const fast = await openStream(
      base,
      '/api/events?topics=downloads.qbittorrent,health&rate=fast',
      cookie,
    );
    await fast.waitFor(() => fast.events.length > 0);
    expect(interval('downloads.qbittorrent')).toBe(1_000);
    expect(interval('health')).toBe(30_000);
    // Relectures au plus une par seconde : le poller rapide sert les deux onglets.
    const before = env.upstream.qbittorrent.callsTo('GET /api/v2/torrents/info').length;
    await new Promise((r) => setTimeout(r, 2_200));
    const calls = env.upstream.qbittorrent.callsTo('GET /api/v2/torrents/info').length - before;
    expect(calls).toBeGreaterThanOrEqual(1);
    expect(calls).toBeLessThanOrEqual(3);

    fast.close();
    for (let i = 0; i < 100 && env.app.live.subscribers('downloads.qbittorrent') > 1; i++) {
      await new Promise((r) => setTimeout(r, 10));
    }
    expect(interval('downloads.qbittorrent')).toBe(3_000);
    // Cadence inconnue : Normal.
    const odd = await openStream(base, '/api/events?topics=health&rate=turbo', cookie);
    await odd.waitFor(() => odd.events.length > 0);
    expect(odd.events[0]).toEqual({ accepted: ['health'], rejected: [] });
    expect(interval('health')).toBe(60_000);
    normal.close();
    odd.close();
  });

  it('battement : flux gardé tant que la session et les droits ne changent pas (#249)', async () => {
    env = await torrentEnv({
      role: 'user',
      permissions: { qbittorrent: 'read' },
      eventsHeartbeatMs: 30,
    });
    qbit(env.upstream.qbittorrent);
    const base = await listen(env);
    const cookie = `${SESSION_COOKIE_NAME}=${env.browser.cookie ?? ''}`;
    const stream = await openStream(base, '/api/events?topics=downloads.qbittorrent', cookie);
    let ended = false;
    stream.response.once('end', () => {
      ended = true;
    });
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(ended).toBe(false);
    stream.close();
  });

  it.each<[string, (current: TorrentEnv, id: number) => Promise<void>]>([
    [
      'droit retiré',
      (current, id) => {
        grantPermissions(current.database, id, {});
        return Promise.resolve();
      },
    ],
    [
      'compte supprimé',
      (current, id) => {
        current.database.db.delete(users).where(eq(users.id, id)).run();
        return Promise.resolve();
      },
    ],
    [
      'session fermée',
      async (current) => {
        await current.browser.post('/api/auth/logout');
      },
    ],
  ])('battement : %s → flux fermé (#249)', async (_label, change) => {
    env = await torrentEnv({
      role: 'user',
      permissions: { qbittorrent: 'read' },
      eventsHeartbeatMs: 30,
    });
    qbit(env.upstream.qbittorrent);
    const base = await listen(env);
    const cookie = `${SESSION_COOKIE_NAME}=${env.browser.cookie ?? ''}`;
    const stream = await openStream(base, '/api/events?topics=downloads.qbittorrent', cookie);
    await stream.waitFor(() => stream.events.length > 0);
    const ended = new Promise<void>((resolve) => stream.response.once('end', resolve));
    const id = env.database.db.select().from(users).where(eq(users.email, EMAIL)).get()?.id ?? 0;
    await change(env, id);
    await Promise.race([
      ended,
      new Promise((_, reject) =>
        setTimeout(() => {
          reject(new Error('flux resté ouvert'));
        }, 2_000),
      ),
    ]);
  });

  it('arrêt du serveur : les flux ouverts sont fermés, sans attendre le client', async () => {
    env = await torrentEnv();
    qbit(env.upstream.qbittorrent);
    const base = await listen(env);
    const cookie = `${SESSION_COOKIE_NAME}=${env.browser.cookie ?? ''}`;
    const stream = await openStream(base, '/api/events?topics=downloads.qbittorrent', cookie);
    await stream.waitFor(() => stream.events.length > 0);
    const ended = new Promise<void>((resolve) => stream.response.once('end', resolve));

    // Le client garde sa connexion : l'arrêt ne doit pas l'attendre.
    const started = Date.now();
    const current = env;
    env = undefined;
    await Promise.race([
      current.close(),
      new Promise((_, reject) =>
        setTimeout(() => {
          reject(new Error('arrêt bloqué par le flux'));
        }, 3_000),
      ),
    ]);
    expect(Date.now() - started).toBeLessThan(3_000);
    await ended;
    expect(current.app.live.subscribers('downloads.qbittorrent')).toBe(0);
  });
});
