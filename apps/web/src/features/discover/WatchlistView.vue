<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Watchlist (`decouverte/watchlist.html.twig`, routes n° 564 à 568) : filtre
// par type, recherche, tri (ajout, titre, note, année), note personnelle,
// retrait après confirmation ; un clic ouvre la fiche (`?detail=…`).
// Cinéma (design/cinema/DESIGN.md §4 bis, modèle Découvrir) : barre d'outils
// de la bibliothèque (recherche, type en segmenté, tri à droite), grille
// d'affiches avec l'état en bibliothèque en badge, note et actions dessous.
import type { WatchlistItem } from '@hubarr/shared';
import {
  msDelete,
  msEditNote,
  msMovie,
  msSearch,
  msStarFill,
  msTv,
} from '../../components/symbols';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import DiscoverHeader from './DiscoverHeader.vue';
import DiscoverPoster from './DiscoverPoster.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import { STATUS_COLORS } from '../../components/ds/status';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import EmptyState from '../../components/EmptyState.vue';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import { useNotifyStore } from '../../app/stores/notify';
import { cardStatus, discoverApi, discoverKeys } from './discover-api';
import TmdbDetailDialog from './TmdbDetailDialog.vue';
import { useRouteDetail } from './useRouteDetail';

const { t, n } = useI18n();
const { smAndDown } = useDisplay();
const notify = useNotifyStore();
const client = useQueryClient();
const detail = useRouteDetail();

const list = useQuery({
  queryKey: discoverKeys.watchlist,
  queryFn: ({ signal }) => discoverApi.watchlist(signal),
  retry: false,
});
const typeFilter = ref<'all' | 'movie' | 'tv'>('all');
const term = ref<string | null>('');
const SORTS = [
  'added_desc',
  'added_asc',
  'title_asc',
  'title_desc',
  'vote_desc',
  'year_desc',
] as const;
const sort = ref<(typeof SORTS)[number]>('added_desc');
const sortItems = computed(() =>
  SORTS.map((value) => ({ value, title: t(`decouverte.watchlist.sort.${value}`) })),
);

/** Filtre et tri de la watchlist (logique de la page d'origine). */
const items = computed(() => {
  const needle = (term.value ?? '').trim().toLowerCase();
  const rows = (list.data.value?.items ?? []).filter(
    (w) =>
      (typeFilter.value === 'all' || w.type === typeFilter.value) &&
      (needle === '' || w.title.toLowerCase().includes(needle)),
  );
  const by: Record<(typeof SORTS)[number], (a: WatchlistItem, b: WatchlistItem) => number> = {
    added_desc: (a, b) => b.addedAt.localeCompare(a.addedAt),
    added_asc: (a, b) => a.addedAt.localeCompare(b.addedAt),
    title_asc: (a, b) => a.title.localeCompare(b.title),
    title_desc: (a, b) => b.title.localeCompare(a.title),
    vote_desc: (a, b) => (b.vote ?? 0) - (a.vote ?? 0),
    year_desc: (a, b) => (b.year ?? 0) - (a.year ?? 0),
  };
  return [...rows].sort(by[sort.value]);
});

/** État en bibliothèque (badge de l'affiche, comme dans Découvrir). */
const statusOf = (item: WatchlistItem) => ({
  inLibrary: item.inLibrary,
  libStatus: null,
  requested: false,
});
/** Méta sous l'affiche : type, année, note. */
const meta = (item: WatchlistItem) =>
  [
    t(item.type === 'tv' ? 'decouverte.watchlist.type_tv' : 'decouverte.watchlist.type_film'),
    item.year ? String(item.year) : null,
    item.vote && item.vote > 0
      ? n(item.vote, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
      : null,
  ]
    .filter((part) => part !== null)
    .join(' · ');

const refresh = () => {
  void client.invalidateQueries({ queryKey: discoverKeys.watchlist });
  void client.invalidateQueries({ queryKey: discoverKeys.watchlistStatus });
  void client.invalidateQueries({ queryKey: ['dashboard', 'page'] });
};

// Note personnelle.
const editing = ref<WatchlistItem | null>(null);
const notes = ref('');
const notesOpen = computed({
  get: () => editing.value !== null,
  set: (value) => {
    if (!value) editing.value = null;
  },
});
function editNotes(item: WatchlistItem): void {
  editing.value = item;
  notes.value = item.notes ?? '';
}
const saveNotes = useMutation({
  mutationFn: () =>
    discoverApi.watchlistNotes(
      editing.value?.id ?? 0,
      notes.value.trim() === '' ? null : notes.value,
    ),
  onSuccess: () => {
    notify.success('decouverte.watchlist.notes_saved_toast');
    editing.value = null;
    refresh();
  },
  onError: () => {
    notify.error('decouverte.modal.network_error');
  },
});

// Retrait.
const removing = ref<WatchlistItem | null>(null);
const confirmOpen = ref(false);
function askRemove(item: WatchlistItem): void {
  removing.value = item;
  confirmOpen.value = true;
}
const remove = useMutation({
  mutationFn: (id: number) => discoverApi.watchlistRemove(id),
  onSuccess: () => {
    notify.success('decouverte.watchlist.removed_toast');
    refresh();
  },
  onError: () => {
    notify.error('decouverte.modal.network_error');
  },
});
</script>

<template>
  <v-container fluid class="hb-page" data-test="watchlist-view">
    <DiscoverHeader :title="t('decouverte.watchlist.title')" />
    <ServiceDownBanner service="tmdb" />
    <div class="watchlist-toolbar mb-4">
      <v-filter-field
        v-model="term"
        :prepend-inner-icon="msSearch"
        :placeholder="t('decouverte.watchlist.search_placeholder')"
        :aria-label="t('decouverte.watchlist.search_placeholder')"
        variant="outlined"
        clearable
        class="watchlist-toolbar__search"
      />
      <SegmentedControl
        v-model="typeFilter"
        :options="[
          { value: 'all', label: t('decouverte.watchlist.filter_all') },
          { value: 'movie', label: t('decouverte.watchlist.filter_movies') },
          { value: 'tv', label: t('decouverte.watchlist.filter_tv') },
        ]"
      />
      <v-filter-select
        v-model="sort"
        :items="sortItems"
        variant="outlined"
        class="watchlist-toolbar__sort"
        :label="t('decouverte.filters.sort')"
      />
    </div>

    <v-progress-linear v-if="list.isFetching.value" indeterminate color="primary" class="mb-2" />
    <EmptyState
      v-if="list.data.value && list.data.value.items.length === 0"
      :icon="msStarFill"
      :title="t('decouverte.watchlist.empty_title')"
    >
      <v-btn :to="{ name: 'tmdb' }" color="primary" variant="tonal">{{
        t('sidebar.nav.discovery')
      }}</v-btn>
    </EmptyState>

    <div class="hb-poster-grid hb-poster-cols" data-test="watchlist-grid">
      <DiscoverPoster
        v-for="item in items"
        :key="item.id"
        :title="item.title"
        :image="item.poster"
        :icon="item.type === 'tv' ? msTv : msMovie"
        :meta="meta(item)"
        :data-test="`watchlist-item-${item.tmdbId}`"
        @open="detail = { type: item.type, id: item.tmdbId }"
      >
        <template #overlay>
          <StatusChip
            overlay
            tinted
            :color="STATUS_COLORS[cardStatus(statusOf(item)).kind]"
            :size="smAndDown ? 'small' : undefined"
            :label="t(cardStatus(statusOf(item)).key)"
            class="discover-poster__badge"
          />
        </template>
        <div v-if="item.notes" class="watchlist-notes text-truncate" :title="item.notes">
          {{ item.notes }}
        </div>
        <div class="watchlist-actions">
          <v-btn
            :icon="msEditNote"
            size="small"
            variant="text"
            :aria-label="t('decouverte.watchlist.notes_title')"
            data-test="watchlist-notes"
            @click="editNotes(item)"
          />
          <v-btn
            :icon="msDelete"
            size="small"
            variant="text"
            color="error"
            :aria-label="t('common.action.delete')"
            data-test="watchlist-remove"
            @click="askRemove(item)"
          />
        </div>
      </DiscoverPoster>
    </div>

    <ResponsiveDialog v-model="notesOpen" :title="t('decouverte.watchlist.notes_title')">
      <v-textarea
        v-model="notes"
        :placeholder="t('decouverte.watchlist.notes_placeholder')"
        auto-grow
        rows="3"
        data-test="notes-field"
      />
      <template #actions>
        <v-btn variant="text" @click="notesOpen = false">{{
          t('decouverte.watchlist.notes_cancel')
        }}</v-btn>
        <v-btn
          color="primary"
          :loading="saveNotes.isPending.value"
          data-test="notes-save"
          @click="saveNotes.mutate()"
          >{{ t('decouverte.watchlist.notes_save') }}</v-btn
        >
      </template>
    </ResponsiveDialog>
    <ConfirmDialog
      v-model="confirmOpen"
      :message="t('decouverte.watchlist.remove_confirm', { title: removing?.title ?? '' })"
      danger
      @confirm="removing && remove.mutate(removing.id)"
    />
    <TmdbDetailDialog v-model="detail" />
  </v-container>
</template>

<style scoped>
.watchlist-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.watchlist-toolbar__search {
  flex: 1 1 260px;
  max-width: 420px;
}
.watchlist-toolbar__sort {
  flex: 0 0 220px;
  margin-left: auto;
}
.watchlist-notes {
  margin-top: 2px;
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
  font-style: italic;
}
.watchlist-actions {
  display: flex;
  justify-content: space-between;
  margin-inline: -8px;
}
@media (max-width: 959px) {
  .watchlist-toolbar__search,
  .watchlist-toolbar__sort {
    flex: 1 1 100%;
    max-width: none;
  }
}
</style>
