<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Page Tracearr (`tracearr/index.html.twig`, routes n° 569 à 576) : lectures
// en cours (10 s), statistiques, graphiques par période (semaine, mois,
// année : lectures, heure, jour, plateformes, flux simultanés, qualité),
// historique par curseur (« Charger plus ») et utilisateurs. Un onglet par
// partie (P5c.7, V9, D143) : le résumé (`/tracearr`) garde les compteurs, les
// lectures en cours en lignes denses et les dernières lectures de
// l'historique. Une lecture en cours s'ouvre sur son détail (V19). L'onglet
// « Comparaison » classe les utilisateurs par période (`TracearrComparison`).
// Le résumé montre aussi le résumé du visionnage (lot 8.1, `WatchSummary`).
import { TRACEARR_PERIODS, type ActivitySession, type TracearrHistory } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import { useRoute } from 'vue-router';
import { useFormat } from '../../app/format';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import ActivityPanel from './ActivityPanel.vue';
import ChartCard from './ChartCard.vue';
import SessionDetailDialog from './SessionDetailDialog.vue';
import TracearrHistoryDialog from './TracearrHistoryDialog.vue';
import UserCard from '../../components/ds/UserCard.vue';
import { NOW_PLAYING_POLL_MS, durationLabel, tracearrApi } from './activity-api';
import { activitySchema } from '@hubarr/shared';
import { useLiveQuery } from '../../app/live';
import StatTile from '../../components/ds/StatTile.vue';
import ActivityHeader from './ActivityHeader.vue';
import { msGroup, msSearch } from '../../components/symbols';
import EmptyState from '../../components/EmptyState.vue';
import TracearrComparison from './TracearrComparison.vue';
import WatchSummary from './WatchSummary.vue';
import SectionTabs from './SectionTabs.vue';
import {
  TRACEARR_ROUTES,
  TRACEARR_SECTIONS,
  TRACEARR_USER_ROUTE,
  tracearrSectionOf,
} from './tracearr-nav';

const { t } = useI18n();
const format = useFormat();
const route = useRoute();
const section = computed(() => tracearrSectionOf(route.name));
const shows = (...sections: (typeof section.value)[]) =>
  computed(() => sections.includes(section.value));
const period = ref<(typeof TRACEARR_PERIODS)[number]>('month');
const detail = ref<ActivitySession | null>(null);

const activity = useQuery({
  queryKey: ['tracearr', 'activity'],
  queryFn: ({ signal }) => tracearrApi.activity(signal),
  enabled: shows('summary', 'now'),
  refetchInterval: useLiveQuery({
    topic: 'activity.tracearr',
    queryKey: ['tracearr', 'activity'],
    mode: 'set',
    map: (data) => activitySchema.parse(data),
    fallbackMs: NOW_PLAYING_POLL_MS,
    family: 'playback',
  }),
  retry: false,
});
const stats = useQuery({
  queryKey: ['tracearr', 'stats'],
  queryFn: ({ signal }) => tracearrApi.stats(signal),
  enabled: shows('summary', 'stats'),
  retry: false,
});
const charts = useQuery({
  queryKey: computed(() => ['tracearr', 'charts', period.value]),
  queryFn: ({ signal }) => tracearrApi.charts(period.value, signal),
  enabled: shows('stats'),
  retry: false,
});
const users = useQuery({
  queryKey: ['tracearr', 'users'],
  queryFn: ({ signal }) => tracearrApi.users(signal),
  enabled: shows('users'),
  retry: false,
});

// Liste des utilisateurs (V33) : les plus récemment actifs d'abord, recherche
// par nom au-delà de six ; chaque carte est un lien vers la fiche (V23).
const userSearch = ref<string | null>('');
const sortedUsers = computed(() => {
  const needle = (userSearch.value ?? '').trim().toLocaleLowerCase();
  return [...(users.data.value ?? [])]
    .filter(
      (user) => needle === '' || (user.displayName ?? '').toLocaleLowerCase().includes(needle),
    )
    .sort((a, b) => b.lastSeen - a.lastSeen);
});
const trustColor = (score: number) => (score >= 80 ? 'success' : score >= 50 ? 'warning' : 'error');

const history = ref<TracearrHistory['rows']>([]);
/** Lecture de l'historique ouverte dans sa fiche. */
const historyDetail = ref<TracearrHistory['rows'][number] | null>(null);
const cursor = ref<string | null>(null);
const historyLoading = ref(false);
const historyStarted = ref(false);
async function loadHistory(): Promise<void> {
  historyLoading.value = true;
  try {
    const page = await tracearrApi.history(historyStarted.value ? cursor.value : null);
    history.value = [...history.value, ...page.rows];
    cursor.value = page.nextCursor;
  } catch {
    cursor.value = null;
  } finally {
    historyStarted.value = true;
    historyLoading.value = false;
  }
}
// Première page de l'historique dès qu'une section l'affiche.
watch(
  section,
  (value) => {
    if ((value === 'summary' || value === 'history') && !historyStarted.value) void loadHistory();
  },
  { immediate: true },
);
const visibleHistory = computed(() =>
  section.value === 'summary' ? history.value.slice(0, 5) : history.value,
);

const tiles = computed(() => {
  const s = stats.data.value;
  return [
    ['tracearr.stats.today_plays', s?.todayPlays ?? 0],
    ['tracearr.stats.watch_time_today', s?.watchTimeHours ?? 0],
    ['tracearr.stats.active_users_today', s?.activeUsersToday ?? 0],
    ['tracearr.stats.plays_30d', s?.plays30d ?? 0],
    ['tracearr.stats.total_users', s?.totalUsers ?? 0],
    ['tracearr.stats.violations_7d', s?.violations7d ?? 0],
  ] as const;
});
// Infobulles : ce qui est compté (lectures, flux simultanés) et l'heure en « 00h ».
const plays = (count: number) => t('tracearr.charts.tip.plays', { count });
const streams = (count: number) => t('tracearr.charts.tip.streams', { count });
const hourLabel = (hour: string) => t('tracearr.charts.tip.hour', { hour });
const chartList = computed(() =>
  (
    [
      ['plays', 'tracearr.section.plays', 12, plays, undefined],
      ['hour', 'tracearr.section.activity_hour', 6, plays, hourLabel],
      ['dow', 'tracearr.section.activity_dow', 6, plays, undefined],
      ['platforms', 'tracearr.section.platforms', 6, plays, undefined],
      ['concurrent', 'tracearr.section.concurrent', 6, streams, undefined],
    ] as const
  ).map(([id, title, cols, tipValue, tipCategory]) => ({
    id,
    title,
    cols,
    tipValue,
    tipCategory,
    chart: charts.data.value?.[id],
  })),
);
</script>

<template>
  <v-container fluid data-test="tracearr-page" :data-section="section">
    <ServiceDownBanner service="tracearr" />
    <ActivityHeader current="tracearr" />
    <SectionTabs
      :section="section"
      :sections="TRACEARR_SECTIONS"
      :routes="TRACEARR_ROUTES"
      label-prefix="tracearr.nav"
      data-test="tracearr-nav"
    />

    <!-- Compteurs : résumé et statistiques -->
    <div
      v-if="section === 'summary' || section === 'stats'"
      class="stat-grid mb-4"
      data-test="tracearr-stats"
    >
      <StatTile
        v-for="[label, value] in tiles"
        :key="label"
        :value="value"
        :label="t(label)"
        dense
      />
    </div>

    <!-- Lectures en cours : lignes denses dans le résumé, cartes dans leur onglet -->
    <template v-if="section === 'summary' || section === 'now'">
      <div v-if="section === 'summary'" class="d-flex align-center mb-2">
        <h2 class="text-title-medium">{{ t('tracearr.section.now_playing') }}</h2>
        <v-spacer />
        <v-btn
          v-if="section === 'summary'"
          :to="{ name: TRACEARR_ROUTES.now.name }"
          variant="text"
          size="small"
          data-test="tracearr-see-now"
          >{{ t('tracearr.see_all') }}</v-btn
        >
      </div>
      <ActivityPanel
        :activity="activity.data.value"
        service="tracearr"
        empty-key="tracearr.now_playing.empty"
        :compact="section === 'summary'"
        :title="t('activity.now_playing')"
        class="mb-5"
        @open="(session) => (detail = session)"
      />
    </template>

    <WatchSummary v-if="section === 'summary'" service="tracearr" />

    <template v-if="section === 'stats'">
      <div class="d-flex align-center mb-2">
        <v-spacer />
        <SegmentedControl
          v-model="period"
          :options="TRACEARR_PERIODS.map((p) => ({ value: p, label: t(`tracearr.period.${p}`) }))"
          data-test="tracearr-period"
        />
      </div>
      <v-row density="compact" class="mb-4">
        <v-col v-for="item in chartList" :key="item.id" cols="12" :lg="item.cols">
          <ChartCard
            :title="t(item.title)"
            :chart="item.chart"
            :loading="charts.isPending.value"
            :empty-text="t('tracearr.charts.empty')"
            :tip-value="item.tipValue"
            :tip-category="item.tipCategory"
          />
        </v-col>
        <v-col v-if="charts.data.value && charts.data.value.quality.total > 0" cols="12" lg="6">
          <v-card variant="flat" border class="h-100" data-test="tracearr-quality">
            <v-card-title class="text-title-small">{{
              t('tracearr.section.quality')
            }}</v-card-title>
            <v-card-text>
              <div
                v-for="[key, label, color] in [
                  ['directPlay', 'dashboard.plex.decision.direct_play', 'success'],
                  ['directStream', 'dashboard.plex.decision.direct_stream', 'info'],
                  ['transcode', 'dashboard.plex.decision.transcode', 'warning'],
                ] as const"
                :key="key"
                class="mb-2"
              >
                <div class="d-flex text-body-small">
                  <span>{{ t(label) }}</span><v-spacer /><span
                    >{{ charts.data.value.quality[key] }} ({{
                      charts.data.value.quality[`${key}Percent`]
                    }}
                    %)</span
                  >
                </div>
                <v-progress-linear
                  :model-value="charts.data.value.quality[`${key}Percent`]"
                  :color="color"
                  height="6"
                  rounded
                />
              </div>
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>
    </template>

    <div v-if="section === 'summary' || section === 'history'" class="mb-4">
      <v-card variant="flat" border data-test="tracearr-history">
        <v-card-title class="d-flex align-center text-title-small">
          {{ t('tracearr.section.history') }}
          <v-spacer />
          <v-btn
            v-if="section === 'summary'"
            :to="{ name: TRACEARR_ROUTES.history.name }"
            variant="text"
            size="small"
            data-test="tracearr-see-history"
            >{{ t('tracearr.see_all') }}</v-btn
          >
        </v-card-title>
        <p v-if="historyStarted && history.length === 0" class="text-muted px-4 pb-4">
          {{ t('tracearr.history.empty') }}
        </p>
        <v-list density="compact" class="py-0">
          <v-list-item
            v-for="(row, i) in visibleHistory"
            :key="i"
            :title="row.title ?? '—'"
            :subtitle="`${row.userDisplayName ?? '—'} · ${row.platform ?? '—'} · ${format.dateTime(row.watchedAt * 1000) ?? ''} · ${durationLabel(Math.round(row.durationMs / 1000))}`"
            data-test="tracearr-history-row"
            @click="historyDetail = row"
          >
            <template v-if="row.poster" #prepend>
              <v-img :src="row.poster" width="32" height="48" cover class="me-3 rounded" />
            </template>
          </v-list-item>
        </v-list>
        <v-card-actions v-if="section === 'history' && cursor !== null">
          <v-btn
            variant="tonal"
            block
            :loading="historyLoading"
            data-test="tracearr-history-more"
            @click="loadHistory"
            >{{ t('tracearr.history.load_more') }}</v-btn
          >
        </v-card-actions>
      </v-card>
    </div>

    <!-- Utilisateurs (P5d.7, V33) : une carte par utilisateur, ouvre sa fiche -->
    <section v-if="section === 'users'" data-test="tracearr-users">
      <div class="d-flex align-center flex-wrap ga-2 mb-3">
        <h2 class="text-title-medium">{{ t('tracearr.section.users') }}</h2>
        <v-chip size="small" variant="tonal">{{ (users.data.value ?? []).length }}</v-chip>
        <v-spacer />
        <v-filter-field
          v-if="(users.data.value ?? []).length > 6"
          v-model="userSearch"
          :prepend-inner-icon="msSearch"
          :placeholder="t('tracearr.users.search')"
          :aria-label="t('tracearr.users.search')"
          density="compact"
          clearable
          class="tracearr-users__search"
          data-test="tracearr-users-search"
        />
      </div>
      <EmptyState
        v-if="(users.data.value ?? []).length === 0"
        :icon="msGroup"
        :title="t('tracearr.users.empty')"
        inline
      />
      <div v-else class="tracearr-users__grid">
        <UserCard
          v-for="(user, i) in sortedUsers"
          :key="user.key ?? i"
          :name="user.displayName"
          :subtitle="user.serverName"
          :to="
            user.key !== null
              ? { name: TRACEARR_USER_ROUTE.name, params: { key: user.key } }
              : undefined
          "
          :label="t('tracearr.user.open', { name: user.displayName ?? '—' })"
          :stats="[
            { label: t('tracearr.users.col.plays'), value: String(user.plays) },
            {
              label: t('tracearr.users.col.last_seen'),
              value: user.lastSeen > 0 ? (format.date(user.lastSeen * 1000) ?? '—') : '—',
            },
          ]"
          data-test="tracearr-user-card"
        >
          <div v-if="user.trustScore !== null" class="mt-3">
            <div class="d-flex text-body-small mb-1">
              <span class="text-muted">{{ t('tracearr.users.col.trust') }}</span>
              <v-spacer />
              <span>{{ user.trustScore }}</span>
            </div>
            <v-progress-linear
              :model-value="user.trustScore"
              :color="trustColor(user.trustScore)"
              height="6"
              rounded
            />
          </div>
        </UserCard>
      </div>
      <p v-if="sortedUsers.length === 0 && (users.data.value ?? []).length > 0" class="text-muted">
        {{ t('tracearr.users.no_match') }}
      </p>
    </section>

    <TracearrComparison v-if="section === 'compare'" />

    <SessionDetailDialog :session="detail" terminable @close="detail = null" />
    <TracearrHistoryDialog :row="historyDetail" @close="historyDetail = null" />
  </v-container>
</template>

<style scoped>
.tracearr-users__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}
.tracearr-users__search {
  max-width: 260px;
}
</style>
