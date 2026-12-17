<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglets Auteurs et Séries de BookOrbit (#508, `/livres/bookorbit/auteurs`,
// `/livres/bookorbit/series`), une seule vue selon `kind` : composés comme les
// onglets Auteurs et Séries de Chaptarr (design/cinema/DESIGN.md §4 bis) :
// recherche (barre du haut sur mobile), tri, mode d'affichage (grille, mur,
// lignes, tableau, #558 ; préférence BookOrbit du compte) et pagination côté
// serveur ; critères dans l'URL. Un auteur montre son portrait (sinon la
// couverture d'un de ses livres) et son nombre de livres ; une série la
// couverture de son premier tome, ses auteurs et ses livres lus. Une affiche
// ouvre la fiche.
import type { BookorbitGroupSort } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { ApiError } from '../../app/api/client';
import { useSessionStore } from '../../app/stores/session';
import EmptyState from '../../components/EmptyState.vue';
import LibraryPagination from '../../components/LibraryPagination.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import PullToRefresh from '../../components/ds/PullToRefresh.vue';
import ViewModeMenu from '../../components/ds/ViewModeMenu.vue';
import { msPerson, msSearch, msShelves } from '../../components/symbols';
import BookGroupList from '../books/BookGroupList.vue';
import { bookViewOptions, initialBookViewMode, type BookGroupItem } from '../books/view-modes';
import BookorbitNav from './BookorbitNav.vue';
import {
  bookorbitAuthorImage,
  bookorbitCoverById,
  useBookorbitAuthors,
  useBookorbitSeriesList,
} from './bookorbit-api';
import { bookorbitAuthorRoute, bookorbitSeriesRoute } from './library';
import { useGroupsCriteria } from './use-groups-criteria';

const props = defineProps<{ kind: 'authors' | 'series' }>();
const { t } = useI18n();
const router = useRouter();
const { mdAndUp } = useDisplay();
const session = useSessionStore();

// Mode d'affichage : préférence BookOrbit du compte à chaque ouverture
// (`auto` : grille) ; un changement ne vaut que pour la visite.
const viewMode = ref(initialBookViewMode(session.userPreferences.bookorbitView, 'grid'));
const viewOptions = computed(() => bookViewOptions(t));

// Clés i18n de Chaptarr, génériques (« Rechercher un auteur… »).
const keys = computed(() => (props.kind === 'authors' ? 'books.authors' : 'books.series'));
const { query, params, navigate, sortItems, search, onSearch } = useGroupsCriteria(
  `${keys.value}.search`,
);
// Une seule des deux listes est lue, selon l'onglet.
const authors = useBookorbitAuthors(params, () => props.kind === 'authors');
const series = useBookorbitSeriesList(params, () => props.kind === 'series');
const list = computed(() => (props.kind === 'authors' ? authors : series));
const data = computed(() => list.value.data.value);
const unreachable = computed(
  () => list.value.error.value instanceof ApiError && list.value.error.value.status === 503,
);
const totalPages = computed(() =>
  data.value === undefined ? 1 : Math.max(1, Math.ceil(data.value.total / data.value.perPage)),
);

const cards = computed((): BookGroupItem[] =>
  props.kind === 'authors'
    ? (authors.data.value?.items ?? []).map((row) => ({
        id: row.id,
        title: row.name,
        subtitle: t('books.library.books_count', { count: row.books }),
        image: bookorbitAuthorImage(row) ?? bookorbitCoverById(row.coverBookId),
        authors: null,
        books: row.books,
        status: null,
        progress: null,
        progressLabel: null,
        mediaType: null,
      }))
    : (series.data.value?.items ?? []).map((row) => {
        const read = t('books.bookorbit.series.read_count', {
          read: row.readCount,
          total: row.books,
        });
        const authorsText = row.authors.join(', ');
        return {
          id: row.id,
          title: row.name,
          subtitle: [authorsText, read].filter((part) => part !== '').join(' · '),
          image: bookorbitCoverById(row.coverBookId),
          authors: authorsText === '' ? null : authorsText,
          books: row.books,
          status: null,
          progress: row.books > 0 ? Math.round((row.readCount / row.books) * 100) : null,
          progressLabel: read,
          mediaType: null,
        };
      }),
);

const pulling = ref(false);
async function pullRefresh(): Promise<void> {
  pulling.value = true;
  try {
    await list.value.refetch();
  } finally {
    pulling.value = false;
  }
}

function open(id: number): void {
  void router.push(props.kind === 'authors' ? bookorbitAuthorRoute(id) : bookorbitSeriesRoute(id));
}
</script>

<template>
  <v-container fluid class="hb-page" :data-test="`bookorbit-${kind}-page`">
    <ServiceDownBanner service="bookorbit" />
    <BookorbitNav />

    <PullToRefresh :loading="pulling" @refresh="pullRefresh">
      <v-progress-linear v-if="list.isPending.value" indeterminate color="primary" />
      <EmptyState
        v-else-if="list.isError.value && data === undefined && !unreachable"
        :title="t('error.generic.message')"
      >
        <v-btn variant="tonal" @click="list.refetch()">{{ t('common.action.retry') }}</v-btn>
      </EmptyState>

      <template v-if="data !== undefined">
        <div class="bookorbit-groups__toolbar mb-4">
          <v-filter-field
            v-if="mdAndUp"
            :model-value="search"
            :prepend-inner-icon="msSearch"
            :placeholder="t(`${keys}.search`)"
            :aria-label="t(`${keys}.search`)"
            variant="outlined"
            clearable
            class="bookorbit-groups__search"
            data-test="bookorbit-groups-search"
            @update:model-value="onSearch"
          />
          <v-filter-select
            :model-value="query.sort"
            :items="sortItems"
            :label="t('books.bookorbit.sort.label')"
            variant="outlined"
            class="bookorbit-groups__sort"
            data-test="bookorbit-groups-sort"
            @update:model-value="(sort: BookorbitGroupSort) => navigate({ sort })"
          />
          <ViewModeMenu
            v-model="viewMode"
            :options="viewOptions"
            :label="t('common.view_mode')"
            test-id="bookorbit-groups-view"
          />
        </div>

        <LibraryPagination
          :page="data.page"
          :total-pages="totalPages"
          :total="data.total"
          :library-total="data.total"
          :per-page="data.perPage"
          i18n-prefix="books.pagination"
          @update:page="(page: number) => navigate({ page })"
        />

        <EmptyState
          v-if="cards.length === 0"
          :icon="kind === 'authors' ? msPerson : msShelves"
          :title="t(query.q === '' ? `${keys}.empty` : `${keys}.no_match`)"
          data-test="bookorbit-groups-empty"
        />
        <div
          v-else
          class="bookorbit-groups__content"
          :class="{ 'bookorbit-groups__content--loading': list.isPlaceholderData.value }"
          data-test="bookorbit-groups-content"
          :data-view="viewMode"
        >
          <BookGroupList
            :items="cards"
            :mode="viewMode"
            :square="kind === 'authors'"
            :test-id="kind === 'authors' ? 'bookorbit-author' : 'bookorbit-series'"
            @open="open"
          />
        </div>

        <LibraryPagination
          v-if="totalPages > 1"
          class="mt-6"
          :page="data.page"
          :total-pages="totalPages"
          :total="data.total"
          :library-total="data.total"
          :per-page="data.perPage"
          i18n-prefix="books.pagination"
          @update:page="(page: number) => navigate({ page })"
        />
      </template>
    </PullToRefresh>
  </v-container>
</template>

<style scoped>
.bookorbit-groups__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.bookorbit-groups__search {
  flex: 1 1 260px;
  max-width: 420px;
}
.bookorbit-groups__sort {
  flex: 0 0 200px;
  margin-left: auto;
}
.bookorbit-groups__content {
  transition: opacity 0.15s;
}
.bookorbit-groups__content--loading {
  opacity: 0.6;
}
/* Sur mobile, le tri et le mode d'affichage partagent une rangée. */
@media (max-width: 959px) {
  .bookorbit-groups__sort {
    flex: 1 1 0;
    min-width: 0;
    margin-left: 0;
  }
}
</style>
