<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet Découvrir de BookOrbit (Vikunja #298, `/livres/bookorbit/decouvrir`) :
// livres absents de la bibliothèque, suggérés d'après les lectures du compte
// (« Pour vous ») ou sortis chez ses auteurs (« Sorties », `?list=releases`,
// Audible seulement), et ceux qu'il a enregistrés (`?list=saved`, Vikunja
// #302). Livres masqués dans une fenêtre. À l'ouverture, seules les réponses gardées par
// BookOrbit s'affichent : il n'interroge les sites qu'au clic sur
// « Rechercher » ou « Plus de suggestions ». Barre d'outils et modes
// d'affichage de l'onglet Livres (préférence du compte, `auto` : grille) ;
// critères dans l'URL, appliqués aux suggestions lues. Ce qui manque pour s'en servir
// (clé, version, permission, avertissement) est expliqué à la place.
import { BOOKORBIT_KIND_FILTERS, type BookorbitDiscoverList } from '@hubarr/shared';
import { useQueryClient } from '@tanstack/vue-query';
import { computed, onScopeDispose, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { ApiError } from '../../app/api/client';
import { useTopBarSearch } from '../../app/service-chrome';
import { useSessionStore } from '../../app/stores/session';
import EmptyState from '../../components/EmptyState.vue';
import LibraryPagination from '../../components/LibraryPagination.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import PullToRefresh from '../../components/ds/PullToRefresh.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import ViewModeMenu from '../../components/ds/ViewModeMenu.vue';
import { msBookmark, msExplore, msSearch, msVisibilityOff } from '../../components/symbols';
import { bookViewOptions, initialBookViewMode } from '../books/view-modes';
import BookorbitHiddenDialog from './BookorbitHiddenDialog.vue';
import BookorbitNav from './BookorbitNav.vue';
import BookorbitSuggestionList from './BookorbitSuggestionList.vue';
import {
  DISCOVER_SITE_NAMES,
  discoverListKey,
  discoverSuggestions,
  localToday,
  splitReleases,
  useDiscoverList,
  useDiscoverStatus,
} from './discover';
import {
  DISCOVER_DATES,
  defaultSort,
  DISCOVER_RATINGS,
  discoverCriteriaOf,
  discoverRouteQuery,
  discoverSorts,
  filterSuggestions,
  sortSuggestions,
  type DiscoverCriteria,
  type DiscoverDate,
  type DiscoverSort,
} from './discover-criteria';
import {
  applyMarks,
  useDiscoverMarks,
  useDiscoverRequestStates,
  useDiscoverRights,
} from './discover-actions';

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();
const queryClient = useQueryClient();
const { mdAndUp, smAndDown } = useDisplay();
const session = useSessionStore();

const viewMode = ref(initialBookViewMode(session.userPreferences.bookorbitView, 'grid'));
const viewOptions = computed(() => bookViewOptions(t));

const status = useDiscoverStatus();
/** Empêchement à expliquer ; `null` si Discover est utilisable (ou pas encore lu). */
const problem = computed(() => {
  const value = status.data.value;
  if (value === undefined) return null;
  if (value.state !== 'ready') return value.state;
  return value.forYou ? null : 'disabled';
});
const ready = computed(() => status.data.value !== undefined && problem.value === null);
const keyProblem = computed(() => problem.value === 'no_key' || problem.value === 'key_refused');
const unreachable = (error: unknown) => error instanceof ApiError && error.status === 503;

const hasReleases = computed(() => status.data.value?.sources.includes('audible') ?? false);
const criteria = computed(() =>
  discoverCriteriaOf(
    hasReleases.value || route.query.list !== 'releases'
      ? route.query
      : { ...route.query, list: null },
  ),
);
function patch(change: Partial<DiscoverCriteria>): void {
  void router.replace({ query: discoverRouteQuery({ ...criteria.value, ...change }) });
}
const list = computed<BookorbitDiscoverList>({
  get: () => criteria.value.list,
  // Le tri choisi vaut pour sa liste : l'autre reprend le sien par défaut.
  set: (value) => {
    patch({
      list: value,
      sort: defaultSort(value),
      ...(value === 'saved' ? { date: 'all', rating: 0 } : {}),
    });
  },
});
const lists = computed(() => [
  {
    value: 'for-you' as const,
    label: t('books.bookorbit.discover.for_you'),
    dataTest: 'bookorbit-discover-for-you',
  },
  ...(hasReleases.value
    ? [
        {
          value: 'releases' as const,
          label: t('books.bookorbit.discover.releases'),
          dataTest: 'bookorbit-discover-releases',
        },
      ]
    : []),
  {
    value: 'saved' as const,
    label: t('books.bookorbit.discover.saved'),
    dataTest: 'bookorbit-discover-saved',
  },
]);

const query = useDiscoverList(list, ready);
const pages = computed(() => query.data.value?.pages ?? []);
const last = computed(() => pages.value.at(-1));
const marks = useDiscoverMarks();
const suggestions = computed(() =>
  applyMarks(discoverSuggestions(pages.value), marks.data.value).filter(
    (item) => list.value !== 'saved' || item.saved,
  ),
);
const { canMark, canRequest, readOnlyKey } = useDiscoverRights();
const states = useDiscoverRequestStates(suggestions, canRequest);
const hiddenOpen = ref(false);

// Le type se choisit entre les livres audio d'Audible et les livres de
// Goodreads : sans objet quand un seul site répond (toujours pour les sorties).
const hasKinds = computed(
  () => list.value !== 'releases' && (status.data.value?.sources.length ?? 0) > 1,
);
const kindItems = computed(() =>
  BOOKORBIT_KIND_FILTERS.map((value) => ({
    value,
    label: t(`books.media_filter.${value}`),
    dataTest: `bookorbit-discover-kind-${value}`,
  })),
);
const dateItems = computed(() =>
  DISCOVER_DATES.map((value) => ({ value, title: t(`books.bookorbit.discover.date.${value}`) })),
);
const ratingItems = computed(() =>
  DISCOVER_RATINGS.map((value) => ({
    value,
    title:
      value === 0
        ? t('books.bookorbit.discover.min_rating.all')
        : t('books.bookorbit.discover.min_rating.at_least', {
            rating: new Intl.NumberFormat(locale.value).format(value),
          }),
  })),
);
const sortItems = computed(() =>
  discoverSorts(list.value).map((value) => ({
    value,
    title: t(`books.bookorbit.discover.sort.${value}`),
  })),
);

// Recherche différée, comme l'onglet Livres ; sur mobile, dans la barre du haut.
const search = ref(criteria.value.q);
let searchTimer: ReturnType<typeof setTimeout> | undefined;
watch(
  () => criteria.value.q,
  (value) => {
    if (value !== search.value.trim()) search.value = value;
  },
);
function onSearch(value: string | null): void {
  search.value = value ?? '';
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    if (search.value.trim() !== criteria.value.q) patch({ q: search.value.trim() });
  }, 300);
}
useTopBarSearch(() =>
  smAndDown.value && suggestions.value.length > 0
    ? { value: search.value, placeholder: t('books.library.search'), onInput: onSearch }
    : null,
);
function resetFilters(): void {
  clearTimeout(searchTimer);
  search.value = '';
  patch({ q: '', kind: 'all', date: 'all', rating: 0 });
}

const shown = computed(() =>
  sortSuggestions(
    filterSuggestions(
      suggestions.value,
      { ...criteria.value, kind: hasKinds.value ? criteria.value.kind : 'all' },
      localToday(),
    ),
    criteria.value.sort,
    locale.value,
  ),
);
const sections = computed(() => {
  if (shown.value.length === 0) return [];
  if (list.value !== 'releases') return [{ key: list.value, title: null, items: shown.value }];
  const { upcoming, recent } = splitReleases(
    shown.value,
    localToday(),
    criteria.value.sort === 'release',
  );
  return [
    { key: 'upcoming', title: t('books.bookorbit.discover.upcoming'), items: upcoming },
    { key: 'recent', title: t('books.bookorbit.discover.recent'), items: recent },
  ].filter((section) => section.items.length > 0);
});

/** Rien de gardé, mais une recherche est possible : le lecteur la lance. */
const canStart = computed(
  () => list.value !== 'saved' && pages.value.length === 1 && query.hasNextPage.value,
);
const sites = computed(() =>
  new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(
    (list.value === 'releases' ? (['audible'] as const) : (status.data.value?.sources ?? [])).map(
      (source) => DISCOVER_SITE_NAMES[source],
    ),
  ),
);
const emptyTitle = computed(() => {
  if (list.value === 'saved') return t('books.bookorbit.discover.saved_empty');
  const outcome = last.value?.outcome ?? 'ok';
  return t(`books.bookorbit.discover.outcome.${outcome === 'ok' ? 'empty' : outcome}`);
});

// Attente demandée par un site : la recherche reste désactivée jusque-là.
const waiting = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;
watch(
  last,
  (page) => {
    clearTimeout(timer);
    const seconds = page?.retryAfterSeconds ?? null;
    waiting.value = seconds !== null;
    if (seconds === null) return;
    timer = setTimeout(
      () => {
        waiting.value = false;
      },
      Math.min(seconds, 3600) * 1000,
    );
  },
  { immediate: true },
);
onScopeDispose(() => {
  clearTimeout(timer);
  clearTimeout(searchTimer);
});

const pulling = ref(false);
/** Repart de l'état et des réponses gardées, sans interroger les sites. */
async function restart(): Promise<void> {
  pulling.value = true;
  try {
    await status.refetch();
    if (ready.value) await queryClient.resetQueries({ queryKey: discoverListKey(list.value) });
  } finally {
    pulling.value = false;
  }
}
</script>

<template>
  <v-container fluid class="hb-page" data-test="bookorbit-discover-page">
    <ServiceDownBanner service="bookorbit" />
    <BookorbitNav />

    <PullToRefresh :loading="pulling" @refresh="restart">
      <v-progress-linear v-if="status.isPending.value" indeterminate color="primary" />
      <EmptyState
        v-else-if="status.isError.value && !status.data.value"
        :title="
          unreachable(status.error.value)
            ? t('books.bookorbit.discover.unreachable')
            : t('error.generic.message')
        "
      >
        <v-btn variant="tonal" @click="status.refetch()">{{ t('common.action.retry') }}</v-btn>
      </EmptyState>
      <EmptyState
        v-else-if="problem"
        :icon="msExplore"
        :title="t(`books.bookorbit.discover.state.${problem}.title`)"
        :text="t(`books.bookorbit.discover.state.${problem}.text`)"
        :data-test="`bookorbit-discover-${problem}`"
      >
        <v-btn
          v-if="keyProblem"
          :to="{ name: 'profile' }"
          color="primary"
          variant="flat"
          data-test="bookorbit-discover-profile"
          >{{ t('books.bookorbit.discover.open_profile') }}</v-btn
        >
        <v-btn
          v-else
          variant="tonal"
          :loading="status.isFetching.value"
          data-test="bookorbit-discover-retry"
          @click="status.refetch()"
          >{{ t('common.action.retry') }}</v-btn
        >
      </EmptyState>

      <div v-else class="bookorbit-discover">
        <!-- Barre d'outils de l'onglet Livres ; la liste (« Pour vous »,
             « Sorties ») y tient la place de l'état de lecture. -->
        <div class="hb-book-toolbar">
          <template v-if="suggestions.length > 0">
            <v-filter-field
              v-if="mdAndUp"
              :model-value="search"
              :prepend-inner-icon="msSearch"
              :placeholder="t('books.library.search')"
              :aria-label="t('books.library.search')"
              variant="outlined"
              clearable
              class="hb-book-toolbar__search"
              data-test="bookorbit-discover-filter"
              @update:model-value="onSearch"
            />
            <SegmentedControl
              v-if="hasKinds"
              :model-value="criteria.kind"
              :options="kindItems"
              :aria-label="t('books.media_filter.label')"
              :block="!mdAndUp"
              class="hb-book-toolbar__kind"
              data-test="bookorbit-discover-kind"
              @update:model-value="(kind: DiscoverCriteria['kind']) => patch({ kind })"
            />
            <v-filter-select
              v-if="list !== 'saved'"
              :model-value="criteria.date"
              :items="dateItems"
              :label="t('books.bookorbit.discover.date.label')"
              variant="outlined"
              class="hb-book-toolbar__select bookorbit-discover__select"
              data-test="bookorbit-discover-date"
              @update:model-value="(date: DiscoverDate) => patch({ date })"
            />
            <v-filter-select
              v-if="list !== 'saved'"
              :model-value="criteria.rating"
              :items="ratingItems"
              :label="t('books.bookorbit.discover.min_rating.label')"
              variant="outlined"
              class="hb-book-toolbar__select bookorbit-discover__select"
              data-test="bookorbit-discover-rating"
              @update:model-value="(rating: number) => patch({ rating })"
            />
            <v-filter-select
              :model-value="criteria.sort"
              :items="sortItems"
              :label="t('books.bookorbit.sort.label')"
              variant="outlined"
              class="hb-book-toolbar__select hb-book-toolbar__sort"
              data-test="bookorbit-discover-sort"
              @update:model-value="(sort: DiscoverSort) => patch({ sort })"
            />
            <span class="hb-book-toolbar__break" aria-hidden="true" />
          </template>
          <div class="hb-book-toolbar__filters bookorbit-discover__lists">
            <SegmentedControl
              v-model="list"
              :options="lists"
              :aria-label="t('books.bookorbit.discover.lists')"
              :block="!mdAndUp"
              class="bookorbit-discover__list"
            />
            <v-btn
              :icon="msVisibilityOff"
              variant="tonal"
              :size="mdAndUp ? 'small' : 'default'"
              :aria-label="t('books.bookorbit.discover.hidden.title')"
              :title="t('books.bookorbit.discover.hidden.title')"
              data-test="bookorbit-discover-hidden"
              @click="hiddenOpen = true"
            />
          </div>
          <ViewModeMenu
            v-if="suggestions.length > 0"
            v-model="viewMode"
            :options="viewOptions"
            :label="t('common.view_mode')"
            test-id="bookorbit-discover-view"
            class="hb-book-toolbar__view"
          />
        </div>
        <v-alert
          v-if="readOnlyKey"
          type="info"
          variant="tonal"
          density="compact"
          data-test="bookorbit-discover-read-only"
          >{{ t('books.bookorbit.discover.read_only') }}
          <router-link :to="{ name: 'profile' }" class="text-link">{{
            t('books.bookorbit.discover.open_profile')
          }}</router-link></v-alert
        >
        <v-progress-linear v-if="query.isPending.value" indeterminate color="primary" />
        <EmptyState
          v-else-if="query.isError.value && pages.length === 0"
          :title="t('error.generic.message')"
        >
          <v-btn variant="tonal" @click="query.refetch()">{{ t('common.action.retry') }}</v-btn>
        </EmptyState>
        <template v-else>
          <LibraryPagination
            v-if="suggestions.length > 0"
            :page="1"
            :total-pages="1"
            :total="shown.length"
            :library-total="suggestions.length"
            :per-page="Math.max(1, shown.length)"
            i18n-prefix="books.pagination"
          />
          <EmptyState
            v-if="suggestions.length > 0 && shown.length === 0"
            :icon="msSearch"
            :title="t('books.library.no_match')"
            data-test="bookorbit-discover-no-match"
          >
            <v-btn variant="tonal" data-test="bookorbit-discover-reset" @click="resetFilters">{{
              t('books.bookorbit.discover.reset')
            }}</v-btn>
          </EmptyState>
          <section
            v-for="section in sections"
            :key="section.key"
            :data-test="`discover-${section.key}`"
          >
            <h2 v-if="section.title" class="text-title-medium mb-3">{{ section.title }}</h2>
            <BookorbitSuggestionList
              :suggestions="section.items"
              :states="states"
              :view="viewMode"
            />
          </section>

          <v-alert
            v-if="suggestions.length > 0 && last?.partial"
            type="info"
            variant="tonal"
            density="compact"
            data-test="bookorbit-discover-partial"
            >{{ t('books.bookorbit.discover.partial') }}</v-alert
          >
          <v-alert
            v-if="query.isFetchNextPageError.value"
            type="warning"
            variant="tonal"
            density="compact"
            data-test="bookorbit-discover-error"
            >{{ t('books.bookorbit.discover.search_failed') }}</v-alert
          >

          <EmptyState
            v-if="suggestions.length === 0"
            :icon="list === 'saved' ? msBookmark : msExplore"
            :title="canStart ? t('books.bookorbit.discover.start_title') : emptyTitle"
            v-bind="canStart ? { text: t('books.bookorbit.discover.start_text', { sites }) } : {}"
            data-test="bookorbit-discover-empty"
          >
            <v-btn
              v-if="query.hasNextPage.value"
              color="primary"
              variant="flat"
              :loading="query.isFetchingNextPage.value"
              :disabled="waiting"
              data-test="bookorbit-discover-search"
              @click="query.fetchNextPage()"
              >{{
                canStart
                  ? t('books.bookorbit.discover.search')
                  : t('books.bookorbit.discover.search_more')
              }}</v-btn
            >
            <v-btn v-else variant="tonal" :disabled="waiting" :loading="pulling" @click="restart">{{
              t('common.action.retry')
            }}</v-btn>
          </EmptyState>
          <v-btn
            v-else-if="query.hasNextPage.value"
            variant="tonal"
            class="bookorbit-discover__more"
            :loading="query.isFetchingNextPage.value"
            :disabled="waiting"
            data-test="bookorbit-discover-more"
            @click="query.fetchNextPage()"
            >{{ t('books.bookorbit.discover.more') }}</v-btn
          >
        </template>
      </div>
    </PullToRefresh>
    <BookorbitHiddenDialog v-model="hiddenOpen" :can-restore="canMark" />
  </v-container>
</template>

<style scoped>
.bookorbit-discover {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 20px;
}
.bookorbit-discover__select {
  flex-basis: 170px;
}
.bookorbit-discover__lists {
  display: flex;
  align-items: center;
  gap: 8px;
}
/* Choix de la liste en tête de la barre, sauf quand il ouvre la seconde rangée. */
@media (min-width: 1800px) {
  .bookorbit-discover__lists {
    order: -1;
  }
}
@media (max-width: 959px) {
  .hb-book-toolbar .bookorbit-discover__lists {
    order: -1;
    flex: 1 0 100%;
    min-width: 0;
  }
  .bookorbit-discover__list {
    flex: 1 1 0;
    width: auto;
    min-width: 0;
  }
  .bookorbit-discover__select {
    flex: 1 1 calc(50% - 6px);
    min-width: 0;
  }
}
.bookorbit-discover__more {
  justify-self: center;
}
</style>
