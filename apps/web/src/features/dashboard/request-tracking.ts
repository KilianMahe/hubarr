// SPDX-License-Identifier: AGPL-3.0-or-later
// Suivi des demandes (#380) : frise des étapes d'une demande, couleur de son
// état et action proposée pour un blocage (page de la file d'attente, fiche
// Radarr/Sonarr ou page des demandes Seerr), selon les droits du compte.

import {
  REQUEST_TRACK_STAGES,
  type RequestTrackIssue,
  type RequestTrackItem,
  type ServiceId,
} from '@hubarr/shared';
import type { RouteLocationRaw } from 'vue-router';
import { mediaDetailLocation } from '../../app/media-links';

/** Rang de l'étape dans la frise (0 : demandée … 5 : disponible). */
export function stageIndex(item: Pick<RequestTrackItem, 'stage'>): number {
  return REQUEST_TRACK_STAGES.indexOf(item.stage);
}

/** Nombre d'étapes de la frise. */
export const STAGE_COUNT = REQUEST_TRACK_STAGES.length;

/** Couleur de l'état : blocage, disponible, ou étape en cours. */
export function trackColor(item: Pick<RequestTrackItem, 'stage' | 'issue'>): string {
  if (item.issue === 'download_error' || item.issue === 'seerr_failed') return 'error';
  if (item.issue !== null) return 'warning';
  if (item.stage === 'available') return 'success';
  return 'primary';
}

export interface TrackAction {
  to: RouteLocationRaw;
  /** Clé i18n du libellé. */
  labelKey: string;
}

type Can = (service: ServiceId, slug: string | null) => boolean;

const ACTION_LABEL: Record<RequestTrackIssue, string> = {
  seerr_failed: 'dashboard.request_tracking.action_seerr_failed',
  not_monitored: 'dashboard.request_tracking.action_open',
  no_release: 'dashboard.request_tracking.action_open',
  download_error: 'dashboard.request_tracking.action_queue',
  import_blocked: 'dashboard.request_tracking.action_import',
};

/**
 * Action d'un blocage, si le compte peut lire sa page : file d'attente de
 * l'instance (téléchargement, import), fiche (aucune release, non surveillée),
 * demandes Seerr (envoi en échec). `null` sans blocage ou sans droit.
 */
export function trackAction(
  item: Pick<RequestTrackItem, 'issue' | 'target'>,
  can: Can,
): TrackAction | null {
  const { issue, target } = item;
  if (issue === null) return null;
  const labelKey = ACTION_LABEL[issue];
  if (issue === 'seerr_failed')
    return can('seerr', null) ? { to: { name: 'seerr' }, labelKey } : null;
  if (target === null || !can(target.service, target.slug)) return null;
  if (issue === 'download_error' || issue === 'import_blocked')
    return {
      to: {
        name: target.service === 'radarr' ? 'radarr-queue' : 'sonarr-queue',
        params: { slug: target.slug },
      },
      labelKey,
    };
  return { to: mediaDetailLocation(target.service, target.slug, target.id), labelKey };
}
