<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Page Découverte (`decouverte/index.html.twig`, routes n° 550 à 558).
//
// - Recherche (`/decouverte/recherche`) : requête différée de 300 ms, type,
//   genre, note minimale, tri ; meilleur résultat,
//   personne la plus connue, personnes, grille, « vouliez-vous dire » et
//   correction automatique (lien « chercher plutôt » pour la requête exacte) ;
//   sans requête mais avec des filtres : exploration paginée (« Charger plus »).
//   Touche « / » : focus sur la recherche.
// - Accueil en sous-onglets (lot 12, chips sous la recherche, `?onglet=`) :
//   « Pour vous » (d'après la bibliothèque, d'après Tracearr, une rangée par
//   nom de dossier racine Radarr/Sonarr, consultés récemment), « Tendances » (titres
//   tendance film et série, sections TMDB), « Les mieux notés » (films,
//   séries), « Par année » (sélecteur d'année, films ou séries). Seules les
//   requêtes de l'onglet affiché partent ; sans onglet dans l'URL, « Pour
//   vous », ou « Tendances » s'il n'a rien à montrer.
// - « Masquer ce que j'ai » : ne change pas de vue ; retire des rangées de
//   l'accueil comme des résultats de recherche les titres déjà en bibliothèque.
// - Fiche par `?detail=movie/603`, filmographie d'une personne.
// Refonte « Cinéma » (design/cinema/DESIGN.md §4 Découvrir, `PC-Decouvrir`,
// `B2-Decouvrir`) : recherche de 48 px (62 % de la largeur) sur PC, de 52 px
// avec le bouton Filtres rond sur mobile ; filtres en ligne sur PC ;
// sous-onglets en puces de 40 px ; rangées alignées sur la grille d'affiches
// (8 colonnes à 1920 px, 6 à 1440 px), celles qui ont « Tout voir »
// s'arrêtent à une ligne sur PC ; bloc « À la une » conservé (n° 1 des
// tendances, ajout scindé par instance).
import type { SearchPerson, SmartSearch, TmdbCard } from '@hubarr/shared';
import { msExplore, msFilterList, msSearch } from '../../components/symbols';
import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch, watchEffect } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { VBottomSheet } from 'vuetify/components';
import DialogTitle from '../../components/DialogTitle.vue';
import FilterChips from '../../components/ds/FilterChips.vue';
import DiscoverFilters from './DiscoverFilters.vue';
import { RECOMMENDATIONS_ROW } from './recommendations';
import DiscoverHeader from './DiscoverHeader.vue';
import DiscoverSpotlight from './DiscoverSpotlight.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import { useRoute, useRouter } from 'vue-router';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import {
  DISCOVER_TABS,
  RECENT_KEY,
  RECENT_MAX,
  discoverApi,
  effectiveDiscoverTab,
  parseDiscoverTab,
  popularYears,
  type DiscoverTab,
  type SmartSearchParams,
} from './discover-api';
import MediaCard from './MediaCard.vue';
import MediaRow from './MediaRow.vue';
import PersonSheet from './PersonSheet.vue';
import TmdbDetailDialog from './TmdbDetailDialog.vue';
import { useRouteDetail } from './useRouteDetail';
import { limitRow, useRowLimit } from './poster-columns';

const { t } = useI18n();
const detail = useRouteDetail();
const openCard = (card: TmdbCard) => {
  detail.value = { type: card.type, id: card.id };
};
const hideOwned = ref(false);
/** Cartes affichées : sans celles déjà en bibliothèque si on les masque. */
const shown = <T extends TmdbCard>(cards: readonly T[]): T[] =>
  hideOwned.value ? cards.filter((card) => !card.inLibrary) : [...cards];

// ── Sous-onglets ────────────────────────────────────────────────────────────
const route = useRoute();
const router = useRouter();
const requestedTab = computed(() => parseDiscoverTab(route.query.onglet));
// Sans onglet dans l'URL, les requêtes de « Pour vous » partent pour savoir
// s'il a quelque chose à montrer ; la décision est prise une fois par visite,
// pour qu'un rafraîchissement en arrière-plan ne change pas d'onglet.
const forYouFallback = ref<boolean | null>(null);
const tab = computed<DiscoverTab>(() =>
  effectiveDiscoverTab(requestedTab.value, {
    settled: forYouFallback.value !== null,
    empty: forYouFallback.value === true,
  }),
);
function selectTab(value: unknown): void {
  const next = parseDiscoverTab(value);
  if (next === null || next === tab.value) return;
  void router.replace({ query: { ...route.query, onglet: next } });
}
const TAB_LABELS: Record<DiscoverTab, string> = {
  'pour-vous': 'decouverte.tabs.for_you',
  tendances: 'decouverte.tabs.trending',
  'mieux-notes': 'decouverte.tabs.top_rated',
  'par-annee': 'decouverte.tabs.by_year',
};
const forYouEnabled = computed(
  () => requestedTab.value === null || requestedTab.value === 'pour-vous',
);
const homeEnabled = computed(() => tab.value === 'tendances' || tab.value === 'mieux-notes');

// ── Accueil ─────────────────────────────────────────────────────────────────
const home = useQuery({
  queryKey: ['discover', 'home'],
  queryFn: ({ signal }) => discoverApi.home(signal),
  staleTime: 300_000,
  retry: false,
  enabled: homeEnabled,
});
const recs = useQuery({
  queryKey: ['discover', 'my-recs'],
  queryFn: ({ signal }) => discoverApi.myRecommendations(signal),
  staleTime: 600_000,
  retry: false,
  enabled: forYouEnabled,
});
const recsTab = ref<'results' | 'movies' | 'tv'>('results');
const recsCards = computed(() => shown(recs.data.value?.[recsTab.value] ?? []));
/** Titres d'une rangée à « Tout voir » : une ligne sur PC. */
const limit = useRowLimit();
const watchedCards = computed(() =>
  limitRow(shown(watched.data.value?.results ?? []).slice(0, RECOMMENDATIONS_ROW), limit.value),
);
const recentCards = computed(() => shown(recent.value));
// Lots 8 et 31 : recommandations personnelles (derniers titres regardés), dossiers
// racine, populaires par année.
const watched = useQuery({
  queryKey: ['discover', 'watched'],
  queryFn: ({ signal }) => discoverApi.watched(signal),
  staleTime: 600_000,
  retry: false,
  enabled: forYouEnabled,
});
const folders = useQuery({
  queryKey: ['discover', 'folders'],
  queryFn: ({ signal }) => discoverApi.folders(signal),
  staleTime: 600_000,
  retry: false,
  enabled: forYouEnabled,
});
const YEARS = popularYears();
const year = ref(new Date().getFullYear());
const yearTab = ref<'movies' | 'tv'>('movies');
const byYear = useQuery({
  queryKey: computed(() => ['discover', 'year', year.value] as const),
  queryFn: ({ signal }) => discoverApi.popularByYear(year.value, signal),
  staleTime: 600_000,
  retry: false,
  placeholderData: keepPreviousData,
  enabled: computed(() => tab.value === 'par-annee'),
});
const byYearCards = computed(() => shown(byYear.data.value?.[yearTab.value] ?? []));
// Rangée de l'accueil, son titre et sa section TMDB (« Tout voir »).
const TRENDING_SECTIONS = [
  ['trending', 'decouverte.section.trending', 'trending'],
  ['popMovies', 'decouverte.section.popular_movies', 'popular-movies'],
  ['popTv', 'decouverte.section.popular_tv', 'popular-tv'],
  ['upcoming', 'decouverte.section.upcoming', 'upcoming'],
  ['onAir', 'decouverte.section.on_air', 'on-air'],
] as const;
const TOP_SECTIONS = [
  ['topMovies', 'decouverte.section.top_movies', 'top-movies'],
  ['topTv', 'decouverte.section.top_tv', 'top-tv'],
] as const;
/** « À la une » : n° 1 des films tendance, à défaut des séries. */
const spotlight = computed(
  () =>
    [home.data.value?.heroMovie ?? null, home.data.value?.heroTv ?? null].find(
      (hero): hero is TmdbCard => hero !== null && shown([hero]).length > 0,
    ) ?? null,
);
const { smAndDown } = useDisplay();
const tabOptions = computed(() =>
  DISCOVER_TABS.map((value) => ({ value, label: t(TAB_LABELS[value]) })),
);
const sections = computed(() => (tab.value === 'mieux-notes' ? TOP_SECTIONS : TRENDING_SECTIONS));

// ── Consultés récemment ─────────────────────────────────────────────────────
function loadRecent(): TmdbCard[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(parsed) ? (parsed as TmdbCard[]) : [];
  } catch {
    return [];
  }
}
const recent = ref<TmdbCard[]>(loadRecent());
function pushRecent(card: TmdbCard): void {
  const list = [card, ...recent.value.filter((r) => !(r.id === card.id && r.type === card.type))];
  recent.value = list.slice(0, RECENT_MAX);
  localStorage.setItem(RECENT_KEY, JSON.stringify(recent.value));
}
function clearRecent(): void {
  recent.value = [];
  localStorage.removeItem(RECENT_KEY);
}

// « Pour vous » vide (requêtes terminées, en erreur comprises) : « Tendances ».
const forYouEmpty = computed(
  () =>
    (recs.data.value?.results.length ?? 0) === 0 &&
    (watched.data.value?.results.length ?? 0) === 0 &&
    (folders.data.value?.folders.length ?? 0) === 0 &&
    recent.value.length === 0,
);
watchEffect(() => {
  if (forYouFallback.value !== null || !forYouEnabled.value) return;
  if ([recs, watched, folders].every((q) => !q.isPending.value))
    forYouFallback.value = forYouEmpty.value;
});

// ── Recherche ───────────────────────────────────────────────────────────────
interface SearchState {
  q: string | null;
  /** `anime` : animés, films et séries (genre Animation, japonais). */
  type: 'all' | 'movie' | 'tv' | 'anime';
  genre: number;
  vote: number;
  sort: NonNullable<SmartSearchParams['sort']>;
  exact: boolean;
}
const search = reactive<SearchState>({
  q: '',
  type: 'all',
  genre: 0,
  vote: 0,
  sort: 'relevance',
  exact: false,
});
const filtersOpen = ref(false);
/** Filtres actifs (badge du bouton mobile). */
const filterCount = computed(
  () =>
    Number(search.type !== 'all') +
    Number(search.genre > 0) +
    Number(search.vote > 0) +
    Number(hideOwned.value),
);
const filtersActive = computed(() => search.type !== 'all' || search.genre > 0 || search.vote > 0);
const active = computed(() => (search.q ?? '').trim().length >= 2 || filtersActive.value);
const result = ref<SmartSearch | null>(null);
const page = ref(1);
const searching = ref(false);
const searchError = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;
let controller: AbortController | null = null;

async function run(append = false): Promise<void> {
  clearTimeout(timer);
  controller?.abort();
  if (!active.value) {
    result.value = null;
    return;
  }
  controller = new AbortController();
  const signal = controller.signal;
  page.value = append ? page.value + 1 : 1;
  searching.value = true;
  searchError.value = false;
  try {
    const data = await discoverApi.smartSearch(
      {
        q: (search.q ?? '').trim(),
        type: search.type === 'anime' ? 'all' : search.type,
        anime: search.type === 'anime',
        sort: search.sort,
        genre: search.genre || undefined,
        vote_min: search.vote || undefined,
        hide_owned: hideOwned.value,
        exact: search.exact,
        page: page.value,
      },
      signal,
    );
    if (append && result.value) {
      result.value = { ...data, results: [...result.value.results, ...data.results] };
    } else result.value = data;
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'AbortError')) searchError.value = true;
  } finally {
    if (!signal.aborted) searching.value = false;
  }
}
function schedule(): void {
  clearTimeout(timer);
  search.exact = false;
  timer = setTimeout(() => void run(), 300);
}
watch(
  () => [search.type, search.genre, search.vote, search.sort, hideOwned.value],
  () => void run(),
);
function reset(): void {
  Object.assign(search, {
    q: '',
    type: 'all',
    genre: 0,
    vote: 0,
    sort: 'relevance',
    exact: false,
  });
  result.value = null;
}
function applySuggestion(text: string): void {
  search.q = text;
  void run();
}
function searchExactly(text: string): void {
  search.q = text;
  search.exact = true;
  void run();
}
const moreAvailable = computed(
  () =>
    result.value?.mode === 'discover' && (result.value.page ?? 1) < (result.value.totalPages ?? 1),
);

// Genres des deux types (fusionnés, triés).
const genres = useQuery({
  queryKey: computed(() => ['discover', 'genres', search.type] as const),
  queryFn: async ({ signal }) => {
    const types =
      search.type === 'all' || search.type === 'anime' ? (['movie', 'tv'] as const) : [search.type];
    const lists = await Promise.all(types.map((type) => discoverApi.genres(type, signal)));
    const seen = new Map<number, string>();
    for (const list of lists)
      for (const g of list.genres) if (!seen.has(g.id)) seen.set(g.id, g.name);
    return [...seen.entries()]
      .map(([id, name]) => ({ value: id, title: name }))
      .sort((a, b) => a.title.localeCompare(b.title));
  },
  staleTime: 3_600_000,
  retry: false,
});
const genreItems = computed(() => [
  { value: 0, title: t('decouverte.srch.all_genres') },
  ...(genres.data.value ?? []),
]);
const voteItems = computed(() => [
  { value: 0, title: t('decouverte.srch.any_rating') },
  ...[5, 6, 7, 8].map((v) => ({ value: v, title: `≥ ${v}` })),
]);
const sortItems = computed(() =>
  (['relevance', 'popularity', 'vote', 'newest'] as const).map((value) => ({
    value,
    title: t(`decouverte.srch.sort.${value}`),
  })),
);

const person = ref<SearchPerson | null>(null);
const personId = computed({
  get: () => person.value?.id ?? null,
  set: (value) => {
    if (value === null) person.value = null;
  },
});

// « / » : focus sur la recherche (hors champ de saisie).
const input = ref<{ focus: () => void } | null>(null);
function onKey(event: KeyboardEvent): void {
  const tag = (event.target as HTMLElement | null)?.tagName ?? '';
  if (event.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) {
    event.preventDefault();
    input.value?.focus();
  }
}
onMounted(() => {
  window.addEventListener('keydown', onKey);
});
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey);
  clearTimeout(timer);
  controller?.abort();
});
const initials = (name: string) =>
  name
    .split(' ')
    .map((w) => w.charAt(0))
    .join('')
    .slice(0, 2);
</script>

<template>
  <v-container fluid class="hb-page" data-test="discover-view">
    <DiscoverHeader :title="t('sidebar.nav.discover')" :subtitle="t('decouverte.via_tmdb')" />
    <ServiceDownBanner service="tmdb" />

    <div class="discover-toolbar">
      <v-filter-field
        ref="input"
        v-model="search.q"
        :placeholder="t('decouverte.srch.placeholder')"
        :aria-label="t('decouverte.srch.placeholder')"
        :prepend-inner-icon="msSearch"
        variant="outlined"
        clearable
        class="discover-toolbar__search"
        data-test="discover-search"
        @update:model-value="schedule"
        @keydown.enter="run()"
      />
      <!-- Mobile : filtres en feuille du bas (§4 bis). -->
      <v-badge
        v-if="smAndDown"
        :content="filterCount"
        :model-value="filterCount > 0"
        color="primary"
      >
        <v-btn
          :icon="msFilterList"
          variant="outlined"
          class="discover-toolbar__filters"
          :aria-label="t('decouverte.filters.drawer_title')"
          :title="t('decouverte.filters.drawer_title')"
          data-test="discover-filters-open"
          @click="filtersOpen = true"
        />
      </v-badge>
      <v-btn v-if="active && smAndDown" variant="text" @click="reset">{{
        t('decouverte.filters.reset')
      }}</v-btn>
    </div>
    <div v-if="!smAndDown" class="discover-filters-row">
      <DiscoverFilters
        v-model:type="search.type"
        v-model:genre="search.genre"
        v-model:vote="search.vote"
        v-model:sort="search.sort"
        v-model:hide-owned="hideOwned"
        :genre-items="genreItems"
        :vote-items="voteItems"
        :sort-items="sortItems"
      />
      <v-btn v-if="active" variant="text" @click="reset">{{ t('decouverte.filters.reset') }}</v-btn>
    </div>
    <VBottomSheet v-else v-model="filtersOpen">
      <v-card>
        <DialogTitle :title="t('decouverte.filters.drawer_title')" @close="filtersOpen = false" />
        <v-card-text>
          <DiscoverFilters
            v-model:type="search.type"
            v-model:genre="search.genre"
            v-model:vote="search.vote"
            v-model:sort="search.sort"
            v-model:hide-owned="hideOwned"
            :genre-items="genreItems"
            :vote-items="voteItems"
            :sort-items="sortItems"
            stacked
          />
        </v-card-text>
        <v-card-actions>
          <v-btn variant="text" @click="reset">{{ t('decouverte.filters.reset') }}</v-btn>
          <v-spacer />
          <v-btn color="primary" variant="flat" @click="filtersOpen = false">{{
            t('decouverte.filters.apply')
          }}</v-btn>
        </v-card-actions>
      </v-card>
    </VBottomSheet>

    <!-- Résultats de la recherche -->
    <template v-if="active">
      <v-progress-linear v-if="searching" indeterminate color="primary" class="mb-2" />
      <v-alert v-if="searchError" type="error" variant="tonal" class="mb-3">{{
        t('decouverte.search.search_error')
      }}</v-alert>
      <template v-if="result">
        <div v-if="result.correctedFrom" class="text-body-medium mb-2" data-test="corrected">
          {{ t('decouverte.srch.showing_for').replace('__S__', result.correctedTo ?? '') }}
          <a href="#" @click.prevent="searchExactly(result.correctedFrom)">{{
            t('decouverte.srch.search_instead').replace('__Q__', result.correctedFrom)
          }}</a>
        </div>
        <div v-else-if="result.suggestion" class="text-body-medium mb-2" data-test="suggestion">
          <a href="#" @click.prevent="applySuggestion(result.suggestion)">{{
            t('decouverte.srch.did_you_mean').replace('__S__', result.suggestion)
          }}</a>
        </div>
        <div v-if="result.mode === 'discover'" class="text-body-small text-muted mb-2">
          {{ t('decouverte.srch.browse') }}
        </div>

        <v-card
          v-if="result.bestPerson"
          class="discover-best mb-4 d-flex ga-4 align-center"
          data-test="best-person"
          @click="person = result.bestPerson"
        >
          <v-avatar size="72" color="surface-alt">
            <v-img v-if="result.bestPerson.profile" :src="result.bestPerson.profile" cover />
            <span v-else>{{ initials(result.bestPerson.name) }}</span>
          </v-avatar>
          <div>
            <div class="text-label-medium text-muted">{{ t('decouverte.srch.person_kicker') }}</div>
            <div class="discover-best__title">{{ result.bestPerson.name }}</div>
            <div class="text-body-small">{{ result.bestPerson.titles.join(' · ') }}</div>
            <v-btn variant="text" size="small" class="px-0">{{
              t('decouverte.srch.see_filmography')
            }}</v-btn>
          </div>
        </v-card>

        <v-card
          v-if="result.best"
          class="discover-best discover-best--match mb-4 d-flex ga-4"
          data-test="best-match"
          @click="openCard(result.best)"
        >
          <v-img
            :src="result.best.poster ?? ''"
            width="120"
            :aspect-ratio="2 / 3"
            cover
            class="discover-best__poster flex-grow-0"
          />
          <div class="discover-best__body">
            <div class="text-label-medium text-muted">{{ t('decouverte.srch.best') }}</div>
            <div class="discover-best__title">
              {{ result.best.title
              }}<span v-if="result.best.year" class="text-body-medium">
                ({{ result.best.year }})</span
              >
            </div>
            <div
              v-if="result.best.originalTitle && result.best.originalTitle !== result.best.title"
              class="text-body-small text-muted"
            >
              {{ result.best.originalTitle }}
            </div>
            <div class="d-flex flex-wrap ga-1 my-1">
              <v-chip v-for="g in result.best.genres" :key="g" size="x-small">{{ g }}</v-chip>
            </div>
            <p class="text-body-small best-overview">{{ result.best.overview }}</p>
          </div>
        </v-card>

        <template v-if="result.people.length">
          <h3 class="hb-section-title mb-3">{{ t('decouverte.srch.people') }}</h3>
          <div class="d-flex flex-wrap ga-2 mb-4">
            <v-chip v-for="p in result.people" :key="p.id" size="large" @click="person = p">
              <template #prepend>
                <v-avatar size="28" color="surface-alt" class="me-2">
                  <v-img v-if="p.profile" :src="p.profile" cover />
                  <span v-else class="text-label-small">{{ initials(p.name) }}</span>
                </v-avatar>
              </template>
              {{ p.name }}
            </v-chip>
          </div>
        </template>

        <h3
          v-if="result.results.length && (result.best || result.bestPerson)"
          class="hb-section-title mb-3"
        >
          {{ t('decouverte.srch.others') }}
        </h3>
        <div class="hb-poster-grid hb-poster-cols" data-test="search-results">
          <MediaCard
            v-for="card in result.results"
            :key="`${card.type}-${card.id}`"
            :card="card"
            @open="openCard"
          />
        </div>
        <EmptyState
          v-if="!searching && result.results.length === 0 && !result.best && !result.bestPerson"
          :icon="msSearch"
          :title="
            t(
              filtersActive || hideOwned
                ? 'decouverte.search.no_filter_results'
                : 'decouverte.search.no_results',
            )
          "
        />
        <div v-if="moreAvailable" class="text-center mt-4">
          <v-btn variant="tonal" :loading="searching" @click="run(true)">{{
            t('decouverte.srch.more')
          }}</v-btn>
        </div>
      </template>
    </template>

    <!-- Accueil, en sous-onglets -->
    <template v-else>
      <FilterChips
        :model-value="tab"
        :options="tabOptions"
        test-prefix="discover-tab"
        :label="t('sidebar.nav.discover')"
        class="discover-tabs"
        data-test="discover-tabs"
        @update:model-value="selectTab"
      />

      <v-alert
        v-if="homeEnabled && home.data.value?.error"
        type="warning"
        variant="tonal"
        class="mb-4"
        >{{ t('decouverte.search.search_error') }}</v-alert
      >
      <DiscoverSpotlight
        v-if="tab === 'tendances' && spotlight"
        :card="spotlight"
        @open="openCard"
      />

      <template v-if="tab === 'pour-vous'">
        <MediaRow
          v-if="(watched.isFetching.value && !watched.data.value) || watchedCards.length > 0"
          :title="t('decouverte.section.watched.title')"
          :subtitle="
            t('decouverte.section.watched.subtitle', { count: watched.data.value?.seeds ?? 0 })
          "
          :loading="watched.isFetching.value && !watched.data.value"
          :to="{ name: 'tmdb-recommendations' }"
          :link-label="t('decouverte.recommended.view_all')"
          posters
          data-test="discover-watched"
        >
          <MediaCard
            v-for="card in watchedCards"
            :key="`${card.type}-${card.id}`"
            :card="card"
            :because="card.because"
            @open="openCard"
          />
        </MediaRow>

        <MediaRow
          v-if="recs.isFetching.value || recsCards.length"
          :title="t('decouverte.section.my_recs.title')"
          :subtitle="t('decouverte.section.my_recs.subtitle')"
          :loading="recs.isFetching.value && !recs.data.value"
          posters
        >
          <MediaCard
            v-for="card in recsCards"
            :key="`${card.type}-${card.id}`"
            :card="card"
            @open="openCard"
          />
        </MediaRow>
        <SegmentedControl
          v-if="recs.data.value?.seeds"
          v-model="recsTab"
          :options="[
            { value: 'results', label: t('decouverte.filters.all') },
            { value: 'movies', label: t('decouverte.filters.movies') },
            { value: 'tv', label: t('decouverte.filters.series') },
          ]"
          class="mt-n4 mb-4"
        />

        <MediaRow
          v-for="folder in (folders.data.value?.folders ?? []).filter(
            (f) => shown(f.results).length > 0,
          )"
          :key="folder.key"
          :title="t('decouverte.section.folder.title', { folder: folder.label })"
          :subtitle="
            t('decouverte.section.folder.subtitle', { instance: folder.instances.join(', ') })
          "
          posters
          data-test="discover-folder"
        >
          <MediaCard
            v-for="card in shown(folder.results)"
            :key="`${card.type}-${card.id}`"
            :card="card"
            @open="openCard"
          />
        </MediaRow>

        <section v-if="recentCards.length" class="mb-2">
          <MediaRow :title="t('decouverte.recent.title')" posters>
            <MediaCard
              v-for="card in recentCards"
              :key="`${card.type}-${card.id}`"
              :card="card"
              @open="openCard"
            />
          </MediaRow>
          <v-btn
            variant="text"
            size="small"
            class="mt-n4 mb-4"
            :title="t('decouverte.recent.clear_title')"
            @click="clearRecent"
            >{{ t('decouverte.recent.clear') }}</v-btn
          >
        </section>
        <EmptyState
          v-if="forYouEmpty && [recs, watched, folders].every((q) => !q.isFetching.value)"
          :icon="msExplore"
          :title="t('decouverte.tabs.for_you_empty')"
          data-test="discover-for-you-empty"
        />
      </template>

      <MediaRow
        v-if="tab === 'par-annee'"
        :title="t('decouverte.section.by_year.title', { year })"
        :loading="byYear.isFetching.value && !byYear.data.value"
        posters
        data-test="discover-by-year"
      >
        <template #actions>
          <SegmentedControl
            v-model="yearTab"
            :options="[
              {
                value: 'movies',
                label: t('decouverte.filters.movies'),
                dataTest: 'by-year-movies',
              },
              { value: 'tv', label: t('decouverte.filters.series'), dataTest: 'by-year-tv' },
            ]"
          />
          <v-filter-select
            v-model="year"
            :items="YEARS"
            :label="t('decouverte.section.by_year.year')"
            density="compact"
            hide-details
            variant="outlined"
            style="max-width: 120px"
            data-test="by-year-select"
          />
        </template>
        <MediaCard
          v-for="card in byYearCards"
          :key="`${card.type}-${card.id}`"
          :card="card"
          @open="openCard"
        />
      </MediaRow>

      <MediaRow
        v-for="[key, title, section] in homeEnabled ? sections : []"
        v-show="home.isFetching.value || shown(home.data.value?.[key] ?? []).length > 0"
        :key="key"
        :title="t(title)"
        :to="{ name: 'tmdb-section', params: { section } }"
        :link-label="t('decouverte.section.see_all')"
        posters
        :data-test="`discover-row-${section}`"
        :loading="home.isFetching.value && !home.data.value"
      >
        <MediaCard
          v-for="card in limitRow(shown(home.data.value?.[key] ?? []), limit)"
          :key="`${card.type}-${card.id}`"
          :card="card"
          @open="openCard"
        />
      </MediaRow>
    </template>

    <TmdbDetailDialog v-model="detail" @viewed="pushRecent" />
    <PersonSheet v-model="personId" :name="person?.name ?? ''" @open="openCard" />
  </v-container>
</template>

<style scoped>
.discover-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
}
/* PC : recherche de 48 px sur 62 % de la largeur (`PC-Decouvrir`). */
.discover-toolbar__search {
  flex: 0 1 62%;
}
/* Mobile : recherche de 52 px et bouton Filtres rond de 52 px (`B2-Decouvrir`). */
@media (max-width: 959px) {
  .discover-toolbar__search {
    flex: 1 1 auto;
    --v-input-control-height: var(--hb-field-height);
  }
}
.v-btn.discover-toolbar__filters {
  width: var(--hb-field-height);
  height: var(--hb-field-height);
}
.discover-filters-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}
.discover-tabs {
  margin-bottom: 20px;
}
/* Mobile : les puces défilent jusqu'aux bords de l'écran. */
@media (max-width: 959px) {
  .discover-tabs {
    margin-inline: calc(-1 * var(--hb-page-margin));
    padding-inline: var(--hb-page-margin);
  }
}
/* Meilleur résultat et personne : cartes `surface` au rayon 24, titres Sora. */
.discover-best {
  padding: var(--hb-card-padding);
  cursor: pointer;
}
.discover-best__poster {
  border-radius: 16px;
}
.discover-best__body {
  min-width: 0;
}
.discover-best__title {
  font-family: var(--hb-font-heading);
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.25;
}
.best-overview {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
