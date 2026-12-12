// SPDX-License-Identifier: AGPL-3.0-or-later
// Fin des téléchargements (#356) : notification `download_completed` quand un
// téléchargement passe à l'état terminé, pour les clients torrent
// (qBittorrent, Transmission, Deluge) et Usenet (SABnzbd, NZBGet).
//
// - Torrents : la liste est celle que le sondeur des téléchargements bloqués
//   vient de lire (`sharedTorrents`, toutes les 2 min), sans nouvel appel. Un
//   torrent est notifié s'il était connu inachevé (liste `pending` gardée en
//   base), ou s'il est apparu depuis le passage précédent déjà terminé après
//   avoir réellement téléchargé (`downloaded > 0` : un torrent ajouté sur des
//   données présentes, cross-seed par exemple, n'est pas une fin de
//   téléchargement).
// - Usenet : l'historique récent du client ; un élément terminé après le
//   repère (date de fin la plus récente déjà vue, horloge du client) est notifié.
// - Repères persistants (réglage `downloads_completed`) : au premier passage
//   d'un client, ils sont seulement initialisés (rien de l'historique n'est
//   notifié) ; après un redémarrage, ce qui s'est terminé pendant l'arrêt est
//   notifié une fois, sans rafale.
// - Client injoignable : ni émission ni oubli de son repère ; un client qui
//   n'est plus configuré perd le sien (une nouvelle configuration repart d'un
//   premier passage).
// - Lien (#488) : un torrent ou un élément SABnzbd d'une catégorie Radarr ou
//   Sonarr ouvre la fiche du film ou de la série, retrouvée par l'historique de
//   grab de chaque instance (son `downloadId`) ; sinon la page Téléchargements.

import {
  arrItemPath,
  SERVICE_SETTINGS,
  TORRENT_CLIENTS,
  USENET_CLIENTS,
  type Torrent,
  type TorrentClientId,
  type UsenetClientId,
  type UsenetDownload,
  torrentPipelineOf,
} from '@hubarr/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { listEnabledInstances } from '../instances/instances';
import { radarrClient, sonarrClient } from '../services/clients';
import { isServiceConfigured } from '../services/config';
import { getSetting, setSetting, SETTING_KEYS } from '../settings/settings';
import { usenetClient } from '../usenet/routes';

/** Page de Hubarr ouverte au clic sur la notification, faute de fiche. */
export const DOWNLOADS_PATH = '/telechargements';
/** Éléments de l'historique Usenet relus à chaque passage. */
export const USENET_HISTORY_DEPTH = 50;

const torrentStateSchema = z.object({
  /** Date d'ajout la plus récente vue (secondes Unix, horloge du client). */
  since: z.number(),
  /** Torrents vus inachevés au dernier passage. */
  pending: z.array(z.string()),
});
const usenetStateSchema = z.object({
  /** Date de fin la plus récente vue (secondes Unix, horloge du client). */
  since: z.number(),
  /** Éléments terminés à cette date exacte, déjà vus. */
  ids: z.array(z.string()),
});
const storedSchema = z.object({
  torrents: z.record(z.string(), torrentStateSchema).default({}),
  usenet: z.record(z.string(), usenetStateSchema).default({}),
});

export type TorrentDoneState = z.infer<typeof torrentStateSchema>;
export type UsenetDoneState = z.infer<typeof usenetStateSchema>;
type Stored = z.infer<typeof storedSchema>;

export interface TorrentSource {
  client: TorrentClientId;
  torrents: Torrent[];
}

/** Torrent entièrement téléchargé (une vérification en cours ne compte pas). */
export function isTorrentDone(torrent: Torrent): boolean {
  return torrent.progress >= 100 && torrent.state !== 'checking';
}

/** Torrents terminés depuis le passage précédent, et repère suivant. */
export function diffTorrents(
  previous: TorrentDoneState | undefined,
  torrents: readonly Torrent[],
): { completed: Torrent[]; next: TorrentDoneState } {
  const since = Math.max(previous?.since ?? 0, ...torrents.map((t) => t.addedOn ?? 0));
  const next = { since, pending: torrents.filter((t) => !isTorrentDone(t)).map((t) => t.hash) };
  if (previous === undefined) return { completed: [], next };
  const pending = new Set(previous.pending);
  const completed = torrents.filter(
    (t) =>
      isTorrentDone(t) &&
      (pending.has(t.hash) ||
        (t.addedOn !== null && t.addedOn > previous.since && t.downloaded > 0)),
  );
  return { completed, next };
}

/** Éléments Usenet terminés depuis le passage précédent, et repère suivant. */
export function diffUsenet(
  previous: UsenetDoneState | undefined,
  items: readonly UsenetDownload[],
): { completed: UsenetDownload[]; next: UsenetDoneState } {
  const done = items.filter(
    (item): item is UsenetDownload & { completedAt: number } =>
      item.status === 'completed' && item.completedAt !== null,
  );
  const since = Math.max(previous?.since ?? 0, ...done.map((item) => item.completedAt));
  const atSince = done.filter((item) => item.completedAt === since).map((item) => item.id);
  const ids = previous?.since === since ? [...new Set([...previous.ids, ...atSince])] : atSince;
  const next = { since, ids };
  if (previous === undefined) return { completed: [], next };
  const seen = new Set(previous.ids);
  const completed = done.filter(
    (item) =>
      item.completedAt > previous.since ||
      (item.completedAt === previous.since && !seen.has(item.id)),
  );
  return { completed, next };
}

export class DownloadCompletionTracker {
  readonly #app: FastifyInstance;

  constructor(app: FastifyInstance) {
    this.#app = app;
  }

  /**
   * Passage : torrents déjà lus (`sources`, clients joignables seulement) et
   * historique des clients Usenet. Ne lève pas : une source en panne n'arrête
   * pas les autres.
   */
  async observe(sources: readonly TorrentSource[]): Promise<void> {
    const app = this.#app;
    const state = this.#read();
    for (const { client, torrents } of sources) {
      const { completed, next } = diffTorrents(state.torrents[client], torrents);
      state.torrents[client] = next;
      for (const torrent of completed) {
        void this.#emit(`torrent:${client}:${torrent.hash}`, torrent.name, client, {
          category: torrent.category,
          // Radarr/Sonarr gardent l'empreinte en majuscules (filtre sensible à la casse).
          downloadId: torrent.hash.toUpperCase(),
        });
      }
    }
    for (const client of USENET_CLIENTS) {
      if (!isServiceConfigured(app.db, client)) continue;
      await this.#usenet(client, state);
    }
    // Client retiré : son repère est oublié.
    const configured = new Set<string>(
      [...TORRENT_CLIENTS, ...USENET_CLIENTS].filter((id) => isServiceConfigured(app.db, id)),
    );
    const keep = <T>(record: Record<string, T>) =>
      Object.fromEntries(Object.entries(record).filter(([client]) => configured.has(client)));
    setSetting(app.db, SETTING_KEYS.downloadsCompleted, {
      torrents: keep(state.torrents),
      usenet: keep(state.usenet),
    });
  }

  async #usenet(client: UsenetClientId, state: Stored): Promise<void> {
    let items: UsenetDownload[];
    try {
      items = (await usenetClient(this.#app, client).historyPage(0, USENET_HISTORY_DEPTH)).items;
    } catch (error) {
      this.#app.log.warn({ err: error, client }, 'fins de téléchargement : historique illisible');
      return;
    }
    const { completed, next } = diffUsenet(state.usenet[client], items);
    state.usenet[client] = next;
    for (const item of completed) {
      // NZBGet : identifiant propre, sans correspondance côté Radarr/Sonarr.
      const arr = client === 'sabnzbd' ? { category: item.category, downloadId: item.id } : null;
      void this.#emit(`usenet:${client}:${item.id}`, item.name, client, arr);
    }
  }

  /** Notification d'une fin, avec la fiche du film ou de la série si elle est retrouvée. */
  async #emit(
    key: string,
    name: string,
    client: TorrentClientId | UsenetClientId,
    arr: DownloadRef | null,
  ): Promise<void> {
    await this.#app.notifications.emit('download_completed', {
      key,
      values: { name, client: SERVICE_SETTINGS[client].label },
      path: arr === null ? DOWNLOADS_PATH : await completedPath(this.#app, arr),
    });
  }

  #read(): Stored {
    const parsed = storedSchema.safeParse(
      getSetting(this.#app.db, SETTING_KEYS.downloadsCompleted),
    );
    return parsed.success ? parsed.data : { torrents: {}, usenet: {} };
  }
}

/** Téléchargement à rapprocher de Radarr ou Sonarr. */
export interface DownloadRef {
  category: string;
  /** `downloadId` côté Radarr/Sonarr (empreinte en majuscules, identifiant SABnzbd). */
  downloadId: string;
}

/**
 * Fiche du film ou de la série d'un téléchargement terminé (#488) : catégorie
 * de Radarr ou de Sonarr, puis historique de grab de chaque instance active ;
 * sinon la page Téléchargements. Ne lève jamais (instance injoignable ignorée).
 */
export async function completedPath(app: FastifyInstance, ref: DownloadRef): Promise<string> {
  const kind = torrentPipelineOf(ref.category);
  if (kind === null) return DOWNLOADS_PATH;
  for (const row of listEnabledInstances(app.db, kind)) {
    try {
      const ids =
        kind === 'radarr'
          ? (await radarrClient(app, row).grabHistory(ref.downloadId)).map((grab) => grab.movieId)
          : (await sonarrClient(app, row).grabHistory(ref.downloadId)).map((grab) => grab.seriesId);
      const id = ids.find((value): value is number => typeof value === 'number' && value > 0);
      if (id !== undefined) return arrItemPath(kind, row.slug, id);
    } catch {
      // Instance injoignable : instance suivante, ou page Téléchargements.
    }
  }
  return DOWNLOADS_PATH;
}
