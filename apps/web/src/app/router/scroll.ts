// SPDX-License-Identifier: AGPL-3.0-or-later
// Défilement après une navigation (retour du test du lot 8 : une nouvelle page
// s'ouvrait parfois au milieu, à la hauteur de la précédente). L'option
// `scrollBehavior` de Vue Router est dépréciée au profit d'une API encore
// expérimentale : la remise en haut est faite ici, après chaque navigation.
// - Précédent / suivant du navigateur : rien (le navigateur garde la main).
// - Même page, seule l'adresse change (onglet `?onglet=`, fiche `?detail=`,
//   filtres, tri, pagination) : on ne bouge pas.
// - Autre page : en haut.

import type { RouteLocationNormalized, Router } from 'vue-router';

/** Remonter en haut de la page après cette navigation ? */
export function shouldScrollTop(
  to: Pick<RouteLocationNormalized, 'path'>,
  from: Pick<RouteLocationNormalized, 'path'>,
  fromHistory: boolean,
): boolean {
  return !fromHistory && to.path !== from.path;
}

export function installScrollReset(router: Router): void {
  if (typeof window === 'undefined') return;
  // Navigation déclenchée par précédent / suivant : `popstate` la précède.
  let fromHistory = false;
  window.addEventListener('popstate', () => {
    fromHistory = true;
  });
  router.afterEach((to, from, failure) => {
    const popped = fromHistory;
    fromHistory = false;
    if (failure === undefined && shouldScrollTop(to, from, popped)) window.scrollTo(0, 0);
  });
}
