// SPDX-License-Identifier: AGPL-3.0-or-later
// Capacité du disque de téléchargement (plan des écarts, lot B4). Les clients
// torrent ne donnent que l'espace libre : le dossier de téléchargement par
// défaut du client est rapproché des points de montage vus par Radarr et
// Sonarr (`/diskspace`, le plus long qui le contient), qui donnent la taille
// totale. Sans correspondance (chemins différents d'un conteneur à l'autre),
// la capacité reste inconnue. `/diskspace` est lu au plus toutes les 5 min.

import type { TorrentDisk } from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { mountOf } from '../dashboard/stats';
import { listEnabledInstances } from '../instances/instances';
import { radarrClient, sonarrClient } from '../services/clients';

export const DISKSPACE_TTL_MS = 5 * 60_000;

/** Points de montage de toutes les instances Radarr/Sonarr actives (instances injoignables ignorées). */
async function arrDisks(app: FastifyInstance) {
  const lists = await Promise.all(
    (['radarr', 'sonarr'] as const).flatMap((type) =>
      listEnabledInstances(app.db, type).map((row) =>
        app.live
          .shared(`diskspace.${type}.${row.slug}`, DISKSPACE_TTL_MS, () =>
            type === 'radarr'
              ? radarrClient(app, row).diskSpace()
              : sonarrClient(app, row).diskSpace(),
          )
          .catch(() => []),
      ),
    ),
  );
  return lists.flat();
}

export async function diskOf(app: FastifyInstance, savePath: string | null): Promise<TorrentDisk> {
  if (savePath === null || savePath === '') return { savePath: null, mount: null };
  const disk = mountOf(savePath, await arrDisks(app));
  const total = disk?.totalSpace ?? 0;
  return {
    savePath,
    mount:
      disk === null || total <= 0
        ? null
        : { path: disk.path ?? '', totalSpace: total, freeSpace: disk.freeSpace ?? 0 },
  };
}
