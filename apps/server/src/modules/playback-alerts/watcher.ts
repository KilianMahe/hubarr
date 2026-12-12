// SPDX-License-Identifier: AGPL-3.0-or-later
// Sondeur des alertes de lecture (lot 34), chaque minute tant qu'une règle est
// active : lit l'activité partagée (`sharedActivity`, la même que les pages et
// le flux temps réel) des serveurs média et des outils de suivi configurés,
// dédoublonne les lectures (`rules.ts`) et notifie `playback_alert`.
//
// Anti-répétition, en deux temps :
// - une règle franchie n'est notifiée qu'à son franchissement : tant qu'elle
//   le reste, rien de plus ; elle peut l'être de nouveau après être repassée
//   sous le seuil ;
// - le bus de notifications ne renvoie pas une même clé avant le délai de
//   répétition de `playback_alert` (une heure), ce qui couvre les seuils qui
//   oscillent et les redémarrages.
// Un fichier 4K transcodé est notifié une fois par lecture (clé de session).

import {
  ACTIVITY_SERVICES,
  type ActivityServiceId,
  type ActivitySession,
  type PlaybackSnapshot,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { translator } from '../../i18n/translator';
import { sharedActivity } from '../activity/routes';
import { isServiceConfigured } from '../services/config';
import { readResolvedPreferences } from '../settings/preferences';
import { evaluatePlayback, mergeSessions, titleIdentity, type SourcedSession } from './rules';
import { anyRuleEnabled, readPlaybackAlertSettings } from './settings';

export const PLAYBACK_INTERVAL_MS = 60_000;
export const PLAYBACK_START_DELAY_MS = 20_000;
/** Lien des alertes (#488) : onglet « En cours » de la page Activité, lectures de tous les serveurs. */
export const PLAYBACK_PATH = '/activite/en-cours';

/** Condition notifiée d'un fichier 4K transcodé : une par lecture. */
function readingKey(item: SourcedSession): string {
  const id = item.session.sessionKey ?? titleIdentity(item.session);
  return `transcode_4k:${item.service}:${id}`;
}

export class PlaybackAlertWatcher {
  readonly #app: FastifyInstance;
  readonly #now: () => number;
  #timer: NodeJS.Timeout | null = null;
  #running: Promise<void> | null = null;
  #stopped = true;
  #snapshot: PlaybackSnapshot | null = null;
  /** Conditions franchies au relevé précédent (déjà notifiées). */
  #active = new Set<string>();

  constructor(app: FastifyInstance, options: { now?: () => number } = {}) {
    this.#app = app;
    this.#now = options.now ?? Date.now;
  }

  start(startDelayMs = PLAYBACK_START_DELAY_MS): () => void {
    this.#stopped = false;
    this.#schedule(startDelayMs);
    return () => {
      this.#stopped = true;
      if (this.#timer !== null) clearTimeout(this.#timer);
      this.#timer = null;
    };
  }

  async idle(): Promise<void> {
    await this.#running?.catch(() => undefined);
  }

  /** Dernier relevé, `null` avant le premier. */
  snapshot(): PlaybackSnapshot | null {
    return this.#snapshot;
  }

  /**
   * Relevé ; un relevé en cours est réutilisé. Sans règle active, rien n'est
   * lu, sauf relevé demandé (`force`, bouton « Vérifier maintenant »).
   */
  tick(force = false): Promise<void> {
    if (this.#running !== null) return this.#running;
    const run = this.#tick(force).finally(() => {
      this.#running = null;
    });
    this.#running = run;
    return run;
  }

  #schedule(delayMs: number): void {
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      this.#timer = null;
      void this.tick()
        .catch((error: unknown) => {
          this.#app.log.warn({ err: error }, 'alertes de lecture : relevé en échec');
        })
        .finally(() => {
          if (!this.#stopped) this.#schedule(PLAYBACK_INTERVAL_MS);
        });
    }, delayMs);
    this.#timer.unref();
  }

  /** Sessions des sources configurées et joignables. */
  async #collect(): Promise<{ service: ActivityServiceId; sessions: ActivitySession[] }[]> {
    const app = this.#app;
    const services = ACTIVITY_SERVICES.filter((service) => isServiceConfigured(app.db, service));
    const results = await Promise.all(
      services.map(async (service) => {
        try {
          const activity = await sharedActivity(app, service);
          return activity.connected ? [{ service, sessions: activity.sessions }] : [];
        } catch {
          return [];
        }
      }),
    );
    return results.flat();
  }

  async #tick(force: boolean): Promise<void> {
    const app = this.#app;
    const settings = readPlaybackAlertSettings(app.db);
    if (!force && !anyRuleEnabled(settings)) {
      this.#active.clear();
      return;
    }
    const sources = await this.#collect();
    const sessions = mergeSessions(sources);
    const result = evaluatePlayback(sessions, settings);
    this.#snapshot = {
      at: new Date(this.#now()).toISOString(),
      sources: sources.map((source) => source.service),
      streams: result.streams,
      transcodes: result.transcodes,
      bandwidthMbps: result.bandwidthMbps,
      transcodes4k: result.transcoded4k.length,
      breached: result.breached,
    };

    const current = new Set<string>();
    const fresh: { key: string; message: () => string; path: string }[] = [];
    const raise = (key: string, path: string, message: () => string) => {
      current.add(key);
      if (!this.#active.has(key)) fresh.push({ key, message, path });
    };
    const t = await translator(readResolvedPreferences(app.db).display_language);
    if (result.breached.includes('transcodes'))
      raise('transcodes', PLAYBACK_PATH, () =>
        t('notifications.playback.transcodes', {
          count: result.transcodes,
          max: settings.transcodesMax,
        }),
      );
    if (result.breached.includes('bandwidth'))
      raise('bandwidth', PLAYBACK_PATH, () =>
        t('notifications.playback.bandwidth', {
          value: result.bandwidthMbps,
          max: settings.bandwidthMaxMbps,
        }),
      );
    if (result.breached.includes('transcode_4k'))
      for (const item of result.transcoded4k)
        raise(readingKey(item), PLAYBACK_PATH, () =>
          t('notifications.playback.transcode_4k', {
            title: item.session.title ?? '?',
            user: item.session.userDisplayName ?? '?',
            player: item.session.player ?? item.session.product ?? '?',
          }),
        );
    this.#active = current;

    for (const alert of fresh)
      void app.notifications.emit('playback_alert', {
        key: `playback:${alert.key}`,
        values: { message: alert.message() },
        path: alert.path,
      });
  }
}
