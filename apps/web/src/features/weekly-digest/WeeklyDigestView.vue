<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Résumé de la semaine (lot 39, pas de maquette) : en tête, la période et les
// chiffres des ajouts (tuiles) ; puis une rangée d'affiches par section
// (films, séries avec leurs épisodes, albums, livres), sur le modèle des
// rangées de l'accueil ; enfin les plus regardés (temps de visionnage,
// lectures, classements des films et des séries) de la source retenue par le
// serveur. Une section n'apparaît que si le compte peut lire son service.
import type { WeeklyDigestItem, WeeklyDigestSection } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useFormat } from '../../app/format';
import { openQuickLook } from '../../app/overlays';
import { serviceLabel } from '../../app/services';
import PageHeader from '../../components/ds/PageHeader.vue';
import StatTile from '../../components/ds/StatTile.vue';
import { msAlbum, msMenuBook } from '../../components/symbols';
import { durationLabel } from '../activity/activity-api';
import WatchRankCard from '../activity/WatchRankCard.vue';
import PosterTile from '../dashboard/cards/PosterTile.vue';
import MediaRow from '../discover/MediaRow.vue';
import {
  WEEKLY_DIGEST_KEY,
  digestTarget,
  visibleSections,
  weeklyDigestApi,
} from './weekly-digest-api';

const { t } = useI18n();
const router = useRouter();
const format = useFormat();

const query = useQuery({
  queryKey: WEEKLY_DIGEST_KEY,
  queryFn: ({ signal }) => weeklyDigestApi(signal),
  staleTime: 5 * 60_000,
});
const digest = computed(() => query.data.value);
const sections = computed(() => (digest.value ? visibleSections(digest.value) : []));
const watched = computed(() => digest.value?.watched ?? null);
const period = computed(() =>
  digest.value
    ? t('weekly_digest.period', {
        from: format.date(digest.value.from),
        to: format.date(digest.value.to),
      })
    : null,
);
const empty = computed(
  () => digest.value !== undefined && sections.value.length === 0 && watched.value === null,
);

const SECTION_ICONS: Partial<Record<WeeklyDigestSection, string>> = {
  albums: msAlbum,
  books: msMenuBook,
};

function subtitle(section: WeeklyDigestSection, item: WeeklyDigestItem): string {
  if (section === 'episodes') return t('weekly_digest.episode_count', { count: item.count });
  return item.subtitle ?? '';
}

function open(section: WeeklyDigestSection, item: WeeklyDigestItem): void {
  const target = digestTarget(section, item);
  if (target.kind === 'quick-look') openQuickLook(target.ref);
  else void router.push(target.to);
}
</script>

<template>
  <v-container fluid class="weekly-digest hb-page" data-test="weekly-digest-view">
    <PageHeader :title="t('weekly_digest.title')" :subtitle="period" />

    <v-progress-linear v-if="query.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="query.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <p v-else-if="empty" class="text-body-medium text-muted" data-test="weekly-digest-empty">
      {{ t('weekly_digest.no_source') }}
    </p>
    <template v-else-if="digest">
      <div
        v-if="sections.length > 0"
        class="weekly-digest__tiles mb-6"
        data-test="weekly-digest-totals"
      >
        <StatTile
          v-for="section in sections"
          :key="section"
          :label="t(`weekly_digest.totals.${section}`)"
          :value="digest.additions[section].total"
          :data-tile="section"
          dense
        />
      </div>

      <section
        v-for="section in sections"
        :key="section"
        :data-test="`weekly-digest-${section}`"
        class="weekly-digest__section"
      >
        <v-alert
          v-if="digest.additions[section].failed.length > 0"
          type="warning"
          variant="tonal"
          density="compact"
          class="mb-2"
          data-test="weekly-digest-failed"
          >{{
            t('weekly_digest.failed', {
              names: digest.additions[section].failed.join(', '),
            })
          }}</v-alert
        >
        <MediaRow
          v-if="digest.additions[section].items.length > 0"
          :title="t(`weekly_digest.sections.${section}`)"
        >
          <PosterTile
            v-for="item in digest.additions[section].items"
            :key="`${item.slug ?? ''}-${item.id}`"
            :title="item.title"
            :subtitle="subtitle(section, item)"
            :poster="item.poster"
            :tv="section === 'episodes'"
            :icon="SECTION_ICONS[section]"
            data-test="weekly-digest-item"
            @open="open(section, item)"
          />
        </MediaRow>
        <template v-else>
          <h2 class="hb-section-title mb-1">{{ t(`weekly_digest.sections.${section}`) }}</h2>
          <p class="text-body-medium text-muted mb-6">
            {{ t('weekly_digest.section_empty') }}
          </p>
        </template>
      </section>

      <section v-if="watched" data-test="weekly-digest-watched" :data-source="watched.source">
        <h2 class="hb-section-title mb-1">{{ t('weekly_digest.watched.title') }}</h2>
        <p class="text-body-small text-muted mb-3">
          {{ t('weekly_digest.watched.source', { service: serviceLabel(watched.source) }) }}
        </p>
        <v-alert
          v-if="!watched.summary.available"
          type="warning"
          variant="tonal"
          density="compact"
          data-test="weekly-digest-watched-unavailable"
          >{{ t('watch_summary.unavailable') }}</v-alert
        >
        <template v-else>
          <div class="weekly-digest__tiles mb-4">
            <StatTile
              :label="t('watch_summary.tiles.watch_time')"
              :value="durationLabel(Math.round(watched.summary.totals.watchTimeMs / 1000))"
              dense
            />
            <StatTile
              :label="t('watch_summary.tiles.plays')"
              :value="watched.summary.totals.plays"
              dense
            />
          </div>
          <div class="weekly-digest__ranks">
            <WatchRankCard
              :title="t('watch_summary.top.movies')"
              :items="watched.summary.topMovies"
              data-test="weekly-digest-top-movies"
            />
            <WatchRankCard
              :title="t('watch_summary.top.shows')"
              :items="watched.summary.topShows"
              data-test="weekly-digest-top-shows"
            />
          </div>
        </template>
      </section>
    </template>
  </v-container>
</template>

<style scoped>
/* Tuiles des chiffres (design/cinema/DESIGN.md §4 bis, tuiles de l'Accueil) :
   2 colonnes sur mobile, rangée sur PC. */
.weekly-digest__tiles {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.weekly-digest__ranks {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}
@media (min-width: 960px) {
  .weekly-digest__tiles {
    grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
    gap: 16px;
  }
  .weekly-digest__ranks {
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    gap: 16px;
  }
}
</style>
