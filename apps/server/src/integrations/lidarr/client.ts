// SPDX-License-Identifier: AGPL-3.0-or-later
// Client Lidarr (API v1, lot 35) : artistes, albums, pistes et fichiers,
// recherche et ajout, file d'attente, calendrier des sorties, profils de
// métadonnées, commandes et images en cache de l'instance. Les ressources
// communes aux *arr (commandes, étiquettes, profils de qualité, dossiers
// racine, système, file d'attente) viennent de `ArrClient`, réécrites en
// `/api/v1/…`.
//
// Une erreur lève une `UpstreamError` (comme Radarr et Sonarr, D84).

import type {
  MusicAlbum,
  MusicArtist,
  MusicLookupArtist,
  MusicQueueItem,
  MusicTrack,
} from '@hubarr/shared';
import { ArrClient } from '../arr/client';
import { fetchImage, type ProxiedImage } from '../activity/common';
import {
  normalizeAlbum,
  normalizeArtist,
  normalizeLookup,
  normalizeQueueRecord,
  normalizeTracks,
} from './normalize';
import type {
  LidarrAddArtistOptions,
  LidarrAlbumResource,
  LidarrArtistResource,
  LidarrHistoryResource,
  LidarrManualImportResource,
  LidarrMetadataProfileResource,
  LidarrPaths,
  LidarrQueueResource,
} from './types';

/** Bibliothèque complète : `/api/v1/artist` peut être lent sur une grosse instance. */
export const LIDARR_LIBRARY_TIMEOUT_MS = 30_000;
/** Recherche d'artistes : Lidarr interroge son serveur de métadonnées. */
export const LIDARR_LOOKUP_TIMEOUT_MS = 20_000;
/** Taille de page de la file d'attente. */
export const LIDARR_QUEUE_PAGE_SIZE = 100;

export interface ArtistRemovalOptions {
  deleteFiles?: boolean;
  addImportExclusion?: boolean;
}

export interface ArtistAddOptions {
  foreignArtistId: string;
  rootFolderPath: string;
  qualityProfileId: number;
  metadataProfileId: number;
  monitor: NonNullable<LidarrAddArtistOptions['monitor']>;
  searchForMissingAlbums: boolean;
}

export class LidarrClient extends ArrClient<LidarrPaths> {
  constructor(http: ConstructorParameters<typeof ArrClient>[0]) {
    super(http, 'v1');
  }

  // ── Artistes ───────────────────────────────────────────────────────────────

  async rawArtists(timeoutMs?: number): Promise<LidarrArtistResource[]> {
    return (
      (await this.api.get('/api/v1/artist', timeoutMs === undefined ? {} : { timeoutMs })) ?? []
    );
  }

  async artists(timeoutMs?: number): Promise<MusicArtist[]> {
    return (await this.rawArtists(timeoutMs)).map(normalizeArtist);
  }

  async rawArtist(id: number): Promise<LidarrArtistResource> {
    const path = '/api/v1/artist/{id}';
    return this.required(await this.api.get(path, { params: { id } }), path);
  }

  async artist(id: number): Promise<MusicArtist> {
    return normalizeArtist(await this.rawArtist(id));
  }

  /** Relit l'artiste puis le renvoie avec le nouveau suivi (l'API n'a pas de PATCH). */
  async setArtistMonitored(id: number, monitored: boolean): Promise<void> {
    const artist = await this.rawArtist(id);
    await this.api.put('/api/v1/artist/{id}', {
      params: { id: String(id) },
      body: { ...artist, monitored },
    });
  }

  async deleteArtist(id: number, options: ArtistRemovalOptions = {}): Promise<void> {
    await this.api.delete('/api/v1/artist/{id}', {
      params: { id },
      query: {
        deleteFiles: options.deleteFiles ?? false,
        addImportListExclusion: options.addImportExclusion ?? false,
      },
    });
  }

  async rawLookup(term: string): Promise<LidarrArtistResource[]> {
    return (
      (await this.api.get('/api/v1/artist/lookup', {
        query: { term },
        timeoutMs: LIDARR_LOOKUP_TIMEOUT_MS,
      })) ?? []
    );
  }

  /** Recherche d'artistes ; `libraryIds` : ids de la bibliothèque par identifiant MusicBrainz. */
  async lookup(
    term: string,
    libraryIds: ReadonlyMap<string, number>,
  ): Promise<MusicLookupArtist[]> {
    return (await this.rawLookup(term)).flatMap((raw) => {
      const artist = normalizeLookup(raw, libraryIds);
      return artist === null ? [] : [artist];
    });
  }

  /**
   * Ajoute un artiste trouvé par la recherche : la ressource de la recherche
   * est renvoyée avec le dossier, les profils et les options d'ajout.
   */
  async addArtist(options: ArtistAddOptions): Promise<MusicArtist> {
    const found = (await this.rawLookup(`lidarr:${options.foreignArtistId}`)).find(
      (artist) => artist.foreignArtistId === options.foreignArtistId,
    );
    const resource: LidarrArtistResource = {
      ...(found ?? { foreignArtistId: options.foreignArtistId }),
      rootFolderPath: options.rootFolderPath,
      qualityProfileId: options.qualityProfileId,
      metadataProfileId: options.metadataProfileId,
      monitored: options.monitor !== 'none',
      monitorNewItems: options.monitor === 'none' ? 'none' : 'all',
      addOptions: {
        monitor: options.monitor,
        searchForMissingAlbums: options.searchForMissingAlbums,
      },
    };
    const path = '/api/v1/artist';
    return normalizeArtist(this.required(await this.api.post(path, { body: resource }), path));
  }

  // ── Albums, pistes ─────────────────────────────────────────────────────────

  async albums(artistId: number): Promise<MusicAlbum[]> {
    const found = await this.api.get('/api/v1/album', { query: { artistId } });
    return (found ?? []).map(normalizeAlbum);
  }

  async rawAlbum(id: number): Promise<LidarrAlbumResource> {
    const path = '/api/v1/album/{id}';
    return this.required(await this.api.get(path, { params: { id } }), path);
  }

  async album(id: number): Promise<MusicAlbum> {
    return normalizeAlbum(await this.rawAlbum(id));
  }

  async setAlbumsMonitored(albumIds: readonly number[], monitored: boolean): Promise<void> {
    await this.api.put('/api/v1/album/monitor', { body: { albumIds: [...albumIds], monitored } });
  }

  async tracks(albumId: number): Promise<MusicTrack[]> {
    const [tracks, files] = await Promise.all([
      this.api.get('/api/v1/track', { query: { albumId } }),
      this.api.get('/api/v1/trackfile', { query: { albumId: [albumId] } }),
    ]);
    return normalizeTracks(tracks ?? [], files ?? []);
  }

  // ── Commandes ──────────────────────────────────────────────────────────────

  refreshArtist(artistId: number): Promise<number | null> {
    return this.commandId('RefreshArtist', { artistId });
  }

  searchArtist(artistId: number): Promise<number | null> {
    return this.commandId('ArtistSearch', { artistId });
  }

  searchAlbums(albumIds: readonly number[]): Promise<number | null> {
    return this.commandId('AlbumSearch', { albumIds: [...albumIds] });
  }

  /** Chemins des pistes suivies d'un artiste (fichiers orphelins, lot 35c). */
  async trackFilePaths(artistId: number): Promise<string[]> {
    const files = await this.api.get('/api/v1/trackfile', {
      query: { artistId },
      timeoutMs: LIDARR_LIBRARY_TIMEOUT_MS,
    });
    return (files ?? []).flatMap((file) =>
      typeof file.path === 'string' && file.path !== '' ? [file.path] : [],
    );
  }

  // ── File d'attente, calendrier ─────────────────────────────────────────────

  async rawQueue(): Promise<{ records: LidarrQueueResource[]; total: number }> {
    const page = await this.api.get('/api/v1/queue', {
      query: { pageSize: LIDARR_QUEUE_PAGE_SIZE, includeArtist: true, includeAlbum: true },
    });
    const records = page?.records ?? [];
    return { records, total: Math.max(page?.totalRecords ?? 0, records.length) };
  }

  /**
   * File complète, éléments d'artistes inconnus compris (import automatique,
   * lot 35d), page par page.
   */
  async rawQueueAll(pageSize = 100, maxPages = 20): Promise<LidarrQueueResource[]> {
    const records: LidarrQueueResource[] = [];
    for (let page = 1; page <= maxPages; page += 1) {
      const result = await this.api.get('/api/v1/queue', {
        query: { page, pageSize, includeUnknownArtistItems: true },
      });
      const batch = result?.records ?? [];
      records.push(...batch);
      if (batch.length < pageSize || records.length >= (result?.totalRecords ?? 0)) break;
    }
    return records;
  }

  async queue(): Promise<{ items: MusicQueueItem[]; total: number }> {
    const { records, total } = await this.rawQueue();
    return { items: records.map(normalizeQueueRecord), total };
  }

  /**
   * Albums sortis entre `now - daysBefore` et `now + daysAhead` (dates en UTC) ;
   * suivis seulement, sauf `unmonitored` (calendrier commun, lot 35c).
   */
  async calendar(
    daysAhead: number,
    daysBefore = 0,
    now = new Date(),
    unmonitored = false,
  ): Promise<MusicAlbum[]> {
    const day = 86_400_000;
    const start = new Date(now.getTime() - daysBefore * day).toISOString().slice(0, 10);
    const end = new Date(now.getTime() + daysAhead * day).toISOString().slice(0, 10);
    const found = await this.api.get('/api/v1/calendar', {
      query: { start, end, includeArtist: true, unmonitored },
    });
    return (found ?? []).map(normalizeAlbum);
  }

  // ── Import manuel (lot 35d) ────────────────────────────────────────────────

  /**
   * Aperçu de l'import manuel : par `downloadId` (contexte du grab), sinon par
   * dossier. Lidarr y identifie l'artiste, l'album, l'édition et les pistes.
   */
  async manualImportPreview(
    source: { downloadId: string } | { folder: string },
    filterExistingFiles = true,
  ): Promise<LidarrManualImportResource[]> {
    return (
      (await this.api.get('/api/v1/manualimport', {
        query: { ...source, filterExistingFiles, replaceExistingFiles: false },
        timeoutMs: LIDARR_LIBRARY_TIMEOUT_MS,
      })) ?? []
    );
  }

  /** Pistes importées depuis `date`, avec leur album et leur artiste (résumé de la semaine, lot 39). */
  async importsSince(date: Date): Promise<LidarrHistoryResource[]> {
    return (
      (await this.api.get('/api/v1/history/since', {
        query: {
          date: `${date.toISOString().slice(0, 19)}Z`,
          eventType: 'trackFileImported',
          includeAlbum: true,
          includeArtist: true,
        },
        timeoutMs: LIDARR_LIBRARY_TIMEOUT_MS,
      })) ?? []
    );
  }

  /**
   * Tous les événements depuis `date`, avec album et artiste (notifications
   * d'import, #458 : imports et suppressions pour mise à niveau).
   */
  async eventsSince(date: Date): Promise<LidarrHistoryResource[]> {
    return (
      (await this.api.get('/api/v1/history/since', {
        query: {
          date: `${date.toISOString().slice(0, 19)}Z`,
          includeAlbum: true,
          includeArtist: true,
        },
        timeoutMs: LIDARR_LIBRARY_TIMEOUT_MS,
      })) ?? []
    );
  }

  /** Événements « grabbed » d'un téléchargement : les albums visés par la release. */
  async grabHistory(downloadId: string): Promise<LidarrHistoryResource[]> {
    const page = await this.api.get('/api/v1/history', {
      query: { downloadId, eventType: [1], pageSize: 1_000 },
    });
    return (page?.records ?? []).filter((record) => record.eventType === 'grabbed');
  }

  /** Lance l'import des fichiers choisis ; renvoie l'id de la commande. */
  manualImport(
    files: readonly Record<string, unknown>[],
    importMode: 'auto' | 'move' | 'copy' = 'auto',
  ): Promise<number | null> {
    return this.commandId('ManualImport', {
      importMode,
      replaceExistingFiles: false,
      files: [...files],
    });
  }

  // ── Profils de métadonnées ─────────────────────────────────────────────────

  async metadataProfiles(): Promise<LidarrMetadataProfileResource[]> {
    return (await this.api.get('/api/v1/metadataprofile')) ?? [];
  }

  // ── Images ─────────────────────────────────────────────────────────────────

  /**
   * Image en cache de l'instance (`MediaCover`), `null` si elle n'existe pas.
   * Le nom de fichier est validé par l'appelant (`MUSIC_IMAGE_FILE`).
   */
  image(kind: 'artist' | 'album', id: number, file: string): Promise<ProxiedImage | null> {
    return fetchImage(
      this.http,
      `/api/v1/mediacover/${kind}/${id}/${encodeURIComponent(file)}`,
      {},
    );
  }
}
