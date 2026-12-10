// SPDX-License-Identifier: AGPL-3.0-or-later
// Normalisation des réponses de l'API REST v5 de Glances (ticket #398),
// fonctions pures testées hors réseau.
//
// Deux formes de réponse : les plugins « scalaires » (`cpu`, `mem`, `load`,
// `system`…) rendent un objet direct ; les plugins « liste » (`fs`, `diskio`,
// `network`, `sensors`, `gpu`, `containers`) rendent `{ data: [...] }`.
// Les débits (`bytes_recv`, `write_bytes`, `network_rx`…) sont déjà en
// octets/s. Un champ absent ou illisible donne `null`, jamais une erreur.

import {
  GLANCES_ALERT_LEVELS,
  type GlancesAlert,
  type GlancesAlertLevel,
  type GlancesAlerts,
  type GlancesContainer,
  type GlancesDisk,
  type GlancesGpu,
  type GlancesOverview,
  type GlancesProcess,
  type GlancesProcesses,
  type HostFilesystem,
  type HostSensor,
} from '@hubarr/shared';

type Json = Record<string, unknown>;

const isRecord = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const num = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;

const round1 = (value: number | null): number | null =>
  value === null ? null : Math.round(value * 10) / 10;

const whole = (value: number | null): number | null => (value === null ? null : Math.round(value));

/** Entrées d'un plugin « liste » (`{ data: [...] }`, ou une liste nue). */
export function listOf(raw: unknown): Json[] {
  const list: unknown = isRecord(raw) ? raw.data : raw;
  return Array.isArray(list) ? list.filter(isRecord) : [];
}

/** Version de Glances (`/api/5/version`). */
export function normalizeVersion(raw: unknown): string | null {
  return isRecord(raw) ? text(raw.version) : null;
}

export interface GlancesRaw {
  system?: unknown;
  uptime?: unknown;
  core?: unknown;
  quicklook?: unknown;
  cpu?: unknown;
  load?: unknown;
  mem?: unknown;
  memswap?: unknown;
  sensors?: unknown;
}

/** Système : nom affiché (réglage, sinon nom d'hôte), OS, noyau, processeur. */
export function normalizeSystem(raw: GlancesRaw, name: string): GlancesOverview['system'] {
  const system = isRecord(raw.system) ? raw.system : {};
  const core = isRecord(raw.core) ? raw.core : {};
  const quicklook = isRecord(raw.quicklook) ? raw.quicklook : {};
  const uptime = isRecord(raw.uptime) ? raw.uptime : {};
  const hostname = text(system.hostname);
  const label = name.trim() !== '' ? name.trim() : hostname;
  if (label === null) return null;
  return {
    name: label,
    os: text(system.linux_distro) ?? text(system.os_name),
    kernel: text(system.os_version),
    uptimeSeconds: whole(num(uptime.seconds)),
    model: text(quicklook.cpu_name),
    cores: num(core.log) ?? num(quicklook.cpu_log_core),
    physicalCores: num(core.phys) ?? num(quicklook.cpu_phys_core),
  };
}

/** Seuil plausible (°C) : certains capteurs annoncent 65261. */
const plausible = (value: number | null): number | null =>
  value !== null && value > 0 && value < 150 ? value : null;

/** Températures (`sensors`, unité `C`), seuils aberrants ignorés. */
export function normalizeSensors(raw: unknown): HostSensor[] {
  return listOf(raw)
    .filter((item) => (text(item.type) ?? '').startsWith('temperature') && item.unit !== 'F')
    .flatMap((item) => {
      const label = text(item.label);
      const value = num(item.value);
      if (label === null || value === null || plausible(value) === null) return [];
      return [
        {
          label,
          value: round1(value) ?? value,
          high: plausible(num(item.warning)),
          critical: plausible(num(item.critical)),
        },
      ];
    });
}

/** Capteur du boîtier du processeur (Intel, AMD, ARM). */
const PACKAGE_SENSOR = /^(Package id \d+|Tctl|Tdie|CPU|cpu_thermal|x86_pkg_temp|k10temp)/i;
const CORE_SENSOR = /^Core (\d+)$/i;

/** Température du processeur (boîtier, sinon cœur le plus chaud) et de chaque cœur. */
export function cpuTemperatures(sensors: HostSensor[]): {
  temperature: number | null;
  cores: number[];
} {
  const cores = sensors
    .filter((sensor) => CORE_SENSOR.test(sensor.label))
    .sort(
      (a, b) =>
        Number(CORE_SENSOR.exec(a.label)?.[1] ?? 0) - Number(CORE_SENSOR.exec(b.label)?.[1] ?? 0),
    )
    .map((sensor) => sensor.value);
  const packages = sensors.filter((sensor) => PACKAGE_SENSOR.test(sensor.label));
  const pool = packages.length > 0 ? packages.map((sensor) => sensor.value) : cores;
  return { temperature: pool.length === 0 ? null : Math.max(...pool), cores };
}

/** Processeur : moyenne, chaque thread (`quicklook.percpu`), charge. */
export function normalizeCpu(raw: GlancesRaw, sensors: HostSensor[]): GlancesOverview['cpu'] {
  const cpu = isRecord(raw.cpu) ? raw.cpu : {};
  const quicklook = isRecord(raw.quicklook) ? raw.quicklook : {};
  const load = isRecord(raw.load) ? raw.load : null;
  const percpu = Array.isArray(quicklook.percpu) ? (quicklook.percpu as unknown[]) : [];
  const threads = percpu
    .filter(isRecord)
    .sort((a, b) => (num(a.cpu_number) ?? 0) - (num(b.cpu_number) ?? 0))
    .map((item) => round1(num(item.total)) ?? 0);
  const temperatures = cpuTemperatures(sensors);
  const one = load === null ? null : num(load.min1);
  const five = load === null ? null : num(load.min5);
  const fifteen = load === null ? null : num(load.min15);
  return {
    usage: round1(num(cpu.total) ?? num(quicklook.cpu)),
    temperature: temperatures.temperature,
    threads,
    temperatures: temperatures.cores,
    load:
      one === null || five === null || fifteen === null
        ? null
        : {
            one: Math.round(one * 100) / 100,
            five: Math.round(five * 100) / 100,
            fifteen: Math.round(fifteen * 100) / 100,
          },
  };
}

/**
 * Mémoire au format de la page Hôte : programmes (`total - available`), cache
 * rendu à la demande (`available - free`), libre ; swap.
 */
export function normalizeMemory(raw: GlancesRaw): GlancesOverview['memory'] {
  const mem = isRecord(raw.mem) ? raw.mem : {};
  const swap = isRecord(raw.memswap) ? raw.memswap : {};
  const total = num(mem.total);
  const available = num(mem.available);
  const free = num(mem.free);
  const used = total !== null && available !== null ? Math.max(0, total - available) : null;
  return {
    total,
    used: used ?? num(mem.used),
    cache: available !== null && free !== null ? Math.max(0, available - free) : null,
    free,
    swapTotal: num(swap.total),
    swapUsed: num(swap.used),
  };
}

/**
 * Montages propres au conteneur de Glances (fichiers de configuration du
 * réseau montés par Docker), jamais montrés.
 */
const CONTAINER_FILES = new Set(['/etc/resolv.conf', '/etc/hostname', '/etc/hosts']);

/** Volumes (`fs`), sans les fichiers montés par Docker, triés par point de montage. */
export function normalizeFilesystems(raw: unknown): HostFilesystem[] {
  return listOf(raw)
    .flatMap((item) => {
      const mount = text(item.mnt_point);
      const total = num(item.size);
      const used = num(item.used);
      if (mount === null || total === null || used === null || CONTAINER_FILES.has(mount))
        return [];
      return [
        {
          mount,
          type: text(item.fs_type) ?? '',
          total,
          used,
          free: num(item.free) ?? Math.max(0, total - used),
        },
      ];
    })
    .sort((a, b) => a.mount.localeCompare(b.mount));
}

/** Partition d'un disque (`sda1`, `nvme0n1p2`, `mmcblk0p1`) ou périphérique virtuel. */
const PARTITION = /^((s|h|v|xv)d[a-z]+\d+|(nvme\d+n\d+|mmcblk\d+)p\d+)$/;
const VIRTUAL_DISK = /^(loop|ram|zram|sr|fd)\d*/;

/** Disques entiers (`diskio`) : débits de lecture et d'écriture, par nom. */
export function normalizeDisks(raw: unknown): GlancesDisk[] {
  return listOf(raw)
    .flatMap((item) => {
      const name = text(item.disk_name);
      if (name === null || PARTITION.test(name) || VIRTUAL_DISK.test(name)) return [];
      if (item.hidden === true) return [];
      return [
        {
          name,
          readRate: whole(num(item.read_bytes)),
          writeRate: whole(num(item.write_bytes)),
        },
      ];
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
}

/** Interface réseau (`network`) avant la mise en forme du service. */
export interface GlancesInterface {
  name: string;
  linkUp: boolean | null;
  inRate: number | null;
  outRate: number | null;
}

/** Interfaces virtuelles (boucle locale, ponts et paires de conteneurs). */
const VIRTUAL_INTERFACE = /^(lo|veth|br-|docker|virbr|vnet|cni|flannel|cali|kube-ipvs)/;

export function isShownInterface(name: string): boolean {
  return !VIRTUAL_INTERFACE.test(name);
}

/** Interfaces réelles (`network`) : lien et débits. */
export function normalizeInterfaces(raw: unknown): GlancesInterface[] {
  return listOf(raw).flatMap((item) => {
    const name = text(item.interface_name);
    if (name === null || !isShownInterface(name) || item.hidden === true) return [];
    return [
      {
        name,
        linkUp: typeof item.is_up === 'boolean' ? item.is_up : null,
        inRate: whole(num(item.bytes_recv)),
        outRate: whole(num(item.bytes_sent)),
      },
    ];
  });
}

/** Cartes graphiques (`gpu`). */
export function normalizeGpus(raw: unknown): GlancesGpu[] {
  return listOf(raw).flatMap((item) => {
    const id = text(item.gpu_id) ?? (num(item.gpu_id) === null ? null : String(item.gpu_id));
    if (id === null) return [];
    return [
      {
        id,
        name: text(item.name) ?? id,
        processor: round1(num(item.proc)),
        memory: round1(num(item.mem)),
        temperature: round1(num(item.temperature)),
      },
    ];
  });
}

function startedAt(value: unknown): string | null {
  const seconds = num(value);
  if (seconds !== null && seconds > 0) return new Date(seconds * 1000).toISOString();
  const raw = text(value);
  if (raw === null) return null;
  const at = Date.parse(raw);
  return Number.isNaN(at) || at <= 0 ? null : new Date(at).toISOString();
}

/** Conteneurs (`containers`), triés par nom. */
export function normalizeContainers(raw: unknown): GlancesContainer[] {
  return listOf(raw)
    .flatMap((item): GlancesContainer[] => {
      const name = text(item.name);
      if (name === null) return [];
      const image = Array.isArray(item.image)
        ? text((item.image as unknown[]).find((entry) => typeof entry === 'string'))
        : text(item.image);
      return [
        {
          id: (text(item.id) ?? name).slice(0, 12),
          name,
          image,
          status: text(item.status) ?? 'unknown',
          engine: text(item.engine),
          cpu: round1(num(item.cpu_percent)),
          memory: num(item.memory_usage_no_cache) ?? num(item.memory_usage),
          memoryLimit: num(item.memory_limit),
          networkIn: whole(num(item.network_rx)),
          networkOut: whole(num(item.network_tx)),
          diskRead: whole(num(item.io_rx)),
          diskWrite: whole(num(item.io_wx)),
          startedAt: startedAt(item.started_at),
        },
      ];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Longueur gardée d'une ligne de commande. */
const COMMAND_MAX = 300;

/**
 * Débits disque d'un processus : `io_counters` = [lus, écrits, lus avant,
 * écrits avant, valide], cumuls en octets depuis le relevé précédent de
 * Glances (`time_since_update` secondes plus tôt).
 */
function processIo(item: Json): { read: number | null; write: number | null } {
  const counters = Array.isArray(item.io_counters) ? (item.io_counters as unknown[]) : [];
  const seconds = num(item.time_since_update);
  const at = (index: number) => num(counters[index]);
  if (at(4) !== 1 || seconds === null || seconds <= 0) return { read: null, write: null };
  const rate = (now: number | null, before: number | null) =>
    now === null || before === null || now < before ? null : Math.round((now - before) / seconds);
  return { read: rate(at(0), at(2)), write: rate(at(1), at(3)) };
}

/** Processus (`processlist`), dans l'ordre de Glances. */
export function normalizeProcesses(raw: unknown): GlancesProcess[] {
  return listOf(raw).flatMap((item): GlancesProcess[] => {
    const pid = num(item.pid);
    const name = text(item.name);
    if (pid === null || name === null) return [];
    const command = Array.isArray(item.cmdline)
      ? (item.cmdline as unknown[])
          .filter((part): part is string => typeof part === 'string' && part !== '')
          .join(' ')
          .trim()
      : '';
    const memoryInfo = isRecord(item.memory_info) ? item.memory_info : {};
    const io = processIo(item);
    return [
      {
        pid,
        name,
        command: command === '' ? null : command.slice(0, COMMAND_MAX),
        user: text(item.username),
        status: text(item.status) ?? '?',
        cpu: round1(num(item.cpu_percent)),
        memory: num(memoryInfo.rss),
        memoryPercent: round1(num(item.memory_percent)),
        threads: num(item.num_threads),
        diskRead: io.read,
        diskWrite: io.write,
      },
    ];
  });
}

/** Compteurs de processus (`processcount`). */
export function normalizeProcessCount(raw: unknown): GlancesProcesses['summary'] {
  if (!isRecord(raw)) return null;
  return {
    total: num(raw.total),
    running: num(raw.running),
    sleeping: num(raw.sleeping),
    threads: num(raw.thread),
  };
}

function alertLevel(value: unknown): GlancesAlertLevel | null {
  const level = text(value)?.toLowerCase();
  return GLANCES_ALERT_LEVELS.find((item) => item === level) ?? null;
}

function alertTime(value: unknown): string | null {
  const raw = text(value);
  if (raw !== null) {
    const at = Date.parse(raw);
    return Number.isNaN(at) ? null : new Date(at).toISOString();
  }
  const seconds = num(value);
  return seconds === null || seconds <= 0 ? null : new Date(seconds * 1000).toISOString();
}

/**
 * Alertes (`alert`) : changements de niveau du plus récent au plus ancien, et
 * celles encore en cours (dernier changement de chaque mesure, hors `ok`).
 */
export function normalizeAlerts(raw: unknown): Omit<GlancesAlerts, 'error'> {
  const events = listOf(raw)
    .flatMap((item): GlancesAlert[] => {
      const at = alertTime(item.ts);
      const plugin = text(item.plugin);
      const level = alertLevel(item.level);
      if (at === null || plugin === null || level === null) return [];
      return [
        {
          at,
          plugin,
          field: text(item.field) ?? '',
          key: text(item.key),
          level,
          previousLevel: alertLevel(item.previous_level),
          value: round1(num(item.value)),
          top: Array.isArray(item.top)
            ? (item.top as unknown[]).filter((entry): entry is string => typeof entry === 'string')
            : [],
        },
      ];
    })
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const latest = new Map<string, GlancesAlert>();
  for (const event of events) {
    const id = JSON.stringify([event.plugin, event.key, event.field]);
    if (!latest.has(id)) latest.set(id, event);
  }
  return { active: [...latest.values()].filter((event) => event.level !== 'ok'), events };
}
