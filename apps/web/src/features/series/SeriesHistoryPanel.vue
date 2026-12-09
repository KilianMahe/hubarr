<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Historique d'une série ou d'une saison dans la fiche (`btn-serie-history`,
// `btn-season-history`), en frise (plan des écarts C2) : épisode et action,
// date relative, qualité et indexeur en chiffres tabulaires, release ; 100 évènements pour la
// série, 50 pour une saison (comme l'original).
import type { SeriesHistoryItem } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import HistoryFrise, { type FriseEntry } from '../../components/ds/HistoryFrise.vue';
import { episodeCode } from './library';
import { historyEventColor, historyEventLabel } from './series-detail';

const props = defineProps<{
  items: SeriesHistoryItem[] | undefined;
  season?: number | null;
  /** Nombre d'évènements montrés (résumé de l'aperçu). */
  limit?: number;
}>();
const { t } = useI18n();

const rows = computed(() => {
  const all = props.items ?? [];
  const scoped =
    props.season === undefined || props.season === null
      ? all.slice(0, 100)
      : all.filter((item) => item.episode?.seasonNumber === props.season).slice(0, 50);
  return props.limit === undefined ? scoped : scoped.slice(0, props.limit);
});
const entries = computed<FriseEntry[]>(() =>
  rows.value.map((item) => ({
    key: item.id,
    title: [
      item.episode ? episodeCode(item.episode.seasonNumber, item.episode.episodeNumber) : null,
      historyEventLabel(t, item.eventType),
    ]
      .filter((part) => part !== null)
      .join(' · '),
    color: historyEventColor(item.eventType),
    date: item.date,
    details: [item.quality, item.indexer],
    source: item.releaseTitle ?? item.importedPath ?? item.sourceTitle,
  })),
);
const emptyText = computed(() =>
  props.season === undefined || props.season === null
    ? t('media.series.detail.no_history')
    : t('media.series.detail.no_history_for_season_tpl', { n: props.season }),
);
</script>

<template>
  <div data-test="series-history">
    <v-progress-linear v-if="items === undefined" indeterminate color="service" />
    <p v-else-if="rows.length === 0" class="text-body-small text-muted mb-0">{{ emptyText }}</p>
    <HistoryFrise v-else :entries="entries" test-id="series-history-item" />
  </div>
</template>
