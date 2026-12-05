// SPDX-License-Identifier: AGPL-3.0-or-later
// Tâche planifiée « plex_metadata_refresh » (lot 42) : actualisation des
// métadonnées des derniers ajouts Plex.
//
// Une fiche ajoutée tôt (titre « TBA », résumé ou vignette manquants) n'est
// pas reprise d'elle-même par Plex. Chaque jour (minuit par défaut), on prend
// les films et les épisodes ajoutés depuis le dernier passage réussi et on
// actualise chacun (l'épisode seul, ni sa saison ni sa série), un appel après
// l'autre pour ne pas saturer Plex. Fenêtre : depuis le dernier passage
// réussi (`task_plex_metadata_refresh_since`), 24 h au premier passage,
// 7 jours au plus. Un passage en échec ne fait pas avancer la fenêtre.
// Tâche de fond silencieuse : journal serveur, aucune notification.

import type { FastifyInstance } from 'fastify';
import { PlexClient } from '../../integrations/activity/plex';
import { httpFor } from '../activity/routes';
import { hasRequiredFields, readServiceConfig } from '../services/config';
import { getSetting, setSetting } from '../settings/settings';
import type { TaskOutcome } from '../tasks/scheduler';

/** Début de la fenêtre du prochain passage (secondes Unix). */
export const PLEX_METADATA_CURSOR_KEY = 'task_plex_metadata_refresh_since';
/** Fenêtre du premier passage. */
export const FIRST_WINDOW_S = 24 * 3600;
/** Fenêtre la plus longue (Hubarr arrêté, Plex longtemps injoignable). */
export const MAX_WINDOW_S = 7 * 24 * 3600;

/** Début de la fenêtre : dernier passage réussi, borné à 7 jours. */
export function windowStart(nowS: number, cursor: unknown): number {
  const since =
    typeof cursor === 'number' && Number.isFinite(cursor) && cursor <= nowS
      ? cursor
      : nowS - FIRST_WINDOW_S;
  return Math.max(since, nowS - MAX_WINDOW_S);
}

/** Un passage sur le serveur Plex configuré et actif. */
export async function refreshPlexMetadata(
  app: FastifyInstance,
  now: number = Date.now(),
): Promise<TaskOutcome> {
  const config = readServiceConfig(app.db, 'plex');
  if (!config.enabled || !hasRequiredFields('plex', config)) return { processed: 0, failed: [] };
  const nowS = Math.floor(now / 1000);
  const since = windowStart(nowS, getSetting(app.db, PLEX_METADATA_CURSOR_KEY));
  const client = new PlexClient(httpFor(app, 'plex'));
  let processed = 0;
  try {
    const keys = await client.addedSince(since);
    for (const key of keys) {
      await client.refreshMetadata(key);
      processed += 1;
    }
    // Fenêtre suivante : depuis le début de ce passage (un ajout pendant le
    // passage sera repris au suivant).
    setSetting(app.db, PLEX_METADATA_CURSOR_KEY, nowS);
    app.log.info(
      { service: 'plex', since: new Date(since * 1000).toISOString(), processed },
      'derniers ajouts Plex : métadonnées actualisées',
    );
    return { processed, failed: [] };
  } catch (error) {
    app.log.warn(
      { err: error, service: 'plex', processed },
      'actualisation des métadonnées des derniers ajouts Plex impossible',
    );
    return { processed, failed: ['Plex'] };
  }
}
