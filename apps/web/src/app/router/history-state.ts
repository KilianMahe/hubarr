// SPDX-License-Identifier: AGPL-3.0-or-later
// État de l'entrée courante de l'historique du routeur (`createWebHistory` dans
// l'application, `createMemoryHistory` dans les tests) : `back` posé par
// vue-router, ou un état passé à `router.push({ state })`.

import type { HistoryState, Router, RouterHistory } from 'vue-router';

export function historyState(router: Router): HistoryState | null {
  // vue-router 5.7 type `router.options.history` en `EXPERIMENTAL_RouterHistory`,
  // un `Pick` de `RouterHistory` sans `state` ; l'historique passé à
  // `createRouter` reste un `RouterHistory` complet, qui le porte toujours.
  return (router.options.history as RouterHistory).state;
}
