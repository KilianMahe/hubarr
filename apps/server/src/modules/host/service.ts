// SPDX-License-Identifier: AGPL-3.0-or-later
// Service de la page Hôte (ticket #397) : ressources de la machine qui
// héberge Hubarr, lues depuis le conteneur sans configuration (`readers.ts`).
//
// - Aperçu : processeur (global, par thread), charge, mémoire et swap,
//   températures, volumes, réseau, Hubarr lui-même. Les débits (processeur,
//   réseau, processeur du conteneur) se calculent entre deux relevés espacés
//   d'au moins 500 ms : le précédent est gardé, et un premier relevé attend
//   le second.
// - `tick` (à chaque passage du monitoring) : mesure gardée 48 h, cumul
//   horaire gardé 30 jours ; notifications `host_alert` (processeur, mémoire
//   ou température au-dessus du seuil pendant N minutes, volume presque plein).

import { monitorEventLoopDelay } from 'node:perf_hooks';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import {
  DEFAULT_HOST_SETTINGS,
  HOST_RANGE_SPECS,
  hostSettingsSchema,
  type HostHistory,
  type HostOverview,
  type HostRange,
  type HostSettings,
} from '@hubarr/shared';
import { sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { hostMetrics } from '../../db/schema';
import { translator } from '../../i18n/translator';
import {
  METRIC_HOURLY_RETENTION_MS,
  METRIC_RAW_RETENTION_MS,
  metricHistory,
  rollupMetrics,
  type MetricTables,
} from '../metrics/hourly-store';
import { readResolvedPreferences } from '../settings/preferences';
import { getSetting, setSetting, SETTING_KEYS } from '../settings/settings';
import {
  cgroupMemory,
  cpuPercent,
  cpuTemperatures,
  DEFAULT_HOST_PATHS,
  isShownInterface,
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
  readFilesystems,
  readInterfaces,
  readSensors,
  readSystem,
  readText,
  type CpuTimes,
  type HostPaths,
  type NetCounters,
} from './readers';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** Mesures détaillées gardées 48 h, cumuls horaires 31 jours (période de 30 jours complète). */
export const HOST_RAW_RETENTION_MS = METRIC_RAW_RETENTION_MS;
export const HOST_HOURLY_RETENTION_MS = METRIC_HOURLY_RETENTION_MS;
/** Écart minimal entre deux relevés pour calculer un débit. */
export const HOST_SAMPLE_GAP_MS = 500;
/** Relevé précédent trop ancien : un nouveau couple de relevés est pris. */
const PREVIOUS_MAX_AGE_MS = 2 * MINUTE;
/** Historique réseau : un point toutes les 30 s, une heure gardée. */
const TRAFFIC_STEP_MS = 30_000;
const TRAFFIC_POINTS = 120;
/** Page ouverte au clic sur une notification. */
export const HOST_PATH = '/hote';

/** Relevé des compteurs cumulés (débits calculés entre deux relevés). */
interface Counters {
  at: number;
  all: CpuTimes | null;
  threads: CpuTimes[];
  net: Map<string, NetCounters>;
  /** Temps processeur cumulé du conteneur (µs). */
  cgroupUsec: number | null;
}

/** Colonnes des mesures (`host_metric` et `host_metric_hourly`), noms SQL. */
const METRIC_COLUMNS = [
  ['cpu', 'cpu'],
  ['load', 'load'],
  ['memoryUsed', 'memory_used'],
  ['memoryTotal', 'memory_total'],
  ['swapUsed', 'swap_used'],
  ['temperature', 'temperature'],
  ['netIn', 'net_in'],
  ['netOut', 'net_out'],
  ['hubarrCpu', 'hubarr_cpu'],
  ['hubarrMemory', 'hubarr_memory'],
] as const;
type MetricKey = (typeof METRIC_COLUMNS)[number][0];
const HOST_METRIC_TABLES: MetricTables<MetricKey> = {
  raw: 'host_metric',
  hourly: 'host_metric_hourly',
  columns: METRIC_COLUMNS,
};

export interface HostServiceOptions {
  now?: () => number;
  paths?: HostPaths;
  sleep?: (ms: number) => Promise<void>;
  /** Relevés de fond au passage du monitoring (`tick`) ; désactivés par défaut (tests). */
  sampling?: boolean;
}

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

export class HostService {
  readonly #app: FastifyInstance;
  readonly #now: () => number;
  readonly #paths: HostPaths;
  readonly #sleep: (ms: number) => Promise<void>;
  readonly #loop: ReturnType<typeof monitorEventLoopDelay>;
  readonly #sampling: boolean;
  #previous: Counters | null = null;
  #cpuInfo: ReturnType<typeof parseCpuInfo> | null = null;
  #traffic: { at: number; rates: Record<string, { in: number | null; out: number | null }> }[] = [];
  #lastRollup = 0;
  /** Début du dépassement en cours et notification envoyée. */
  #above: Record<'cpu' | 'memory' | 'temperature', { since: number; notified: boolean } | null> = {
    cpu: null,
    memory: null,
    temperature: null,
  };

  constructor(app: FastifyInstance, options: HostServiceOptions = {}) {
    this.#app = app;
    this.#now = options.now ?? Date.now;
    this.#paths = options.paths ?? DEFAULT_HOST_PATHS;
    this.#sleep = options.sleep ?? defaultSleep;
    this.#sampling = options.sampling ?? false;
    this.#loop = monitorEventLoopDelay({ resolution: 20 });
    this.#loop.enable();
  }

  /** Arrête la mesure de la boucle d'événements (fermeture de l'application). */
  close(): void {
    this.#loop.disable();
  }

  settings(): HostSettings {
    const stored = getSetting(this.#app.db, SETTING_KEYS.host);
    const raw = (typeof stored === 'object' && stored !== null ? stored : {}) as Record<
      string,
      unknown
    >;
    const settings = { ...DEFAULT_HOST_SETTINGS };
    for (const key of Object.keys(settings) as (keyof HostSettings)[]) {
      const field = hostSettingsSchema.shape[key].safeParse(raw[key]);
      if (field.success) Object.assign(settings, { [key]: field.data });
    }
    return settings;
  }

  saveSettings(patch: { [K in keyof HostSettings]?: HostSettings[K] | undefined }): HostSettings {
    const next = { ...this.settings() };
    for (const [key, value] of Object.entries(patch)) {
      if (value !== undefined) Object.assign(next, { [key]: value });
    }
    setSetting(this.#app.db, SETTING_KEYS.host, next);
    return next;
  }

  async #counters(): Promise<Counters> {
    const [stat, netdev, cgroup] = await Promise.all([
      readText(join(this.#paths.proc, 'stat')),
      readText(join(this.#paths.proc, 'net/dev')),
      readText(join(this.#paths.cgroup, 'cpu.stat')),
    ]);
    const parsed = parseProcStat(stat ?? '');
    return {
      at: this.#now(),
      all: parsed.all,
      threads: parsed.threads,
      net: parseNetDev(netdev ?? ''),
      cgroupUsec: cgroup === null ? null : parseCgroupCpu(cgroup),
    };
  }

  /** Deux relevés espacés d'au moins 500 ms : le précédent s'il est récent, sinon un nouveau. */
  async #counterPair(): Promise<[Counters, Counters]> {
    let previous = this.#previous;
    if (previous === null || this.#now() - previous.at > PREVIOUS_MAX_AGE_MS) {
      previous = await this.#counters();
    }
    const wait = HOST_SAMPLE_GAP_MS - (this.#now() - previous.at);
    if (wait > 0) await this.#sleep(wait);
    const current = await this.#counters();
    this.#previous = current;
    return [previous, current];
  }

  async overview(): Promise<HostOverview> {
    const paths = this.#paths;
    const [
      [previous, current],
      cpuinfo,
      loadavg,
      uptime,
      meminfo,
      mounts,
      system,
      sensors,
      memoryCurrent,
      memoryStat,
      memoryMax,
    ] = await Promise.all([
      this.#counterPair(),
      this.#cpuInfo === null ? readText(join(paths.proc, 'cpuinfo')) : Promise.resolve(null),
      readText(join(paths.proc, 'loadavg')),
      readText(join(paths.proc, 'uptime')),
      readText(join(paths.proc, 'meminfo')),
      readText(join(paths.proc, 'self/mounts')),
      readSystem(paths),
      readSensors(paths),
      readText(join(paths.cgroup, 'memory.current')),
      readText(join(paths.cgroup, 'memory.stat')),
      readText(join(paths.cgroup, 'memory.max')),
    ]);
    if (cpuinfo !== null) this.#cpuInfo = parseCpuInfo(cpuinfo);
    const info = this.#cpuInfo ?? { model: null, threads: null, physicalCores: null };
    const settings = this.settings();
    const seconds = (current.at - previous.at) / 1000;

    const threads = current.threads.map(
      (times, index) => cpuPercent(previous.threads[index], times) ?? 0,
    );
    const temperatures = cpuTemperatures(sensors);
    const memory = parseMemInfo(meminfo ?? '');
    const filesystems = await readFilesystems(parseMounts(mounts ?? ''));

    const names = [...current.net.keys()];
    const links = await readInterfaces(paths, names);
    const rates: Record<string, { in: number | null; out: number | null }> = {};
    for (const name of names) {
      const before = previous.net.get(name);
      const after = current.net.get(name);
      rates[name] =
        before === undefined || after === undefined || seconds <= 0
          ? { in: null, out: null }
          : {
              in: Math.max(0, Math.round((after.rx - before.rx) / seconds)),
              out: Math.max(0, Math.round((after.tx - before.tx) / seconds)),
            };
    }
    this.#recordTraffic(current.at, rates);
    const addresses = networkInterfaces();
    const interfaces = names.filter(isShownInterface).map((name) => ({
      name,
      hidden: settings.hiddenInterfaces.includes(name),
      address: addresses[name]?.find((item) => item.family === 'IPv4')?.address ?? null,
      linkUp: links.find((item) => item.name === name)?.linkUp ?? null,
      inRate: rates[name]?.in ?? null,
      outRate: rates[name]?.out ?? null,
      history: this.#traffic.map((point) => ({
        at: new Date(point.at).toISOString(),
        in: point.rates[name]?.in ?? null,
        out: point.rates[name]?.out ?? null,
      })),
    }));

    const cgroupCpu =
      previous.cgroupUsec === null || current.cgroupUsec === null || seconds <= 0
        ? null
        : Math.round(
            (Math.max(0, current.cgroupUsec - previous.cgroupUsec) / (seconds * 1e6)) * 1000,
          ) / 10;
    const usage = process.memoryUsage();
    const loopMean = this.#loop.count > 0 ? this.#loop.mean / 1e6 : null;
    const loopP99 = this.#loop.count > 0 ? this.#loop.percentile(99) / 1e6 : null;
    this.#loop.reset();
    const round1 = (value: number | null) => (value === null ? null : Math.round(value * 10) / 10);

    return {
      system: {
        hostname: system.hostname,
        kernel: system.kernel,
        uptimeSeconds: uptime === null ? null : parseUptime(uptime),
        model: info.model,
        cores: info.threads ?? (threads.length > 0 ? threads.length : null),
        physicalCores: info.physicalCores,
      },
      cpu: {
        usage: current.all === null ? null : cpuPercent(previous.all ?? undefined, current.all),
        temperature: temperatures.temperature,
        threads,
        temperatures: temperatures.cores,
        load: loadavg === null ? null : parseLoadAvg(loadavg),
      },
      memory,
      sensors: sensors.map(({ label, value, high, critical }) => ({
        label,
        value,
        high,
        critical,
      })),
      filesystems,
      network: networkMode(links),
      interfaces,
      hubarr: {
        cpu: cgroupCpu,
        memory: cgroupMemory(memoryCurrent, memoryStat),
        memoryLimit: parseCgroupLimit(memoryMax),
        rss: usage.rss,
        heapUsed: usage.heapUsed,
        eventLoopMs: round1(loopMean),
        eventLoopP99Ms: round1(loopP99),
        databaseBytes: this.#databaseBytes(),
        uptimeSeconds: Math.floor(process.uptime()),
      },
      settings,
    };
  }

  #databaseBytes(): number | null {
    try {
      const row = this.#app.db.get<{ size: number | null } | undefined>(
        sql`SELECT page_count * page_size AS size FROM pragma_page_count(), pragma_page_size()`,
      );
      return row?.size ?? null;
    } catch {
      return null;
    }
  }

  /** Point d'historique réseau, au plus un toutes les 30 s. */
  #recordTraffic(at: number, rates: Record<string, { in: number | null; out: number | null }>) {
    const last = this.#traffic.at(-1);
    if (last !== undefined && at - last.at < TRAFFIC_STEP_MS) return;
    this.#traffic.push({ at, rates });
    if (this.#traffic.length > TRAFFIC_POINTS) this.#traffic.shift();
  }

  /** Passage du monitoring : mesure, cumul horaire et purge, notifications. Ne lève jamais. */
  async tick(): Promise<void> {
    if (!this.#sampling) return;
    const now = this.#now();
    let overview: HostOverview;
    try {
      overview = await this.overview();
    } catch (error) {
      this.#app.log.warn({ err: error }, 'hôte : relevé impossible');
      return;
    }
    const shown = overview.interfaces.filter((item) => !item.hidden);
    const sum = (values: (number | null)[]) => {
      const known = values.filter((value): value is number => value !== null);
      return known.length === 0 ? null : known.reduce((total, value) => total + value, 0);
    };
    this.#app.db
      .insert(hostMetrics)
      .values({
        at: new Date(now),
        cpu: overview.cpu.usage,
        load: overview.cpu.load?.one ?? null,
        memoryUsed: overview.memory.used,
        memoryTotal: overview.memory.total,
        swapUsed: overview.memory.swapUsed,
        temperature: overview.cpu.temperature,
        netIn: sum(shown.map((item) => item.inRate)),
        netOut: sum(shown.map((item) => item.outRate)),
        hubarrCpu: overview.hubarr.cpu,
        hubarrMemory: overview.hubarr.memory,
      })
      .run();
    if (now - this.#lastRollup >= HOUR) {
      this.#lastRollup = now;
      this.rollup(now);
    }
    await this.#notify(overview, now);
  }

  /**
   * Cumule par heure (moyennes) les mesures de plus de 48 h (heures complètes
   * seulement), les supprime, puis supprime les cumuls de plus de 31 jours.
   */
  rollup(now: number): { rolled: number; purged: number } {
    return rollupMetrics(this.#app.db, HOST_METRIC_TABLES, now);
  }

  async #notify(overview: HostOverview, now: number): Promise<void> {
    const app = this.#app;
    const settings = overview.settings;
    const t = await translator(readResolvedPreferences(app.db).display_language);
    const emit = (key: string, message: string) =>
      void app.notifications.emit('host_alert', { key, values: { message }, path: HOST_PATH });

    for (const fs of overview.filesystems) {
      const percent = fs.total > 0 ? (fs.used / fs.total) * 100 : 0;
      if (percent >= settings.diskPercent)
        emit(
          `disk:${fs.mount}`,
          t('notifications.host.disk', {
            mount: fs.mount,
            value: Math.round(percent),
            threshold: settings.diskPercent,
          }),
        );
    }
    const { memory } = overview;
    const memoryPercent =
      memory.used !== null && memory.total !== null && memory.total > 0
        ? (memory.used / memory.total) * 100
        : null;
    const checks = [
      { id: 'cpu' as const, value: overview.cpu.usage, threshold: settings.cpuPercent },
      { id: 'memory' as const, value: memoryPercent, threshold: settings.memoryPercent },
      {
        id: 'temperature' as const,
        value: overview.cpu.temperature,
        threshold: settings.temperature,
      },
    ];
    for (const check of checks) {
      if (check.value === null || check.value < check.threshold) {
        this.#above[check.id] = null;
        continue;
      }
      const state = (this.#above[check.id] ??= { since: now, notified: false });
      if (!state.notified && now - state.since >= settings.minutes * MINUTE) {
        state.notified = true;
        emit(
          `${check.id}:${String(state.since)}`,
          t(`notifications.host.${check.id}`, {
            value: Math.round(check.value),
            threshold: check.threshold,
            minutes: settings.minutes,
          }),
        );
      }
    }
  }

  /** Moyennes par tranche : mesures détaillées et cumuls horaires, pondérés par leur nombre. */
  history(range: HostRange): HostHistory {
    const spec = HOST_RANGE_SPECS[range];
    const { start, series } = metricHistory(this.#app.db, HOST_METRIC_TABLES, this.#now(), spec);
    const round = (value: number | null) => (value === null ? null : Math.round(value * 10) / 10);
    const whole = (value: number | null) => (value === null ? null : Math.round(value));
    const decimals: Record<MetricKey, (value: number | null) => number | null> = {
      cpu: round,
      load: (value) => (value === null ? null : Math.round(value * 100) / 100),
      memoryUsed: whole,
      memoryTotal: whole,
      swapUsed: whole,
      temperature: round,
      netIn: whole,
      netOut: whole,
      hubarrCpu: round,
      hubarrMemory: whole,
    };
    for (const [key] of METRIC_COLUMNS) series[key] = series[key].map(decimals[key]);
    return {
      range,
      start: new Date(start).toISOString(),
      bucketMinutes: spec.bucketMinutes,
      cpu: series.cpu,
      load: series.load,
      memoryUsed: series.memoryUsed,
      swapUsed: series.swapUsed,
      temperature: series.temperature,
      netIn: series.netIn,
      netOut: series.netOut,
      hubarrCpu: series.hubarrCpu,
      hubarrMemory: series.hubarrMemory,
    };
  }
}
