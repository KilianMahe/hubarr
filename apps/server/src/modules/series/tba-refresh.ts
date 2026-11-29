// SPDX-License-Identifier: AGPL-3.0-or-later
// Tâche planifiée « sonarr_tba_refresh » : relance des imports Sonarr bloqués
// par un titre TBA.
//
// Sonarr refuse d'importer un épisode diffusé récemment dont le titre est
// encore « TBA » (ou absent) ; le téléchargement reste dans la file jusqu'à ce
// que la tâche « Refresh Series » de Sonarr (toutes les 12 h) récupère le vrai
// titre. À chaque passage, on cherche ces éléments dans la file de chaque
// instance active et on lance « Actualiser & scanner » (`RefreshSeries`) sur
// leurs séries : Sonarr retente ensuite l'import de lui-même. Activation et
// fréquence : `modules/tasks`.

import type { FastifyInstance } from 'fastify';
import type { SonarrQueueResource } from '../../integrations/sonarr/types';
import { listEnabledInstances } from '../instances/instances';
import { sonarrClient } from '../services/clients';
import type { TaskOutcome } from '../tasks/scheduler';

/** États d'un téléchargement terminé en attente d'import (Sonarr v3 et v4). */
const WAITING_STATES = new Set(['importPending', 'importBlocked']);

/**
 * Motifs de refus levés par Sonarr (`EpisodeTitleSpecification`) : « Episode
 * has a TBA title and recently aired » et « Episode does not have a title and
 * recently aired ». Les deux se règlent par une actualisation de la série.
 */
const TBA_REJECTION = /\bTBA\b|does not have a title/i;

/** Élément de la file bloqué à l'import par un titre TBA (ou absent). */
export function isTbaBlocked(record: SonarrQueueResource): boolean {
  if (record.seriesId === undefined || record.seriesId === null) return false;
  if (record.trackedDownloadState === undefined) return false;
  if (!WAITING_STATES.has(record.trackedDownloadState)) return false;
  return (record.statusMessages ?? []).some((status) =>
    [status.title ?? '', ...(status.messages ?? [])].some((text) => TBA_REJECTION.test(text)),
  );
}

/** Séries (sans doublon) dont un élément de la file est bloqué par un titre TBA. */
export function tbaBlockedSeries(records: readonly SonarrQueueResource[]): number[] {
  const ids = new Set<number>();
  for (const record of records) {
    if (isTbaBlocked(record) && record.seriesId != null) ids.add(record.seriesId);
  }
  return [...ids].sort((a, b) => a - b);
}

/** Un passage sur toutes les instances Sonarr actives. */
export async function refreshTbaBlockedSeries(app: FastifyInstance): Promise<TaskOutcome> {
  let processed = 0;
  const failed: string[] = [];
  for (const instance of listEnabledInstances(app.db, 'sonarr')) {
    try {
      const client = sonarrClient(app, instance);
      const seriesIds = tbaBlockedSeries(await client.rawQueueAll());
      for (const seriesId of seriesIds) await client.refreshSeries(seriesId);
      processed += seriesIds.length;
      if (seriesIds.length > 0) {
        app.log.info(
          { service: 'sonarr', instance: instance.slug, seriesIds },
          'imports bloqués par un titre TBA : séries actualisées',
        );
      }
    } catch (error) {
      // Une instance injoignable n'empêche pas de traiter les suivantes.
      failed.push(instance.name);
      app.log.warn(
        { err: error, service: 'sonarr', instance: instance.slug },
        'relance des imports bloqués par un titre TBA impossible',
      );
    }
  }
  return { processed, failed };
}
