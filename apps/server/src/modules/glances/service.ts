// SPDX-License-Identifier: AGPL-3.0-or-later
// Service de la page Glances (ticket #398) : une machine lue par l'API REST v5
// de Glances, qui garde le socket Docker de son côté (Hubarr n'y accède
// jamais).
//
// - Aperçu : système, processeur, charge, mémoire et swap, températures,
//   volumes, disques, réseau (dernière heure gardée en mémoire, un point
//   toutes les 30 s), GPU, conteneurs. Système et cœurs relus au plus toutes
//   les 10 min. Un échec garde un aperçu vide avec son motif.
// - `tick` (à chaque passage du monitoring) : mesure gardée 48 h, cumul
//   horaire gardé 30 jours (`modules/metrics/hourly-store`).
// - Santé et version pour le monitoring (`/api/5/version`).
// - Processus et alertes, lus seulement quand leur onglet est ouvert : tri,
//   recherche et limite faits ici, sur toute la liste (`selectProcesses`).

import {
  DEFAULT_GLANCES_SETTINGS,
  GLANCES_PROCESS_LIMIT,
  HOST_RANGE_SPECS,
  glancesSettingsSchema,
  type GlancesAlerts,
  type GlancesHistory,
  type GlancesProcess,
  type GlancesProcesses,
  type GlancesProcessesQuery,
  type GlancesOverview,
  type GlancesRange,
  type GlancesSettings,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { glancesMetrics } from '../../db/schema';
import { HttpClient, UpstreamError, basicAuth } from '../../integrations/http';
import {
  GLANCES_DEFAULT_TIMEOUT_MS,
  GLANCES_DEFAULT_USER,
  GLANCES_LIVE_PLUGINS,
  GLANCES_STATIC_PLUGINS,
  GlancesClient,
  GlancesReadError,
} from '../../integrations/glances/client';
import {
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
} from '../../integrations/glances/normalize';
import { metricHistory, rollupMetrics, type MetricTables } from '../metrics/hourly-store';
import { isServiceConfigured, readServiceConfig } from '../services/config';
import { getSetting, setSetting, SETTING_KEYS } from '../settings/settings';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** Système et cœurs relus au plus toutes les 10 min. */
const STATIC_TTL_MS = 10 * MINUTE;
/** Historique réseau : un point toutes les 30 s, une heure gardée. */
const TRAFFIC_STEP_MS = 30_000;
const TRAFFIC_POINTS = 120;

const METRIC_COLUMNS = [
  ['cpu', 'cpu'],
  ['load', 'load'],
  ['memoryUsed', 'memory_used'],
  ['memoryTotal', 'memory_total'],
  ['swapUsed', 'swap_used'],
  ['temperature', 'temperature'],
  ['netIn', 'net_in'],
  ['netOut', 'net_out'],
  ['containersCpu', 'containers_cpu'],
  ['containersMemory', 'containers_memory'],
] as const;
type MetricKey = (typeof METRIC_COLUMNS)[number][0];
const GLANCES_METRIC_TABLES: MetricTables<MetricKey> = {
  raw: 'glances_metric',
  hourly: 'glances_metric_hourly',
  columns: METRIC_COLUMNS,
};

type Rates = Record<string, { in: number | null; out: number | null }>;

/** Aperçu sans mesure (Glances injoignable). */
export function emptyGlancesOverview(
  settings: GlancesSettings,
  error: GlancesOverview['error'],
): GlancesOverview {
  return {
    error,
    version: null,
    system: null,
    cpu: { usage: null, temperature: null, threads: [], temperatures: [], load: null },
    memory: { total: null, used: null, cache: null, free: null, swapTotal: null, swapUsed: null },
    sensors: [],
    filesystems: [],
    disks: [],
    interfaces: [],
    gpus: [],
    containers: [],
    settings,
  };
}

/** Liste complète des processus, avant tri et limite (lecture partagée). */
export interface GlancesProcessList {
  error: GlancesProcesses['error'];
  summary: GlancesProcesses['summary'];
  processes: GlancesProcess[];
}

function processValue(process: GlancesProcess, sort: GlancesProcessesQuery['sort']) {
  switch (sort) {
    case 'cpu':
      return process.cpu;
    case 'memory':
      return process.memory;
    case 'disk':
      return process.diskRead === null && process.diskWrite === null
        ? null
        : (process.diskRead ?? 0) + (process.diskWrite ?? 0);
    case 'threads':
      return process.threads;
    case 'pid':
      return process.pid;
    default:
      return process.name.toLowerCase();
  }
}

/**
 * Processus de l'onglet : recherche (nom, commande, utilisateur ou PID), tri
 * (valeurs inconnues en dernier, PID pour départager), puis les
 * `GLANCES_PROCESS_LIMIT` premiers.
 */
export function selectProcesses(list: GlancesProcessList, query: GlancesProcessesQuery) {
  const needle = query.q.toLowerCase();
  const matched =
    needle === ''
      ? list.processes
      : list.processes.filter(
          (process) =>
            String(process.pid) === needle ||
            [process.name, process.command, process.user].some((value) =>
              value?.toLowerCase().includes(needle),
            ),
        );
  const sign = query.dir === 'asc' ? 1 : -1;
  const sorted = [...matched].sort((a, b) => {
    const left = processValue(a, query.sort);
    const right = processValue(b, query.sort);
    if (left === null || right === null) {
      if (left !== right) return left === null ? 1 : -1;
    } else if (left !== right) {
      const order =
        typeof left === 'string' || typeof right === 'string'
          ? String(left).localeCompare(String(right))
          : left - right;
      return sign * order;
    }
    return a.pid - b.pid;
  });
  return {
    error: list.error,
    summary: list.summary,
    matched: matched.length,
    processes: sorted.slice(0, GLANCES_PROCESS_LIMIT),
  } satisfies GlancesProcesses;
}

const sum = (values: (number | null)[]): number | null => {
  const known = values.filter((value): value is number => value !== null);
  return known.length === 0 ? null : known.reduce((total, value) => total + value, 0);
};

export interface GlancesServiceOptions {
  now?: () => number;
}

export class GlancesService {
  readonly #app: FastifyInstance;
  readonly #now: () => number;
  #static: { at: number; fingerprint: string; value: Record<string, unknown> } | null = null;
  #traffic: { at: number; rates: Rates }[] = [];
  #lastRollup = 0;

  constructor(app: FastifyInstance, options: GlancesServiceOptions = {}) {
    this.#app = app;
    this.#now = options.now ?? Date.now;
  }

  configured(): boolean {
    return isServiceConfigured(this.#app.db, 'glances');
  }

  settings(): GlancesSettings {
    const stored = getSetting(this.#app.db, SETTING_KEYS.glances);
    const raw = (typeof stored === 'object' && stored !== null ? stored : {}) as Record<
      string,
      unknown
    >;
    const settings = { ...DEFAULT_GLANCES_SETTINGS };
    for (const key of Object.keys(settings) as (keyof GlancesSettings)[]) {
      const field = glancesSettingsSchema.shape[key].safeParse(raw[key]);
      if (field.success) Object.assign(settings, { [key]: field.data });
    }
    return settings;
  }

  saveSettings(patch: {
    [K in keyof GlancesSettings]?: GlancesSettings[K] | undefined;
  }): GlancesSettings {
    const next = { ...this.settings() };
    for (const [key, value] of Object.entries(patch)) {
      if (value !== undefined) Object.assign(next, { [key]: value });
    }
    setSetting(this.#app.db, SETTING_KEYS.glances, next);
    return next;
  }

  /** Client du service configuré ; lève `not_configured` sinon. */
  client(): GlancesClient {
    if (!this.configured()) throw new UpstreamError('not_configured', { service: 'glances' });
    const config = readServiceConfig(this.#app.db, 'glances');
    const user = config.user === '' && config.password !== '' ? GLANCES_DEFAULT_USER : config.user;
    return new GlancesClient(
      new HttpClient({
        service: 'glances',
        baseUrl: config.url,
        auth: basicAuth(user, config.password),
        timeoutMs: GLANCES_DEFAULT_TIMEOUT_MS,
        health: this.#app.upstream.health,
        logger: this.#app.log,
        ...(this.#app.upstream.dispatcher ? { dispatcher: this.#app.upstream.dispatcher } : {}),
      }),
    );
  }

  /** Version de Glances (monitoring) ; lève si la lecture échoue. */
  async version(): Promise<string | null> {
    return normalizeVersion(await this.client().version());
  }

  /** Système et cœurs, gardés 10 min (et oubliés si la configuration change). */
  async #staticPlugins(client: GlancesClient): Promise<Record<string, unknown>> {
    const config = readServiceConfig(this.#app.db, 'glances');
    const fingerprint = JSON.stringify([config.url, config.user, config.password]);
    const cached = this.#static;
    if (
      cached !== null &&
      cached.fingerprint === fingerprint &&
      this.#now() - cached.at < STATIC_TTL_MS
    )
      return cached.value;
    const value = await client.plugins(GLANCES_STATIC_PLUGINS);
    if (Object.keys(value).length > 0) this.#static = { at: this.#now(), fingerprint, value };
    return value;
  }

  /** Aperçu de la page ; un échec de lecture donne un aperçu vide avec son motif. */
  async overview(): Promise<GlancesOverview> {
    const settings = this.settings();
    const client = this.client();
    let version: unknown;
    try {
      version = await client.version();
    } catch (error) {
      if (error instanceof GlancesReadError) return emptyGlancesOverview(settings, error.reason);
      throw error;
    }
    const [stat, live] = await Promise.all([
      this.#staticPlugins(client),
      client.plugins(GLANCES_LIVE_PLUGINS),
    ]);
    const raw = { ...stat, ...live };
    const sensors = normalizeSensors(raw.sensors);
    const now = this.#now();
    const interfaces = normalizeInterfaces(raw.network);
    const rates: Rates = Object.fromEntries(
      interfaces.map((item) => [item.name, { in: item.inRate, out: item.outRate }]),
    );
    this.#recordTraffic(now, rates);
    return {
      error: null,
      version: normalizeVersion(version),
      system: normalizeSystem(raw, settings.name),
      cpu: normalizeCpu(raw, sensors),
      memory: normalizeMemory(raw),
      sensors,
      filesystems: normalizeFilesystems(raw.fs),
      disks: normalizeDisks(raw.diskio),
      interfaces: interfaces.map((item) => ({
        name: item.name,
        hidden: settings.hiddenInterfaces.includes(item.name),
        // Adresse non exposée par le plugin `network` (`ip` ne donne que la principale).
        address: null,
        linkUp: item.linkUp,
        inRate: item.inRate,
        outRate: item.outRate,
        history: this.#traffic.map((point) => ({
          at: new Date(point.at).toISOString(),
          in: point.rates[item.name]?.in ?? null,
          out: point.rates[item.name]?.out ?? null,
        })),
      })),
      gpus: normalizeGpus(raw.gpu),
      containers: normalizeContainers(raw.containers),
      settings,
    };
  }

  /** Tous les processus et leurs compteurs ; un échec donne une liste vide avec son motif. */
  async processList(): Promise<GlancesProcessList> {
    const client = this.client();
    try {
      const [list, count] = await Promise.all([
        client.required('processlist'),
        client.plugins(['processcount']),
      ]);
      return {
        error: null,
        summary: normalizeProcessCount(count.processcount),
        processes: normalizeProcesses(list),
      };
    } catch (error) {
      if (error instanceof GlancesReadError)
        return { error: error.reason, summary: null, processes: [] };
      throw error;
    }
  }

  /** Alertes gardées par Glances ; un échec donne des listes vides avec son motif. */
  async alerts(): Promise<GlancesAlerts> {
    try {
      return { error: null, ...normalizeAlerts(await this.client().required('alert')) };
    } catch (error) {
      if (error instanceof GlancesReadError) return { error: error.reason, active: [], events: [] };
      throw error;
    }
  }

  /** Point d'historique réseau, au plus un toutes les 30 s. */
  #recordTraffic(at: number, rates: Rates): void {
    const last = this.#traffic.at(-1);
    if (last !== undefined && at - last.at < TRAFFIC_STEP_MS) return;
    this.#traffic.push({ at, rates });
    if (this.#traffic.length > TRAFFIC_POINTS) this.#traffic.shift();
  }

  /** Passage du monitoring : mesure, cumul horaire et purge. Ne lève jamais. */
  async tick(): Promise<void> {
    if (!this.configured()) return;
    const now = this.#now();
    let overview: GlancesOverview;
    try {
      overview = await this.overview();
    } catch (error) {
      this.#app.log.warn({ err: error }, 'glances : relevé impossible');
      return;
    }
    if (overview.error === null) {
      const shown = overview.interfaces.filter((item) => !item.hidden);
      const containers = overview.containers;
      this.#app.db
        .insert(glancesMetrics)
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
          containersCpu: sum(containers.map((item) => item.cpu)),
          containersMemory: sum(containers.map((item) => item.memory)),
        })
        .run();
    }
    if (now - this.#lastRollup >= HOUR) {
      this.#lastRollup = now;
      this.rollup(now);
    }
  }

  rollup(now: number): { rolled: number; purged: number } {
    return rollupMetrics(this.#app.db, GLANCES_METRIC_TABLES, now);
  }

  /** Moyennes par tranche : mesures détaillées et cumuls horaires, pondérés par leur nombre. */
  history(range: GlancesRange): GlancesHistory {
    const spec = HOST_RANGE_SPECS[range];
    const { start, series } = metricHistory(this.#app.db, GLANCES_METRIC_TABLES, this.#now(), spec);
    const round = (value: number | null) => (value === null ? null : Math.round(value * 10) / 10);
    const whole = (value: number | null) => (value === null ? null : Math.round(value));
    const load = (value: number | null) => (value === null ? null : Math.round(value * 100) / 100);
    return {
      range,
      start: new Date(start).toISOString(),
      bucketMinutes: spec.bucketMinutes,
      cpu: series.cpu.map(round),
      load: series.load.map(load),
      memoryUsed: series.memoryUsed.map(whole),
      swapUsed: series.swapUsed.map(whole),
      temperature: series.temperature.map(round),
      netIn: series.netIn.map(whole),
      netOut: series.netOut.map(whole),
      containersCpu: series.containersCpu.map(round),
      containersMemory: series.containersMemory.map(whole),
    };
  }
}
