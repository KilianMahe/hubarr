// SPDX-License-Identifier: AGPL-3.0-or-later
// Faux Glances (ticket #398) : API REST v5 (`/glances/api/5/<plugin>`), formes
// relevées sur Glances 5.0.0 (plugins « scalaires » en objet direct, plugins
// « liste » en `{ data: [...] }`, `_levels`, `time_since_update`). Machine en
// `network_mode: host` avec la racine montée en `/rootfs` : interfaces
// réelles et virtuelles, volumes et fichiers montés par Docker, disques et
// partitions, capteurs dont un seuil aberrant, aucun GPU, huit conteneurs
// dont un arrêté, douze processus (dont un thread noyau et un zombie), alertes
// en cours (charge, volume presque plein) et terminées (processeur,
// température). Mot de passe (utilisateur `glances`) exigé en Basic.
// `/glances-v4` ne sert que l'API v4 (Glances trop ancien : 404 sur `/api/5`).
// `POST /glances/__reset` remet l'état à zéro (aucun état modifiable).

import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';

export const GLANCES_USER = 'glances';
export const GLANCES_PASSWORD = 'e2e-glances-pass';

const levels = { _levels: {} };
const since = { time_since_update: 2.01 };

/** Démarrage d'un conteneur il y a `seconds` secondes (epoch, comme `started_at`). */
const startedAgo = (seconds: number) => Math.floor(Date.now() / 1000) - seconds;

function container(
  name: string,
  image: string,
  status: string,
  values: {
    cpu: number;
    memory: number;
    rx: number;
    tx: number;
    read: number;
    write: number;
    started: number;
  },
) {
  return {
    engine: 'docker',
    engine_url: null,
    name,
    // Identifiant de 64 caractères hexadécimaux, stable par nom.
    id: Buffer.from(name).toString('hex').padEnd(64, '0').slice(0, 64),
    image: [image],
    status,
    created: '2026-12-01T04:04:22.171899967Z',
    command: '/init',
    io_rx: values.read,
    io_wx: values.write,
    cpu_percent: values.cpu,
    memory_percent: (values.memory / 33_688_055_808) * 100,
    network_rx: values.rx,
    network_tx: values.tx,
    ports: '',
    started_at: status === 'exited' ? 0 : startedAgo(values.started),
    cpu_limit: 8.0,
    memory_usage: values.memory + 2_000_000,
    memory_inactive_file: 2_000_000,
    memory_limit: 33_688_055_808,
    memory_usage_no_cache: values.memory,
  };
}

/** Processus de `processlist` : `io` = octets lus et écrits depuis le relevé précédent. */
function processEntry(
  pid: number,
  name: string,
  cmdline: string[],
  values: {
    user: string;
    status?: string;
    cpu: number;
    rss: number;
    memory: number;
    threads: number;
    io?: [number, number];
  },
) {
  const [read, write] = values.io ?? [0, 0];
  return {
    status: values.status ?? 'S',
    memory_info: {
      rss: values.rss,
      vms: values.rss * 3,
      shared: 0,
      text: 0,
      lib: 0,
      data: 0,
      dirty: 0,
    },
    num_threads: values.threads,
    // [lus, écrits, lus avant, écrits avant, valide] ; invalide sans droit de lecture.
    io_counters: values.io
      ? [1_000_000 + read, 2_000_000 + write, 1_000_000, 2_000_000, 1]
      : [0, 0, 0, 0, 0],
    cpu_num: 0,
    cpu_percent: values.cpu,
    name,
    memory_percent: values.memory,
    cpu_times: { user: 1, system: 1, children_user: 0, children_system: 0, iowait: 0 },
    gids: { real: 0, effective: 0, saved: 0 },
    nice: 0,
    pid,
    key: 'pid',
    time_since_update: 2,
    // Glances complète la ligne de commande par des chaînes vides.
    cmdline: [...cmdline, '', ''],
    username: values.user,
  };
}

/** Alerte de `alert`, `minutes` minutes plus tôt. */
function alertEntry(
  minutes: number,
  plugin: string,
  field: string,
  key: string | null,
  level: string,
  previous: string | null,
  value: number,
  top?: string[],
) {
  return {
    ts: new Date(Date.now() - minutes * 60_000).toISOString().replace('Z', '+00:00'),
    plugin,
    key,
    field,
    level,
    previous_level: previous,
    value,
    prominent: plugin === 'cpu',
    is_initial: false,
    hostname: '0ebac6e0f494',
    ...(top ? { top, top_sort: 'cpu_percent' } : {}),
  };
}

function plugins(): Record<string, unknown> {
  const percpu = [12.5, 30.1, 8.4, 5.2, 66.0, 9.9, 4.1, 7.3].map((total, cpu_number) => ({
    cpu_number,
    total,
    level: 'ok',
  }));
  return {
    version: { version: '5.0.0', ...since, ...levels },
    pluginslist: [
      'containers',
      'core',
      'cpu',
      'diskio',
      'fs',
      'gpu',
      'load',
      'mem',
      'memswap',
      'network',
      'processcount',
      'processlist',
      'quicklook',
      'sensors',
      'system',
      'uptime',
      'version',
    ],
    system: {
      os_name: 'Linux',
      hostname: '0ebac6e0f494',
      platform: '64bit',
      linux_distro: 'Alpine Linux 3.24.4',
      os_version: '6.12.8-production',
      hr_name: 'Alpine Linux 3.24.4 64bit / Linux 6.12.8-production',
      ...since,
      ...levels,
    },
    uptime: { seconds: 1_209_600 + 3_600 * 5, ...since, ...levels },
    core: { phys: 4, log: 8, ...since, ...levels },
    quicklook: {
      cpu: 18.6,
      percpu,
      mem: 52.4,
      swap: 12.5,
      cpu_log_core: 8,
      load: 21.5,
      cpu_phys_core: 4,
      cpu_hz_current: 3_400_000_000,
      cpu_hz: 3_600_000_000,
      cpu_name: 'Intel(R) Core(TM) i7-7700 CPU @ 3.60GHz',
      ...since,
      ...levels,
    },
    cpu: {
      user: 12.1,
      system: 4.3,
      idle: 81.4,
      nice: 0.2,
      iowait: 1.6,
      irq: 0.0,
      steal: 0.0,
      guest: 0.0,
      total: 18.6,
      ctx_switches: 19423.0,
      interrupts: 11508.5,
      soft_interrupts: 10188.8,
      syscalls: 0.0,
      cpucore: 8,
      ...since,
      _levels: { total: { level: 'ok', prominent: true } },
    },
    load: {
      min1: 1.72,
      min5: 1.35,
      min15: 1.08,
      cpucore: 8,
      ...since,
      _levels: { min15: { level: 'ok', prominent: true } },
    },
    mem: {
      total: 33_688_055_808,
      available: 16_034_242_560,
      percent: 52.4,
      used: 17_653_813_248,
      free: 6_442_450_944,
      active: 9_000_000_000,
      inactive: 12_000_000_000,
      buffers: 925_696,
      cached: 9_591_791_616,
      shared: 1_940_213_760,
      slab: 1_849_740_800,
      ...since,
      _show_available: false,
      _levels: { percent: { level: 'ok', prominent: true } },
    },
    memswap: {
      total: 8_589_934_592,
      used: 1_073_741_824,
      free: 7_516_192_768,
      percent: 12.5,
      sin: 0.0,
      sout: 0.0,
      ...since,
      ...levels,
    },
    fs: {
      data: [
        {
          mnt_point: '/etc/hosts',
          device_name: '/dev/sda2',
          fs_type: 'ext4',
          options: 'rw,relatime',
          size: 491_180_957_696,
          used: 123_456_789_504,
          free: 367_724_168_192,
          percent: 25.1,
        },
        {
          mnt_point: '/rootfs',
          device_name: '/dev/sda2',
          fs_type: 'ext4',
          options: 'ro,relatime',
          size: 491_180_957_696,
          used: 123_456_789_504,
          free: 367_724_168_192,
          percent: 25.1,
        },
        {
          mnt_point: '/rootfs/mnt/media',
          device_name: 'tank/media',
          fs_type: 'zfs',
          options: 'ro,noatime',
          size: 16_000_900_661_248,
          used: 14_720_828_608_348,
          free: 1_280_072_052_900,
          percent: 92.0,
        },
      ],
      ...since,
      free_space: false,
      ...levels,
      _key: 'mnt_point',
    },
    diskio: {
      data: [
        ['sda', 0, 1_048_576],
        ['sda1', 0, 0],
        ['sda2', 0, 1_048_576],
        ['sdb', 52_428_800, 4_096],
        ['sdb1', 52_428_800, 4_096],
        ['nvme0n1', 2_097_152, 262_144],
        ['nvme0n1p1', 2_097_152, 262_144],
        ['loop0', 0, 0],
      ].map(([disk_name, read_bytes, write_bytes]) => ({
        disk_name,
        read_count: 0.0,
        write_count: 0.0,
        read_bytes,
        write_bytes,
        read_count_cumul: 2302542,
        write_count_cumul: 139086435,
        read_bytes_cumul: 103703975936,
        write_bytes_cumul: 1884615499776,
        read_time: 0.0,
        write_time: 0.0,
        hidden: false,
        read_latency: 0,
        write_latency: 0,
      })),
      ...since,
      ...levels,
      _key: 'disk_name',
    },
    network: {
      data: [
        ['lo', 1_024, 1_024, true],
        ['eno1', 12_582_912, 1_572_864, true],
        ['eno2', 0, 0, false],
        ['docker0', 2_048, 2_048, true],
        ['br-1a2b3c4d5e6f', 4_096, 4_096, true],
        ['veth1a2b3c4', 8_192, 8_192, true],
      ].map(([interface_name, bytes_recv, bytes_sent, is_up]) => ({
        interface_name,
        bytes_recv,
        bytes_sent,
        bytes_recv_cumul: 12_170_674_000,
        bytes_sent_cumul: 10_874_321_000,
        errors_in: 0.0,
        errors_out: 0.0,
        dropped_in: 0.0,
        dropped_out: 0.0,
        bytes_speed_rate_per_sec: 125_000_000.0,
        is_up,
        hidden: false,
      })),
      ...since,
      ...levels,
      _key: 'interface_name',
    },
    sensors: {
      data: [
        {
          label: 'Package id 0',
          unit: 'C',
          value: 54,
          warning: 80,
          critical: 100,
          type: 'temperature_core',
        },
        {
          label: 'Core 0',
          unit: 'C',
          value: 52,
          warning: 80,
          critical: 100,
          type: 'temperature_core',
        },
        {
          label: 'Core 1',
          unit: 'C',
          value: 54,
          warning: 80,
          critical: 100,
          type: 'temperature_core',
        },
        {
          label: 'Core 2',
          unit: 'C',
          value: 49,
          warning: 80,
          critical: 100,
          type: 'temperature_core',
        },
        {
          label: 'Core 3',
          unit: 'C',
          value: 51,
          warning: 80,
          critical: 100,
          type: 'temperature_core',
        },
        {
          label: 'Composite',
          unit: 'C',
          value: 38,
          warning: 82,
          critical: 84,
          type: 'temperature_core',
        },
        {
          label: 'Sensor 1',
          unit: 'C',
          value: 38,
          warning: 65261,
          critical: 65261,
          type: 'temperature_core',
        },
        {
          label: 'cpu_fan',
          unit: 'R',
          value: 1150,
          warning: null,
          critical: null,
          type: 'fan_speed',
        },
      ],
      ...since,
      ...levels,
      _key: 'label',
    },
    gpu: { data: [], ...since, ...levels, _key: 'gpu_id' },
    containers: {
      data: [
        container('radarr', 'lscr.io/linuxserver/radarr:latest', 'healthy', {
          cpu: 2.4,
          memory: 412_000_000,
          rx: 2_048,
          tx: 1_024,
          read: 0,
          write: 4_096,
          started: 259_200 + 18_000,
        }),
        container('sonarr', 'lscr.io/linuxserver/sonarr:latest', 'running', {
          cpu: 1.1,
          memory: 389_000_000,
          rx: 1_024,
          tx: 512,
          read: 0,
          write: 0,
          started: 259_200 + 18_000,
        }),
        container('plex', 'plexinc/pms-docker:latest', 'running', {
          cpu: 142.6,
          memory: 2_147_483_648,
          rx: 524_288,
          tx: 6_291_456,
          read: 52_428_800,
          write: 0,
          started: 3_600 * 5 + 720,
        }),
        container('qbittorrent', 'lscr.io/linuxserver/qbittorrent:latest', 'running', {
          cpu: 8.2,
          memory: 152_338_432,
          rx: 12_582_912,
          tx: 1_048_576,
          read: 0,
          write: 12_582_912,
          started: 259_200,
        }),
        container('gluetun', 'qmcgaw/gluetun:latest', 'healthy', {
          cpu: 15.5,
          memory: 82_444_288,
          rx: 12_582_912,
          tx: 1_572_864,
          read: 0,
          write: 0,
          started: 259_200,
        }),
        container('hubarr', 'naroner/hubarr:latest', 'running', {
          cpu: 0.8,
          memory: 168_000_000,
          rx: 4_096,
          tx: 8_192,
          read: 0,
          write: 2_048,
          started: 720,
        }),
        container('glances', 'nicolargo/glances:latest-full', 'running', {
          cpu: 3.2,
          memory: 98_000_000,
          rx: 0,
          tx: 0,
          read: 0,
          write: 0,
          started: 259_200,
        }),
        container('backup', 'restic/restic:latest', 'exited', {
          cpu: 0,
          memory: 0,
          rx: 0,
          tx: 0,
          read: 0,
          write: 0,
          started: 0,
        }),
      ],
      ...since,
      disable_stats: ['command'],
      max_name_size: 20,
      ...levels,
      _key: 'name',
    },
    processcount: {
      total: 12,
      running: 2,
      sleeping: 9,
      thread: 214,
      pid_max: 4_194_304,
      ...since,
      sort_key: 'cpu_percent',
      auto_sort: true,
      ...levels,
    },
    processlist: {
      data: [
        processEntry(
          4211,
          'Plex Transcoder',
          ['/usr/lib/plexmediaserver/Plex Transcoder', '-i', '/data/films/Dune.mkv'],
          {
            user: 'abc',
            status: 'R',
            cpu: 138.4,
            rss: 1_288_490_188,
            memory: 8.1,
            threads: 24,
            io: [104_857_600, 0],
          },
        ),
        processEntry(3120, 'Plex Media Server', ['/usr/lib/plexmediaserver/Plex Media Server'], {
          user: 'abc',
          cpu: 4.2,
          rss: 858_993_459,
          memory: 5.4,
          threads: 61,
          io: [2_048, 4_096],
        }),
        processEntry(2210, 'qbittorrent-nox', ['/usr/bin/qbittorrent-nox', '--webui-port=8080'], {
          user: 'abc',
          cpu: 7.9,
          rss: 152_338_432,
          memory: 0.9,
          threads: 31,
          io: [0, 25_165_824],
        }),
        processEntry(1890, 'Radarr', ['/app/radarr/bin/Radarr', '-nobrowser', '-data=/config'], {
          user: 'abc',
          cpu: 2.3,
          rss: 412_000_000,
          memory: 2.6,
          threads: 38,
          io: [0, 8_192],
        }),
        processEntry(1891, 'Sonarr', ['/app/sonarr/bin/Sonarr', '-nobrowser', '-data=/config'], {
          user: 'abc',
          cpu: 1.0,
          rss: 389_000_000,
          memory: 2.4,
          threads: 36,
          io: [0, 0],
        }),
        processEntry(1502, 'node', ['node', '/app/apps/server/dist/main.js'], {
          user: 'hubarr',
          cpu: 0.8,
          rss: 168_000_000,
          memory: 1.0,
          threads: 11,
          io: [0, 2_048],
        }),
        processEntry(1450, 'python3.14', ['/venv/bin/python3.14', '-m', 'glances', '-w'], {
          user: 'root',
          status: 'R',
          cpu: 3.1,
          rss: 98_000_000,
          memory: 0.6,
          threads: 9,
          io: [4_096, 0],
        }),
        processEntry(1201, 'gluetun-entrypoint', ['/gluetun-entrypoint'], {
          user: 'root',
          cpu: 0.4,
          rss: 41_000_000,
          memory: 0.3,
          threads: 14,
        }),
        processEntry(980, 'dockerd', ['/usr/bin/dockerd', '-H', 'fd://'], {
          user: 'root',
          cpu: 1.6,
          rss: 120_000_000,
          memory: 0.8,
          threads: 42,
          io: [0, 16_384],
        }),
        processEntry(1, 'systemd', ['/sbin/init'], {
          user: 'root',
          cpu: 0,
          rss: 12_000_000,
          memory: 0.1,
          threads: 1,
        }),
        processEntry(87, 'kworker/u16:2', [], {
          user: 'root',
          status: 'I',
          cpu: 0.2,
          rss: 0,
          memory: 0,
          threads: 1,
        }),
        processEntry(3999, 'ffprobe', [], {
          user: 'abc',
          status: 'Z',
          cpu: 0,
          rss: 0,
          memory: 0,
          threads: 1,
        }),
      ],
      ...since,
      cpucore: 8,
      disable_virtual_memory: false,
      ...levels,
    },
    // Changements de niveau, du plus ancien au plus récent (ordre de Glances).
    alert: [
      alertEntry(1_440, 'fs', 'used', '/rootfs/mnt/media', 'careful', 'ok', 92.4),
      alertEntry(180, 'cpu', 'total', null, 'critical', 'ok', 97.2, ['Plex Transcoder', 'dockerd']),
      alertEntry(170, 'cpu', 'total', null, 'ok', 'critical', 21.4),
      alertEntry(120, 'sensors', 'value', 'Tctl', 'warning', 'ok', 82),
      alertEntry(110, 'sensors', 'value', 'Tctl', 'ok', 'warning', 61),
      alertEntry(40, 'load', 'min5', null, 'warning', 'ok', 9.84),
    ],
  };
}

function authorized(request: FastifyRequest): boolean {
  const expected = `Basic ${Buffer.from(`${GLANCES_USER}:${GLANCES_PASSWORD}`).toString('base64')}`;
  return request.headers.authorization === expected;
}

function deny(reply: FastifyReply) {
  return reply
    .code(401)
    .header('www-authenticate', 'Basic realm="Glances"')
    .send({ detail: 'Incorrect username or password' });
}

export const glancesMock: FastifyPluginAsync = async (app) => {
  app.post('/__reset', () => ({ ok: true }));
  app.get<{ Params: { plugin: string } }>('/api/5/:plugin', (request, reply) => {
    if (!authorized(request)) return deny(reply);
    const data = plugins()[request.params.plugin];
    if (data === undefined)
      return reply.code(404).send({ detail: `Unknown plugin ${request.params.plugin}` });
    return data;
  });
};

/** Glances 4 : seule l'API v4 existe, `/api/5/*` répond 404. */
export const glancesV4Mock: FastifyPluginAsync = async (app) => {
  app.get('/api/4/version', () => '4.3.1');
  app.get('/api/5/*', (_request, reply) => reply.code(404).send({ detail: 'Not Found' }));
};
