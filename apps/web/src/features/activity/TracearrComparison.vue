<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Comparaison des utilisateurs Tracearr (onglet « Comparaison ») : sur 7
// jours, 30 jours, 1 an ou depuis le début, totaux de la période puis un
// classement des utilisateurs par lectures ou par durée. Chaque ligne porte
// une barre proportionnelle au plus actif, découpée par plateforme (les cinq
// plus utilisées de la période, le reste en « Autres »), et le détail :
// lectures, part du total, durée, films et épisodes. Le nom mène à la fiche
// de l'utilisateur. Calculée par le serveur sur l'historique (fenêtre bornée,
// signalée quand elle est atteinte).
import {
  TRACEARR_COMPARISON_PERIODS,
  type TracearrComparison,
  type TracearrComparisonPeriod,
} from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import { useTheme } from 'vuetify';
import EmptyState from '../../components/EmptyState.vue';
import StatTile from '../../components/ds/StatTile.vue';
import { msBalance } from '../../components/symbols';
import { SERIES_COLORS, durationLabel, tracearrApi } from './activity-api';
import { useTracearrUserLink } from './activity-hub';

type Metric = 'plays' | 'watchTime';
type User = TracearrComparison['users'][number];

const { t } = useI18n();
const theme = useTheme();
const period = ref<TracearrComparisonPeriod>('30d');
const metric = ref<Metric>('plays');

const query = useQuery({
  queryKey: computed(() => ['tracearr', 'comparison', period.value]),
  queryFn: ({ signal }) => tracearrApi.comparison(period.value, signal),
  staleTime: 300_000,
  retry: false,
});
const data = computed(() => query.data.value);

/** Plateformes nommées dans les barres : les cinq plus utilisées, le reste regroupé. */
const NAMED_PLATFORMS = 5;
const OTHER = '__other__';
const named = computed(() =>
  (data.value?.platforms ?? []).slice(0, NAMED_PLATFORMS).map((platform) => platform.name),
);
function colorOf(name: string): string {
  const index = named.value.indexOf(name);
  const token = index < 0 ? 'muted' : (SERIES_COLORS[index % SERIES_COLORS.length] ?? 'primary');
  const value = theme.current.value.colors[token];
  return typeof value === 'string' ? value : '#888';
}
const legend = computed(() => {
  const items = named.value.map((name) => ({ name, label: name, color: colorOf(name) }));
  if ((data.value?.platforms.length ?? 0) > NAMED_PLATFORMS)
    items.push({ name: OTHER, label: t('tracearr.compare.other'), color: colorOf(OTHER) });
  return items;
});

const valueOf = (entry: { plays: number; watchTimeMs: number }) =>
  metric.value === 'plays' ? entry.plays : entry.watchTimeMs;
const formatValue = (value: number) =>
  metric.value === 'plays'
    ? t('tracearr.compare.plays', { count: value })
    : durationLabel(Math.round(value / 1000));

// Fiche de l'utilisateur : droit d'écriture sur Tracearr (#418).
const userLink = useTracearrUserLink();
const ranked = computed(() => {
  const users = [...(data.value?.users ?? [])].sort(
    (a, b) => valueOf(b) - valueOf(a) || a.displayName.localeCompare(b.displayName),
  );
  const max = Math.max(1, ...users.map(valueOf));
  const total = Math.max(1, valueOf(data.value?.totals ?? { plays: 0, watchTimeMs: 0 }));
  return users.map((user) => ({
    user,
    link: userLink(user.key),
    share: Math.round((valueOf(user) / total) * 100),
    width: (valueOf(user) / max) * 100,
    segments: segmentsOf(user),
  }));
});

/** Parts de la barre d'un utilisateur, par plateforme nommée puis « Autres ». */
function segmentsOf(user: User) {
  const total = Math.max(1, valueOf(user));
  const parts = named.value.flatMap((name) => {
    const usage = user.platforms.find((platform) => platform.name === name);
    return usage && valueOf(usage) > 0 ? [{ name, label: name, value: valueOf(usage) }] : [];
  });
  const rest = user.platforms
    .filter((platform) => !named.value.includes(platform.name))
    .reduce((sum, platform) => sum + valueOf(platform), 0);
  if (rest > 0) parts.push({ name: OTHER, label: t('tracearr.compare.other'), value: rest });
  return parts.map((part) => ({
    ...part,
    color: colorOf(part.name),
    percent: (part.value / total) * 100,
    title: t('tracearr.compare.segment', { label: part.label, value: formatValue(part.value) }),
  }));
}

const tiles = computed(() => [
  { label: 'tracearr.compare.total_plays', value: data.value?.totals.plays ?? 0 },
  {
    label: 'tracearr.compare.total_watch_time',
    value: durationLabel(Math.round((data.value?.totals.watchTimeMs ?? 0) / 1000)),
  },
  { label: 'tracearr.compare.active_users', value: data.value?.users.length ?? 0 },
]);
</script>

<template>
  <section data-test="tracearr-compare">
    <div class="d-flex align-center flex-wrap ga-2 mb-3">
      <h2 class="text-title-medium">{{ t('tracearr.compare.title') }}</h2>
      <v-spacer />
      <SegmentedControl
        v-model="metric"
        :options="[
          { value: 'plays', label: t('tracearr.compare.metric.plays') },
          { value: 'watchTime', label: t('tracearr.compare.metric.watch_time') },
        ]"
        data-test="tracearr-compare-metric"
      />
      <SegmentedControl
        v-model="period"
        :options="
          TRACEARR_COMPARISON_PERIODS.map((p) => ({
            value: p,
            label: t(`tracearr.compare.period.${p}`),
          }))
        "
        data-test="tracearr-compare-period"
      />
    </div>

    <v-progress-linear v-if="query.isFetching.value" indeterminate color="service" class="mb-2" />
    <div class="stat-grid mb-4" data-test="tracearr-compare-totals">
      <StatTile
        v-for="tile in tiles"
        :key="tile.label"
        :value="tile.value"
        :label="t(tile.label)"
        dense
      />
    </div>
    <v-alert
      v-if="data?.truncated"
      type="info"
      variant="tonal"
      density="compact"
      class="mb-3"
      data-test="tracearr-compare-truncated"
      >{{ t('tracearr.compare.truncated', { count: data.scannedRows }) }}</v-alert
    >

    <EmptyState
      v-if="data && data.users.length === 0"
      :icon="msBalance"
      :title="t('tracearr.compare.empty')"
      inline
    />
    <v-card v-else-if="data" variant="flat" border>
      <div class="d-flex flex-wrap ga-3 px-4 pt-3 text-caption" data-test="tracearr-compare-legend">
        <span v-for="item in legend" :key="item.name" class="d-flex align-center ga-1">
          <span class="legend-dot" :style="{ background: item.color }" />{{ item.label }}
        </span>
      </div>
      <ol class="compare-list">
        <li
          v-for="(row, index) in ranked"
          :key="row.user.key ?? row.user.displayName"
          class="compare-row"
          data-test="tracearr-compare-row"
        >
          <span class="compare-row__rank text-title-small">{{ index + 1 }}</span>
          <div class="compare-row__main">
            <div class="d-flex align-baseline flex-wrap ga-2">
              <router-link
                v-if="row.link !== null"
                :to="row.link"
                class="compare-row__name text-title-small"
                data-test="tracearr-compare-name"
                >{{ row.user.displayName }}</router-link
              >
              <span v-else class="text-title-small" data-test="tracearr-compare-name">{{
                row.user.displayName
              }}</span>
              <v-spacer />
              <span class="text-title-small" data-test="tracearr-compare-value">{{
                formatValue(valueOf(row.user))
              }}</span>
              <span class="text-body-small text-muted">{{
                t('tracearr.compare.share', { percent: row.share })
              }}</span>
            </div>
            <div class="compare-row__track" :aria-hidden="true">
              <div class="compare-row__bar" :style="{ width: `${row.width}%` }">
                <span
                  v-for="segment in row.segments"
                  :key="segment.name"
                  class="compare-row__segment"
                  :style="{ width: `${segment.percent}%`, background: segment.color }"
                  :title="segment.title"
                />
              </div>
            </div>
            <div class="text-body-small text-muted" data-test="tracearr-compare-detail">
              {{
                [
                  metric === 'plays'
                    ? durationLabel(Math.round(row.user.watchTimeMs / 1000))
                    : t('tracearr.compare.plays', { count: row.user.plays }),
                  t('tracearr.compare.movies', { count: row.user.movies }),
                  t('tracearr.compare.episodes', { count: row.user.episodes }),
                ].join(' · ')
              }}
            </div>
            <div class="text-body-small" data-test="tracearr-compare-platforms">
              {{ row.segments.map((segment) => segment.title).join(' · ') }}
            </div>
          </div>
        </li>
      </ol>
    </v-card>
  </section>
</template>

<style scoped>
.compare-list {
  list-style: none;
  margin: 0;
  padding: 4px 0;
}
.compare-row {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr);
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.compare-row:last-child {
  border-bottom: 0;
}
.compare-row__rank {
  text-align: center;
  opacity: 0.7;
}
.compare-row__name {
  color: inherit;
  text-decoration: none;
}
.compare-row__name:hover,
.compare-row__name:focus-visible {
  text-decoration: underline;
}
.compare-row__track {
  margin: 6px 0 4px;
  height: 10px;
  border-radius: 5px;
  background: rgba(var(--v-theme-on-surface), 0.06);
  overflow: hidden;
}
.compare-row__bar {
  display: flex;
  height: 100%;
  min-width: 2px;
}
.compare-row__segment {
  display: block;
  height: 100%;
}
.legend-dot {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  display: inline-block;
}
</style>
