<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet « Mon BookOrbit » de la page Activité (#527) : statistiques de
// lecture et d'écoute du compte, lues avec sa clé BookOrbit personnelle
// (bibliothèques de la clé). D'abord le moment présent : six tuiles
// (aujourd'hui, 7 derniers jours et tendance, série de jours et record, jours
// lus sur un an, livres terminés et en cours, avancement moyen) et la lecture
// par jour des 30 derniers jours. Puis une période au choix (#578 : les 12
// derniers mois ou une année de lecture) : bilan (temps et tendance, livres
// terminés et objectif, jours lus, record), carte de chaleur, rythme
// (jour × heure), genres, abandons et durée des sessions. Ses livres (#579) :
// en cours et suite des séries sous le moment présent, historique et son
// bilan en fin d'onglet ; un livre ouvre sa fiche BookOrbit quand le compte
// peut lire le service. Sans aucune lecture : un état vide. Moment présent,
// période et leur mise en forme sont partagés avec « Mon Audiobookshelf »
// (#619 : `ReadingNowSection`, `ReadingPeriodSection`, `reading-view.ts`).
import { BOOKORBIT_ROLLING_PERIOD, type BookorbitPeriodKey } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useSessionStore } from '../../app/stores/session';
import { bookorbitBookRoute } from '../bookorbit/library';
import ReadingHistory from './ReadingHistory.vue';
import ReadingNightstand from './ReadingNightstand.vue';
import ReadingNowSection from './ReadingNowSection.vue';
import ReadingPeriodSection from './ReadingPeriodSection.vue';
import ReadingStops from './ReadingStops.vue';
import ReadingUpNext from './ReadingUpNext.vue';
import { usePeriodStats, useReadingStats } from './reading-stats';
import { useReadingView } from './reading-view';

const { t } = useI18n();
const router = useRouter();
const session = useSessionStore();
/** Fiche d'un livre : pages BookOrbit de la famille Livres, droit de lecture du service. */
const canOpen = computed(() => session.can('bookorbit', null, 'read'));
const openBook = (id: number) => void router.push(bookorbitBookRoute(id));
const query = useReadingStats();
const data = computed(() => query.data.value);
const period = ref<BookorbitPeriodKey>(BOOKORBIT_ROLLING_PERIOD);
const periodQuery = usePeriodStats(period);
const stats = computed(() => periodQuery.data.value);
const view = useReadingView({ now: data, stats, period, medium: 'reading' });
const { empty } = view;
</script>

<template>
  <section data-test="activity-reading">
    <div class="stats-head">
      <h2 class="stats-head__title">{{ t('activity.nav.mine_bookorbit') }}</h2>
      <span class="text-body-small text-muted">{{ t('activity.reading.scope') }}</span>
    </div>
    <v-progress-linear
      v-if="query.isFetching.value || periodQuery.isFetching.value"
      indeterminate
      color="primary"
      class="mb-2"
    />
    <v-alert
      v-if="query.isError.value"
      type="error"
      variant="tonal"
      density="compact"
      class="mb-3"
      data-test="activity-reading-error"
      >{{ t('activity.reading.error') }}</v-alert
    >
    <template v-else-if="empty">
      <p class="text-center text-muted py-8" data-test="activity-reading-empty">
        {{ t('activity.reading.empty') }}
      </p>
    </template>
    <template v-else>
      <ReadingNowSection
        :tiles="view.tiles.value"
        :daily="view.daily.value"
        :daily-title="view.dailyTitle.value"
        :loading="query.isPending.value"
        :empty-text="t('activity.reading.empty')"
        :tip-value="view.minutes"
      />
      <ReadingNightstand :can-open="canOpen" class="mb-4" @open="openBook" />
      <ReadingUpNext :can-open="canOpen" class="mb-2" @open="openBook" />
      <ReadingPeriodSection
        v-model="period"
        :stats="stats"
        :periods="view.periods.value"
        :period-title="view.periodTitle.value"
        :summary-tiles="view.summaryTiles.value"
        :heatmap-label="view.heatmapLabel.value"
        :pending="periodQuery.isPending.value"
        :error="periodQuery.isError.value"
        :error-text="t('activity.reading.error')"
        medium="reading"
      >
        <template #extra>
          <v-card
            v-if="stats"
            variant="flat"
            border
            class="h-100"
            data-test="activity-reading-stops"
          >
            <v-card-title class="text-title-small">{{
              t('activity.reading.stops.title')
            }}</v-card-title>
            <v-card-text><ReadingStops :stops="stats.stops" /></v-card-text>
          </v-card>
        </template>
      </ReadingPeriodSection>
      <ReadingHistory :can-open="canOpen" class="mt-6" @open="openBook" />
    </template>
  </section>
</template>
