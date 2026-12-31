// SPDX-License-Identifier: AGPL-3.0-or-later
// Normalisation des réponses de TrueNAS (fonctions pures, testées seules),
// tolérante aux écarts entre versions :
// - `system.info` : `version`, `hostname`, `uptime_seconds`, `model`, `cores` ;
// - `pool.query` : état, capacité, scrub/resilver en cours, disques des vdevs
//   (`topology.*[].children`, ou le vdev lui-même pour un disque seul) ;
// - `alert.list` : alertes non ignorées ;
// - `reporting.realtime` : processeur (`cpu.cpu.usage` / `cpu.cpu.temp` en
//   25.04+ ; `cpu.average.usage` et `cpu.temperature_celsius` en 24.10),
//   mémoire (`memory.physical_memory_total` / `_available` en 25.04+ ;
//   `virtual_memory.total` / `.available` de psutil en 24.10), débits
//   cumulés des disques (`disks.read_bytes` / `.write_bytes`, octets/s) ;
// - `disk.query` et `disk.temperatures` : détail de chaque disque.

import {
  TRUENAS_ALERT_LEVELS,
  type TrueNasAlert,
  type TrueNasAlertLevel,
  type TrueNasDiskDetail,
  type TrueNasOverview,
  type TrueNasPool,
} from '@hubarr/shared';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const num = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;
const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;

export function normalizeSystem(raw: unknown): NonNullable<TrueNasOverview['system']> | null {
  if (!isRecord(raw)) return null;
  return {
    hostname: text(raw.hostname) ?? 'TrueNAS',
    version: text(raw.version) ?? '',
    uptimeSeconds: num(raw.uptime_seconds),
    model: text(raw.model),
    cores: num(raw.cores),
    physicalCores: num(raw.physical_cores),
  };
}

/** Disques d'un vdev : ses enfants, ou lui-même s'il est un disque. */
function disksOf(vdev: Record<string, unknown>): TrueNasPool['disks'] {
  const children = Array.isArray(vdev.children) ? vdev.children.filter(isRecord) : [];
  const nodes = children.length > 0 ? children : vdev.type === 'DISK' ? [vdev] : [];
  return nodes.flatMap((node) => {
    const nested = Array.isArray(node.children) ? node.children.filter(isRecord) : [];
    if (nested.length > 0) return disksOf(node);
    const stats = isRecord(node.stats) ? node.stats : {};
    return [
      {
        name: text(node.disk) ?? text(node.device) ?? text(node.name) ?? '?',
        status: text(node.status) ?? 'UNKNOWN',
        errors:
          (num(stats.read_errors) ?? 0) +
          (num(stats.write_errors) ?? 0) +
          (num(stats.checksum_errors) ?? 0),
      },
    ];
  });
}

/**
 * Pool et périphérique ZFS d'un disque (`zpool clear <pool> <périphérique>`,
 * #456), tirés de la topologie brute de `pool.query` : chemin du vdev
 * (`/dev/disk/by-partuuid/…`), à défaut son `guid`, à défaut son nom ; `null`
 * si le disque n'est dans aucun pool.
 */
export function findDiskDevice(
  rawPools: unknown,
  diskName: string,
): { pool: string; device: string } | null {
  if (!Array.isArray(rawPools)) return null;
  const search = (nodes: unknown[]): Record<string, unknown> | null => {
    for (const node of nodes.filter(isRecord)) {
      const nested = Array.isArray(node.children) ? node.children : [];
      if (nested.length > 0) {
        const found = search(nested);
        if (found !== null) return found;
        continue;
      }
      const name = text(node.disk) ?? text(node.device) ?? text(node.name);
      if (name === diskName && (node.type === undefined || node.type === 'DISK')) return node;
    }
    return null;
  };
  for (const pool of rawPools.filter(isRecord)) {
    const poolName = text(pool.name);
    if (poolName === null || !isRecord(pool.topology)) continue;
    const vdevs = Object.values(pool.topology).flatMap((group): unknown[] =>
      Array.isArray(group) ? (group as unknown[]) : [],
    );
    const node = search(vdevs);
    if (node === null) continue;
    const guid =
      typeof node.guid === 'number' || typeof node.guid === 'bigint'
        ? String(node.guid)
        : text(node.guid);
    const device = text(node.path) ?? guid ?? text(node.name);
    if (device !== null) return { pool: poolName, device };
  }
  return null;
}

export function normalizePools(raw: unknown): TrueNasPool[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).map((pool) => {
    const topology = isRecord(pool.topology) ? pool.topology : {};
    const vdevs = Object.values(topology)
      .flatMap((group): unknown[] => (Array.isArray(group) ? (group as unknown[]) : []))
      .filter(isRecord);
    const scan = isRecord(pool.scan) ? pool.scan : null;
    const status = text(pool.status) ?? 'UNKNOWN';
    const list = (key: string) =>
      Array.isArray(topology[key]) ? (topology[key] as unknown[]).filter(isRecord) : [];
    const data = list('data');
    const types = new Set(
      data.map((vdev) => (vdev.type === 'DISK' ? 'STRIPE' : (text(vdev.type) ?? '?'))),
    );
    const widths = new Set(
      data.map((vdev) =>
        Array.isArray(vdev.children) && vdev.children.length > 0 ? vdev.children.length : 1,
      ),
    );
    const start = dateOf(scan?.start_time);
    const end = dateOf(scan?.end_time);
    return {
      name: text(pool.name) ?? '?',
      status,
      healthy: typeof pool.healthy === 'boolean' ? pool.healthy : status === 'ONLINE',
      size: num(pool.size),
      allocated: num(pool.allocated),
      free: num(pool.free),
      scan:
        scan?.state === 'SCANNING'
          ? { function: text(scan.function) ?? 'SCRUB', percentage: num(scan.percentage) }
          : null,
      lastScrub:
        scan?.function === 'SCRUB' && scan.state === 'FINISHED'
          ? {
              at: end,
              durationSeconds:
                start === null || end === null
                  ? null
                  : Math.round((Date.parse(end) - Date.parse(start)) / 1000),
            }
          : null,
      topology: {
        dataVdevs: data.length,
        vdevType: types.size === 0 ? null : types.size === 1 ? ([...types][0] ?? null) : 'MIXED',
        width: widths.size === 1 ? ([...widths][0] ?? null) : null,
        caches: list('cache').length,
        logs: list('log').length,
        spares: list('spare').length,
      },
      disks: vdevs.flatMap(disksOf),
    };
  });
}

const dateOf = (value: unknown): string | null => {
  const ms = isRecord(value) ? num(value.$date) : num(value);
  return ms === null ? null : new Date(ms).toISOString();
};

/**
 * Texte brut d'une alerte : TrueNAS la rédige en HTML (`<br>`, listes `<ul>`),
 * réduit ici à des lignes et des puces, sans jamais être injecté.
 */
function alertText(value: unknown): string | null {
  const html = text(value);
  if (html === null) return null;
  return text(
    html
      .replace(/\s*<li(?:\s[^>]*)?>\s*/gi, '\n• ')
      .replace(/<br\s*\/?>|<\/?(?:p|div|ul|ol)(?:\s[^>]*)?>/gi, '\n')
      .replace(/<\/?[a-z][^>]*>/gi, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#0?39;|&#x27;|&apos;/gi, "'")
      .replace(/&amp;/g, '&')
      .replace(/[ \t]*\n\s*/g, '\n'),
  );
}

export function normalizeAlerts(raw: unknown): TrueNasAlert[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isRecord)
    .filter((alert) => alert.dismissed !== true)
    .map((alert) => {
      const level = text(alert.level)?.toUpperCase() ?? 'INFO';
      const uuid = text(alert.uuid);
      return {
        id: uuid ?? text(alert.id) ?? text(alert.key) ?? '',
        level: (TRUENAS_ALERT_LEVELS as readonly string[]).includes(level)
          ? (level as TrueNasAlertLevel)
          : 'INFO',
        message: alertText(alert.formatted) ?? alertText(alert.text) ?? text(alert.klass) ?? '',
        at: dateOf(alert.datetime),
        // `alert.dismiss` attend l'`uuid` : sans lui, pas de bouton « Ignorer ».
        dismissable: uuid !== null && alert.dismissable !== false,
      };
    })
    .sort((a, b) => TRUENAS_ALERT_LEVELS.indexOf(b.level) - TRUENAS_ALERT_LEVELS.indexOf(a.level));
}

const round1 = (value: number | null) => (value === null ? null : Math.round(value * 10) / 10);

export interface RealtimeInterface {
  linkUp: boolean | null;
  inRate: number | null;
  outRate: number | null;
}

/** Processeur, mémoire, interfaces et disques d'un événement `reporting.realtime`. */
export function normalizeRealtime(raw: unknown): {
  cpu: TrueNasOverview['cpu'];
  memory: TrueNasOverview['memory'];
  interfaces: Record<string, RealtimeInterface>;
  disks: { readRate: number | null; writeRate: number | null };
} {
  const fields = isRecord(raw) ? raw : {};
  const cpu = isRecord(fields.cpu) ? fields.cpu : {};
  const total = isRecord(cpu.cpu) ? cpu.cpu : isRecord(cpu.average) ? cpu.average : {};
  const idle = num(total.idle);
  const usage = num(total.usage) ?? (idle === null ? null : 100 - idle);
  // Threads : `cpu0`, `cpu1`… (25.04+) ou `0`, `1`… (24.10), dans l'ordre.
  const threadEntries = Object.entries(cpu)
    .map(([key, value]) => ({ index: /^(?:cpu)?(\d+)$/.exec(key)?.[1], value }))
    .filter(
      (entry): entry is { index: string; value: Record<string, unknown> } =>
        entry.index !== undefined && isRecord(entry.value),
    )
    .sort((a, b) => Number(a.index) - Number(b.index));
  const threads = threadEntries
    .map(({ value }) => {
      const usageOf = num(value.usage);
      const idleOf = num(value.idle);
      return usageOf ?? (idleOf === null ? null : 100 - idleOf);
    })
    .filter((value): value is number => value !== null)
    .map((value) => Math.round(value * 10) / 10);
  // Températures : par thread (25.04+) ou `temperature_celsius` par cœur (24.10).
  const fromThreads = threadEntries
    .map(({ value }) => num(value.temp))
    .filter((value): value is number => value !== null);
  const fromCores = isRecord(cpu.temperature_celsius)
    ? Object.entries(cpu.temperature_celsius)
        .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
        .map(([, value]) => num(value))
        .filter((value): value is number => value !== null)
    : [num(cpu.temperature_celsius)].filter((value): value is number => value !== null);
  const temperatures = (fromCores.length > 0 ? fromCores : fromThreads).map(
    (value) => Math.round(value * 10) / 10,
  );
  const temperature =
    num(total.temp) ?? (temperatures.length > 0 ? Math.max(...temperatures) : null);

  // Mémoire : 25.04+ `memory.physical_memory_*` et `arc_size` ; 24.10
  // `virtual_memory` (psutil) et `memory.classes` (`unused`, `arc`).
  const memory = isRecord(fields.memory) ? fields.memory : {};
  const classes = isRecord(memory.classes) ? memory.classes : {};
  const virtual = isRecord(fields.virtual_memory) ? fields.virtual_memory : {};
  const zfs = isRecord(fields.zfs) ? fields.zfs : {};
  const memTotal = num(memory.physical_memory_total) ?? num(virtual.total);
  const available = num(memory.physical_memory_available) ?? num(virtual.available);
  const zfsCache = num(classes.arc) ?? num(memory.arc_size) ?? num(zfs.arc_size);
  const free =
    num(classes.unused) ??
    (available !== null && zfsCache !== null ? Math.max(0, available - zfsCache) : null);
  const services =
    memTotal !== null && free !== null && zfsCache !== null
      ? Math.max(0, memTotal - free - zfsCache)
      : null;

  const interfaces: Record<string, RealtimeInterface> = {};
  if (isRecord(fields.interfaces)) {
    for (const [name, value] of Object.entries(fields.interfaces)) {
      if (!isRecord(value)) continue;
      const link = text(value.link_state);
      interfaces[name] = {
        linkUp: link === null ? null : link === 'LINK_STATE_UP',
        inRate: num(value.received_bytes_rate),
        outRate: num(value.sent_bytes_rate),
      };
    }
  }
  // Disques : débits cumulés de tous les disques (octets/s).
  const disks = isRecord(fields.disks) ? fields.disks : {};
  return {
    cpu: { usage: round1(usage), temperature: round1(temperature), threads, temperatures },
    memory: {
      total: memTotal,
      used: memTotal === null || available === null ? null : Math.max(0, memTotal - available),
      free,
      zfsCache,
      services,
    },
    interfaces,
    disks: { readRate: num(disks.read_bytes), writeRate: num(disks.write_bytes) },
  };
}

/** Interfaces physiques et leur adresse IPv4 (`interface.query`). */
export function normalizeInterfaces(
  raw: unknown,
): { name: string; address: string | null; linkUp: boolean | null }[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isRecord)
    .map((item) => {
      const state = isRecord(item.state) ? item.state : {};
      const aliases = [
        ...(Array.isArray(state.aliases) ? (state.aliases as unknown[]) : []),
        ...(Array.isArray(item.aliases) ? (item.aliases as unknown[]) : []),
      ].filter(isRecord);
      const ipv4 = aliases.find(
        (alias) =>
          (alias.type === 'INET' ||
            (typeof alias.address === 'string' && alias.address.includes('.'))) &&
          typeof alias.address === 'string',
      );
      const link = text(state.link_state);
      return {
        name: text(item.name) ?? text(item.id) ?? '?',
        address: ipv4 === undefined ? null : text(ipv4.address),
        linkUp: link === null ? null : link === 'LINK_STATE_UP',
      };
    })
    .filter((item) => !/^(lo|veth|docker|br-|vnet|kube|cni|flannel|tap)/.test(item.name));
}

/**
 * Détail des disques : `disk.query` (avec le pool), température
 * (`disk.temperatures`), état et erreurs tirés de la topologie des pools.
 */
export function normalizeDisks(
  rawDisks: unknown,
  rawTemperatures: unknown,
  pools: readonly TrueNasPool[],
): TrueNasDiskDetail[] {
  if (!Array.isArray(rawDisks)) return [];
  const temperatures = isRecord(rawTemperatures) ? rawTemperatures : {};
  const inPools = new Map(
    pools.flatMap((pool) => pool.disks.map((disk) => [disk.name, { ...disk, pool: pool.name }])),
  );
  return rawDisks
    .filter(isRecord)
    .map((disk) => {
      const name = text(disk.name) ?? text(disk.devname) ?? '?';
      const member = inPools.get(name);
      const type = text(disk.type);
      return {
        name,
        model: text(disk.model),
        serial: text(disk.serial),
        size: num(disk.size),
        type: type === null ? null : type.toUpperCase(),
        rotationRate: num(disk.rotationrate),
        pool: text(disk.pool) ?? member?.pool ?? null,
        temperature: num(temperatures[name]),
        status: member?.status ?? null,
        errors: member?.errors ?? null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

/** Valeur d'une propriété de dataset (`{ parsed, rawvalue, value }`) ou nombre brut. */
function datasetNumber(value: unknown): number | null {
  if (isRecord(value)) return num(value.parsed) ?? num(Number(value.rawvalue));
  return num(value);
}

/**
 * Capacité utile des pools : `pool.query` donne la taille brute (parité RAIDZ
 * comprise) ; TrueNAS affiche celle du dataset racine (utilisé + disponible,
 * `pool.dataset.query`). Un pool sans dataset lisible garde ses valeurs brutes.
 */
export function withUsableCapacity(pools: TrueNasPool[], datasets: unknown): TrueNasPool[] {
  if (!Array.isArray(datasets)) return pools;
  const roots = new Map(
    datasets
      .filter(isRecord)
      .map((dataset) => [text(dataset.id) ?? text(dataset.name) ?? '', dataset] as const),
  );
  return pools.map((pool) => {
    const root = roots.get(pool.name);
    const used = root === undefined ? null : datasetNumber(root.used);
    const available = root === undefined ? null : datasetNumber(root.available);
    if (used === null || available === null) return pool;
    return { ...pool, size: used + available, allocated: used, free: available };
  });
}
