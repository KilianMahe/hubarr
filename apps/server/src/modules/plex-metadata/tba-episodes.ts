// SPDX-License-Identifier: AGPL-3.0-or-later
// Tâche planifiée « plex_episode_tba_refresh » : actualisation des épisodes
// Plex restés en « TBA ».
//
// Plex ne reprend pas de lui-même un épisode ajouté avant la publication de
// son titre, et `plex_metadata_refresh` ne remonte que 7 jours en arrière.
// Chaque semaine (lundi 03:00 par défaut), on parcourt tous les épisodes des
// bibliothèques de séries, sans limite d'ancienneté, et on actualise chacun de
// ceux dont le titre est encore `TBA` ou `TBD` (l'épisode seul), un appel
// après l'autre pour ne pas saturer Plex. Les titres par défaut (`Episode 5`)
// ne comptent pas. Tâche de fond silencieuse : journal serveur, aucune
// notification.

import type { FastifyInstance } from 'fastify';
import { PlexClient } from '../../integrations/activity/plex';
import { httpFor } from '../activity/routes';
import { hasRequiredFields, readServiceConfig } from '../services/config';
import type { TaskOutcome } from '../tasks/scheduler';

/** Titre provisoire d'un épisode : `TBA` ou `TBD`, casse et espaces ignorés. */
export function isTbaTitle(title: string): boolean {
  return /^tb[ad]$/.test(title.replace(/\s+/g, '').toLowerCase());
}

/** Un passage sur le serveur Plex configuré et actif. */
export async function refreshPlexTbaEpisodes(app: FastifyInstance): Promise<TaskOutcome> {
  const config = readServiceConfig(app.db, 'plex');
  if (!config.enabled || !hasRequiredFields('plex', config)) return { processed: 0, failed: [] };
  const client = new PlexClient(httpFor(app, 'plex'));
  let processed = 0;
  try {
    const episodes = (await client.showEpisodes()).filter((episode) => isTbaTitle(episode.title));
    for (const episode of episodes) {
      await client.refreshMetadata(episode.ratingKey);
      processed += 1;
    }
    app.log.info({ service: 'plex', processed }, 'épisodes Plex en TBA : métadonnées actualisées');
    return { processed, failed: [] };
  } catch (error) {
    app.log.warn(
      { err: error, service: 'plex', processed },
      'actualisation des épisodes Plex en TBA impossible',
    );
    return { processed, failed: ['Plex'] };
  }
}
