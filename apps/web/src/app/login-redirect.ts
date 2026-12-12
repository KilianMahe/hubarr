// SPDX-License-Identifier: AGPL-3.0-or-later
// Retour à la page demandée après la connexion (#488) : une page ouverte sans
// session (lien d'une notification, favori, session expirée) passe par
// `login?redirect=<chemin>`, puis s'ouvre une fois connecté, quelle que soit
// la méthode (mot de passe, Plex, Emby/Jellyfin, OpenID Connect).
//
// - Seul un chemin interne est suivi (`/medias/films/films/42?onglet=…`) :
//   jamais une autre origine (`//hôte`, `https:`, `\`), ni l'écran de connexion
//   lui-même ; sinon l'accueil, comme avant.
// - OpenID Connect quitte l'onglet : la cible est gardée dans le
//   `sessionStorage` le temps de l'aller-retour, puis effacée à la relecture.
// - Le chemin est relatif à la base de l'application (routeur) : aucune URL
//   absolue n'est construite ici.

import type { RouteLocationNormalizedLoaded, RouteLocationRaw } from 'vue-router';

/** Paramètre de l'écran de connexion qui porte la page demandée. */
export const LOGIN_REDIRECT_QUERY = 'redirect';
/** Clé du `sessionStorage` pendant l'aller-retour OpenID Connect. */
export const LOGIN_REDIRECT_STORAGE_KEY = 'hubarr.login-redirect';

const MAX_LENGTH = 2_000;

/** Chemin interne à suivre après la connexion, ou `null` s'il n'est pas sûr. */
export function safeRedirect(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > MAX_LENGTH) return null;
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  // Barre oblique inverse et caractères de contrôle : lus comme `/` ou ignorés
  // par certains navigateurs, donc une porte vers une autre origine.
  // eslint-disable-next-line no-control-regex -- refus explicite des caractères de contrôle
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return null;
  const path = value.split(/[?#]/, 1)[0] ?? '';
  if (path === '/' || path === '/login' || path.startsWith('/login/')) return null;
  return value;
}

/** Écran de connexion qui ramènera à `to` (sauf l'accueil, déjà la destination par défaut). */
export function loginLocation(
  to: Pick<RouteLocationNormalizedLoaded, 'fullPath'> | null = null,
): RouteLocationRaw {
  const redirect = safeRedirect(to?.fullPath);
  return redirect === null
    ? { name: 'login' }
    : { name: 'login', query: { [LOGIN_REDIRECT_QUERY]: redirect } };
}

/** Destination après la connexion : la page demandée si elle est sûre, sinon l'accueil. */
export function afterLoginLocation(redirect: string | null): RouteLocationRaw {
  return redirect ?? { name: 'home' };
}

function storage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** Garde la page demandée avant de quitter l'onglet (OpenID Connect). */
export function storeRedirect(redirect: string | null, store: Storage | null = storage()): void {
  try {
    if (redirect === null) store?.removeItem(LOGIN_REDIRECT_STORAGE_KEY);
    else store?.setItem(LOGIN_REDIRECT_STORAGE_KEY, redirect);
  } catch {
    // Stockage refusé (navigation privée stricte) : retour à l'accueil.
  }
}

/** Relit puis efface la page gardée avant l'aller-retour OpenID Connect. */
export function takeStoredRedirect(store: Storage | null = storage()): string | null {
  try {
    const value = store?.getItem(LOGIN_REDIRECT_STORAGE_KEY) ?? null;
    store?.removeItem(LOGIN_REDIRECT_STORAGE_KEY);
    return safeRedirect(value);
  } catch {
    return null;
  }
}
