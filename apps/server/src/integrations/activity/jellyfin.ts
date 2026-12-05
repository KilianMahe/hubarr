// SPDX-License-Identifier: AGPL-3.0-or-later
// Client Jellyfin (lot 28). Jellyfin est issu d'Emby : sessions, éléments,
// images, bibliothèques et utilisateurs ont la même forme, et les clients
// d'Emby (`EmbyClient`, `EmbyProgressClient`) les lisent avec `flavor:
// 'jellyfin'` (affiches sous `api/jellyfin/image`). Seules les différences
// vivent ici :
// - jeton dans `Authorization: MediaBrowser Token="…"` (les en-têtes
//   `X-Emby-Token` ne sont acceptés qu'avec l'autorisation héritée,
//   `EnableLegacyAuthorization`, désactivée par défaut) ;
// - chemins sans préfixe `/emby` ;
// - suivi d'un utilisateur par `/UserItems/Resume?userId=` et
//   `/Items?userId=` (Jellyfin 10.9+, les routes `/Users/<id>/…` d'Emby y
//   sont obsolètes).

import type { AuthStrategy, HttpClient } from '../http';
import { EmbyClient } from './emby';
import { EmbyProgressClient, type UserScopedRequest } from './emby-progress';

/** URL de base de Jellyfin, sans `/` final (pas de préfixe `/emby`). */
export function jellyfinBaseUrl(url: string): string {
  return url.replace(/\/+$/, '');
}

/** Valeur de l'en-tête `Authorization` de Jellyfin pour une clé d'API. */
export function jellyfinAuthorization(apiKey: string): string {
  return `MediaBrowser Token="${apiKey.replace(/["\\]/g, '')}"`;
}

/** Jeton de Jellyfin, omis si la clé est vide. */
export function jellyfinAuth(apiKey: string): AuthStrategy {
  return {
    apply(request) {
      if (apiKey !== '') request.headers.authorization = jellyfinAuthorization(apiKey);
    },
  };
}

export class JellyfinClient extends EmbyClient {
  constructor(http: HttpClient | null) {
    super(http, 'jellyfin');
  }
}

export class JellyfinProgressClient extends EmbyProgressClient {
  constructor(http: HttpClient | null) {
    super(http, 'jellyfin');
  }

  protected override resumeRequest(userId: string): UserScopedRequest {
    return { path: '/UserItems/Resume', query: { userId } };
  }

  protected override itemsRequest(userId: string): UserScopedRequest {
    return { path: '/Items', query: { userId } };
  }
}
