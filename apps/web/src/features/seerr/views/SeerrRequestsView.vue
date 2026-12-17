<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Demandes Seerr (design/cinema/DESIGN.md §4 Demandes, `PC-Demandes`,
// `B2-Demandes`, `B2-Demandes-Attente`) : onglets d'état à compteurs (puces
// sur mobile), filtre local par titre ou demandeur (360 px sur PC), type en
// segmenté et tri (select sur PC, bouton rond sur mobile) dans l'URL, liste
// de `SeerrRequestRow` dans une carte sans padding sur PC (destination
// « serveur · profil » préremplie, Refuser / Approuver), « Tout approuver »
// (en-tête sur PC, bandeau « N demandes à valider » sur mobile) ;
// modification complète (dialogue), suppression confirmée ; pagination de 20.
import {
  type SEERR_REQUEST_FILTERS,
  SERVICE_SETTINGS,
  serviceColor,
  type SeerrDestinationServer,
  type SeerrRequest,
} from '@hubarr/shared';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { vWrite } from '../../../app/access';
import { apiErrorText } from '../../../app/api/error-text';
import { isConfigured, shownRequestServices } from '../../../app/services';
import { useSessionStore } from '../../../app/stores/session';
import { useNotifyStore } from '../../../app/stores/notify';
import { useHubarrTheme } from '../../../app/theme/controller';
import ConfirmDialog from '../../../components/ConfirmDialog.vue';
import ServiceFamilySwitcher from '../../../components/ServiceFamilySwitcher.vue';
import EmptyState from '../../../components/EmptyState.vue';
import FilterChips from '../../../components/ds/FilterChips.vue';
import SegmentedControl from '../../../components/ds/SegmentedControl.vue';
import ServiceDot from '../../../components/ds/ServiceDot.vue';
import {
  msAdd,
  msCheck,
  msGroup,
  msInbox,
  msSearch,
  msSwapVert,
} from '../../../components/symbols';
import SeerrPage from '../SeerrPage.vue';
import SeerrRequestEditDialog from '../SeerrRequestEditDialog.vue';
import SeerrRequestRow from '../SeerrRequestRow.vue';
import {
  defaultDestination,
  destinationEdit,
  field,
  refreshSeerrRequests,
  seerrApi,
  type SeerrDestination,
} from '../seerr-api';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { smAndDown } = useDisplay();
const session = useSessionStore();
const switchable = computed(() => shownRequestServices(session.services).length > 1);
/** « Nouvelle demande » : niveau `request` sur Seerr, demande faite depuis Découvrir (TMDB). */
const canRequest = computed(
  () =>
    isConfigured(session.services, 'tmdb') &&
    session.can('tmdb', null, 'read') &&
    session.can('seerr', null, 'request'),
);
const notify = useNotifyStore();
const theme = useHubarrTheme();
const queryClient = useQueryClient();

const SORTS = ['added', 'modified'] as const;
const params = computed(() => ({
  filter: typeof route.query.filter === 'string' ? route.query.filter : 'pending',
  type: typeof route.query.type === 'string' ? route.query.type : '',
  sort: typeof route.query.sort === 'string' ? route.query.sort : 'added',
  page: Math.max(1, Number(route.query.page ?? 1) || 1),
}));
const page = useQuery({
  queryKey: computed(() => ['seerr', 'requests', params.value]),
  queryFn: ({ signal }) => seerrApi.requests(params.value, signal),
  placeholderData: keepPreviousData,
  retry: false,
});
const setQuery = (patch: Record<string, string | number>) =>
  router.push({
    query: {
      ...route.query,
      page: '1',
      ...Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, String(v)])),
    },
  });

// Onglets d'état : « En attente » d'abord, « Toutes » à la fin ; compteur
// quand Seerr le donne.
const FILTER_ORDER = [
  'pending',
  'approved',
  'processing',
  'available',
  'partial',
  'unavailable',
  'failed',
  'all',
] as const satisfies readonly (typeof SEERR_REQUEST_FILTERS)[number][];
const FILTER_COUNTS: Partial<Record<string, string>> = {
  all: 'total',
  pending: 'pending',
  approved: 'approved',
  processing: 'processing',
  available: 'available',
};
const sortLabel = computed(() =>
  t('jellyseerr.index.sort_label', {
    sort: t(`jellyseerr.filters.sort_${params.value.sort}`).toLocaleLowerCase(),
  }),
);
const sortItems = computed(() =>
  SORTS.map((value) => ({ value, title: t(`jellyseerr.filters.sort_${value}`) })),
);
const counts = computed(() => page.data.value?.counts ?? {});
const pendingCount = computed(() => field(counts.value, 'pending', 0));
const filterOptions = computed(() =>
  FILTER_ORDER.map((filter) => {
    const key = FILTER_COUNTS[filter];
    const count = key === undefined ? null : field<unknown>(counts.value, key, null);
    return {
      value: filter,
      label: t(`jellyseerr.filters.${filter}`),
      count: typeof count === 'number' ? count : null,
    };
  }),
);

// Filtre local de la page affichée : titre ou demandeur.
const requester = (r: SeerrRequest) =>
  field<string>(field(r, 'requestedBy', {}), 'displayName', '');
const search = ref<string | null>('');
const visible = computed(() => {
  const requests = page.data.value?.requests ?? [];
  const needle = (search.value ?? '').trim().toLocaleLowerCase();
  if (needle === '') return requests;
  return requests.filter((r) =>
    `${r.tmdb?.title ?? ''} ${requester(r)}`.toLocaleLowerCase().includes(needle),
  );
});
const pendingVisible = computed(() => visible.value.filter((r) => r.displayStatus === 'pending'));
const now = computed(() => page.dataUpdatedAt.value || Date.now());

// Destinations : serveurs de Seerr lus une fois par type, s'il y a une
// demande en attente de ce type ; choix de l'utilisateur gardé par demande.
const kindOf = (r: SeerrRequest) => (r.type === 'tv' ? 'sonarr' : 'radarr');
const destinationQuery = (kind: 'radarr' | 'sonarr') =>
  useQuery({
    queryKey: ['seerr', 'destinations', kind],
    queryFn: ({ signal }) => seerrApi.destinations(kind, signal),
    enabled: computed(() => pendingVisible.value.some((r) => kindOf(r) === kind)),
    retry: false,
    staleTime: 60_000,
  });
const destinations = { radarr: destinationQuery('radarr'), sonarr: destinationQuery('sonarr') };
const serversOf = (r: SeerrRequest): SeerrDestinationServer[] =>
  destinations[kindOf(r)].data.value?.servers ?? [];
const chosen = reactive<Record<number, SeerrDestination>>({});
const destinationOf = (r: SeerrRequest): SeerrDestination | null =>
  chosen[r.id] ?? defaultDestination(r, serversOf(r));

const busy = ref<string | null>(null);
async function run(request: SeerrRequest, action: 'approve' | 'decline' | 'retry' | 'delete') {
  await seerrApi.requestAction(request.id, action);
}
function fail(error: unknown): void {
  notify.error('common.labels.text', {
    text: apiErrorText(error, t, 'jellyseerr.common.error_action_failed'),
  });
}
const refresh = () => refreshSeerrRequests(queryClient);
async function act(request: SeerrRequest, action: 'decline' | 'retry' | 'delete'): Promise<void> {
  busy.value = `${request.id}-${action}`;
  try {
    await run(request, action);
    notify.success('jellyseerr.common.saved');
    await refresh();
  } catch (error) {
    fail(error);
  } finally {
    busy.value = null;
  }
}
/** Destination modifiée : enregistrée d'abord (même corps que le dialogue), puis approbation. */
async function approveOne(request: SeerrRequest): Promise<void> {
  const destination = destinationOf(request);
  const body =
    destination === null ? null : destinationEdit(request, destination, serversOf(request));
  if (body !== null) await seerrApi.editRequest(request.id, body);
  await run(request, 'approve');
}
async function approve(request: SeerrRequest): Promise<void> {
  busy.value = `${request.id}-approve`;
  try {
    await approveOne(request);
    notify.success('jellyseerr.common.saved');
    await refresh();
  } catch (error) {
    fail(error);
  } finally {
    busy.value = null;
  }
}
const approveAllOpen = ref(false);
const approvingAll = ref(false);
async function approveAll(): Promise<void> {
  approvingAll.value = true;
  let done = 0;
  try {
    for (const request of pendingVisible.value) {
      await approveOne(request);
      done += 1;
    }
    notify.success('jellyseerr.index.approved_count', { count: done });
  } catch (error) {
    fail(error);
  } finally {
    approvingAll.value = false;
    await refresh();
  }
}

const deleteTarget = ref<SeerrRequest | null>(null);
const deleteOpen = ref(false);
const editTarget = ref<SeerrRequest | null>(null);
</script>

<template>
  <SeerrPage
    :title="t('jellyseerr.index.request_title')"
    :heading="t('jellyseerr.index.request_title')"
    no-nav
    :loading="page.isPending.value"
    :error="page.isError.value && !page.data.value"
  >
    <template #subtitle>
      <span class="d-inline-flex align-center ga-2" data-test="seerr-subtitle">
        <!-- Seerr et BookOrbit (#509) : sélecteur de la famille Demandes. -->
        <ServiceFamilySwitcher v-if="switchable && !smAndDown" family="requests" current="seerr" />
        <ServiceDot v-else :color="serviceColor('seerr', theme.dark.value)" />
        <!-- Un seul bloc de texte : sur mobile, il passe à la ligne d'un tenant. -->
        <span
          ><template v-if="!switchable || smAndDown"
            >{{ SERVICE_SETTINGS.seerr.label }}&nbsp;</template
          ><template v-if="page.data.value"
            >· {{ t('jellyseerr.index.pending_count', { count: pendingCount }) }}</template
          ></span
        >
      </span>
    </template>
    <template v-if="smAndDown && switchable" #below>
      <ServiceFamilySwitcher family="requests" current="seerr" />
    </template>
    <template #actions>
      <!-- Mobile : bouton rond, pour que le titre « Demandes » tienne à 390 px (#547). -->
      <v-btn
        v-if="canRequest"
        :icon="smAndDown"
        :prepend-icon="smAndDown ? undefined : msAdd"
        variant="outlined"
        :to="{ name: 'tmdb' }"
        :aria-label="t('jellyseerr.index.new_request')"
        :title="smAndDown ? t('jellyseerr.index.new_request') : undefined"
        data-test="seerr-new-request"
      >
        <v-icon v-if="smAndDown" :icon="msAdd" />
        <template v-else>{{ t('jellyseerr.index.new_request') }}</template>
      </v-btn>
      <v-btn
        v-if="session.isAdmin && !smAndDown"
        variant="outlined"
        :prepend-icon="msGroup"
        :to="{ name: 'seerr-users' }"
        data-test="seerr-users-link"
        >{{ t('jellyseerr.nav.users') }}</v-btn
      >
      <v-btn
        v-if="pendingVisible.length > 1 && !smAndDown"
        v-write
        color="primary"
        variant="flat"
        :loading="approvingAll"
        data-test="seerr-approve-all"
        @click="approveAllOpen = true"
        >{{ t('jellyseerr.index.approve_all', { count: pendingVisible.length }) }}</v-btn
      >
    </template>

    <FilterChips
      :model-value="params.filter"
      :options="filterOptions"
      :variant="smAndDown ? 'chips' : 'tabs'"
      warn-value="pending"
      test-prefix="seerr-filter"
      :label="t('jellyseerr.index.request_title')"
      class="mb-4"
      data-test="seerr-counts"
      @update:model-value="(v: string) => setQuery({ filter: v })"
    />
    <div class="seerr-toolbar mb-4">
      <v-filter-field
        v-model="search"
        :prepend-inner-icon="msSearch"
        :placeholder="t('jellyseerr.index.filter_placeholder')"
        :aria-label="t('jellyseerr.index.filter_placeholder')"
        variant="outlined"
        clearable
        class="seerr-toolbar__search"
        data-test="seerr-search"
      />
      <SegmentedControl
        :model-value="params.type"
        size="large"
        :block="smAndDown"
        :aria-label="t('jellyseerr.index.type_label')"
        :options="[
          { value: '', label: t('jellyseerr.filters.type_all') },
          { value: 'movie', label: t('jellyseerr.filters.type_movie') },
          { value: 'tv', label: t('jellyseerr.filters.type_tv') },
        ]"
        class="seerr-toolbar__type"
        @update:model-value="(v: string) => setQuery({ type: v })"
      />
      <!-- Mobile : tri derrière un bouton rond de 52 px. -->
      <v-menu v-if="smAndDown" location="bottom end">
        <template #activator="{ props: menu }">
          <v-btn
            v-bind="menu"
            variant="outlined"
            :icon="msSwapVert"
            class="seerr-toolbar__sort-btn"
            :aria-label="sortLabel"
            :title="sortLabel"
            data-test="seerr-sort"
          />
        </template>
        <v-list density="compact">
          <v-list-item
            v-for="sort in SORTS"
            :key="sort"
            :active="params.sort === sort"
            :data-test="`seerr-sort-${sort}`"
            @click="setQuery({ sort })"
          >
            <v-list-item-title>{{ t(`jellyseerr.filters.sort_${sort}`) }}</v-list-item-title>
          </v-list-item>
        </v-list>
      </v-menu>
      <v-filter-select
        v-else
        variant="outlined"
        :model-value="params.sort"
        :items="sortItems"
        :label="t('jellyseerr.index.sort')"
        hide-details
        class="seerr-toolbar__sort"
        data-test="seerr-sort"
        @update:model-value="(sort: string) => setQuery({ sort })"
      />
    </div>

    <!-- Mobile : « N demandes à valider » et « Tout approuver » (`B2-Demandes-Attente`). -->
    <div
      v-if="smAndDown && pendingVisible.length > 1"
      class="seerr-pending-banner mb-3"
      data-test="seerr-pending-banner"
    >
      <span class="seerr-pending-banner__text num">{{
        t('jellyseerr.index.to_validate', { count: pendingVisible.length })
      }}</span>
      <v-btn
        v-write
        color="primary"
        :prepend-icon="msCheck"
        :loading="approvingAll"
        class="seerr-pending-banner__action"
        data-test="seerr-approve-all"
        @click="approveAllOpen = true"
        >{{ t('jellyseerr.index.approve_all_short') }}</v-btn
      >
    </div>

    <EmptyState
      v-if="page.data.value && visible.length === 0"
      :icon="msInbox"
      :title="
        t(
          params.filter === 'all' && !search
            ? 'jellyseerr.index.none'
            : 'jellyseerr.index.none_with_filter',
        )
      "
    />
    <template v-else>
      <div class="seerr-list" :class="{ 'seerr-list--mobile': smAndDown }">
        <SeerrRequestRow
          v-for="request in visible"
          :key="request.id"
          :request="request"
          :destination="destinationOf(request)"
          :servers="serversOf(request)"
          :servers-loading="destinations[kindOf(request)].isPending.value"
          :busy="busy"
          :now="now"
          @update:destination="(d) => d && (chosen[request.id] = d)"
          @approve="approve(request)"
          @decline="act(request, 'decline')"
          @retry="act(request, 'retry')"
          @edit="editTarget = request"
          @delete="
            deleteTarget = request;
            deleteOpen = true;
          "
        />
      </div>
      <p v-if="pendingVisible.length > 0 && !smAndDown" class="seerr-hint">
        {{ t('jellyseerr.index.destination_hint') }}
      </p>
    </template>
    <v-pagination
      v-if="(page.data.value?.pageInfo.pages ?? 1) > 1"
      :model-value="params.page"
      :length="page.data.value?.pageInfo.pages ?? 1"
      :total-visible="5"
      density="compact"
      class="mt-3"
      @update:model-value="
        (p: number) => router.push({ query: { ...route.query, page: String(p) } })
      "
    />

    <ConfirmDialog
      v-model="approveAllOpen"
      :message="t('jellyseerr.index.confirm_approve_all', { count: pendingVisible.length })"
      :confirm-label="t('jellyseerr.common.approve')"
      @confirm="approveAll"
    />
    <ConfirmDialog
      v-model="deleteOpen"
      :message="t('jellyseerr.common.confirm_delete_request')"
      :confirm-label="t('jellyseerr.common.delete')"
      danger
      @confirm="deleteTarget && act(deleteTarget, 'delete')"
    />
    <SeerrRequestEditDialog :request="editTarget" @close="editTarget = null" />
  </SeerrPage>
</template>

<style scoped>
.seerr-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
/* PC (`PC-Demandes`) : recherche de 360 px, segmenté de 240 px, tri de 210 px à droite. */
.seerr-toolbar__search {
  flex: 0 1 360px;
}
.seerr-toolbar__type {
  flex: 0 0 240px;
}
.seerr-toolbar__sort {
  flex: 0 0 210px;
  margin-inline-start: auto;
}
/* Mobile (`B2-Demandes`) : recherche pleine largeur, puis segmenté et tri rond. */
@media (max-width: 959px) {
  .seerr-toolbar {
    gap: 10px;
  }
  .seerr-toolbar__search {
    flex: 1 1 100%;
  }
  .seerr-toolbar__type {
    flex: 1 1 0;
    min-width: 0;
  }
}
.v-btn.seerr-toolbar__sort-btn {
  width: var(--hb-field-height);
  height: var(--hb-field-height);
}
/* Liste : carte sans padding sur PC ; cartes séparées sur mobile. */
.seerr-list {
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-card);
  background: rgb(var(--v-theme-surface));
}
.seerr-list--mobile {
  overflow: visible;
  border: 0;
  border-radius: 0;
  background: none;
}
/* Bandeau des demandes à valider : `surfaceActive`, rayon 28. */
.seerr-pending-banner {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 6px 6px 18px;
  border-radius: 28px;
  background: rgb(var(--v-theme-surface-active));
  color: rgb(var(--v-theme-info));
}
.seerr-pending-banner__text {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 0.875rem;
  font-weight: 700;
}
.seerr-pending-banner__action {
  flex: none;
  --v-btn-height: var(--hb-icon-button-size);
}
.seerr-hint {
  margin: 14px 0 0;
  color: rgb(var(--v-theme-muted));
  font-size: 0.8125rem;
}
</style>
