<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Cette semaine : sorties des 7 prochains jours dans la rangée d'affiches
// commune (`PosterRow`, ticket #375), aux mêmes tailles qu'Ajouts récents ;
// sous l'affiche, le titre puis le jour (aujourd'hui en couleur principale)
// et le détail (heure, épisode, type de sortie). Une affiche ouvre l'aperçu
// rapide de sa bibliothèque ; le lien mène au calendrier.
//
// « Tout / Mes séries » (ticket #381) : préférence du compte, choisie dans
// l'en-tête et proposée seulement si une source de lecture (Tracearr, Plex,
// Emby, Jellyfin) est reliée ; « Mes séries » ne garde que les épisodes des
// séries regardées par le compte. Sélecteur segmenté sur PC, bouton à menu
// sur mobile.
import {
  UPCOMING_SCOPES,
  userPreferencesSchema,
  type UpcomingItem,
  type UpcomingScope,
} from '@hubarr/shared';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { api } from '../../../app/api/client';
import { useFormat } from '../../../app/format';
import { openQuickLook } from '../../../app/overlays';
import { useNotifyStore } from '../../../app/stores/notify';
import { useSessionStore } from '../../../app/stores/session';
import SegmentedControl from '../../../components/ds/SegmentedControl.vue';
import { msArrowDropDown, msCheck } from '../../../components/symbols';
import {
  dashboardApi,
  upcomingByDay,
  upcomingMeta,
  upcomingRef,
  weekdayKey,
} from '../dashboard-api';
import PosterRow from './PosterRow.vue';
import PosterTile from './PosterTile.vue';

const { t } = useI18n();
const format = useFormat();
const session = useSessionStore();
const notify = useNotifyStore();
const { smAndDown } = useDisplay();
const scope = computed(() => session.userPreferences.upcomingScope);
const query = useQuery({
  // « Tout » garde la clé partagée avec Sorties du jour et les indicateurs.
  queryKey: computed(() =>
    scope.value === 'all' ? ['dashboard', 'upcoming'] : ['dashboard', 'upcoming', scope.value],
  ),
  queryFn: ({ signal }) => dashboardApi.upcoming(signal, scope.value),
  staleTime: 45_000,
  retry: false,
  // Le choix reste affiché pendant la lecture de l'autre mode.
  placeholderData: keepPreviousData,
});
const scopeOptions = computed(() =>
  UPCOMING_SCOPES.map((value) => ({
    value,
    label: t(`dashboard.upcoming.scope_${value}`),
    dataTest: `upcoming-scope-${value}`,
  })),
);
const save = useMutation({
  mutationFn: (next: UpcomingScope) =>
    api.post(
      '/api/profil/preferences',
      { ...session.userPreferences, upcomingScope: next },
      userPreferencesSchema,
    ),
  onMutate: (next) => {
    const previous = session.userPreferences;
    session.setUserPreferences({ ...previous, upcomingScope: next });
    return previous;
  },
  onSuccess: (next) => {
    session.setUserPreferences(next);
  },
  onError: (_error, _next, previous) => {
    if (previous) session.setUserPreferences(previous);
    notify.error('error.generic.message');
  },
});
const meta = (item: UpcomingItem) => upcomingMeta(item, t, (iso) => format.time(iso));
/** Sorties dans l'ordre des jours, chacune avec son jour et son détail. */
const items = computed(() => {
  const data = query.data.value;
  if (!data) return [];
  return upcomingByDay(data.today, data.days, data.items).flatMap((day) =>
    day.items.map((item) => {
      const label = t('dashboard.upcoming.day', {
        weekday: t(weekdayKey(day.day)).slice(0, 3),
        day: day.dayOfMonth,
      });
      return {
        item,
        key: `${item.type}-${item.id}-${item.episodeCode ?? ''}-${day.day}`,
        subtitle: [label, meta(item)].filter(Boolean).join(' · '),
        today: day.isToday,
      };
    }),
  );
});
const empty = computed(() => {
  const data = query.data.value;
  if (data?.items.length !== 0) return null;
  return t(data.scope === 'mine' ? 'dashboard.upcoming.empty_mine' : 'dashboard.upcoming.empty');
});
function open(item: UpcomingItem): void {
  const ref = upcomingRef(item);
  if (ref !== null) openQuickLook(ref);
}
</script>

<template>
  <PosterRow
    v-if="query.data.value?.available !== false"
    :title="t('dashboard.upcoming.title')"
    :to="{ name: 'calendar' }"
    :link-label="t('dashboard.upcoming.calendar_cta')"
    :loading="query.isPending.value"
    :empty="empty"
    data-test="card-upcoming"
  >
    <template v-if="query.data.value?.linked" #actions>
      <!-- Mobile : un bouton à menu garde l'en-tête sur une ligne (case de 140 px). -->
      <v-menu v-if="smAndDown" location="bottom end">
        <template #activator="{ props: menu }">
          <v-btn
            v-bind="menu"
            variant="text"
            size="small"
            :append-icon="msArrowDropDown"
            :aria-label="`${t('dashboard.upcoming.scope')} : ${t(`dashboard.upcoming.scope_${scope}`)}`"
            class="upcoming-scope-menu"
            data-test="upcoming-scope"
            >{{ t(`dashboard.upcoming.scope_${scope}`) }}</v-btn
          >
        </template>
        <v-list density="compact" :aria-label="t('dashboard.upcoming.scope')">
          <v-list-item
            v-for="option in scopeOptions"
            :key="option.value"
            :title="option.label"
            :active="option.value === scope"
            :append-icon="option.value === scope ? msCheck : undefined"
            role="menuitemradio"
            :aria-checked="option.value === scope"
            :data-test="option.dataTest"
            @click="option.value !== scope && save.mutate(option.value)"
          />
        </v-list>
      </v-menu>
      <SegmentedControl
        v-else
        :model-value="scope"
        :options="scopeOptions"
        :aria-label="t('dashboard.upcoming.scope')"
        data-test="upcoming-scope"
        @update:model-value="save.mutate"
      />
    </template>
    <PosterTile
      v-for="entry in items"
      :key="entry.key"
      :title="entry.item.title"
      :subtitle="entry.subtitle"
      :poster="entry.item.poster"
      :tv="entry.item.type !== 'movie'"
      :accent="entry.today"
      data-test="upcoming-item"
      @open="open(entry.item)"
    />
  </PosterRow>
</template>

<style scoped>
.v-btn.upcoming-scope-menu {
  font-size: 0.8125rem;
  font-weight: 600;
}
</style>
