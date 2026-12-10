<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Corps de la fiche TMDB : en-tête (fond, affiche, titre, badges), actions
// (watchlist, ajout ou ouverture dans la bibliothèque, demande Seerr,
// bande-annonce, IMDb),
// synopsis, épisodes, distribution, équipe, saisons, critiques, infos
// rapides, plateformes, collection, titres alternatifs, galerie, similaires.
//
// Écart : la bande-annonce s'ouvre sur YouTube au lieu d'être
// intégrée (la CSP de Hubarr n'autorise aucun cadre tiers).
//
// Cinéma (design/cinema/DESIGN.md §4 bis, modèle fiche film `PC-Fiche-Film`) :
// bandeau sombre avec badge d'état, titre en Sora et méta en ligne ; action
// principale en pilule `primary`, secondaires en contour ; sections en
// cartes de fiche (`DetailCard`), faits en liste `.hb-facts`, saisons et
// critiques en liste ; similaires en rangée d'affiches de Découvrir.
import type { TmdbCard, TmdbDetail } from '@hubarr/shared';
import {
  msAdd,
  msClose,
  msOpenInNew,
  msPlayArrowFill,
  msSend,
  msStar,
  msStarFill,
} from '../../components/symbols';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { openQuickAdd } from '../../app/overlays';
import { isConfigured } from '../../app/services';
import { useSessionStore } from '../../app/stores/session';
import DetailCard from '../../components/ds/DetailCard.vue';
import MetaLine from '../../components/ds/MetaLine.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import { libStatusColor } from './discover-api';
import MediaCard from './MediaCard.vue';
import MediaRow from './MediaRow.vue';
import SeerrRequestDialog from './SeerrRequestDialog.vue';
import { useWatchlist } from './useWatchlist';
import { mediaDetailLocation } from '../../app/media-links';

// `inlineAdd` : « Ajouter » est confié au parent (fenêtre d'ajout ouverte),
// au lieu de l'ajout rapide global.
const props = defineProps<{ d: TmdbDetail; inlineAdd?: boolean }>();
const emit = defineEmits<{ similar: [card: TmdbCard]; close: []; add: [detail: TmdbDetail] }>();
const { t, n } = useI18n();
const session = useSessionStore();
const watchlist = useWatchlist();

const inWatchlist = computed(() => watchlist.has(props.d.type, props.d.id));
const canAdd = computed(
  () =>
    !props.d.inLibrary && session.can(props.d.type === 'tv' ? 'sonarr' : 'radarr', null, 'write'),
);
/** Demande Seerr (lot 7) : niveau `request` sur Seerr, titre absent de la bibliothèque. */
const canRequest = computed(
  () =>
    !props.d.inLibrary &&
    isConfigured(session.services, 'seerr') &&
    session.can('seerr', null, 'request'),
);
const requestOpen = ref(false);
const statusKey = (status: string | null) =>
  status ? `decouverte.modal.tmdb_status.${status.toLowerCase().replace(/\s+/g, '_')}` : null;
const minutes = (value: number | null) =>
  value ? t('dashboard.quicklook.runtime', { min: value }) : null;
const money = (value: number | null) =>
  value ? n(value, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }) : null;
const libraryLocation = computed(() => {
  const value = props.d;
  if (!value.inLibrary || value.libSlug === null || value.libId === null) return null;
  return mediaDetailLocation(value.type === 'tv' ? 'sonarr' : 'radarr', value.libSlug, value.libId);
});
const quickInfo = computed(() => {
  const value = props.d;
  const status = statusKey(value.status);
  return [
    ['decouverte.modal.qi.release', value.release],
    value.type === 'movie'
      ? ['decouverte.modal.qi.runtime', minutes(value.runtime)]
      : ['decouverte.modal.qi.episode_runtime', minutes(value.episodeRuntime)],
    ['decouverte.modal.qi.status', status ? t(status) : null],
    ['decouverte.modal.qi.certification', value.certification],
    ['decouverte.modal.qi.orig_language', value.originalLanguage?.toUpperCase() ?? null],
    ['decouverte.modal.qi.budget', money(value.budget)],
    ['decouverte.modal.qi.box_office', money(value.revenue)],
    ['decouverte.modal.qi.votes', value.voteCount > 0 ? n(value.voteCount) : null],
  ].filter((row): row is [string, string] => typeof row[1] === 'string' && row[1] !== '');
});
const infoRows = computed(() => {
  const value = props.d;
  return [
    ['decouverte.modal.info_row.director', value.crew.directors.join(', ')],
    ['decouverte.modal.info_row.creators', value.creators.join(', ')],
    ['decouverte.modal.info_row.writers', value.crew.writers.slice(0, 4).join(', ')],
    ['decouverte.modal.info_row.composers', value.crew.composers.join(', ')],
    ['decouverte.modal.info_row.cinematography', value.crew.cinematographers.join(', ')],
    ['decouverte.modal.info_row.network', value.networks.map((x) => x.name).join(', ')],
    ['decouverte.modal.info_row.production', value.companies.map((x) => x.name).join(', ')],
    ['decouverte.modal.info_row.country', value.countries.join(', ')],
    ['decouverte.modal.info_row.languages', value.spokenLanguages.join(', ')],
    ['decouverte.modal.info_row.tags', value.keywords.join(', ')],
  ].filter((row): row is [string, string] => row[1] !== '');
});
const youtube = (key: string) => `https://www.youtube.com/watch?v=${encodeURIComponent(key)}`;
const sxe = (season: number, episode: number) =>
  `S${String(season).padStart(2, '0')}E${String(episode).padStart(2, '0')}`;

function star(): void {
  const value = props.d;
  watchlist.toggle({
    id: value.id,
    type: value.type,
    title: value.title,
    posterPath: value.posterPath,
    vote: value.vote,
    year: value.year,
  });
}
</script>

<template>
  <div>
    <v-img
      :src="d.backdrop ?? ''"
      height="240"
      cover
      gradient="to bottom, rgba(0,0,0,.15), rgba(0,0,0,.88)"
      class="align-end tmdb-hero"
    >
      <v-btn
        :icon="msClose"
        variant="text"
        color="white"
        class="detail-close"
        :aria-label="t('decouverte.action.close')"
        data-test="dialog-close"
        @click="emit('close')"
      />
      <div class="d-flex ga-4 pa-4 pa-md-5 align-end">
        <v-img
          v-if="d.poster"
          :src="d.poster"
          width="104"
          :aspect-ratio="2 / 3"
          cover
          class="tmdb-hero__poster flex-grow-0 d-none d-sm-block"
        />
        <div class="text-white tmdb-hero__text">
          <StatusChip
            v-if="d.inLibrary"
            overlay
            tinted
            :color="libStatusColor(d.libStatus)"
            :label="t(`decouverte.modal.status.${d.libStatus ?? 'downloaded'}`)"
            class="mb-2"
          />
          <h2 class="tmdb-hero__title">
            {{ d.title }} <span v-if="d.year" class="tmdb-hero__year num">({{ d.year }})</span>
          </h2>
          <div v-if="d.tagline" class="text-body-medium font-italic detail-soft">
            {{ d.tagline }}
          </div>
          <MetaLine :muted="false" class="tmdb-hero__meta detail-soft">
            <span>{{
              t(d.type === 'tv' ? 'decouverte.modal.type_series' : 'decouverte.modal.type_film')
            }}</span>
            <span v-if="d.vote" class="detail-rating num"
              ><v-icon :icon="msStarFill" size="14" />{{ d.vote }}</span
            >
            <span v-if="d.certification">{{ d.certification }}</span>
            <span v-if="d.genres.length">{{ d.genres.join(', ') }}</span>
          </MetaLine>
        </div>
      </div>
    </v-img>

    <div class="tmdb-body">
      <div class="tmdb-actions">
        <v-btn
          v-if="canAdd"
          :prepend-icon="msAdd"
          color="primary"
          data-test="detail-add"
          @click="inlineAdd ? emit('add', d) : openQuickAdd({ tmdb: { type: d.type, id: d.id } })"
          >{{
            t('decouverte.modal.add_to', { service: d.type === 'tv' ? 'Sonarr' : 'Radarr' })
          }}</v-btn
        >
        <v-btn
          v-if="canRequest"
          :prepend-icon="msSend"
          :color="canAdd ? undefined : 'primary'"
          :variant="canAdd ? 'outlined' : 'flat'"
          data-test="detail-request"
          @click="requestOpen = true"
          >{{ t('decouverte.request.action') }}</v-btn
        >
        <v-btn
          v-if="libraryLocation"
          :to="libraryLocation"
          color="primary"
          data-test="detail-library"
          >{{
            t('decouverte.modal.view_in', {
              section: t(
                d.type === 'tv' ? 'decouverte.modal.view_series' : 'decouverte.modal.view_movies',
              ),
            })
          }}</v-btn
        >
        <v-btn
          v-if="watchlist.editable.value"
          :prepend-icon="inWatchlist ? msStarFill : msStar"
          :color="inWatchlist ? 'warning' : undefined"
          variant="outlined"
          :aria-pressed="inWatchlist"
          data-test="detail-watchlist"
          @click="star"
          >{{
            t(inWatchlist ? 'decouverte.modal.in_watchlist' : 'decouverte.modal.watchlist')
          }}</v-btn
        >
        <v-btn
          v-if="d.trailer"
          :href="youtube(d.trailer.key)"
          target="_blank"
          rel="noopener"
          :prepend-icon="msPlayArrowFill"
          :append-icon="msOpenInNew"
          variant="outlined"
          >{{ t('decouverte.modal.trailer') }}</v-btn
        >
        <v-btn
          v-if="d.imdbId"
          :href="`https://www.imdb.com/title/${d.imdbId}/`"
          target="_blank"
          rel="noopener"
          variant="text"
          :append-icon="msOpenInNew"
          >IMDb</v-btn
        >
      </div>

      <div class="tmdb-grid">
        <div class="hb-stack">
          <DetailCard :title="t('decouverte.modal.synopsis')">
            <p class="detail-overview">{{ d.overview || '—' }}</p>
            <dl v-if="d.nextEpisode || d.lastEpisode" class="hb-facts pb-0">
              <template v-if="d.nextEpisode">
                <dt>{{ t('decouverte.modal.next_episode') }}</dt>
                <dd>
                  <MetaLine tag="span" :muted="false">
                    <span class="num">{{ sxe(d.nextEpisode.season, d.nextEpisode.episode) }}</span>
                    <span>{{ d.nextEpisode.name }}</span>
                    <span class="num">{{ d.nextEpisode.airDate }}</span>
                  </MetaLine>
                </dd>
              </template>
              <template v-if="d.lastEpisode">
                <dt>{{ t('decouverte.modal.last_episode') }}</dt>
                <dd>
                  <MetaLine tag="span" :muted="false">
                    <span class="num">{{ sxe(d.lastEpisode.season, d.lastEpisode.episode) }}</span>
                    <span>{{ d.lastEpisode.name }}</span>
                    <span class="num">{{ d.lastEpisode.airDate }}</span>
                  </MetaLine>
                </dd>
              </template>
            </dl>
          </DetailCard>

          <DetailCard v-if="d.cast.length" :title="t('decouverte.modal.cast')">
            <ul class="tmdb-cast">
              <li v-for="c in d.cast" :key="c.name" class="tmdb-cast__item">
                <v-avatar size="64" color="surface-alt">
                  <v-img v-if="c.profile" :src="c.profile" cover />
                  <span v-else aria-hidden="true">{{ c.name.charAt(0) }}</span>
                </v-avatar>
                <div class="tmdb-cast__name text-truncate">{{ c.name }}</div>
                <div class="tmdb-cast__role text-truncate">{{ c.character }}</div>
              </li>
            </ul>
          </DetailCard>

          <DetailCard v-if="infoRows.length" :title="t('decouverte.modal.info')">
            <dl class="hb-facts pb-0">
              <template v-for="[key, value] in infoRows" :key="key">
                <dt>{{ t(key) }}</dt>
                <dd>{{ value }}</dd>
              </template>
            </dl>
          </DetailCard>

          <DetailCard v-if="d.seasonsList.length" :title="t('decouverte.modal.seasons')">
            <ul class="hb-list-card hb-list-card--flush">
              <li v-for="s in d.seasonsList" :key="s.number" class="hb-list-card__row">
                <span class="hb-list-card__thumb hb-list-card__thumb--cover" aria-hidden="true">
                  <v-img v-if="s.poster" :src="s.poster" cover />
                </span>
                <div class="hb-list-card__main">
                  <div class="hb-list-card__title">
                    {{ s.name || t('decouverte.modal.season_label', { n: s.number }) }}
                  </div>
                  <MetaLine class="hb-list-card__meta">
                    <span class="num"
                      >{{ s.episodeCount }} {{ t('decouverte.modal.episode_short') }}</span
                    >
                    <span v-if="s.airDate" class="num">{{ s.airDate.slice(0, 4) }}</span>
                  </MetaLine>
                </div>
              </li>
            </ul>
          </DetailCard>

          <DetailCard v-if="d.reviews.length" :title="t('decouverte.modal.reviews')">
            <ul class="hb-list-card hb-list-card--flush">
              <li
                v-for="r in d.reviews"
                :key="r.author + (r.date ?? '')"
                class="hb-list-card__row hb-list-card__row--stacked"
              >
                <div class="hb-list-card__title">
                  {{ r.author
                  }}<span v-if="r.rating" class="text-muted num">· {{ r.rating }}/10</span>
                </div>
                <p class="text-body-small review-text">{{ r.content }}</p>
              </li>
            </ul>
          </DetailCard>
        </div>

        <div class="hb-stack">
          <DetailCard :title="t('decouverte.modal.quick_info')">
            <dl class="hb-facts pb-0">
              <template v-for="[key, value] in quickInfo" :key="key">
                <dt>{{ t(key) }}</dt>
                <dd class="num">{{ value }}</dd>
              </template>
            </dl>
          </DetailCard>

          <DetailCard
            v-if="d.providers"
            :title="`${t('decouverte.modal.available_on')} (${d.providers.country})`"
          >
            <template v-for="kind in ['flatrate', 'rent', 'buy'] as const" :key="kind">
              <div v-if="d.providers[kind].length" class="mb-3">
                <h4 class="hb-micro-label mb-1">
                  {{ t(`decouverte.modal.provider.${kind}`) }}
                </h4>
                <ul class="tmdb-providers">
                  <li v-for="p in d.providers[kind]" :key="p.name" class="tmdb-provider">
                    <v-avatar v-if="p.logo" size="20" rounded="sm"
                      ><v-img :src="p.logo" alt=""
                    /></v-avatar>
                    {{ p.name }}
                  </li>
                </ul>
              </div>
            </template>
          </DetailCard>

          <DetailCard v-if="d.collection" :title="t('decouverte.modal.part_of')">
            <div class="d-flex align-center ga-3">
              <span class="hb-list-card__thumb hb-list-card__thumb--cover" aria-hidden="true">
                <v-img v-if="d.collection.poster" :src="d.collection.poster" cover />
              </span>
              <span class="font-weight-bold">{{ d.collection.name }}</span>
            </div>
          </DetailCard>

          <DetailCard v-if="d.altTitles.length" :title="t('decouverte.modal.alt_titles')">
            <dl class="hb-facts pb-0">
              <template v-for="a in d.altTitles" :key="a.country + a.title">
                <dt>{{ a.country }}</dt>
                <dd>{{ a.title }}</dd>
              </template>
            </dl>
          </DetailCard>
        </div>
      </div>

      <section v-if="d.backdrops.length" class="mt-6">
        <h3 class="hb-section-title mb-3">{{ t('decouverte.modal.gallery') }}</h3>
        <div class="tmdb-gallery">
          <a
            v-for="img in d.backdrops"
            :key="img.thumb ?? ''"
            :href="img.full ?? undefined"
            target="_blank"
            rel="noopener"
            class="tmdb-gallery__item"
          >
            <v-img :src="img.thumb ?? ''" width="200" :aspect-ratio="16 / 9" cover />
          </a>
        </div>
      </section>

      <MediaRow
        v-if="d.similar.length"
        :title="t('decouverte.modal.similar')"
        posters
        class="hb-poster-cols--sheet mt-6"
      >
        <MediaCard
          v-for="card in d.similar"
          :key="`${card.type}-${card.id}`"
          :card="card"
          @open="emit('similar', $event)"
        />
      </MediaRow>
    </div>
    <SeerrRequestDialog
      v-if="canRequest"
      :id="d.id"
      v-model="requestOpen"
      :type="d.type"
      :title="d.title"
    />
  </div>
</template>

<style scoped>
.tmdb-hero__poster {
  border-radius: 16px;
}
.tmdb-hero__text {
  min-width: 0;
}
.tmdb-hero__title {
  margin: 0;
  font-family: var(--hb-font-heading);
  font-size: 26px;
  font-weight: 700;
  line-height: 1.2;
}
.tmdb-hero__year {
  font-size: 0.7em;
  font-weight: 500;
}
.tmdb-hero__meta {
  margin-top: 6px;
}
.tmdb-body {
  padding: 16px;
}
.tmdb-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}
.tmdb-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}
.tmdb-cast {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.tmdb-cast__item {
  min-width: 0;
  text-align: center;
}
.tmdb-cast__name {
  margin-top: 4px;
  font-size: var(--hb-text-secondary);
  font-weight: 600;
}
.tmdb-cast__role {
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
.tmdb-providers {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.tmdb-provider {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 4px 12px 4px 6px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 999px;
  background: rgb(var(--v-theme-surface-alt));
  font-size: var(--hb-text-secondary);
}
.tmdb-gallery {
  display: flex;
  gap: 8px;
  overflow-x: auto;
}
.tmdb-gallery__item {
  flex: none;
  overflow: hidden;
  border-radius: 12px;
}
.tmdb-gallery__item:focus-visible {
  outline: var(--hb-focus-ring);
  outline-offset: var(--hb-focus-offset);
}
@media (min-width: 960px) {
  .tmdb-body {
    padding: 20px 24px 24px;
  }
  .tmdb-hero__title {
    font-size: 30px;
  }
  .tmdb-grid {
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  }
}
.detail-close {
  position: absolute;
  top: 8px;
  right: 8px;
}
.review-text {
  display: -webkit-box;
  margin: 0;
  -webkit-line-clamp: 4;
  line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
  white-space: pre-line;
}
</style>
