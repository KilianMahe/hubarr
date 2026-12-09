// SPDX-License-Identifier: AGPL-3.0-or-later
// Aperçu rapide d'un élément de Plex, d'Emby, de Jellyfin ou de Tautulli
// (épisode, saison : sa série), quand le serveur connaît sa fiche TMDB.

import { quickLookSchema, type ActivityServiceId, type QuickLook } from '@hubarr/shared';
import { api } from '../../app/api/client';
import { openQuickLook } from '../../app/overlays';

/** Sources dont un élément a un identifiant (`ratingKey`, `Id`). */
export type RatedSource = Exclude<ActivityServiceId, 'tracearr'>;

export async function openMediaServerItem(service: RatedSource, id: string): Promise<void> {
  try {
    const look = await api.get(`/api/${service}/quicklook/${id}`, quickLookSchema);
    if (look.type !== null && look.id !== null) {
      openQuickLook({ kind: 'tmdb', type: look.type, id: look.id });
    }
  } catch {
    // Fiche introuvable : rien à ouvrir.
  }
}

/** Élément d'une lecture : fiche TMDB connue, sinon identifiant chez sa source. */
export interface PlayMedia {
  quickLook: QuickLook | null;
  ratingKey: string | null;
  ratingSource: ActivityServiceId | null;
}

/** La lecture a une fiche à ouvrir. */
export const hasMedia = (media: PlayMedia): boolean =>
  ((media.quickLook?.type ?? null) !== null && (media.quickLook?.id ?? null) !== null) ||
  (media.ratingKey !== null && media.ratingSource !== null && media.ratingSource !== 'tracearr');

/** Ouvre l'aperçu rapide d'une lecture (fiche TMDB, sinon résolue par sa source). */
export async function openPlayMedia(media: PlayMedia): Promise<void> {
  const look = media.quickLook;
  if (look?.type && look.id) {
    openQuickLook({ kind: 'tmdb', type: look.type, id: look.id });
    return;
  }
  if (media.ratingKey !== null && media.ratingSource !== null && media.ratingSource !== 'tracearr')
    await openMediaServerItem(media.ratingSource, media.ratingKey);
}
