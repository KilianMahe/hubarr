// SPDX-License-Identifier: AGPL-3.0-or-later
// État d'un téléchargement de la chaîne « Livres audio » chez son client, lu à
// la demande par son identifiant (#511) : fini ou non, en échec, inconnu, et
// où sont ses fichiers (chemins vus par le client). Posé pour l'import dans
// BookOrbit, et réutilisé par la surveillance (#541) et la file (#539).
//
// - torrent : la liste des torrents (progression, état), puis la fiche
//   (dossier d'enregistrement et fichiers, relatifs à ce dossier) ; les
//   fichiers non sélectionnés (priorité 0) sont ignorés ;
// - usenet : file puis historique (`item`), dossier final de l'historique ;
//   les fichiers se lisent alors sur le disque.

import { isTorrentClientId, type AudiobookClient } from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { posix } from 'node:path';
import { torrentClient } from '../torrents/clients';
import { usenetClient } from '../usenet/routes';

export type ClientDownload =
  | { state: 'missing' }
  | { state: 'downloading'; progress: number }
  | { state: 'failed'; reason: string | null }
  /** `files` : chemins complets vus par le client ; `null` : lire le dossier `root`. */
  | { state: 'completed'; root: string; files: string[] | null };

/** Lit le téléchargement `downloadId` chez `client` ; lève une `UpstreamError` si le client échoue. */
export async function readClientDownload(
  app: FastifyInstance,
  client: AudiobookClient,
  downloadId: string,
): Promise<ClientDownload> {
  if (isTorrentClientId(client)) {
    const target = torrentClient(app, client);
    const hash = downloadId.toLowerCase();
    const torrent = (await target.torrents()).find((item) => item.hash.toLowerCase() === hash);
    if (torrent === undefined) return { state: 'missing' };
    if (torrent.state === 'error') return { state: 'failed', reason: torrent.rawState };
    if (torrent.progress < 100 || torrent.state === 'checking' || torrent.state === 'moving') {
      return { state: 'downloading', progress: torrent.progress };
    }
    const detail = await target.detail(torrent.hash);
    if (detail === null) return { state: 'missing' };
    const root = detail.properties.savePath === '' ? torrent.savePath : detail.properties.savePath;
    return {
      state: 'completed',
      root,
      files: detail.files
        .filter((file) => file.priority !== 0)
        .map((file) => posix.join(root.replace(/\\/g, '/'), file.name.replace(/\\/g, '/'))),
    };
  }

  const item = await usenetClient(app, client).item(downloadId);
  if (item === null) return { state: 'missing' };
  if (item.status === 'failed') return { state: 'failed', reason: item.fail };
  if (item.status !== 'completed') return { state: 'downloading', progress: item.percentage };
  if (item.path === null) return { state: 'missing' };
  return { state: 'completed', root: item.path, files: null };
}
