// SPDX-License-Identifier: AGPL-3.0-or-later
// Adresses publiques de l'import d'une saison d'animés (#608). En production :
// l'API GraphQL d'AniList, le CDN de ses affiches, et la table d'ids des
// animés de Fribb (anime-lists, régénérée chaque jour). `HUBARR_ANILIST_API_URL`
// remplace les trois pour les tests de bout en bout, qui servent un faux
// AniList (le conteneur E2E n'a pas accès à Internet) : `<url>/graphql`,
// `<url>/covers` et `<url>/anime-list-full.json`.

export const ANILIST_API_ORIGIN = 'https://graphql.anilist.co';
export const ANILIST_COVER_ORIGIN = 'https://s4.anilist.co';
/** Chemin des affiches sur le CDN (`<chemin>/<taille>/<fichier>`, taille `medium`). */
export const ANILIST_COVER_PATH = '/file/anilistcdn/media/anime/cover';
export const ANIME_IDS_URL =
  'https://raw.githubusercontent.com/Fribb/anime-lists/master/anime-list-full.json';

let override: string | null = null;

/** Adresse de l'API GraphQL (requêtes en `POST /`). */
export function anilistApiBase(): string {
  return override === null ? ANILIST_API_ORIGIN : `${override}/graphql`;
}

/** Adresse des affiches (`<base>/<taille>/<fichier>`). */
export function anilistCoverBase(): string {
  return override === null ? `${ANILIST_COVER_ORIGIN}${ANILIST_COVER_PATH}` : `${override}/covers`;
}

/** URL complète de la table d'ids des animés. */
export function animeIdsUrl(): string {
  return override === null ? ANIME_IDS_URL : `${override}/anime-list-full.json`;
}

/** Remplace les adresses (démarrage du serveur) ; `undefined` rétablit celles de production. */
export function setAnilistApiOrigin(url: string | undefined): void {
  override = url === undefined ? null : url.replace(/\/+$/, '');
}
