// SPDX-License-Identifier: AGPL-3.0-or-later
// Widget « Charge du serveur » (ticket #382) : sources (TrueNAS, à défaut
// Glances, ticket #398, à défaut l'hôte de Hubarr, ticket #397), mesures du moment, relevés des dernières
// minutes et parts des rails.

import {
  DEFAULT_GLANCES_SETTINGS,
  DEFAULT_HOST_SETTINGS,
  DEFAULT_TRUENAS_SETTINGS,
  type DashboardPage,
  type GlancesOverview,
  type HostOverview,
  type DashboardThroughput,
  type HubNow,
  type TrueNasOverview,
} from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import {
  netPeak,
  normalized,
  pushLoadSample,
  relativePercent,
  serverLoadSnapshot,
  serverLoadSources,
  seriesPeak,
  type ServerLoadSample,
} from '../src/features/dashboard/server-load';

const none: DashboardPage['configured'] = {
  radarr: false,
  sonarr: false,
  seerr: false,
  tmdb: false,
  tautulli: false,
  transmission: false,
  tracearr: false,
  emby: false,
  jellyfin: false,
  plex: false,
  lidarr: false,
  chaptarr: false,
  bazarr: false,
  prowlarr: false,
  resume: false,
  truenas: false,
  gluetun: false,
  downloads: false,
};

const iface = (
  name: string,
  rates: { in: number | null; out: number | null },
  extra: Partial<TrueNasOverview['interfaces'][number]> = {},
): TrueNasOverview['interfaces'][number] => ({
  name,
  hidden: false,
  address: null,
  linkUp: true,
  inRate: rates.in,
  outRate: rates.out,
  history: [],
  ...extra,
});

const truenas = (overrides: Partial<TrueNasOverview> = {}): TrueNasOverview => ({
  transport: 'jsonrpc',
  insecure: false,
  error: null,
  system: null,
  cpu: { usage: 42.4, temperature: null, threads: [], temperatures: [] },
  memory: { total: null, used: null, free: null, zfsCache: null, services: null },
  interfaces: [iface('eno1', { in: 1000, out: 500 })],
  pools: [],
  disks: [],
  alerts: [],
  settings: DEFAULT_TRUENAS_SETTINGS,
  clearErrors: 'off',
  ...overrides,
});

const host = (overrides: Partial<HostOverview> = {}): HostOverview => ({
  system: {
    hostname: 'nas',
    kernel: null,
    uptimeSeconds: null,
    model: null,
    cores: null,
    physicalCores: null,
  },
  cpu: { usage: 12.5, temperature: null, threads: [], temperatures: [], load: null },
  memory: { total: null, used: null, cache: null, free: null, swapTotal: null, swapUsed: null },
  sensors: [],
  filesystems: [],
  network: 'host',
  interfaces: [iface('enp3s0', { in: 300, out: 200 })],
  hubarr: {
    cpu: null,
    memory: null,
    memoryLimit: null,
    rss: 0,
    heapUsed: 0,
    eventLoopMs: null,
    eventLoopP99Ms: null,
    databaseBytes: null,
    uptimeSeconds: 0,
  },
  settings: DEFAULT_HOST_SETTINGS,
  ...overrides,
});

const glances = (overrides: Partial<GlancesOverview> = {}): GlancesOverview => ({
  error: null,
  version: '5.0.0',
  system: null,
  cpu: { usage: 33.3, temperature: null, threads: [], temperatures: [], load: null },
  memory: { total: null, used: null, cache: null, free: null, swapTotal: null, swapUsed: null },
  sensors: [],
  filesystems: [],
  disks: [],
  interfaces: [iface('eno1', { in: 700, out: 100 })],
  gpus: [],
  containers: [],
  settings: DEFAULT_GLANCES_SETTINGS,
  ...overrides,
});

const unreachable: DashboardThroughput['clients'][number] = {
  id: 'transmission',
  ok: false,
  down: 999,
  up: 999,
  active: 0,
};
const throughput: DashboardThroughput = {
  clients: [
    { id: 'qbittorrent', ok: true, down: 2_000_000, up: 100, active: 2 },
    { id: 'sabnzbd', ok: true, down: 1_000_000, up: 0, active: 1 },
    unreachable,
  ],
  vpn: null,
};

const now = (available: boolean): HubNow => ({
  sources: [{ service: 'tautulli', available }],
  streamCount: 3,
  directPlayCount: 2,
  directStreamCount: 0,
  transcodeCount: 1,
  bandwidthKbps: null,
  sessions: [],
});

const sample = (at: number, values: Partial<ServerLoadSample> = {}): ServerLoadSample => ({
  at,
  cpu: null,
  net: null,
  down: null,
  streams: null,
  transcodes: null,
  ...values,
});

describe('sources du widget', () => {
  it('regroupe les lectures et les clients de téléchargement', () => {
    // Sans TrueNAS, l'hôte de Hubarr tient lieu de machine.
    expect(serverLoadSources(none)).toEqual(['host']);
    expect(serverLoadSources({ ...none, truenas: true, downloads: true })).toEqual([
      'truenas',
      'downloads',
    ]);
    // Glances configuré : il remplace l'hôte, TrueNAS reste prioritaire.
    expect(serverLoadSources({ ...none, glances: true })).toEqual(['glances']);
    expect(serverLoadSources({ ...none, truenas: true, glances: true })).toEqual(['truenas']);
    for (const id of ['tautulli', 'tracearr', 'plex', 'emby', 'jellyfin'] as const) {
      expect(serverLoadSources({ ...none, [id]: true }), id).toEqual(['host', 'playback']);
    }
  });
});

describe('mesures du moment', () => {
  it('reprend processeur, réseau principal, débit et lectures', () => {
    expect(serverLoadSnapshot({ truenas: truenas(), throughput, now: now(true) })).toEqual({
      cpu: 42.4,
      net: 1500,
      down: 3_000_000,
      streams: 3,
      transcodes: 1,
    });
  });

  it('hôte de Hubarr : processeur et réseau quand TrueNAS n’est pas lu', () => {
    expect(serverLoadSnapshot({ host: host() })).toMatchObject({ cpu: 12.5, net: 500 });
    // TrueNAS lu (même injoignable) : l'hôte n'est pas mélangé à ses mesures.
    expect(serverLoadSnapshot({ truenas: truenas({ error: 'network' }), host: host() }).cpu).toBe(
      null,
    );
    const at = '2026-12-09T10:00:00.000Z';
    const value = host({
      interfaces: [iface('enp3s0', { in: 1, out: 1 }, { history: [{ at, in: 900, out: 100 }] })],
    });
    expect(netPeak(undefined, value)).toBe(1000);
  });

  it('Glances : processeur et réseau, sans mélange avec l’hôte s’il est illisible', () => {
    expect(serverLoadSnapshot({ glances: glances(), host: host() })).toMatchObject({
      cpu: 33.3,
      net: 800,
    });
    expect(serverLoadSnapshot({ glances: glances({ error: 'auth' }), host: host() }).cpu).toBe(
      null,
    );
    expect(serverLoadSnapshot({ truenas: truenas(), glances: glances() }).cpu).toBe(42.4);
    const at = '2026-12-09T10:00:00.000Z';
    const value = glances({
      interfaces: [iface('eno1', { in: 1, out: 1 }, { history: [{ at, in: 400, out: 100 }] })],
    });
    expect(netPeak(undefined, undefined, value)).toBe(500);
  });

  it('source absente, injoignable ou sans mesure : null', () => {
    expect(serverLoadSnapshot({})).toEqual({
      cpu: null,
      net: null,
      down: null,
      streams: null,
      transcodes: null,
    });
    const down = serverLoadSnapshot({
      truenas: truenas({ error: 'network' }),
      throughput: { clients: [unreachable], vpn: null },
      now: now(false),
    });
    expect(down).toEqual({ cpu: null, net: null, down: null, streams: null, transcodes: null });
    expect(
      serverLoadSnapshot({
        truenas: truenas({ interfaces: [iface('eno1', { in: null, out: null })] }),
      }).net,
    ).toBeNull();
  });

  it('interface principale : la première non masquée au lien actif', () => {
    const value = truenas({
      interfaces: [
        iface('lo', { in: 9, out: 9 }, { hidden: true }),
        iface('eno2', { in: 7, out: 7 }, { linkUp: false }),
        iface('eno1', { in: 100, out: null }),
      ],
    });
    expect(serverLoadSnapshot({ truenas: value }).net).toBe(100);
  });

  it('pic du réseau sur la dernière heure', () => {
    const at = '2026-12-09T10:00:00.000Z';
    const value = truenas({
      interfaces: [
        iface(
          'eno1',
          { in: 1, out: 1 },
          {
            history: [
              { at, in: 100, out: 50 },
              { at, in: 400, out: null },
              { at, in: null, out: null },
            ],
          },
        ),
      ],
    });
    expect(netPeak(value)).toBe(400);
    expect(netPeak(truenas())).toBeNull();
    expect(netPeak(undefined)).toBeNull();
  });
});

describe('relevés des dernières minutes', () => {
  it('ajoute un relevé, fusionne les plus proches et garde les derniers', () => {
    let history: ServerLoadSample[] = [];
    history = pushLoadSample(history, sample(0, { cpu: 10 }));
    history = pushLoadSample(history, sample(2_000, { cpu: 20 }));
    expect(history).toEqual([sample(2_000, { cpu: 20 })]);
    history = pushLoadSample(history, sample(12_000, { cpu: 30 }));
    expect(history.map((point) => point.cpu)).toEqual([20, 30]);
    const many = Array.from({ length: 40 }, (_, i) => sample(i * 10_000));
    expect(
      many.reduce<ServerLoadSample[]>((list, point) => pushLoadSample(list, point), []),
    ).toHaveLength(30);
  });

  it('part face au plus haut, et valeurs ramenées entre 0 et 1', () => {
    expect(relativePercent(null, [10])).toBeNull();
    expect(relativePercent(5, [10, null])).toBe(50);
    expect(relativePercent(20, [10])).toBe(100);
    expect(relativePercent(0, [0])).toBe(0);
    expect(normalized(null, 10)).toBeNull();
    expect(normalized(5, 10)).toBe(0.5);
    expect(normalized(15, 10)).toBe(1);
    expect(normalized(3, 0)).toBe(0);
    expect(seriesPeak([null, 3, 7])).toBe(7);
    expect(seriesPeak([])).toBe(0);
  });
});
