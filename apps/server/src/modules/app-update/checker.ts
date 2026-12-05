// SPDX-License-Identifier: AGPL-3.0-or-later
// Avis de nouvelle version de Hubarr (lot 27) : dernière release du dépôt
// public sur GitHub, comparée à la version installée (`HUBARR_VERSION`).
//
// La vérification suit celle des mises à jour des services (monitoring :
// toutes les 6 h, bouton « Actualiser », réglages modifiés) et la même option
// « Vérifier les mises à jour sur GitHub » : désactivée, aucun appel. Une
// version de développement ou une image locale n'est jamais vérifiée. Une
// nouvelle version est notifiée une fois (`hubarr_update`, admins). Un échec
// garde le résultat précédent ; nouvel essai à la vérification suivante.

import {
  HUBARR_RELEASE_SOURCE,
  isComparableVersion,
  isHubarrUpdate,
  type AppRelease,
  type AppUpdateResponse,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { latestReleaseDetails, type ReleaseDetails } from '../../integrations/github/releases';
import { readMonitoringSettings } from '../monitoring/settings';

/** Page de Hubarr ouverte au clic sur la notification. */
export const ABOUT_PATH = '/a-propos';

export interface AppUpdateCheckerOptions {
  /** Version installée (`HUBARR_VERSION`). */
  version: string;
  now?: () => number;
}

export class AppUpdateChecker {
  readonly #app: FastifyInstance;
  readonly #version: string;
  readonly #now: () => number;
  /** Dernière release lue (`null` : le dépôt n'en a pas), `undefined` : jamais lue. */
  #release: ReleaseDetails | null | undefined = undefined;
  #checkedAt: number | null = null;
  /** Version déjà notifiée (une fois par version et par démarrage ; le notifieur déduplique aussi). */
  #notified: string | null = null;

  constructor(app: FastifyInstance, options: AppUpdateCheckerOptions) {
    this.#app = app;
    this.#version = options.version;
    this.#now = options.now ?? Date.now;
  }

  get version(): string {
    return this.#version;
  }

  /** La vérification peut avoir lieu (version publiée). */
  get supported(): boolean {
    return isComparableVersion(this.#version);
  }

  #enabled(): boolean {
    return readMonitoringSettings(this.#app.db).githubUpdates;
  }

  /** Lit la dernière release (si l'option est active) et notifie une nouvelle version. */
  async check(): Promise<void> {
    if (!this.supported || !this.#enabled()) return;
    try {
      this.#release = await latestReleaseDetails(HUBARR_RELEASE_SOURCE.repo, {
        dispatcher: this.#app.upstream.dispatcher,
      });
      this.#checkedAt = this.#now();
    } catch (error) {
      this.#app.log.info({ err: error }, 'mise à jour de Hubarr : release GitHub illisible');
      return;
    }
    const latest = this.#available();
    if (latest !== null && latest.version !== this.#notified) {
      this.#notified = latest.version;
      void this.#app.notifications.emit('hubarr_update', {
        key: `hubarr:${latest.version}`,
        values: { version: latest.version, current: this.#version },
        path: ABOUT_PATH,
      });
    }
  }

  /** Option désactivée : oublie la release lue. */
  reset(): void {
    this.#release = undefined;
    this.#checkedAt = null;
  }

  #available(): AppRelease | null {
    const release = this.#release;
    if (release === null || release === undefined || release.prerelease) return null;
    if (!isHubarrUpdate(release.version, this.#version)) return null;
    return {
      version: release.version,
      url: release.url,
      notes: release.notes,
      publishedAt: release.publishedAt,
    };
  }

  snapshot(): AppUpdateResponse {
    const base = {
      current: this.#version,
      checkedAt: this.#checkedAt === null ? null : new Date(this.#checkedAt).toISOString(),
    };
    if (!this.supported) return { ...base, status: 'unsupported', latest: null, checkedAt: null };
    if (!this.#enabled()) return { ...base, status: 'disabled', latest: null, checkedAt: null };
    if (this.#release === undefined) return { ...base, status: 'pending', latest: null };
    const latest = this.#available();
    return latest === null
      ? { ...base, status: 'up_to_date', latest: null }
      : { ...base, status: 'available', latest };
  }
}
