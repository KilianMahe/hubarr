<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet « Saison d'animés » de Découvrir (#610, API de #608) : séries TV
// d'une saison d'AniList, chacune rapprochée d'une série TVDB, puis import en
// un clic dans une instance Sonarr (`seriesType: anime`).
// - Saison, année et instance choisies dans l'écran (saison courante par
//   défaut, sa période sous le segmenté), puis « Rechercher » : rien n'est
//   chargé avant. La recherche lancée est gardée dans l'URL
//   (`?season=&year=&instance=`) : une adresse qui porte la saison et l'année
//   la relance. Des choix modifiés ensuite laissent les résultats affichés,
//   avec le rappel de leur saison.
// - Chargement : étapes et avancement poussés par le flux temps réel
//   (`AnimeSeasonProgress`).
// - Liste par groupes : nouvelles séries (cochées par défaut), « à vérifier »
//   (décochées, une série à choisir), déjà présentes et suites (affichées,
//   jamais importables).
// - « Masquer ce qui est déjà dans Sonarr » cache ce groupe et les suites d'une
//   série déjà suivie (`?hide_existing=1`) ; chaque suite dit si sa série
//   d'origine est dans Sonarr, quand ses ids sont connus.
// - Ligne à choisir : la série choisie (ou le nombre de séries proposées par
//   Sonarr) et « Rapprochement manuel » (#633), qui ouvre la fenêtre du choix
//   (`AnimeManualMatchDialog`) : séries proposées par Sonarr, recherche d'une
//   autre série dans Sonarr ou TMDB (ajoutée aux candidats de la ligne), et
//   « Mémoriser » le choix (correspondance AniList → TVDB globale, reprise aux
//   aperçus suivants). Une ligne mémorisée porte un badge et « Oublier », et
//   la liste de toutes les correspondances s'ouvre depuis les filtres
//   (`AnimeMappingsDialog`). Sélection et choix sont gardés d'un aperçu à
//   l'autre de la même saison.
// - Options d'ajout (profil de qualité, dossier racine, recherche immédiate)
//   et compte rendu de l'import. Sans droit d'écriture : aperçu seul.
// Cinéma (design/cinema/DESIGN.md §4 bis, modèle Découvrir et bibliothèques) :
// segmenté des saisons, lignes à vignette de bibliothèque (`MediaListItem`),
// carte de réglages pour les options, barre d'actions flottante sur mobile.
import {
  ANIME_SEASONS,
  anilistAnimeUrl,
  animeSeasonProgressSchema,
  animeSeasonTopic,
  type AnimeMappingSave,
  type AnimeSeason,
  type AnimeSeasonCandidate,
  type AnimeSeasonImportReport,
  type AnimeSeasonPreview,
  type AnimeSeasonProgress as Progress,
  type AnimeSeasonRow,
  type AnimeSeasonRowStatus,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { ApiError, validationMessages } from '../../app/api/client';
import { copyText } from '../../app/clipboard';
import { animeSeasonInstances } from '../../app/home-tabs';
import { useLiveTopics } from '../../app/live';
import { isConfigured } from '../../app/services';
import { useActionBar } from '../../app/service-chrome';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import EmptyState from '../../components/EmptyState.vue';
import MediaListItem from '../../components/ds/MediaListItem.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import {
  msBookmarkFill,
  msBookmarkRemove,
  msContentCopy,
  msDownload,
  msLiveTv,
  msManageSearch,
  msOpenInNew,
  msSearch,
  msTune,
} from '../../components/symbols';
import { seriesApi, seriesKeys } from '../series/series-api';
import AnimeManualMatchDialog from './AnimeManualMatchDialog.vue';
import AnimeMappingsDialog from './AnimeMappingsDialog.vue';
import AnimeSeasonProgress from './AnimeSeasonProgress.vue';
import DiscoverHeader from './DiscoverHeader.vue';
import {
  OUTCOME_COLORS,
  OUTCOME_ORDER,
  ROW_GROUPS,
  STATUS_COLORS,
  addManualCandidate,
  animeCoverUrl,
  animeSeasonApi,
  animeSeasonKeys,
  candidateLabel,
  carrySelection,
  defaultSelection,
  failureKey,
  importItems,
  isAnimeSeason,
  isSelectable,
  needsChoice,
  mappingToSave,
  mappingsById,
  parseSeasonYear,
  rowMeta,
  rowsByStatus,
  visibleGroups,
  seasonOf,
  seasonPeriod,
  seasonYears,
  titleWithYear,
  withManualCandidates,
} from './anime-season';

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();
const session = useSessionStore();
const client = useQueryClient();
const notify = useNotifyStore();
const { smAndDown } = useDisplay();

// ── Recherche lancée : saison, année et instance (URL) ─────────────────────
const now = seasonOf(new Date());
const instances = computed(() => animeSeasonInstances(session.services, session.can));
const season = computed<AnimeSeason>(() =>
  isAnimeSeason(route.query.season) ? route.query.season : now.season,
);
const year = computed(() => parseSeasonYear(route.query.year) ?? now.year);
/** Recherche lancée : l'adresse porte une saison et une année. */
const launched = computed(
  () => isAnimeSeason(route.query.season) && parseSeasonYear(route.query.year) !== null,
);
const slug = computed(() => {
  const wanted = route.query.instance;
  const rows = instances.value;
  return (
    rows.find((row) => row.slug === wanted) ??
    rows.find((row) => row.isDefault) ??
    rows[0] ??
    null
  )?.slug;
});
/** Met à jour la requête ; `undefined` retire le paramètre. */
function setQuery(patch: Record<string, string | undefined>): void {
  const query = Object.fromEntries(
    Object.entries({ ...route.query, ...patch }).filter(([, value]) => value !== undefined),
  );
  void router.replace({ query });
}
const hideExisting = computed(() => route.query.hide_existing === '1');

// ── Choix en cours, envoyés par « Rechercher » ─────────────────────────────
const pickedSeason = ref<AnimeSeason>(season.value);
const pickedYear = ref(year.value);
const pickedSlug = ref(slug.value);
// Adresse changée (recherche lancée, retour du navigateur) : les choix la suivent.
watch([season, year, slug], () => {
  pickedSeason.value = season.value;
  pickedYear.value = year.value;
  pickedSlug.value = slug.value;
});
/** Choix différents de la recherche affichée. */
const changed = computed(
  () =>
    pickedSeason.value !== season.value ||
    pickedYear.value !== year.value ||
    pickedSlug.value !== slug.value,
);
function launch(): void {
  if (launched.value && !changed.value) {
    if (!preview.isFetching.value) void preview.refetch();
    return;
  }
  setQuery({
    season: pickedSeason.value,
    year: String(pickedYear.value),
    instance: instances.value.length > 1 ? pickedSlug.value : undefined,
  });
}
const seasonOptions = computed(() =>
  ANIME_SEASONS.map((value) => ({
    value,
    label: t(`decouverte.anime_season.seasons.${value.toLowerCase()}`),
  })),
);
/** Période de la saison choisie (« Janvier – mars 2027 »). */
const period = computed(() => {
  const { start, end } = seasonPeriod(pickedSeason.value, pickedYear.value, locale.value);
  return t('decouverte.anime_season.period', { start, end, year: pickedYear.value });
});
const yearItems = computed(() => {
  const years = seasonYears(now.year);
  return years.includes(pickedYear.value) ? years : [pickedYear.value, ...years];
});
const instanceItems = computed(() =>
  instances.value.map((row) => ({ value: row.slug, title: row.name })),
);
/** Saison (et instance, s'il y en a plusieurs) des résultats affichés. */
const shownTarget = computed(() => {
  const label = t('decouverte.anime_season.mapping.season', {
    season: t(`decouverte.anime_season.seasons.${season.value.toLowerCase()}`),
    year: year.value,
  });
  const name = instances.value.find((row) => row.slug === slug.value)?.name;
  return instances.value.length > 1 && name !== undefined ? `${label} · ${name}` : label;
});
const canWrite = computed(
  () => slug.value !== undefined && session.can('sonarr', slug.value, 'write'),
);

// ── Aperçu ─────────────────────────────────────────────────────────────────
const preview = useQuery({
  queryKey: computed(() => animeSeasonKeys.preview(slug.value ?? '', season.value, year.value)),
  queryFn: ({ signal }) =>
    animeSeasonApi.preview(slug.value ?? '', season.value, year.value, signal),
  enabled: computed(() => slug.value !== undefined && launched.value),
  staleTime: 300_000,
  retry: false,
});
/** Avancement du chargement en cours ; `null` tant que le flux n'en a pas donné. */
const progress = ref<Progress | null>(null);
const progressTopic = computed(() =>
  slug.value !== undefined && preview.isFetching.value
    ? animeSeasonTopic(slug.value, season.value, year.value)
    : null,
);
watch(progressTopic, () => {
  progress.value = null;
});
useLiveTopics(
  () => (progressTopic.value === null ? [] : [progressTopic.value]),
  (topic, data) => {
    // `null` : chargement pas encore commencé, ou fini (la réponse arrive).
    const parsed = animeSeasonProgressSchema.safeParse(data);
    if (parsed.success && topic === progressTopic.value) progress.value = parsed.data;
  },
  () => {
    progress.value = null;
  },
);
/** Candidats ajoutés par un rapprochement manuel, par id AniList (saison affichée). */
const manualCandidates = ref(new Map<number, AnimeSeasonCandidate[]>());
/** Aperçu avec ces candidats : sélection, choix et import s'en servent comme des autres. */
const shownPreview = computed(() =>
  preview.data.value === undefined
    ? undefined
    : withManualCandidates(preview.data.value, manualCandidates.value),
);
const rows = computed(() => shownPreview.value?.rows ?? []);
const groups = computed(() => rowsByStatus(rows.value));
const visible = computed(() => visibleGroups(groups.value, hideExisting.value));
const shownGroups = computed(() => ROW_GROUPS.filter((status) => visible.value[status].length > 0));
const previewError = computed(() => {
  const error = preview.error.value;
  if (error === null) return null;
  return error instanceof ApiError && error.service === 'anilist'
    ? 'decouverte.anime_season.error.anilist'
    : 'decouverte.anime_season.error.preview';
});

/** Lignes cochées (id AniList) et candidat choisi des lignes « à vérifier ». */
const selected = ref(new Set<number>());
const choices = ref(new Map<number, number>());
const report = ref<AnimeSeasonImportReport | null>(null);
/** Lignes envoyées au dernier import : le compte rendu porte sur elles. */
const submitted = ref(new Set<number>());
// Nouvelle saison ou instance : sélection par défaut, compte rendu effacé.
watch(
  () => [slug.value, season.value, year.value] as const,
  () => {
    report.value = null;
  },
);
/** Dernier aperçu affiché et sa clé : un nouvel aperçu de la même saison garde la sélection. */
let shown: { key: string; preview: AnimeSeasonPreview } | null = null;
watch(
  () => shownPreview.value,
  (value) => {
    const key = `${slug.value ?? ''}:${season.value}:${String(year.value)}`;
    if (value === undefined) {
      choices.value = new Map();
      selected.value = new Set();
    } else if (shown?.key === key) {
      const next = carrySelection(shown.preview, value, selected.value, choices.value);
      selected.value = next.selected;
      choices.value = next.choices;
    } else {
      choices.value = new Map();
      selected.value = defaultSelection(value);
      if (manualCandidates.value.size > 0) manualCandidates.value = new Map();
    }
    shown = value === undefined ? null : { key, preview: value };
  },
  { immediate: true },
);

function toggle(row: AnimeSeasonRow): void {
  if (!canWrite.value || !isSelectable(row)) return;
  const next = new Set(selected.value);
  if (next.has(row.anilistId)) next.delete(row.anilistId);
  else if (row.match !== null || choices.value.has(row.anilistId)) next.add(row.anilistId);
  selected.value = next;
}
function choose(row: AnimeSeasonRow, tvdbId: number | null): void {
  const nextChoices = new Map(choices.value);
  const nextSelected = new Set(selected.value);
  if (tvdbId === null) {
    nextChoices.delete(row.anilistId);
    nextSelected.delete(row.anilistId);
  } else {
    nextChoices.set(row.anilistId, tvdbId);
    nextSelected.add(row.anilistId);
  }
  choices.value = nextChoices;
  selected.value = nextSelected;
}
function selectGroup(status: AnimeSeasonRowStatus, value: boolean): void {
  const next = new Set(selected.value);
  for (const row of groups.value[status]) {
    if (!isSelectable(row)) continue;
    if (!value) next.delete(row.anilistId);
    else if (row.match !== null || choices.value.has(row.anilistId)) next.add(row.anilistId);
  }
  selected.value = next;
}
const items = computed(() => importItems(rows.value, selected.value, choices.value));
const selectable = computed(() => rows.value.some(isSelectable));
/** Série choisie d'une ligne (« Hoshizora Kitchen · 20 janv. 2027 »), sinon `null`. */
function choiceLabel(row: AnimeSeasonRow): string | null {
  const tvdbId = choices.value.get(row.anilistId);
  const candidate = row.candidates.find((entry) => entry.tvdbId === tvdbId);
  return candidate === undefined ? null : candidateLabel(candidate, locale.value);
}

// ── Rapprochement manuel ───────────────────────────────────────────────────
/** Id AniList de la ligne du dernier rapprochement ouvert (gardé pendant la fermeture). */
const manualId = ref<number | null>(null);
const manualOpen = ref(false);
/** Ligne à jour : les candidats ajoutés par une recherche y apparaissent aussitôt. */
const manualRow = computed(
  () => rows.value.find((row) => row.anilistId === manualId.value) ?? null,
);
function openManual(row: AnimeSeasonRow): void {
  manualId.value = row.anilistId;
  manualOpen.value = true;
}
const tmdbAvailable = computed(
  () => isConfigured(session.services, 'tmdb') && session.can('tmdb', null, 'read'),
);
/** Série choisie à la main : ajoutée aux candidats de la ligne, puis choisie. */
function chooseManual(candidate: AnimeSeasonCandidate): void {
  const row = manualRow.value;
  if (row === null) return;
  manualCandidates.value = addManualCandidate(manualCandidates.value, row.anilistId, candidate);
  choose(row, candidate.tvdbId);
}

/** Copie le titre affiché d'une ligne (recherche manuelle dans Sonarr ou un indexeur). */
async function copyTitle(row: AnimeSeasonRow): Promise<void> {
  try {
    await copyText(row.title);
    notify.success('common.labels.copied', undefined, { history: false });
  } catch {
    notify.error('error.generic.message');
  }
}

// ── Correspondances mémorisées ─────────────────────────────────────────────
const mappingsOpen = ref(false);
const mappings = useQuery({
  queryKey: animeSeasonKeys.mappings,
  queryFn: ({ signal }) => animeSeasonApi.mappings(slug.value ?? '', signal),
  enabled: computed(() => slug.value !== undefined),
  staleTime: 60_000,
  retry: false,
});
const mappingItems = computed(() => mappings.data.value?.items ?? []);
const mappingOf = computed(() => mappingsById(mappingItems.value));
/** Une correspondance change les aperçus de toutes les instances. */
async function refreshMappings(): Promise<void> {
  await Promise.all([
    client.invalidateQueries({ queryKey: animeSeasonKeys.mappings }),
    client.invalidateQueries({ queryKey: animeSeasonKeys.all }),
  ]);
}
const remembering = useMutation({
  mutationFn: (body: AnimeMappingSave) => animeSeasonApi.saveMapping(slug.value ?? '', body),
  onSuccess: async () => {
    notify.success('decouverte.anime_season.mapping.saved', undefined, { history: false });
    manualOpen.value = false;
    await refreshMappings();
  },
  onError: () => {
    notify.error('error.generic.message');
  },
});
function remember(row: AnimeSeasonRow): void {
  const tvdbId = choices.value.get(row.anilistId);
  if (tvdbId === undefined || remembering.isPending.value) return;
  const body = mappingToSave(row, tvdbId, season.value, year.value);
  if (body !== null) remembering.mutate(body);
}
const forgetting = useMutation({
  mutationFn: (anilistId: number) => animeSeasonApi.forgetMapping(slug.value ?? '', anilistId),
  onSuccess: async () => {
    notify.success('decouverte.anime_season.mapping.forgotten', undefined, { history: false });
    await refreshMappings();
  },
  onError: () => {
    notify.error('error.generic.message');
  },
});
const forgettingId = computed(() =>
  forgetting.isPending.value ? (forgetting.variables.value ?? null) : null,
);
function forget(anilistId: number): void {
  if (!forgetting.isPending.value) forgetting.mutate(anilistId);
}
/** Série Sonarr d'une ligne mémorisée, d'après la liste des correspondances. */
function manualTarget(row: AnimeSeasonRow): string | null {
  const mapping = mappingOf.value.get(row.anilistId);
  return mapping === undefined ? null : titleWithYear(mapping.tvdbTitle, mapping.tvdbYear);
}

// ── Options d'ajout ────────────────────────────────────────────────────────
const config = useQuery({
  queryKey: computed(() => seriesKeys.config(slug.value ?? '')),
  queryFn: ({ signal }) => seriesApi.config(slug.value ?? '', signal),
  enabled: computed(() => slug.value !== undefined && canWrite.value && selectable.value),
  staleTime: 60_000,
  retry: false,
});
const qualityProfileId = ref(0);
const rootFolderPath = ref('');
const searchForMissing = ref(false);
watch(
  () => config.data.value,
  (value) => {
    qualityProfileId.value = value?.qualityProfiles[0]?.id ?? 0;
    rootFolderPath.value = value?.rootFolders[0]?.path ?? '';
  },
  { immediate: true },
);
const profileItems = computed(() =>
  (config.data.value?.qualityProfiles ?? []).map((p) => ({ value: p.id, title: p.name })),
);
const folderItems = computed(() => (config.data.value?.rootFolders ?? []).map((f) => f.path));

// ── Import ─────────────────────────────────────────────────────────────────
const importError = ref<string | null>(null);
const importing = useMutation({
  mutationFn: () =>
    animeSeasonApi.import(slug.value ?? '', {
      season: season.value,
      year: year.value,
      items: items.value,
      qualityProfileId: qualityProfileId.value,
      rootFolderPath: rootFolderPath.value,
      searchForMissing: searchForMissing.value,
    }),
  onMutate: () => {
    importError.value = null;
    submitted.value = new Set(items.value.map((item) => item.anilistId));
  },
  onSuccess: async (value) => {
    report.value = value;
    const mine = value.results.filter((result) => submitted.value.has(result.anilistId));
    const count = (outcome: string) => mine.filter((result) => result.outcome === outcome).length;
    const values = { added: count('added'), existing: count('existing'), failed: count('failed') };
    if (values.failed > 0) notify.error('decouverte.anime_season.report.toast', values);
    else notify.success('decouverte.anime_season.report.toast', values);
    await Promise.all([
      client.invalidateQueries({ queryKey: ['anime-season', slug.value ?? ''] }),
      client.invalidateQueries({ queryKey: seriesKeys.all(slug.value ?? '') }),
    ]);
  },
  onError: (error) => {
    importError.value = validationMessages(error)[0] ?? 'decouverte.anime_season.error.import';
  },
});
const canImport = computed(
  () => canWrite.value && items.value.length > 0 && rootFolderPath.value !== '',
);
function runImport(): void {
  if (canImport.value && !importing.isPending.value) importing.mutate();
}
const importLabel = computed(() =>
  t('decouverte.anime_season.import', { count: items.value.length }),
);
useActionBar(() => {
  if (!smAndDown.value || !canImport.value) return null;
  return {
    primary: {
      icon: msDownload,
      label: importLabel.value,
      onClick: runImport,
      loading: importing.isPending.value,
      testId: 'anime-season-import-mobile',
    },
    items: [],
  };
});

/** Séries envoyées au dernier import, avec leur issue (ajoutée, déjà présente, en échec…). */
const reportDetails = computed(() =>
  (report.value?.results ?? []).filter((result) => submitted.value.has(result.anilistId)),
);
const reportCounts = computed(() =>
  OUTCOME_ORDER.flatMap((outcome) => {
    const count = reportDetails.value.filter((result) => result.outcome === outcome).length;
    return count > 0 ? [{ outcome, count }] : [];
  }),
);
</script>

<template>
  <v-container
    fluid
    class="hb-page"
    :class="{ 'hb-page--fab': smAndDown && canImport }"
    data-test="anime-season-view"
  >
    <DiscoverHeader
      :title="t('decouverte.anime_season.title')"
      :subtitle="t('decouverte.anime_season.subtitle')"
    />

    <EmptyState
      v-if="slug === undefined"
      :icon="msLiveTv"
      :title="t('decouverte.anime_season.no_instance')"
      data-test="anime-season-no-instance"
    />
    <template v-else>
      <form class="anime-season__filters" @submit.prevent="launch">
        <div class="anime-season__season">
          <SegmentedControl
            v-model="pickedSeason"
            :options="seasonOptions"
            :aria-label="t('decouverte.anime_season.season_label')"
            :block="smAndDown"
            data-test="anime-season-season"
          />
          <p
            class="anime-season__period text-body-small text-muted num"
            data-test="anime-season-period"
          >
            {{ period }}
          </p>
        </div>
        <div class="anime-season__selects">
          <v-select
            v-model="pickedYear"
            :items="yearItems"
            :label="t('decouverte.anime_season.year_label')"
            density="compact"
            hide-details
            class="anime-season__year"
            data-test="anime-season-year"
          />
          <v-select
            v-if="instanceItems.length > 1"
            v-model="pickedSlug"
            :items="instanceItems"
            :label="t('decouverte.anime_season.instance_label')"
            density="compact"
            hide-details
            class="anime-season__instance"
            data-test="anime-season-instance"
          />
          <v-btn
            type="submit"
            color="primary"
            variant="flat"
            height="48"
            :prepend-icon="msSearch"
            :loading="preview.isFetching.value && !changed"
            class="anime-season__launch"
            data-test="anime-season-launch"
            >{{ t('decouverte.anime_season.launch') }}</v-btn
          >
          <v-switch
            :model-value="hideExisting"
            :label="t('decouverte.anime_season.hide_existing')"
            color="primary"
            density="compact"
            hide-details
            inset
            class="anime-season__hide"
            data-test="anime-season-hide-existing"
            @update:model-value="setQuery({ hide_existing: $event ? '1' : undefined })"
          />
          <v-btn
            variant="tonal"
            height="40"
            :prepend-icon="msBookmarkFill"
            class="anime-season__mappings-open"
            data-test="anime-season-mappings-open"
            @click="mappingsOpen = true"
          >
            {{ t('decouverte.anime_season.mapping.open') }}
            <span v-if="mappingItems.length > 0" class="num ms-2 text-muted">{{
              mappingItems.length
            }}</span>
          </v-btn>
        </div>
      </form>

      <EmptyState
        v-if="!launched"
        :icon="msSearch"
        :title="t('decouverte.anime_season.idle.title')"
        :text="t('decouverte.anime_season.idle.text')"
        data-test="anime-season-idle"
      />
      <p
        v-else-if="changed"
        class="text-body-small text-muted mb-4"
        data-test="anime-season-shown-target"
      >
        {{ t('decouverte.anime_season.shown', { target: shownTarget }) }}
      </p>
      <AnimeSeasonProgress
        v-if="preview.isFetching.value"
        :progress="progress"
        :compact="preview.data.value !== undefined"
      />
      <v-alert
        v-if="previewError && !preview.isFetching.value"
        type="error"
        variant="tonal"
        density="compact"
        class="mb-4"
        data-test="anime-season-error"
      >
        {{ t(previewError) }}
        <template #append>
          <v-btn variant="text" size="small" @click="preview.refetch()">{{
            t('decouverte.anime_season.retry')
          }}</v-btn>
        </template>
      </v-alert>

      <template v-if="preview.data.value">
        <v-alert
          v-if="!preview.data.value.mapping"
          type="info"
          variant="tonal"
          density="compact"
          class="mb-4"
          data-test="anime-season-no-mapping"
          >{{ t('decouverte.anime_season.no_mapping') }}</v-alert
        >
        <EmptyState
          v-if="rows.length === 0"
          :icon="msLiveTv"
          :title="t('decouverte.anime_season.empty')"
          data-test="anime-season-empty"
        />

        <div v-else class="anime-season__layout">
          <div class="anime-season__aside hb-stack">
            <!-- Compte rendu du dernier import. -->
            <SettingsCard
              v-if="report"
              :icon="msDownload"
              :title="t('decouverte.anime_season.report.title')"
              data-test="anime-season-report"
            >
              <div class="anime-season__counts">
                <StatusChip
                  v-for="entry in reportCounts"
                  :key="entry.outcome"
                  :color="OUTCOME_COLORS[entry.outcome]"
                  :label="
                    t(`decouverte.anime_season.outcome.${entry.outcome}`, { count: entry.count })
                  "
                  :data-test="`anime-season-report-${entry.outcome}`"
                />
              </div>
              <ul v-if="reportDetails.length > 0" class="anime-season__report-list">
                <li
                  v-for="result in reportDetails"
                  :key="result.anilistId"
                  :data-test="`anime-season-result-${result.anilistId}`"
                >
                  <div class="anime-season__report-text">
                    <span class="text-truncate">{{ result.title }}</span>
                    <span
                      v-if="result.outcome === 'failed'"
                      class="text-body-small text-error"
                      data-test="anime-season-result-reason"
                      >{{ t(failureKey(result.error)) }}</span
                    >
                  </div>
                  <StatusChip
                    :color="OUTCOME_COLORS[result.outcome]"
                    :label="t(`decouverte.anime_season.result.${result.outcome}`)"
                  />
                </li>
              </ul>
            </SettingsCard>

            <!-- Options d'ajout. -->
            <SettingsCard
              v-if="canWrite && selectable"
              :icon="msTune"
              :title="t('decouverte.anime_season.options.title')"
              :description="t('decouverte.anime_season.options.description')"
              data-test="anime-season-options"
            >
              <v-progress-linear v-if="config.isPending.value" indeterminate color="primary" />
              <v-alert
                v-else-if="config.isError.value"
                type="error"
                variant="tonal"
                density="compact"
                >{{ t('decouverte.anime_season.error.config') }}</v-alert
              >
              <div v-else class="anime-season__options">
                <v-select
                  v-model="qualityProfileId"
                  :items="profileItems"
                  :label="t('decouverte.anime_season.options.profile')"
                  density="compact"
                  hide-details
                  data-test="anime-season-profile"
                />
                <v-select
                  v-model="rootFolderPath"
                  :items="folderItems"
                  :label="t('decouverte.anime_season.options.folder')"
                  density="compact"
                  hide-details
                  data-test="anime-season-folder"
                />
                <v-switch
                  v-model="searchForMissing"
                  :label="t('decouverte.anime_season.options.search')"
                  color="primary"
                  density="compact"
                  hide-details
                  inset
                  data-test="anime-season-search"
                />
              </div>
              <v-alert
                v-if="importError"
                type="error"
                variant="tonal"
                density="compact"
                class="mt-3"
                data-test="anime-season-import-error"
                >{{ t(importError) }}</v-alert
              >
              <v-btn
                v-if="!smAndDown"
                color="primary"
                variant="flat"
                block
                class="my-3"
                :prepend-icon="msDownload"
                :disabled="!canImport"
                :loading="importing.isPending.value"
                data-test="anime-season-import"
                @click="runImport"
                >{{ importLabel }}</v-btn
              >
            </SettingsCard>
            <p
              v-else-if="!canWrite"
              class="text-body-small text-muted"
              data-test="anime-season-read-only"
            >
              {{ t('decouverte.anime_season.read_only') }}
            </p>
          </div>

          <div class="anime-season__list">
            <EmptyState
              v-if="shownGroups.length === 0"
              :icon="msLiveTv"
              :title="t('decouverte.anime_season.all_existing')"
              data-test="anime-season-all-existing"
            />
            <template v-for="status in shownGroups" :key="status">
              <section class="anime-season__group" :data-test="`anime-season-group-${status}`">
                <header class="anime-season__group-head">
                  <h2 class="hb-section-title">
                    {{ t(`decouverte.anime_season.group.${status}`) }}
                    <span class="text-muted num">{{ visible[status].length }}</span>
                  </h2>
                  <div
                    v-if="canWrite && visible[status].some(isSelectable)"
                    class="anime-season__group-actions"
                  >
                    <v-btn
                      variant="text"
                      size="small"
                      :data-test="`anime-season-all-${status}`"
                      @click="selectGroup(status, true)"
                      >{{ t('decouverte.anime_season.select_all') }}</v-btn
                    >
                    <v-btn
                      variant="text"
                      size="small"
                      :data-test="`anime-season-none-${status}`"
                      @click="selectGroup(status, false)"
                      >{{ t('decouverte.anime_season.select_none') }}</v-btn
                    >
                  </div>
                </header>
                <p class="anime-season__group-help text-body-small text-muted">
                  {{ t(`decouverte.anime_season.group_help.${status}`) }}
                </p>
                <v-card variant="flat" class="hb-library-list">
                  <div
                    v-for="row in visible[status]"
                    :key="row.anilistId"
                    class="anime-season__row"
                    :class="{
                      'anime-season__row--selected':
                        canWrite && isSelectable(row) && selected.has(row.anilistId),
                    }"
                    :data-test="`anime-season-row-${row.anilistId}`"
                  >
                    <MediaListItem
                      :title="row.title"
                      :image="animeCoverUrl(row.cover)"
                      :select-mode="canWrite && isSelectable(row)"
                      :selected="selected.has(row.anilistId)"
                      :passive="!canWrite || !isSelectable(row)"
                      @select="toggle(row)"
                    >
                      <template #meta>
                        <span v-for="value in rowMeta(row)" :key="value">{{ value }}</span>
                        <span v-if="row.episodes !== null">{{
                          t('decouverte.anime_season.episodes', { count: row.episodes })
                        }}</span>
                      </template>
                      <template #chips>
                        <StatusChip
                          :color="STATUS_COLORS[row.status]"
                          :label="t(`decouverte.anime_season.status.${row.status}`)"
                        />
                        <StatusChip
                          v-if="row.match?.source === 'manual'"
                          color="primary"
                          :icon="msBookmarkFill"
                          :label="t('decouverte.anime_season.mapping.badge')"
                          data-test="anime-season-manual-badge"
                        />
                        <StatusChip
                          v-if="row.sequelFollowed !== null"
                          :color="row.sequelFollowed ? 'info' : undefined"
                          :label="
                            t(
                              `decouverte.anime_season.sequel_origin.${row.sequelFollowed ? 'followed' : 'missing'}`,
                            )
                          "
                          data-test="anime-season-sequel-origin"
                        />
                        <span
                          v-if="row.titleRomaji && row.titleRomaji !== row.title"
                          class="text-body-small text-muted text-truncate"
                          >{{ row.titleRomaji }}</span
                        >
                      </template>
                      <template #append>
                        <v-btn
                          :icon="msContentCopy"
                          variant="text"
                          size="small"
                          color="muted"
                          :aria-label="
                            t('decouverte.anime_season.copy_title', { title: row.title })
                          "
                          :title="t('decouverte.anime_season.copy_title', { title: row.title })"
                          data-test="anime-season-copy"
                          @click="copyTitle(row)"
                        />
                        <v-btn
                          :href="anilistAnimeUrl(row.anilistId)"
                          target="_blank"
                          rel="noopener noreferrer"
                          :icon="msOpenInNew"
                          variant="text"
                          size="small"
                          color="muted"
                          :aria-label="
                            t('decouverte.anime_season.open_anilist', { title: row.title })
                          "
                          :title="t('decouverte.anime_season.open_anilist', { title: row.title })"
                          data-test="anime-season-anilist"
                        />
                      </template>
                    </MediaListItem>
                    <div
                      v-if="row.match?.source === 'manual'"
                      class="anime-season__resolve anime-season__manual"
                      data-test="anime-season-manual"
                    >
                      <span
                        v-if="manualTarget(row)"
                        class="anime-season__manual-target text-body-small text-muted"
                        data-test="anime-season-manual-target"
                        >{{
                          t('decouverte.anime_season.mapping.target', {
                            title: manualTarget(row),
                          })
                        }}</span
                      >
                      <v-btn
                        v-if="canWrite"
                        variant="text"
                        size="small"
                        class="anime-season__forget"
                        :prepend-icon="msBookmarkRemove"
                        :loading="forgettingId === row.anilistId"
                        :aria-label="
                          t('decouverte.anime_season.mapping.forget_label', { title: row.title })
                        "
                        data-test="anime-season-forget"
                        @click="forget(row.anilistId)"
                        >{{ t('decouverte.anime_season.mapping.forget') }}</v-btn
                      >
                    </div>
                    <div v-if="needsChoice(row)" class="anime-season__resolve">
                      <p
                        class="text-body-small mb-0"
                        :class="{ 'text-muted': !choiceLabel(row) }"
                        data-test="anime-season-choice"
                      >
                        {{
                          choiceLabel(row)
                            ? t('decouverte.anime_season.choice', { title: choiceLabel(row) })
                            : row.candidates.length > 0
                              ? t('decouverte.anime_season.candidates_count', {
                                  count: row.candidates.length,
                                })
                              : t(
                                  row.lookupFailed
                                    ? 'decouverte.anime_season.lookup_failed'
                                    : 'decouverte.anime_season.no_candidate',
                                )
                        }}
                      </p>
                      <v-btn
                        v-if="canWrite"
                        variant="text"
                        size="small"
                        class="anime-season__manual-open"
                        :prepend-icon="msManageSearch"
                        :aria-label="
                          t('decouverte.anime_season.manual.open_label', { title: row.title })
                        "
                        data-test="anime-season-manual-open"
                        @click="openManual(row)"
                        >{{ t('decouverte.anime_season.manual.open') }}</v-btn
                      >
                    </div>
                  </div>
                </v-card>
              </section>
            </template>
          </div>
        </div>
      </template>
      <AnimeManualMatchDialog
        v-model="manualOpen"
        :slug="slug ?? ''"
        :row="manualRow"
        :chosen="manualRow ? (choices.get(manualRow.anilistId) ?? null) : null"
        :tmdb-available="tmdbAvailable"
        :remembering="remembering.isPending.value"
        @choose="chooseManual"
        @clear="manualRow && choose(manualRow, null)"
        @remember="manualRow && remember(manualRow)"
      />
      <AnimeMappingsDialog
        v-model="mappingsOpen"
        :items="mappingItems"
        :loading="mappings.isPending.value"
        :error="mappings.isError.value"
        :can-write="canWrite"
        :forgetting="forgettingId"
        @forget="forget"
      />
    </template>
  </v-container>
</template>

<style scoped>
.anime-season__filters {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 12px 16px;
  margin-bottom: 20px;
}
.anime-season__season {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
@media (max-width: 959px) {
  .anime-season__season {
    flex: 1 1 100%;
  }
}
.anime-season__period {
  margin: 0;
  padding-left: 14px;
}
.anime-season__selects {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  flex: 1 1 260px;
}
.anime-season__year {
  flex: 0 1 140px;
  min-width: 120px;
}
.anime-season__hide {
  flex: 0 0 auto;
}
.anime-season__launch {
  flex: 0 0 auto;
}
@media (max-width: 599px) {
  .anime-season__year,
  .anime-season__launch {
    flex: 1 1 120px;
  }
}
.anime-season__instance {
  flex: 1 1 200px;
  max-width: 320px;
}
/* PC : liste à gauche, options et compte rendu dans une colonne collante. */
.anime-season__layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 20px;
}
@media (min-width: 1280px) {
  .anime-season__layout {
    grid-template-columns: minmax(0, 1fr) 360px;
    align-items: start;
  }
  .anime-season__aside {
    grid-column: 2;
    grid-row: 1;
    position: sticky;
    top: 16px;
  }
  .anime-season__list {
    grid-column: 1;
    grid-row: 1;
  }
}
.anime-season__group + .anime-season__group {
  margin-top: 24px;
}
.anime-season__group-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 12px;
}
.anime-season__group-actions {
  display: flex;
  gap: 4px;
}
.anime-season__group-help {
  margin: 2px 0 10px;
}
.anime-season__row + .anime-season__row {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
/* Ligne cochée : le fond de sélection couvre aussi le bloc du dessous
   (choix du candidat, correspondance mémorisée), pas seulement la vignette. */
.anime-season__row--selected {
  background: rgba(var(--v-theme-service), 0.12);
}
.anime-season__row--selected :deep(.media-item--selected) {
  background: transparent;
}
.anime-season__resolve {
  padding: 0 16px 12px 16px;
}
@media (min-width: 600px) {
  .anime-season__resolve {
    padding-left: 108px;
    max-width: 640px;
  }
}
.anime-season__manual-open {
  margin-top: 4px;
  margin-inline-start: -8px;
}
/* « Oublier » reste au bord droit de la ligne, sous les actions de la vignette,
   quelle que soit la longueur du nom : c'est le nom qui passe à la ligne. */
.anime-season__manual {
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: none;
}
.anime-season__manual-target {
  min-width: 0;
  overflow-wrap: anywhere;
}
.anime-season__forget {
  flex: 0 0 auto;
  margin-inline-start: auto;
}
.anime-season__options {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 10px 0 4px;
}
.anime-season__counts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}
.anime-season__report-list {
  list-style: none;
  margin: 0 0 12px;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.anime-season__report-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.anime-season__report-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}
</style>
