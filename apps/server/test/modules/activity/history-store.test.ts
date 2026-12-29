// SPDX-License-Identifier: AGPL-3.0-or-later
// Historiques gardés en base (#336) : premier passage complet, passages
// incrémentaux, recouvrement sans doublon, durées Plex lues une fois, panne
// sans effacement, changement de serveur, purge et relecture complète
// quotidienne, pour Plex, Tautulli et Tracearr.

import type { FastifyInstance } from 'fastify';
import { MockAgent } from 'undici';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import { activityHistory } from '../../../src/db/schema';
import {
  HISTORY_FULL_EVERY_MS,
  HISTORY_OVERLAP_SEC,
  HISTORY_SYNC_TTL_MS,
} from '../../../src/modules/activity/history-store';
import { storedTracearrComparison } from '../../../src/modules/activity/tracearr-stored';
import { plexHistoryScan } from '../../../src/modules/activity/plex-history';
import { applyServicePatch } from '../../../src/modules/services/config';
import { UNUSED_DATA_DIR, createClock, createTestDatabase } from '../../helpers';
import { noDns } from '../movies/radarr-env';
import { fakeUpstream, type FakeUpstream, type UpstreamCall } from '../torrents/torrent-env';

const PLEX = 'http://plex.test:32400';
const TAUTULLI = 'http://tautulli.test:8181';
const TRACEARR = 'http://tracearr.test:3000';
const DAY = 86_400;
const START = Date.UTC(2026, 11, 7, 12);
const NOW = Math.floor(START / 1000);

interface Env {
  app: FastifyInstance;
  agent: MockAgent;
  database: AppDatabase;
  clock: ReturnType<typeof createClock>;
  plex: FakeUpstream;
  tautulli: FakeUpstream;
  tracearr: FakeUpstream;
}

let current: Env | undefined;
afterEach(async () => {
  await current?.app.close();
  current = undefined;
});

async function open(): Promise<Env> {
  const database = await createTestDatabase();
  const agent = new MockAgent();
  agent.disableNetConnect();
  const clock = createClock(START);
  const app = buildApp({
    database,
    dataDir: UNUSED_DATA_DIR,
    dispatcher: agent,
    now: clock.now,
    ...noDns,
  });
  await app.ready();
  applyServicePatch(database.db, 'plex', { url: PLEX, apiKey: 'p-token' });
  applyServicePatch(database.db, 'tautulli', { url: TAUTULLI, apiKey: 't-key' });
  applyServicePatch(database.db, 'tracearr', { url: TRACEARR, apiKey: 'tr-key' });
  current = {
    app,
    agent,
    database,
    clock,
    plex: fakeUpstream(agent, PLEX),
    tautulli: fakeUpstream(agent, TAUTULLI),
    tracearr: fakeUpstream(agent, TRACEARR),
  };
  return current;
}

/** Fait passer le délai entre deux passages incrémentaux. */
function later(env: Env, ms = HISTORY_SYNC_TTL_MS) {
  env.clock.advance(ms);
}

const storedCount = (env: Env) => env.database.db.select().from(activityHistory).all().length;

// ── Plex ──────────────────────────────────────────────────────────────────────

interface PlexRow {
  historyKey: string;
  accountID: number;
  ratingKey: string;
  type: string;
  title: string;
  viewedAt: number;
}

function plexRow(id: string, ratingKey: string, viewedAt: number): PlexRow {
  return {
    historyKey: `/status/sessions/history/${id}`,
    accountID: 1,
    ratingKey,
    type: 'movie',
    title: `Film ${ratingKey}`,
    viewedAt,
  };
}

/** Faux Plex : historique paginé et trié, durée de chaque titre demandé. */
function servePlex(env: Env, history: () => PlexRow[], status = 200) {
  env.plex.on('GET /status/sessions/history/all', (call: UpstreamCall) => {
    if (status !== 200) return { status, text: 'boom' };
    const start = Number(call.query.get('X-Plex-Container-Start') ?? 0);
    const size = Number(call.query.get('X-Plex-Container-Size') ?? 500);
    const rows = [...history()].sort((a, b) => b.viewedAt - a.viewedAt);
    return { body: { MediaContainer: { Metadata: rows.slice(start, start + size) } } };
  });
  env.plex.on('GET /accounts', {
    body: { MediaContainer: { Account: [{ id: 1, name: 'alex' }] } },
  });
  for (const key of ['10', '11', '12', '11,12', '10,11']) {
    env.plex.on(`GET /library/metadata/${key}`, {
      body: {
        MediaContainer: {
          Metadata: key.split(',').map((k) => ({ ratingKey: k, duration: Number(k) * 100_000 })),
        },
      },
    });
  }
}

const metadataCalls = (env: Env) =>
  env.plex.calls.filter((call) => call.path.startsWith('/library/metadata/')).map((c) => c.path);
const historyCalls = (env: Env) => env.plex.callsTo('GET /status/sessions/history/all').length;

describe('Plex', () => {
  it('premier passage complet, puis seulement les nouvelles lectures et les durées inconnues', async () => {
    const env = await open();
    const rows = [plexRow('a', '10', NOW - 3_600), plexRow('b', '11', NOW - 2 * DAY)];
    servePlex(env, () => rows);

    const first = await plexHistoryScan(env.app);
    expect(first?.rows.map((row) => row.historyKey)).toEqual([
      '/status/sessions/history/a',
      '/status/sessions/history/b',
    ]);
    expect(first?.durations).toEqual(
      new Map([
        ['10', 1_000_000],
        ['11', 1_100_000],
      ]),
    );
    expect(first?.names.get('1')).toBe('alex');
    expect(metadataCalls(env)).toEqual(['/library/metadata/10,11']);

    // Dans le délai : servi par la base, Plex n'est pas relu.
    await plexHistoryScan(env.app);
    expect(historyCalls(env)).toBe(1);

    // Nouvelle lecture d'un titre connu et d'un inconnu : seule la durée inconnue est lue.
    later(env);
    rows.push(plexRow('c', '12', NOW + 30), plexRow('d', '10', NOW + 40));
    const second = await plexHistoryScan(env.app);
    expect(second?.rows).toHaveLength(4);
    expect(metadataCalls(env)).toEqual(['/library/metadata/10,11', '/library/metadata/12']);
    // Recouvrement : la lecture « a » (relue) n'est pas doublée.
    expect(storedCount(env)).toBe(4);
  });

  it('passage incrémental : s’arrête au curseur moins le recouvrement', async () => {
    const env = await open();
    const rows = Array.from({ length: 600 }, (_, i) =>
      plexRow(`old-${i}`, '10', NOW - 3 * DAY - i * 600),
    );
    servePlex(env, () => rows);
    await plexHistoryScan(env.app);
    expect(historyCalls(env)).toBe(2);

    later(env);
    rows.push(plexRow('new', '10', NOW + 10));
    const scan = await plexHistoryScan(env.app);
    // Une seule page : la première lecture plus ancienne que le recouvrement arrête la lecture.
    expect(historyCalls(env)).toBe(3);
    expect(scan?.rows).toHaveLength(601);
    expect(scan?.rows[0]?.historyKey).toBe('/status/sessions/history/new');
  });

  it('panne : la copie est servie ; jamais lu : indisponible et réessayé aussitôt', async () => {
    const env = await open();
    servePlex(env, () => [], 500);
    expect(await plexHistoryScan(env.app)).toBeNull();
    const rows = [plexRow('a', '10', NOW - 60)];
    servePlex(env, () => rows);
    expect((await plexHistoryScan(env.app))?.rows).toHaveLength(1);

    later(env);
    servePlex(env, () => rows, 500);
    const stale = await plexHistoryScan(env.app);
    expect(stale?.rows).toHaveLength(1);
    expect(storedCount(env)).toBe(1);
  });

  it('autre serveur : la copie est vidée puis relue', async () => {
    const env = await open();
    servePlex(env, () => [plexRow('a', '10', NOW - 60)]);
    await plexHistoryScan(env.app);
    applyServicePatch(env.database.db, 'plex', { url: 'http://plex.test:32400/autre' });
    servePlex(env, () => []);
    later(env);
    // Nouvelle adresse : pas de faux Plex derrière, la copie de l'ancien serveur n'est plus servie.
    expect(await plexHistoryScan(env.app)).toBeNull();
    expect(storedCount(env)).toBe(0);
  });

  it('relecture complète quotidienne : lectures supprimées retirées, purge au-delà de la période', async () => {
    const env = await open();
    const rows = [
      plexRow('a', '10', NOW - 60),
      plexRow('b', '11', NOW - 2 * DAY),
      plexRow('c', '12', NOW - 364 * DAY),
    ];
    servePlex(env, () => rows);
    await plexHistoryScan(env.app);
    expect(storedCount(env)).toBe(3);
    expect(env.app.activityHistory.fullDue('plex')).toBe(false);

    // « b » supprimée dans Plex : le passage incrémental ne la voit pas.
    rows.splice(1, 1);
    later(env);
    await plexHistoryScan(env.app);
    expect(storedCount(env)).toBe(3);

    // Un jour plus tard : relecture complète, « b » retirée et « c » sortie de la période.
    env.clock.advance(HISTORY_FULL_EVERY_MS);
    expect(env.app.activityHistory.fullDue('plex')).toBe(true);
    await env.app.activityHistory.checkAll();
    const ids = env.database.db
      .select({ id: activityHistory.recordId })
      .from(activityHistory)
      .all()
      .map((row) => row.id);
    expect(ids).toEqual(['/status/sessions/history/a']);
    expect(env.app.activityHistory.fullDue('plex')).toBe(false);
  });
});

// ── Tautulli ──────────────────────────────────────────────────────────────────

describe('Tautulli', () => {
  it('lecture en cours ignorée, ligne terminée remplacée sans doublon', async () => {
    const env = await open();
    let history: Record<string, unknown>[] = [
      { row_id: null, media_type: 'movie', title: 'En cours', started: NOW - 600 },
      { row_id: 5, media_type: 'movie', title: 'Vu', started: NOW - DAY, stopped: NOW - DAY + 60 },
    ];
    env.tautulli.on('GET /api/v2', (call) => ({
      body: {
        response: {
          result: 'success',
          data: call.query.get('cmd') === 'get_history' ? { data: history } : { pms_name: 'Salon' },
        },
      },
    }));
    const first = await env.app.activityHistory.read('tautulli');
    expect(first?.rows.map((row) => row.title)).toEqual(['Vu']);

    later(env);
    history = [
      { row_id: 6, media_type: 'movie', title: 'En cours', started: NOW - 600, stopped: NOW },
      {
        row_id: 5,
        media_type: 'movie',
        title: 'Vu',
        started: NOW - DAY,
        stopped: NOW - DAY + 120,
      },
    ];
    const second = await env.app.activityHistory.read('tautulli');
    expect(second?.rows.map((row) => [row.title, row.stoppedAt])).toEqual([
      ['En cours', NOW],
      ['Vu', NOW - DAY + 120],
    ]);
    expect(storedCount(env)).toBe(2);
  });
});

// ── Tracearr ──────────────────────────────────────────────────────────────────

describe('Tracearr', () => {
  it('identifiants de Tracearr ; passage incrémental borné par `since`', async () => {
    const env = await open();
    const play = (id: string, startedAt: number) => ({
      id,
      mediaType: 'movie',
      mediaTitle: `Lecture ${id}`,
      user: { id: 'u1', username: 'alice' },
      startedAt: new Date(startedAt * 1000).toISOString(),
      durationMs: 60_000,
    });
    const plays = [play('p1', NOW - 3_600), play('p2', NOW - 10 * DAY)];
    env.tracearr.on('GET /api/v2/public/history', (call) => {
      const since = call.query.get('since');
      const from = since === null ? 0 : Date.parse(since) / 1000;
      return {
        body: {
          data: plays.filter((p) => Date.parse(p.startedAt) / 1000 >= from),
          meta: { nextCursor: null },
        },
      };
    });
    const first = await env.app.activityHistory.read('tracearr');
    expect(first?.rows.map((row) => row.title)).toEqual(['Lecture p1', 'Lecture p2']);

    later(env);
    plays.unshift(play('p3', NOW + 30));
    const second = await env.app.activityHistory.read('tracearr');
    expect(second?.rows).toHaveLength(3);
    const calls = env.tracearr.callsTo('GET /api/v2/public/history');
    // Second passage : depuis la lecture la plus récente moins le recouvrement.
    expect(calls[1]?.query.get('since')).toBe(
      new Date((NOW - 3_600 - HISTORY_OVERLAP_SEC) * 1000).toISOString(),
    );
    expect(storedCount(env)).toBe(3);
  });

  it('redémarrage entre deux passages : un utilisateur ne compte qu’une fois', async () => {
    const env = await open();
    const play = (id: string, startedAt: number) => ({
      id,
      mediaType: 'movie',
      mediaTitle: `Lecture ${id}`,
      user: { id: 'tracearr-u1', username: 'alice' },
      startedAt: new Date(startedAt * 1000).toISOString(),
      durationMs: 60_000,
    });
    // La plus ancienne est hors du recouvrement : le second passage ne la relit pas.
    const plays = [play('p1', NOW - 3_600), play('p0', NOW - 5 * DAY)];
    env.tracearr.on('GET /api/v2/public/history', (call) => {
      const from = Date.parse(call.query.get('since') ?? '') / 1000;
      return {
        body: {
          data: plays.filter((p) => Date.parse(p.startedAt) / 1000 >= from),
          meta: { nextCursor: null },
        },
      };
    });
    env.tracearr.on('GET /api/v1/public/users', () => ({
      body: { data: [{ id: 'tracearr-u1', username: 'alice' }] },
    }));
    const before = await storedTracearrComparison(env.app, '30d', env.clock.now());
    expect(before.users.map((u) => [u.displayName, u.plays])).toEqual([['alice', 2]]);

    // Autre processus : modules rechargés, donc nouvelle clé des jetons, sur la même base.
    vi.resetModules();
    const restarted = await import('../../../src/app');
    const stored = await import('../../../src/modules/activity/tracearr-stored');
    later(env);
    plays.unshift(play('p2', NOW));
    const app = restarted.buildApp({
      database: env.database,
      dataDir: UNUSED_DATA_DIR,
      dispatcher: env.agent,
      now: env.clock.now,
      ...noDns,
    });
    try {
      await app.ready();
      const after = await stored.storedTracearrComparison(app, '30d', env.clock.now());
      expect(after.users.map((u) => [u.displayName, u.plays])).toEqual([['alice', 3]]);
      expect(after.users[0]?.key).toMatch(/^[A-Za-z0-9_-]{22}$/);
      expect(after.users[0]?.key).not.toBe(before.users[0]?.key);
      // L'identifiant Tracearr ne sort pas de la base.
      expect(JSON.stringify(await app.activityHistory.read('tracearr'))).not.toContain(
        'tracearr-u1',
      );
    } finally {
      await app.close();
    }
  });
});
