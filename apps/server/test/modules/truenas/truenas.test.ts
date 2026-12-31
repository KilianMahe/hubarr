// SPDX-License-Identifier: AGPL-3.0-or-later
// TrueNAS (lot 5) : normalisation (pools, alertes, temps réel des deux
// formats), transports (JSON-RPC sur `/api/current`, repli sur `/websocket`
// pour 24.10, pas de repli sur un refus d'identifiants, `auth.login_ex` avec
// un utilisateur), service (aperçu, santé, « Tester », version et mise à
// jour, mesures et historique, notifications uniques), alertes ignorées
// depuis Hubarr (#409), erreurs ZFS d'un disque effacées par l'API posée sur
// le NAS, activée par `HUBARR_TRUENAS_ZPOOL_CLEAR` (#456).

import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  servicesHealthResponseSchema,
  trueNasClearApiSchema,
  trueNasHistorySchema,
  trueNasOverviewSchema,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WebSocketServer } from 'ws';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import {
  TrueNasError,
  connectTrueNas,
  endpointsOf,
  isInsecureUrl,
} from '../../../src/integrations/truenas/client';
import {
  findDiskDevice,
  normalizeAlerts,
  normalizeDisks,
  normalizeInterfaces,
  normalizePools,
  normalizeRealtime,
  withUsableCapacity,
} from '../../../src/integrations/truenas/normalize';
import { truenasMetrics } from '../../../src/db/schema';
import { applyServicePatch } from '../../../src/modules/services/config';
import { TrueNasService } from '../../../src/modules/truenas/service';
import {
  TestBrowser,
  UNUSED_DATA_DIR,
  createTestDatabase,
  createUser,
  grantPermissions,
} from '../../helpers';
import { EMAIL, PASSWORD, noDns } from '../movies/radarr-env';

const KEY = '1-secretkey';
/** Débits cumulés des disques (octets/s). */
const DISK_IO = { busy: 5, read_bytes: 8000, write_bytes: 2000, read_ops: 4, write_ops: 1 };

/** Deux interfaces : leurs débits s'additionnent dans l'historique. */
const NET = {
  eth0: { link_state: 'LINK_STATE_UP', received_bytes_rate: 1000, sent_bytes_rate: 3000 },
  eth1: { link_state: 'LINK_STATE_UP', received_bytes_rate: 500, sent_bytes_rate: 0 },
};
const GIB = 1024 ** 3;

describe('normalisation', () => {
  it('pools : disques des vdevs, scrub en cours, topologie, dernier scrub', () => {
    const [pool, single] = normalizePools([
      {
        name: 'tank',
        status: 'DEGRADED',
        healthy: false,
        size: 100,
        allocated: 60,
        free: 40,
        scan: { function: 'RESILVER', state: 'SCANNING', percentage: 12.5 },
        topology: {
          data: [
            {
              type: 'MIRROR',
              children: [
                { disk: 'sda', status: 'ONLINE', stats: { read_errors: 0 } },
                { disk: 'sdb', status: 'FAULTED', stats: { read_errors: 2, checksum_errors: 1 } },
              ],
            },
          ],
          cache: [{ type: 'DISK', disk: 'nvme0n1', status: 'ONLINE', children: [] }],
        },
      },
      {
        name: 'apps',
        status: 'ONLINE',
        scan: {
          function: 'SCRUB',
          state: 'FINISHED',
          start_time: { $date: 0 },
          end_time: { $date: 5_400_000 },
        },
        topology: {
          data: [
            { type: 'RAIDZ1', children: [{}, {}, {}] },
            { type: 'RAIDZ1', children: [{}, {}, {}] },
          ],
          spare: [{ type: 'DISK' }],
        },
      },
    ]);
    expect(pool).toEqual({
      name: 'tank',
      status: 'DEGRADED',
      healthy: false,
      size: 100,
      allocated: 60,
      free: 40,
      scan: { function: 'RESILVER', percentage: 12.5 },
      lastScrub: null,
      topology: { dataVdevs: 1, vdevType: 'MIRROR', width: 2, caches: 1, logs: 0, spares: 0 },
      disks: [
        { name: 'sda', status: 'ONLINE', errors: 0 },
        { name: 'sdb', status: 'FAULTED', errors: 3 },
        { name: 'nvme0n1', status: 'ONLINE', errors: 0 },
      ],
    });
    expect(single).toMatchObject({
      healthy: true,
      scan: null,
      size: null,
      lastScrub: { at: '1970-01-01T01:30:00.000Z', durationSeconds: 5400 },
      topology: { dataVdevs: 2, vdevType: 'RAIDZ1', width: 3, caches: 0, spares: 1 },
    });
  });

  it('périphérique ZFS d’un disque : chemin, à défaut guid, à défaut nom ; hors pool : null', () => {
    const raw = [
      { name: 'boot', topology: { data: [{ type: 'DISK', disk: 'sdz', guid: 42 }] } },
      {
        name: 'tank',
        topology: {
          data: [
            {
              type: 'RAIDZ1',
              children: [
                { type: 'DISK', disk: 'sda', path: '/dev/disk/by-partuuid/aa', guid: '1' },
                { type: 'DISK', disk: 'sdb', guid: '987654321' },
              ],
            },
          ],
          cache: [{ type: 'DISK', disk: 'nvme0n1', name: 'nvme0n1p1', children: [] }],
        },
      },
    ];
    expect(findDiskDevice(raw, 'sda')).toEqual({
      pool: 'tank',
      device: '/dev/disk/by-partuuid/aa',
    });
    expect(findDiskDevice(raw, 'sdb')).toEqual({ pool: 'tank', device: '987654321' });
    expect(findDiskDevice(raw, 'sdz')).toEqual({ pool: 'boot', device: '42' });
    expect(findDiskDevice(raw, 'nvme0n1')).toEqual({ pool: 'tank', device: 'nvme0n1p1' });
    expect(findDiskDevice(raw, 'sdq')).toBeNull();
    expect(findDiskDevice(null, 'sda')).toBeNull();
  });

  it('alertes : ignorées retirées, les plus graves d’abord', () => {
    expect(
      normalizeAlerts([
        { uuid: 'a', level: 'WARNING', formatted: 'Avertissement', datetime: { $date: 0 } },
        { uuid: 'b', level: 'CRITICAL', formatted: 'Critique' },
        { uuid: 'c', level: 'ERROR', formatted: 'Ignorée', dismissed: true },
        // Sans `uuid` : `alert.dismiss` impossible.
        { key: 'k', level: 'INFO', formatted: 'Sans uuid' },
        { uuid: 'd', level: 'INFO', formatted: 'Non ignorable', dismissable: false },
      ]),
    ).toEqual([
      { id: 'b', level: 'CRITICAL', message: 'Critique', at: null, dismissable: true },
      {
        id: 'a',
        level: 'WARNING',
        message: 'Avertissement',
        at: '1970-01-01T00:00:00.000Z',
        dismissable: true,
      },
      { id: 'k', level: 'INFO', message: 'Sans uuid', at: null, dismissable: false },
      { id: 'd', level: 'INFO', message: 'Non ignorable', at: null, dismissable: false },
    ]);
  });

  it('alertes : HTML de TrueNAS réduit à des lignes et des puces', () => {
    const messageOf = (formatted: string) =>
      normalizeAlerts([{ uuid: 'a', formatted }])[0]?.message;
    expect(
      messageOf(
        'Pool tank state is DEGRADED: One or more devices are faulted.<br>The following devices are not healthy:<ul><li>Disk ST12000 ABC is FAULTED</li><li>Disk ST12000 DEF is FAULTED</li></ul>',
      ),
    ).toBe(
      'Pool tank state is DEGRADED: One or more devices are faulted.\nThe following devices are not healthy:\n• Disk ST12000 ABC is FAULTED\n• Disk ST12000 DEF is FAULTED',
    );
    expect(messageOf('Tâche &quot;a &amp; b&quot; : 3 < 5<br/>\n<b>Échec</b>')).toBe(
      'Tâche "a & b" : 3 < 5\nÉchec',
    );
  });

  it('temps réel 25.04+ : threads, températures, mémoire, interfaces', () => {
    expect(
      normalizeRealtime({
        cpu: {
          cpu: { usage: 12.34, temp: 45.67 },
          cpu1: { usage: 30, temp: 47 },
          cpu0: { usage: 10, temp: 44 },
        },
        memory: {
          physical_memory_total: 32 * GIB,
          physical_memory_available: 8 * GIB,
          arc_size: 6 * GIB,
        },
        interfaces: {
          eth0: { link_state: 'LINK_STATE_UP', received_bytes_rate: 100, sent_bytes_rate: 200 },
        },
        disks: { busy: 3, read_bytes: 4096, write_bytes: 1024, read_ops: 2, write_ops: 1 },
      }),
    ).toEqual({
      cpu: { usage: 12.3, temperature: 45.7, threads: [10, 30], temperatures: [44, 47] },
      memory: {
        total: 32 * GIB,
        used: 24 * GIB,
        free: 2 * GIB,
        zfsCache: 6 * GIB,
        services: 24 * GIB,
      },
      interfaces: { eth0: { linkUp: true, inRate: 100, outRate: 200 } },
      disks: { readRate: 4096, writeRate: 1024 },
    });
  });

  it('temps réel 24.10 : `virtual_memory`, classes de mémoire, températures par cœur', () => {
    expect(
      normalizeRealtime({
        cpu: {
          average: { usage: 7.5 },
          0: { usage: 5 },
          1: { idle: 90 },
          temperature_celsius: { cpu1: 41, cpu0: 52.25 },
        },
        memory: { classes: { arc: 10 * GIB, unused: 6 * GIB } },
        virtual_memory: { total: 32 * GIB, available: 20 * GIB },
      }),
    ).toEqual({
      cpu: { usage: 7.5, temperature: 52.3, threads: [5, 10], temperatures: [52.3, 41] },
      memory: {
        total: 32 * GIB,
        used: 12 * GIB,
        free: 6 * GIB,
        zfsCache: 10 * GIB,
        services: 16 * GIB,
      },
      interfaces: {},
      // Sans `disks` : débits inconnus.
      disks: { readRate: null, writeRate: null },
    });
  });

  it('interfaces : adresse IPv4, interfaces virtuelles écartées', () => {
    expect(
      normalizeInterfaces([
        {
          name: 'enp5s0',
          state: {
            link_state: 'LINK_STATE_UP',
            aliases: [
              { type: 'INET6', address: 'fe80::1' },
              { type: 'INET', address: '192.168.1.22' },
            ],
          },
        },
        { name: 'veth1234', state: {} },
      ]),
    ).toEqual([{ name: 'enp5s0', address: '192.168.1.22', linkUp: true }]);
  });

  it('disques : détail, température, état et erreurs tirés du pool', () => {
    const pools = normalizePools([
      {
        name: 'tank',
        status: 'ONLINE',
        topology: {
          data: [{ type: 'DISK', disk: 'sdb', status: 'ONLINE', stats: { read_errors: 2 } }],
        },
      },
    ]);
    expect(
      normalizeDisks(
        [
          { name: 'sdb', model: 'WD', serial: 'X', size: 8e12, type: 'hdd', rotationrate: 5400 },
          { name: 'sda', model: null, size: 1e12, type: 'SSD' },
        ],
        { sdb: 38 },
        pools,
      ),
    ).toEqual([
      {
        name: 'sda',
        model: null,
        serial: null,
        size: 1e12,
        type: 'SSD',
        rotationRate: null,
        pool: null,
        temperature: null,
        status: null,
        errors: null,
      },
      {
        name: 'sdb',
        model: 'WD',
        serial: 'X',
        size: 8e12,
        type: 'HDD',
        rotationRate: 5400,
        pool: 'tank',
        temperature: 38,
        status: 'ONLINE',
        errors: 2,
      },
    ]);
  });

  it('capacité utile : dataset racine, sinon valeurs brutes', () => {
    const pools = normalizePools([
      { name: 'tank', size: 1000, allocated: 600, free: 400, topology: {} },
      { name: 'apps', size: 100, allocated: 10, free: 90, topology: {} },
    ]);
    expect(
      withUsableCapacity(pools, [
        { id: 'tank', used: { parsed: 500, rawvalue: '500' }, available: { rawvalue: '160' } },
      ]).map(({ name, size, allocated, free }) => ({ name, size, allocated, free })),
    ).toEqual([
      { name: 'tank', size: 660, allocated: 500, free: 160 },
      { name: 'apps', size: 100, allocated: 10, free: 90 },
    ]);
    expect(withUsableCapacity(pools, null)).toBe(pools);
  });

  it('adresses des transports, URL en clair', () => {
    expect(endpointsOf('https://nas.local/')).toEqual({
      jsonrpc: 'wss://nas.local/api/current',
      legacy: 'wss://nas.local/websocket',
    });
    expect(endpointsOf('http://10.0.0.5:81/websocket').jsonrpc).toBe(
      'ws://10.0.0.5:81/api/current',
    );
    expect(isInsecureUrl('http://nas')).toBe(true);
    expect(isInsecureUrl('https://nas')).toBe(false);
  });
});

// ── Faux TrueNAS ────────────────────────────────────────────────────────────

interface Fake {
  url: string;
  /** Pool `tank` dégradé, processeur affiché, alertes ignorées, droits refusés. */
  state: {
    degraded: boolean;
    cpu: number;
    dismissed: Set<string>;
    readOnly: boolean;
    /** Erreurs de lecture du disque `sda`. */
    diskErrors: number;
  };
  calls: string[];
  close(): Promise<void>;
}

async function fakeTrueNas(options: { legacyOnly?: boolean } = {}): Promise<Fake> {
  const state = {
    degraded: false,
    cpu: 23.5,
    dismissed: new Set<string>(),
    readOnly: false,
    diskErrors: 0,
  };
  const calls: string[] = [];
  const server: Server = createServer();
  const wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (request, socket, head) => {
    const path = request.url ?? '';
    const legacy = path === '/websocket';
    if ((!legacy && path !== '/api/current') || (options.legacyOnly === true && !legacy)) {
      socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      let authed = false;
      let timer: NodeJS.Timeout | null = null;
      const send = (message: object) => {
        ws.send(JSON.stringify(legacy ? message : { jsonrpc: '2.0', ...message }));
      };
      const reply = (id: unknown, result: unknown) => {
        send(legacy ? { msg: 'result', id, result } : { id, result });
      };
      const realtime = () => {
        timer ??= setInterval(() => {
          // Forme de 25.04+ en JSON-RPC, forme de 24.10 sur `/websocket`.
          const fields = legacy
            ? {
                cpu: { average: { usage: state.cpu }, temperature_celsius: { 0: 49, 1: 50 } },
                memory: { classes: { arc: 2 * GIB } },
                virtual_memory: { total: 16 * GIB, available: 4 * GIB },
                interfaces: NET,
                disks: DISK_IO,
              }
            : {
                cpu: { cpu: { usage: state.cpu, temp: 50 } },
                memory: {
                  physical_memory_total: 16 * GIB,
                  physical_memory_available: 4 * GIB,
                  arc_size: 2 * GIB,
                },
                interfaces: NET,
                disks: DISK_IO,
              };
          send(
            legacy
              ? { msg: 'added', collection: 'reporting.realtime', fields }
              : {
                  method: 'collection_update',
                  params: { collection: 'reporting.realtime', fields },
                },
          );
        }, 50);
      };
      ws.on('close', () => {
        if (timer !== null) clearInterval(timer);
      });
      ws.on('message', (raw: Buffer) => {
        const message = JSON.parse(raw.toString()) as Record<string, unknown>;
        if (legacy && message.msg === 'connect') {
          send({ msg: 'connected' });
          return;
        }
        if (legacy && message.msg === 'sub') {
          realtime();
          return;
        }
        const method = String(message.method);
        const params = (message.params ?? []) as unknown[];
        calls.push(`${legacy ? 'legacy' : 'jsonrpc'}:${method}`);
        if (method === 'auth.login_with_api_key') {
          authed = params[0] === KEY;
          reply(message.id, authed);
          return;
        }
        if (method === 'auth.login_ex') {
          const data = params[0] as { username?: string; api_key?: string };
          authed = data.username === 'hubarr' && data.api_key === KEY;
          reply(message.id, { response_type: authed ? 'SUCCESS' : 'AUTH_ERR' });
          return;
        }
        if (!authed) {
          reply(message.id, null);
          return;
        }
        if (method === 'core.subscribe') {
          realtime();
          reply(message.id, 'sub');
          return;
        }
        if (method === 'alert.dismiss' || method === 'alert.restore') {
          if (state.readOnly) {
            const data = { error: 13, reason: 'Not authorized', errname: 'EACCES' };
            send(
              legacy
                ? { msg: 'result', id: message.id, error: data }
                : { id: message.id, error: { code: -32001, message: 'Not authorized', data } },
            );
            return;
          }
          const uuid = String(params[0]);
          if (method === 'alert.dismiss') state.dismissed.add(uuid);
          else state.dismissed.delete(uuid);
          reply(message.id, null);
          return;
        }
        const results: Record<string, unknown> = {
          'core.ping': 'pong',
          'system.info': { version: '24.10.2', hostname: 'nas', uptime_seconds: 3600, cores: 8 },
          'pool.query': [
            {
              name: 'tank',
              status: state.degraded ? 'DEGRADED' : 'ONLINE',
              healthy: !state.degraded,
              size: 1000,
              allocated: 400,
              free: 600,
              topology: {
                data: [
                  {
                    type: 'DISK',
                    disk: 'sda',
                    path: '/dev/disk/by-partuuid/p-sda',
                    status: 'ONLINE',
                    stats: { read_errors: state.diskErrors },
                    children: [],
                  },
                ],
              },
            },
          ],
          'alert.list': [
            {
              uuid: 'crit',
              level: 'CRITICAL',
              formatted: 'Disque sda en panne',
              dismissed: state.dismissed.has('crit'),
            },
          ],
          'update.check_available': { status: 'AVAILABLE', version: '24.10.2.2' },
          'disk.query': [
            {
              name: 'sda',
              model: 'WDC WD80EFZZ',
              serial: 'WD-123',
              size: 8e12,
              type: 'HDD',
              rotationrate: 5400,
              pool: 'tank',
            },
            { name: 'nvme0n1', model: 'Samsung 980', serial: 'S1', size: 5e11, type: 'SSD' },
          ],
          'disk.temperatures': { sda: 36, nvme0n1: null },
          'pool.dataset.query': [
            { id: 'tank', used: { parsed: 300, rawvalue: '300' }, available: { parsed: 450 } },
          ],
        };
        reply(message.id, results[method] ?? null);
      });
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${String(port)}`,
    state,
    calls,
    close: async () => {
      for (const client of wss.clients) client.terminate();
      wss.close();
      await new Promise<void>((resolve) =>
        server.close(() => {
          resolve();
        }),
      );
    },
  };
}

describe('transports', () => {
  let fake: Fake;
  afterEach(async () => {
    await fake.close();
  });
  const target = (url: string, user = '', apiKey = KEY) => ({
    url,
    apiKey,
    user,
    allowSelfSigned: false,
  });

  it('JSON-RPC sur /api/current en priorité', async () => {
    fake = await fakeTrueNas();
    const connection = await connectTrueNas(target(fake.url), noDns);
    expect(connection.transport).toBe('jsonrpc');
    expect(await connection.call('core.ping')).toBe('pong');
    connection.close();
    expect(fake.calls).toEqual(['jsonrpc:auth.login_with_api_key', 'jsonrpc:core.ping']);
  });

  it('24.10 : repli sur /websocket (protocole historique)', async () => {
    fake = await fakeTrueNas({ legacyOnly: true });
    const connection = await connectTrueNas(target(fake.url), noDns);
    expect(connection.transport).toBe('legacy');
    expect(await connection.call('system.info')).toMatchObject({ version: '24.10.2' });
    connection.close();
  });

  it('clé refusée : erreur d’authentification, sans repli', async () => {
    fake = await fakeTrueNas();
    await expect(connectTrueNas(target(fake.url, '', '1-faux'), noDns)).rejects.toMatchObject({
      kind: 'auth',
    });
    expect(fake.calls).toEqual(['jsonrpc:auth.login_with_api_key']);
  });

  it('utilisateur renseigné : auth.login_ex (clé liée à un compte)', async () => {
    fake = await fakeTrueNas();
    const connection = await connectTrueNas(target(fake.url, 'hubarr'), noDns);
    connection.close();
    expect(fake.calls[0]).toBe('jsonrpc:auth.login_ex');
  });

  it('injoignable : erreur réseau', async () => {
    fake = await fakeTrueNas();
    await fake.close();
    const error = await connectTrueNas(target(fake.url), noDns).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TrueNasError);
    expect((error as TrueNasError).kind).toBe('network');
    fake = await fakeTrueNas();
  });
});

describe('service', () => {
  let fake: Fake;
  let app: FastifyInstance;
  let database: AppDatabase;
  let browser: TestBrowser;
  let now: number;
  let emitted: { event: string; key: string; values: unknown }[];

  beforeEach(async () => {
    now = Date.UTC(2026, 10, 30, 12);
    emitted = [];
    fake = await fakeTrueNas();
    database = await createTestDatabase();
    applyServicePatch(database.db, 'truenas', { url: fake.url, apiKey: KEY });
    app = buildApp({
      database,
      dataDir: UNUSED_DATA_DIR,
      now: () => now,
      watchSyncIntervalMs: 0,
      ...noDns,
    });
    vi.spyOn(app.notifications, 'emit').mockImplementation((event, payload) => {
      emitted.push({ event, key: payload.key, values: payload.values });
      return Promise.resolve('sent');
    });
    await createUser(database, { email: EMAIL, password: PASSWORD, role: 'admin' });
    browser = new TestBrowser(() => app);
    expect((await browser.login({ email: EMAIL, password: PASSWORD })).statusCode).toBe(200);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await app.close();
    await fake.close();
  });

  it('aperçu : système, temps réel, pools, alertes', async () => {
    const response = await browser.get('/api/truenas');
    expect(response.statusCode).toBe(200);
    expect(trueNasOverviewSchema.parse(response.json())).toMatchObject({
      transport: 'jsonrpc',
      insecure: true,
      error: null,
      system: { hostname: 'nas', version: '24.10.2', uptimeSeconds: 3600, cores: 8 },
      cpu: { usage: 23.5, temperature: 50 },
      memory: { total: 16 * GIB, used: 12 * GIB },
      diskIo: {
        readRate: 8000,
        writeRate: 2000,
        history: [{ read: 8000, write: 2000 }],
      },
      // Capacité utile du dataset racine, pas la taille brute du pool (1000).
      pools: [
        {
          name: 'tank',
          healthy: true,
          size: 750,
          allocated: 300,
          free: 450,
          disks: [{ name: 'sda' }],
        },
      ],
      disks: [
        { name: 'nvme0n1', type: 'SSD', temperature: null, pool: null },
        { name: 'sda', model: 'WDC WD80EFZZ', temperature: 36, pool: 'tank', status: 'ONLINE' },
      ],
      alerts: [{ id: 'crit', level: 'CRITICAL' }],
      settings: { cpuPercent: 90, memoryPercent: 90, minutes: 10, hiddenInterfaces: [] },
    });
  });

  it('TrueNAS 24.10 (`/websocket`) : mémoire et température du processeur', async () => {
    await fake.close();
    fake = await fakeTrueNas({ legacyOnly: true });
    applyServicePatch(database.db, 'truenas', { url: fake.url });
    const data = trueNasOverviewSchema.parse((await browser.get('/api/truenas')).json());
    expect(data).toMatchObject({
      transport: 'legacy',
      cpu: { usage: 23.5, temperature: 50 },
      memory: { total: 16 * GIB, used: 12 * GIB },
      diskIo: { readRate: 8000, writeRate: 2000 },
    });
  });

  it('santé, « Tester », version et mise à jour', async () => {
    const health = servicesHealthResponseSchema.parse(
      (await browser.get('/api/health/services')).json(),
    );
    expect(health.services.truenas).toBe(true);
    const test = await browser.post('/api/admin/settings/test/truenas', { apiKey: '1-faux' });
    expect(test.json()).toMatchObject({ ok: false, category: 'auth' });
    expect(await app.truenas.version()).toBe('24.10.2');
    expect(await app.truenas.checkUpdate()).toEqual({
      version: '24.10.2.2',
      source: 'service',
      url: null,
    });
  });

  it('mesures et historique ; notifications (pool, alerte critique, processeur)', async () => {
    app.truenas.saveSettings({ cpuPercent: 80, minutes: 2 });
    fake.state.cpu = 95;
    await app.truenas.overview();
    // Laisse arriver un événement temps réel avec le nouveau processeur.
    await new Promise((resolve) => setTimeout(resolve, 120));
    await app.truenas.tick();
    expect(emitted.map((e) => e.key)).toEqual(['alert:crit']);
    now += 2 * 60_000;
    fake.state.degraded = true;
    await app.truenas.tick();
    // Alerte déjà notifiée : pas de rappel.
    expect(emitted.map((e) => e.key)).toEqual([
      'alert:crit',
      'pool:tank:DEGRADED',
      `cpu:${String(Date.UTC(2026, 10, 30, 12))}`,
    ]);
    expect(emitted.at(-1)?.values).toEqual({
      message: 'CPU at 95% for 2 min (threshold 80%).',
    });

    const history = trueNasHistorySchema.parse(
      (await browser.get('/api/truenas/history?range=24h')).json(),
    );
    expect(history.cpu.filter((value) => value !== null)).toEqual([95]);
    // 16 Gio : 2 libres, 2 de cache ZFS, 12 de services.
    expect(history.memoryZfsCache.filter((value) => value !== null)).toEqual([2 * GIB]);
    expect(history.memoryServices.filter((value) => value !== null)).toEqual([12 * GIB]);
    expect(history.memoryUsed.filter((value) => value !== null)).toEqual([14 * GIB]);
    expect(history.temperature.filter((value) => value !== null)).toEqual([50]);
    expect(history.netIn.filter((value) => value !== null)).toEqual([1500]);
    expect(history.netOut.filter((value) => value !== null)).toEqual([3000]);
    expect(history.diskRead?.filter((value) => value !== null)).toEqual([8000]);
    expect(history.diskWrite?.filter((value) => value !== null)).toEqual([2000]);

    // Interface masquée : signalée à la page, exclue du cumul réseau.
    app.truenas.saveSettings({ hiddenInterfaces: ['eth1'] });
    const overview = trueNasOverviewSchema.parse((await browser.get('/api/truenas')).json());
    expect(overview.interfaces.map(({ name, hidden }) => ({ name, hidden }))).toEqual([
      { name: 'eth0', hidden: false },
      { name: 'eth1', hidden: true },
    ]);
    now += 15 * 60_000;
    await app.truenas.tick();
    const next = trueNasHistorySchema.parse(
      (await browser.get('/api/truenas/history?range=24h')).json(),
    );
    expect(next.netIn.filter((value) => value !== null)).toEqual([1500, 1000]);
  });

  it('notification unique : survit au redémarrage, de nouveau après disparition', async () => {
    const keys = () => emitted.map((e) => e.key);
    await app.truenas.tick();
    now += 7 * 60 * 60_000;
    await app.truenas.tick();
    expect(keys()).toEqual(['alert:crit']);

    // Redémarrage : service neuf (rien en mémoire) sur la même base, rien de renvoyé.
    app.truenas.close();
    const restarted = new TrueNasService(app, { now: () => now, ...noDns });
    fake.state.degraded = true;
    await restarted.tick();
    await restarted.tick();
    expect(keys()).toEqual(['alert:crit', 'pool:tank:DEGRADED']);

    // Pool rétabli, alerte ignorée : oubliés ; leur retour est notifié.
    fake.state.degraded = false;
    fake.state.dismissed.add('crit');
    await restarted.tick();
    fake.state.degraded = true;
    fake.state.dismissed.delete('crit');
    await restarted.tick();
    restarted.close();
    expect(keys()).toEqual([
      'alert:crit',
      'pool:tank:DEGRADED',
      'pool:tank:DEGRADED',
      'alert:crit',
    ]);
  });

  it('alerte ignorée puis rétablie : admins, CSRF, droits de la clé d’API', async () => {
    const dismiss = await browser.post('/api/truenas/alerts/crit/dismiss', {});
    expect(dismiss.statusCode).toBe(200);
    expect(fake.state.dismissed.has('crit')).toBe(true);
    // Aperçu partagé relu : l'alerte a disparu.
    const after = trueNasOverviewSchema.parse((await browser.get('/api/truenas')).json());
    expect(after.alerts).toEqual([]);
    expect((await browser.post('/api/truenas/alerts/crit/restore', {})).statusCode).toBe(200);
    expect(fake.state.dismissed.has('crit')).toBe(false);

    // Clé d'API en lecture seule : refus traduit.
    fake.state.readOnly = true;
    const refused = await browser.post('/api/truenas/alerts/crit/dismiss', {});
    expect(refused.statusCode).toBe(403);
    expect(refused.json()).toMatchObject({
      code: 'UPSTREAM_ERROR',
      service: 'truenas',
      message: 'truenas.alert_action.forbidden',
    });

    // Sans jeton CSRF : refusé avant TrueNAS.
    const noCsrf = new TestBrowser(() => app);
    noCsrf.cookie = browser.cookie;
    expect((await noCsrf.post('/api/truenas/alerts/crit/restore', {})).statusCode).toBe(403);
    expect(fake.state.dismissed.has('crit')).toBe(false);

    // Compte sans droit d'administration, même avec l'écriture sur TrueNAS.
    const userId = await createUser(database, {
      email: 'user@example.com',
      password: PASSWORD,
      role: 'user',
    });
    grantPermissions(database, userId, { truenas: 'write' });
    const user = new TestBrowser(() => app);
    await user.login({ email: 'user@example.com', password: PASSWORD });
    expect((await user.post('/api/truenas/alerts/crit/dismiss', {})).statusCode).toBe(403);
    expect((await user.get('/api/truenas')).statusCode).toBe(200);
  });

  it('historique mémoire : mesure sans ventilation reprise comme services', async () => {
    database.db
      .insert(truenasMetrics)
      .values({ at: new Date(now - 60 * 60_000), memoryUsed: 8 * GIB, memoryTotal: 16 * GIB })
      .run();
    const history = trueNasHistorySchema.parse(
      (await browser.get('/api/truenas/history?range=24h')).json(),
    );
    expect(history.memoryServices.filter((value) => value !== null)).toEqual([8 * GIB]);
    expect(history.memoryUsed.filter((value) => value !== null)).toEqual([8 * GIB]);
    expect(history.memoryZfsCache.every((value) => value === null)).toBe(true);
  });

  it('seuils : réglage réservé aux admins, bornes', async () => {
    const saved = await browser.post('/api/truenas/settings', { memoryPercent: 85 });
    expect(saved.json()).toEqual({
      cpuPercent: 90,
      memoryPercent: 85,
      minutes: 10,
      hiddenInterfaces: [],
    });
    expect((await browser.post('/api/truenas/settings', { minutes: 0 })).statusCode).toBe(400);
  });
});

// ── Effacement des erreurs ZFS (#456) ───────────────────────────────────────

interface FakeClearApi {
  url: string;
  token: string;
  /** Corps reçus par `POST /clear`. */
  clears: unknown[];
  /** Statut forcé de `POST /clear` (400 : disque introuvable). */
  failWith: number | null;
  close(): Promise<void>;
}

/** Fausse `zpool-clear-api` : `GET /pools`, `POST /clear`, token `Bearer`. */
async function fakeClearApi(onClear: () => void): Promise<FakeClearApi> {
  const fake: FakeClearApi = {
    url: '',
    token: 'zpool-token',
    clears: [],
    failWith: null,
    close: async () => undefined,
  };
  const server = createServer((request, response) => {
    const json = (status: number, body: unknown) => {
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(JSON.stringify(body));
    };
    const auth = request.headers.authorization;
    if (auth === undefined) {
      json(403, { detail: 'Not authenticated' });
    } else if (auth !== `Bearer ${fake.token}`) {
      json(401, { detail: 'Token invalide' });
    } else if (request.method === 'GET' && request.url === '/pools') {
      json(200, { pools: ['boot-pool', 'tank'] });
    } else if (request.method === 'POST' && request.url === '/clear') {
      let raw = '';
      request.on('data', (chunk: Buffer) => {
        raw += chunk.toString();
      });
      request.on('end', () => {
        fake.clears.push(JSON.parse(raw));
        if (fake.failWith !== null) {
          json(fake.failWith, { detail: 'cannot clear errors for /dev/x on 10.0.0.5' });
          return;
        }
        onClear();
        json(200, { success: true, command: 'zpool clear', output: '' });
      });
    } else {
      json(404, { detail: 'Not Found' });
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  fake.url = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
  fake.close = () =>
    new Promise<void>((resolve) => {
      server.close(() => {
        resolve();
      });
    });
  return fake;
}

describe('effacement des erreurs ZFS (#456)', () => {
  let fake: Fake;
  let clearApi: FakeClearApi;
  let database: AppDatabase;
  let apps: FastifyInstance[];

  async function start(enabled: boolean): Promise<{ app: FastifyInstance; browser: TestBrowser }> {
    const app = buildApp({
      database,
      dataDir: UNUSED_DATA_DIR,
      watchSyncIntervalMs: 0,
      truenasZpoolClear: enabled,
      ...noDns,
    });
    apps.push(app);
    const browser = new TestBrowser(() => app);
    expect((await browser.login({ email: EMAIL, password: PASSWORD })).statusCode).toBe(200);
    return { app, browser };
  }
  const overview = async (browser: TestBrowser) =>
    trueNasOverviewSchema.parse((await browser.get('/api/truenas')).json());

  beforeEach(async () => {
    apps = [];
    fake = await fakeTrueNas();
    clearApi = await fakeClearApi(() => {
      fake.state.diskErrors = 0;
    });
    database = await createTestDatabase();
    applyServicePatch(database.db, 'truenas', { url: fake.url, apiKey: KEY });
    await createUser(database, { email: EMAIL, password: PASSWORD, role: 'admin' });
  });

  afterEach(async () => {
    for (const app of apps) await app.close();
    await fake.close();
    await clearApi.close();
  });

  it('sans la variable d’environnement : rien n’apparaît, aucune route', async () => {
    const { browser } = await start(false);
    expect((await overview(browser)).clearErrors).toBe('off');
    expect((await browser.get('/api/truenas/clear-api')).statusCode).toBe(404);
    expect((await browser.post('/api/truenas/clear-api', { url: clearApi.url })).statusCode).toBe(
      404,
    );
    expect((await browser.post('/api/truenas/disks/sda/clear', {})).statusCode).toBe(404);
  });

  it('réglages : token jamais renvoyé, vide conservé, effacé à la demande ; test', async () => {
    const { browser } = await start(true);
    expect((await overview(browser)).clearErrors).toBe('unconfigured');
    expect(
      trueNasClearApiSchema.parse((await browser.get('/api/truenas/clear-api')).json()),
    ).toEqual({ url: '', hasToken: false });
    // Test sans rien d'enregistré, puis avec les valeurs du formulaire.
    expect((await browser.post('/api/truenas/clear-api/test', {})).json()).toEqual({
      ok: false,
      category: 'unconfigured',
    });
    expect(
      (
        await browser.post('/api/truenas/clear-api/test', { url: clearApi.url, token: 'faux' })
      ).json(),
    ).toEqual({ ok: false, category: 'auth' });
    expect(
      (
        await browser.post('/api/truenas/clear-api/test', {
          url: clearApi.url,
          token: clearApi.token,
        })
      ).json(),
    ).toEqual({ ok: true, category: 'ok' });

    // Adresse invalide refusée.
    expect((await browser.post('/api/truenas/clear-api', { url: 'ftp://nas' })).statusCode).toBe(
      400,
    );
    const saved = await browser.post('/api/truenas/clear-api', {
      url: clearApi.url,
      token: clearApi.token,
    });
    expect(saved.json()).toEqual({ url: clearApi.url, hasToken: true });
    expect(JSON.stringify(saved.json())).not.toContain(clearApi.token);
    expect((await overview(browser)).clearErrors).toBe('ready');
    // Test avec les valeurs enregistrées.
    expect((await browser.post('/api/truenas/clear-api/test', {})).json()).toEqual({
      ok: true,
      category: 'ok',
    });
    // Token vide : conservé.
    expect((await browser.post('/api/truenas/clear-api', { token: '' })).json()).toEqual({
      url: clearApi.url,
      hasToken: true,
    });
    // Effacé : plus de bouton.
    expect((await browser.post('/api/truenas/clear-api', { clearToken: true })).json()).toEqual({
      url: clearApi.url,
      hasToken: false,
    });
    expect((await overview(browser)).clearErrors).toBe('unconfigured');
    const refused = await browser.post('/api/truenas/disks/sda/clear', {});
    expect(refused.statusCode).toBe(409);
    expect(refused.json()).toMatchObject({ message: 'truenas.clear.not_configured' });
  });

  it('effacement : chemin du vdev envoyé, aperçu relu ; erreurs traduites ; admins seulement', async () => {
    const { browser, app } = await start(true);
    await browser.post('/api/truenas/clear-api', { url: clearApi.url, token: clearApi.token });
    fake.state.diskErrors = 4;
    expect((await overview(browser)).disks.find((disk) => disk.name === 'sda')?.errors).toBe(4);

    const cleared = await browser.post('/api/truenas/disks/sda/clear', {});
    expect(cleared.statusCode).toBe(200);
    expect(clearApi.clears).toEqual([{ pool: 'tank', disk: '/dev/disk/by-partuuid/p-sda' }]);
    // Aperçu partagé relu : plus d'erreur.
    expect((await overview(browser)).disks.find((disk) => disk.name === 'sda')?.errors).toBe(0);

    // Disque hors pool, nom invalide.
    const unknown = await browser.post('/api/truenas/disks/nvme0n1/clear', {});
    expect(unknown.statusCode).toBe(404);
    expect(unknown.json()).toMatchObject({ message: 'truenas.clear.disk_unknown' });
    expect((await browser.post('/api/truenas/disks/..%2Fetc/clear', {})).statusCode).toBe(400);

    // Refus de l'API : son message, sans adresse.
    clearApi.failWith = 400;
    const failed = await browser.post('/api/truenas/disks/sda/clear', {});
    expect(failed.statusCode).toBe(502);
    expect(failed.json()).toMatchObject({
      code: 'UPSTREAM_ERROR',
      message: 'cannot clear errors for /dev/x on [address]',
    });
    clearApi.failWith = null;

    // Token changé côté NAS : refus traduit.
    clearApi.token = 'nouveau';
    const forbidden = await browser.post('/api/truenas/disks/sda/clear', {});
    expect(forbidden.statusCode).toBe(502);
    expect(forbidden.json()).toMatchObject({ message: 'truenas.clear.forbidden' });

    // API injoignable.
    await clearApi.close();
    const down = await browser.post('/api/truenas/disks/sda/clear', {});
    expect(down.statusCode).toBe(503);
    expect(down.json()).toMatchObject({ message: 'truenas.clear.unreachable' });

    // Sans jeton CSRF, ou compte non admin : refusé.
    const noCsrf = new TestBrowser(() => app);
    noCsrf.cookie = browser.cookie;
    expect((await noCsrf.post('/api/truenas/disks/sda/clear', {})).statusCode).toBe(403);
    const userId = await createUser(database, {
      email: 'user@example.com',
      password: PASSWORD,
      role: 'user',
    });
    grantPermissions(database, userId, { truenas: 'write' });
    const user = new TestBrowser(() => app);
    await user.login({ email: 'user@example.com', password: PASSWORD });
    expect((await user.post('/api/truenas/disks/sda/clear', {})).statusCode).toBe(403);
    expect((await user.get('/api/truenas/clear-api')).statusCode).toBe(403);
    expect((await user.post('/api/truenas/clear-api', { url: '' })).statusCode).toBe(403);
  });
});
