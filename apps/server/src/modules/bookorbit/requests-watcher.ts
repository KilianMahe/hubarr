// SPDX-License-Identifier: AGPL-3.0-or-later
// Sondeur des demandes de livres BookOrbit (#509), toutes les 2 minutes, tant
// que BookOrbit est configuré, sur le modèle de celui de Seerr
// (`modules/seerr-watch`). BookOrbit n'a pas de webhook : chaque passage relit
// les 100 dernières demandes en attente et les 100 dernières disponibles.
// - `bookorbit_request` : demande en attente apparue depuis le passage
//   précédent (BookOrbit numérote les demandes dans l'ordre de création) ;
// - `bookorbit_request_available` : demande devenue disponible.
//
// Repère persistant (réglage `bookorbit_requests_seen`) : dernière demande en
// attente vue et demandes disponibles connues. Au premier passage, il est
// seulement initialisé, sans notifier l'historique. BookOrbit injoignable, ou
// clé sans la permission des demandes : ni émission ni changement du repère.
// BookOrbit retiré, ou demandes désactivées (#576) : repère oublié.

import type { BookorbitRequest } from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { BookorbitRefusedError } from '../../integrations/bookorbit/requests';
import { bookorbitClient } from '../services/clients';
import { isBookorbitRequestsEnabled } from '../services/config';
import { deleteSetting, getSetting, setSetting, SETTING_KEYS } from '../settings/settings';

const MINUTE = 60_000;
export const BOOKORBIT_WATCH_INTERVAL_MS = 2 * MINUTE;
export const BOOKORBIT_WATCH_START_DELAY_MS = 25_000;
/** Page de Hubarr ouverte au clic (Demandes › BookOrbit). */
export const BOOKORBIT_REQUESTS_PATH = '/demandes/bookorbit';

const markerSchema = z.object({
  lastId: z.number().int().nonnegative(),
  available: z.array(z.number().int()),
});

export class BookorbitRequestWatcher {
  readonly #app: FastifyInstance;
  #timer: NodeJS.Timeout | null = null;
  #running: Promise<void> | null = null;
  #stopped = true;

  constructor(app: FastifyInstance) {
    this.#app = app;
  }

  start(startDelayMs = BOOKORBIT_WATCH_START_DELAY_MS): () => void {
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
          this.#app.log.warn({ err: error }, 'demandes BookOrbit : passage en échec');
        })
        .finally(() => {
          if (!this.#stopped) this.#schedule(BOOKORBIT_WATCH_INTERVAL_MS);
        });
    }, delayMs);
    this.#timer.unref();
  }

  async #tick(): Promise<void> {
    const app = this.#app;
    if (!isBookorbitRequestsEnabled(app.db)) {
      deleteSetting(app.db, SETTING_KEYS.bookorbitRequestsSeen);
      return;
    }
    const client = bookorbitClient(app);
    let pending: BookorbitRequest[];
    let available: BookorbitRequest[];
    try {
      [pending, available] = await Promise.all([
        client.latestRequests('pending'),
        client.latestRequests('available'),
      ]);
    } catch (error) {
      // Clé sans la permission des demandes : rien à suivre, sans bruit.
      if (error instanceof BookorbitRefusedError) return;
      throw error;
    }
    const stored = markerSchema.safeParse(getSetting(app.db, SETTING_KEYS.bookorbitRequestsSeen));
    const previous = stored.success ? stored.data : null;
    const lastId = Math.max(previous?.lastId ?? 0, ...pending.map((request) => request.id));
    if (previous !== null) {
      const known = new Set(previous.available);
      const fresh = pending
        .filter((request) => request.id > previous.lastId)
        .sort((a, b) => a.id - b.id);
      for (const request of fresh) {
        void app.notifications.emit('bookorbit_request', {
          key: `bookorbit-request:${String(request.id)}`,
          values: { user: request.requester, title: request.title },
          path: BOOKORBIT_REQUESTS_PATH,
        });
      }
      for (const request of available.filter((entry) => !known.has(entry.id))) {
        void app.notifications.emit('bookorbit_request_available', {
          key: `bookorbit-available:${String(request.id)}`,
          values: { user: request.requester, title: request.title },
          path: BOOKORBIT_REQUESTS_PATH,
        });
      }
    }
    setSetting(app.db, SETTING_KEYS.bookorbitRequestsSeen, {
      lastId,
      available: available.map((request) => request.id),
    });
  }
}
