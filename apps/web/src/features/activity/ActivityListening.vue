<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet « Mon Audiobookshelf » de la page Activité (#619) : statistiques
// d'écoute du compte, calculées par Hubarr sur ses sessions Audiobookshelf
// (clé personnelle, bibliothèques de livres audio de la clé). Même
// composition que « Mon BookOrbit » (`ReadingNowSection`,
// `ReadingPeriodSection`, `reading-view.ts`) avec le vocabulaire de l'écoute :
// six tuiles et écoute par jour sur 30 jours, écoutes en cours, puis une
// période au choix (12 derniers mois ou une année) : bilan, carte de chaleur,
// rythme, durée des sessions et genres ; enfin les livres terminés. Sans
// objectif, abandons ni suite des séries : Audiobookshelf ne permet pas de
// les calculer (choix consigné sur le ticket). Un livre ouvre sa fiche
// Audiobookshelf quand le compte peut lire le service. Sans aucune écoute :
// un état vide.
import { BOOKORBIT_ROLLING_PERIOD, type BookorbitPeriodKey } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useSessionStore } from '../../app/stores/session';
import { audiobookshelfBookRoute } from '../audiobookshelf/library';
import ListeningHistory from './ListeningHistory.vue';
import ListeningInProgress from './ListeningInProgress.vue';
import ReadingNowSection from './ReadingNowSection.vue';
import ReadingPeriodSection from './ReadingPeriodSection.vue';
import { useListeningPeriod, useListeningStats } from './listening-stats';
import { useReadingView } from './reading-view';

const { t } = useI18n();
const router = useRouter();
const session = useSessionStore();
/** Fiche d'un livre : pages Audiobookshelf de la famille Livres, droit de lecture du service. */
const canOpen = computed(() => session.can('audiobookshelf', null, 'read'));
const openBook = (id: string) => void router.push(audiobookshelfBookRoute(id));
const query = useListeningStats();
const data = computed(() => query.data.value);
const period = ref<BookorbitPeriodKey>(BOOKORBIT_ROLLING_PERIOD);
const periodQuery = useListeningPeriod(period);
const stats = computed(() => periodQuery.data.value);
const view = useReadingView({ now: data, stats, period, medium: 'listening' });
const { empty } = view;
</script>

<template>
  <section data-test="activity-listening">
    <div class="stats-head">
      <h2 class="stats-head__title">{{ t('activity.nav.mine_audiobookshelf') }}</h2>
      <span class="text-body-small text-muted">{{ t('activity.listening.scope') }}</span>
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
      data-test="activity-listening-error"
      >{{ t('activity.listening.error') }}</v-alert
    >
    <template v-else-if="empty">
      <p class="text-center text-muted py-8" data-test="activity-listening-empty">
        {{ t('activity.listening.empty') }}
      </p>
    </template>
    <template v-else>
      <ReadingNowSection
        :tiles="view.tiles.value"
        :daily="view.daily.value"
        :daily-title="view.dailyTitle.value"
        :loading="query.isPending.value"
        :empty-text="t('activity.listening.empty')"
        :tip-value="view.minutes"
      />
      <ListeningInProgress :can-open="canOpen" class="mb-2" @open="openBook" />
      <ReadingPeriodSection
        v-model="period"
        :stats="stats"
        :periods="view.periods.value"
        :period-title="view.periodTitle.value"
        :summary-tiles="view.summaryTiles.value"
        :heatmap-label="view.heatmapLabel.value"
        :pending="periodQuery.isPending.value"
        :error="periodQuery.isError.value"
        :error-text="t('activity.listening.error')"
        medium="listening"
      />
      <ListeningHistory :can-open="canOpen" class="mt-6" @open="openBook" />
    </template>
  </section>
</template>
