<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Sous-titres manquants (ticket #379) : la lecture de l'accueil de Bazarr
// (`/api/bazarr`, même clé de requête que la page, aucun appel de plus).
// Case compacte (une rangée sur PC, S sur mobile, `useWidgetSize`) : films et
// épisodes recherchés en grand, flèche vers Bazarr. M sur mobile : tuiles des
// deux compteurs. Case plus grande : tuiles, puis les titres les plus
// manquants avec leurs langues et la recherche automatique (droit d'écriture
// sur Bazarr), autant que la case en contient (`v-fit`).
// Index de Bazarr en préchauffage : message d'attente, relu toutes les 5 s.
import type { BazarrMissingItem } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useServiceAccess } from '../../../app/access';
import { vFit } from '../../../app/fit';
import { useNotifyStore } from '../../../app/stores/notify';
import StatTile from '../../../components/ds/StatTile.vue';
import { msSearch, msSubtitles } from '../../../components/symbols';
import { bazarrApi, bazarrKeys } from '../../bazarr/bazarr-api';
import { posterUrl } from '../../movies/movie-display';
import { isCompact, isOneRow, useWidgetSize } from '../widget-size';
import DashCard from './DashCard.vue';

const { t, locale } = useI18n();
const notify = useNotifyStore();
const query = useQuery({
  queryKey: bazarrKeys.overview,
  queryFn: ({ signal }) => bazarrApi.overview(signal),
  staleTime: 60_000,
  // Préchauffage de l'index : relu jusqu'à ce qu'il soit prêt.
  refetchInterval: (q) => (q.state.data?.state === 'warming' ? 5_000 : false),
  retry: false,
});
const data = computed(() => query.data.value);
const warming = computed(() => data.value?.state === 'warming');
const empty = computed(
  () =>
    data.value !== undefined &&
    !warming.value &&
    data.value.counts.movies === 0 &&
    data.value.counts.episodes === 0,
);

const size = useWidgetSize();
const compact = computed(() => isCompact(size.value));
/** M sur mobile : tuiles seules. */
const oneRow = computed(() => isOneRow(size.value) && !compact.value);

const { canWrite } = useServiceAccess('bazarr');
const count = (value: number) => new Intl.NumberFormat(locale.value).format(value);

/** Sous-titres (film) ou épisodes (série) manquants, puis les langues. */
function detail(item: BazarrMissingItem): string {
  const missing =
    item.kind === 'movie'
      ? t('bazarr.badge.missing_count', { count: item.missingCount })
      : t('bazarr.badge.missing_episodes', { count: item.missingCount });
  if (item.missingLangs.length === 0) return missing;
  return `${missing} · ${item.missingLangs.map((lang) => lang.toUpperCase()).join(', ')}`;
}

const running = ref<string | null>(null);
async function auto(item: BazarrMissingItem): Promise<void> {
  running.value = `${item.kind}-${item.id}`;
  try {
    await bazarrApi.auto(item.kind, item.id);
    notify.success('bazarr.auto.started');
  } catch {
    notify.error('bazarr.modal.error');
  } finally {
    running.value = null;
  }
}
</script>

<template>
  <DashCard
    :title="t('dashboard.subtitles.title')"
    :icon="msSubtitles"
    :to="{ name: 'bazarr' }"
    :link-label="t('dashboard.subtitles.cta')"
    :loading="query.isPending.value"
    data-test="card-subtitles"
  >
    <p v-if="query.isError.value" class="dash-card__empty text-body-medium text-muted">
      {{ t('dashboard.subtitles.unavailable') }}
    </p>
    <p
      v-else-if="warming"
      class="dash-card__empty text-body-medium text-muted"
      data-test="subtitles-warming"
    >
      {{ t('dashboard.subtitles.warming') }}
    </p>
    <p
      v-else-if="empty"
      class="dash-card__empty text-body-medium text-muted"
      data-test="subtitles-empty"
    >
      {{ t('bazarr.landing.empty') }}
    </p>
    <!-- Côte à côte ; libellé court sur une case étroite (S sur mobile). -->
    <div v-else-if="data && compact" class="subtitles__figures" data-test="subtitles-figures">
      <p v-for="key in ['movies', 'episodes'] as const" :key="key" class="ma-0" :data-count="key">
        <span class="d-block hb-figure subtitles__figure">{{ count(data.counts[key]) }}</span>
        <span class="subtitles__caption subtitles__caption--long">{{
          t(`dashboard.subtitles.${key}`, { count: data.counts[key] })
        }}</span>
        <span class="subtitles__caption subtitles__caption--short">{{
          t(`dashboard.subtitles.${key}_short`, { count: data.counts[key] })
        }}</span>
      </p>
    </div>
    <template v-else-if="data">
      <div
        class="subtitles__tiles"
        :class="{ 'subtitles__tiles--bottom': oneRow }"
        data-test="subtitles-tiles"
      >
        <StatTile
          :label="t('bazarr.stat.movies_wanted')"
          :value="count(data.counts.movies)"
          color="primary"
          data-tile="movies"
          dense
        />
        <StatTile
          :label="t('bazarr.stat.episodes_wanted')"
          :value="count(data.counts.episodes)"
          color="info"
          data-tile="episodes"
          dense
        />
      </div>
      <ul
        v-if="!oneRow && data.mostMissing.length > 0"
        v-fit.floor
        class="subtitles__list"
        :aria-label="t('bazarr.landing.most_missing_title')"
      >
        <li
          v-for="item in data.mostMissing"
          :key="`${item.kind}-${item.id}`"
          class="subtitles__item"
          data-test="subtitles-item"
        >
          <span class="subtitles__poster">
            <img
              v-if="item.poster"
              :src="posterUrl(item.poster, 'w92') ?? undefined"
              alt=""
              loading="lazy"
            />
          </span>
          <span class="subtitles__body">
            <router-link
              v-if="item.kind === 'series'"
              :to="{ name: 'bazarr-series-detail', params: { seriesId: item.id } }"
              class="subtitles__link d-block text-body-medium font-weight-medium text-truncate"
              >{{ item.title }}</router-link
            >
            <span v-else class="d-block text-body-medium font-weight-medium text-truncate">{{
              item.title
            }}</span>
            <span
              class="d-block text-body-small text-muted text-truncate"
              data-test="subtitles-langs"
              >{{ detail(item) }}</span
            >
          </span>
          <v-btn
            v-if="canWrite"
            :icon="msSearch"
            size="small"
            variant="text"
            :loading="running === `${item.kind}-${item.id}`"
            :aria-label="t('dashboard.subtitles.auto_label', { title: item.title })"
            :title="t('bazarr.auto.button')"
            data-test="subtitles-auto"
            @click="auto(item)"
          />
        </li>
      </ul>
    </template>
  </DashCard>
</template>

<style scoped>
.subtitles__figures {
  display: flex;
  align-items: flex-end;
  gap: 20px;
  margin-top: auto;
  container-type: inline-size;
}
.subtitles__figures > p {
  min-width: 0;
}
.subtitles__figure {
  font-size: 32px;
}
.subtitles__caption {
  display: block;
  overflow: hidden;
  color: rgb(var(--v-theme-muted));
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.subtitles__caption--short {
  display: none;
}
@container (max-width: 359px) {
  .subtitles__figure {
    font-size: 28px;
  }
  .subtitles__caption--long {
    display: none;
  }
  .subtitles__caption--short {
    display: block;
  }
}
.subtitles__tiles {
  display: grid;
  flex: none;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
/* M sur mobile : tuiles posées en bas de la case. */
.subtitles__tiles--bottom {
  margin-top: auto;
}
.subtitles__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 14px 0 0;
  padding: 0;
  list-style: none;
}
.subtitles__item {
  display: flex;
  align-items: center;
  gap: 10px;
}
.subtitles__poster {
  flex: none;
  width: 28px;
  height: 42px;
  overflow: hidden;
  border-radius: 6px;
  background: rgb(var(--v-theme-track));
}
.subtitles__poster img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.subtitles__body {
  flex: 1 1 auto;
  min-width: 0;
}
.subtitles__link {
  color: inherit;
  text-decoration: none;
}
.subtitles__link:hover,
.subtitles__link:focus-visible {
  text-decoration: underline;
}
</style>
