<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Rapprochement manuel d'une ligne à choisir de la saison d'animés (#633) :
// - « Proposées par Sonarr » : les candidats de la ligne (et ceux ajoutés par
//   une recherche) ;
// - recherche d'une autre série dans Sonarr (fiches TVDB) ou dans TMDB, par
//   titre (prérempli avec celui d'AniList, cherché dès l'ouverture quand Sonarr
//   n'a rien proposé) ou par identifiant TVDB ou TMDB.
// « Choisir » fait d'une série le choix de la ligne (ajoutée à ses candidats)
// sans fermer la fenêtre ; la série choisie porte « Choisie » et « Retirer ».
// « Mémoriser », bouton principal du pied, valide le choix : il le garde pour
// les aperçus suivants, puis la fenêtre se ferme. Une série TMDB sans id TVDB est affichée sans pouvoir
// être choisie (l'import passe par TVDB). Source TMDB désactivée si TMDB n'est
// pas configuré ou pas accessible au compte. Fenêtre Cinéma, plein écran sur
// mobile (`ResponsiveDialog`, design/cinema/DESIGN.md §4 bis), listes en carte
// comme les recherches voisines (`AudibleBookMatchDialog`).
import {
  ANIME_MATCH_ID_TYPES,
  ANIME_MATCH_QUERY_MAX,
  type AnimeMatchIdType,
  type AnimeMatchQuery,
  type AnimeMatchResult,
  type AnimeMatchSource,
  type AnimeSeasonCandidate,
  type AnimeSeasonRow,
} from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { ApiError } from '../../app/api/client';
import { apiErrorText } from '../../app/api/error-text';
import EmptyState from '../../components/EmptyState.vue';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import { msBookmark, msSearch, msSearchOff } from '../../components/symbols';
import AnimeMatchItem from './AnimeMatchItem.vue';
import {
  animeSeasonApi,
  animeSeasonKeys,
  candidateResult,
  matchCandidate,
  matchQuery,
  parseMatchId,
} from './anime-season';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{
  slug: string;
  /** Ligne à rapprocher, à jour (candidats ajoutés compris). */
  row: AnimeSeasonRow | null;
  /** Id TVDB choisi pour la ligne, sinon `null`. */
  chosen: number | null;
  /** TMDB configuré et lisible par le compte. */
  tmdbAvailable: boolean;
  /** Mémorisation en cours. */
  remembering: boolean;
}>();
const emit = defineEmits<{
  choose: [candidate: AnimeSeasonCandidate];
  clear: [];
  remember: [];
}>();
const { t } = useI18n();

type Mode = 'title' | 'id';
const source = ref<AnimeMatchSource>('sonarr');
const mode = ref<Mode>('title');
const text = ref('');
const idType = ref<AnimeMatchIdType>('tvdb');
/** Recherche lancée (bouton ou Entrée) ; `null` : rien à afficher. */
const submitted = ref<AnimeMatchQuery | null>(null);
const invalid = ref(false);

// Ouverture : titre d'AniList prérempli, recherché aussitôt dans Sonarr si
// Sonarr n'a proposé aucune série pour la ligne.
watch(
  () => [open.value, props.row?.anilistId] as const,
  ([value]) => {
    if (!value || props.row === null) return;
    source.value = 'sonarr';
    mode.value = 'title';
    idType.value = 'tvdb';
    text.value = props.row.title;
    invalid.value = false;
    submitted.value =
      props.row.candidates.length === 0
        ? matchQuery('sonarr', 'title', text.value, idType.value)
        : null;
  },
  { immediate: true },
);

const candidates = computed(() => (props.row?.candidates ?? []).map(candidateResult));

const sourceOptions = computed(() => [
  { value: 'sonarr' as const, label: t('decouverte.anime_season.manual.source.sonarr') },
  {
    value: 'tmdb' as const,
    label: t('decouverte.anime_season.manual.source.tmdb'),
    disabled: !props.tmdbAvailable,
  },
]);
const modeOptions = computed(() => [
  { value: 'title' as const, label: t('decouverte.anime_season.manual.mode.title') },
  { value: 'id' as const, label: t('decouverte.anime_season.manual.mode.id') },
]);
const idTypeItems = ANIME_MATCH_ID_TYPES.map((value) => ({
  value,
  title: t(`decouverte.anime_season.manual.id_types.${value}`),
}));

function search(): void {
  const query = matchQuery(source.value, mode.value, text.value, idType.value);
  invalid.value = mode.value === 'id' && query === null && text.value.trim() !== '';
  submitted.value = query;
}
// Autre source : la même saisie y est recherchée, si une recherche a été lancée.
function setSource(value: AnimeMatchSource): void {
  source.value = value;
  if (submitted.value !== null) search();
}
function setMode(value: Mode): void {
  mode.value = value;
  text.value = value === 'title' ? (props.row?.title ?? '') : '';
  invalid.value = false;
  submitted.value = null;
}
const idHint = computed(() =>
  mode.value === 'id' && text.value.trim() !== '' && parseMatchId(text.value) === null
    ? t('decouverte.anime_season.manual.error.invalid_id')
    : undefined,
);

const results = useQuery({
  queryKey: computed(() =>
    animeSeasonKeys.match(props.slug, submitted.value ?? { source: 'sonarr' }),
  ),
  queryFn: ({ signal }) =>
    animeSeasonApi.match(props.slug, submitted.value ?? { source: 'sonarr' }, signal),
  enabled: computed(() => open.value && submitted.value !== null),
  staleTime: 300_000,
  retry: false,
});
const items = computed<AnimeMatchResult[]>(() =>
  submitted.value === null ? [] : (results.data.value?.results ?? []),
);
const errorText = computed(() => {
  const error = results.error.value;
  if (error === null) return null;
  if (error instanceof ApiError && error.code === 'SERVICE_NOT_CONFIGURED') {
    return t('decouverte.anime_season.manual.error.tmdb_unconfigured');
  }
  return apiErrorText(error, t, 'decouverte.anime_season.manual.error.search');
});
const emptyKey = computed(() =>
  submitted.value?.q === undefined
    ? 'decouverte.anime_season.manual.empty_id'
    : 'decouverte.anime_season.manual.empty',
);

const isChosen = (item: AnimeMatchResult) => item.tvdbId !== null && item.tvdbId === props.chosen;
function choose(result: AnimeMatchResult): void {
  const candidate = matchCandidate(result);
  if (candidate !== null) emit('choose', candidate);
}
</script>

<template>
  <ResponsiveDialog
    v-model="open"
    :title="t('decouverte.anime_season.manual.title', { title: row?.title ?? '' })"
    :max-width="720"
    fullscreen
    data-test="anime-season-manual-dialog"
  >
    <p class="text-body-medium text-muted mb-4">
      {{ t('decouverte.anime_season.manual.description') }}
    </p>

    <section class="manual-match__section" data-test="anime-season-manual-candidates">
      <h3 class="hb-section-title">
        {{ t('decouverte.anime_season.manual.candidates') }}
        <span class="text-muted num">{{ candidates.length }}</span>
      </h3>
      <ul v-if="candidates.length > 0" class="hb-list-card mt-2">
        <AnimeMatchItem
          v-for="item in candidates"
          :key="item.tvdbId ?? item.title"
          :item="item"
          :chosen="isChosen(item)"
          @choose="choose(item)"
          @clear="emit('clear')"
        />
      </ul>
      <p v-else class="text-body-small text-muted mt-1 mb-0">
        {{
          t(
            row?.lookupFailed
              ? 'decouverte.anime_season.lookup_failed'
              : 'decouverte.anime_season.no_candidate',
          )
        }}
      </p>
    </section>

    <section class="manual-match__section">
      <h3 class="hb-section-title">{{ t('decouverte.anime_season.manual.search_title') }}</h3>
      <div class="manual-match__switches">
        <SegmentedControl
          :model-value="source"
          :options="sourceOptions"
          :aria-label="t('decouverte.anime_season.manual.source_label')"
          data-test="anime-season-manual-source"
          @update:model-value="setSource"
        />
        <SegmentedControl
          :model-value="mode"
          :options="modeOptions"
          :aria-label="t('decouverte.anime_season.manual.mode_label')"
          data-test="anime-season-manual-mode"
          @update:model-value="setMode"
        />
      </div>
      <p
        v-if="!tmdbAvailable"
        class="text-body-small text-muted mt-2 mb-0"
        data-test="anime-season-manual-tmdb-off"
      >
        {{ t('decouverte.anime_season.manual.tmdb_unavailable') }}
      </p>

      <form class="manual-match__form" role="search" @submit.prevent="search">
        <v-select
          v-if="mode === 'id'"
          v-model="idType"
          :items="idTypeItems"
          :label="t('decouverte.anime_season.manual.id_type')"
          density="compact"
          hide-details
          class="manual-match__id-type"
          data-test="anime-season-manual-id-type"
        />
        <v-text-field
          v-model="text"
          :label="
            t(
              mode === 'title'
                ? 'decouverte.anime_season.manual.query'
                : 'decouverte.anime_season.manual.id',
            )
          "
          :inputmode="mode === 'id' ? 'numeric' : undefined"
          :maxlength="mode === 'title' ? ANIME_MATCH_QUERY_MAX : 10"
          :error-messages="invalid ? (idHint ?? null) : null"
          density="compact"
          clearable
          class="manual-match__query"
          data-test="anime-season-manual-query"
        />
        <v-btn
          type="submit"
          color="primary"
          variant="flat"
          height="40"
          :prepend-icon="msSearch"
          :loading="results.isFetching.value"
          data-test="anime-season-manual-search"
          >{{ t('decouverte.anime_season.manual.search') }}</v-btn
        >
      </form>

      <v-alert
        v-if="errorText && !results.isFetching.value"
        type="error"
        variant="tonal"
        density="compact"
        class="mt-4"
        data-test="anime-season-manual-error"
        >{{ errorText }}</v-alert
      >
      <EmptyState
        v-else-if="
          submitted && results.data.value && items.length === 0 && !results.isFetching.value
        "
        inline
        :icon="msSearchOff"
        :title="t(emptyKey)"
        data-test="anime-season-manual-empty"
      />
      <ul
        v-else-if="items.length > 0"
        class="hb-list-card mt-4"
        :aria-busy="results.isFetching.value"
        data-test="anime-season-manual-results"
      >
        <AnimeMatchItem
          v-for="item in items"
          :key="`${item.tvdbId ?? 'x'}-${item.tmdbId ?? 'x'}`"
          :item="item"
          :chosen="isChosen(item)"
          @choose="choose(item)"
          @clear="emit('clear')"
        />
      </ul>
    </section>

    <!-- Pied : « Mémoriser » valide le choix (bouton principal, à droite). -->
    <template #actions>
      <v-btn variant="text" data-test="anime-season-manual-close" @click="open = false">{{
        t('common.action.close')
      }}</v-btn>
      <v-btn
        color="primary"
        variant="flat"
        :prepend-icon="msBookmark"
        :disabled="chosen === null"
        :loading="remembering"
        :title="t('decouverte.anime_season.mapping.remember_help')"
        data-test="anime-season-remember"
        @click="emit('remember')"
        >{{ t('decouverte.anime_season.mapping.remember') }}</v-btn
      >
    </template>
  </ResponsiveDialog>
</template>

<style scoped>
.manual-match__section + .manual-match__section {
  margin-top: 24px;
}
.manual-match__switches {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-top: 8px;
}
.manual-match__form {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 8px 12px;
  margin-top: 16px;
}
.manual-match__id-type {
  flex: 0 1 140px;
  min-width: 120px;
}
.manual-match__query {
  flex: 1 1 240px;
  min-width: 0;
}
</style>
