// SPDX-License-Identifier: AGPL-3.0-or-later
// Contrats de la page Musique d'une instance Lidarr (lot 35) : bibliothèque
// d'artistes (filtre, tri, pagination côté serveur), fiche artiste et ses
// albums, fiche album et ses pistes, recherche et ajout d'un artiste, file
// d'attente et sorties d'albums. Chemins : `/api/medias/:slug/musique…`.
//
// Les images ne sont jamais des URL de l'instance : `poster`, `fanart` et
// `cover` sont des noms de fichier servis par le proxy de Hubarr
// (`…/musique/images/<artist|album>/<id>/<fichier>`).

import { z } from 'zod';
import { firstQueryValue, oneOf, phpInt } from './query-params';
import { qualityProfileSummarySchema, rootFolderSummarySchema } from './movie-library';

/** Nom de fichier d'image accepté par le proxy (`poster.jpg`, `cover-250.jpg`…). */
export const MUSIC_IMAGE_FILE =
  /^(poster|fanart|banner|logo|clearlogo|cover|disc)(-250|-500)?\.(jpg|png)$/;

const nullableString = z.string().nullable();

/** Album cité par un artiste (prochain, dernier). */
export const musicAlbumRefSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  releaseDate: nullableString,
});
export type MusicAlbumRef = z.infer<typeof musicAlbumRefSchema>;

export const musicLinkSchema = z.object({ name: z.string(), url: z.string() });

/** Artiste de la bibliothèque. */
export const musicArtistSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  sortName: z.string(),
  disambiguation: nullableString,
  /** `Person`, `Group`… (MusicBrainz). */
  artistType: nullableString,
  /** `continuing` ou `ended`. */
  status: nullableString,
  monitored: z.boolean(),
  overview: nullableString,
  genres: z.array(z.string()),
  path: nullableString,
  qualityProfileId: z.number().int().nullable(),
  metadataProfileId: z.number().int().nullable(),
  foreignArtistId: nullableString,
  added: nullableString,
  poster: nullableString,
  fanart: nullableString,
  albumCount: z.number().int(),
  trackFileCount: z.number().int(),
  trackCount: z.number().int(),
  totalTrackCount: z.number().int(),
  sizeOnDisk: z.number(),
  nextAlbum: musicAlbumRefSchema.nullable(),
  lastAlbum: musicAlbumRefSchema.nullable(),
  links: z.array(musicLinkSchema),
});
export type MusicArtist = z.infer<typeof musicArtistSchema>;

/** Album (fiche artiste, sorties, fiche album). */
export const musicAlbumSchema = z.object({
  id: z.number().int(),
  artistId: z.number().int(),
  /** Nom de l'artiste (sorties, file d'attente) ; `null` s'il n'est pas fourni. */
  artistName: nullableString,
  title: z.string(),
  disambiguation: nullableString,
  /** `Album`, `EP`, `Single`, `Broadcast`, `Other`. */
  albumType: nullableString,
  secondaryTypes: z.array(z.string()),
  releaseDate: nullableString,
  monitored: z.boolean(),
  overview: nullableString,
  genres: z.array(z.string()),
  cover: nullableString,
  /** Durée totale (ms). */
  duration: z.number(),
  trackCount: z.number().int(),
  trackFileCount: z.number().int(),
  totalTrackCount: z.number().int(),
  sizeOnDisk: z.number(),
  foreignAlbumId: nullableString,
});
export type MusicAlbum = z.infer<typeof musicAlbumSchema>;

/**
 * Chemin relatif d'une image en cache de l'instance, servie par le proxy de
 * Hubarr (`api/medias/<slug>/musique/images/<kind>/<id>/<fichier>`, sans `/`
 * initial : le front suit la balise `<base>`). `size` : variante réduite de
 * Lidarr (`cover-250.jpg`).
 */
export function musicImagePath(
  slug: string,
  kind: 'artist' | 'album',
  id: number,
  file: string | null,
  size?: 250 | 500,
): string | null {
  if (file === null) return null;
  const sized = size === undefined ? file : file.replace(/\.(jpg|png)$/, `-${String(size)}.$1`);
  return `api/medias/${encodeURIComponent(slug)}/musique/images/${kind}/${String(id)}/${encodeURIComponent(sized)}`;
}

/** Piste d'un album. */
export const musicTrackSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  /** Numéro affiché (`3`, `A2`…). */
  trackNumber: z.string(),
  absoluteTrackNumber: z.number().int(),
  mediumNumber: z.number().int(),
  /** Durée (ms). */
  duration: z.number(),
  explicit: z.boolean(),
  hasFile: z.boolean(),
  /** Qualité du fichier présent (`FLAC`, `MP3-320`…). */
  quality: nullableString,
  size: z.number().nullable(),
});
export type MusicTrack = z.infer<typeof musicTrackSchema>;

// ── Bibliothèque ────────────────────────────────────────────────────────────

export const MUSIC_FILTERS = ['all', 'monitored', 'unmonitored', 'missing', 'complete'] as const;
export type MusicFilter = (typeof MUSIC_FILTERS)[number];
export const MUSIC_SORTS = ['name', 'added', 'size', 'albums', 'tracks'] as const;
export type MusicSort = (typeof MUSIC_SORTS)[number];
export const MUSIC_PER_PAGE_MAX = 200;

export interface MusicLibraryQuery {
  search: string;
  filter: MusicFilter;
  sort: MusicSort;
  order: 'asc' | 'desc';
  page: number;
  perPage: number;
}

/** Ordre par défaut d'un tri : alphabétique croissant, le reste décroissant. */
export function defaultMusicOrder(sort: MusicSort): 'asc' | 'desc' {
  return sort === 'name' ? 'asc' : 'desc';
}

/** Critères de la bibliothèque lus de façon tolérante (valeur inconnue → défaut). */
export function parseMusicLibraryQuery(
  raw: Record<string, unknown>,
  defaultPerPage: number,
): MusicLibraryQuery {
  const sort = oneOf(MUSIC_SORTS, firstQueryValue(raw.sort)) ?? 'name';
  const perPage = phpInt(firstQueryValue(raw.perPage));
  return {
    search: (firstQueryValue(raw.search) ?? '').trim().slice(0, 200),
    filter: oneOf(MUSIC_FILTERS, firstQueryValue(raw.filter)) ?? 'all',
    sort,
    order: oneOf(['asc', 'desc'] as const, firstQueryValue(raw.order)) ?? defaultMusicOrder(sort),
    page: Math.max(1, phpInt(firstQueryValue(raw.page))),
    perPage: perPage > 0 ? Math.min(perPage, MUSIC_PER_PAGE_MAX) : defaultPerPage,
  };
}

export const musicLibraryStatsSchema = z.object({
  artists: z.number().int(),
  monitored: z.number().int(),
  albums: z.number().int(),
  trackFiles: z.number().int(),
  tracks: z.number().int(),
  sizeOnDisk: z.number(),
});
export type MusicLibraryStats = z.infer<typeof musicLibraryStatsSchema>;

export const musicLibraryResponseSchema = z.object({
  items: z.array(musicArtistSchema),
  total: z.number().int(),
  libraryTotal: z.number().int(),
  page: z.number().int(),
  perPage: z.number().int(),
  stats: musicLibraryStatsSchema,
});
export type MusicLibraryResponse = z.infer<typeof musicLibraryResponseSchema>;

// ── Fiches ──────────────────────────────────────────────────────────────────

export const musicArtistDetailSchema = z.object({
  artist: musicArtistSchema,
  albums: z.array(musicAlbumSchema),
});
export type MusicArtistDetail = z.infer<typeof musicArtistDetailSchema>;

export const musicAlbumDetailSchema = z.object({
  album: musicAlbumSchema,
  artist: z.object({ id: z.number().int(), name: z.string() }),
  tracks: z.array(musicTrackSchema),
});
export type MusicAlbumDetail = z.infer<typeof musicAlbumDetailSchema>;

// ── Recherche et ajout ──────────────────────────────────────────────────────

export const musicLookupArtistSchema = z.object({
  foreignArtistId: z.string(),
  name: z.string(),
  disambiguation: nullableString,
  artistType: nullableString,
  overview: nullableString,
  genres: z.array(z.string()),
  /** Id dans la bibliothèque si l'artiste y est déjà. */
  libraryId: z.number().int().nullable(),
});
export type MusicLookupArtist = z.infer<typeof musicLookupArtistSchema>;
export const musicLookupResponseSchema = z.array(musicLookupArtistSchema);
export const musicLookupQuerySchema = z.object({ term: z.string().trim().min(1).max(200) });

/** Albums suivis à l'ajout (`MonitorTypes` de Lidarr). */
export const MUSIC_MONITOR_OPTIONS = [
  'all',
  'future',
  'missing',
  'existing',
  'latest',
  'first',
  'none',
] as const;
export type MusicMonitorOption = (typeof MUSIC_MONITOR_OPTIONS)[number];

export const musicAddRequestSchema = z.object({
  foreignArtistId: z.string().trim().min(1).max(100),
  rootFolderPath: z.string().trim().min(1).max(4096),
  qualityProfileId: z.number().int().positive(),
  metadataProfileId: z.number().int().positive(),
  monitor: z.enum(MUSIC_MONITOR_OPTIONS),
  searchForMissingAlbums: z.boolean(),
});
export type MusicAddRequest = z.infer<typeof musicAddRequestSchema>;
export const musicAddResponseSchema = z.object({ ok: z.literal(true), id: z.number().int() });

/** Profils et dossiers proposés à l'ajout. */
export const musicOptionsSchema = z.object({
  qualityProfiles: z.array(qualityProfileSummarySchema),
  metadataProfiles: z.array(qualityProfileSummarySchema),
  rootFolders: z.array(rootFolderSummarySchema),
  defaultQualityProfileId: z.number().int().nullable(),
});
export type MusicOptions = z.infer<typeof musicOptionsSchema>;

// ── File d'attente, sorties ─────────────────────────────────────────────────

export const musicQueueItemSchema = z.object({
  id: z.number().int(),
  artistId: z.number().int().nullable(),
  albumId: z.number().int().nullable(),
  artistName: nullableString,
  albumTitle: nullableString,
  title: z.string(),
  status: z.string(),
  trackedDownloadState: nullableString,
  trackedDownloadStatus: nullableString,
  size: z.number(),
  sizeleft: z.number(),
  /** Avancement (0 à 100). */
  progress: z.number(),
  timeleft: nullableString,
  estimatedCompletionTime: nullableString,
  protocol: nullableString,
  downloadClient: nullableString,
  quality: nullableString,
  errorMessage: nullableString,
  statusMessages: z.array(z.string()),
  /** Identifiant du téléchargement (empreinte du torrent), pour rapprocher les clients (lot 35c). */
  downloadId: nullableString.optional(),
});
export type MusicQueueItem = z.infer<typeof musicQueueItemSchema>;
export const musicQueueResponseSchema = z.object({
  items: z.array(musicQueueItemSchema),
  total: z.number().int(),
});
export type MusicQueueResponse = z.infer<typeof musicQueueResponseSchema>;

/** Fenêtre des sorties : 14 jours passés, 90 jours à venir. */
export const MUSIC_RELEASES_PAST_DAYS = 14;
export const MUSIC_RELEASES_FUTURE_DAYS = 90;
export const musicReleasesResponseSchema = z.object({ items: z.array(musicAlbumSchema) });
export type MusicReleasesResponse = z.infer<typeof musicReleasesResponseSchema>;
