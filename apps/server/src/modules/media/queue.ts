// SPDX-License-Identifier: AGPL-3.0-or-later
// File d'attente d'une instance Radarr/Sonarr/Lidarr/Chaptarr partagée entre la page, le
// tableau de bord et le flux temps réel (P5.1) : un appel par seconde au plus,
// quel que soit le nombre d'onglets ou de comptes en cadence Rapide (lot 25).
// Radarr et Sonarr : URL d'informations de chaque release complétée (#407).

import {
  CHAPTARR_CALENDAR_SLUG,
  MIN_REFRESH_MS,
  type BookQueueItem,
  type MovieQueueItem,
  type MusicQueueItem,
  type SeriesQueueItem,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import type { InstanceRow } from '../instances/instances';
import { chaptarrClient, lidarrClient, radarrClient, sonarrClient } from '../services/clients';
import { withInfoUrls } from './info-url';

export const QUEUE_SHARED_TTL_MS = MIN_REFRESH_MS;

export function sharedMovieQueue(
  app: FastifyInstance,
  row: InstanceRow,
): Promise<MovieQueueItem[]> {
  return app.live.shared(`queue.radarr.${row.slug}`, QUEUE_SHARED_TTL_MS, async () =>
    withInfoUrls(app, 'radarr', row, await radarrClient(app, row).queue()),
  );
}

export function sharedSeriesQueue(
  app: FastifyInstance,
  row: InstanceRow,
): Promise<SeriesQueueItem[]> {
  return app.live.shared(`queue.sonarr.${row.slug}`, QUEUE_SHARED_TTL_MS, async () =>
    withInfoUrls(app, 'sonarr', row, await sonarrClient(app, row).queue()),
  );
}

/** File Lidarr (téléchargements bloqués, lot 35c). */
export async function sharedMusicQueue(
  app: FastifyInstance,
  row: InstanceRow,
): Promise<MusicQueueItem[]> {
  return app.live.shared(
    `queue.lidarr.${row.slug}`,
    QUEUE_SHARED_TTL_MS,
    async () => (await lidarrClient(app, row).queue()).items,
  );
}

/** File Chaptarr (téléchargements bloqués, lot 36c ; instance unique). */
export async function sharedBookQueue(app: FastifyInstance): Promise<BookQueueItem[]> {
  return app.live.shared(
    `queue.chaptarr.${CHAPTARR_CALENDAR_SLUG}`,
    QUEUE_SHARED_TTL_MS,
    async () => (await chaptarrClient(app).queue()).items,
  );
}
