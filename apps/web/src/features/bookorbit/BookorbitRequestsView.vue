<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Demandes de BookOrbit (#509, `/demandes/bookorbit`), dans la famille
// Demandes à côté de Seerr : en-tête « Demandes » comme celui de Seerr
// (service et nombre à traiter en sous-titre, sélecteur Seerr / BookOrbit
// s'il y a les deux), puis file des approbateurs de BookOrbit, composée comme
// les demandes Seerr
// (design/cinema/DESIGN.md §4 Demandes, `PC-Demandes`, `B2-Demandes`) :
// sections à compteurs (onglets sur PC, puces sur mobile), recherche (titre
// ou auteur, côté BookOrbit) et type en segmenté, critères dans l'URL, liste
// de `BookorbitRequestRow` dans une carte sans padding sur PC ; Approuver
// (bibliothèque préremplie) ou Refuser (note facultative, confirmé) ;
// pagination de 20.
//
// Décider demande le droit d'écriture sur BookOrbit dans Hubarr et une clé
// BookOrbit en écriture (`canDecide`) ; avec une clé en lecture seule, un
// bandeau l'explique. Une clé sans la permission « Manage book requests »
// donne un état vide qui dit quoi changer dans BookOrbit.
import {
  BOOKORBIT_DECISION_NOTE_MAX,
  BOOKORBIT_REQUEST_VIEWS,
  type BookorbitRequest,
  type BookorbitRequestKind,
  type BookorbitRequestView,
} from '@hubarr/shared';
import { useQueryClient } from '@tanstack/vue-query';
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { ApiError } from '../../app/api/client';
import { apiErrorText } from '../../app/api/error-text';
import { useTopBarSearch } from '../../app/service-chrome';
import { serviceLabel, shownRequestServices } from '../../app/services';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import ServiceFamilySwitcher from '../../components/ServiceFamilySwitcher.vue';
import PageHeader from '../../components/ds/PageHeader.vue';
import ServiceDot from '../../components/ds/ServiceDot.vue';
import FilterChips from '../../components/ds/FilterChips.vue';
import PullToRefresh from '../../components/ds/PullToRefresh.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import { msInbox, msLock, msSearch } from '../../components/symbols';
import BookorbitRequestRow from './BookorbitRequestRow.vue';
import { useBookorbitLibraries } from './bookorbit-api';
import {
  BOOKORBIT_REQUESTS_KEY,
  criteriaOf,
  decideRequest,
  defaultLibrary,
  useBookorbitRequests,
  type RequestsCriteria,
} from './bookorbit-requests';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { mdAndUp, smAndDown } = useDisplay();
const session = useSessionStore();
const switchable = computed(() => shownRequestServices(session.services).length > 1);
const notify = useNotifyStore();
const queryClient = useQueryClient();

const criteria = computed(() => criteriaOf(route.query));
const requests = useBookorbitRequests(criteria);
const libraries = useBookorbitLibraries();
const data = computed(() => requests.data.value);

const serverMessage = computed(() =>
  requests.error.value instanceof ApiError ? requests.error.value.serverMessage : undefined,
);
const unreachable = computed(
  () => requests.error.value instanceof ApiError && requests.error.value.status === 503,
);
/** Clé BookOrbit sans la permission « Manage book requests ». */
const keyPermission = computed(
  () => serverMessage.value === 'requests.bookorbit.error.key_permission',
);
const canWrite = computed(() => session.can('bookorbit', null, 'write'));
const canDecide = computed(() => canWrite.value && data.value?.canDecide === true);
/** Compte autorisé à décider, mais clé BookOrbit en lecture seule. */
const keyReadOnly = computed(
  () =>
    canWrite.value &&
    data.value !== undefined &&
    !data.value.canDecide &&
    data.value.counts.needs_action > 0,
);
const totalPages = computed(() =>
  data.value === undefined ? 1 : Math.max(1, Math.ceil(data.value.total / data.value.perPage)),
);
const now = computed(() => requests.dataUpdatedAt.value || Date.now());

// ── Critères (l'URL est la source de vérité) ────────────────────────────────

function navigate(change: Partial<RequestsCriteria>, replace = false): void {
  const next: RequestsCriteria = { ...criteria.value, page: 1, ...change };
  const query: Record<string, string> = {};
  if (next.view !== 'needs_action') query.view = next.view;
  if (next.q !== '') query.q = next.q;
  if (next.kind !== 'all') query.kind = next.kind;
  if (next.page > 1) query.page = String(next.page);
  void (replace ? router.replace({ query }) : router.push({ query }));
}

const viewOptions = computed(() =>
  BOOKORBIT_REQUEST_VIEWS.map((view) => ({
    value: view,
    label: t(`requests.bookorbit.views.${view}`),
    count: data.value?.counts[view] ?? null,
  })),
);
const kindItems = computed(() =>
  (['all', 'ebook', 'audiobook'] as const).map((value) => ({
    value,
    label: t(`books.media_filter.${value}`),
    dataTest: `bookorbit-requests-kind-${value}`,
  })),
);

// Recherche différée : une navigation 300 ms après la dernière frappe.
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
    if (search.value.trim() !== criteria.value.q) navigate({ q: search.value.trim() }, true);
  }, 300);
}
onBeforeUnmount(() => {
  clearTimeout(searchTimer);
});
useTopBarSearch(() =>
  smAndDown.value
    ? {
        value: search.value,
        placeholder: t('requests.bookorbit.search'),
        onInput: onSearch,
      }
    : null,
);

// ── Décisions ───────────────────────────────────────────────────────────────

const libraryRows = computed(() => libraries.data.value?.libraries ?? []);
const chosen = reactive<Record<number, number | null>>({});
const libraryOf = (request: BookorbitRequest): number | null =>
  request.id in chosen ? (chosen[request.id] ?? null) : defaultLibrary(request, libraryRows.value);

const busy = ref<string | null>(null);
async function decide(
  request: BookorbitRequest,
  action: 'approve' | 'reject',
  note?: string,
): Promise<void> {
  busy.value = `${request.id}-${action}`;
  try {
    const library = action === 'approve' ? libraryOf(request) : null;
    await decideRequest(request.id, action, {
      ...(note === undefined || note.trim() === '' ? {} : { note: note.trim() }),
      ...(library === null ? {} : { library }),
    });
    notify.success(
      action === 'approve' ? 'requests.bookorbit.approved' : 'requests.bookorbit.rejected',
      { title: request.title },
    );
  } catch (error) {
    notify.error('common.labels.text', {
      text: apiErrorText(error, t, 'requests.bookorbit.error.action_failed'),
    });
  } finally {
    busy.value = null;
    await queryClient.invalidateQueries({ queryKey: BOOKORBIT_REQUESTS_KEY });
  }
}

const rejectTarget = ref<BookorbitRequest | null>(null);
const rejectOpen = ref(false);
const rejectNote = ref('');
function askReject(request: BookorbitRequest): void {
  rejectTarget.value = request;
  rejectNote.value = '';
  rejectOpen.value = true;
}

const pulling = ref(false);
async function pullRefresh(): Promise<void> {
  pulling.value = true;
  try {
    await requests.refetch();
  } finally {
    pulling.value = false;
  }
}

const emptyTitle = computed(() =>
  criteria.value.q !== '' || criteria.value.kind !== 'all'
    ? t('requests.bookorbit.none_with_filter')
    : t(`requests.bookorbit.none.${criteria.value.view}`),
);
</script>

<template>
  <v-container fluid class="hb-page" data-test="bookorbit-requests-page">
    <ServiceDownBanner service="bookorbit" />
    <PageHeader :title="t('sidebar.nav.requests')">
      <template #subtitle>
        <span class="d-inline-flex align-center ga-2" data-test="bookorbit-requests-subtitle">
          <ServiceFamilySwitcher
            v-if="switchable && !smAndDown"
            family="requests"
            current="bookorbit"
          />
          <ServiceDot v-else service="bookorbit" />
          <!-- Un seul bloc de texte : sur mobile, il passe à la ligne d'un tenant. -->
          <span
            ><template v-if="!switchable || smAndDown"
              >{{ serviceLabel('bookorbit') }}&nbsp;</template
            ><template v-if="data !== undefined"
              >·
              {{
                t('requests.bookorbit.to_handle_count', { count: data.counts.needs_action })
              }}</template
            ></span
          >
        </span>
      </template>
      <template v-if="smAndDown && switchable" #below>
        <ServiceFamilySwitcher family="requests" current="bookorbit" />
      </template>
    </PageHeader>

    <PullToRefresh :loading="pulling" @refresh="pullRefresh">
      <EmptyState
        v-if="keyPermission"
        :icon="msLock"
        :title="t('requests.bookorbit.key_permission_title')"
        :text="t('requests.bookorbit.key_permission_text')"
        data-test="bookorbit-requests-permission"
      />
      <EmptyState
        v-else-if="requests.isError.value && data === undefined && !unreachable"
        :title="t('error.generic.message')"
      >
        <v-btn variant="tonal" @click="requests.refetch()">{{ t('common.action.retry') }}</v-btn>
      </EmptyState>

      <template v-else-if="data !== undefined">
        <FilterChips
          :model-value="criteria.view"
          :options="viewOptions"
          :variant="smAndDown ? 'chips' : 'tabs'"
          warn-value="needs_action"
          test-prefix="bookorbit-requests-view"
          :label="t('requests.bookorbit.views.label')"
          class="mb-4"
          @update:model-value="(view: BookorbitRequestView) => navigate({ view })"
        />
        <div class="bo-requests-toolbar mb-4">
          <v-filter-field
            v-if="mdAndUp"
            :model-value="search"
            :prepend-inner-icon="msSearch"
            :placeholder="t('requests.bookorbit.search')"
            :aria-label="t('requests.bookorbit.search')"
            variant="outlined"
            clearable
            class="bo-requests-toolbar__search"
            data-test="bookorbit-requests-search"
            @update:model-value="onSearch"
          />
          <SegmentedControl
            :model-value="criteria.kind"
            :options="kindItems"
            :aria-label="t('books.media_filter.label')"
            :block="!mdAndUp"
            size="large"
            class="bo-requests-toolbar__kind"
            data-test="bookorbit-requests-kind"
            @update:model-value="(kind: BookorbitRequestKind) => navigate({ kind })"
          />
        </div>

        <v-alert
          v-if="keyReadOnly"
          type="info"
          variant="tonal"
          density="compact"
          class="mb-4"
          data-test="bookorbit-requests-read-only"
          >{{ t('requests.bookorbit.key_read_only') }}</v-alert
        >

        <EmptyState
          v-if="data.items.length === 0"
          :icon="msInbox"
          :title="emptyTitle"
          data-test="bookorbit-requests-empty"
        />
        <div
          v-else
          class="bo-requests-list"
          :class="{
            'bo-requests-list--mobile': smAndDown,
            'bo-requests-list--loading': requests.isPlaceholderData.value,
          }"
        >
          <BookorbitRequestRow
            v-for="request in data.items"
            :key="request.id"
            :request="request"
            :library="libraryOf(request)"
            :libraries="libraryRows"
            :can-decide="canDecide"
            :busy="busy"
            :now="now"
            @update:library="(id) => (chosen[request.id] = id)"
            @approve="decide(request, 'approve')"
            @reject="askReject(request)"
          />
        </div>
        <v-pagination
          v-if="totalPages > 1"
          :model-value="criteria.page"
          :length="totalPages"
          :total-visible="5"
          density="compact"
          class="mt-3"
          data-test="bookorbit-requests-pagination"
          @update:model-value="(page: number) => navigate({ page })"
        />
      </template>
      <div v-else-if="requests.isPending.value" class="d-flex justify-center pa-8">
        <v-progress-circular indeterminate color="primary" />
      </div>
    </PullToRefresh>

    <ConfirmDialog
      v-model="rejectOpen"
      :message="t('requests.bookorbit.confirm_reject', { title: rejectTarget?.title ?? '' })"
      :confirm-label="t('requests.bookorbit.reject')"
      danger
      focus-cancel
      @confirm="rejectTarget && decide(rejectTarget, 'reject', rejectNote)"
    >
      <v-textarea
        v-model="rejectNote"
        :label="t('requests.bookorbit.reject_note')"
        :counter="BOOKORBIT_DECISION_NOTE_MAX"
        :maxlength="BOOKORBIT_DECISION_NOTE_MAX"
        variant="outlined"
        rows="2"
        auto-grow
        hide-details="auto"
        data-test="bookorbit-request-reject-note"
      />
    </ConfirmDialog>
  </v-container>
</template>

<style scoped>
.bo-requests-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
/* PC (`PC-Demandes`) : recherche de 360 px, segmenté à côté. */
.bo-requests-toolbar__search {
  flex: 0 1 360px;
}
.bo-requests-toolbar__kind {
  flex: 0 0 auto;
}
@media (max-width: 959px) {
  .bo-requests-toolbar__kind {
    flex: 1 1 100%;
  }
}
/* Liste : carte sans padding sur PC ; cartes séparées sur mobile. */
.bo-requests-list {
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-card);
  background: rgb(var(--v-theme-surface));
  transition: opacity 0.15s;
}
.bo-requests-list--mobile {
  overflow: visible;
  border: 0;
  border-radius: 0;
  background: none;
}
.bo-requests-list--loading {
  opacity: 0.6;
}
</style>
