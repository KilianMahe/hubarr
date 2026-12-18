// SPDX-License-Identifier: AGPL-3.0-or-later
// Ajout d'une série à une instance Sonarr par son id TVDB : partagé par l'ajout
// unitaire (`POST /api/medias/:slug/series/add`) et l'import d'une saison
// d'animés (#608).

import type { SERIES_ADD_MONITOR, Series, SeriesType } from '@hubarr/shared';
import { ApiError } from '../../http/errors';
import type { SonarrClient } from '../../integrations/sonarr/client';
import { defaultQualityProfileIdOf, type InstanceRow } from '../instances/instances';

export interface SeriesAddOptions {
  tvdbId: number;
  /** 0 : profil par défaut de l'instance. */
  qualityProfileId: number;
  rootFolderPath: string;
  monitored: boolean;
  seasonFolder: boolean;
  /** Absent : celui de la recherche, sinon `standard`. */
  seriesType?: SeriesType | undefined;
  tags?: number[] | undefined;
  monitor: (typeof SERIES_ADD_MONITOR)[number];
  searchForMissing: boolean;
}

/** Série TVDB introuvable dans la recherche de Sonarr → 404 `NOT_FOUND`. */
export async function addSeriesByTvdbId(
  sonarr: SonarrClient,
  instance: InstanceRow,
  options: SeriesAddOptions,
): Promise<Series> {
  const raw = (await sonarr.rawLookup(`tvdb:${String(options.tvdbId)}`))[0];
  if (raw === undefined) {
    throw new ApiError(404, 'NOT_FOUND', {
      service: 'sonarr',
      details: { reason: 'media.api.series_not_found' },
    });
  }
  // Issue #5 : choix du client, sinon profil de l'instance, sinon celui de
  // la recherche, sinon 1 ; 0 vaut « absent ».
  const qualityProfileId =
    [
      options.qualityProfileId,
      defaultQualityProfileIdOf(instance) ?? 0,
      raw.qualityProfileId ?? 0,
    ].find((id) => id > 0) ?? 1;
  return sonarr.addSeries({
    ...raw,
    qualityProfileId,
    rootFolderPath: options.rootFolderPath,
    monitored: options.monitored,
    seasonFolder: options.seasonFolder,
    seriesType: options.seriesType ?? raw.seriesType ?? 'standard',
    ...(options.tags === undefined ? {} : { tags: options.tags }),
    addOptions: {
      monitor: options.monitor,
      searchForMissingEpisodes: options.searchForMissing,
      searchForCutoffUnmetEpisodes: false,
    },
  });
}
