// SPDX-License-Identifier: AGPL-3.0-or-later
// Retour des paramètres d'un service vers la page d'origine (lot 23) : le
// bouton engrenage des pages d'une instance Radarr/Sonarr ouvre ses paramètres
// (pages `serviceSettings`) ; leur bouton retour ramène alors à la page quittée
// plutôt qu'à la section « Services » des paramètres de Hubarr. L'origine est
// retenue tant qu'on navigue entre les paramètres du même service (et de la
// même instance), oubliée dès qu'on en sort.

import { readonly, ref } from 'vue';
import type { RouteLocationNormalized, Router } from 'vue-router';

const origin = ref<string | null>(null);

/** Page d'où les paramètres du service affiché ont été ouverts, s'il y en a une. */
export const adminOrigin = readonly(origin);

function sameService(a: RouteLocationNormalized, b: RouteLocationNormalized): boolean {
  return (
    a.meta.service !== undefined &&
    a.meta.service === b.meta.service &&
    String(a.params.slug ?? '') === String(b.params.slug ?? '')
  );
}

/** Origine après la navigation `from` → `to` (`current` : origine retenue jusque-là). */
export function nextAdminOrigin(
  to: RouteLocationNormalized,
  from: RouteLocationNormalized,
  current: string | null,
): string | null {
  if (to.meta.serviceSettings !== true || !sameService(to, from)) return null;
  // D'une page de paramètres à l'autre : l'origine reste ; sinon, la page quittée.
  return from.meta.serviceSettings === true ? current : from.fullPath;
}

export function installAdminReturn(router: Router): void {
  router.afterEach((to, from, failure) => {
    if (!failure) origin.value = nextAdminOrigin(to, from, origin.value);
  });
}
