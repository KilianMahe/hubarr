// SPDX-License-Identifier: AGPL-3.0-or-later
// Lectures en cours de la source d'activité choisie (Tautulli ou Tracearr),
// visible dans le menu : entrée Activité de la navigation et indicateur de
// l'accueil (même clé, une seule lecture). Poussées par le sujet temps réel de
// la source, sinon relues toutes les 30 s.

import { activitySchema, resolveActivitySource } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { tautulliApi, tracearrApi } from '../features/activity/activity-api';
import { useLiveQuery } from './live';
import { isConfigured, isVisibleInSidebar } from './services';
import { useSessionStore } from './stores/session';

export function useStreamCount() {
  const session = useSessionStore();
  const source = computed(() => {
    const id = resolveActivitySource(session.preferences.display_activity_source, (service) =>
      isConfigured(session.services, service),
    );
    return id !== null && isVisibleInSidebar(session.services, id) ? id : null;
  });
  const key = computed(() => ['drawer', 'streams', source.value] as const);
  const streams = useQuery({
    queryKey: key,
    queryFn: ({ signal }) =>
      source.value === 'tracearr' ? tracearrApi.activity(signal) : tautulliApi.activity(signal),
    enabled: computed(() => source.value !== null && session.user !== null),
    refetchInterval: useLiveQuery({
      topic: () => (source.value === null ? null : `activity.${source.value}`),
      queryKey: key,
      mode: 'set',
      map: (data) => activitySchema.parse(data),
      fallbackMs: 30_000,
      family: 'playback',
    }),
    retry: false,
  });
  /** Activité lue et joignable, sinon `null`. */
  const activity = computed(() => {
    const data = streams.data.value;
    return data && data.enabled && data.configured ? data : null;
  });
  const streamCount = computed(() => activity.value?.streamCount ?? 0);
  return { source, activity, streamCount, loading: computed(() => streams.isPending.value) };
}
