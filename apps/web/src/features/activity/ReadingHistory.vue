<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Historique de « Mon BookOrbit » (#579) : lectures finies du compte
// (`reading-history` de BookOrbit, clé personnelle), toutes les années ou une
// seule, filtrées par fin (terminées, survolées, abandonnées, avec leur
// nombre). Bilan en quatre tuiles (lectures terminées et objectif, temps,
// pages, note moyenne), puis la liste par mois de fin, 50 lectures par page,
// « Charger plus » pour la suite. Chaque lecture : couverture, auteurs, dates,
// fin, numéro de relecture, avancement d'une lecture interrompue, durée,
// sessions et note. Une ligne ouvre la fiche du livre quand le compte peut
// lire BookOrbit et que le livre est encore là.
import {
  BOOKORBIT_OUTCOME_FILTERS,
  type BookorbitHistoryItem,
  type BookorbitOutcomeFilter,
} from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import MediaListItem from '../../components/ds/MediaListItem.vue';
import MetaLine from '../../components/ds/MetaLine.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import StatTile from '../../components/ds/StatTile.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import { msMenuBook, msStarFill } from '../../components/symbols';
import { durationLabel } from './activity-api';
import {
  OUTCOME_COLORS,
  groupByMonth,
  myBookorbitCover,
  useHistory,
  useHistorySummary,
  type HistoryYear,
} from './reading-books';

defineProps<{ canOpen: boolean }>();
const emit = defineEmits<{ open: [id: number] }>();
const { t, locale } = useI18n();

const year = ref<HistoryYear>('all');
const outcome = ref<BookorbitOutcomeFilter>('all');
const summaryQuery = useHistorySummary(year);
const summary = computed(() => summaryQuery.data.value);
const query = useHistory(year, outcome);
const pages = computed(() => query.data.value?.pages ?? []);
const items = computed(() => pages.value.flatMap((page) => page.items));
const groups = computed(() => groupByMonth(items.value, pages.value[0]?.months ?? null));

// Années connues gardées : le bilan d'une année n'en connaît pas moins.
const years = computed(() => [
  { value: 'all' as const, title: t('activity.reading.history.all_years') },
  ...(summary.value?.years ?? []).map((value) => ({ value, title: String(value) })),
]);

const outcomes = computed(() =>
  BOOKORBIT_OUTCOME_FILTERS.map((value) => {
    const counts = summary.value?.outcomes;
    const count =
      counts === undefined
        ? null
        : value === 'all'
          ? counts.completed + counts.skimmed + counts.abandoned
          : counts[value];
    const label = t(`activity.reading.history.outcome.${value}`);
    return { value, label: count === null ? label : `${label} · ${String(count)}` };
  }),
);

const number = computed(() => new Intl.NumberFormat(locale.value));
const rating = computed(
  () => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1, minimumFractionDigits: 0 }),
);
const tiles = computed(() => {
  const s = summary.value;
  if (s === undefined) return [];
  return [
    {
      key: 'reads',
      value: s.reads,
      detail:
        s.goal !== null
          ? t('activity.reading.history.summary.goal', {
              reached: s.goal.reached,
              target: s.goal.target,
            })
          : s.rereads > 0
            ? t('activity.reading.history.summary.rereads', { count: s.rereads })
            : undefined,
    },
    { key: 'time', value: durationLabel(s.seconds) },
    { key: 'pages', value: number.value.format(s.pages) },
    {
      key: 'rating',
      value: s.averageRating === null ? '—' : rating.value.format(s.averageRating),
    },
  ];
});

const monthFormat = computed(
  () => new Intl.DateTimeFormat(locale.value, { month: 'long', year: 'numeric', timeZone: 'UTC' }),
);
const monthLabel = (month: string) =>
  month === 'undated'
    ? t('activity.reading.history.undated')
    : monthFormat.value.format(new Date(`${month}-15T12:00:00Z`));

const dayFormat = computed(
  () =>
    new Intl.DateTimeFormat(locale.value, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }),
);
const dayLabel = (day: string) => dayFormat.value.format(new Date(`${day.slice(0, 10)}T12:00:00Z`));

function dates(item: BookorbitHistoryItem): string | null {
  if (item.startedOn !== null && item.endedOn !== null) {
    return t('activity.reading.history.dates', {
      start: dayLabel(item.startedOn),
      end: dayLabel(item.endedOn),
    });
  }
  const day = item.endedOn ?? item.startedOn;
  return day === null ? null : dayLabel(day);
}
</script>

<template>
  <section data-test="activity-reading-history">
    <div class="stats-head">
      <h3 class="stats-head__title">{{ t('activity.reading.history.title') }}</h3>
      <div class="stats-head__filters">
        <v-filter-select
          v-model="year"
          :items="years"
          :aria-label="t('activity.reading.history.year')"
          density="compact"
          variant="outlined"
          hide-details
          class="stats-head__user"
          data-test="reading-history-year"
        />
      </div>
    </div>
    <v-alert
      v-if="summaryQuery.isError.value || query.isError.value"
      type="error"
      variant="tonal"
      density="compact"
      class="mb-3"
      data-test="reading-history-error"
      >{{ t('activity.reading.error') }}</v-alert
    >
    <div
      v-if="tiles.length > 0"
      class="activity-tiles activity-tiles--four mb-4"
      data-test="reading-history-summary"
    >
      <StatTile
        v-for="tile in tiles"
        :key="tile.key"
        :value="tile.value"
        :detail="tile.detail"
        :label="t(`activity.reading.history.summary.${tile.key}`)"
        :data-tile="tile.key"
        dense
        wrap
      />
    </div>
    <div class="reading-history__filter mb-3">
      <SegmentedControl
        v-model="outcome"
        :options="outcomes"
        :aria-label="t('activity.reading.history.outcome.label')"
        data-test="reading-history-outcome"
      />
    </div>
    <div class="activity-card">
      <v-progress-linear v-if="query.isPending.value" indeterminate color="service" />
      <p
        v-else-if="items.length === 0 && !query.isError.value"
        class="text-center text-muted pa-6 ma-0"
        data-test="reading-history-empty"
      >
        {{ t('activity.reading.history.empty') }}
      </p>
      <section
        v-for="group in groups"
        :key="group.month"
        class="reading-history__month"
        :data-month="group.month"
        data-test="reading-history-month"
      >
        <h4 class="reading-history__month-title text-title-small">
          <span>{{ monthLabel(group.month) }}</span>
          <span class="text-body-small text-muted">{{
            t('activity.reading.history.reads', { count: group.reads })
          }}</span>
        </h4>
        <MediaListItem
          v-for="item in group.items"
          :key="item.id"
          :title="item.title"
          :image="myBookorbitCover(item.bookId, item.hasCover, item.coverVersion)"
          :passive="!canOpen || item.bookId === null"
          :data-outcome="item.outcome"
          data-test="reading-history-item"
          @open="item.bookId !== null && emit('open', item.bookId)"
        >
          <template v-if="!item.hasCover" #thumb>
            <div class="d-flex align-center justify-center fill-height">
              <v-icon :icon="msMenuBook" size="20" />
            </div>
          </template>
          <template #meta>
            <span v-if="item.authors.length > 0">{{ item.authors.join(', ') }}</span>
            <span v-if="dates(item)" class="num">{{ dates(item) }}</span>
          </template>
          <template #chips>
            <StatusChip
              :label="t(`activity.reading.history.result.${item.outcome}`)"
              :color="OUTCOME_COLORS[item.outcome]"
            />
            <StatusChip
              v-if="item.readNumber !== null && item.readNumber > 1"
              :label="t('activity.reading.history.reread', { count: item.readNumber })"
              data-test="reading-history-reread"
            />
          </template>
          <MetaLine
            v-if="
              item.progress !== null ||
              item.seconds > 0 ||
              item.sessions > 0 ||
              item.rating !== null
            "
          >
            <span v-if="item.progress !== null" class="num">{{
              `${String(Math.round(item.progress))} %`
            }}</span>
            <span v-if="item.seconds > 0" class="num">{{ durationLabel(item.seconds) }}</span>
            <span v-if="item.sessions > 0">{{
              t('activity.reading.history.sessions', { count: item.sessions })
            }}</span>
            <span
              v-if="item.rating !== null"
              class="num d-inline-flex align-center ga-1"
              :aria-label="
                t('activity.reading.history.rating', { rating: rating.format(item.rating) })
              "
            >
              <v-icon :icon="msStarFill" size="12" color="warning" aria-hidden="true" />{{
                rating.format(item.rating)
              }}
            </span>
          </MetaLine>
        </MediaListItem>
      </section>
      <div v-if="query.hasNextPage.value" class="pa-3">
        <v-btn
          variant="tonal"
          block
          :loading="query.isFetchingNextPage.value"
          data-test="reading-history-more"
          @click="query.fetchNextPage()"
          >{{ t('media_server.history.load_more') }}</v-btn
        >
      </div>
    </div>
  </section>
</template>

<style scoped>
.reading-history__filter {
  overflow-x: auto;
}
.reading-history__month + .reading-history__month {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.reading-history__month-title {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 0;
  padding: 12px 16px 4px;
}
/* Mois en tête de ligne : « Décembre 2026 » (Intl le donne en minuscule en français). */
.reading-history__month-title > span:first-child {
  display: inline-block;
}
.reading-history__month-title > span:first-child::first-letter {
  text-transform: uppercase;
}
</style>
