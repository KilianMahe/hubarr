// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Hôte (ticket #397) : lecteurs de `/proc`, `/sys` et du cgroup sur des
// fichiers d'exemple, service (aperçu, débits entre deux relevés, mesures,
// cumul horaire, historique, notifications) et routes (admins seulement,
// CSRF sur les réglages).

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { hostHistorySchema, hostOverviewSchema, hostSettingsSchema } from '@hubarr/shared';
import { sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../../src/app';
import type { AppDatabase } from '../../../src/db/client';
import {
  cgroupMemory,
  cpuPercent,
  cpuTemperatures,
  networkMode,
  parseCgroupCpu,
  parseCgroupLimit,
  parseCpuInfo,
  parseLoadAvg,
  parseMemInfo,
  parseMounts,
  parseNetDev,
  parseProcStat,
  parseUptime,
  readSensors,
  type HostPaths,
} from '../../../src/modules/host/readers';
import { HostService } from '../../../src/modules/host/service';
import {
  TestBrowser,
  UNUSED_DATA_DIR,
  createTempDir,
  createTestDatabase,
  createUser,
  demoteUser,
} from '../../helpers';

const KIB = 1024;
const GIB = 1024 ** 3;
const MINUTE = 60_000;

const STAT_A = `cpu  1000 0 1000 8000 0 0 0 0 0 0
cpu0 500 0 500 4000 0 0 0 0 0 0
cpu1 500 0 500 4000 0 0 0 0 0 0
intr 1 2 3
`;
// +1000 actifs (dont 900 sur cpu0) et +1000 inactifs : 50 % au total.
const STAT_B = `cpu  1500 0 1500 9000 0 0 0 0 0 0
cpu0 950 0 950 4100 0 0 0 0 0 0
cpu1 550 0 550 4900 0 0 0 0 0 0
`;
const MEMINFO = `MemTotal:       16777216 kB
MemFree:         2097152 kB
MemAvailable:    8388608 kB
Buffers:          102400 kB
Cached:          5000000 kB
SwapTotal:       4194304 kB
SwapFree:        3145728 kB
`;
const NETDEV = (
  rx: number,
  tx: number,
) => `Inter-|   Receive                                                |  Transmit
 face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets errs drop fifo colls carrier compressed
    lo: 999999       10    0    0    0     0          0         0   999999      10    0    0    0     0       0          0
  eth0: ${String(rx)}    100    0    0    0     0          0         0 ${String(tx)}     100    0    0    0     0       0          0
`;
const CPUINFO = `processor	: 0
model name	: Intel(R) Core(TM) i5-8500T CPU @ 2.10GHz
physical id	: 0
core id		: 0

processor	: 1
model name	: Intel(R) Core(TM) i5-8500T CPU @ 2.10GHz
physical id	: 0
core id		: 1
`;

describe('lecteurs', () => {
  it('/proc/stat : utilisation globale et par thread entre deux relevés', () => {
    const a = parseProcStat(STAT_A);
    const b = parseProcStat(STAT_B);
    expect(a.threads).toHaveLength(2);
    expect(cpuPercent(a.all ?? undefined, b.all ?? { busy: 0, total: 0 })).toBe(50);
    expect(cpuPercent(a.threads[0], b.threads[0] ?? { busy: 0, total: 0 })).toBe(90);
    expect(cpuPercent(a.threads[1], b.threads[1] ?? { busy: 0, total: 0 })).toBe(10);
    expect(cpuPercent(undefined, { busy: 1, total: 2 })).toBeNull();
  });

  it('/proc/meminfo : utilisée = total − disponible, cache = disponible − libre, swap', () => {
    expect(parseMemInfo(MEMINFO)).toEqual({
      total: 16 * GIB,
      used: 8 * GIB,
      cache: 6 * GIB,
      free: 2 * GIB,
      swapTotal: 4 * GIB,
      swapUsed: 1 * GIB,
    });
    // Ancien noyau sans MemAvailable : libre + tampons + cache.
    expect(
      parseMemInfo('MemTotal: 1000 kB\nMemFree: 100 kB\nBuffers: 50 kB\nCached: 250 kB'),
    ).toMatchObject({
      used: 600 * KIB,
      cache: 300 * KIB,
      swapUsed: null,
    });
    expect(parseMemInfo('')).toMatchObject({ total: null, used: null });
  });

  it('/proc/net/dev, /proc/cpuinfo, /proc/loadavg, /proc/uptime', () => {
    expect(parseNetDev(NETDEV(1000, 2000)).get('eth0')).toEqual({ rx: 1000, tx: 2000 });
    expect(parseCpuInfo(CPUINFO)).toEqual({
      model: 'Intel(R) Core(TM) i5-8500T CPU @ 2.10GHz',
      threads: 2,
      physicalCores: 2,
    });
    expect(parseLoadAvg('0.52 0.61 0.70 2/345 6789\n')).toEqual({
      one: 0.52,
      five: 0.61,
      fifteen: 0.7,
    });
    expect(parseLoadAvg('')).toBeNull();
    expect(parseUptime('3600.42 7000.00\n')).toBe(3600);
  });

  it('montages : ni systèmes virtuels, ni fichiers de Docker, chemins décodés', () => {
    expect(
      parseMounts(
        [
          'overlay / overlay rw 0 0',
          'proc /proc proc rw 0 0',
          'tmpfs /dev tmpfs rw 0 0',
          '/dev/sda1 /data ext4 rw 0 0',
          '/dev/sda1 /etc/hosts ext4 rw 0 0',
          'tank/media /mnt/m\\040edia zfs rw 0 0',
          'cgroup /sys/fs/cgroup cgroup2 ro 0 0',
        ].join('\n'),
      ),
    ).toEqual([
      { mount: '/', type: 'overlay' },
      { mount: '/data', type: 'ext4' },
      { mount: '/mnt/m edia', type: 'zfs' },
    ]);
  });

  it('cgroup v2 : temps processeur, mémoire sans le cache inactif, limite', () => {
    expect(parseCgroupCpu('usage_usec 123456\nuser_usec 1\n')).toBe(123456);
    expect(cgroupMemory('1000000\n', 'anon 10\ninactive_file 400000\n')).toBe(600000);
    expect(cgroupMemory(null, null)).toBeNull();
    expect(parseCgroupLimit('max\n')).toBeNull();
    expect(parseCgroupLimit('2147483648\n')).toBe(2 * GIB);
  });

  it('réseau : conteneur si toutes les interfaces sont des veth, hôte sinon', () => {
    expect(
      networkMode([
        { name: 'lo', linkUp: null, veth: false },
        { name: 'eth0', linkUp: true, veth: true },
      ]),
    ).toBe('container');
    expect(
      networkMode([
        { name: 'enp3s0', linkUp: true, veth: false },
        { name: 'veth12', linkUp: true, veth: true },
      ]),
    ).toBe('host');
  });

  describe('capteurs', () => {
    let dir: ReturnType<typeof createTempDir>;
    beforeEach(() => {
      dir = createTempDir();
    });
    afterEach(() => {
      dir.remove();
    });

    const write = (path: string, content: string) => {
      const file = join(dir.path, path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, content);
    };
    const paths = (): HostPaths => ({ proc: '', sys: dir.path, cgroup: '' });

    it('hwmon : boîtier du processeur, cœurs dans l’ordre, seuils aberrants ignorés', async () => {
      write('class/hwmon/hwmon1/name', 'coretemp\n');
      write('class/hwmon/hwmon1/temp1_input', '52000\n');
      write('class/hwmon/hwmon1/temp1_label', 'Package id 0\n');
      write('class/hwmon/hwmon1/temp1_crit', '100000\n');
      write('class/hwmon/hwmon1/temp2_input', '48000\n');
      write('class/hwmon/hwmon1/temp2_label', 'Core 0\n');
      write('class/hwmon/hwmon1/temp10_input', '50500\n');
      write('class/hwmon/hwmon1/temp10_label', 'Core 1\n');
      write('class/hwmon/hwmon2/name', 'nvme\n');
      write('class/hwmon/hwmon2/temp1_input', '41850\n');
      write('class/hwmon/hwmon2/temp1_label', 'Composite\n');
      write('class/hwmon/hwmon2/temp1_crit', '65261850\n');
      // Zones thermiques ignorées quand hwmon répond.
      write('class/thermal/thermal_zone0/type', 'x86_pkg_temp\n');
      write('class/thermal/thermal_zone0/temp', '99000\n');
      const sensors = await readSensors(paths());
      expect(sensors.map((sensor) => [sensor.label, sensor.value, sensor.critical])).toEqual([
        ['coretemp · Package id 0', 52, 100],
        ['coretemp · Core 0', 48, null],
        ['coretemp · Core 1', 50.5, null],
        ['nvme · Composite', 41.9, null],
      ]);
      expect(cpuTemperatures(sensors)).toEqual({ temperature: 52, cores: [48, 50.5] });
    });

    it('sans hwmon : zones thermiques ; rien de lisible : liste vide', async () => {
      expect(await readSensors(paths())).toEqual([]);
      write('class/thermal/thermal_zone0/type', 'cpu_thermal\n');
      write('class/thermal/thermal_zone0/temp', '61234\n');
      const sensors = await readSensors(paths());
      expect(sensors).toMatchObject([{ label: 'cpu_thermal', value: 61.2 }]);
      expect(cpuTemperatures(sensors).temperature).toBe(61.2);
    });
  });
});

describe('service et routes', () => {
  const EMAIL = 'admin@example.test';
  const PASSWORD = 'correct horse battery staple';
  let dir: ReturnType<typeof createTempDir>;
  let app: FastifyInstance;
  let database: AppDatabase;
  let browser: TestBrowser;
  let now: number;
  let emitted: { event: string; key: string; values: unknown }[];
  /** Relevé suivant écrit pendant l'attente entre deux relevés. */
  let next: { stat: string; rx: number; tx: number; usec: number };

  const write = (path: string, content: string) => {
    const file = join(dir.path, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  };
  const writeCounters = (stat: string, rx: number, tx: number, usec: number) => {
    write('proc/stat', stat);
    write('proc/net/dev', NETDEV(rx, tx));
    write('cgroup/cpu.stat', `usage_usec ${String(usec)}\n`);
  };

  beforeEach(async () => {
    now = Date.UTC(2026, 11, 9, 12);
    emitted = [];
    dir = createTempDir();
    writeCounters(STAT_A, 1000, 5000, 1_000_000);
    next = { stat: STAT_B, rx: 3000, tx: 6000, usec: 1_250_000 };
    write('proc/cpuinfo', CPUINFO);
    write('proc/loadavg', '1.50 1.00 0.50 1/100 42\n');
    write('proc/uptime', '86400.5 1.0\n');
    write('proc/meminfo', MEMINFO);
    write('proc/sys/kernel/hostname', 'nas\n');
    write('proc/sys/kernel/osrelease', '6.6.44-production+truenas\n');
    // Le dossier temporaire lui-même tient lieu de volume, plus un fichier de Docker.
    write(
      'proc/self/mounts',
      `/dev/sda1 ${dir.path} ext4 rw 0 0\n/dev/sda1 /etc/hosts ext4 rw 0 0\n`,
    );
    write('sys/class/net/eth0/operstate', 'up\n');
    write('sys/class/net/eth0/ifindex', '12\n');
    write('sys/class/net/eth0/iflink', '13\n');
    write('sys/class/hwmon/hwmon0/name', 'coretemp\n');
    write('sys/class/hwmon/hwmon0/temp1_input', '55000\n');
    write('sys/class/hwmon/hwmon0/temp1_label', 'Package id 0\n');
    write('cgroup/memory.current', String(600 * 1024 * 1024));
    write('cgroup/memory.stat', `inactive_file ${String(100 * 1024 * 1024)}\n`);
    write('cgroup/memory.max', 'max\n');

    database = await createTestDatabase();
    app = buildApp({ database, dataDir: UNUSED_DATA_DIR, now: () => now, watchSyncIntervalMs: 0 });
    app.host.close();
    app.host = new HostService(app, {
      now: () => now,
      paths: {
        proc: join(dir.path, 'proc'),
        sys: join(dir.path, 'sys'),
        cgroup: join(dir.path, 'cgroup'),
      },
      // L'attente entre deux relevés fait avancer l'horloge d'une seconde.
      sleep: async () => {
        writeCounters(next.stat, next.rx, next.tx, next.usec);
        now += 1000;
        await Promise.resolve();
      },
      sampling: true,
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
    app.host.close();
    await app.close();
    dir.remove();
  });

  it('aperçu : système, processeur, mémoire, capteurs, volumes, réseau, Hubarr', async () => {
    const response = await browser.get('/api/hote');
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    const data = hostOverviewSchema.parse(response.json());
    expect(data).toMatchObject({
      system: {
        hostname: 'nas',
        kernel: '6.6.44-production+truenas',
        uptimeSeconds: 86400,
        model: 'Intel(R) Core(TM) i5-8500T CPU @ 2.10GHz',
        cores: 2,
        physicalCores: 2,
      },
      cpu: {
        usage: 50,
        temperature: 55,
        threads: [90, 10],
        load: { one: 1.5, five: 1, fifteen: 0.5 },
      },
      memory: { total: 16 * GIB, used: 8 * GIB, swapUsed: 1 * GIB },
      sensors: [{ label: 'coretemp · Package id 0', value: 55 }],
      filesystems: [{ mount: dir.path }],
      network: 'container',
      // `lo` jamais montrée ; débits sur la seconde écoulée.
      interfaces: [{ name: 'eth0', hidden: false, linkUp: true, inRate: 2000, outRate: 1000 }],
      hubarr: { cpu: 25, memory: 500 * 1024 * 1024, memoryLimit: null },
      settings: { cpuPercent: 90, diskPercent: 90, temperature: 85, hiddenInterfaces: [] },
    });
    expect(data.hubarr.databaseBytes).toBeGreaterThan(0);
  });

  it('accès : anonyme 401, simple utilisateur 403', async () => {
    const anonymous = new TestBrowser(() => app);
    expect((await anonymous.get('/api/hote')).statusCode).toBe(401);
    demoteUser(database, EMAIL, {});
    expect((await browser.get('/api/hote')).statusCode).toBe(403);
    expect((await browser.get('/api/hote/history')).statusCode).toBe(403);
    expect((await browser.post('/api/hote/settings', { cpuPercent: 80 })).statusCode).toBe(403);
  });

  it('réglages : enregistrés (CSRF exigé), interface masquée exclue du cumul réseau', async () => {
    const noCsrf = await browser.post(
      '/api/hote/settings',
      { cpuPercent: 80 },
      {
        'x-csrf-token': 'faux',
      },
    );
    expect(noCsrf.statusCode).toBe(403);
    const saved = await browser.post('/api/hote/settings', {
      cpuPercent: 80,
      hiddenInterfaces: ['eth0'],
    });
    expect(saved.statusCode).toBe(200);
    expect(hostSettingsSchema.parse(saved.json())).toMatchObject({
      cpuPercent: 80,
      memoryPercent: 90,
      hiddenInterfaces: ['eth0'],
    });
    expect((await browser.post('/api/hote/settings', { cpuPercent: 20 })).statusCode).toBe(400);
    const data = hostOverviewSchema.parse((await browser.get('/api/hote')).json());
    expect(data.interfaces[0]?.hidden).toBe(true);
    await app.host.tick();
    const history = hostHistorySchema.parse((await browser.get('/api/hote/history')).json());
    expect(history.netIn.every((value) => value === null)).toBe(true);
  });

  it('mesures : historique, cumul horaire au-delà de 48 h, 30 jours', async () => {
    await app.host.tick();
    const day = hostHistorySchema.parse((await browser.get('/api/hote/history?range=24h')).json());
    expect(day.bucketMinutes).toBe(15);
    expect(day.cpu.filter((value) => value !== null)).toEqual([50]);
    expect(day.load.filter((value) => value !== null)).toEqual([1.5]);
    expect(day.memoryUsed.filter((value) => value !== null)).toEqual([8 * GIB]);
    expect(day.temperature.filter((value) => value !== null)).toEqual([55]);
    expect(day.netIn.filter((value) => value !== null)).toEqual([2000]);
    expect(day.hubarrCpu.filter((value) => value !== null)).toEqual([25]);

    // Trois jours plus tard : la mesure est cumulée dans l'heure, toujours visible sur 7 et 30 jours.
    now += 3 * 24 * 60 * MINUTE;
    next = { stat: STAT_B, rx: 3000, tx: 6000, usec: 1_250_000 };
    expect(app.host.rollup(now)).toEqual({ rolled: 1, purged: 0 });
    const raw = database.db.get<{ count: number }>(sql`SELECT count(*) AS count FROM host_metric`);
    expect(raw.count).toBe(0);
    for (const range of ['7d', '30d'] as const) {
      const history = hostHistorySchema.parse(
        (await browser.get(`/api/hote/history?range=${range}`)).json(),
      );
      expect(history.cpu.filter((value) => value !== null)).toEqual([50]);
    }
    // Au-delà de 31 jours : cumul purgé.
    now += 30 * 24 * 60 * MINUTE;
    expect(app.host.rollup(now).purged).toBe(1);
  });

  it('notifications : volume plein tout de suite, processeur après la durée choisie', async () => {
    await browser.post('/api/hote/settings', { diskPercent: 50, cpuPercent: 50, minutes: 5 });
    // Le volume de test est probablement sous 50 % : on force son occupation par la lecture.
    const overview = await app.host.overview();
    const disk = overview.filesystems[0];
    const full = disk !== undefined && disk.used / disk.total >= 0.5;

    // Processeur à 50 % à chaque passage (relevés identiques) : seuil atteint.
    const tick = async () => {
      next = { stat: STAT_B, rx: 3000, tx: 6000, usec: 1_250_000 };
      writeCounters(STAT_A, 1000, 5000, 1_000_000);
      // Relevé précédent trop ancien : un nouveau couple de relevés est pris.
      now += 3 * MINUTE;
      await app.host.tick();
    };
    await tick();
    expect(emitted.filter((item) => item.key.startsWith('cpu:'))).toEqual([]);
    await tick();
    await tick();
    const cpu = emitted.filter((item) => item.key.startsWith('cpu:'));
    expect(cpu).toHaveLength(1);
    expect(cpu[0]).toMatchObject({ event: 'host_alert' });
    expect((cpu[0]?.values as { message: string }).message).toContain('50');
    await tick();
    expect(emitted.filter((item) => item.key.startsWith('cpu:'))).toHaveLength(1);
    expect(emitted.some((item) => item.key === `disk:${dir.path}`)).toBe(full);
  });

  it('sans relevés de fond (tests, défaut) : `tick` ne mesure rien', async () => {
    const idle = new HostService(app, { now: () => now });
    await idle.tick();
    idle.close();
    const raw = database.db.get<{ count: number }>(sql`SELECT count(*) AS count FROM host_metric`);
    expect(raw.count).toBe(0);
  });
});
