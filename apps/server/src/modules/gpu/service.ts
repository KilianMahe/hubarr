// SPDX-License-Identifier: AGPL-3.0-or-later
// Service de la page Carte graphique (Vikunja #308) : cartes d'un serveur
// lues par l'API REST v1 de gpu-dashboard.
//
// - Aperçu : mesures du moment de chaque carte. Un échec garde un aperçu vide
//   avec son motif. gpu-dashboard renvoie son dernier relevé quand il ne lit
//   plus les cartes : le même horodatage revu après `STALE_MS` est signalé
//   (`stale`), sans comparer l'horloge des deux machines.
// - `tick` (à chaque passage du monitoring) : une mesure par carte gardée
//   48 h, cumul horaire gardé 30 jours (`modules/metrics/hourly-store`) ;
//   notification `gpu_alert` quand une carte reste au-dessus du seuil de
//   température pendant la durée réglée (une fois par dépassement).
// - Version pour le monitoring (`/api/v1/version`).

import {
  DEFAULT_GPU_SETTINGS,
  HOST_RANGE_SPECS,
  gpuSettingsSchema,
  type GpuHistory,
  type GpuOverview,
  type GpuRange,
  type GpuSettings,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { gpuMetrics } from '../../db/schema';
import {
  GPU_DEFAULT_TIMEOUT_MS,
  GpuDashboardClient,
  GpuReadError,
} from '../../integrations/gpu/client';
import type { GpuSnapshot } from '../../integrations/gpu/normalize';
import { HttpClient, UpstreamError, apiKeyHeader } from '../../integrations/http';
import { translator } from '../../i18n/translator';
import { metricHistory, rollupMetrics, type MetricTables } from '../metrics/hourly-store';
import { isServiceConfigured, readServiceConfig } from '../services/config';
import { readResolvedPreferences } from '../settings/preferences';
import { getSetting, setSetting, SETTING_KEYS } from '../settings/settings';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** Même relevé revu après ce délai (l'intervalle de gpu-dashboard va jusqu'à 60 s) : figé. */
const STALE_MS = 3 * MINUTE;
export const GPU_PATH = '/gpu';

const METRIC_COLUMNS = [
  ['utilization', 'utilization'],
  ['encoder', 'encoder'],
  ['decoder', 'decoder'],
  ['video', 'video'],
  ['memoryUsed', 'memory_used'],
  ['temperature', 'temperature'],
  ['power', 'power'],
] as const;
type MetricKey = (typeof METRIC_COLUMNS)[number][0];
const GPU_METRIC_TABLES: MetricTables<MetricKey> = {
  raw: 'gpu_metric',
  hourly: 'gpu_metric_hourly',
  columns: METRIC_COLUMNS,
  key: 'gpu',
};

export interface GpuServiceOptions {
  now?: () => number;
}

export class GpuService {
  readonly #app: FastifyInstance;
  readonly #now: () => number;
  /** Dernier relevé reçu et l'heure (de Hubarr) où il a été vu pour la première fois. */
  #reading: { timestamp: number; seenAt: number } | null = null;
  /** Dépassement en cours du seuil de température, par carte. */
  readonly #above = new Map<string, { since: number; notified: boolean }>();
  #lastRollup = 0;

  constructor(app: FastifyInstance, options: GpuServiceOptions = {}) {
    this.#app = app;
    this.#now = options.now ?? Date.now;
  }

  configured(): boolean {
    return isServiceConfigured(this.#app.db, 'gpu');
  }

  settings(): GpuSettings {
    const stored = getSetting(this.#app.db, SETTING_KEYS.gpu);
    const raw = (typeof stored === 'object' && stored !== null ? stored : {}) as Record<
      string,
      unknown
    >;
    const settings = { ...DEFAULT_GPU_SETTINGS };
    for (const key of Object.keys(settings) as (keyof GpuSettings)[]) {
      const field = gpuSettingsSchema.shape[key].safeParse(raw[key]);
      if (field.success) settings[key] = field.data;
    }
    return settings;
  }

  saveSettings(patch: { [K in keyof GpuSettings]?: GpuSettings[K] | undefined }): GpuSettings {
    const current = this.settings();
    const next: GpuSettings = {
      temperature: patch.temperature ?? current.temperature,
      minutes: patch.minutes ?? current.minutes,
    };
    setSetting(this.#app.db, SETTING_KEYS.gpu, next);
    return next;
  }

  /** Client du service configuré ; lève `not_configured` sinon. */
  client(): GpuDashboardClient {
    if (!this.configured()) throw new UpstreamError('not_configured', { service: 'gpu' });
    const config = readServiceConfig(this.#app.db, 'gpu');
    return new GpuDashboardClient(
      new HttpClient({
        service: 'gpu',
        baseUrl: config.url,
        auth: apiKeyHeader('X-Api-Key', config.apiKey),
        timeoutMs: GPU_DEFAULT_TIMEOUT_MS,
        health: this.#app.upstream.health,
        logger: this.#app.log,
        ...(this.#app.upstream.dispatcher ? { dispatcher: this.#app.upstream.dispatcher } : {}),
      }),
    );
  }

  /** Version de gpu-dashboard (monitoring) ; lève si la lecture échoue. */
  async version(): Promise<string | null> {
    return this.client().version();
  }

  /** Le relevé est-il le même depuis plus de `STALE_MS` ? */
  #isStale(timestamp: number): boolean {
    const now = this.#now();
    if (this.#reading?.timestamp !== timestamp) this.#reading = { timestamp, seenAt: now };
    return now - this.#reading.seenAt >= STALE_MS;
  }

  /** Aperçu de la page ; un échec de lecture donne un aperçu vide avec son motif. */
  async overview(): Promise<GpuOverview> {
    const settings = this.settings();
    const client = this.client();
    let snapshot: GpuSnapshot;
    try {
      snapshot = await client.snapshot();
    } catch (error) {
      if (error instanceof GpuReadError) return { error: error.reason, gpus: [], settings };
      throw error;
    }
    if (this.#isStale(snapshot.timestamp)) return { error: 'stale', gpus: [], settings };
    return { error: null, gpus: snapshot.gpus, settings };
  }

  /** Passage du monitoring : mesures, cumul horaire et purge, alertes. Ne lève jamais. */
  async tick(): Promise<void> {
    if (!this.configured()) return;
    const now = this.#now();
    let overview: GpuOverview;
    try {
      overview = await this.overview();
    } catch (error) {
      this.#app.log.warn({ err: error }, 'gpu-dashboard : relevé impossible');
      return;
    }
    if (overview.gpus.length > 0) {
      this.#app.db
        .insert(gpuMetrics)
        .values(
          overview.gpus.map((gpu) => ({
            at: new Date(now),
            gpu: gpu.id,
            utilization: gpu.utilization,
            encoder: gpu.encoder,
            decoder: gpu.decoder,
            video: gpu.video,
            memoryUsed: gpu.memoryUsed,
            temperature: gpu.temperature,
            power: gpu.power,
          })),
        )
        .run();
    }
    if (now - this.#lastRollup >= HOUR) {
      this.#lastRollup = now;
      this.rollup(now);
    }
    // Lecture en échec : les dépassements en cours gardent leur début.
    if (overview.error === null) await this.#notify(overview, now);
  }

  rollup(now: number): { rolled: number; purged: number } {
    return rollupMetrics(this.#app.db, GPU_METRIC_TABLES, now);
  }

  async #notify({ gpus, settings }: GpuOverview, now: number): Promise<void> {
    for (const gpu of gpus) {
      if (gpu.temperature === null || gpu.temperature < settings.temperature) {
        this.#above.delete(gpu.id);
        continue;
      }
      const state = this.#above.get(gpu.id) ?? { since: now, notified: false };
      this.#above.set(gpu.id, state);
      if (state.notified || now - state.since < settings.minutes * MINUTE) continue;
      state.notified = true;
      const t = await translator(readResolvedPreferences(this.#app.db).display_language);
      void this.#app.notifications.emit('gpu_alert', {
        key: `temperature:${gpu.id}:${String(state.since)}`,
        values: {
          message: t('notifications.gpu.temperature', {
            name: gpu.name,
            value: Math.round(gpu.temperature),
            threshold: settings.temperature,
            minutes: settings.minutes,
          }),
        },
        path: GPU_PATH,
      });
    }
  }

  /** Moyennes par tranche d'une carte : mesures détaillées et cumuls horaires. */
  history(gpu: string, range: GpuRange): GpuHistory {
    const spec = HOST_RANGE_SPECS[range];
    const { start, series } = metricHistory(
      this.#app.db,
      GPU_METRIC_TABLES,
      this.#now(),
      spec,
      gpu,
    );
    const round = (value: number | null) => (value === null ? null : Math.round(value * 10) / 10);
    const whole = (value: number | null) => (value === null ? null : Math.round(value));
    return {
      range,
      start: new Date(start).toISOString(),
      bucketMinutes: spec.bucketMinutes,
      utilization: series.utilization.map(round),
      encoder: series.encoder.map(round),
      decoder: series.decoder.map(round),
      video: series.video.map(round),
      memoryUsed: series.memoryUsed.map(whole),
      temperature: series.temperature.map(round),
      power: series.power.map(round),
    };
  }
}
