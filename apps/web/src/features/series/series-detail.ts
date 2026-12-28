// SPDX-License-Identifier: AGPL-3.0-or-later
// Logique pure de la fiche série (`#modal-serie`, P3a.2) : saisons et
// épisodes, étiquettes des releases, évènements de l'historique, informations
// d'un épisode (modale), lignes du gestionnaire de fichiers et leurs changements.

import type {
  Episode,
  EpisodeFile,
  EpisodeFilesBulkUpdateRequest,
  SeriesQueueItem,
  SeriesRelease,
  SeriesRenameProposal,
} from '@hubarr/shared';
import { episodeCode } from './library';

type Translate = (key: string, values?: Record<string, unknown>) => string;

// ── Saisons ─────────────────────────────────────────────────────────────────

export interface SeasonGroup {
  seasonNumber: number;
  episodes: Episode[];
  /** Épisodes avec un fichier. */
  files: number;
  total: number;
  percent: number;
  /** Au moins un épisode suivi (bouton de suivi de la saison, comme l'original). */
  monitored: boolean;
}

/** Épisodes groupés par saison, la plus récente en premier ; épisodes dans l'ordre. */
export function seasonGroups(episodes: readonly Episode[]): SeasonGroup[] {
  const bySeason = new Map<number, Episode[]>();
  for (const episode of episodes) {
    bySeason.set(episode.seasonNumber, [...(bySeason.get(episode.seasonNumber) ?? []), episode]);
  }
  return [...bySeason.entries()]
    .sort(([a], [b]) => b - a)
    .map(([seasonNumber, list]) => {
      // Dernier épisode en premier, spéciaux compris (P5c.6, V20).
      const sorted = [...list].sort((a, b) => b.episodeNumber - a.episodeNumber);
      const files = sorted.filter((episode) => episode.hasFile).length;
      return {
        seasonNumber,
        episodes: sorted,
        files,
        total: sorted.length,
        percent: sorted.length > 0 ? Math.round((files / sorted.length) * 100) : 0,
        monitored: sorted.some((episode) => episode.monitored),
      };
    });
}

/** Saison ouverte à l'ouverture : la plus récente, sauf les spéciaux. */
export function initiallyOpenSeason(groups: readonly SeasonGroup[]): number | null {
  const first = groups[0];
  return first !== undefined && first.seasonNumber > 0 ? first.seasonNumber : null;
}

export type EpisodeStatus = 'downloaded' | 'downloading' | 'missing' | 'upcoming' | 'unmonitored';

/**
 * État d'un épisode (pastille et libellé de sa ligne) : présent, dans la file
 * de Sonarr (en téléchargement ou en attente d'import), suivi et diffusé sans
 * fichier (manquant), suivi et pas encore diffusé (à venir), non suivi. Sans
 * date de diffusion, un épisode suivi est « à venir ».
 */
export function episodeStatus(
  episode: Pick<Episode, 'hasFile' | 'monitored' | 'airDateUtc'>,
  now: number = Date.now(),
  queued = false,
): EpisodeStatus {
  if (episode.hasFile) return 'downloaded';
  if (queued) return 'downloading';
  if (!episode.monitored) return 'unmonitored';
  const aired = episode.airDateUtc === null ? Number.NaN : Date.parse(episode.airDateUtc);
  return Number.isFinite(aired) && aired <= now ? 'missing' : 'upcoming';
}

export const EPISODE_STATUS_COLORS: Record<EpisodeStatus, string> = {
  downloaded: 'success',
  downloading: 'primary',
  missing: 'warning',
  upcoming: 'info',
  unmonitored: 'muted',
};

/**
 * Épisodes de la série présents dans la file de Sonarr, avec leur progression
 * en pourcentage (`null` : taille inconnue). Un même épisode présent deux fois
 * garde la progression la plus avancée.
 */
export function queuedEpisodes(
  items: readonly Pick<SeriesQueueItem, 'seriesId' | 'episodeId' | 'size' | 'sizeleft'>[],
  seriesId: number,
): Map<number, number | null> {
  const queued = new Map<number, number | null>();
  for (const item of items) {
    if (item.seriesId !== seriesId || item.episodeId === null) continue;
    const progress =
      item.size > 0
        ? Math.min(100, Math.max(0, Math.round(((item.size - item.sizeleft) / item.size) * 100)))
        : null;
    const previous = queued.get(item.episodeId);
    queued.set(
      item.episodeId,
      previous === undefined || previous === null ? progress : Math.max(previous, progress ?? 0),
    );
  }
  return queued;
}

export function seasonLabel(t: Translate, seasonNumber: number): string {
  return seasonNumber === 0
    ? t('media.series.detail.season_specials')
    : t('media.series.detail.season_tpl', { n: seasonNumber });
}

/**
 * Plage d'épisodes pour un Maj+clic sur les boutons de suivi : indices entre
 * le dernier clic et le clic courant (inclus), dans l'ordre affiché.
 */
export function monitorRange<T extends number | string>(
  ids: readonly T[],
  anchor: T | null,
  current: T,
): T[] {
  const from = anchor === null ? -1 : ids.indexOf(anchor);
  const to = ids.indexOf(current);
  if (from < 0 || to < 0 || from === to) return [current];
  return ids.slice(Math.min(from, to), Math.max(from, to) + 1);
}

/** État d'un bouton de recherche de la fiche (épisode ou saison). */
export type SearchState = 'running' | 'done';
/** État d'une recherche des manquants : l'échec du lancement reste sur la ligne. */
export type MissingSearchState = SearchState | 'failed';

// ── Informations d'un épisode ───────────────────────────────────────────────

export type EpisodeInfoKey =
  | 'path'
  | 'quality'
  | 'video'
  | 'audio'
  | 'audio_languages'
  | 'languages'
  | 'subtitles'
  | 'runtime'
  | 'size'
  | 'group'
  | 'formats'
  | 'added';

export interface EpisodeInfoRow {
  key: EpisodeInfoKey;
  /** Texte simple ; `chips` pour les listes (langues, formats). */
  text?: string;
  chips?: string[];
  /** Score des formats personnalisés (`+120`, `-50`). */
  score?: number;
  bytes?: number;
}

const joined = (parts: readonly (string | null | undefined | false)[]) =>
  parts.filter(Boolean).join(' · ');

/** Lignes de la modale d'un épisode téléchargé (seulement les champs connus). */
export function episodeInfoRows(file: EpisodeFile): EpisodeInfoRow[] {
  const media = file.mediaInfo;
  const rows: EpisodeInfoRow[] = [];
  const path = file.path ?? file.relativePath;
  if (path) rows.push({ key: 'path', text: path });
  if (file.quality) {
    const version = file.qualityVersion > 1 ? ` v${file.qualityVersion}` : '';
    rows.push({ key: 'quality', chips: [file.quality.name + version] });
  }
  if (media?.videoCodec || media?.resolution) {
    rows.push({
      key: 'video',
      text: joined([
        media.videoCodec,
        media.resolution,
        media.videoFps ? `${media.videoFps.toFixed(0)}fps` : null,
        media.videoBitDepth ? `${media.videoBitDepth}bit` : null,
        media.videoDynamicRange,
        media.scanType,
      ]),
    });
  }
  if (media?.audioCodec) {
    rows.push({
      key: 'audio',
      text: joined([media.audioCodec, media.audioChannels ? `${media.audioChannels}ch` : null]),
    });
  }
  if (media?.audioLanguages) rows.push({ key: 'audio_languages', text: media.audioLanguages });
  if (file.languages.length > 0) {
    rows.push({ key: 'languages', chips: file.languages.map((language) => language.name) });
  }
  if (media?.subtitles) rows.push({ key: 'subtitles', text: media.subtitles });
  if (media?.runTime) rows.push({ key: 'runtime', text: media.runTime });
  if (file.size > 0) rows.push({ key: 'size', bytes: file.size });
  if (file.releaseGroup) rows.push({ key: 'group', text: file.releaseGroup });
  if (file.customFormats.length > 0 || file.customFormatScore !== 0) {
    rows.push({
      key: 'formats',
      chips: file.customFormats,
      ...(file.customFormatScore !== 0 ? { score: file.customFormatScore } : {}),
    });
  }
  if (file.dateAdded) rows.push({ key: 'added', text: file.dateAdded });
  return rows;
}

// ── Releases ────────────────────────────────────────────────────────────────

/** « Saison 1 » pour un pack, sinon « 1x02, 1x03 » (`versionLabel` d'origine). */
export function releaseVersionLabel(t: Translate, release: SeriesRelease): string {
  if (release.fullSeason) {
    return t('media.label.season_prefix', { number: release.seasonNumber ?? '?' });
  }
  return release.episodeNumbers
    .map((episode) => `${release.seasonNumber ?? '?'}x${episode}`)
    .join(', ');
}

/** Numérotation TVDB correspondante (`tvdbLabel`) : plage au-delà de trois épisodes. */
export function releaseTvdbLabel(release: SeriesRelease): string {
  const season = release.mappedSeasonNumber;
  const episodes = release.mappedEpisodeNumbers;
  if (season === null || episodes.length === 0) return '';
  if (episodes.length > 3) return `${season}x${episodes[0]}-${episodes[episodes.length - 1]}`;
  return episodes.map((episode) => `${season}x${episode}`).join(', ');
}

/** Étiquette affichée près du titre : découpage de la release, et TVDB s'il diffère. */
export function releaseLabels(t: Translate, releases: readonly SeriesRelease[]) {
  return Object.fromEntries(
    releases.map((release) => {
      const version = releaseVersionLabel(t, release);
      const tvdb = releaseTvdbLabel(release);
      const label = tvdb !== '' && tvdb !== version ? `${version} · TVDB ${tvdb}` : version;
      return [release.guid, label];
    }),
  );
}

/** Cible d'une recherche interactive : un épisode ou une saison entière. */
export type ReleaseTarget =
  | { kind: 'episode'; episodeId: number; seasonNumber: number; episodeNumber: number }
  | { kind: 'season'; seriesId: number; season: number };

export const episodeTarget = (
  episode: Pick<Episode, 'id' | 'seasonNumber' | 'episodeNumber'>,
): ReleaseTarget => ({
  kind: 'episode',
  episodeId: episode.id,
  seasonNumber: episode.seasonNumber,
  episodeNumber: episode.episodeNumber,
});

/** « Releases — Saison 2 » ou « Releases — S02E05 ». */
export const releaseTargetTitle = (t: Translate, target: ReleaseTarget): string =>
  target.kind === 'season'
    ? t('media.series.detail.releases_season_tpl', { n: target.season })
    : t('media.series.detail.releases_episode_tpl', {
        label: episodeCode(target.seasonNumber, target.episodeNumber),
      });

// ── Historique ──────────────────────────────────────────────────────────────

/** Évènements de Sonarr v4 : libellé et couleur (l'original lisait des numéros). */
export const SERIES_HISTORY_EVENTS: Record<string, { key: string; color: string }> = {
  grabbed: { key: 'media.series_history.event_grabbed', color: 'success' },
  downloadFolderImported: { key: 'media.series_history.event_imported', color: 'primary' },
  seriesFolderImported: { key: 'media.series_history.event_folder_imported', color: 'primary' },
  episodeFileDeleted: { key: 'media.series_history.event_deleted', color: 'error' },
  episodeFileRenamed: { key: 'media.series_history.event_renamed', color: 'muted' },
  downloadFailed: { key: 'media.series_history.event_failed', color: 'error' },
};

export function historyEventLabel(t: Translate, eventType: string): string {
  const event = SERIES_HISTORY_EVENTS[eventType];
  return event === undefined ? eventType : t(event.key);
}

export function historyEventColor(eventType: string): string {
  return SERIES_HISTORY_EVENTS[eventType]?.color ?? 'muted';
}

// ── Renommage ───────────────────────────────────────────────────────────────

/** « S01E02-E03 » d'une proposition de renommage. */
export function proposalCode(proposal: SeriesRenameProposal): string {
  const episodes = proposal.episodeNumbers.map((episode) => String(episode).padStart(2, '0'));
  return `S${String(proposal.seasonNumber).padStart(2, '0')}E${episodes.join('-E')}`;
}

// ── Gestionnaire de fichiers ────────────────────────────────────────────────

export interface FileRow {
  fileId: number;
  path: string;
  size: number;
  seasonNumber: number;
  /** Épisode attribué (le premier, comme l'original) ; `null` : aucun. */
  episodeNumber: number | null;
  qualityId: number | null;
  languages: { id: number; name: string }[];
  releaseGroup: string;
  releaseType: string;
  indexerFlags: number;
  qualityVersion: number;
}

/** Lignes du gestionnaire, triées par saison puis épisode (fichiers sans épisode à la fin). */
export function fileRowsOf(files: readonly EpisodeFile[], episodes: readonly Episode[]): FileRow[] {
  const episodeOf = new Map<number, number>();
  for (const episode of episodes) {
    if (episode.episodeFileId > 0 && !episodeOf.has(episode.episodeFileId)) {
      episodeOf.set(episode.episodeFileId, episode.episodeNumber);
    }
  }
  return files
    .map((file) => ({
      fileId: file.id,
      path: file.relativePath ?? file.path ?? '',
      size: file.size,
      seasonNumber: file.seasonNumber,
      episodeNumber: episodeOf.get(file.id) ?? null,
      qualityId: file.quality?.id ?? null,
      languages: file.languages.map((language) => ({ ...language })),
      releaseGroup: file.releaseGroup ?? '',
      releaseType: file.releaseType ?? '',
      indexerFlags: file.indexerFlags,
      qualityVersion: file.qualityVersion,
    }))
    .sort(
      (a, b) =>
        a.seasonNumber - b.seasonNumber || (a.episodeNumber ?? 9999) - (b.episodeNumber ?? 9999),
    );
}

const languageKey = (languages: readonly { id: number }[]) =>
  languages
    .map((language) => language.id)
    .sort((a, b) => a - b)
    .join(',');

/** Changements d'une ligne : métadonnées (mise à jour complète) et/ou réattribution. */
export interface RowChanges {
  update: EpisodeFilesBulkUpdateRequest | null;
  /** Épisode cible d'une réattribution ; `missing` : saison changée sans épisode choisi. */
  reassign: { episodeId: number } | 'missing' | null;
}

export function rowChanges(
  original: FileRow,
  current: FileRow,
  episodes: readonly Episode[],
): RowChanges {
  const update: EpisodeFilesBulkUpdateRequest = { fileId: current.fileId };
  if (current.qualityId !== null && current.qualityId !== original.qualityId) {
    update.qualityId = current.qualityId;
  }
  if (
    current.languages.length > 0 &&
    languageKey(current.languages) !== languageKey(original.languages)
  ) {
    update.languages = current.languages;
  }
  if (current.releaseGroup !== original.releaseGroup) update.releaseGroup = current.releaseGroup;
  if (current.releaseType !== original.releaseType && current.releaseType !== '') {
    const type = (['singleEpisode', 'multiEpisode', 'seasonPack'] as const).find(
      (value) => value === current.releaseType,
    );
    if (type !== undefined) update.releaseType = type;
  }
  if (current.indexerFlags !== original.indexerFlags) update.indexerFlags = current.indexerFlags;

  const seasonChanged = current.seasonNumber !== original.seasonNumber;
  let reassign: RowChanges['reassign'] = null;
  if (seasonChanged && current.episodeNumber === null) reassign = 'missing';
  else if (
    current.episodeNumber !== null &&
    (seasonChanged || current.episodeNumber !== original.episodeNumber)
  ) {
    const target = episodes.find(
      (episode) =>
        episode.seasonNumber === current.seasonNumber &&
        episode.episodeNumber === current.episodeNumber,
    );
    if (target !== undefined) reassign = { episodeId: target.id };
  }
  return { update: Object.keys(update).length > 1 ? update : null, reassign };
}

export function isRowDirty(
  original: FileRow,
  current: FileRow,
  episodes: readonly Episode[],
): boolean {
  const changes = rowChanges(original, current, episodes);
  return changes.update !== null || changes.reassign !== null;
}

export { episodeCode };
