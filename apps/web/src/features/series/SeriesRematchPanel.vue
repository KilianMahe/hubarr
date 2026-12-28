<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// « Changer la fiche » (onglet Réglages, Vikunja #297) : recherche de la bonne
// série (titre ou `tvdb:<id>`), choix, puis confirmation qui montre l'ancienne
// et la nouvelle fiche. Le serveur garde les fichiers et les réglages ; la série
// reçoit un nouvel id, transmis par `changed` (ou `restored` si Sonarr a refusé
// la nouvelle fiche et que l'ancienne a été remise).
import {
  seriesRematchFailureSchema,
  type Series,
  type SeriesDetail,
  type SeriesRematchFailure,
} from '@hubarr/shared';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { ApiError } from '../../app/api/client';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import { msSearch } from '../../components/symbols';
import { posterUrl } from '../movies/movie-display';
import { seriesApi } from './series-api';

const props = defineProps<{ slug: string; series: SeriesDetail }>();
const emit = defineEmits<{ changed: [seriesId: number]; restored: [seriesId: number] }>();
const { t } = useI18n();

const RESULT_LIMIT = 10;

const term = ref('');
const searching = ref(false);
const searchError = ref(false);
const results = ref<Series[] | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;
/** Incrémenté pour ignorer la réponse d'une recherche dépassée. */
let seq = 0;

function reset(): void {
  clearTimeout(timer);
  seq += 1;
  term.value = '';
  searching.value = false;
  searchError.value = false;
  results.value = null;
}
watch(() => [props.slug, props.series.id], reset);
onBeforeUnmount(() => {
  clearTimeout(timer);
  seq += 1;
});

async function search(): Promise<void> {
  clearTimeout(timer);
  const value = term.value.trim();
  if (value.length < 2) return;
  const current = ++seq;
  searching.value = true;
  searchError.value = false;
  try {
    const found = await seriesApi.lookup(props.slug, value);
    if (current === seq) {
      results.value = found.filter((item) => item.tvdbId !== null).slice(0, RESULT_LIMIT);
    }
  } catch {
    if (current === seq) {
      searchError.value = true;
      results.value = null;
    }
  } finally {
    if (current === seq) searching.value = false;
  }
}
function onInput(value: string | null): void {
  term.value = value ?? '';
  clearTimeout(timer);
  if (term.value.trim().length < 2) {
    seq += 1;
    searching.value = false;
    results.value = null;
    return;
  }
  timer = setTimeout(() => void search(), 400);
}

const label = (item: Series): string => (item.year ? `${item.title} (${item.year})` : item.title);
function details(item: Series): string {
  return [
    item.network ?? '',
    item.seasonCount ? t('media.series.status.season_tpl', { count: item.seasonCount }) : '',
    item.tvdbId === null ? '' : `TVDB ${item.tvdbId}`,
  ]
    .filter((part) => part !== '')
    .join(' · ');
}
const isCurrent = (item: Series): boolean => item.tvdbId === props.series.tvdbId;

// ── Confirmation ────────────────────────────────────────────────────────────

const selected = ref<Series | null>(null);
const open = ref(false);
const saving = ref(false);
const error = ref<string | null>(null);
const compared = computed((): { role: string; item: Series }[] => [
  { role: t('media.series.detail.rematch_current'), item: props.series },
  ...(selected.value === null
    ? []
    : [{ role: t('media.series.detail.rematch_new'), item: selected.value }]),
]);

function choose(item: Series): void {
  selected.value = item;
  error.value = null;
  open.value = true;
}

function failureOf(reason: unknown): SeriesRematchFailure | null {
  if (!(reason instanceof ApiError)) return null;
  return seriesRematchFailureSchema.safeParse(reason.details).data ?? null;
}
function failureText(reason: unknown, failure: SeriesRematchFailure | null): string {
  switch (failure?.reason) {
    case 'same_series':
      return t('media.series.detail.rematch_same');
    case 'already_in_library':
      return t('media.series.detail.rematch_already');
    case 'not_found':
      return t('media.series.detail.rematch_not_found');
    case 'lost':
      return t('media.series.detail.rematch_lost', {
        path: failure.path,
        tvdbId: String(failure.tvdbId),
      });
    default:
      return reason instanceof ApiError && reason.code === 'NETWORK'
        ? t('media.series.detail.network_error')
        : t('media.series.detail.unknown_error');
  }
}

async function confirm(): Promise<void> {
  const tvdbId = selected.value?.tvdbId;
  if (tvdbId === null || tvdbId === undefined || saving.value) return;
  saving.value = true;
  error.value = null;
  try {
    const { series } = await seriesApi.rematch(props.slug, props.series.id, { tvdbId });
    open.value = false;
    emit('changed', series.id);
  } catch (reason) {
    const failure = failureOf(reason);
    if (failure?.reason === 'restored') {
      open.value = false;
      emit('restored', failure.seriesId);
    } else {
      error.value = failureText(reason, failure);
    }
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="rematch pa-3" data-test="series-rematch">
    <p class="text-body-medium text-muted mb-3">{{ t('media.series.detail.rematch_help') }}</p>
    <v-text-field
      :model-value="term"
      :label="t('media.series.detail.rematch_search')"
      :hint="t('media.series.detail.rematch_search_hint')"
      :prepend-inner-icon="msSearch"
      :loading="searching"
      persistent-hint
      autocomplete="off"
      density="compact"
      variant="outlined"
      data-test="series-rematch-search"
      @update:model-value="onInput"
      @keydown.enter.prevent="search"
    />
    <p v-if="searchError" class="text-error mt-3 mb-0" role="alert">
      {{ t('media.series.modal.network_error') }}
    </p>
    <p v-else-if="results !== null && results.length === 0" class="text-muted mt-3 mb-0">
      {{ t('media.series.modal.no_results') }}
    </p>
    <ul v-else-if="results" class="rematch__list">
      <li
        v-for="item in results"
        :key="item.tvdbId ?? item.title"
        class="rematch__item"
        data-test="series-rematch-result"
      >
        <img
          v-if="posterUrl(item.poster, 'w92')"
          :src="posterUrl(item.poster, 'w92')!"
          alt=""
          loading="lazy"
          class="rematch__poster"
        />
        <div v-else class="rematch__poster" aria-hidden="true" />
        <div class="rematch__body">
          <div class="font-weight-medium">{{ label(item) }}</div>
          <div class="text-body-small text-muted">{{ details(item) }}</div>
        </div>
        <span v-if="isCurrent(item)" class="text-body-small text-muted">{{
          t('media.series.detail.rematch_current')
        }}</span>
        <span v-else-if="item.id !== null" class="text-body-small text-muted">{{
          t('media.series.modal.already_added')
        }}</span>
        <v-btn
          v-else
          variant="tonal"
          :aria-label="t('media.series.detail.rematch_choose_label', { title: label(item) })"
          data-test="series-rematch-choose"
          @click="choose(item)"
          >{{ t('media.series.detail.rematch_choose') }}</v-btn
        >
      </li>
    </ul>

    <ResponsiveDialog
      v-model="open"
      :title="t('media.series.detail.rematch_title')"
      data-test="series-rematch-dialog"
    >
      <dl class="rematch__compare">
        <div v-for="{ role, item } in compared" :key="role" class="rematch__item">
          <img
            v-if="posterUrl(item.poster, 'w92')"
            :src="posterUrl(item.poster, 'w92')!"
            alt=""
            class="rematch__poster"
          />
          <div v-else class="rematch__poster" aria-hidden="true" />
          <div class="rematch__body">
            <dt class="text-body-small text-muted">{{ role }}</dt>
            <dd class="font-weight-medium">{{ label(item) }}</dd>
            <dd class="text-body-small text-muted">{{ details(item) }}</dd>
          </div>
        </div>
      </dl>
      <p class="mt-3 mb-2">{{ t('media.series.detail.rematch_keeps') }}</p>
      <v-alert type="warning" variant="tonal" density="compact">
        {{ t('media.series.detail.rematch_loses') }}
      </v-alert>
      <v-alert
        v-if="error"
        type="error"
        variant="tonal"
        density="compact"
        class="mt-3"
        data-test="series-rematch-error"
      >
        {{ error }}
      </v-alert>
      <template #actions>
        <v-btn variant="outlined" :disabled="saving" @click="open = false">{{
          t('media.series.detail.edit_cancel')
        }}</v-btn>
        <v-btn
          color="service"
          variant="flat"
          :loading="saving"
          data-test="series-rematch-confirm"
          @click="confirm"
          >{{ t('media.series.detail.rematch_title') }}</v-btn
        >
      </template>
    </ResponsiveDialog>
  </div>
</template>

<style scoped>
.rematch {
  max-width: 560px;
}
.rematch__list {
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
}
.rematch__item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
}
.rematch__compare,
.rematch__compare dd {
  margin: 0;
}
.rematch__poster {
  flex-shrink: 0;
  width: 46px;
  height: 69px;
  border-radius: 6px;
  background: rgb(var(--v-theme-surface-alt));
  object-fit: cover;
}
.rematch__body {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
</style>
