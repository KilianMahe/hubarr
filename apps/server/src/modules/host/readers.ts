// SPDX-License-Identifier: AGPL-3.0-or-later
// Lecteurs des ressources de l'hôte (ticket #397), depuis le conteneur :
// `/proc` (processeur, charge, mémoire, durée de fonctionnement, réseau,
// montages), `/sys` (températures, état des interfaces), cgroup v2 (processeur
// et mémoire du conteneur) et `statfs` (volumes). Chaque lecteur tolère
// l'absence de son fichier (`null` ou liste vide) : la page montre ce qui est
// lisible. Les analyses sont des fonctions pures, testées sur des fichiers
// d'exemple ; les racines (`HostPaths`) sont injectables pour les tests.

import { readdir, readFile, stat, statfs } from 'node:fs/promises';
import { join } from 'node:path';
import type { HostFilesystem, HostSensor } from '@hubarr/shared';

export interface HostPaths {
  proc: string;
  sys: string;
  /** Racine du cgroup v2 du conteneur. */
  cgroup: string;
}

export const DEFAULT_HOST_PATHS: HostPaths = {
  proc: '/proc',
  sys: '/sys',
  cgroup: '/sys/fs/cgroup',
};

/** Contenu d'un fichier, `null` s'il est absent ou illisible. */
export async function readText(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8');
  } catch {
    return null;
  }
}

async function listDir(path: string): Promise<string[]> {
  try {
    return await readdir(path);
  } catch {
    return [];
  }
}

/** Texte sans espaces autour, `null` s'il est absent ou vide. */
const trimmed = (text: string | null): string | null => {
  const value = text?.trim();
  return value === undefined || value === '' ? null : value;
};

const toNumber = (value: string | undefined): number | null => {
  if (value === undefined) return null;
  const number = Number(value.trim());
  return Number.isFinite(number) ? number : null;
};

// --- Processeur ---------------------------------------------------------

/** Temps cumulés d'un processeur (unités de `/proc/stat`) : actif et total. */
export interface CpuTimes {
  busy: number;
  total: number;
}

/** `/proc/stat` : ensemble (`cpu`) puis chaque thread (`cpu0`, `cpu1`…). */
export function parseProcStat(text: string): { all: CpuTimes | null; threads: CpuTimes[] } {
  let all: CpuTimes | null = null;
  const threads: CpuTimes[] = [];
  for (const line of text.split('\n')) {
    const match = /^cpu(\d*)\s+(.+)$/.exec(line);
    if (match === null) continue;
    // user nice system idle iowait irq softirq steal (guest déjà compté dans user).
    const fields = (match[2] ?? '').trim().split(/\s+/).map(Number);
    const [user = 0, nice = 0, system = 0, idle = 0, iowait = 0, irq = 0, softirq = 0, steal = 0] =
      fields;
    const idleAll = idle + iowait;
    const busy = user + nice + system + irq + softirq + steal;
    const times = { busy, total: busy + idleAll };
    if (match[1] === '') all = times;
    else threads.push(times);
  }
  return { all, threads };
}

/** Utilisation (%) entre deux relevés, `null` sans écart mesurable. */
export function cpuPercent(previous: CpuTimes | undefined, current: CpuTimes): number | null {
  if (previous === undefined) return null;
  const total = current.total - previous.total;
  if (total <= 0) return null;
  const busy = Math.max(0, current.busy - previous.busy);
  return Math.round(Math.min(100, (busy / total) * 100) * 10) / 10;
}

/** `/proc/cpuinfo` : modèle, threads et cœurs physiques (paires `physical id`/`core id`). */
export function parseCpuInfo(text: string): {
  model: string | null;
  threads: number | null;
  physicalCores: number | null;
} {
  let model: string | null = null;
  let threads = 0;
  const cores = new Set<string>();
  let physical = '';
  for (const line of text.split('\n')) {
    const [rawKey, ...rest] = line.split(':');
    const key = rawKey?.trim();
    const value = rest.join(':').trim();
    if (key === 'processor') {
      threads += 1;
      physical = '';
    } else if ((key === 'model name' || key === 'Model' || key === 'Hardware') && model === null) {
      model = value.replace(/\s+/g, ' ') || null;
    } else if (key === 'physical id') {
      physical = value;
    } else if (key === 'core id') {
      cores.add(`${physical}:${value}`);
    }
  }
  return {
    model,
    threads: threads === 0 ? null : threads,
    physicalCores: cores.size === 0 ? null : cores.size,
  };
}

/** `/proc/loadavg`. */
export function parseLoadAvg(text: string): { one: number; five: number; fifteen: number } | null {
  const [one, five, fifteen] = text.trim().split(/\s+/).map(Number);
  if (one === undefined || five === undefined || fifteen === undefined) return null;
  if (![one, five, fifteen].every(Number.isFinite)) return null;
  return { one, five, fifteen };
}

/** `/proc/uptime` : secondes depuis le démarrage de l'hôte. */
export function parseUptime(text: string): number | null {
  const value = toNumber(text.trim().split(/\s+/)[0]);
  return value === null ? null : Math.floor(value);
}

// --- Mémoire ------------------------------------------------------------

export interface MemoryInfo {
  total: number | null;
  used: number | null;
  cache: number | null;
  free: number | null;
  swapTotal: number | null;
  swapUsed: number | null;
}

/**
 * `/proc/meminfo` (kio) : « utilisée » = total − disponible (ce que les
 * programmes gardent) ; « cache » = disponible − libre (rendu à la demande).
 */
export function parseMemInfo(text: string): MemoryInfo {
  const values = new Map<string, number>();
  for (const line of text.split('\n')) {
    const match = /^(\w+(?:\(\w+\))?):\s+(\d+)/.exec(line);
    if (match?.[1] !== undefined && match[2] !== undefined)
      values.set(match[1], Number(match[2]) * 1024);
  }
  const total = values.get('MemTotal') ?? null;
  const free = values.get('MemFree') ?? null;
  const available =
    values.get('MemAvailable') ??
    (free === null ? null : free + (values.get('Buffers') ?? 0) + (values.get('Cached') ?? 0));
  const swapTotal = values.get('SwapTotal') ?? null;
  const swapFree = values.get('SwapFree') ?? null;
  return {
    total,
    used: total === null || available === null ? null : Math.max(0, total - available),
    cache: available === null || free === null ? null : Math.max(0, available - free),
    free,
    swapTotal,
    swapUsed: swapTotal === null || swapFree === null ? null : Math.max(0, swapTotal - swapFree),
  };
}

// --- Réseau -------------------------------------------------------------

export interface NetCounters {
  rx: number;
  tx: number;
}

/** `/proc/net/dev` : octets reçus et envoyés de chaque interface. */
export function parseNetDev(text: string): Map<string, NetCounters> {
  const result = new Map<string, NetCounters>();
  for (const line of text.split('\n')) {
    const match = /^\s*([^:\s]+):\s*(.+)$/.exec(line);
    if (match?.[1] === undefined || match[2] === undefined) continue;
    const fields = match[2].trim().split(/\s+/).map(Number);
    const rx = fields[0];
    const tx = fields[8];
    if (rx === undefined || tx === undefined || !Number.isFinite(rx) || !Number.isFinite(tx))
      continue;
    result.set(match[1], { rx, tx });
  }
  return result;
}

/** Interfaces virtuelles de Docker et de l'hôte, jamais montrées. */
const VIRTUAL_INTERFACE = /^(lo|veth|br-|docker|virbr|vnet|cni|flannel|cali|kube-ipvs)/;

export function isShownInterface(name: string): boolean {
  return !VIRTUAL_INTERFACE.test(name);
}

export interface InterfaceInfo {
  name: string;
  linkUp: boolean | null;
  /**
   * Extrémité d'une paire veth (réseau bridge) : `iflink` différent de
   * `ifindex`, l'autre bout est dans l'espace réseau de l'hôte.
   */
  veth: boolean;
}

/** État (`operstate`) et nature de chaque interface (`/sys/class/net`). */
export async function readInterfaces(paths: HostPaths, names: string[]): Promise<InterfaceInfo[]> {
  return Promise.all(
    names.map(async (name) => {
      const base = join(paths.sys, 'class/net', name);
      const [operstate, ifindex, iflink] = await Promise.all([
        readText(join(base, 'operstate')),
        readText(join(base, 'ifindex')),
        readText(join(base, 'iflink')),
      ]);
      const state = operstate?.trim();
      return {
        name,
        linkUp: state === 'up' ? true : state === 'down' ? false : null,
        veth: ifindex !== null && iflink !== null && toNumber(ifindex) !== toNumber(iflink),
      };
    }),
  );
}

/**
 * Réseau vu : celui du conteneur quand toutes ses interfaces (hors `lo`) sont
 * des extrémités veth, celui de l'hôte sinon (`network_mode: host`).
 */
export function networkMode(interfaces: InterfaceInfo[]): 'host' | 'container' {
  const real = interfaces.filter((item) => item.name !== 'lo');
  return real.length > 0 && real.every((item) => item.veth) ? 'container' : 'host';
}

// --- Températures -------------------------------------------------------

/** Seuil plausible (°C) ; certains capteurs annoncent des valeurs aberrantes. */
const plausible = (value: number | null): number | null =>
  value !== null && value > 0 && value < 150 ? value : null;

const milli = (text: string | null): number | null => {
  const value = toNumber(text ?? undefined);
  return value === null ? null : Math.round(value / 100) / 10;
};

export interface SensorReading extends HostSensor {
  /** Puce (`coretemp`, `k10temp`, `nvme`…) et libellé du capteur. */
  chip: string;
  name: string;
}

/** Capteurs de `/sys/class/hwmon`, à défaut les zones de `/sys/class/thermal`. */
export async function readSensors(paths: HostPaths): Promise<SensorReading[]> {
  const sensors: SensorReading[] = [];
  const hwmonRoot = join(paths.sys, 'class/hwmon');
  for (const dir of (await listDir(hwmonRoot)).sort(naturalCompare)) {
    const base = join(hwmonRoot, dir);
    const chip = (await readText(join(base, 'name')))?.trim() ?? dir;
    const inputs = (await listDir(base))
      .filter((file) => /^temp\d+_input$/.test(file))
      .sort(naturalCompare);
    for (const input of inputs) {
      const prefix = input.replace(/_input$/, '');
      const [value, label, max, crit] = await Promise.all([
        readText(join(base, input)).then(milli),
        readText(join(base, `${prefix}_label`)),
        readText(join(base, `${prefix}_max`)).then(milli),
        readText(join(base, `${prefix}_crit`)).then(milli),
      ]);
      if (value === null) continue;
      const name = trimmed(label) ?? prefix;
      sensors.push({
        chip,
        name,
        label: `${chip} · ${name}`,
        value,
        high: plausible(max),
        critical: plausible(crit),
      });
    }
  }
  if (sensors.length > 0) return sensors;
  const thermalRoot = join(paths.sys, 'class/thermal');
  for (const dir of (await listDir(thermalRoot)).sort(naturalCompare)) {
    if (!dir.startsWith('thermal_zone')) continue;
    const base = join(thermalRoot, dir);
    const [type, value] = await Promise.all([
      readText(join(base, 'type')),
      readText(join(base, 'temp')).then(milli),
    ]);
    if (value === null) continue;
    const name = trimmed(type) ?? dir;
    sensors.push({ chip: 'thermal', name, label: name, value, high: null, critical: null });
  }
  return sensors;
}

const PACKAGE_SENSOR = /^(Package id \d+|Tctl|Tdie|CPU|cpu_thermal|x86_pkg_temp)$/i;
const CPU_CHIPS = new Set(['coretemp', 'k10temp', 'zenpower', 'cpu_thermal', 'thermal']);

/**
 * Température du processeur : capteur du boîtier (`Package id 0`, `Tctl`…),
 * à défaut le plus chaud des puces du processeur ; températures par cœur
 * (`Core 0`, `Core 1`…) dans l'ordre.
 */
export function cpuTemperatures(sensors: SensorReading[]): {
  temperature: number | null;
  cores: number[];
} {
  const cpu = sensors.filter((sensor) => CPU_CHIPS.has(sensor.chip));
  const packages = cpu.filter((sensor) => PACKAGE_SENSOR.test(sensor.name));
  const pool = packages.length > 0 ? packages : cpu;
  const cores = cpu
    .filter((sensor) => /^Core \d+$/.test(sensor.name))
    .sort((a, b) => naturalCompare(a.name, b.name))
    .map((sensor) => sensor.value);
  return {
    temperature: pool.length === 0 ? null : Math.max(...pool.map((sensor) => sensor.value)),
    cores,
  };
}

// --- Volumes ------------------------------------------------------------

/** Systèmes de fichiers virtuels ou propres au conteneur, jamais montrés. */
const VIRTUAL_FS = new Set([
  'proc',
  'sysfs',
  'tmpfs',
  'devtmpfs',
  'devpts',
  'mqueue',
  'cgroup',
  'cgroup2',
  'securityfs',
  'debugfs',
  'tracefs',
  'pstore',
  'bpf',
  'configfs',
  'fusectl',
  'hugetlbfs',
  'nsfs',
  'autofs',
  'binfmt_misc',
  'rpc_pipefs',
  'efivarfs',
  'ramfs',
  'squashfs',
]);
/** Fichiers montés par Docker dans chaque conteneur. */
const DOCKER_FILES = new Set(['/etc/hosts', '/etc/hostname', '/etc/resolv.conf']);

export interface MountEntry {
  mount: string;
  type: string;
}

/** `/proc/self/mounts` : montages réels (ni virtuels, ni fichiers de Docker, ni `/proc`, `/sys`, `/dev`). */
export function parseMounts(text: string): MountEntry[] {
  const mounts: MountEntry[] = [];
  for (const line of text.split('\n')) {
    const [, rawMount, type] = line.split(' ');
    if (rawMount === undefined || type === undefined) continue;
    // Les espaces des chemins sont codés en octal (`\040`).
    const mount = rawMount.replace(/\\(\d{3})/g, (_, code: string) =>
      String.fromCharCode(parseInt(code, 8)),
    );
    if (VIRTUAL_FS.has(type) || DOCKER_FILES.has(mount)) continue;
    if (/^\/(proc|sys|dev)(\/|$)/.test(mount)) continue;
    mounts.push({ mount, type });
  }
  return mounts;
}

/**
 * Occupation des volumes, dédoublonnés par système de fichiers (identifiant
 * de périphérique) : `/data` d'abord, puis le chemin le plus court.
 */
export async function readFilesystems(mounts: MountEntry[]): Promise<HostFilesystem[]> {
  const ordered = [...mounts].sort(
    (a, b) =>
      Number(b.mount === '/data') - Number(a.mount === '/data') ||
      a.mount.length - b.mount.length ||
      a.mount.localeCompare(b.mount),
  );
  const seen = new Set<string>();
  const result: HostFilesystem[] = [];
  for (const entry of ordered) {
    try {
      const [info, fs] = await Promise.all([stat(entry.mount), statfs(entry.mount)]);
      const key = String(info.dev);
      if (seen.has(key)) continue;
      seen.add(key);
      const total = fs.blocks * fs.bsize;
      if (total <= 0) continue;
      const free = fs.bavail * fs.bsize;
      result.push({
        mount: entry.mount,
        type: entry.type,
        total,
        // Comme `df` : l'espace réservé à root ne compte ni comme libre ni comme utilisé.
        used: Math.max(0, total - fs.bfree * fs.bsize),
        free,
      });
    } catch {
      // Montage disparu ou illisible : ignoré.
    }
  }
  return result.sort((a, b) =>
    a.mount === '/data' ? -1 : b.mount === '/data' ? 1 : a.mount.localeCompare(b.mount),
  );
}

// --- Conteneur (cgroup v2) ---------------------------------------------

/** `cpu.stat` : temps processeur cumulé du conteneur (µs). */
export function parseCgroupCpu(text: string): number | null {
  const match = /^usage_usec\s+(\d+)/m.exec(text);
  return match?.[1] === undefined ? null : Number(match[1]);
}

/** `memory.max` : limite en octets, `null` sans limite (`max`). */
export function parseCgroupLimit(text: string | null): number | null {
  if (text === null) return null;
  const value = text.trim();
  return value === 'max' ? null : toNumber(value);
}

/** Mémoire du conteneur : `memory.current` moins le cache de fichiers inactif (comme `docker stats`). */
export function cgroupMemory(current: string | null, statText: string | null): number | null {
  const total = toNumber(current ?? undefined);
  if (total === null) return null;
  const inactive = /^inactive_file\s+(\d+)/m.exec(statText ?? '');
  return Math.max(0, total - (inactive?.[1] === undefined ? 0 : Number(inactive[1])));
}

/** Nom d'hôte et noyau (`/proc/sys/kernel`). */
export async function readSystem(
  paths: HostPaths,
): Promise<{ hostname: string | null; kernel: string | null }> {
  const [hostname, kernel] = await Promise.all([
    readText(join(paths.proc, 'sys/kernel/hostname')),
    readText(join(paths.proc, 'sys/kernel/osrelease')),
  ]);
  return { hostname: trimmed(hostname), kernel: trimmed(kernel) };
}

/** Tri naturel (`hwmon2` avant `hwmon10`, `Core 2` avant `Core 10`). */
export function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, 'en', { numeric: true });
}
