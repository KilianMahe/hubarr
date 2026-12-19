<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Moment présent des onglets « Mon BookOrbit » (#527) et « Mon
// Audiobookshelf » (#619) : six tuiles (aujourd'hui, 7 derniers jours et
// tendance, série de jours et record, jours sur un an, livres terminés et en
// cours, avancement moyen) puis lecture ou écoute par jour sur 30 jours.
import type { Chart } from '@hubarr/shared';
import StatTile from '../../components/ds/StatTile.vue';
import ChartCard from './ChartCard.vue';
import type { ReadingTile } from './reading-view';

defineProps<{
  tiles: ReadingTile[];
  daily: Chart | undefined;
  dailyTitle: string;
  loading: boolean;
  emptyText: string;
  tipValue: (value: number) => string;
}>();
</script>

<template>
  <div class="activity-tiles mb-4" data-test="activity-reading-tiles">
    <StatTile
      v-for="tile in tiles"
      :key="tile.key"
      :value="tile.value"
      :detail="tile.detail"
      :label="tile.label"
      :data-tile="tile.key"
      dense
      wrap
    />
  </div>
  <ChartCard
    :title="dailyTitle"
    :chart="daily"
    :loading="loading"
    :empty-text="emptyText"
    :tip-value="tipValue"
    class="mb-4"
    data-test="activity-reading-daily"
  />
</template>
