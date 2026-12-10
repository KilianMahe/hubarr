// SPDX-License-Identifier: AGPL-3.0-or-later
// Normalisation de l'API v5 de Glances (ticket #398), sur des réponses
// relevées sur Glances 5.0.0 : système, processeur, mémoire, capteurs aux
// seuils aberrants, volumes sans les fichiers montés par Docker, disques sans
// partitions, interfaces réelles, conteneurs, processus (débits disque, tri,
// recherche, limite) et alertes (en cours, historique) ; motifs d'échec.

import { GLANCES_PROCESS_LIMIT, type GlancesProcess } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import { UpstreamError } from '../../../src/integrations/http';
import { glancesErrorOf } from '../../../src/integrations/glances/client';
import { selectProcesses } from '../../../src/modules/glances/service';
import {
  cpuTemperatures,
  listOf,
  normalizeAlerts,
  normalizeContainers,
  normalizeCpu,
  normalizeDisks,
  normalizeFilesystems,
  normalizeGpus,
  normalizeInterfaces,
  normalizeMemory,
  normalizeProcessCount,
  normalizeProcesses,
  normalizeSensors,
  normalizeSystem,
  normalizeVersion,
} from '../../../src/integrations/glances/normalize';

const GIB = 1024 ** 3;

describe('normalisation Glances', () => {
  it('formes « liste » et version', () => {
    expect(listOf({ data: [{ a: 1 }, 'x'] })).toEqual([{ a: 1 }]);
    expect(listOf([{ a: 1 }])).toEqual([{ a: 1 }]);
    expect(listOf(null)).toEqual([]);
    expect(normalizeVersion({ version: '5.0.0', _levels: {} })).toBe('5.0.0');
    expect(normalizeVersion('5.0.0')).toBeNull();
  });

  it("système : nom réglé, sinon nom d'hôte ; OS, noyau, processeur", () => {
    const raw = {
      system: {
        hostname: '0ebac6e0f494',
        linux_distro: 'Alpine Linux 3.24.4',
        os_name: 'Linux',
        os_version: '6.6.44-production+truenas',
      },
      uptime: { seconds: 7885937.4 },
      core: { phys: 6, log: 12 },
      quicklook: { cpu_name: 'AMD Ryzen 5 3600 6-Core Processor' },
    };
    expect(normalizeSystem(raw, '')).toEqual({
      name: '0ebac6e0f494',
      os: 'Alpine Linux 3.24.4',
      kernel: '6.6.44-production+truenas',
      uptimeSeconds: 7885937,
      model: 'AMD Ryzen 5 3600 6-Core Processor',
      cores: 12,
      physicalCores: 6,
    });
    expect(normalizeSystem(raw, ' NAS ')?.name).toBe('NAS');
    expect(normalizeSystem({}, '')).toBeNull();
  });

  it('capteurs : températures seules, seuils aberrants écartés ; processeur', () => {
    const sensors = normalizeSensors({
      data: [
        {
          label: 'Composite',
          unit: 'C',
          value: 28,
          warning: 82,
          critical: 84,
          type: 'temperature_core',
        },
        {
          label: 'Sensor 1',
          unit: 'C',
          value: 28,
          warning: 65261,
          critical: 65261,
          type: 'temperature_core',
        },
        {
          label: 'Tctl',
          unit: 'C',
          value: 49,
          warning: null,
          critical: null,
          type: 'temperature_core',
        },
        { label: 'cpu_fan', unit: 'R', value: 1150, type: 'fan_speed' },
      ],
    });
    expect(sensors).toEqual([
      { label: 'Composite', value: 28, high: 82, critical: 84 },
      { label: 'Sensor 1', value: 28, high: null, critical: null },
      { label: 'Tctl', value: 49, high: null, critical: null },
    ]);
    expect(cpuTemperatures(sensors)).toEqual({ temperature: 49, cores: [] });
    // Intel : boîtier et cœurs dans l'ordre.
    expect(
      cpuTemperatures([
        { label: 'Core 1', value: 54, high: null, critical: null },
        { label: 'Package id 0', value: 56, high: null, critical: null },
        { label: 'Core 0', value: 52, high: null, critical: null },
      ]),
    ).toEqual({ temperature: 56, cores: [52, 54] });
  });

  it("processeur : moyenne, threads dans l'ordre, charge", () => {
    const cpu = normalizeCpu(
      {
        cpu: { total: 8.14 },
        quicklook: {
          percpu: [
            { cpu_number: 1, total: 15.8 },
            { cpu_number: 0, total: 6.3 },
          ],
        },
        load: { min1: 1.8125, min5: 6.62890625, min15: 8.580078125 },
      },
      [],
    );
    expect(cpu).toEqual({
      usage: 8.1,
      temperature: null,
      threads: [6.3, 15.8],
      temperatures: [],
      load: { one: 1.81, five: 6.63, fifteen: 8.58 },
    });
    expect(normalizeCpu({}, []).load).toBeNull();
  });

  it('mémoire : programmes = total − disponible, cache = disponible − libre', () => {
    expect(
      normalizeMemory({
        mem: { total: 16 * GIB, available: 10 * GIB, free: 4 * GIB, used: 6 * GIB },
        memswap: { total: 0, used: 0 },
      }),
    ).toEqual({
      total: 16 * GIB,
      used: 6 * GIB,
      cache: 6 * GIB,
      free: 4 * GIB,
      swapTotal: 0,
      swapUsed: 0,
    });
  });

  it('volumes, disques et interfaces : fichiers de Docker, partitions et interfaces virtuelles écartés', () => {
    const fs = normalizeFilesystems({
      data: [
        { mnt_point: '/etc/hosts', fs_type: 'zfs', size: 100, used: 10, free: 90 },
        { mnt_point: '/rootfs/mnt/media', fs_type: 'zfs', size: 200, used: 150, free: 50 },
        { mnt_point: '/rootfs', fs_type: 'ext4', size: 100, used: 40 },
      ],
    });
    expect(fs).toEqual([
      { mount: '/rootfs', type: 'ext4', total: 100, used: 40, free: 60 },
      { mount: '/rootfs/mnt/media', type: 'zfs', total: 200, used: 150, free: 50 },
    ]);
    const disks = normalizeDisks({
      data: ['sdb', 'sda1', 'nvme0n1', 'nvme0n1p2', 'loop0', 'sda', 'mmcblk0p1'].map((name) => ({
        disk_name: name,
        read_bytes: 1024.4,
        write_bytes: 0,
      })),
    });
    expect(disks.map((disk) => disk.name)).toEqual(['nvme0n1', 'sda', 'sdb']);
    expect(disks[0]).toEqual({ name: 'nvme0n1', readRate: 1024, writeRate: 0 });
    expect(
      normalizeInterfaces({
        data: [
          { interface_name: 'lo', bytes_recv: 0, bytes_sent: 0, is_up: true },
          { interface_name: 'eth0', bytes_recv: 136.4, bytes_sent: 122.9, is_up: true },
          { interface_name: 'veth12ab', bytes_recv: 1, bytes_sent: 1, is_up: true },
          { interface_name: 'br-1a2b', bytes_recv: 1, bytes_sent: 1, is_up: true },
        ],
      }),
    ).toEqual([{ name: 'eth0', linkUp: true, inRate: 136, outRate: 123 }]);
    expect(normalizeGpus({ data: [] })).toEqual([]);
    expect(
      normalizeGpus({
        data: [
          { gpu_id: 'nvidia0', name: 'GeForce GTX 1050 Ti', proc: 12.34, mem: 8, temperature: 41 },
        ],
      }),
    ).toEqual([
      { id: 'nvidia0', name: 'GeForce GTX 1050 Ti', processor: 12.3, memory: 8, temperature: 41 },
    ]);
  });

  it('conteneurs : identifiant court, image, débits, démarrage ; triés par nom', () => {
    const containers = normalizeContainers({
      data: [
        {
          engine: 'docker',
          name: 'qbittorrent',
          id: '5504e5ee1631ef42b2fea6418c652e7ec676c331961bbec3af7490506f6c5375',
          image: ['lscr.io/linuxserver/qbittorrent:latest'],
          status: 'running',
          io_rx: 636245,
          io_wx: 0,
          cpu_percent: 5.212629921259842,
          network_rx: 169099,
          network_tx: 2480996,
          started_at: 1796789064,
          memory_usage: 152338432,
          memory_limit: 6392119296,
          memory_usage_no_cache: 147517440,
        },
        { name: 'backup', status: 'exited', image: [], started_at: 0 },
        { status: 'running' },
      ],
    });
    expect(containers).toEqual([
      {
        id: 'backup',
        name: 'backup',
        image: null,
        status: 'exited',
        engine: null,
        cpu: null,
        memory: null,
        memoryLimit: null,
        networkIn: null,
        networkOut: null,
        diskRead: null,
        diskWrite: null,
        startedAt: null,
      },
      {
        id: '5504e5ee1631',
        name: 'qbittorrent',
        image: 'lscr.io/linuxserver/qbittorrent:latest',
        status: 'running',
        engine: 'docker',
        cpu: 5.2,
        memory: 147517440,
        memoryLimit: 6392119296,
        networkIn: 169099,
        networkOut: 2480996,
        diskRead: 636245,
        diskWrite: 0,
        startedAt: new Date(1796789064 * 1000).toISOString(),
      },
    ]);
  });

  it("motifs d'échec de /api/5/version", () => {
    const http = (status: number) => new UpstreamError('http', { service: 'glances', status });
    expect(glancesErrorOf(http(401))).toBe('auth');
    expect(glancesErrorOf(http(403))).toBe('auth');
    expect(glancesErrorOf(http(404))).toBe('version');
    expect(glancesErrorOf(http(500))).toBe('protocol');
    expect(glancesErrorOf(new UpstreamError('network', { service: 'glances' }))).toBe('network');
    expect(glancesErrorOf(new UpstreamError('timeout', { service: 'glances' }))).toBe('timeout');
    expect(glancesErrorOf(new Error('x'))).toBe('protocol');
  });

  it('processus : commande sans les chaînes vides, mémoire résidente, débits disque', () => {
    const processes = normalizeProcesses({
      data: [
        {
          pid: 1450,
          name: 'python3.14',
          cmdline: ['/venv/bin/python3.14', '-m', 'glances', '-w', '', ''],
          username: 'root',
          status: 'R',
          cpu_percent: 3.14,
          memory_percent: 0.6123,
          memory_info: { rss: 98_000_000, vms: 1 },
          num_threads: 9,
          io_counters: [1_004_096, 2_000_000, 1_000_000, 2_000_000, 1],
          time_since_update: 2,
        },
        // Thread noyau : ni commande, ni débits lisibles.
        { pid: 87, name: 'kworker/u16:2', cmdline: [], status: 'I', io_counters: [0, 0, 0, 0, 0] },
        { pid: 'x', name: 'illisible' },
      ],
    });
    expect(processes).toEqual([
      {
        pid: 1450,
        name: 'python3.14',
        command: '/venv/bin/python3.14 -m glances -w',
        user: 'root',
        status: 'R',
        cpu: 3.1,
        memory: 98_000_000,
        memoryPercent: 0.6,
        threads: 9,
        diskRead: 2048,
        diskWrite: 0,
      },
      {
        pid: 87,
        name: 'kworker/u16:2',
        command: null,
        user: null,
        status: 'I',
        cpu: null,
        memory: null,
        memoryPercent: null,
        threads: null,
        diskRead: null,
        diskWrite: null,
      },
    ]);
    expect(normalizeProcessCount({ total: 842, running: 1, sleeping: 706, thread: 3247 })).toEqual({
      total: 842,
      running: 1,
      sleeping: 706,
      threads: 3247,
    });
    expect(normalizeProcessCount(null)).toBeNull();
  });

  it('processus : recherche, tri (inconnus en dernier), limite', () => {
    const base: GlancesProcess = {
      pid: 0,
      name: '',
      command: null,
      user: 'root',
      status: 'S',
      cpu: null,
      memory: null,
      memoryPercent: null,
      threads: null,
      diskRead: null,
      diskWrite: null,
    };
    const processes: GlancesProcess[] = [
      { ...base, pid: 3, name: 'Plex', cpu: 120, memory: 900, command: '/usr/lib/plex' },
      { ...base, pid: 1, name: 'systemd', cpu: 0, memory: 10 },
      { ...base, pid: 2, name: 'radarr', cpu: 2, memory: 400, user: 'abc', diskWrite: 5 },
      { ...base, pid: 4, name: 'kworker', memory: null },
    ];
    const list = { error: null, summary: null, processes };
    const pids = (query: Parameters<typeof selectProcesses>[1]) =>
      selectProcesses(list, query).processes.map((process) => process.pid);
    expect(pids({ sort: 'cpu', dir: 'desc', q: '' })).toEqual([3, 2, 1, 4]);
    expect(pids({ sort: 'cpu', dir: 'asc', q: '' })).toEqual([1, 2, 3, 4]);
    expect(pids({ sort: 'memory', dir: 'desc', q: '' })).toEqual([3, 2, 1, 4]);
    expect(pids({ sort: 'disk', dir: 'desc', q: '' })).toEqual([2, 1, 3, 4]);
    expect(pids({ sort: 'name', dir: 'asc', q: '' })).toEqual([4, 3, 2, 1]);
    expect(pids({ sort: 'pid', dir: 'asc', q: '' })).toEqual([1, 2, 3, 4]);
    // Nom, commande, utilisateur ou PID exact.
    expect(pids({ sort: 'cpu', dir: 'desc', q: 'lib/plex' })).toEqual([3]);
    expect(pids({ sort: 'cpu', dir: 'desc', q: 'abc' })).toEqual([2]);
    expect(pids({ sort: 'cpu', dir: 'desc', q: '4' })).toEqual([4]);

    const many = Array.from({ length: GLANCES_PROCESS_LIMIT + 5 }, (_, pid) => ({
      ...base,
      pid,
      name: `p${String(pid)}`,
    }));
    const selected = selectProcesses(
      { error: null, summary: null, processes: many },
      { sort: 'pid', dir: 'asc', q: '' },
    );
    expect(selected.matched).toBe(GLANCES_PROCESS_LIMIT + 5);
    expect(selected.processes).toHaveLength(GLANCES_PROCESS_LIMIT);
  });

  it('alertes : du plus récent au plus ancien, en cours = dernier changement hors « ok »', () => {
    const at = (minute: number) => `2026-12-09T12:${String(minute).padStart(2, '0')}:00+00:00`;
    const { active, events } = normalizeAlerts([
      {
        ts: at(0),
        plugin: 'cpu',
        field: 'total',
        key: null,
        level: 'critical',
        previous_level: 'ok',
        value: 99.34,
        top: ['plex', 'dockerd'],
      },
      {
        ts: at(5),
        plugin: 'cpu',
        field: 'total',
        key: null,
        level: 'ok',
        previous_level: 'critical',
        value: 20,
      },
      {
        ts: at(10),
        plugin: 'sensors',
        field: 'value',
        key: 'Tctl',
        level: 'WARNING',
        previous_level: 'ok',
        value: 82,
      },
      {
        ts: at(15),
        plugin: 'load',
        field: 'min5',
        key: null,
        level: 'warning',
        previous_level: null,
        value: 9.84,
      },
      { ts: 'illisible', plugin: 'cpu', level: 'ok' },
      { ts: at(20), plugin: 'cpu', field: 'total', key: null, level: 'inconnu' },
    ]);
    expect(events.map((event) => [event.plugin, event.level])).toEqual([
      ['load', 'warning'],
      ['sensors', 'warning'],
      ['cpu', 'ok'],
      ['cpu', 'critical'],
    ]);
    expect(events[3]).toEqual({
      at: '2026-12-09T12:00:00.000Z',
      plugin: 'cpu',
      field: 'total',
      key: null,
      level: 'critical',
      previousLevel: 'ok',
      value: 99.3,
      top: ['plex', 'dockerd'],
    });
    expect(active.map((event) => [event.plugin, event.key])).toEqual([
      ['load', null],
      ['sensors', 'Tctl'],
    ]);
    expect(normalizeAlerts({ unexpected: true })).toEqual({ active: [], events: [] });
  });
});
