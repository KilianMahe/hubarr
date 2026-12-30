// SPDX-License-Identifier: AGPL-3.0-or-later
// Service TrueNAS (lot 5) : une connexion WebSocket persistante, ouverte à la
// demande et rouverte après une coupure avec un délai croissant (1 s, puis
// doublé jusqu'à 1 min). Le transport retenu (`/api/current` ou `/websocket`)
// est rejoué à la reconnexion ; une modification de la configuration ferme
// la connexion. Abonnement à `reporting.realtime` : dernier processeur et
// dernière mémoire gardés en mémoire.
//
// - Santé et diagnostic : `core.ping` (la santé et le monitoring passent par
//   ici, pas par une sonde HTTP) ;
// - version (`system.info`) et mise à jour (`update.check_available`) ;
// - aperçu de la page (système, processeur, mémoire, pools, alertes) ;
// - `tick` (à chaque passage du monitoring) : mesure gardée 7 jours (mémoire
//   ventilée entre cache ZFS et services), et
//   notifications `truenas_alert` : pool dégradé, alerte critique, processeur
//   ou mémoire au-dessus du seuil pendant N minutes. Une alerte critique et un
//   état dégradé de pool ne sont notifiés qu'à leur apparition (#409) : leurs
//   clés notifiées sont gardées en base (réglage `truenas_notified`, qui
//   survit aux redémarrages), retirées quand ils disparaissent ;
// - alertes ignorées ou rétablies depuis Hubarr (`alert.dismiss`,
//   `alert.restore`, #409) ;
// - erreurs ZFS d'un disque effacées (#456) : l'API de TrueNAS n'ayant pas
//   d'équivalent de `zpool clear`, Hubarr passe par une petite API posée sur
//   le NAS par l'utilisateur (adresse et token dans le réglage
//   `truenas_clear_api`, token jamais renvoyé au navigateur). Le navigateur ne
//   donne que le nom du disque : pool et périphérique viennent de `pool.query`.

import {
  DEFAULT_TRUENAS_SETTINGS,
  TRUENAS_CRITICAL_LEVELS,
  TRUENAS_RANGE_SPECS,
  trueNasSettingsSchema,
  type ServiceTestRequest,
  type ServiceUpdate,
  type TrueNasClearApi,
  type TrueNasClearApiSave,
  type TrueNasClearApiTest,
  type TrueNasClearErrorsState,
  type TrueNasHistory,
  type TrueNasOverview,
  type TrueNasPool,
  type TrueNasRange,
  type TrueNasSettings,
} from '@hubarr/shared';
import { lt, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { truenasMetrics } from '../../db/schema';
import { translator } from '../../i18n/translator';
import { HttpClient, bearer, isUpstreamError, type HostResolver } from '../../integrations/http';
import { scrubAddresses } from '../../http/errors';
import {
  TrueNasError,
  connectTrueNas,
  isInsecureUrl,
  type TrueNasConnection,
  type TrueNasTarget,
  type TrueNasTransport,
} from '../../integrations/truenas/client';
import {
  ZPOOL_CLEAR_TIMEOUT_MS,
  ZpoolClearClient,
  zpoolClearProbeOf,
} from '../../integrations/zpool-clear/client';
import {
  findDiskDevice,
  normalizeAlerts,
  normalizeDisks,
  normalizeInterfaces,
  normalizePools,
  normalizeRealtime,
  normalizeSystem,
  withUsableCapacity,
} from '../../integrations/truenas/normalize';
import { ApiError } from '../../http/errors';
import type { Diagnosis } from '../services/diagnose';
import { isServiceConfigured, mergeConfig, readServiceConfig } from '../services/config';
import { readResolvedPreferences } from '../settings/preferences';
import { getSetting, setSetting, SETTING_KEYS } from '../settings/settings';

const MINUTE = 60_000;
const BACKOFF_MIN_MS = 1_000;
const BACKOFF_MAX_MS = 60_000;
export const TRUENAS_METRIC_RETENTION_MS = 7 * 24 * 60 * MINUTE;
/** Attente du premier événement temps réel après la connexion. */
const REALTIME_WAIT_MS = 3_000;
/** Détail des disques relu au plus une fois par minute. */
const DISKS_TTL_MS = MINUTE;
/** Historique réseau et disques : un point toutes les 30 s, une heure gardée. */
const TRAFFIC_STEP_MS = 30_000;
const TRAFFIC_POINTS = 120;

/** Disques, températures et interfaces, relus au plus une fois par minute. */
interface Inventory {
  list: unknown;
  temperatures: unknown;
  interfaces: unknown;
}

const EMPTY_CPU: TrueNasOverview['cpu'] = {
  usage: null,
  temperature: null,
  threads: [],
  temperatures: [],
};
const EMPTY_MEMORY: TrueNasOverview['memory'] = {
  total: null,
  used: null,
  free: null,
  zfsCache: null,
  services: null,
};

type Realtime = ReturnType<typeof normalizeRealtime>;

export interface TrueNasServiceOptions {
  now?: () => number;
  resolve?: HostResolver | undefined;
  /** Effacement des erreurs ZFS activé (`HUBARR_TRUENAS_ZPOOL_CLEAR`, #456). */
  zpoolClear?: boolean;
}

export class TrueNasService {
  readonly #app: FastifyInstance;
  readonly #now: () => number;
  readonly #resolve: HostResolver | undefined;
  /** Effacement des erreurs ZFS activé par la variable d'environnement (#456). */
  readonly zpoolClearEnabled: boolean;
  #connection: TrueNasConnection | null = null;
  #connecting: Promise<TrueNasConnection> | null = null;
  #fingerprint = '';
  #transport: TrueNasTransport | null = null;
  #retryAt = 0;
  #backoff = BACKOFF_MIN_MS;
  #lastError: TrueNasError | null = null;
  #realtime: Realtime | null = null;
  #realtimeWaiters: (() => void)[] = [];
  #disks: { at: number; value: Inventory } | null = null;
  /** Débits des interfaces et des disques sur la dernière heure (un point toutes les 30 s). */
  #traffic: {
    at: number;
    rates: Record<string, { in: number | null; out: number | null }>;
    disks: Realtime['disks'];
  }[] = [];
  /** Début du dépassement en cours (processeur, mémoire) et notification envoyée. */
  #above: Record<'cpu' | 'memory', { since: number; notified: boolean } | null> = {
    cpu: null,
    memory: null,
  };

  constructor(app: FastifyInstance, options: TrueNasServiceOptions = {}) {
    this.#app = app;
    this.#now = options.now ?? Date.now;
    this.#resolve = options.resolve;
    this.zpoolClearEnabled = options.zpoolClear === true;
  }

  configured(): boolean {
    return isServiceConfigured(this.#app.db, 'truenas');
  }

  settings(): TrueNasSettings {
    const stored = getSetting(this.#app.db, SETTING_KEYS.truenas);
    const raw = (typeof stored === 'object' && stored !== null ? stored : {}) as Record<
      string,
      unknown
    >;
    const settings = { ...DEFAULT_TRUENAS_SETTINGS };
    for (const key of Object.keys(settings) as (keyof TrueNasSettings)[]) {
      const field = trueNasSettingsSchema.shape[key].safeParse(raw[key]);
      if (field.success) Object.assign(settings, { [key]: field.data });
    }
    return settings;
  }

  saveSettings(patch: {
    [K in keyof TrueNasSettings]?: TrueNasSettings[K] | undefined;
  }): TrueNasSettings {
    const next = { ...this.settings() };
    for (const [key, value] of Object.entries(patch)) {
      if (value !== undefined) Object.assign(next, { [key]: value });
    }
    setSetting(this.#app.db, SETTING_KEYS.truenas, next);
    return next;
  }

  #target(): TrueNasTarget {
    const config = readServiceConfig(this.#app.db, 'truenas');
    return {
      url: config.url,
      apiKey: config.apiKey,
      user: config.user,
      allowSelfSigned: config.allowSelfSigned,
    };
  }

  /** Connexion authentifiée, ouverte ou rouverte à la demande (délai croissant après un échec). */
  async connection(): Promise<TrueNasConnection> {
    if (!this.configured()) throw new TrueNasError('protocol', 'TrueNAS non configuré');
    const target = this.#target();
    const fingerprint = JSON.stringify(target);
    if (fingerprint !== this.#fingerprint) {
      this.close();
      this.#fingerprint = fingerprint;
      this.#transport = null;
      this.#disks = null;
      this.#retryAt = 0;
      this.#backoff = BACKOFF_MIN_MS;
    }
    if (this.#connection !== null && !this.#connection.closed) return this.#connection;
    if (this.#connecting !== null) return this.#connecting;
    if (this.#now() < this.#retryAt && this.#lastError !== null) throw this.#lastError;
    const attempt = this.#connect(target).finally(() => {
      this.#connecting = null;
    });
    this.#connecting = attempt;
    return attempt;
  }

  async #connect(target: TrueNasTarget): Promise<TrueNasConnection> {
    try {
      const connection = await connectTrueNas(
        target,
        { resolve: this.#resolve },
        this.#transport ?? undefined,
      );
      this.#connection = connection;
      this.#transport = connection.transport;
      this.#lastError = null;
      this.#backoff = BACKOFF_MIN_MS;
      this.#realtime = null;
      this.#traffic = [];
      connection.onClose(() => {
        if (this.#connection === connection) this.#connection = null;
      });
      await connection
        .subscribe('reporting.realtime', (fields) => {
          this.#realtime = normalizeRealtime(fields);
          this.#recordTraffic(this.#realtime);
          for (const wake of this.#realtimeWaiters.splice(0)) wake();
        })
        .catch(() => undefined);
      return connection;
    } catch (error) {
      const failure =
        error instanceof TrueNasError ? error : new TrueNasError('network', String(error));
      this.#lastError = failure;
      // Identifiants refusés : pas la peine de réessayer avant le délai maximal.
      const delay = failure.kind === 'auth' ? BACKOFF_MAX_MS : this.#backoff;
      this.#retryAt = this.#now() + delay;
      this.#backoff = Math.min(BACKOFF_MAX_MS, this.#backoff * 2);
      throw failure;
    }
  }

  /** Ferme la connexion (configuration modifiée, arrêt de l'application). */
  close(): void {
    const connection = this.#connection;
    this.#connection = null;
    connection?.close();
  }

  async #call(method: string, params: unknown[] = []): Promise<unknown> {
    return (await this.connection()).call(method, params);
  }

  /** Sonde de santé : `core.ping` sur la connexion ouverte (ou rouverte). */
  async ping(): Promise<{ ok: boolean; latencyMs: number }> {
    const start = performance.now();
    try {
      await this.#call('core.ping');
      return { ok: true, latencyMs: performance.now() - start };
    } catch {
      return { ok: false, latencyMs: performance.now() - start };
    }
  }

  /** « Tester » des paramètres : connexion neuve avec les valeurs du formulaire. */
  async diagnose(overrides: ServiceTestRequest | null): Promise<Diagnosis> {
    const saved = readServiceConfig(this.#app.db, 'truenas');
    const config = overrides === null ? saved : mergeConfig(saved, overrides);
    if (config.url === '' || config.apiKey === '')
      return { ok: false, category: 'unconfigured', http: null };
    try {
      const connection = await connectTrueNas(
        {
          url: config.url,
          apiKey: config.apiKey,
          user: config.user,
          allowSelfSigned: config.allowSelfSigned,
        },
        { resolve: this.#resolve },
      );
      try {
        await connection.call('core.ping');
      } finally {
        connection.close();
      }
      return { ok: true, category: 'ok', http: null };
    } catch (error) {
      const kind = error instanceof TrueNasError ? error.kind : 'network';
      return {
        ok: false,
        category:
          kind === 'auth'
            ? 'auth'
            : kind === 'network' || kind === 'timeout'
              ? 'network'
              : 'unknown',
        http: null,
      };
    }
  }

  async version(): Promise<string | null> {
    return normalizeSystem(await this.#call('system.info'))?.version ?? null;
  }

  /** Mise à jour proposée par TrueNAS (`update.check_available`) ; `undefined` si indisponible. */
  async checkUpdate(): Promise<ServiceUpdate | null | undefined> {
    try {
      const result = await this.#call('update.check_available');
      if (typeof result !== 'object' || result === null) return null;
      const { status, version } = result as { status?: unknown; version?: unknown };
      return status === 'AVAILABLE' && typeof version === 'string' && version !== ''
        ? { version, source: 'service', url: null }
        : null;
    } catch {
      return undefined;
    }
  }

  /** Dernier temps réel ; attend brièvement le premier événement après une connexion. */
  async #currentRealtime(): Promise<Realtime | null> {
    if (this.#realtime !== null) return this.#realtime;
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, REALTIME_WAIT_MS);
      this.#realtimeWaiters.push(() => {
        clearTimeout(timer);
        resolve();
      });
    });
    return this.#realtime;
  }

  /**
   * Pools avec leur capacité utile (`pool.query`, puis le dataset racine de
   * chacun) ; lève si TrueNAS ne répond pas. Aussi lu par la prévision du
   * stockage (lot 38).
   */
  async pools(): Promise<TrueNasPool[]> {
    const pools = normalizePools(await this.#call('pool.query'));
    const names = pools.map((pool) => pool.name);
    const datasets =
      names.length === 0
        ? []
        : await this.#call('pool.dataset.query', [
            [['id', 'in', names]],
            { extra: { retrieve_children: false } },
          ]).catch(() => null);
    return withUsableCapacity(pools, datasets);
  }

  async overview(): Promise<TrueNasOverview> {
    const target = this.#target();
    const base = {
      insecure: isInsecureUrl(target.url),
      settings: this.settings(),
      clearErrors: this.clearErrorsState(),
    };
    try {
      const [system, pools, alerts, inventory] = await Promise.all([
        this.#call('system.info'),
        this.pools(),
        this.#call('alert.list'),
        this.#inventory(),
      ]);
      const realtime = await this.#currentRealtime();
      return {
        ...base,
        transport: this.#transport,
        error: null,
        system: normalizeSystem(system),
        cpu: realtime?.cpu ?? EMPTY_CPU,
        memory: realtime?.memory ?? EMPTY_MEMORY,
        interfaces: this.#interfaces(
          inventory.interfaces,
          realtime,
          base.settings.hiddenInterfaces,
        ),
        diskIo: {
          readRate: realtime?.disks.readRate ?? null,
          writeRate: realtime?.disks.writeRate ?? null,
          history: this.#traffic.map((point) => ({
            at: new Date(point.at).toISOString(),
            read: point.disks.readRate,
            write: point.disks.writeRate,
          })),
        },
        pools,
        disks: normalizeDisks(inventory.list, inventory.temperatures, pools),
        alerts: normalizeAlerts(alerts),
      };
    } catch (error) {
      return {
        ...base,
        transport: null,
        error: error instanceof TrueNasError ? error.kind : 'network',
        system: null,
        cpu: EMPTY_CPU,
        memory: EMPTY_MEMORY,
        interfaces: [],
        pools: [],
        disks: [],
        alerts: [],
      };
    }
  }

  /**
   * Disques (`disk.query` avec leur pool), températures (`disk.temperatures`,
   * mises en cache par TrueNAS lui-même) et interfaces (`interface.query`),
   * relus au plus une fois par minute ; une lecture en échec reste vide.
   */
  async #inventory(): Promise<Inventory> {
    const now = this.#now();
    if (this.#disks !== null && now - this.#disks.at < DISKS_TTL_MS) return this.#disks.value;
    const [list, temperatures, interfaces] = await Promise.all([
      this.#call('disk.query', [[], { extra: { pools: true } }]).catch(() => []),
      this.#call('disk.temperatures', [[]]).catch(() => ({})),
      this.#call('interface.query').catch(() => []),
    ]);
    const value = { list, temperatures, interfaces };
    this.#disks = { at: now, value };
    return value;
  }

  /** Point d'historique réseau et disques, au plus un toutes les 30 s. */
  #recordTraffic(realtime: Realtime): void {
    const now = this.#now();
    const last = this.#traffic.at(-1);
    if (last !== undefined && now - last.at < TRAFFIC_STEP_MS) return;
    const rates = Object.fromEntries(
      Object.entries(realtime.interfaces).map(([name, value]) => [
        name,
        { in: value.inRate, out: value.outRate },
      ]),
    );
    this.#traffic.push({ at: now, rates, disks: realtime.disks });
    if (this.#traffic.length > TRAFFIC_POINTS) this.#traffic.shift();
  }

  /** Interfaces : adresse (`interface.query`), lien et débits (temps réel), dernière heure. */
  #interfaces(
    rawQuery: unknown,
    realtime: Realtime | null,
    hidden: readonly string[],
  ): TrueNasOverview['interfaces'] {
    const live = realtime?.interfaces ?? {};
    const known = normalizeInterfaces(rawQuery);
    const names = known.length > 0 ? known.map((item) => item.name) : Object.keys(live);
    return names.map((name) => {
      const info = known.find((item) => item.name === name);
      const rates = live[name];
      return {
        name,
        hidden: hidden.includes(name),
        address: info?.address ?? null,
        linkUp: rates?.linkUp ?? info?.linkUp ?? null,
        inRate: rates?.inRate ?? null,
        outRate: rates?.outRate ?? null,
        history: this.#traffic.map((point) => ({
          at: new Date(point.at).toISOString(),
          in: point.rates[name]?.in ?? null,
          out: point.rates[name]?.out ?? null,
        })),
      };
    });
  }

  /** Passage du monitoring : mesure, purge, notifications. Ne lève jamais. */
  async tick(): Promise<void> {
    if (!this.configured()) return;
    const now = this.#now();
    let overview: TrueNasOverview;
    try {
      overview = await this.overview();
    } catch {
      return;
    }
    if (overview.error !== null) return;
    const { cpu, memory } = overview;
    const shown = overview.interfaces.filter((item) => !item.hidden);
    const sum = (values: (number | null)[]) => {
      const known = values.filter((value): value is number => value !== null);
      return known.length === 0 ? null : known.reduce((total, value) => total + value, 0);
    };
    this.#app.db
      .insert(truenasMetrics)
      .values({
        at: new Date(now),
        cpu: cpu.usage,
        memoryUsed: memory.used,
        memoryTotal: memory.total,
        memoryZfsCache: memory.zfsCache,
        memoryServices: memory.services,
        temperature: cpu.temperature,
        // Interfaces masquées exclues du cumul.
        netIn: sum(shown.map((item) => item.inRate)),
        netOut: sum(shown.map((item) => item.outRate)),
        diskRead: overview.diskIo?.readRate ?? null,
        diskWrite: overview.diskIo?.writeRate ?? null,
      })
      .run();
    this.#app.db
      .delete(truenasMetrics)
      .where(lt(truenasMetrics.at, new Date(now - TRUENAS_METRIC_RETENTION_MS)))
      .run();
    await this.#notify(overview, now);
  }

  async #notify(overview: TrueNasOverview, now: number): Promise<void> {
    const app = this.#app;
    const settings = overview.settings;
    const t = await translator(readResolvedPreferences(app.db).display_language);
    const emit = (key: string, message: string) =>
      void app.notifications.emit('truenas_alert', { key, values: { message }, path: '/truenas' });

    // Pools dégradés et alertes critiques actifs : notifiés à leur apparition
    // seulement ; une clé disparue (pool rétabli, alerte résolue ou ignorée)
    // est oubliée, et sera notifiée de nouveau si elle revient.
    const active = new Map<string, string>();
    for (const pool of overview.pools) {
      if (!pool.healthy)
        active.set(
          `pool:${pool.name}:${pool.status}`,
          t('notifications.truenas.pool', { pool: pool.name, status: pool.status }),
        );
    }
    for (const alert of overview.alerts) {
      if (TRUENAS_CRITICAL_LEVELS.includes(alert.level))
        active.set(`alert:${alert.id}`, alert.message);
    }
    const notified = this.#notified();
    for (const [key, message] of active) {
      if (!notified.has(key)) emit(key, message);
    }
    const keys = [...active.keys()].sort();
    if (keys.length !== notified.size || keys.some((key) => !notified.has(key)))
      setSetting(app.db, SETTING_KEYS.truenasNotified, keys);
    const memoryPercent =
      overview.memory.used !== null && overview.memory.total !== null && overview.memory.total > 0
        ? (overview.memory.used / overview.memory.total) * 100
        : null;
    const checks = [
      { id: 'cpu' as const, value: overview.cpu.usage, threshold: settings.cpuPercent },
      { id: 'memory' as const, value: memoryPercent, threshold: settings.memoryPercent },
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
          t(`notifications.truenas.${check.id}`, {
            value: Math.round(check.value),
            threshold: check.threshold,
            minutes: settings.minutes,
          }),
        );
      }
    }
  }

  /**
   * Ignore (`alert.dismiss`) ou rétablit (`alert.restore`) une alerte. Clé
   * d'API sans droit d'écriture sur les alertes : 403 avec un message traduit ;
   * TrueNAS injoignable : 503 ; autre refus : 502.
   */
  async setAlertDismissed(id: string, dismissed: boolean): Promise<void> {
    try {
      await this.#call(dismissed ? 'alert.dismiss' : 'alert.restore', [id]);
    } catch (error) {
      const kind = error instanceof TrueNasError ? error.kind : 'network';
      if (kind === 'auth')
        throw new ApiError(403, 'UPSTREAM_ERROR', {
          service: 'truenas',
          message: 'truenas.alert_action.forbidden',
        });
      if (kind === 'network' || kind === 'timeout' || kind === 'blocked')
        throw new ApiError(503, 'SERVICE_UNREACHABLE', { service: 'truenas' });
      throw new ApiError(502, 'UPSTREAM_ERROR', {
        service: 'truenas',
        message: 'truenas.alert_action.failed',
      });
    }
  }

  /** Adresse et token de l'API d'effacement des erreurs ZFS (#456), vides par défaut. */
  #clearApiConfig(): { url: string; token: string } {
    const stored = getSetting(this.#app.db, SETTING_KEYS.truenasClearApi);
    const raw = (typeof stored === 'object' && stored !== null ? stored : {}) as Record<
      string,
      unknown
    >;
    return {
      url: typeof raw.url === 'string' ? raw.url : '',
      token: typeof raw.token === 'string' ? raw.token : '',
    };
  }

  /** Réglages de l'API d'effacement vus par un admin (sans le token). */
  clearApi(): TrueNasClearApi {
    const { url, token } = this.#clearApiConfig();
    return { url, hasToken: token !== '' };
  }

  /** Champ absent ou token vide : inchangé ; `clearToken` efface le token. */
  saveClearApi(patch: TrueNasClearApiSave): TrueNasClearApi {
    const next = this.#clearApiConfig();
    if (patch.url !== undefined) next.url = patch.url;
    if (patch.clearToken === true) next.token = '';
    else if (patch.token !== undefined && patch.token !== '') next.token = patch.token;
    setSetting(this.#app.db, SETTING_KEYS.truenasClearApi, next);
    return this.clearApi();
  }

  /** `off` sans la variable d'environnement ; `ready` : adresse et token renseignés. */
  clearErrorsState(): TrueNasClearErrorsState {
    if (!this.zpoolClearEnabled) return 'off';
    const { url, token } = this.#clearApiConfig();
    return url !== '' && token !== '' ? 'ready' : 'unconfigured';
  }

  #clearClient(url: string, token: string): ZpoolClearClient {
    return new ZpoolClearClient(
      new HttpClient({
        service: 'truenas',
        // Disjoncteur distinct de TrueNAS lui-même.
        instance: 'zpool-clear',
        baseUrl: url,
        auth: bearer(token),
        timeoutMs: ZPOOL_CLEAR_TIMEOUT_MS,
        health: this.#app.upstream.health,
        logger: this.#app.log,
        ...(this.#app.upstream.dispatcher ? { dispatcher: this.#app.upstream.dispatcher } : {}),
      }),
    );
  }

  /** « Tester » : `GET /pools` avec les valeurs du formulaire (vides → enregistrées). */
  async testClearApi(overrides: { url?: string | undefined; token?: string | undefined }) {
    const saved = this.#clearApiConfig();
    const url = overrides.url !== undefined && overrides.url !== '' ? overrides.url : saved.url;
    const token =
      overrides.token !== undefined && overrides.token !== '' ? overrides.token : saved.token;
    if (url === '' || token === '')
      return { ok: false, category: 'unconfigured' } satisfies TrueNasClearApiTest;
    try {
      await this.#clearClient(url, token).pools();
      return { ok: true, category: 'ok' } satisfies TrueNasClearApiTest;
    } catch (error) {
      return { ok: false, category: zpoolClearProbeOf(error) } satisfies TrueNasClearApiTest;
    }
  }

  /**
   * Efface les erreurs ZFS d'un disque (`zpool clear <pool> <périphérique>`) :
   * API non configurée : 409 ; disque hors pool : 404 ; TrueNAS ou l'API
   * injoignable : 503 ; token refusé : 502 avec un message traduit ; autre
   * refus de l'API : 502 avec son message (sans adresse).
   */
  async clearDiskErrors(name: string): Promise<void> {
    const { url, token } = this.#clearApiConfig();
    if (url === '' || token === '')
      throw new ApiError(409, 'SERVICE_NOT_CONFIGURED', {
        service: 'truenas',
        message: 'truenas.clear.not_configured',
      });
    let rawPools: unknown;
    try {
      rawPools = await this.#call('pool.query');
    } catch {
      throw new ApiError(503, 'SERVICE_UNREACHABLE', { service: 'truenas' });
    }
    const target = findDiskDevice(rawPools, name);
    if (target === null)
      throw new ApiError(404, 'NOT_FOUND', { message: 'truenas.clear.disk_unknown' });
    try {
      await this.#clearClient(url, token).clear(target.pool, target.device);
    } catch (error) {
      const probe = zpoolClearProbeOf(error);
      if (probe === 'network')
        throw new ApiError(503, 'SERVICE_UNREACHABLE', {
          service: 'truenas',
          message: 'truenas.clear.unreachable',
        });
      if (probe === 'auth')
        throw new ApiError(502, 'UPSTREAM_ERROR', {
          service: 'truenas',
          message: 'truenas.clear.forbidden',
        });
      const detail = isUpstreamError(error) ? error.info.message : undefined;
      throw new ApiError(502, 'UPSTREAM_ERROR', {
        service: 'truenas',
        message:
          detail !== undefined && detail !== '' ? scrubAddresses(detail) : 'truenas.clear.failed',
      });
    }
  }

  /** Clés déjà notifiées (alertes critiques, pools dégradés). */
  #notified(): Set<string> {
    const stored = getSetting(this.#app.db, SETTING_KEYS.truenasNotified);
    return new Set(
      Array.isArray(stored) ? stored.filter((key): key is string => typeof key === 'string') : [],
    );
  }

  history(range: TrueNasRange): TrueNasHistory {
    const { buckets, bucketMinutes } = TRUENAS_RANGE_SPECS[range];
    const size = bucketMinutes * MINUTE;
    const now = this.#now();
    const start = (Math.floor(now / size) + 1) * size - buckets * size;
    const rows = this.#app.db.all<{
      bucket: number;
      cpu: number | null;
      memoryZfsCache: number | null;
      memoryServices: number | null;
      memoryUsed: number | null;
      temperature: number | null;
      netIn: number | null;
      netOut: number | null;
      diskRead: number | null;
      diskWrite: number | null;
    }>(sql`
      SELECT CAST((at - ${start}) / ${size} AS INTEGER) AS bucket,
             avg(cpu) AS cpu,
             avg(memory_zfs_cache) AS memoryZfsCache,
             -- Mesures sans ventilation (avant #192) : la mémoire utilisée tient lieu de services.
             avg(coalesce(memory_services, memory_used)) AS memoryServices,
             avg(coalesce(memory_zfs_cache, 0) + coalesce(memory_services, memory_used))
               AS memoryUsed,
             avg(temperature) AS temperature,
             avg(net_in) AS netIn,
             avg(net_out) AS netOut,
             avg(disk_read) AS diskRead,
             avg(disk_write) AS diskWrite
      FROM truenas_metric WHERE at >= ${start} GROUP BY bucket`);
    const empty = () => Array.from({ length: buckets }, (): number | null => null);
    const cpu = empty();
    const memoryZfsCache = empty();
    const memoryServices = empty();
    const memoryUsed = empty();
    const temperature = empty();
    const netIn = empty();
    const netOut = empty();
    const diskRead = empty();
    const diskWrite = empty();
    const round = (value: number | null) => (value === null ? null : Math.round(value * 10) / 10);
    const whole = (value: number | null) => (value === null ? null : Math.round(value));
    for (const row of rows) {
      if (row.bucket < 0 || row.bucket >= buckets) continue;
      cpu[row.bucket] = round(row.cpu);
      memoryZfsCache[row.bucket] = whole(row.memoryZfsCache);
      memoryServices[row.bucket] = whole(row.memoryServices);
      memoryUsed[row.bucket] = whole(row.memoryUsed);
      temperature[row.bucket] = round(row.temperature);
      netIn[row.bucket] = whole(row.netIn);
      netOut[row.bucket] = whole(row.netOut);
      diskRead[row.bucket] = whole(row.diskRead);
      diskWrite[row.bucket] = whole(row.diskWrite);
    }
    return {
      range,
      start: new Date(start).toISOString(),
      bucketMinutes,
      cpu,
      memoryZfsCache,
      memoryServices,
      memoryUsed,
      temperature,
      netIn,
      netOut,
      diskRead,
      diskWrite,
    };
  }
}
