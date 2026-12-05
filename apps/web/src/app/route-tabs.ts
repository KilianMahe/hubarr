// SPDX-License-Identifier: AGPL-3.0-or-later
// Onglets des pages d'un service sur mobile (design/refonte/DESIGN.md §3,
// étape 3b) : ceux que la route déclare (`meta.bottomNav`, filtrés par leur
// condition `visible`), ou les groupes des paramètres d'un service. Affichés
// en rangée défilante sous le titre de la page (`PageHeader`, sinon le shell),
// la barre du bas étant désormais la navigation globale (`MobileNav`).

import { computed, type ComputedRef } from 'vue';
import { useRoute } from 'vue-router';
import { visibleBottomNav } from './home-tabs';
import type { BottomNavItem } from './navigation';
import { isAdministered, serviceSettingsBottomNav } from './service-admin';
import { useSessionStore } from './stores/session';

export function useRouteTabs(): ComputedRef<BottomNavItem[]> {
  const route = useRoute();
  const session = useSessionStore();
  return computed(() => {
    const value = route.meta.serviceSettings === true ? route.meta.service : undefined;
    if (typeof value === 'string' && isAdministered(value))
      return serviceSettingsBottomNav(value, String(route.params.slug ?? ''));
    return visibleBottomNav(
      route.matched.flatMap((record) => record.meta.bottomNav ?? []),
      { services: session.services, isAdmin: session.isAdmin, can: session.can },
    );
  });
}
