<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Sorties du jour (lot 9.2) : films et épisodes qui sortent aujourd'hui dans
// les bibliothèques Radarr et Sonarr (fuseau d'affichage), films d'abord puis
// épisodes par heure de diffusion. Même lecture que « Cette semaine » (aucun
// appel en plus) ; un titre ouvre l'aperçu rapide, le lien mène au calendrier
// du jour.
import type { UpcomingItem } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../../app/format';
import { openQuickLook } from '../../../app/overlays';
import { msMovie, msTv } from '../../../components/symbols';
import { dashboardApi, todayReleases, upcomingMeta, upcomingRef } from '../dashboard-api';
import { vFit } from '../../../app/fit';
import DashCard from './DashCard.vue';

const { t } = useI18n();
const format = useFormat();
const query = useQuery({
  // Même clé que « Cette semaine » : une seule lecture pour les deux.
  queryKey: ['dashboard', 'upcoming'],
  queryFn: ({ signal }) => dashboardApi.upcoming(signal),
  staleTime: 45_000,
  retry: false,
});
const items = computed(() => todayReleases(query.data.value));
const subtitle = (item: UpcomingItem) =>
  [upcomingMeta(item, t, (iso) => format.time(iso)), item.episodeTitle].filter(Boolean).join(' · ');
function open(item: UpcomingItem): void {
  const ref = upcomingRef(item);
  if (ref !== null) openQuickLook(ref);
}
</script>

<template>
  <DashCard
    v-if="query.data.value?.available !== false"
    :title="t('dashboard.today.title')"
    :to="
      query.data.value ? { name: 'calendar', query: { date: query.data.value.today } } : undefined
    "
    :link-label="t('dashboard.upcoming.calendar_cta')"
    :loading="query.isPending.value"
    data-test="card-today"
  >
    <p
      v-if="query.data.value && items.length === 0"
      class="dash-card__empty text-body-medium text-muted"
      data-test="today-empty"
    >
      {{ t('dashboard.today.empty') }}
    </p>
    <v-list v-else v-fit.floor density="compact" class="bg-transparent pa-0">
      <v-list-item
        v-for="item in items"
        :key="`${item.type}-${item.slug}-${item.id}-${item.episodeCode}`"
        :title="item.title"
        :subtitle="subtitle(item)"
        class="px-0"
        data-test="today-item"
        @click="open(item)"
      >
        <template #prepend>
          <v-avatar rounded="sm" size="40" color="surface-alt">
            <v-img v-if="item.poster" :src="item.poster" cover />
            <v-icon v-else :icon="item.type === 'movie' ? msMovie : msTv" size="18" />
          </v-avatar>
        </template>
      </v-list-item>
    </v-list>
  </DashCard>
</template>
