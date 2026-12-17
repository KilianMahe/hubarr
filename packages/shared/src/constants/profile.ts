// SPDX-License-Identifier: AGPL-3.0-or-later
// Constantes du profil (`ProfileController` d'origine, P0.8).

/** Taille maximale d'un avatar : 2 Mo (`AVATAR_MAX_BYTES` d'origine). */
export const AVATAR_MAX_BYTES = 2_000_000;

/** Formats d'avatar acceptés, reconnus à leur signature et non à l'extension. */
export const AVATAR_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;
export type AvatarMimeType = (typeof AVATAR_MIME_TYPES)[number];

/** Longueur maximale du nom affiché (colonne `display_name`). */
export const DISPLAY_NAME_MAX_LENGTH = 100;

/** Modes d'affichage des bibliothèques Radarr et Sonarr. */
export const LIBRARY_VIEW_MODES = ['grid', 'wall', 'extended', 'table', 'shelf'] as const;
export type LibraryViewMode = (typeof LIBRARY_VIEW_MODES)[number];

/**
 * Modes d'affichage des bibliothèques de livres (Chaptarr, BookOrbit, Audible,
 * #558) : ceux de Radarr, sans l'étagère.
 */
export const BOOK_VIEW_MODES = ['grid', 'wall', 'extended', 'table'] as const;
export type BookViewMode = (typeof BOOK_VIEW_MODES)[number];

/** Modes d'affichage de la liste des torrents. */
export const TORRENT_VIEWS = ['list', 'table', 'compact'] as const;
export type TorrentView = (typeof TORRENT_VIEWS)[number];

/** Tris de la page Téléchargements : actifs d'abord (par défaut), puis les colonnes. */
export const DOWNLOAD_SORTS = [
  'activity',
  'added',
  'name',
  'progress',
  'size',
  'down',
  'up',
  'eta',
] as const;
export type DownloadSort = (typeof DOWNLOAD_SORTS)[number];

/**
 * Entrées épinglables dans le dock mobile (lot 4B) : celles du menu, par usage.
 * « Plus » n'en fait pas partie, il ferme toujours le dock.
 */
export const DOCK_ENTRIES = [
  'home',
  'discover',
  'calendar',
  'weekly-digest',
  'requests',
  'films',
  'series',
  'music',
  'books',
  'maintenance',
  'downloads',
  'indexers',
  'subtitles',
  'activity',
  'truenas',
  'services',
] as const;
export type DockEntry = (typeof DOCK_ENTRIES)[number];

/** Nombre maximal d'entrées épinglées (« Plus » en sus). */
export const DOCK_MAX_ENTRIES = 4;

/** Dock par défaut : celui d'avant le lot 4B. */
export const DEFAULT_DOCK: readonly DockEntry[] = ['home', 'films', 'series', 'calendar'];

/**
 * Sections réordonnables et masquables de la barre latérale PC (ticket #408).
 * La section de tête (Accueil, Découvrir…) n'en fait pas partie : elle reste
 * en tête, toujours visible.
 */
export const SIDEBAR_SECTIONS = ['library', 'pipeline', 'infrastructure'] as const;
export type SidebarSection = (typeof SIDEBAR_SECTIONS)[number];

/** Nombre maximal de clés d'entrées gardées dans le réglage du menu PC. */
export const SIDEBAR_MAX_ITEMS = 100;

/** Forme d'une clé d'entrée du menu (`data-drawer-item` : `tmdb`, `sidebar.nav.home`…). */
export const SIDEBAR_ITEM_KEY_PATTERN = /^[a-z0-9][a-z0-9._:-]{0,79}$/;
