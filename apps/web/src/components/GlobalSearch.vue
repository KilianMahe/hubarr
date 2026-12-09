<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Recherche globale (`#global-search-wrap` de `base.html.twig`, routes n° 232
// et 233) : loupe de l'en-tête de la barre latérale, à côté de la cloche
// (`sidebar`, design/cinema/DESIGN.md §3, ticket #330), champ « Rechercher… »
// du widget Recherche rapide (`field`), ou loupe de la zone de salutation
// mobile et de la page Plus ; fenêtre en haut de l'écran sur
// grand écran, plein écran sur mobile (capture `MobileSearch`) ; Ctrl+K
// l'ouvre (barre latérale). Saisie différée de 300 ms (2 caractères),
// bibliothèques locales puis recherche en ligne Radarr/Sonarr ; recherches
// récentes (navigateur) ; navigation au clavier.
//
// Lot 37 : bibliothèques locales tolérantes aux fautes (films, séries,
// artistes Lidarr, livres Chaptarr), filtres de type et d'état en puces,
// puce de l'année reconnue en fin de requête (retirable), carte du meilleur
// résultat en tête et « Vouliez-vous dire… » quand rien ne correspond. Un film
// ou une série ouvre l'aperçu rapide (bibliothèque ou TMDB), ou l'ajout rapide
// s'il n'a pas de fiche TMDB ; un artiste ou un livre ouvre sa fiche.
import type {
  LocalSearchHit,
  LocalSearchState,
  LocalSearchTypeFilter,
  OnlineSearchHit,
} from '@hubarr/shared';
import { msClose, msHistory, msLibraryMusic, msMenuBook, msMovie, msSearch, msTv } from './symbols';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { openQuickAdd, openQuickLook } from '../app/overlays';
import { defaultInstance, isConfigured, serviceLabel } from '../app/services';
import { useSessionStore } from '../app/stores/session';
import {
  HIT_SERVICE,
  RECENT_SEARCH_KEY,
  SEARCH_DEBOUNCE_MS,
  addRecentSearch,
  isBestHit,
  loadRecentSearches,
  resolvedFromHit,
  searchApi,
  withoutYear,
} from '../features/search/search';
import ServiceDot from './ds/ServiceDot.vue';

type Hit = (LocalSearchHit & { kind: 'local' }) | (OnlineSearchHit & { kind: 'online' });

// `sidebar` : loupe de la barre latérale (dépliée ou en rail), porteuse du
// raccourci Ctrl+K. `field` : champ en pilule (widget de l'accueil).
// `noShortcut` : bouton en double de celui de la barre latérale, sans second
// raccourci Ctrl+K.
const props = defineProps<{ sidebar?: boolean; field?: boolean; noShortcut?: boolean }>();
const { t } = useI18n();
const router = useRouter();
const { mdAndUp } = useDisplay();
const session = useSessionStore();

const term = ref<string | null>('');
const open = ref(false);
const typeFilter = ref<LocalSearchTypeFilter>('all');
const stateFilter = ref<LocalSearchState>('all');
const local = ref<LocalSearchHit[]>([]);
const suggestion = ref<string | null>(null);
const year = ref<number | null>(null);
const online = ref<OnlineSearchHit[]>([]);
const loading = ref(false);
const onlineLoading = ref(false);
const recent = ref<string[]>(loadRecentSearches());
const selected = ref(-1);

const configured = (id: 'radarr' | 'sonarr' | 'lidarr' | 'chaptarr') =>
  isConfigured(session.services, id);
const hasOnline = computed(() => configured('radarr') || configured('sonarr'));
// Instances lisibles par le compte (bootstrap filtré par ses droits).
const available = computed(() => hasOnline.value || configured('lidarr') || configured('chaptarr'));
/** Slug transmis à l'API : instance Radarr par défaut (recherche en ligne), sinon Sonarr. */
const slug = computed(
  () =>
    defaultInstance(session.services, 'radarr')?.slug ??
    defaultInstance(session.services, 'sonarr')?.slug ??
    'all',
);
/** Puces de type : seulement les services configurés et lisibles. */
const typeChips = computed(() =>
  (
    [
      ['all', 'topbar.search.filter.all', true],
      ['film', 'topbar.search.filter.films', configured('radarr')],
      ['serie', 'topbar.search.filter.series', configured('sonarr')],
      ['artiste', 'topbar.search.filter.music', configured('lidarr')],
      ['livre', 'topbar.search.filter.books', configured('chaptarr')],
    ] as const
  ).filter(([, , shown]) => shown),
);
const STATE_CHIPS = [
  ['all', 'topbar.search.state.all'],
  ['available', 'topbar.search.state.available'],
  ['missing', 'topbar.search.state.missing'],
] as const;

// En ligne : films et séries non filtrés par état (rien n'y est encore téléchargé).
const onlineShown = computed(() =>
  stateFilter.value !== 'all'
    ? []
    : online.value.filter((h) => typeFilter.value === 'all' || typeFilter.value === h.type),
);
const best = computed(() => (isBestHit(local.value[0]) ? local.value[0] : undefined));
const restLocal = computed(() => (best.value ? local.value.slice(1) : local.value));
/** Ordre de la navigation au clavier : meilleur résultat, bibliothèque, en ligne. */
const ordered = computed<Hit[]>(() => [
  ...local.value.map((h) => ({ ...h, kind: 'local' as const })),
  ...onlineShown.value.map((h) => ({ ...h, kind: 'online' as const })),
]);
const query = computed(() => (term.value ?? '').trim());
const searching = computed(() => loading.value || onlineLoading.value);

let timer: ReturnType<typeof setTimeout> | undefined;
let controller: AbortController | null = null;
function reset(): void {
  local.value = [];
  online.value = [];
  suggestion.value = null;
  year.value = null;
}
function schedule(delay: number): void {
  clearTimeout(timer);
  controller?.abort();
  selected.value = -1;
  if (query.value.length < 2) {
    reset();
    loading.value = false;
    onlineLoading.value = false;
    return;
  }
  timer = setTimeout(() => void run(query.value), delay);
}
watch(term, () => {
  schedule(SEARCH_DEBOUNCE_MS);
});
watch([typeFilter, stateFilter], () => {
  schedule(0);
});

async function run(q: string): Promise<void> {
  controller = new AbortController();
  const signal = controller.signal;
  loading.value = true;
  try {
    const result = await searchApi.local(
      slug.value,
      q,
      { type: typeFilter.value, state: stateFilter.value },
      signal,
    );
    local.value = result.items;
    suggestion.value = result.suggestion;
    year.value = result.year;
    loading.value = false;
    const wantsOnline =
      hasOnline.value &&
      stateFilter.value === 'all' &&
      (typeFilter.value === 'all' || typeFilter.value === 'film' || typeFilter.value === 'serie');
    if (wantsOnline) {
      onlineLoading.value = true;
      online.value = await searchApi.online(slug.value, q, signal).catch(() => []);
    } else {
      online.value = [];
    }
    if (local.value.length || online.value.length) remember(q);
  } catch {
    // Requête annulée par une saisie plus récente, ou échec : liste vide.
  } finally {
    if (!signal.aborted) {
      loading.value = false;
      onlineLoading.value = false;
    }
  }
}
function remember(q: string): void {
  recent.value = addRecentSearch(recent.value, q);
  localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(recent.value));
}
function forget(q: string): void {
  recent.value = recent.value.filter((r) => r !== q);
  localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(recent.value));
}
function clearYear(): void {
  if (year.value !== null) term.value = withoutYear(query.value, year.value);
}

function choose(hit: Hit): void {
  open.value = false;
  if (hit.kind === 'local') {
    if (hit.type === 'artiste' && hit.instance) {
      void router.push({ name: 'lidarr-artist', params: { slug: hit.instance.slug, id: hit.id } });
    } else if (hit.type === 'livre') {
      void router.push({ name: 'chaptarr-book', params: { id: hit.id } });
    } else if (hit.type === 'film' || hit.type === 'serie') {
      openQuickLook({
        kind: 'library',
        type: hit.type === 'film' ? 'movie' : 'series',
        slug: hit.instance?.slug ?? '',
        id: hit.id,
      });
    }
    return;
  }
  if (!hit.inLibrary && hit.tmdbId === null) {
    openQuickAdd({ media: resolvedFromHit(hit, session.services) });
    return;
  }
  const tmdbId = hit.tmdbId ?? (hit.type === 'film' ? hit.id : null);
  if (tmdbId !== null && isConfigured(session.services, 'tmdb')) {
    openQuickLook({ kind: 'tmdb', type: hit.type === 'film' ? 'movie' : 'tv', id: tmdbId });
  } else {
    openQuickAdd({ media: resolvedFromHit(hit, session.services) });
  }
}
function onKeydown(event: KeyboardEvent): void {
  const count = ordered.value.length;
  if (event.key === 'ArrowDown' && count) {
    event.preventDefault();
    selected.value = (selected.value + 1) % count;
  } else if (event.key === 'ArrowUp' && count) {
    event.preventDefault();
    selected.value = (selected.value - 1 + count) % count;
  } else if (event.key === 'Enter' && selected.value >= 0) {
    event.preventDefault();
    const hit = ordered.value[selected.value];
    if (hit) choose(hit);
  } else if (event.key === 'Escape') {
    open.value = false;
  }
}
function onGlobalKey(event: KeyboardEvent): void {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && available.value) {
    event.preventDefault();
    open.value = true;
  }
}
const sidebarLabel = computed(
  () => `${t('topbar.search.label')} (${t('topbar.search.shortcut_hint')})`,
);
function openSearch(): void {
  open.value = true;
}
// Un seul raccourci : celui de la barre latérale (la loupe mobile n'en a pas).
onMounted(() => {
  if (props.sidebar && !props.noShortcut) window.addEventListener('keydown', onGlobalKey);
});
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKey);
  clearTimeout(timer);
  controller?.abort();
});

const isSelected = (hit: LocalSearchHit | OnlineSearchHit, kind: Hit['kind']) => {
  const current = ordered.value[selected.value];
  return current?.kind === kind && current.type === hit.type && current.id === hit.id;
};
const TYPE_ICON = { film: msMovie, serie: msTv, artiste: msLibraryMusic, livre: msMenuBook };
/** Source affichée : instance, ou nom du service pour Chaptarr (instance unique). */
const sourceOf = (hit: LocalSearchHit) => hit.instance?.name ?? serviceLabel(HIT_SERVICE[hit.type]);
/** Méta d'un résultat local : année, auteur ou précision, état. */
const localMeta = (hit: LocalSearchHit) =>
  [
    hit.year,
    hit.detail,
    t(hit.hasFile ? 'topbar.search.state_label.available' : 'topbar.search.state_label.missing'),
  ]
    .filter((part) => part !== null && part !== '')
    .join(' · ');
</script>

<template>
  <div v-if="available" class="d-flex align-center">
    <!-- Champ en pilule « Rechercher… Ctrl+K » (widget Recherche rapide) -->
    <button
      v-if="field"
      type="button"
      class="sidebar-search"
      :aria-label="t('topbar.search.label')"
      data-test="global-search-open"
      @click="openSearch"
    >
      <v-icon :icon="msSearch" size="18" />
      <span class="sidebar-search__label">{{ t('sidebar.search') }}</span>
      <kbd class="sidebar-search__kbd num">{{ t('topbar.search.shortcut_hint') }}</kbd>
    </button>
    <!-- Barre latérale (dépliée ou en rail) : loupe à côté de la cloche,
         raccourci Ctrl+K dans l'infobulle et le nom accessible. -->
    <v-btn
      v-else-if="sidebar"
      :icon="msSearch"
      :aria-label="sidebarLabel"
      :title="sidebarLabel"
      aria-keyshortcuts="Control+K Meta+K"
      data-test="global-search-open"
      @click="openSearch"
    />
    <v-btn
      v-else
      :icon="msSearch"
      :aria-label="t('topbar.search.label')"
      data-test="global-search-open"
      @click="openSearch"
    />
    <!-- Grand écran : fenêtre en haut de l'écran ; mobile : plein écran -->
    <v-dialog
      v-model="open"
      :fullscreen="!mdAndUp"
      :max-width="mdAndUp ? 680 : undefined"
      scrollable
      :transition="mdAndUp ? 'dialog-transition' : 'dialog-bottom-transition'"
      :content-class="mdAndUp ? 'global-search-dialog' : undefined"
    >
      <v-card>
        <div class="d-flex align-center pa-3 ga-1">
          <v-text-field
            v-model="term"
            autofocus
            :placeholder="t('topbar.search.placeholder')"
            :aria-label="t('topbar.search.label')"
            :prepend-inner-icon="msSearch"
            :loading="loading"
            hide-details
            clearable
            data-test="global-search"
            @keydown="onKeydown"
          />
          <v-btn
            :icon="msClose"
            variant="text"
            :aria-label="t('common.action.close')"
            data-test="dialog-close"
            @click="open = false"
          />
        </div>
        <!-- Filtres en ligne : type, état, année reconnue -->
        <div v-if="query.length >= 2" class="search-filters px-3 pb-2" data-test="search-filters">
          <v-chip-group v-model="typeFilter" mandatory selected-class="text-primary">
            <v-chip
              v-for="[value, label] in typeChips"
              :key="value"
              :value="value"
              size="small"
              filter
              :data-test="`search-type-${value}`"
              >{{ t(label) }}</v-chip
            >
          </v-chip-group>
          <div class="d-flex align-center ga-2">
            <v-chip-group v-model="stateFilter" mandatory selected-class="text-primary">
              <v-chip
                v-for="[value, label] in STATE_CHIPS"
                :key="value"
                :value="value"
                size="small"
                filter
                :data-test="`search-state-${value}`"
                >{{ t(label) }}</v-chip
              >
            </v-chip-group>
            <v-chip
              v-if="year !== null"
              size="small"
              color="primary"
              variant="tonal"
              closable
              :close-label="t('topbar.search.year_remove', { year })"
              data-test="search-year"
              @click:close="clearYear"
              >{{ t('topbar.search.year_chip', { year }) }}</v-chip
            >
          </div>
        </div>
        <v-divider />
        <v-card-text class="pa-0" data-test="global-search-results">
          <template v-if="query.length < 2">
            <v-list v-if="recent.length" density="compact">
              <v-list-subheader>{{ t('topbar.search.recent') }}</v-list-subheader>
              <v-list-item
                v-for="q in recent"
                :key="q"
                :title="q"
                :prepend-icon="msHistory"
                @click="term = q"
              >
                <template #append>
                  <v-btn
                    :icon="msClose"
                    size="x-small"
                    variant="text"
                    :aria-label="t('topbar.search.forget')"
                    @click.stop="forget(q)"
                  />
                </template>
              </v-list-item>
            </v-list>
            <div v-else class="pa-4 text-body-small text-muted">
              {{ t('topbar.search.placeholder_short') }}
            </div>
          </template>
          <template v-else>
            <!-- Meilleur résultat : carte en tête -->
            <div v-if="best" class="px-3 pb-1">
              <v-list-subheader class="px-0">{{ t('topbar.search.best') }}</v-list-subheader>
              <v-card
                variant="outlined"
                class="search-best"
                :class="{ 'search-best--active': isSelected(best, 'local') }"
                data-test="search-best"
                @click="choose({ ...best, kind: 'local' })"
              >
                <div class="d-flex align-center ga-3 pa-3">
                  <v-avatar rounded="sm" size="72" color="surface-alt">
                    <v-img v-if="best.poster" :src="best.poster" cover />
                    <v-icon v-else :icon="TYPE_ICON[best.type]" size="28" />
                  </v-avatar>
                  <div class="search-best__body">
                    <div class="text-title-medium text-truncate">{{ best.title }}</div>
                    <div class="d-flex align-center ga-1 text-body-small text-muted">
                      <ServiceDot :service="HIT_SERVICE[best.type]" />
                      <span class="text-truncate"
                        >{{ t(`topbar.search.type.${best.type}`) }} · {{ sourceOf(best) }} ·
                        {{ localMeta(best) }}</span
                      >
                    </div>
                  </div>
                  <v-chip
                    v-if="best.subtitle"
                    size="x-small"
                    :color="best.subtitle.state === 'missing' ? 'warning' : 'success'"
                    :title="
                      t(
                        best.subtitle.state === 'missing'
                          ? 'bazarr.badge.missing'
                          : 'bazarr.badge.complete',
                      )
                    "
                    >{{ best.subtitle.state === 'missing' ? best.subtitle.count : '✓' }}</v-chip
                  >
                </div>
              </v-card>
            </div>
            <v-list density="compact" class="pt-0">
              <template v-if="restLocal.length">
                <v-list-subheader>{{ t('topbar.search.group_local') }}</v-list-subheader>
                <v-list-item
                  v-for="hit in restLocal"
                  :key="`local-${hit.type}-${hit.id}-${hit.instance?.slug ?? ''}`"
                  :active="isSelected(hit, 'local')"
                  data-test="search-hit-local"
                  @click="choose({ ...hit, kind: 'local' })"
                >
                  <template #prepend>
                    <v-avatar rounded="sm" size="40" color="surface-alt" class="me-2">
                      <v-img v-if="hit.poster" :src="hit.poster" cover />
                      <v-icon v-else :icon="TYPE_ICON[hit.type]" size="18" />
                    </v-avatar>
                  </template>
                  <v-list-item-title>{{ hit.title }}</v-list-item-title>
                  <v-list-item-subtitle class="d-flex align-center ga-1">
                    <ServiceDot :service="HIT_SERVICE[hit.type]" />
                    <span class="text-truncate">{{ sourceOf(hit) }} · {{ localMeta(hit) }}</span>
                  </v-list-item-subtitle>
                  <template #append>
                    <v-chip
                      v-if="hit.subtitle"
                      size="x-small"
                      :color="hit.subtitle.state === 'missing' ? 'warning' : 'success'"
                      :title="
                        t(
                          hit.subtitle.state === 'missing'
                            ? 'bazarr.badge.missing'
                            : 'bazarr.badge.complete',
                        )
                      "
                      >{{ hit.subtitle.state === 'missing' ? hit.subtitle.count : '✓' }}</v-chip
                    >
                  </template>
                </v-list-item>
              </template>
              <template v-if="onlineShown.length || onlineLoading">
                <v-list-subheader>{{ t('topbar.search.group_online') }}</v-list-subheader>
                <v-list-item
                  v-if="onlineLoading && !onlineShown.length"
                  :title="t('topbar.search.loading_online')"
                />
                <v-list-item
                  v-for="hit in onlineShown"
                  :key="`online-${hit.type}-${hit.id}`"
                  :active="isSelected(hit, 'online')"
                  data-test="search-hit-online"
                  @click="choose({ ...hit, kind: 'online' })"
                >
                  <template #prepend>
                    <v-avatar rounded="sm" size="40" color="surface-alt" class="me-2">
                      <v-img v-if="hit.poster" :src="hit.poster" cover />
                      <v-icon v-else :icon="TYPE_ICON[hit.type]" size="18" />
                    </v-avatar>
                  </template>
                  <v-list-item-title>{{ hit.title }}</v-list-item-title>
                  <v-list-item-subtitle>
                    {{ t(`topbar.search.type.${hit.type}`)
                    }}<template v-if="hit.year"> · {{ hit.year }}</template>
                  </v-list-item-subtitle>
                  <template #append>
                    <v-chip
                      size="x-small"
                      :color="hit.inLibrary ? 'success' : undefined"
                      variant="tonal"
                      >{{
                        t(
                          hit.inLibrary
                            ? 'topbar.search.in_library_badge'
                            : 'topbar.search.not_added_badge',
                        )
                      }}</v-chip
                    >
                  </template>
                </v-list-item>
              </template>
              <template v-if="!searching && ordered.length === 0">
                <v-list-item :title="t('topbar.search.empty')" data-test="search-empty" />
                <v-list-item
                  v-if="suggestion"
                  :prepend-icon="msSearch"
                  class="text-primary"
                  data-test="search-suggestion"
                  @click="term = suggestion"
                  >{{ t('topbar.search.did_you_mean', { title: suggestion }) }}</v-list-item
                >
              </template>
            </v-list>
          </template>
        </v-card-text>
      </v-card>
    </v-dialog>
  </div>
</template>

<style scoped>
.sidebar-search {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: var(--hb-touch-target);
  padding: 0 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-pill);
  background: rgb(var(--v-theme-surface-alt));
  color: rgb(var(--v-theme-muted));
  font: inherit;
  font-size: 0.875rem;
  cursor: pointer;
}
.sidebar-search:hover {
  color: rgb(var(--v-theme-on-surface));
}
.sidebar-search:focus-visible {
  outline: var(--hb-focus-ring);
  outline-offset: var(--hb-focus-offset);
}
.sidebar-search__label {
  flex: 1 1 auto;
  text-align: left;
}
.sidebar-search__kbd {
  padding: 2px 6px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 6px;
  font: inherit;
  font-size: var(--hb-text-micro);
}
/* Puces de type et d'état : deux rangées défilantes, serrées. */
.search-filters :deep(.v-chip-group) {
  padding-block: 2px;
}
.search-best {
  border-color: rgba(var(--v-border-color), var(--v-border-opacity));
}
.search-best--active,
.search-best:focus-visible {
  border-color: rgb(var(--v-theme-primary));
}
.search-best__body {
  flex: 1 1 auto;
  min-width: 0;
}
/* Fenêtre de recherche ancrée en haut de l'écran plutôt qu'au centre. */
:global(.global-search-dialog) {
  align-self: flex-start;
  margin-top: 10vh;
}
</style>
