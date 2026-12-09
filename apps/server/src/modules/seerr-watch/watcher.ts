// SPDX-License-Identifier: AGPL-3.0-or-later
// Sondeur des nouvelles demandes Seerr (#356), toutes les 2 minutes, tant que
// Seerr est configuré : notification `seerr_request` pour chaque demande
// créée depuis le passage précédent.
//
// - Repère persistant (réglage `seerr_requests_seen`) : identifiant de la
//   dernière demande vue (Seerr les numérote dans l'ordre de création). Au
//   premier passage, il est seulement initialisé, sans notifier l'historique ;
//   après un redémarrage, les demandes créées pendant l'arrêt sont envoyées
//   une fois, sans rafale du passé.
// - Seerr injoignable : ni émission ni changement du repère ; nouvel essai au
//   passage suivant. Seerr retiré : repère oublié (une nouvelle configuration
//   repart d'un premier passage).

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { SeerrClient, asRow, asRows, seerrPersonOf, textOf } from '../../integrations/seerr/client';
import { apiKeyServiceClient } from '../services/clients';
import { isServiceConfigured } from '../services/config';
import { deleteSetting, getSetting, setSetting, SETTING_KEYS } from '../settings/settings';

const MINUTE = 60_000;
export const SEERR_WATCH_INTERVAL_MS = 2 * MINUTE;
export const SEERR_WATCH_START_DELAY_MS = 20_000;
/** Demandes relues à chaque passage, les plus récentes d'abord. */
export const SEERR_WATCH_DEPTH = 100;
/** Page de Hubarr ouverte au clic (demandes Seerr). */
export const SEERR_PATH = '/jellyseerr';

const markerSchema = z.object({ lastId: z.number().int().nonnegative() });

type Row = Record<string, unknown>;

const idOf = (row: Row): number | null =>
  typeof row.id === 'number' && Number.isInteger(row.id) && row.id > 0 ? row.id : null;

export class SeerrRequestWatcher {
  readonly #app: FastifyInstance;
  #timer: NodeJS.Timeout | null = null;
  #running: Promise<void> | null = null;
  #stopped = true;

  constructor(app: FastifyInstance) {
    this.#app = app;
  }

  start(startDelayMs = SEERR_WATCH_START_DELAY_MS): () => void {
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

  /** Passage complet ; un passage en cours est réutilisé. */
  tick(): Promise<void> {
    if (this.#running !== null) return this.#running;
    const run = this.#tick().finally(() => {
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
          this.#app.log.warn({ err: error }, 'demandes Seerr : passage en échec');
        })
        .finally(() => {
          if (!this.#stopped) this.#schedule(SEERR_WATCH_INTERVAL_MS);
        });
    }, delayMs);
    this.#timer.unref();
  }

  async #tick(): Promise<void> {
    const app = this.#app;
    if (!isServiceConfigured(app.db, 'seerr')) {
      deleteSetting(app.db, SETTING_KEYS.seerrRequestsSeen);
      return;
    }
    const client = new SeerrClient(apiKeyServiceClient(app, 'seerr'));
    // Seerr injoignable : l'erreur remonte, le repère reste tel quel.
    const rows = asRows((await client.requests(SEERR_WATCH_DEPTH, 0, null, 'added')).results);
    const stored = markerSchema.safeParse(getSetting(app.db, SETTING_KEYS.seerrRequestsSeen));
    const previous = stored.success ? stored.data.lastId : null;
    const ids = rows.flatMap((row) => idOf(row) ?? []);
    const lastId = Math.max(previous ?? 0, ...ids);
    if (previous !== null) {
      const fresh = rows
        .filter((row) => (idOf(row) ?? 0) > previous)
        .sort((a, b) => (idOf(a) ?? 0) - (idOf(b) ?? 0));
      for (const row of fresh) {
        const enriched = await client.enrich(row);
        const media = asRow(row.media);
        const tmdbId = typeof media.tmdbId === 'number' ? media.tmdbId : null;
        const title =
          textOf(asRow(enriched.tmdb).title) ??
          (tmdbId === null ? `#${String(idOf(row))}` : `TMDB ${String(tmdbId)}`);
        void app.notifications.emit('seerr_request', {
          key: `seerr:${String(idOf(row))}`,
          values: { user: seerrPersonOf(row.requestedBy)?.displayName ?? '?', title },
          path: SEERR_PATH,
        });
      }
    }
    setSetting(app.db, SETTING_KEYS.seerrRequestsSeen, { lastId });
  }
}
