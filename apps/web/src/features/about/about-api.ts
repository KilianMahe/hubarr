// SPDX-License-Identifier: AGPL-3.0-or-later
// Avis de nouvelle version de Hubarr (lot 27), admins seulement : lu à
// l'ouverture (pastille de l'icône ⓘ, page À propos), sans relecture
// périodique (sauf chaque minute tant que la première vérification du serveur
// n'a pas eu lieu) ; le serveur ne vérifie que toutes les 6 h.

import { appUpdateResponseSchema } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { api } from '../../app/api/client';
import { useSessionStore } from '../../app/stores/session';

export const APP_UPDATE_KEY = ['app-update'] as const;
/** Donnée considérée fraîche une heure (nouvelle lecture au retour sur la page après ce délai). */
export const APP_UPDATE_STALE_MS = 60 * 60_000;
/** Relecture tant que la première vérification n'a pas eu lieu. */
export const APP_UPDATE_PENDING_MS = 60_000;

export function useAppUpdate() {
  const session = useSessionStore();
  return useQuery({
    queryKey: APP_UPDATE_KEY,
    queryFn: ({ signal }) => api.get('/api/a-propos/update', appUpdateResponseSchema, signal),
    enabled: computed(() => session.isAdmin),
    staleTime: APP_UPDATE_STALE_MS,
    // Serveur tout juste démarré : la première vérification arrive sous peu.
    refetchInterval: (query) =>
      query.state.data?.status === 'pending' ? APP_UPDATE_PENDING_MS : false,
  });
}

/** Une nouvelle version est proposée (pastille). */
export function useAppUpdateAvailable() {
  const { data } = useAppUpdate();
  return computed(() => data.value?.status === 'available');
}
