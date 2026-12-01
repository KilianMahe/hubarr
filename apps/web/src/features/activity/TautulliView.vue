<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Page Tautulli (`tautulli/index.html.twig`, routes n° 531 à 549) : lectures
// en cours (relues toutes les 10 s, onglet visible), filtres communs (plage
// 7/30/90 jours, métrique lectures ou durée, utilisateur), statistiques,
// graphiques (lectures dans le temps par média ou par flux, heure, jour,
// plateformes, résolutions source et flux, flux par utilisateur, flux
// simultanés), historique (« Charger plus »), bibliothèques et utilisateurs.
// Un clic sur une lecture ou une ligne d'historique ouvre ses métadonnées.
// Deux onglets (lot 8.1) : le résumé (lectures en cours, résumé du
// visionnage partagé avec Tracearr) et les statistiques détaillées.
import { TAUTULLI_RANGES, type TautulliHistoryItem } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import { useFormat } from '../../app/format';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import ActivityPanel from './ActivityPanel.vue';
import LibrariesCard from './LibrariesCard.vue';
import ChartCard from './ChartCard.vue';
import TautulliMetadataDialog from './TautulliMetadataDialog.vue';
import {
  NOW_PLAYING_POLL_MS,
  durationLabel,
  tautulliApi,
  type TautulliFilters,
} from './activity-api';
import { activitySchema } from '@hubarr/shared';
import { useLiveQuery } from '../../app/live';
import ActivityHeader from './ActivityHeader.vue';
import { useRoute } from 'vue-router';
import SectionTabs from './SectionTabs.vue';
import WatchSummary from './WatchSummary.vue';
import { TAUTULLI_ROUTES, TAUTULLI_SECTIONS, tautulliSectionOf } from './tautulli-nav';

const { t } = useI18n();
const format = useFormat();
const route = useRoute();
const section = computed(() => tautulliSectionOf(route.name));
const onStats = computed(() => section.value === 'stats');
const filters = reactive<TautulliFilters>({ range: 30, metric: 'plays', user: '' });
const playsMode = ref<'media' | 'stream'>('media');
const key = (name: string) => computed(() => ['tautulli', name, { ...filters }] as const);

const activity = useQuery({
  queryKey: ['tautulli', 'activity'],
  queryFn: ({ signal }) => tautulliApi.activity(signal),
  enabled: computed(() => section.value === 'summary'),
  refetchInterval: useLiveQuery({
    topic: 'activity.tautulli',
    queryKey: ['tautulli', 'activity'],
    mode: 'set',
    map: (data) => activitySchema.parse(data),
    fallbackMs: NOW_PLAYING_POLL_MS,
  }),
  retry: false,
});
const userNames = useQuery({
  queryKey: ['tautulli', 'user-names'],
  queryFn: ({ signal }) => tautulliApi.userNames(signal),
  enabled: onStats,
  retry: false,
});
const stats = useQuery({
  queryKey: key('stats'),
  queryFn: ({ signal }) => tautulliApi.stats(filters, signal),
  enabled: onStats,
  retry: false,
});
const plays = useQuery({
  queryKey: computed(() => ['tautulli', 'plays', playsMode.value, { ...filters }] as const),
  queryFn: ({ signal }) =>
    tautulliApi.chart('plays', { ...filters, mode: playsMode.value }, signal),
  enabled: onStats,
  retry: false,
});
const CHARTS = [
  ['activity-hour', 'tautulli.section.activity_hour'],
  ['clients-stream-type', 'tautulli.section.clients'],
  ['plays-source-res', 'tautulli.section.source_res'],
  ['plays-stream-res', 'tautulli.section.stream_res'],
  ['users-stream-type', 'tautulli.section.users_stream_type'],
  ['concurrent', 'tautulli.section.concurrent'],
] as const;
const charts = CHARTS.map(([path, title]) => ({
  path,
  title,
  query: useQuery({
    queryKey: key(path),
    queryFn: ({ signal }) => tautulliApi.chart(path, filters, signal),
    enabled: onStats,
    retry: false,
  }),
}));
// Graphique mis en avant : lectures par jour de la semaine (films / séries).
const weekdays = useQuery({
  queryKey: key('activity-dow'),
  queryFn: ({ signal }) => tautulliApi.chart('activity-dow', filters, signal),
  enabled: onStats,
  retry: false,
});
const libraries = useQuery({
  queryKey: ['tautulli', 'libraries'],
  queryFn: ({ signal }) => tautulliApi.libraries(signal),
  enabled: onStats,
  retry: false,
});
const users = useQuery({
  queryKey: ['tautulli', 'users'],
  queryFn: ({ signal }) => tautulliApi.users(signal),
  enabled: onStats,
  retry: false,
});

// Historique : 25 par page, « Charger plus » ajoute la suite.
const history = ref<TautulliHistoryItem[]>([]);
const historyDone = ref(false);
const historyLoading = ref(false);
async function loadHistory(reset: boolean): Promise<void> {
  historyLoading.value = true;
  try {
    const rows = await tautulliApi.history(reset ? 0 : history.value.length, filters.user);
    history.value = reset ? rows : [...history.value, ...rows];
    historyDone.value = rows.length < 25;
  } catch {
    historyDone.value = true;
  } finally {
    historyLoading.value = false;
  }
}
// Première page dès que l'onglet des statistiques s'affiche, puis à chaque changement d'utilisateur.
let historyUser: string | null = null;
watch(
  [() => filters.user, onStats],
  ([user, visible]) => {
    if (!visible || user === historyUser) return;
    historyUser = user;
    void loadHistory(true);
  },
  { immediate: true },
);

const metadataKey = ref<string | null>(null);
const valueFormat = (v: number) => (filters.metric === 'duration' ? durationLabel(v) : String(v));
const metricValue = (plays: number, duration: number) =>
  filters.metric === 'duration'
    ? durationLabel(duration)
    : t('tautulli.stats.plays_count', { count: plays });
/** Quatre tuiles : film, série, utilisateur les plus vus, pic de flux simultanés et sa date. */
const tiles = computed(() => {
  const s = stats.data.value;
  if (!s) return [];
  const movie = s.topMovies[0];
  const show = s.topShows[0];
  const user = s.topUsers[0];
  const peak = s.mostConcurrent[0];
  return [
    {
      key: 'movie',
      label: 'activity.tiles.top_movie',
      value: movie?.title ?? null,
      detail: movie ? metricValue(movie.plays, movie.duration) : null,
    },
    {
      key: 'show',
      label: 'activity.tiles.top_show',
      value: show?.title ?? null,
      detail: show ? metricValue(show.plays, show.duration) : null,
    },
    {
      key: 'user',
      label: 'activity.tiles.top_user',
      value: user?.userDisplayName ?? null,
      detail: user ? metricValue(user.plays, user.duration) : null,
    },
    {
      key: 'peak',
      label: 'activity.tiles.peak',
      value: peak ? t('activity.tiles.streams', { count: peak.count }) : null,
      // Date du pic (« sam. 21 nov. 21:40 ») quand Tautulli la donne.
      detail:
        peak?.started !== undefined && peak.started !== null
          ? format.dayTime(peak.started * 1000)
          : (peak?.title ?? null),
    },
  ];
});
const statLists = computed(() => {
  const s = stats.data.value;
  if (!s) return [];
  return [
    [
      'tautulli.stats.top_movie',
      s.topMovies.map((m) => ({
        key: m.ratingKey,
        label: m.title,
        poster: m.poster,
        value:
          filters.metric === 'duration'
            ? durationLabel(m.duration)
            : t('tautulli.stats.plays_count', { count: m.plays }),
      })),
    ],
    [
      'tautulli.stats.top_show',
      s.topShows.map((m) => ({
        key: m.ratingKey,
        label: m.title,
        poster: m.poster,
        value:
          filters.metric === 'duration'
            ? durationLabel(m.duration)
            : t('tautulli.stats.plays_count', { count: m.plays }),
      })),
    ],
    [
      'tautulli.stats.popular_movie',
      s.popularMovies.map((m) => ({
        key: m.ratingKey,
        label: m.title,
        poster: m.poster,
        value: t('tautulli.stats.users_count', { count: m.usersWatched }),
      })),
    ],
    [
      'tautulli.stats.popular_show',
      s.popularShows.map((m) => ({
        key: m.ratingKey,
        label: m.title,
        poster: m.poster,
        value: t('tautulli.stats.users_count', { count: m.usersWatched }),
      })),
    ],
    [
      'tautulli.stats.top_user',
      s.topUsers.map((u, i) => ({
        key: `u${i}`,
        label: u.userDisplayName,
        poster: null,
        value:
          filters.metric === 'duration'
            ? durationLabel(u.duration)
            : t('tautulli.stats.plays_count', { count: u.plays }),
      })),
    ],
    [
      'tautulli.stats.top_platform',
      s.topPlatforms.map((p, i) => ({
        key: `p${i}`,
        label: p.platform,
        poster: null,
        value:
          filters.metric === 'duration'
            ? durationLabel(p.duration)
            : t('tautulli.stats.plays_count', { count: p.plays }),
      })),
    ],
    [
      'tautulli.stats.most_concurrent',
      s.mostConcurrent.map((c, i) => ({
        key: `c${i}`,
        label: c.title,
        poster: null,
        value: String(c.count),
      })),
    ],
  ] as const;
});
</script>

<template>
  <v-container fluid data-test="tautulli-page" :data-section="section">
    <ServiceDownBanner service="tautulli" />
    <ActivityHeader current="tautulli" />
    <SectionTabs
      :section="section"
      :sections="TAUTULLI_SECTIONS"
      :routes="TAUTULLI_ROUTES"
      label-prefix="tautulli.nav"
      data-test="tautulli-nav"
    />
    <template v-if="section === 'summary'">
      <ActivityPanel
        :activity="activity.data.value"
        service="tautulli"
        empty-key="dashboard.plex.empty"
        :title="t('activity.now_playing')"
        class="mb-5"
        @open="(s) => (metadataKey = s.ratingKey)"
      />
      <WatchSummary service="tautulli" />
    </template>

    <template v-else>
      <div class="stats-head">
        <h2 class="stats-head__title">{{ t('tautulli.section.stats') }}</h2>
        <div class="stats-head__filters">
          <SegmentedControl
            v-model="filters.range"
            :aria-label="t('activity.range')"
            :options="
              TAUTULLI_RANGES.map((range) => ({
                value: range,
                label: t(`activity.range_short.${range}`),
              }))
            "
            data-test="tautulli-range"
          />
          <SegmentedControl
            v-model="filters.metric"
            :aria-label="t('activity.metric')"
            :options="[
              { value: 'plays', label: t('tautulli.metric.plays') },
              { value: 'duration', label: t('tautulli.metric.duration') },
            ]"
          />
          <v-filter-select
            v-model="filters.user"
            :items="[
              { value: '', title: t('tautulli.filter.all_users') },
              ...(userNames.data.value ?? []).map((u) => ({ value: u.id, title: u.name })),
            ]"
            :aria-label="t('tautulli.filter.user')"
            density="compact"
            variant="outlined"
            hide-details
            class="stats-head__user"
            data-test="tautulli-user"
          />
        </div>
      </div>
      <v-progress-linear v-if="stats.isPending.value" indeterminate color="primary" class="mb-4" />
      <div v-else-if="tiles.length > 0" class="stat-tiles mb-4" data-test="activity-tiles">
        <div v-for="tile in tiles" :key="tile.key" class="stat-tile" :data-tile="tile.key">
          <div class="stat-tile__label">{{ t(tile.label) }}</div>
          <div class="stat-tile__value text-truncate" :title="tile.value ?? ''">
            {{ tile.value ?? '—' }}
          </div>
          <div v-if="tile.detail" class="stat-tile__detail mono text-truncate">
            {{ tile.detail }}
          </div>
        </div>
      </div>
      <ChartCard
        :title="t('activity.weekdays')"
        :chart="weekdays.data.value"
        :loading="weekdays.isPending.value"
        :empty-text="t('tautulli.plays.empty')"
        :format="valueFormat"
        class="mb-8"
        data-test="activity-weekdays"
      />

      <h2 class="stats-head__title mb-3">{{ t('activity.details') }}</h2>
      <p
        v-if="!stats.isPending.value && statLists.every(([, list]) => list.length === 0)"
        class="text-muted mb-4"
      >
        {{ t('tautulli.stats.empty') }}
      </p>
      <v-row
        v-else-if="!stats.isPending.value"
        density="compact"
        class="mb-4"
        data-test="tautulli-stats"
      >
        <template v-for="[title, list] in statLists" :key="title">
          <v-col v-if="list.length > 0" cols="12" sm="6" lg="4" xl="3">
            <v-card variant="flat" border class="h-100">
              <v-card-title class="text-title-small">{{ t(title) }}</v-card-title>
              <v-list density="compact" class="py-0">
                <v-list-item
                  v-for="item in list"
                  :key="item.key ?? item.label ?? ''"
                  :title="item.label ?? '—'"
                  :subtitle="item.value"
                >
                  <template v-if="item.poster" #prepend>
                    <v-img :src="item.poster" width="32" height="48" cover class="me-3 rounded" />
                  </template>
                </v-list-item>
              </v-list>
            </v-card>
          </v-col>
        </template>
      </v-row>

      <v-row density="compact" class="mb-4">
        <v-col cols="12">
          <ChartCard
            :title="t('tautulli.section.plays')"
            :chart="plays.data.value"
            :loading="plays.isPending.value"
            :empty-text="t('tautulli.plays.empty')"
            :format="valueFormat"
          >
            <template #actions>
              <SegmentedControl
                v-model="playsMode"
                :options="[
                  { value: 'media', label: t('tautulli.plays.mode.media') },
                  { value: 'stream', label: t('tautulli.plays.mode.stream') },
                ]"
              />
            </template>
          </ChartCard>
        </v-col>
        <v-col v-for="chart in charts" :key="chart.path" cols="12" lg="6">
          <ChartCard
            :title="t(chart.title)"
            :chart="chart.query.data.value"
            :loading="chart.query.isPending.value"
            :empty-text="t('tautulli.plays.empty')"
            :format="chart.path === 'concurrent' ? undefined : valueFormat"
          />
        </v-col>
      </v-row>

      <v-row density="compact">
        <v-col cols="12" lg="7">
          <v-card variant="flat" border data-test="tautulli-history">
            <v-card-title class="text-title-small">{{
              t('tautulli.section.history')
            }}</v-card-title>
            <v-list density="compact" class="py-0">
              <v-list-item
                v-for="(row, i) in history"
                :key="`${row.ratingKey}-${row.watchedAt}-${i}`"
                :title="
                  row.grandparentTitle
                    ? `${row.grandparentTitle} — ${row.episodeCode ?? ''} ${row.title ?? ''}`
                    : (row.title ?? '—')
                "
                :subtitle="`${row.userDisplayName ?? '—'} · ${format.dateTime(row.watchedAt * 1000) ?? ''} · ${row.percentComplete}%`"
                data-test="tautulli-history-row"
                @click="metadataKey = row.ratingKey"
              >
                <template v-if="row.poster" #prepend>
                  <v-img :src="row.poster" width="32" height="48" cover class="me-3 rounded" />
                </template>
              </v-list-item>
            </v-list>
            <v-card-actions v-if="!historyDone">
              <v-btn
                variant="tonal"
                block
                :loading="historyLoading"
                data-test="tautulli-history-more"
                @click="loadHistory(false)"
                >{{ t('tautulli.history.load_more') }}</v-btn
              >
            </v-card-actions>
          </v-card>
        </v-col>
        <v-col cols="12" lg="5">
          <LibrariesCard
            :libraries="libraries.data.value ?? (libraries.isPending.value ? undefined : [])"
            class="mb-3"
            data-test="tautulli-libraries"
          />
          <v-card variant="flat" border data-test="tautulli-users">
            <v-card-title class="text-title-small">{{ t('tautulli.section.users') }}</v-card-title>
            <p v-if="(users.data.value ?? []).length === 0" class="text-muted px-4 pb-4">
              {{ t('tautulli.users.empty') }}
            </p>
            <v-table v-else density="compact">
              <thead>
                <tr>
                  <th>{{ t('tautulli.users.col.user') }}</th>
                  <th>{{ t('tautulli.users.col.plays') }}</th>
                  <th>{{ t('tautulli.users.col.duration') }}</th>
                  <th>{{ t('tautulli.users.col.last_seen') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(user, i) in users.data.value" :key="i">
                  <td>{{ user.friendlyName ?? '—' }}</td>
                  <td>{{ user.plays }}</td>
                  <td>{{ durationLabel(user.durationSeconds) }}</td>
                  <td class="text-no-wrap">
                    {{ user.lastSeen > 0 ? format.date(user.lastSeen * 1000) : '—' }}
                  </td>
                </tr>
              </tbody>
            </v-table>
          </v-card>
        </v-col>
      </v-row>
    </template>

    <TautulliMetadataDialog :rating-key="metadataKey" @close="metadataKey = null" />
  </v-container>
</template>

<style scoped>
.stats-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 16px;
  margin-bottom: 14px;
}
.stats-head__title {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
}
.stats-head__filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-inline-start: auto;
}
.stats-head__user {
  min-width: 200px;
  max-width: 240px;
}
.stat-tiles {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.stat-tile {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 16px 18px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 14px;
  background: rgb(var(--v-theme-surface));
}
.stat-tile__label {
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
.stat-tile__value {
  font-size: 1.0625rem;
  font-weight: 600;
}
.stat-tile__detail {
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
@media (max-width: 1279px) {
  .stat-tiles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 959px) {
  .stats-head__filters {
    margin-inline-start: 0;
    width: 100%;
  }
  .stats-head__user {
    flex: 1 1 160px;
    max-width: none;
  }
  .stat-tile {
    padding: 12px 14px;
  }
  .stat-tile__value {
    font-size: 0.9375rem;
  }
}
</style>
