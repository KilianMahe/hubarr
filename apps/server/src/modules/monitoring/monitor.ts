// SPDX-License-Identifier: AGPL-3.0-or-later
// Sondeur de fond du monitoring (lot 3), indépendant des abonnés du flux temps
// réel : toutes les `intervalSeconds` (60 s par défaut), chaque service et
// chaque instance Radarr/Sonarr configurés passent par `app.serviceHealth`
// (un seul état de santé, partagé avec le menu Services et la carte de la
// barre latérale) ; le résultat est enregistré (`service_sample`).
//
// - Notification « service injoignable » après `downAfterMinutes` minutes
//   d'indisponibilité continue, une fois par incident, puis « service
//   rétabli » au retour (seulement si l'incident a été notifié). L'incident
//   en cours est repris de la base au démarrage.
// - Versions relues chaque heure (et au retour d'un service) ; mises à jour
//   vérifiées toutes les 6 h (API du service, sinon GitHub, cache 6 h par
//   dépôt ; aucun appel à GitHub si l'option est désactivée). Une nouvelle
//   version disponible est notifiée. La nouvelle version de Hubarr lui-même
//   est vérifiée au même moment (`app.appUpdate`, lot 27).
// - Cumul horaire et purge des échantillons chaque heure.
// - Relevé horaire de l'occupation des volumes (`app.storage`, lot 38).
// - Mesures de l'hôte et leurs alertes (`app.host`, ticket #397).
// - Mesures de la machine lue par Glances (`app.glances`, ticket #398).
// - Mesures et alertes des cartes graphiques (`app.gpu`, Vikunja #308).

import {
  INSTANCE_TYPES,
  MONITORED_FLAT_SERVICES,
  SERVICE_RELEASE_SOURCES,
  SERVICE_SETTINGS,
  type MonitoredService,
  type MonitoredStatus,
  type MonitoringResponse,
  type ServiceUpdate,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { latestRelease, type LatestRelease } from '../../integrations/github/releases';
import { classifyLatency, isHealthyStatus } from '../health/service-health';
import { listEnabledInstances } from '../instances/instances';
import { isServiceConfigured } from '../services/config';
import { lastState, recordSamples, rollupSamples, uptimes, type Sample } from './samples';
import { readMonitoringSettings } from './settings';
import { githubUpdate, readVersion, serviceReportedUpdate, type MonitoredTarget } from './versions';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
export const VERSION_REFRESH_MS = HOUR;
export const UPDATE_CHECK_MS = 6 * HOUR;
export const ROLLUP_INTERVAL_MS = HOUR;
/** Premier passage peu après le démarrage. */
export const MONITOR_START_DELAY_MS = 5_000;
/** Page de Hubarr ouverte au clic sur une notification du monitoring. */
export const MONITORING_PATH = '/monitoring';

/**
 * Cibles suivies, dans l'ordre d'affichage : instances Radarr/Sonarr, puis les
 * autres services (`MONITORED_FLAT_SERVICES` : ni TMDB, ni Gluetun sans sonde).
 */
export function monitoredTargets(app: FastifyInstance): MonitoredTarget[] {
  const targets: MonitoredTarget[] = [];
  const flat = (id: (typeof MONITORED_FLAT_SERVICES)[number]) => {
    if (isServiceConfigured(app.db, id))
      targets.push({ key: id, service: id, instance: null, name: SERVICE_SETTINGS[id].label });
  };
  for (const type of INSTANCE_TYPES) {
    for (const row of listEnabledInstances(app.db, type)) {
      targets.push({
        key: `${type}:${row.slug}`,
        service: type,
        instance: row.slug,
        name: row.name,
      });
    }
  }
  for (const id of MONITORED_FLAT_SERVICES) flat(id);
  return targets;
}

interface TargetState {
  status: MonitoredStatus | null;
  latencyMs: number | null;
  checkedAt: number | null;
  downSince: number | null;
  /** L'incident en cours a été notifié (« rétabli » sera envoyé au retour). */
  notifiedDown: boolean;
  version: string | null;
  versionAt: number | null;
  update: ServiceUpdate | null;
}

export interface ServiceMonitorOptions {
  now?: () => number;
}

export class ServiceMonitor {
  readonly #app: FastifyInstance;
  readonly #now: () => number;
  readonly #states = new Map<string, TargetState>();
  readonly #releases = new Map<string, { at: number; release: LatestRelease | null }>();
  #timer: NodeJS.Timeout | null = null;
  #running: Promise<void> | null = null;
  #stopped = true;
  #lastRollup = 0;
  #updatesCheckedAt: number | null = null;
  #updatesRequested = false;

  constructor(app: FastifyInstance, options: ServiceMonitorOptions = {}) {
    this.#app = app;
    this.#now = options.now ?? Date.now;
  }

  /** Démarre le sondeur (premier passage après `startDelayMs`) ; renvoie la fonction d'arrêt. */
  start(startDelayMs = MONITOR_START_DELAY_MS): () => void {
    this.#stopped = false;
    this.#schedule(startDelayMs);
    return () => {
      this.#stopped = true;
      if (this.#timer !== null) clearTimeout(this.#timer);
      this.#timer = null;
    };
  }

  /** Attend la fin du passage en cours (arrêt de l'application, tests). */
  async idle(): Promise<void> {
    await this.#running?.catch(() => undefined);
  }

  /** Passage complet (sondes, versions, mises à jour, cumul) ; un passage en cours est réutilisé. */
  tick(): Promise<void> {
    if (this.#running !== null) return this.#running;
    const run = this.#tick().finally(() => {
      this.#running = null;
    });
    this.#running = run;
    return run;
  }

  /** Bouton « Actualiser » : passage immédiat, mises à jour comprises. */
  async refresh(): Promise<void> {
    await this.#running?.catch(() => undefined);
    this.#updatesRequested = true;
    await this.tick();
  }

  /** Réglages modifiés : replanifie et refait la vérification des mises à jour au prochain passage. */
  settingsChanged(): void {
    this.#updatesRequested = true;
    if (!readMonitoringSettings(this.#app.db).githubUpdates) {
      for (const state of this.#states.values()) {
        if (state.update?.source === 'github') state.update = null;
      }
      this.#app.appUpdate.reset();
    }
    if (!this.#stopped) this.#schedule(readMonitoringSettings(this.#app.db).intervalSeconds * 1000);
  }

  snapshot(): MonitoringResponse {
    const now = this.#now();
    const uptime = uptimes(this.#app.db, now);
    const iso = (at: number | null) => (at === null ? null : new Date(at).toISOString());
    const services: MonitoredService[] = monitoredTargets(this.#app).map((target) => {
      const state = this.#state(target.key);
      return {
        key: target.key,
        service: target.service,
        instance: target.instance,
        name: target.name,
        status: state.status,
        latencyMs: state.latencyMs,
        checkedAt: iso(state.checkedAt),
        downSince: iso(state.downSince),
        version: state.version,
        update: state.update,
        uptime: uptime.get(target.key) ?? { day: null, week: null, month: null },
      };
    });
    return {
      settings: readMonitoringSettings(this.#app.db),
      services,
      updatesCheckedAt: iso(this.#updatesCheckedAt),
    };
  }

  #schedule(delayMs: number): void {
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      this.#timer = null;
      void this.tick()
        .catch((error: unknown) => {
          this.#app.log.warn({ err: error }, 'monitoring : passage en échec');
        })
        .finally(() => {
          if (!this.#stopped) {
            this.#schedule(readMonitoringSettings(this.#app.db).intervalSeconds * 1000);
          }
        });
    }, delayMs);
    this.#timer.unref();
  }

  /** État d'une cible, repris de la base à la première lecture. */
  #state(key: string): TargetState {
    let state = this.#states.get(key);
    if (state !== undefined) return state;
    const last = lastState(this.#app.db, key);
    const settings = readMonitoringSettings(this.#app.db);
    const downSince = last?.downSince ?? null;
    state = {
      status: last === null ? null : last.ok ? classifyLatency(last.latencyMs ?? 0) : 'down',
      latencyMs: last?.ok ? last.latencyMs : null,
      checkedAt: last?.at ?? null,
      downSince,
      // Incident assez long pour avoir été notifié avant le redémarrage.
      notifiedDown:
        downSince !== null && this.#now() - downSince >= settings.downAfterMinutes * MINUTE,
      version: null,
      versionAt: null,
      update: null,
    };
    this.#states.set(key, state);
    return state;
  }

  /**
   * Étape d'un passage, isolée : son échec est journalisé et n'empêche pas les
   * suivantes (#356 : TrueNAS et le stockage, en fin de passage, étaient
   * sautés par une erreur plus tôt).
   */
  async #step(name: string, task: () => void | Promise<void>): Promise<void> {
    try {
      await task();
    } catch (error) {
      this.#app.log.warn({ err: error, step: name }, 'monitoring : étape en échec');
    }
  }

  async #tick(): Promise<void> {
    const app = this.#app;
    const settings = readMonitoringSettings(app.db);
    const targets = monitoredTargets(app);
    const now = this.#now();
    const recovered: MonitoredTarget[] = [];
    await this.#step('probes', () =>
      this.#probe(targets, settings.downAfterMinutes, now, recovered),
    );
    await this.#step('versions', () => this.#refreshVersions(targets, recovered, now));
    if (
      this.#updatesRequested ||
      this.#updatesCheckedAt === null ||
      now - this.#updatesCheckedAt >= UPDATE_CHECK_MS
    ) {
      this.#updatesRequested = false;
      await this.#step('updates', () => this.#checkUpdates(targets, settings.githubUpdates, now));
    }
    if (now - this.#lastRollup >= ROLLUP_INTERVAL_MS) {
      this.#lastRollup = now;
      await this.#step('rollup', () => {
        rollupSamples(app.db, now);
      });
    }
    // Mesures et alertes de TrueNAS (lot 5), au même rythme que les sondes.
    await this.#step('truenas', () => app.truenas.tick());
    // Mesures et alertes de la machine qui héberge Hubarr (ticket #397).
    await this.#step('host', () => app.host.tick());
    // Mesures de la machine lue par Glances (ticket #398).
    await this.#step('glances', () => app.glances.tick());
    // Mesures et alertes des cartes graphiques lues par gpu-dashboard (Vikunja #308).
    await this.#step('gpu', () => app.gpu.tick());
    // Relevé horaire des volumes et prévision du stockage (lot 38).
    await this.#step('storage', () => app.storage.tick());
  }

  /** Sondes : état de chaque cible, incidents notifiés, échantillons enregistrés. */
  async #probe(
    targets: MonitoredTarget[],
    downAfterMinutes: number,
    now: number,
    recovered: MonitoredTarget[],
  ): Promise<void> {
    const app = this.#app;
    const results = await Promise.all(
      targets.map(async (target) => ({
        target,
        result: await app.serviceHealth.statusFor(target.service, target.instance ?? undefined),
      })),
    );
    const samples: Sample[] = [];
    for (const { target, result } of results) {
      if (result.status === null) continue;
      const state = this.#state(target.key);
      const ok = isHealthyStatus(result.status) === true;
      const latencyMs = ok && result.latencyMs !== null ? Math.round(result.latencyMs) : null;
      samples.push({ target: target.key, at: now, ok, latencyMs });
      state.status = result.status;
      state.latencyMs = latencyMs;
      state.checkedAt = now;
      if (!ok) {
        state.downSince ??= now;
        const minutes = Math.floor((now - state.downSince) / MINUTE);
        if (!state.notifiedDown && now - state.downSince >= downAfterMinutes * MINUTE) {
          state.notifiedDown = true;
          void app.notifications.emit('service_down', {
            key: `${target.key}:${String(state.downSince)}`,
            values: { service: target.name, minutes },
            path: MONITORING_PATH,
          });
        }
      } else if (state.downSince !== null) {
        if (state.notifiedDown) {
          void app.notifications.emit('service_up', {
            key: `${target.key}:${String(state.downSince)}`,
            values: { service: target.name },
            path: MONITORING_PATH,
          });
        }
        state.downSince = null;
        state.notifiedDown = false;
        recovered.push(target);
      }
    }
    recordSamples(app.db, samples);
  }

  /** Relit la version des cibles joignables : absente, de plus d'une heure, ou service rétabli. */
  async #refreshVersions(
    targets: MonitoredTarget[],
    recovered: MonitoredTarget[],
    now: number,
  ): Promise<void> {
    const due = targets.filter((target) => {
      const state = this.#state(target.key);
      if (isHealthyStatus(state.status) !== true) return false;
      return (
        state.versionAt === null ||
        now - state.versionAt >= VERSION_REFRESH_MS ||
        recovered.includes(target)
      );
    });
    await Promise.all(
      due.map(async (target) => {
        const state = this.#state(target.key);
        try {
          state.version = await readVersion(this.#app, target);
        } catch {
          // Version précédente gardée ; nouvel essai au prochain passage.
          return;
        }
        state.versionAt = now;
      }),
    );
  }

  async #checkUpdates(targets: MonitoredTarget[], github: boolean, now: number): Promise<void> {
    await Promise.all([
      this.#app.appUpdate.check(),
      ...targets.map(async (target) => {
        const state = this.#state(target.key);
        let update = await serviceReportedUpdate(this.#app, target);
        if (update === undefined) {
          const source = SERVICE_RELEASE_SOURCES[target.service];
          update =
            github && source !== undefined && state.version !== null
              ? githubUpdate(await this.#release(source.repo, now), state.version)
              : null;
        }
        const previous = state.update?.version;
        state.update = update;
        if (update !== null && update.version !== previous) {
          void this.#app.notifications.emit('update_available', {
            key: `${target.key}:${update.version}`,
            values: {
              service: target.name,
              version: update.version,
              current: state.version ?? '?',
            },
            path: MONITORING_PATH,
          });
        }
      }),
    ]);
    this.#updatesCheckedAt = now;
  }

  /** Dernière release d'un dépôt, gardée 6 h (échec : valeur précédente, nouvel essai au passage suivant). */
  async #release(repo: string, now: number): Promise<LatestRelease | null> {
    const cached = this.#releases.get(repo);
    if (cached !== undefined && now - cached.at < UPDATE_CHECK_MS) return cached.release;
    const source = Object.values(SERVICE_RELEASE_SOURCES).find((item) => item.repo === repo);
    if (source === undefined) return null;
    try {
      const release = await latestRelease(source, { dispatcher: this.#app.upstream.dispatcher });
      this.#releases.set(repo, { at: now, release });
      return release;
    } catch (error) {
      this.#app.log.info({ err: error, repo }, 'monitoring : release GitHub illisible');
      return cached?.release ?? null;
    }
  }
}
