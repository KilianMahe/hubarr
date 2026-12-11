// SPDX-License-Identifier: AGPL-3.0-or-later
// Page de la release d'un fichier Radarr ou Sonarr sur l'indexeur (#407),
// tirée de l'historique du film ou de l'épisode : l'évènement `grabbed` du
// téléchargement importé en dernier (relié par `downloadId`), à défaut le
// dernier `grabbed` qui porte une URL d'informations.

export interface ReleaseHistoryEvent {
  eventType: string;
  date: string | null;
  downloadId: string | null;
  indexer: string | null;
  infoUrl: string | null;
}

export interface ReleasePage {
  url: string;
  indexer: string | null;
}

const IMPORTS = new Set(['downloadFolderImported', 'movieFolderImported', 'seriesFolderImported']);

const time = (event: ReleaseHistoryEvent) => (event.date === null ? 0 : Date.parse(event.date));

export function releasePage(history: readonly ReleaseHistoryEvent[]): ReleasePage | null {
  const sorted = [...history].sort((a, b) => time(b) - time(a));
  const grabs = sorted.filter((event) => event.eventType === 'grabbed' && event.infoUrl !== null);
  const imported = sorted.find((event) => IMPORTS.has(event.eventType) && event.downloadId);
  const match =
    (imported?.downloadId
      ? grabs.find(
          (event) => event.downloadId?.toUpperCase() === imported.downloadId?.toUpperCase(),
        )
      : undefined) ?? grabs[0];
  return match?.infoUrl ? { url: match.infoUrl, indexer: match.indexer } : null;
}
