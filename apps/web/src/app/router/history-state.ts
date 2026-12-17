// SPDX-License-Identifier: AGPL-3.0-or-later
// État de l'entrée courante de l'historique du routeur (`createWebHistory` dans
// l'application, `createMemoryHistory` dans les tests) : `back` posé par
// vue-router, ou un état passé à `router.push({ state })`.

import type { HistoryState, Router } from 'vue-router';

export function historyState(router: Router): HistoryState | null {
  return router.options.history.state;
}
