<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Explorateur (`decouverte/explorer.html.twig`, route n° 559 et n° 553, 560 à
// 563) : type, genres (plusieurs), décennie ou année précise (l'une efface
// l'autre), tri, « Masquer ce que j'ai » (filtre immédiat des titres déjà en
// bibliothèque), puis « Rechercher » et « Charger plus » ; recherche d'une collection ou d'un acteur, dont les
// titres s'ouvrent dans une feuille. Fiche par `?detail=…`.
// Cinéma (design/cinema/DESIGN.md §4, `B2-Explorer`) : une carte au rayon 24,
// sections Sora 15 ; type en segmenté pleine largeur, genres, décennie et tri
// en puces à cocher (`ToggleChips`), année en select de 48 px, « Rechercher »
// primaire pleine largeur. Sur PC (sans maquette), la carte reste en colonne
// à gauche des résultats.
import { ANIME_GENRE_ID, type PersonHit, type TmdbCard, type TmdbMediaType } from '@hubarr/shared';
import { msExplore } from '../../components/symbols';
import { useQuery } from '@tanstack/vue-query';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import DiscoverHeader from './DiscoverHeader.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import ToggleChips from '../../components/ds/ToggleChips.vue';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import CollectionSheet from './CollectionSheet.vue';
import { discoverApi, explorerYearBounds, popularYears, type ExplorerParams } from './discover-api';
import MediaCard from './MediaCard.vue';
import PersonSheet from './PersonSheet.vue';
import TmdbDetailDialog from './TmdbDetailDialog.vue';
import { useRouteDetail } from './useRouteDetail';

const { t } = useI18n();
const detail = useRouteDetail();
const openCard = (card: TmdbCard) => {
  detail.value = { type: card.type, id: card.id };
};

const DECADES = [2020, 2010, 2000, 1990, 1980, 1970, 1960] as const;
const SORTS = {
  popular: 'popularity.desc',
  top_rated: 'vote_average.desc',
  recent: 'release',
  box_office: 'revenue.desc',
} as const;
interface ExplorerFilters {
  /** `anime` : animés du type `animeType` (genre Animation, japonais). */
  type: TmdbMediaType | 'anime';
  animeType: TmdbMediaType;
  genres: number[];
  decade: number | null;
  year: number | null;
  sort: keyof typeof SORTS;
}
const filters = reactive<ExplorerFilters>({
  type: 'movie',
  animeType: 'tv',
  genres: [],
  decade: null,
  year: null,
  sort: 'popular',
});
const YEARS = popularYears();
// Décennie et année s'excluent : choisir l'une efface l'autre.
watch(
  () => filters.decade,
  (decade) => {
    if (decade != null) filters.year = null;
  },
);
watch(
  () => filters.year,
  (year) => {
    if (year != null) filters.decade = null;
  },
);
/** Type TMDB interrogé : celui du sous-choix pour les animés. */
const mediaType = computed<TmdbMediaType>(() =>
  filters.type === 'anime' ? filters.animeType : filters.type,
);
watch(mediaType, () => {
  filters.genres = [];
});
const genres = useQuery({
  queryKey: computed(() => ['discover', 'genres', mediaType.value] as const),
  queryFn: ({ signal }) => discoverApi.genres(mediaType.value, signal),
  staleTime: 3_600_000,
  retry: false,
});

// Pour les animés, le genre Animation est implicite : inutile de le proposer.
const genreChips = computed(() =>
  (genres.data.value?.genres ?? []).filter(
    (g) => filters.type !== 'anime' || g.id !== ANIME_GENRE_ID,
  ),
);

const results = ref<TmdbCard[]>([]);
const hideOwned = ref(false);
const visible = computed(() =>
  hideOwned.value ? results.value.filter((card) => !card.inLibrary) : results.value,
);
const page = ref(0);
const totalPages = ref(0);
const totalResults = ref(0);
const loading = ref(false);
const error = ref(false);

function params(nextPage: number): ExplorerParams {
  const sort =
    filters.sort === 'recent'
      ? mediaType.value === 'movie'
        ? 'primary_release_date.desc'
        : 'first_air_date.desc'
      : filters.sort === 'box_office' && mediaType.value === 'tv'
        ? 'popularity.desc'
        : SORTS[filters.sort];
  return {
    type: mediaType.value,
    ...(filters.type === 'anime' ? { anime: true } : {}),
    ...(filters.genres.length ? { genres: filters.genres.join(',') } : {}),
    ...explorerYearBounds(filters.decade ?? null, filters.year ?? null),
    ...(filters.sort === 'top_rated' ? { vote_count_min: 200 } : {}),
    sort,
    page: nextPage,
  };
}
async function run(append = false): Promise<void> {
  loading.value = true;
  error.value = false;
  try {
    const next = append ? page.value + 1 : 1;
    const data = await discoverApi.filter(params(next));
    results.value = append ? [...results.value, ...data.results] : data.results;
    page.value = data.page;
    totalPages.value = data.totalPages;
    totalResults.value = data.totalResults;
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

// Collections et acteurs : recherche différée.
const collectionQuery = ref<string | null>('');
const actorQuery = ref<string | null>('');
const debounced = reactive({ collection: '', actor: '' });
let timer: ReturnType<typeof setTimeout> | undefined;
watch([collectionQuery, actorQuery], ([c, a]) => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    debounced.collection = (c ?? '').trim();
    debounced.actor = (a ?? '').trim();
  }, 300);
});
const collections = useQuery({
  queryKey: computed(() => ['discover', 'collection-search', debounced.collection] as const),
  queryFn: ({ signal }) => discoverApi.collectionSearch(debounced.collection, signal),
  enabled: computed(() => debounced.collection.length >= 2),
  retry: false,
});
const actors = useQuery({
  queryKey: computed(() => ['discover', 'person-search', debounced.actor] as const),
  queryFn: ({ signal }) => discoverApi.personSearch(debounced.actor, signal),
  enabled: computed(() => debounced.actor.length >= 2),
  retry: false,
});
// Décennie (facultative) et tri (toujours un) en puces à cocher : un seul choix.
const decadeChoice = computed<number[]>({
  get: () => (filters.decade == null ? [] : [filters.decade]),
  set: (value) => {
    filters.decade = value.find((d) => d !== filters.decade) ?? null;
  },
});
type SortKey = keyof typeof SORTS;
const sortChoice = computed<SortKey[]>({
  get: () => [filters.sort],
  set: (value) => {
    filters.sort = value.find((key) => key !== filters.sort) ?? filters.sort;
  },
});
const genreOptions = computed(() => genreChips.value.map((g) => ({ value: g.id, label: g.name })));
const decadeOptions = computed(() =>
  DECADES.map((d) => ({ value: d, label: t('decouverte.explorer.decade_label', { decade: d }) })),
);
const sortOptions = computed(() =>
  (Object.keys(SORTS) as SortKey[]).map((key) => ({
    value: key,
    label: t(`decouverte.explorer.sort_options.${key}`),
    dataTest: `explorer-sort-${key}`,
  })),
);

const collectionId = ref<number | null>(null);
const actor = ref<PersonHit | null>(null);
const actorId = computed({
  get: () => actor.value?.id ?? null,
  set: (value) => {
    if (value === null) actor.value = null;
  },
});
</script>

<template>
  <v-container fluid class="hb-page" data-test="explorer-view">
    <DiscoverHeader
      :title="t('decouverte.explorer.title')"
      :subtitle="t('decouverte.explorer.subtitle')"
    />
    <ServiceDownBanner service="tmdb" />

    <v-row>
      <v-col cols="12" md="4" lg="3">
        <v-card class="explorer-card" data-test="explorer-filters">
          <section class="explorer-card__section">
            <h2 class="explorer-card__title">{{ t('decouverte.explorer.section.type') }}</h2>
            <SegmentedControl
              v-model="filters.type"
              block
              size="large"
              :aria-label="t('decouverte.explorer.section.type')"
              :options="[
                { value: 'movie', label: t('decouverte.filters.movies') },
                { value: 'tv', label: t('decouverte.filters.series') },
                {
                  value: 'anime',
                  label: t('decouverte.filters.anime'),
                  dataTest: 'explorer-type-anime',
                },
              ]"
            />
          </section>
          <section v-if="filters.type === 'anime'" class="explorer-card__section">
            <h2 class="explorer-card__title">
              {{ t('decouverte.explorer.section.anime_type') }}
            </h2>
            <SegmentedControl
              v-model="filters.animeType"
              block
              :aria-label="t('decouverte.explorer.section.anime_type')"
              :options="[
                { value: 'tv', label: t('decouverte.filters.series') },
                { value: 'movie', label: t('decouverte.filters.movies') },
              ]"
              data-test="explorer-anime-type"
            />
          </section>

          <section class="explorer-card__section">
            <h2 class="explorer-card__title">{{ t('decouverte.explorer.section.genre') }}</h2>
            <ToggleChips
              v-model="filters.genres"
              :options="genreOptions"
              :label="t('decouverte.explorer.section.genre')"
              data-test="explorer-genres"
            />
          </section>

          <section class="explorer-card__section">
            <h2 class="explorer-card__title">{{ t('decouverte.explorer.section.decade') }}</h2>
            <ToggleChips
              v-model="decadeChoice"
              :options="decadeOptions"
              :label="t('decouverte.explorer.section.decade')"
              data-test="explorer-decades"
            />
          </section>

          <section class="explorer-card__section">
            <h2 class="explorer-card__title">{{ t('decouverte.explorer.section.year') }}</h2>
            <v-filter-select
              v-model="filters.year"
              variant="outlined"
              :items="YEARS"
              :label="t('decouverte.explorer.section.year')"
              :placeholder="t('decouverte.explorer.any_year')"
              persistent-placeholder
              hide-details
              clearable
              data-test="explorer-year"
            />
          </section>

          <section class="explorer-card__section">
            <h2 class="explorer-card__title">{{ t('decouverte.explorer.section.sort') }}</h2>
            <ToggleChips
              v-model="sortChoice"
              :options="sortOptions"
              :label="t('decouverte.explorer.section.sort')"
              data-test="explorer-sorts"
            />
          </section>
          <v-switch
            v-model="hideOwned"
            :label="t('decouverte.srch.hide_owned')"
            hide-details
            class="explorer-card__switch"
            data-test="explorer-hide-owned"
          />
          <v-btn
            block
            color="primary"
            :loading="loading"
            class="explorer-card__submit"
            data-test="explorer-search"
            @click="run()"
            >{{ t('decouverte.explorer.search') }}</v-btn
          >

          <v-divider class="my-4" />
          <section class="explorer-card__section">
            <h2 class="explorer-card__title">
              {{ t('decouverte.explorer.section.collections') }}
            </h2>
            <v-filter-field
              v-model="collectionQuery"
              :placeholder="t('decouverte.explorer.collection_search')"
              :aria-label="t('decouverte.explorer.collection_search')"
              variant="outlined"
              clearable
            />
            <v-list density="compact" class="bg-transparent">
              <v-list-item
                v-for="c in collections.data.value?.results ?? []"
                :key="c.id"
                :title="c.name"
                @click="collectionId = c.id"
              >
                <template #prepend>
                  <v-avatar rounded="sm" size="32" color="surface-alt"
                    ><v-img v-if="c.poster" :src="c.poster" cover
                  /></v-avatar>
                </template>
              </v-list-item>
            </v-list>
          </section>

          <section class="explorer-card__section">
            <h2 class="explorer-card__title">
              {{ t('decouverte.explorer.section.by_actor') }}
            </h2>
            <v-filter-field
              v-model="actorQuery"
              :placeholder="t('decouverte.explorer.actor_search')"
              :aria-label="t('decouverte.explorer.actor_search')"
              variant="outlined"
              clearable
            />
            <v-list density="compact" class="bg-transparent">
              <v-list-item
                v-for="p in actors.data.value?.results ?? []"
                :key="p.id"
                :title="p.name"
                :subtitle="p.known"
                @click="actor = p"
              >
                <template #prepend>
                  <v-avatar size="32" color="surface-alt"
                    ><v-img v-if="p.profile" :src="p.profile" cover
                  /></v-avatar>
                </template>
              </v-list-item>
            </v-list>
          </section>
        </v-card>
      </v-col>

      <v-col cols="12" md="8" lg="9">
        <v-alert v-if="error" type="error" variant="tonal" class="mb-3">{{
          t('decouverte.explorer.network_error')
        }}</v-alert>
        <div v-if="page > 0" class="d-flex text-body-small text-muted mb-2">
          {{ t('decouverte.explorer.results_count', { count: totalResults }) }}
          <v-spacer />
          {{ t('decouverte.explorer.page', { current: page, total: totalPages }) }}
        </div>
        <div class="explorer-grid" data-test="explorer-results">
          <MediaCard
            v-for="card in visible"
            :key="`${card.type}-${card.id}`"
            :card="card"
            @open="openCard"
          />
        </div>
        <EmptyState
          v-if="page === 0 && !loading"
          :icon="msExplore"
          :title="t('decouverte.explorer.title')"
          :text="t('decouverte.explorer.empty_hint')"
        />
        <EmptyState
          v-else-if="page > 0 && visible.length === 0 && !loading"
          :icon="msExplore"
          :title="t('decouverte.explorer.no_results')"
        />
        <div v-if="page > 0 && page < totalPages" class="text-center mt-4">
          <v-btn variant="tonal" :loading="loading" @click="run(true)">{{
            t('decouverte.explorer.load_more')
          }}</v-btn>
        </div>
      </v-col>
    </v-row>

    <TmdbDetailDialog v-model="detail" />
    <CollectionSheet v-model="collectionId" @open="openCard" />
    <PersonSheet v-model="actorId" :name="actor?.name ?? ''" @open="openCard" />
  </v-container>
</template>

<style scoped>
/* Carte des filtres (`B2-Explorer`) : padding 16, rayon 24, sections
   espacées de 14 px, titres Sora 15. */
.explorer-card {
  padding: var(--hb-card-padding);
}
.explorer-card__section + .explorer-card__section,
.explorer-card__section + .explorer-card__switch {
  margin-top: 14px;
}
.explorer-card__title {
  margin: 0 0 8px;
  font-family: var(--hb-font-heading);
  font-size: 15px;
  font-weight: 700;
}
.explorer-card__submit {
  margin-top: 12px;
  --v-btn-height: var(--hb-filter-height);
}
/* Résultats : affiches d'au moins 150 px (la colonne des filtres prend un
   quart de la largeur) ; 3 colonnes sur mobile. */
.explorer-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 20px 16px;
}
@media (max-width: 599px) {
  .explorer-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16px 12px;
  }
}
</style>
