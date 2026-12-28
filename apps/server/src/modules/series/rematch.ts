// SPDX-License-Identifier: AGPL-3.0-or-later
// Changement de fiche TVDB d'une série (Vikunja #297). Sonarr ne modifie pas le
// `tvdbId` d'une série déjà ajoutée : l'ancienne est retirée sans ses fichiers,
// puis la nouvelle est ajoutée sur le même dossier, avec les mêmes réglages.
//
// Tout ce qui peut être refusé l'est avant le retrait (fiche introuvable, déjà
// présente). Ensuite, un ajout en échec remet l'ancienne fiche. Un délai dépassé
// ne prouve pas l'échec : l'état réel est relu sur l'instance avant de conclure.
// Perdus dans tous les cas : l'historique et le suivi épisode par épisode.

import type { Series, SeriesRematchFailure } from '@hubarr/shared';
import { ApiError, toApiError } from '../../http/errors';
import { isUpstreamError } from '../../integrations/http/errors';
import type { SonarrClient } from '../../integrations/sonarr/client';
import type { SonarrSeriesResource } from '../../integrations/sonarr/types';

/** L'ajout attend le serveur de métadonnées de Sonarr. */
export const REMATCH_ADD_TIMEOUT_MS = 60_000;

const failure = (status: number, details: SeriesRematchFailure, message?: string): ApiError =>
  new ApiError(
    status,
    status === 404 ? 'NOT_FOUND' : status === 400 ? 'VALIDATION' : 'UPSTREAM_ERROR',
    {
      service: 'sonarr',
      ...(message === undefined ? {} : { message }),
      details,
    },
  );

/**
 * Suivi des saisons de la nouvelle fiche : celui de la saison de même numéro ;
 * une saison inconnue suit le réglage « nouvelles saisons », sauf les spéciaux.
 */
export function rematchSeasons(
  previous: SonarrSeriesResource,
  next: SonarrSeriesResource,
): NonNullable<SonarrSeriesResource['seasons']> {
  const monitored = new Map(
    (previous.seasons ?? []).map((season) => [season.seasonNumber, season.monitored === true]),
  );
  return (next.seasons ?? []).map((season) => ({
    seasonNumber: season.seasonNumber ?? 0,
    monitored:
      monitored.get(season.seasonNumber) ??
      ((season.seasonNumber ?? 0) > 0 && previous.monitorNewItems !== 'none'),
  }));
}

/** Corps d'ajout de `target` avec le dossier et les réglages de `settings`. */
function addBody(
  target: SonarrSeriesResource,
  settings: SonarrSeriesResource,
): SonarrSeriesResource {
  const body: SonarrSeriesResource = {
    ...target,
    path: settings.path ?? null,
    qualityProfileId: settings.qualityProfileId ?? 1,
    monitored: settings.monitored === true,
    monitorNewItems: settings.monitorNewItems ?? 'all',
    seasonFolder: settings.seasonFolder === true,
    seriesType: settings.seriesType ?? 'standard',
    tags: settings.tags ?? [],
    seasons: rematchSeasons(settings, target),
    addOptions: {
      // `skip` : Sonarr garde le suivi des saisons fourni.
      monitor: 'skip',
      searchForMissingEpisodes: false,
      searchForCutoffUnmetEpisodes: false,
    },
  };
  // Sonarr refuse l'insertion d'une série qui porte déjà un id.
  delete body.id;
  return body;
}

/** Ajoute la fiche ; après une erreur, la série déjà présente vaut un succès. */
async function addOrFind(
  sonarr: SonarrClient,
  body: SonarrSeriesResource,
  tvdbId: number,
): Promise<Series> {
  try {
    return await sonarr.addSeries(body, REMATCH_ADD_TIMEOUT_MS);
  } catch (error) {
    const present = await sonarr.seriesByTvdbId(tvdbId).catch(() => null);
    if (present !== null) return present;
    throw error;
  }
}

/** Retire la série sans ses fichiers ; après une erreur, son absence vaut un succès. */
async function removeKeepingFiles(sonarr: SonarrClient, id: number): Promise<void> {
  try {
    await sonarr.deleteSeries(id, { deleteFiles: false, addImportExclusion: false });
  } catch (error) {
    const gone = await sonarr.rawSeries(id).then(
      () => false,
      (reason: unknown) => isUpstreamError(reason) && reason.info.status === 404,
    );
    if (!gone) throw error;
  }
}

/** Remplace la fiche de `previous` (ressource relue sur l'instance) par `tvdbId`. */
export async function rematchSeries(
  sonarr: SonarrClient,
  previous: SonarrSeriesResource & { id: number },
  tvdbId: number,
): Promise<Series> {
  const path = previous.path ?? '';
  const previousTvdbId = previous.tvdbId ?? 0;
  if (previousTvdbId === tvdbId) throw failure(400, { reason: 'same_series' });
  // Sans dossier ni identifiant, ni l'ajout ni le retour arrière ne sont possibles.
  if (path === '' || previousTvdbId <= 0) throw failure(400, { reason: 'not_supported' });
  if ((await sonarr.seriesByTvdbId(tvdbId)) !== null) {
    throw failure(400, { reason: 'already_in_library' });
  }
  const target = (await sonarr.rawLookup(`tvdb:${String(tvdbId)}`)).find(
    (candidate) => candidate.tvdbId === tvdbId,
  );
  if (target === undefined) throw failure(404, { reason: 'not_found' });

  await removeKeepingFiles(sonarr, previous.id);
  try {
    return await addOrFind(sonarr, addBody(target, previous), tvdbId);
  } catch (error) {
    // Message de Sonarr, sans adresse interne (`toApiError`).
    const { message } = toApiError(error).body;
    const restored = await addOrFind(sonarr, addBody(previous, previous), previousTvdbId).catch(
      () => null,
    );
    throw failure(
      502,
      restored?.id == null
        ? { reason: 'lost', path, tvdbId: previousTvdbId }
        : { reason: 'restored', seriesId: restored.id },
      message,
    );
  }
}
