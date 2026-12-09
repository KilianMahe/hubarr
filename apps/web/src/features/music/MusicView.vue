<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Bibliothèque d'artistes d'une instance Lidarr (page Musique, lot 35) :
// recherche, filtres en puces et tri (dans l'URL), grille d'artistes aux
// affiches carrées, pagination côté serveur, ajout d'un artiste (bouton sur
// grand écran, FAB `?action=add` sur mobile). Une carte ouvre la fiche
// (`/medias/:slug/musique/:id`). Gabarit de la bibliothèque Films
// (design/cinema/DESIGN.md §4 bis).
import { MUSIC_SORTS, type MusicFilter, type MusicSort } from '@hubarr/shared';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { vWrite } from '../../app/access';
import { ApiError } from '../../app/api/client';
import { notifyError } from '../../app/api/error-toast';
import { useFormat } from '../../app/format';
import { useFabQueryAction, useTopBarSearch } from '../../app/service-chrome';
import { useNotifyStore } from '../../app/stores/notify';
import EmptyState from '../../components/EmptyState.vue';
import LibraryPagination from '../../components/LibraryPagination.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import FilterChips from '../../components/ds/FilterChips.vue';
import PullToRefresh from '../../components/ds/PullToRefresh.vue';
import type { FilterChipOption } from '../../components/ds/types';
import { msAdd, msLibraryMusic, msSearch } from '../../components/symbols';
import ArtistCard from './ArtistCard.vue';
import LidarrNav from './LidarrNav.vue';
import MusicAddDialog from './MusicAddDialog.vue';
import { musicApi, musicKeys } from './music-api';
import { musicApiParams, musicQueryOf, musicRouteQuery, type MusicRouteQuery } from './music';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const queryClient = useQueryClient();
const notify = useNotifyStore();
const format = useFormat();
const { mdAndUp, smAndDown } = useDisplay();

const slug = computed(() => String(route.params.slug ?? ''));
const query = computed(() => musicQueryOf(route.query));
const apiParams = computed(() => musicApiParams(query.value));

const library = useQuery({
  queryKey: computed(() => musicKeys.library(slug.value, apiParams.value.toString())),
  queryFn: ({ signal }) => musicApi.library(slug.value, apiParams.value, signal),
  placeholderData: keepPreviousData,
  retry: false,
});
const data = computed(() => library.data.value);
const totalPages = computed(() =>
  data.value === undefined ? 1 : Math.max(1, Math.ceil(data.value.total / data.value.perPage)),
);
const unreachable = computed(
  () => library.error.value instanceof ApiError && library.error.value.status === 503,
);
const subtitle = computed(() => {
  const stats = data.value?.stats;
  if (stats === undefined) return null;
  return `${t('music.library.artists_count', { count: stats.artists })} · ${format.bytes(stats.sizeOnDisk)}`;
});

// ── Critères (l'URL est la source de vérité) ────────────────────────────────

function navigate(change: Partial<MusicRouteQuery>, replace = false): void {
  const next = { ...query.value, page: 1, ...change };
  const location = { query: musicRouteQuery(next) };
  void (replace ? router.replace(location) : router.push(location));
}

const filterOptions = computed((): FilterChipOption<MusicFilter>[] => {
  const stats = data.value?.stats;
  return [
    { value: 'all', label: t('music.filters.all'), count: stats?.artists ?? null },
    { value: 'monitored', label: t('music.filters.monitored'), count: stats?.monitored ?? null },
    {
      value: 'unmonitored',
      label: t('music.filters.unmonitored'),
      count: stats === undefined ? null : stats.artists - stats.monitored,
    },
    { value: 'missing', label: t('music.filters.missing') },
    { value: 'complete', label: t('music.filters.complete') },
  ];
});
const sortItems = computed(() =>
  MUSIC_SORTS.map((value) => ({ value, title: t(`music.sort.${value}`) })),
);

// Recherche différée : une navigation 300 ms après la dernière frappe.
const search = ref(query.value.search);
let searchTimer: ReturnType<typeof setTimeout> | undefined;
watch(
  () => query.value.search,
  (value) => {
    if (value !== search.value.trim()) search.value = value;
  },
);
function onSearch(value: string | null): void {
  search.value = value ?? '';
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    if (search.value.trim() !== query.value.search) navigate({ search: search.value.trim() }, true);
  }, 300);
}
onBeforeUnmount(() => {
  clearTimeout(searchTimer);
});
// Sur mobile, la recherche est dans la barre du haut.
useTopBarSearch(() =>
  smAndDown.value
    ? { value: search.value, placeholder: t('music.library.search'), onInput: onSearch }
    : null,
);

// ── Actions ─────────────────────────────────────────────────────────────────

const addOpen = ref(false);
useFabQueryAction('add', () => (addOpen.value = true));

const pulling = ref(false);
async function pullRefresh(): Promise<void> {
  pulling.value = true;
  try {
    await library.refetch();
  } finally {
    pulling.value = false;
  }
}

function openArtist(id: number): void {
  void router.push({ name: 'lidarr-artist', params: { slug: slug.value, id: String(id) } });
}

async function toggleMonitor(id: number, monitored: boolean): Promise<void> {
  try {
    await musicApi.monitorArtist(slug.value, id, !monitored);
    await queryClient.invalidateQueries({ queryKey: musicKeys.all(slug.value) });
  } catch (error) {
    notifyError(notify, error, t, 'music.errors.action');
  }
}

function onAdded(id: number): void {
  void queryClient.invalidateQueries({ queryKey: musicKeys.all(slug.value) });
  openArtist(id);
}
</script>

<template>
  <v-container fluid class="music-view hb-page" data-test="lidarr-page">
    <ServiceDownBanner service="lidarr" :instance="slug" />
    <LidarrNav :subtitle="subtitle">
      <v-btn
        v-if="mdAndUp"
        v-write
        :prepend-icon="msAdd"
        color="primary"
        variant="flat"
        data-test="music-add"
        @click="addOpen = true"
        >{{ t('music.add.title') }}</v-btn
      >
    </LidarrNav>

    <EmptyState
      v-if="library.isError.value && data === undefined && !unreachable"
      :title="t('error.generic.message')"
    >
      <v-btn variant="tonal" @click="library.refetch()">{{ t('common.action.retry') }}</v-btn>
    </EmptyState>

    <template v-if="data !== undefined">
      <!-- Barre d'outils (design/cinema/DESIGN.md §4 bis, sur `PC-Films`) :
           recherche, filtres en puces avec compteurs, tri à droite ; sur
           mobile, la recherche est dans la barre du haut. -->
      <div class="music-toolbar mb-4">
        <v-filter-field
          v-if="mdAndUp"
          :model-value="search"
          :prepend-inner-icon="msSearch"
          :placeholder="t('music.library.search')"
          :aria-label="t('music.library.search')"
          variant="outlined"
          clearable
          class="music-toolbar__search"
          data-test="music-search"
          @update:model-value="onSearch"
        />
        <FilterChips
          :model-value="query.filter"
          :options="filterOptions"
          :label="t('music.filters.label')"
          test-prefix="music-filter"
          class="music-toolbar__filters"
          @update:model-value="(filter: MusicFilter) => navigate({ filter })"
        />
        <v-filter-select
          :model-value="query.sort"
          :items="sortItems"
          :label="t('music.sort.label')"
          variant="outlined"
          class="music-toolbar__sort"
          data-test="music-sort"
          @update:model-value="(sort: MusicSort) => navigate({ sort })"
        />
      </div>

      <LibraryPagination
        :page="data.page"
        :total-pages="totalPages"
        :total="data.total"
        :library-total="data.libraryTotal"
        :per-page="data.perPage"
        i18n-prefix="music.pagination"
        @update:page="(page: number) => navigate({ page })"
      />

      <PullToRefresh :loading="pulling" @refresh="pullRefresh">
        <EmptyState
          v-if="data.items.length === 0"
          :icon="msLibraryMusic"
          :title="t(data.libraryTotal === 0 ? 'music.library.empty' : 'music.library.no_match')"
        />
        <div
          v-else
          class="music-grid"
          :class="{ 'music-grid--loading': library.isPlaceholderData.value }"
          data-test="music-grid"
        >
          <ArtistCard
            v-for="artist in data.items"
            :key="artist.id"
            :artist="artist"
            :slug="slug"
            @open="openArtist(artist.id)"
            @monitor="toggleMonitor(artist.id, artist.monitored)"
          />
        </div>
      </PullToRefresh>

      <LibraryPagination
        v-if="totalPages > 1"
        :page="data.page"
        :total-pages="totalPages"
        :total="data.total"
        :library-total="data.libraryTotal"
        :per-page="data.perPage"
        i18n-prefix="music.pagination"
        @update:page="(page: number) => navigate({ page })"
      />
    </template>
    <div v-else-if="library.isPending.value" class="d-flex justify-center pa-8">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <MusicAddDialog v-model="addOpen" :slug="slug" @added="onAdded" @show="openArtist" />
  </v-container>
</template>

<style scoped>
.music-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.music-toolbar__search {
  flex: 1 1 260px;
  max-width: 420px;
}
.music-toolbar__filters {
  flex: 0 1 auto;
  min-width: 0;
}
.music-toolbar__sort {
  flex: 0 0 200px;
  margin-left: auto;
}
.music-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 22px 18px;
  transition: opacity 0.15s;
}
.music-grid--loading {
  opacity: 0.6;
}
@media (max-width: 959px) {
  .music-toolbar__filters {
    flex: 1 1 100%;
  }
  .music-toolbar__sort {
    flex: 1 1 100%;
  }
}
/* Mobile : deux colonnes (comme `B2-Films`). */
@media (max-width: 599px) {
  .music-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px 12px;
  }
}
</style>
