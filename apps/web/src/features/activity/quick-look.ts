// SPDX-License-Identifier: AGPL-3.0-or-later
// Aperçu rapide d'un élément de Plex, d'Emby ou de Jellyfin (épisode, saison : sa série),
// quand le serveur connaît sa fiche TMDB.

import { quickLookSchema } from '@hubarr/shared';
import { api } from '../../app/api/client';
import { openQuickLook } from '../../app/overlays';
import type { MediaServerId } from './activity-api';

export async function openMediaServerItem(service: MediaServerId, id: string): Promise<void> {
  try {
    const look = await api.get(`/api/${service}/quicklook/${id}`, quickLookSchema);
    if (look.type !== null && look.id !== null) {
      openQuickLook({ kind: 'tmdb', type: look.type, id: look.id });
    }
  } catch {
    // Fiche introuvable : rien à ouvrir.
  }
}
