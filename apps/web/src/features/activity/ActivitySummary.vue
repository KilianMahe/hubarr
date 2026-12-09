<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet Résumé de la page Activité (`B2-Activite`), sur les sources
// fusionnées du serveur filtré : six tuiles (3 colonnes sur mobile, une
// rangée sur grand écran : lectures, heures et spectateurs du jour, lectures
// et spectateurs sur 30 jours, alertes Tracearr sur 7 jours ou lectures en
// cours), « En cours de lecture » (deux cartes au plus, « Tout voir »),
// « Visionnage » de la période (segmenté compact) et dernières lectures.
import {
  ACTIVITY_PERIODS,
  type ActivityPeriod,
  type HubPlay,
  type HubSession,
} from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import StatTile from '../../components/ds/StatTile.vue';
import ActivityPanel from './ActivityPanel.vue';
import PlayRows from './PlayRows.vue';
import SourcesDownAlert from './SourcesDownAlert.vue';
import WatchSummary from './WatchSummary.vue';
import { durationLabel, hubApi } from './activity-api';
import { hubActivity, useActivityServer, useHubNow } from './activity-hub';
import { ACTIVITY_ROUTES } from './activity-nav';

const emit = defineEmits<{ session: [session: HubSession]; play: [play: HubPlay] }>();
const { t } = useI18n();
const { param } = useActivityServer();
const period = ref<ActivityPeriod>('month');

const now = useHubNow(true);
const summary = useQuery({
  queryKey: computed(() => ['activity', 'summary', period.value, param.value ?? '']),
  queryFn: ({ signal }) => hubApi.summary(period.value, param.value, signal),
  staleTime: 60_000,
  retry: false,
});
const data = computed(() => summary.data.value);
const activity = computed(() => hubActivity(now.data.value));

const hours = (ms: number) => durationLabel(Math.round(ms / 1000));
const tiles = computed(() => {
  const d = data.value;
  const alerts = d?.alerts7d ?? null;
  return [
    { key: 'today_plays', value: d?.today.plays ?? '—' },
    { key: 'today_watch_time', value: d ? hours(d.today.watchTimeMs) : '—' },
    { key: 'today_viewers', value: d?.today.viewers ?? '—' },
    { key: 'month_plays', value: d?.month.plays ?? '—' },
    { key: 'month_viewers', value: d?.month.viewers ?? '—' },
    alerts === null
      ? { key: 'streams', value: now.data.value?.streamCount ?? '—' }
      : { key: 'alerts', value: alerts },
  ];
});
const periods = computed(() =>
  ACTIVITY_PERIODS.map((value) => ({ value, label: t(`activity.period_short.${value}`) })),
);
</script>

<template>
  <div data-test="activity-summary-tab">
    <SourcesDownAlert :states="data?.sources" />
    <div class="activity-tiles mb-5" data-test="activity-summary-tiles">
      <StatTile
        v-for="tile in tiles"
        :key="tile.key"
        :value="tile.value"
        :label="t(`activity.hub.tiles.${tile.key}`)"
        :data-tile="tile.key"
        dense
        wrap
      />
    </div>

    <section class="mb-6" data-test="activity-now-section">
      <div class="activity-section-head">
        <div class="activity-section-head__text">
          <h2 class="hb-section-title">{{ t('activity.now_playing') }}</h2>
        </div>
        <v-btn
          :to="{ name: ACTIVITY_ROUTES.now.name }"
          variant="text"
          color="link"
          size="small"
          data-test="activity-see-now"
          >{{ t('activity.hub.see_all') }}</v-btn
        >
      </div>
      <ActivityPanel
        :activity="activity"
        service="tracearr"
        empty-key="activity.hub.now_empty"
        :limit="2"
        @open="(session) => emit('session', session as HubSession)"
      />
    </section>

    <section class="mb-6" data-test="activity-watch-section">
      <div class="activity-section-head">
        <div class="activity-section-head__text">
          <h2 class="hb-section-title">{{ t('watch_summary.title') }}</h2>
        </div>
        <SegmentedControl
          v-model="period"
          :aria-label="t('activity.range')"
          :options="periods"
          data-test="watch-summary-range"
        />
      </div>
      <v-progress-linear
        v-if="summary.isFetching.value"
        indeterminate
        color="primary"
        class="mb-2"
      />
      <WatchSummary :summary="data" />
    </section>

    <section data-test="activity-recent">
      <div class="activity-section-head">
        <div class="activity-section-head__text">
          <h2 class="hb-section-title">{{ t('activity.hub.recent') }}</h2>
        </div>
        <v-btn
          :to="{ name: ACTIVITY_ROUTES.history.name }"
          variant="text"
          color="link"
          size="small"
          data-test="activity-see-history"
          >{{ t('activity.hub.see_all') }}</v-btn
        >
      </div>
      <div class="activity-card">
        <p v-if="data && data.recent.length === 0" class="text-muted pa-4 ma-0">
          {{ t('activity.hub.history_empty') }}
        </p>
        <PlayRows v-else :plays="data?.recent ?? []" @open="(play) => emit('play', play)" />
      </div>
    </section>
  </div>
</template>
