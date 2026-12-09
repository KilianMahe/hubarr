<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Historique d'un film (fiche) en frise (plan des écarts C2) : point coloré
// par type d'évènement, date relative, qualité, indexeur et client en chiffres tabulaires,
// release ou chemin importé.
import type { MovieHistoryItem } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import HistoryFrise, { type FriseEntry } from '../../components/ds/HistoryFrise.vue';
import { historyEventKey, historyTone } from './movie-detail';

const props = defineProps<{ items: MovieHistoryItem[] }>();
const { t } = useI18n();

const entries = computed<FriseEntry[]>(() =>
  props.items.map((item) => {
    const key = historyEventKey(item.eventType);
    return {
      key: item.id,
      title: key === null ? item.eventType : t(key),
      color: historyTone(item.eventType),
      date: item.date,
      details: [item.quality, item.indexer, item.downloadClient],
      source: item.releaseTitle ?? item.importedPath ?? item.sourceTitle,
    };
  }),
);
</script>

<template>
  <HistoryFrise :entries="entries" test-id="movie-history-item" />
</template>
