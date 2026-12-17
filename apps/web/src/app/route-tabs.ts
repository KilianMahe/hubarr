// SPDX-License-Identifier: AGPL-3.0-or-later
// Onglets des pages d'un service sur mobile (design/cinema/DESIGN.md §3,
// étape 3b) : ceux que la route déclare (`meta.tabs`, filtrés par leur
// condition `visible`), ou les groupes des paramètres d'un service. Affichés
// en rangée défilante sous le titre de la page (`PageHeader`, sinon le shell),
// la barre du bas étant désormais la navigation globale (`MobileNav`).

import { computed, type ComputedRef } from 'vue';
import { useRoute } from 'vue-router';
import { visibleRouteTabs } from './home-tabs';
import type { RouteTab } from './navigation';
import { isAdministered, serviceSettingsTabs } from './service-admin';
import { useSessionStore } from './stores/session';

export function useRouteTabs(): ComputedRef<RouteTab[]> {
  const route = useRoute();
  const session = useSessionStore();
  return computed(() => {
    const value = route.meta.serviceSettings === true ? route.meta.service : undefined;
    if (typeof value === 'string' && isAdministered(value))
      return serviceSettingsTabs(value, String(route.params.slug ?? ''));
    return visibleRouteTabs(
      route.matched.flatMap((record) => record.meta.tabs ?? []),
      { services: session.services, isAdmin: session.isAdmin, can: session.can },
    );
  });
}
