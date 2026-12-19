<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Livres terminés de « Mon Audiobookshelf » (#619), lus avec la clé
// personnelle du compte : rangés par mois de fin, le plus récent d'abord,
// 20 de plus à chaque « Afficher plus ». Chaque livre : couverture, auteur,
// jour de fin, durée du livre et temps d'écoute du compte. Une ligne ouvre la
// fiche du livre quand le compte peut lire Audiobookshelf. Audiobookshelf ne
// garde ni livres abandonnés, ni relectures, ni notes : pas de filtre ni de
// bilan comme pour BookOrbit.
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import MediaListItem from '../../components/ds/MediaListItem.vue';
import MetaLine from '../../components/ds/MetaLine.vue';
import { msHeadphones } from '../../components/symbols';
import { durationLabel } from './activity-api';
import {
  FINISHED_PAGE,
  finishedByMonth,
  myAudiobookshelfCover,
  useListeningHistory,
} from './listening-stats';

defineProps<{ canOpen: boolean }>();
const emit = defineEmits<{ open: [id: string] }>();
const { t, locale } = useI18n();
const query = useListeningHistory();
const shown = ref(FINISHED_PAGE);
const books = computed(() => query.data.value?.books ?? []);
const groups = computed(() => finishedByMonth(books.value.slice(0, shown.value)));
/** Livres de chaque mois, chargés ou non (compte à droite du mois). */
const monthTotals = computed(
  () => new Map(finishedByMonth(books.value).map((group) => [group.month, group.books.length])),
);

const monthFormat = computed(
  () => new Intl.DateTimeFormat(locale.value, { month: 'long', year: 'numeric', timeZone: 'UTC' }),
);
const monthLabel = (month: string) => monthFormat.value.format(new Date(`${month}-15T12:00:00Z`));
const dayFormat = computed(
  () => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', year: 'numeric' }),
);
</script>

<template>
  <section data-test="activity-listening-history">
    <div class="stats-head">
      <h3 class="stats-head__title">{{ t('activity.listening.history.title') }}</h3>
      <span v-if="query.data.value" class="text-body-small text-muted num">{{ books.length }}</span>
    </div>
    <div class="activity-card">
      <v-progress-linear v-if="query.isPending.value" indeterminate color="service" />
      <v-alert
        v-else-if="query.isError.value"
        type="error"
        variant="tonal"
        density="compact"
        class="ma-4"
        data-test="listening-history-error"
        >{{ t('activity.listening.error') }}</v-alert
      >
      <p
        v-else-if="books.length === 0"
        class="text-center text-muted pa-6 ma-0"
        data-test="listening-history-empty"
      >
        {{ t('activity.listening.history.empty') }}
      </p>
      <section
        v-for="group in groups"
        :key="group.month"
        class="activity-month"
        :data-month="group.month"
        data-test="listening-history-month"
      >
        <h4 class="activity-month__title text-title-small">
          <span>{{ monthLabel(group.month) }}</span>
          <span class="text-body-small text-muted">{{
            t('activity.listening.history.books', {
              count: monthTotals.get(group.month) ?? group.books.length,
            })
          }}</span>
        </h4>
        <MediaListItem
          v-for="book in group.books"
          :key="book.id"
          :title="book.title"
          :image="myAudiobookshelfCover(book)"
          square
          :passive="!canOpen"
          :data-book="book.id"
          data-test="listening-history-book"
          @open="emit('open', book.id)"
        >
          <template v-if="!book.hasCover" #thumb>
            <div class="d-flex align-center justify-center fill-height">
              <v-icon :icon="msHeadphones" size="20" />
            </div>
          </template>
          <template #meta>
            <span v-if="book.author">{{ book.author }}</span>
            <span class="num">{{ dayFormat.format(new Date(book.finishedAt)) }}</span>
          </template>
          <MetaLine>
            <span v-if="book.durationSeconds > 0" class="num">{{
              t('activity.listening.history.duration', {
                duration: durationLabel(Math.round(book.durationSeconds)),
              })
            }}</span>
            <span v-if="book.listenedSeconds > 0" class="num">{{
              t('activity.listening.history.listened', {
                duration: durationLabel(book.listenedSeconds),
              })
            }}</span>
          </MetaLine>
        </MediaListItem>
      </section>
      <div v-if="books.length > shown" class="pa-3">
        <v-btn
          variant="tonal"
          block
          data-test="listening-history-more"
          @click="shown += FINISHED_PAGE"
          >{{ t('activity.listening.history.more') }}</v-btn
        >
      </div>
    </div>
  </section>
</template>
