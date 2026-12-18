<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Page Audible (#459, `/audible`) : trois onglets gardés dans l'URL
// (`?onglet=`), quatre avec la file d'attente des livres audio. Suivis : bibliothèque des séries et livres suivis par le
// compte, sur le modèle des Séries (#532) : recherche, filtre en puces avec
// compteurs (séries, livres, avec tomes à venir) et tri, gardés dans l'URL
// (`q`, `filtre`, `tri`) ; vues grille (couverture carrée, puce tomes
// sortis / connus ou état du livre, barre des tomes sortis, prochain tome),
// mur, étendue et tableau (préférence du compte, #558). À venir (#482) : les 15 prochains tomes annoncés des
// suivis, les plus proches d'abord et ceux à date inconnue à la fin. Sorties :
// les 15 derniers tomes sortis. Ces deux listes en carte Cinéma
// (design/cinema/DESIGN.md §4 bis). File d'attente (#539, compte qui lit
// Prowlarr et le client de la chaîne) : `AudiobookQueuePanel`. Un suivi ou une sortie ouvre la fiche du
// suivi (`/audible/:id`). En tête : « Suivre » (recherche) et « Tout
// vérifier » ; mode sélection (bouton, appui long ; Maj+clic pour une plage)
// et modification en masse de la surveillance (#544) ; rappel vers le Profil
// tant qu'aucun appareil ne reçoit les
// notifications. L'ancien lien `?suivi=<id>` redirige vers la fiche.
// Audible est rangé dans la famille Livres (menu, sélecteur de l'en-tête).
import type { AudibleFollowsMonitor } from '@hubarr/shared';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { notifyError } from '../../app/api/error-toast';
import { useFormat } from '../../app/format';
import { useDetailTab } from '../../app/detail-tab';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import ServiceFamilySwitcher from '../../components/ServiceFamilySwitcher.vue';
import { shownBookServices } from '../../app/services';
import DetailTabs from '../../components/ds/DetailTabs.vue';
import BulkActionBar from '../../components/ds/BulkActionBar.vue';
import FilterChips from '../../components/ds/FilterChips.vue';
import PageHeader from '../../components/ds/PageHeader.vue';
import PosterCard from '../../components/ds/PosterCard.vue';
import SubPageHead from '../../components/ds/SubPageHead.vue';
import ViewModeMenu from '../../components/ds/ViewModeMenu.vue';
import {
  msAdd,
  msCheckBox,
  msClose,
  msEventUpcoming,
  msHeadphones,
  msHistory,
  msOpenInNew,
  msSearch,
  msSync,
  msWarning,
} from '../../components/symbols';
import { vLongPress } from '../../app/long-press';
import { useFabQueryAction, useTopBarSearch } from '../../app/service-chrome';
import { bookViewOptions, initialBookViewMode } from '../books/view-modes';
import AudibleBulkEditDialog from './AudibleBulkEditDialog.vue';
import AudibleFollowListItem from './AudibleFollowListItem.vue';
import AudibleFollowTable from './AudibleFollowTable.vue';
import AudibleSearchDialog from './AudibleSearchDialog.vue';
import AudiobookQueuePanel from './AudiobookQueuePanel.vue';
import {
  audibleImageUrl,
  latestReleases,
  releaseCountdown,
  upcomingReleases,
  type AudibleRelease,
  useAudibleActions,
  useAudibleFollows,
} from './audible-api';
import { toggleSelection } from '../movies/library';
import {
  AUDIBLE_LIBRARY_FILTERS,
  AUDIBLE_LIBRARY_SORTS,
  DEFAULT_AUDIBLE_LIBRARY_QUERY,
  audibleFilterCounts,
  audibleLibrary,
  audibleQueryFromRoute,
  audibleRouteQueryOf,
  followNext,
  followProgress,
  followStatus,
  type AudibleLibraryFilter,
  type AudibleLibraryQuery,
  type AudibleLibrarySort,
} from './library';

const { t, locale } = useI18n();
const format = useFormat();
const notify = useNotifyStore();
const session = useSessionStore();
const { smAndDown, mdAndUp } = useDisplay();
const follows = useAudibleFollows();
const { check, monitorMany } = useAudibleActions();
/** Autres services de livres affichés : sélecteur Chaptarr / BookOrbit / Audible. */
const switchable = computed(() => shownBookServices(session.services).length > 1);

const data = computed(() => follows.data.value);
/** Aucun appareil ni canal ne recevrait une sortie Audible pour ce compte. */
const unreached = computed(
  () =>
    data.value !== undefined &&
    data.value.recipients.devices + data.value.recipients.channels === 0,
);
const list = computed(() => data.value?.follows ?? []);
const searchOpen = ref(false);
// Mobile : le bouton flottant « Suivre » (`AUDIBLE_FAB`) ouvre la recherche.
useFabQueryAction('follow', () => (searchOpen.value = true));
const route = useRoute();
const router = useRouter();

/** Fiche d'un suivi (`/audible/:id`). */
function openFollow(id: number): void {
  void router.push({ name: 'audible-follow', params: { id: String(id) } });
}
/** Fiche d'un tome (onglets « À venir » et « Sorties »). */
function openBook(id: number, asin: string): void {
  void router.push({ name: 'audible-book', params: { id: String(id), asin } });
}

// Ancien lien `?suivi=<id>` (Calendrier, favoris) : redirigé vers la fiche.
const linked = Number(route.query.suivi);
if (Number.isInteger(linked) && linked > 0)
  void router.replace({ name: 'audible-follow', params: { id: String(linked) } });

// File d'attente des livres audio (#539) : onglet ouvert au compte qui la lit.
const TABS = computed(() =>
  follows.data.value?.audiobooksQueue === true
    ? (['follows', 'upcoming', 'releases', 'queue'] as const)
    : (['follows', 'upcoming', 'releases'] as const),
);
const tab = useDetailTab<'follows' | 'upcoming' | 'releases' | 'queue'>(TABS);

// ── Bibliothèque des suivis (#532) ──────────────────────────────────────────

const query = computed<AudibleLibraryQuery>(() => audibleQueryFromRoute(route.query));
// Recherche : appliquée à chaque frappe, écrite dans l'URL après 300 ms.
const search = ref(query.value.q);
let searchTimer: ReturnType<typeof setTimeout> | undefined;
function navigate(next: AudibleLibraryQuery): void {
  void router.replace({ query: audibleRouteQueryOf(route.query, next) });
}
function patch(change: Partial<AudibleLibraryQuery>): void {
  navigate({ ...query.value, q: search.value, ...change });
}
function onSearch(value: string | null): void {
  search.value = value ?? '';
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    if (search.value.trim() !== query.value.q) patch({ q: search.value });
  }, 300);
}
onBeforeUnmount(() => {
  clearTimeout(searchTimer);
});
// Retour arrière ou lien : la saisie suit l'URL.
watch(
  () => query.value.q,
  (q) => {
    if (q !== search.value.trim()) search.value = q;
  },
);
// Sur mobile, la recherche est dans la barre du haut (comme les Séries).
useTopBarSearch(() =>
  smAndDown.value && tab.value === 'follows' && list.value.length > 0
    ? { value: search.value, placeholder: t('audible.library.search'), onInput: onSearch }
    : null,
);
function resetFilters(): void {
  clearTimeout(searchTimer);
  search.value = '';
  navigate({ ...DEFAULT_AUDIBLE_LIBRARY_QUERY, sort: query.value.sort });
}

const live = computed(() => ({ ...query.value, q: search.value.trim() }));
const shown = computed(() => audibleLibrary(list.value, live.value));
const counts = computed(() => audibleFilterCounts(list.value, live.value.q));
const filterOptions = computed(() =>
  AUDIBLE_LIBRARY_FILTERS.map((value) => ({
    value,
    label: t(`audible.library.filter.${value}`),
    count: counts.value[value],
  })),
);
const sortItems = computed(() =>
  AUDIBLE_LIBRARY_SORTS.map((value) => ({ value, title: t(`audible.library.sort.${value}`) })),
);

// Affichage (#558) : préférence du compte à chaque ouverture (`auto` : affiches
// sur grand écran, liste sur mobile) ; un changement ne vaut que pour la visite.
const viewMode = ref(
  initialBookViewMode(session.userPreferences.audibleView, mdAndUp.value ? 'grid' : 'extended'),
);
const viewOptions = computed(() => bookViewOptions(t));

// ── Sélection et modification en masse (#544) ──────────────────────────────

const selectMode = ref(false);
const selected = ref<Set<number>>(new Set());
let anchor: number | null = null;
const orderedIds = computed(() => shown.value.map((follow) => follow.id));
const selectedIds = computed(() => orderedIds.value.filter((id) => selected.value.has(id)));
const bulkOpen = ref(false);

function clearSelection(): void {
  selected.value = new Set();
  anchor = null;
}
function toggleSelectMode(): void {
  selectMode.value = !selectMode.value;
  if (!selectMode.value) clearSelection();
}
function onSelect(id: number, event: MouseEvent | KeyboardEvent): void {
  selected.value = toggleSelection(selected.value, orderedIds.value, id, anchor, event.shiftKey);
  if (!event.shiftKey || anchor === null) anchor = id;
}
function selectAll(): void {
  selected.value = new Set(orderedIds.value);
}
/** Appui long sur un suivi (mobile) : entre en sélection avec ce suivi. */
function startSelection(id: number): void {
  if (!selectMode.value) selectMode.value = true;
  selected.value = new Set([...selected.value, id]);
  anchor = id;
}
// Autres filtres ou autre onglet : la sélection repart de zéro.
watch(
  () => [live.value.q, live.value.filter, tab.value],
  () => {
    clearSelection();
    if (tab.value !== 'follows') selectMode.value = false;
  },
);

function saveBulk(changes: Omit<AudibleFollowsMonitor, 'ids'>): void {
  const ids = selectedIds.value;
  if (ids.length === 0) return;
  monitorMany.mutate(
    { ids, ...changes },
    {
      onSuccess: () => {
        notify.success('audible.bulk.saved', { count: ids.length });
        bulkOpen.value = false;
        selectMode.value = false;
        clearSelection();
      },
      onError: (error) => {
        notifyError(notify, error, t, 'audible.error.failed');
      },
    },
  );
}

function checkAll(): void {
  check.mutate(null, {
    onSuccess: () => {
      notify.success('audible.flash.checked');
    },
    onError: (error) => {
      notifyError(notify, error, t, 'audible.error.failed');
    },
  });
}

const tabs = computed(() =>
  TABS.value.map((value) => ({ value, label: t(`audible.tabs.${value}`) })),
);
/** Liste des onglets « À venir » et « Sorties ». */
const releaseSection = computed(() =>
  tab.value === 'upcoming'
    ? {
        key: 'upcoming',
        title: t('audible.releases.upcoming'),
        empty: t('audible.releases.upcoming_empty'),
        icon: msEventUpcoming,
        items: upcomingReleases(list.value),
      }
    : {
        key: 'recent',
        title: t('audible.releases.title'),
        empty: t('audible.releases.empty'),
        icon: msHistory,
        items: latestReleases(list.value),
      },
);

/** Ligne d'une sortie : « Tome 3 · titre », ou le titre seul. */
function releaseTitle(release: AudibleRelease): string {
  const { book } = release;
  return book.sequence === null
    ? book.title
    : `${t('audible.book.sequence', { sequence: book.sequence })} · ${book.title}`;
}

/** Date d'une sortie, ou « Date inconnue » pour un tome annoncé sans date. */
function releaseDate(release: AudibleRelease): string {
  const { book } = release;
  const date = book.state === 'unknown' ? null : format.date(book.releaseDate);
  return date ?? t('audible.book.state.unknown');
}

/**
 * Décompte d'une sortie annoncée à moins d'un mois (« dans 20 jours »), la
 * date restant au survol ; `null` au-delà, pour une date inconnue ou déjà passée.
 */
function releaseSoon(release: AudibleRelease): string | null {
  const { book } = release;
  return book.state === 'announced' ? releaseCountdown(book.releaseDate, locale.value) : null;
}
</script>

<template>
  <v-container fluid class="hb-page" data-test="audible-page">
    <ServiceDownBanner service="audible" />
    <!-- Famille Livres (#532), comme Chaptarr et BookOrbit : surtitre « Livres »
         et sélecteur des services (grand écran), « Livres » et sélecteur sous
         l'en-tête sur mobile. -->
    <PageHeader
      :service="smAndDown ? undefined : 'audible'"
      :title="smAndDown ? t('sidebar.nav.books') : t('audible.title')"
      :subtitle="smAndDown ? null : t('audible.subtitle')"
      :count="list.length"
    >
      <template #breadcrumb>
        <span>{{ t('sidebar.nav.books') }}</span>
        <template v-if="switchable">
          <span class="text-neutral" aria-hidden="true">/</span>
          <ServiceFamilySwitcher family="books" current="audible" />
        </template>
      </template>
      <template v-if="smAndDown && switchable" #below>
        <ServiceFamilySwitcher family="books" current="audible" />
      </template>
      <!-- Mobile : icône seule, le titre garde sa place (comme Monitoring). -->
      <v-btn
        :icon="smAndDown"
        :prepend-icon="smAndDown ? undefined : msSync"
        variant="outlined"
        :loading="check.isPending.value && check.variables.value === null"
        :disabled="list.length === 0"
        :aria-label="t('audible.action.check_all')"
        data-test="audible-check-all"
        @click="checkAll"
      >
        <v-icon v-if="smAndDown" :icon="msSync" />
        <template v-else>{{ t('audible.action.check_all') }}</template>
      </v-btn>
      <!-- Grand écran : « Suivre » dans l'en-tête ; mobile : bouton flottant. -->
      <v-btn
        v-if="!smAndDown"
        color="primary"
        variant="flat"
        :prepend-icon="msAdd"
        data-test="audible-follow-open"
        @click="searchOpen = true"
        >{{ t('audible.action.follow') }}</v-btn
      >
    </PageHeader>

    <v-progress-linear v-if="follows.isPending.value" indeterminate color="primary" />
    <EmptyState
      v-else-if="follows.isError.value"
      :icon="msWarning"
      :title="t('error.generic.message')"
    >
      <v-btn variant="tonal" @click="follows.refetch()">{{ t('common.action.retry') }}</v-btn>
    </EmptyState>
    <template v-else-if="data">
      <!-- Rien ne recevrait les sorties Audible (ni appareil abonné à l'événement,
           ni canal pour un administrateur) : rappel vers le Profil, et vers les
           canaux des Paramètres pour un administrateur. -->
      <v-alert
        v-if="unreached && list.length > 0"
        type="info"
        variant="tonal"
        density="compact"
        class="mb-4"
        data-test="audible-push-hint"
      >
        {{ t('audible.push_hint') }}
        <RouterLink :to="{ name: 'profile' }" class="hb-list-card__link">{{
          t('audible.push_link')
        }}</RouterLink>
        <!-- Espace explicite : le compilateur de Vue retire l'espace en tête
             d'un <template> qui suit un élément (« Notificationsou », #536). -->
        <template v-if="session.isAdmin">
          {{ ' ' }}{{ t('audible.push_channels_hint') }}
          <RouterLink
            :to="{ name: 'settings-notifications' }"
            class="hb-list-card__link"
            data-test="audible-push-channels-link"
            >{{ t('audible.push_channels_link') }}</RouterLink
          >
        </template>
      </v-alert>

      <DetailTabs v-model="tab" :tabs="tabs" class="mb-4" />

      <!-- Bibliothèque des suivis (#532), comme celle des Séries : recherche,
           filtre en puces avec compteurs, tri, affichage ; puis affiches,
           liste ou tableau. -->
      <section v-if="tab === 'follows'" class="mb-6" data-test="audible-follows">
        <EmptyState
          v-if="list.length === 0"
          :icon="msHeadphones"
          :title="t('audible.empty.title')"
          :text="t('audible.empty.text')"
        >
          <v-btn color="primary" variant="tonal" :prepend-icon="msAdd" @click="searchOpen = true">{{
            t('audible.action.follow')
          }}</v-btn>
        </EmptyState>
        <template v-else>
          <div class="audible-toolbar mb-4">
            <v-filter-field
              v-if="mdAndUp"
              :model-value="search"
              :prepend-inner-icon="msSearch"
              :placeholder="t('audible.library.search')"
              :aria-label="t('audible.library.search')"
              density="compact"
              variant="outlined"
              rounded="pill"
              hide-details
              clearable
              class="audible-toolbar__search"
              data-test="audible-search"
              @update:model-value="onSearch"
            />
            <FilterChips
              :model-value="query.filter"
              :options="filterOptions"
              :label="t('audible.library.filter_label')"
              test-prefix="audible-filter"
              class="audible-toolbar__filters"
              @update:model-value="(value: AudibleLibraryFilter) => patch({ filter: value })"
            />
            <div class="audible-toolbar__actions">
              <v-filter-select
                :model-value="query.sort"
                :items="sortItems"
                :label="t('audible.library.sort_label')"
                density="compact"
                variant="outlined"
                hide-details
                class="audible-toolbar__sort"
                data-test="audible-sort"
                @update:model-value="(value: AudibleLibrarySort) => patch({ sort: value })"
              />
              <ViewModeMenu
                v-model="viewMode"
                :options="viewOptions"
                :label="t('common.view_mode')"
                test-id="audible-view"
              />
              <v-btn
                :icon="smAndDown"
                :prepend-icon="smAndDown ? undefined : selectMode ? msClose : msCheckBox"
                :variant="selectMode ? 'flat' : 'outlined'"
                :color="selectMode ? 'primary' : undefined"
                :aria-pressed="selectMode"
                :aria-label="selectMode ? t('common.action.cancel') : t('audible.bulk.select_mode')"
                data-test="audible-select-mode"
                @click="toggleSelectMode"
              >
                <v-icon v-if="smAndDown" :icon="selectMode ? msClose : msCheckBox" />
                <template v-else>{{
                  selectMode ? t('common.action.cancel') : t('audible.bulk.select_mode')
                }}</template>
              </v-btn>
            </div>
          </div>

          <EmptyState
            v-if="shown.length === 0"
            inline
            :icon="msSearch"
            :title="t('audible.library.no_match')"
            data-test="audible-no-match"
          >
            <v-btn variant="tonal" data-test="audible-reset-filters" @click="resetFilters">{{
              t('audible.library.reset')
            }}</v-btn>
          </EmptyState>
          <div
            v-else-if="viewMode === 'grid' || viewMode === 'wall'"
            class="hb-library-grid"
            :class="{ 'hb-library-grid--wall': viewMode === 'wall' }"
            data-test="audible-grid"
          >
            <PosterCard
              v-for="follow in shown"
              :key="follow.id"
              v-long-press="() => startSelection(follow.id)"
              square
              :compact="viewMode === 'wall'"
              :select-mode="selectMode"
              :selected="selected.has(follow.id)"
              :title="follow.title"
              :subtitle="followNext(t, format.date, follow) ?? follow.authors"
              :image="audibleImageUrl(follow.image)"
              :status="followStatus(t, follow)"
              :progress="followProgress(follow)"
              data-test="audible-follow"
              :data-error="follow.lastError === null ? undefined : follow.lastError"
              @open="openFollow(follow.id)"
              @select="onSelect(follow.id, $event)"
            />
          </div>
          <v-card
            v-else-if="viewMode === 'extended'"
            variant="flat"
            class="hb-library-list"
            data-test="audible-list"
          >
            <AudibleFollowListItem
              v-for="follow in shown"
              :key="follow.id"
              v-long-press="() => startSelection(follow.id)"
              :follow="follow"
              :select-mode="selectMode"
              :selected="selected.has(follow.id)"
              @open="openFollow(follow.id)"
              @select="onSelect(follow.id, $event)"
            />
          </v-card>
          <AudibleFollowTable
            v-else
            :follows="shown"
            :select-mode="selectMode"
            :selected="selected"
            @open="openFollow"
            @select="onSelect"
          />
        </template>
      </section>

      <AudiobookQueuePanel v-else-if="tab === 'queue'" />

      <!-- À venir : prochains tomes annoncés ; Sorties : derniers tomes sortis (15 chacun). -->
      <section
        v-else
        :key="releaseSection.key"
        class="mb-6"
        data-test="audible-releases"
        :data-section="releaseSection.key"
      >
        <SubPageHead :title="releaseSection.title" :count="releaseSection.items.length" />
        <EmptyState
          v-if="releaseSection.items.length === 0"
          inline
          :icon="releaseSection.icon"
          :title="releaseSection.empty"
        />
        <ul v-else class="hb-list-card">
          <li
            v-for="release in releaseSection.items"
            :key="`${release.follow.market}:${release.book.asin}`"
            class="hb-list-card__row hb-list-card__row--clickable"
            :data-test="releaseSection.key === 'upcoming' ? 'audible-upcoming' : 'audible-release'"
            @click="openBook(release.follow.id, release.book.asin)"
          >
            <span class="hb-list-card__thumb hb-list-card__thumb--cover" aria-hidden="true">
              <v-img
                v-if="release.book.image"
                :src="audibleImageUrl(release.book.image) ?? ''"
                cover
              />
              <v-icon v-else :icon="msHeadphones" size="22" />
            </span>
            <div class="hb-list-card__main">
              <div class="hb-list-card__line">
                <span class="hb-list-card__title">
                  <button
                    type="button"
                    class="hb-list-card__link audible-release__open"
                    @click.stop="openBook(release.follow.id, release.book.asin)"
                  >
                    {{ releaseTitle(release) }}
                  </button>
                </span>
                <a
                  :href="release.book.url"
                  target="_blank"
                  rel="noopener"
                  class="hb-list-card__link audible-release__link"
                  data-test="audible-release-link"
                  :aria-label="t('audible.action.open')"
                  :title="t('audible.action.open')"
                  @click.stop
                >
                  <v-icon :icon="msOpenInNew" size="16" />
                </a>
              </div>
              <div class="hb-list-card__line hb-list-card__line--wrap mt-1 audible-muted">
                <span v-if="release.follow.kind === 'series'">{{ release.follow.title }}</span>
                <span v-if="release.follow.authors">{{ release.follow.authors }}</span>
                <span
                  v-if="releaseSection.key === 'upcoming' && releaseSoon(release)"
                  class="num"
                  tabindex="0"
                  data-test="audible-release-countdown"
                >
                  {{ releaseSoon(release) }}
                  <v-tooltip activator="parent" location="top" :text="releaseDate(release)" />
                </span>
                <span v-else class="num" data-test="audible-release-date">{{
                  releaseDate(release)
                }}</span>
              </div>
            </div>
          </li>
        </ul>
      </section>
    </template>

    <BulkActionBar
      v-if="selectMode && tab === 'follows'"
      :count="selectedIds.length"
      :select-all-label="t('common.ds.select_all')"
      @clear="toggleSelectMode"
      @select-all="selectAll"
    >
      <v-btn
        size="small"
        variant="tonal"
        :disabled="selectedIds.length === 0"
        data-test="audible-bulk-edit"
        @click="bulkOpen = true"
        >{{ t('audible.bulk.edit') }}</v-btn
      >
    </BulkActionBar>
    <AudibleBulkEditDialog
      v-model="bulkOpen"
      :count="selectedIds.length"
      :loading="monitorMany.isPending.value"
      @save="saveBulk"
    />

    <AudibleSearchDialog
      v-model="searchOpen"
      :market="data?.market ?? 'us'"
      @followed="searchOpen = false"
    />
  </v-container>
</template>

<style scoped>
.audible-release__open {
  background: none;
  border: 0;
  padding: 0;
  font: inherit;
  color: inherit;
  text-align: start;
  cursor: pointer;
}
/* Lien externe en icône : zone tactile de 44 px centrée sur l'icône, sans
   agrandir la ligne (marges négatives), toujours dans la même colonne. */
.audible-release__link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  inline-size: var(--hb-touch-target);
  block-size: var(--hb-touch-target);
  margin-block: calc((var(--hb-touch-target) - 20px) / -2);
  overflow: visible;
  border-radius: 50%;
}
/* Mêmes colonnes que la grille de la bibliothèque des Séries. */
.audible-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.audible-toolbar__search {
  flex: 0 1 280px;
  min-width: 200px;
}
.audible-toolbar__filters {
  flex: 1 1 auto;
  min-width: 0;
}
.audible-toolbar__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-inline-start: auto;
}
.audible-toolbar__sort {
  width: 200px;
}
/* Mobile : puces sur toute la largeur, tri et affichage dessous. */
@media (max-width: 959px) {
  .audible-toolbar__filters {
    flex-basis: 100%;
  }
  .audible-toolbar__actions {
    flex-basis: 100%;
  }
  .audible-toolbar__sort {
    flex: 1;
    width: auto;
  }
}
.audible-muted {
  color: rgb(var(--v-theme-muted));
  font-size: 12px;
}
</style>
