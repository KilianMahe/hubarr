// SPDX-License-Identifier: AGPL-3.0-or-later
// Faux TrueNAS SCALE (WebSocket), avec les deux transports :
// - `/truenas/api/current` : JSON-RPC 2.0 (25.04+), abonnement `core.subscribe`,
//   événements `collection_update` ;
// - `/truenas/websocket` : protocole historique (24.10), `connect` →
//   `connected`, `method` → `result`, `sub` → `added`.
// Sous `/truenas-2410`, seul `/websocket` répond (`/api/current` refusé) :
// installation 24.10, pour le repli du client. Clé d'API exigée
// (`auth.login_with_api_key`, ou `auth.login_ex` avec un utilisateur).
// `POST /truenas/__reset` remet l'état à zéro ; `POST /truenas/__degrade` passe
// le pool `tank` en `DEGRADED`. `alert.dismiss` et `alert.restore` changent
// l'état `dismissed` d'une alerte (#409).
//
// Fausse API d'effacement des erreurs ZFS (`zpool-clear-api`, #456), sur le
// même état : `GET /zpool-clear/health` (sans token), `GET /zpool-clear/pools`
// et `POST /zpool-clear/clear` `{ pool, disk? }` (token `Bearer` exigé). Un
// disque est désigné par son chemin (`/dev/disk/by-partuuid/…`) ; l'effacer
// remet ses erreurs à zéro (et rétablit `tank` si c'est le disque en panne).
// `POST /truenas/__disk-errors` `{ disk, errors }` donne des erreurs à un disque.

import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import type { FastifyPluginAsync } from 'fastify';
import { WebSocketServer, type WebSocket } from 'ws';

export const TRUENAS_API_KEY = '1-e2etruenaskey';
export const TRUENAS_USER = 'hubarr';
export const ZPOOL_CLEAR_TOKEN = 'e2e-zpool-clear-token';
const GIB = 1024 ** 3;
const TIB = 1024 ** 4;

interface State {
  degraded: boolean;
  /** `uuid` des alertes ignorées. */
  dismissed: Set<string>;
  /** Erreurs de lecture données à un disque (`__disk-errors`). */
  errors: Map<string, number>;
}

/** Chemin du vdev d'un disque, tel que `zpool status -P` l'affiche. */
const partuuid = (name: string) => `/dev/disk/by-partuuid/0000e2e0-${name}`;

const INITIAL_DISMISSED = ['a2'];

function disk(state: State, name: string, status = 'ONLINE', errors = 0) {
  errors += state.errors.get(name) ?? 0;
  return {
    name: `${name}1`,
    type: 'DISK',
    status,
    disk: name,
    path: partuuid(name),
    guid: String(1000 + name.length * 37 + name.charCodeAt(2)),
    stats: { read_errors: errors, write_errors: 0, checksum_errors: 0 },
    children: [],
  };
}

function pools(state: State) {
  return [
    {
      id: 1,
      name: 'tank',
      status: state.degraded ? 'DEGRADED' : 'ONLINE',
      healthy: !state.degraded,
      size: 16 * TIB,
      allocated: 9.6 * TIB,
      free: 6.4 * TIB,
      scan: {
        function: 'SCRUB',
        state: 'SCANNING',
        percentage: 42.5,
        start_time: { $date: Date.UTC(2026, 10, 30, 6) },
        end_time: null,
      },
      topology: {
        data: [
          {
            name: 'raidz1-0',
            type: 'RAIDZ1',
            status: state.degraded ? 'DEGRADED' : 'ONLINE',
            children: [
              disk(state, 'sda'),
              disk(state, 'sdb'),
              disk(state, 'sdc', state.degraded ? 'FAULTED' : 'ONLINE', state.degraded ? 12 : 0),
            ],
          },
        ],
        cache: [],
        log: [],
        spare: [],
        special: [],
        dedup: [],
      },
    },
    {
      id: 2,
      name: 'apps',
      status: 'ONLINE',
      healthy: true,
      size: 1 * TIB,
      allocated: 0.25 * TIB,
      free: 0.75 * TIB,
      scan: {
        function: 'SCRUB',
        state: 'FINISHED',
        percentage: 100,
        start_time: { $date: Date.UTC(2026, 10, 29, 0) },
        end_time: { $date: Date.UTC(2026, 10, 29, 1, 30) },
      },
      topology: { data: [disk(state, 'nvme0n1')] },
    },
  ];
}

const RESULTS: Record<string, (state: State) => unknown> = {
  'core.ping': () => 'pong',
  'system.info': () => ({
    version: '24.10.2',
    hostname: 'nas-e2e',
    uptime_seconds: 1_036_800.5,
    model: 'AMD Ryzen 5 5600G',
    cores: 12,
    physical_cores: 6,
    physmem: 32 * GIB,
  }),
  'pool.query': pools,
  // Dataset racine : capacité utile (hors parité), comme l'interface de TrueNAS.
  'pool.dataset.query': () => [
    { id: 'tank', used: { parsed: 7.8 * TIB }, available: { parsed: 2.6 * TIB } },
    { id: 'apps', used: { parsed: 0.2 * TIB }, available: { parsed: 0.7 * TIB } },
  ],
  'alert.list': (state) => [
    {
      uuid: 'a1',
      level: 'WARNING',
      // HTML, comme les alertes du vrai TrueNAS.
      formatted:
        'Des certificats expirent bientôt.<br>Certificats concernés :<ul><li>« truenas_default » dans 20 jours</li></ul>',
      klass: 'CertificateExpiring',
      dismissed: state.dismissed.has('a1'),
      datetime: { $date: Date.UTC(2026, 10, 30, 8) },
    },
    {
      uuid: 'a2',
      level: 'INFO',
      formatted: 'Alerte ignorée',
      klass: 'Test',
      dismissed: state.dismissed.has('a2'),
      datetime: { $date: Date.UTC(2026, 10, 29, 8) },
    },
  ],
  'update.check_available': () => ({ status: 'AVAILABLE', version: '24.10.2.2' }),
  'disk.query': () => [
    ...['sda', 'sdb', 'sdc'].map((name, i) => ({
      name,
      model: 'WDC WD80EFZZ-68BTXN0',
      serial: `WD-CA0${String(i + 1)}E2E`,
      size: 8 * TIB,
      type: 'HDD',
      rotationrate: 5400,
      pool: 'tank',
    })),
    {
      name: 'nvme0n1',
      model: 'Samsung SSD 980 1TB',
      serial: 'S64DNE0E2E',
      size: 1 * TIB,
      type: 'SSD',
      rotationrate: null,
      pool: 'apps',
    },
  ],
  'disk.temperatures': () => ({ sda: 36, sdb: 37, sdc: 41, nvme0n1: 44 }),
  'interface.query': () => [
    {
      id: 'enp5s0',
      name: 'enp5s0',
      state: {
        link_state: 'LINK_STATE_UP',
        aliases: [{ type: 'INET', address: '192.168.1.22', netmask: 24 }],
      },
    },
  ],
};

/** `reporting.realtime` : forme de 25.04+ (JSON-RPC) et forme de 24.10 (`/websocket`). */
const IFACE = {
  enp5s0: {
    link_state: 'LINK_STATE_UP',
    speed: 1000,
    received_bytes_rate: 41_000,
    sent_bytes_rate: 58_500,
  },
};
/** Débits cumulés des disques (octets/s), même forme en 24.10 et 25.04+. */
const DISKS = {
  busy: 12.5,
  read_ops: 310,
  read_bytes: 84_000_000,
  write_ops: 95,
  write_bytes: 21_500_000,
};
const REALTIME = {
  cpu: {
    cpu: { usage: 23.5, temp: 48.2 },
    ...Object.fromEntries(
      Array.from({ length: 12 }, (_, i) => [
        `cpu${String(i)}`,
        { usage: 10 + i * 3, temp: 40 + (i % 6) },
      ]),
    ),
  },
  memory: {
    physical_memory_total: 32 * GIB,
    physical_memory_available: 12 * GIB,
    arc_size: 8 * GIB,
  },
  interfaces: IFACE,
  disks: DISKS,
};
const REALTIME_2410 = {
  cpu: {
    average: { usage: 23.5, idle: 76.5 },
    ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [String(i), { usage: 10 + i * 3 }])),
    temperature_celsius: Object.fromEntries(
      Array.from({ length: 6 }, (_, i) => [`cpu${String(i)}`, 43 + i]),
    ),
  },
  memory: { classes: { arc: 8 * GIB, apps: 4 * GIB, unused: 4 * GIB }, extra: {} },
  virtual_memory: { total: 32 * GIB, available: 12 * GIB, percent: 62.5 },
  interfaces: IFACE,
  disks: DISKS,
};

/** Une session : authentification puis appels ; `legacy` pour le protocole historique. */
function serve(socket: WebSocket, legacy: boolean, state: State): void {
  let authenticated = false;
  let timer: NodeJS.Timeout | null = null;
  const send = (message: object) => {
    socket.send(JSON.stringify(legacy ? message : { jsonrpc: '2.0', ...message }));
  };
  const reply = (id: unknown, result: unknown) => {
    send(legacy ? { msg: 'result', id, result } : { id, result });
  };
  const fail = (id: unknown, code: number, errno: number, reason: string) => {
    send(
      legacy
        ? { msg: 'result', id, error: { error: errno, reason, errname: 'EACCES' } }
        : {
            id,
            error: { code, message: reason, data: { error: errno, reason, errname: 'EACCES' } },
          },
    );
  };
  const realtime = () => {
    timer ??= setInterval(() => {
      send(
        legacy
          ? { msg: 'added', collection: 'reporting.realtime', fields: REALTIME_2410 }
          : {
              method: 'collection_update',
              params: { msg: 'added', collection: 'reporting.realtime', fields: REALTIME },
            },
      );
    }, 500);
  };
  socket.on('close', () => {
    if (timer !== null) clearInterval(timer);
  });
  socket.on('message', (raw: Buffer) => {
    let message: Record<string, unknown>;
    try {
      message = JSON.parse(raw.toString()) as Record<string, unknown>;
    } catch {
      return;
    }
    if (legacy && message.msg === 'connect') {
      send({ msg: 'connected', session: 'e2e' });
      return;
    }
    if (legacy && message.msg === 'sub') {
      if (authenticated) realtime();
      return;
    }
    const { id } = message;
    const method = typeof message.method === 'string' ? message.method : '';
    const params = Array.isArray(message.params) ? (message.params as unknown[]) : [];
    if (method === 'auth.login_with_api_key') {
      authenticated = params[0] === TRUENAS_API_KEY;
      reply(id, authenticated);
      return;
    }
    if (method === 'auth.login_ex') {
      const data = (params[0] ?? {}) as Record<string, unknown>;
      authenticated = data.username === TRUENAS_USER && data.api_key === TRUENAS_API_KEY;
      reply(id, { response_type: authenticated ? 'SUCCESS' : 'AUTH_ERR' });
      return;
    }
    if (!authenticated) {
      fail(id, -32001, 13, 'Not authenticated');
      return;
    }
    if (method === 'core.subscribe') {
      realtime();
      reply(id, 'sub-1');
      return;
    }
    if (method === 'alert.dismiss' || method === 'alert.restore') {
      const uuid = typeof params[0] === 'string' ? params[0] : '';
      if (method === 'alert.dismiss') state.dismissed.add(uuid);
      else state.dismissed.delete(uuid);
      reply(id, null);
      return;
    }
    const result = RESULTS[method];
    if (result === undefined) {
      send(
        legacy
          ? { msg: 'result', id, error: { error: 22, reason: 'Method does not exist' } }
          : { id, error: { code: -32601, message: 'Method not found' } },
      );
      return;
    }
    reply(id, result(state));
  });
}

export const trueNasMock: FastifyPluginAsync = async (app) => {
  const state: State = {
    degraded: false,
    dismissed: new Set(INITIAL_DISMISSED),
    errors: new Map(),
  };
  const wss = new WebSocketServer({ noServer: true });

  app.post('/truenas/__reset', async () => {
    state.degraded = false;
    state.dismissed = new Set(INITIAL_DISMISSED);
    state.errors = new Map();
    return { ok: true };
  });
  app.post<{ Body: { disk?: unknown; errors?: unknown } }>(
    '/truenas/__disk-errors',
    async (request) => {
      const { disk: name, errors } = request.body;
      if (typeof name === 'string' && typeof errors === 'number') state.errors.set(name, errors);
      return { ok: true };
    },
  );

  // Fausse `zpool-clear-api`.
  const POOLS: Record<string, string[]> = { tank: ['sda', 'sdb', 'sdc'], apps: ['nvme0n1'] };
  app.get('/zpool-clear/health', async () => ({ status: 'ok' }));
  app.addHook('onRequest', async (request, reply) => {
    const path = request.url.split('?')[0] ?? '';
    if (!path.startsWith('/zpool-clear/') || path === '/zpool-clear/health') return;
    const header = request.headers.authorization;
    if (header === undefined) return reply.code(403).send({ detail: 'Not authenticated' });
    if (header !== `Bearer ${ZPOOL_CLEAR_TOKEN}`)
      return reply.code(401).send({ detail: 'Token invalide' });
  });
  app.get('/zpool-clear/pools', async () => ({ pools: ['boot-pool', ...Object.keys(POOLS)] }));
  app.post<{ Body: { pool?: unknown; disk?: unknown } }>(
    '/zpool-clear/clear',
    async (request, reply) => {
      const { pool, disk: device } = request.body;
      const members = typeof pool === 'string' ? POOLS[pool] : undefined;
      if (members === undefined) return reply.code(404).send({ detail: 'Pool inconnu' });
      const targets =
        device === undefined || device === null
          ? members
          : members.filter((name) => partuuid(name) === device);
      if (targets.length === 0)
        return reply.code(400).send({ detail: `cannot clear errors for ${String(device)}` });
      for (const name of targets) {
        state.errors.delete(name);
        if (name === 'sdc') state.degraded = false;
      }
      return {
        success: true,
        command: `zpool clear ${pool as string}${typeof device === 'string' ? ` ${device}` : ''}`,
        output: '',
      };
    },
  );

  app.post('/truenas/__degrade', async () => {
    state.degraded = true;
    return { ok: true };
  });

  app.server.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    const path = (request.url ?? '').split('?')[0] ?? '';
    // Les autres WebSocket (faux Plex) ont leur propre écouteur.
    if (!path.startsWith('/truenas')) return;
    const match = /^\/(truenas|truenas-2410)\/(api\/current|websocket)$/.exec(path);
    if (match === null || (match[1] === 'truenas-2410' && match[2] === 'api/current')) {
      socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      serve(ws, match[2] === 'websocket', state);
    });
  });
  app.addHook('onClose', async () => {
    for (const client of wss.clients) client.terminate();
    wss.close();
  });
};
