<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Fiche d'une série (`#modal-serie` de `series.html.twig`, P3a.2), en **page**
// à défilement en cartes à l'URL de l'original (`/medias/:slug/series/:id`,
// page n° 195 ; P5b.3) ; l'ancien `?open=<id>` y redirige.
//
// En-tête sur l'image de fond (affiche, statut, titre, chaîne · année · durée
// · certification · note, genres), rangée d'actions (suivi, recherche des
// manquants, actualisation, renommage, fichiers, édition), puis onglets dans
// l'URL (`?onglet=`, plan des écarts C1) : Saisons (synopsis, résumé, saisons
// et épisodes, suggestions), Fichiers (gestion des fichiers de la série),
// Historique (frise), Distribution (TMDB, si configuré), Réglages (édition,
// suppression). Les sections d'une saison (fichiers, renommage, historique),
// le renommage de la série et la recherche interactive s'ouvrent en feuille
// (bottom sheet sur mobile, dialogue sur desktop).
import { formatGb } from '../../app/format';
import type {
  Episode,
  SeriesDetail,
  SeriesEditRequest,
  SeriesLibraryItem,
  SeriesRelease,
} from '@hubarr/shared';
import {
  msBookmark,
  msBookmarkFill,
  msCheckCircle,
  msDelete,
  msEdit,
  msEditSquare,
  msError,
  msFileCopy,
  msHistory,
  msRefresh,
  msSearch,
  msTv,
} from '../../components/symbols';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { historyState } from '../../app/router/history-state';
import { useDisplay } from 'vuetify';
import { ApiError } from '../../app/api/client';
import { useLiveQuery } from '../../app/live';
import { useActionBar } from '../../app/service-chrome';
import BulkDeleteDialog from '../../components/BulkDeleteDialog.vue';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import EmptyState from '../../components/EmptyState.vue';
import OpenInPlexLink from '../../components/OpenInPlexLink.vue';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import ImportFollowButton from '../../components/ImportFollowButton.vue';
import { importFollowAction, useImportFollow } from '../profile/import-follows';
import DetailCard from '../../components/ds/DetailCard.vue';
import DetailFacts from '../../components/ds/DetailFacts.vue';
import DetailLayout from '../../components/ds/DetailLayout.vue';
import MetaLine from '../../components/ds/MetaLine.vue';
import DetailState from '../../components/ds/DetailState.vue';
import DetailTabs from '../../components/ds/DetailTabs.vue';
import { useDetailTab } from '../../app/detail-tab';
import { isConfigured } from '../../app/services';
import { useSessionStore } from '../../app/stores/session';
import { discoverApi } from '../discover/discover-api';
import MovieCredits from '../movies/MovieCredits.vue';
import WatchedBadge from '../activity/WatchedBadge.vue';
import { showEpisodes, useWatched, watchedCount, watchedProgress } from '../activity/watched';
import DetailSuggestions from '../discover/DetailSuggestions.vue';
import ArrReleaseList from '../../components/ArrReleaseList.vue';
import type { GrabState } from '../../components/release-sort';
import { reportedDownloads } from '../movies/library';
import { posterUrl } from '../movies/movie-display';
import { useArrCommand } from '../movies/useArrCommand';
import SeriesEditPanel from './SeriesEditPanel.vue';
import SeriesFileManager from './SeriesFileManager.vue';
import SeriesHistoryPanel from './SeriesHistoryPanel.vue';
import SeriesRenamePanel from './SeriesRenamePanel.vue';
import SeriesSeasons from './SeriesSeasons.vue';
import SubtitleSearchDialog from '../bazarr/SubtitleSearchDialog.vue';
import { useSeriesSubtitles } from '../bazarr/bazarr-api';
import { episodeCode } from './library';
import { seriesApi, seriesKeys } from './series-api';
import { queuedEpisodes, releaseLabels, type SearchState } from './series-detail';
import { SERIES_QUEUE_POLL_MS } from './series-queue';
import { useServiceAccess, vWrite } from '../../app/access';

const route = useRoute();
const router = useRouter();
// Paramètres de la route (la page est réutilisée d'une série à l'autre).
const props = computed(() => ({
  slug: String(route.params.slug ?? ''),
  seriesId: Number(route.params.id) || null,
}));

const { t } = useI18n();
const queryClient = useQueryClient();
const commands = useArrCommand({ statusOf: seriesApi.commandStatus });

const open = computed(() => props.value.seriesId !== null);
const id = computed(() => props.value.seriesId ?? 0);

// Série de la bibliothèque déjà en cache : en-tête affiché avant la fiche complète.
const preview = computed(() =>
  queryClient
    .getQueriesData<{ items?: SeriesLibraryItem[] }>({
      queryKey: [...seriesKeys.all(props.value.slug), 'library'],
    })
    .flatMap(([, data]) => data?.items ?? [])
    .find((item) => item.id === id.value),
);
/** La série a changé : la bibliothèque sera relue au retour. */
function emitChanged(): void {
  void queryClient.invalidateQueries({
    queryKey: [...seriesKeys.all(props.value.slug), 'library'],
  });
}
/** Retour à la bibliothèque : arrière si on en vient, sinon navigation. */
function goBack(): void {
  const library = router.resolve({ name: 'sonarr', params: { slug: props.value.slug } });
  const back = (historyState(router) as { back?: unknown } | null)?.back;
  if (typeof back === 'string' && back.startsWith(library.path)) router.back();
  else void router.push(library);
}

// ── Données ─────────────────────────────────────────────────────────────────

const detail = useQuery({
  queryKey: computed(() => seriesKeys.series(props.value.slug, id.value)),
  queryFn: ({ signal }) => seriesApi.info(props.value.slug, id.value, signal),
  enabled: open,
  retry: false,
});
const episodes = useQuery({
  queryKey: computed(() => seriesKeys.seriesSection(props.value.slug, id.value, 'episodes')),
  queryFn: ({ signal }) => seriesApi.episodes(props.value.slug, id.value, signal),
  enabled: open,
  retry: false,
});
const files = useQuery({
  queryKey: computed(() => seriesKeys.seriesSection(props.value.slug, id.value, 'files')),
  queryFn: ({ signal }) => seriesApi.files(props.value.slug, id.value, signal),
  enabled: open,
  retry: false,
});
// File de Sonarr (partagée avec l'onglet File d'attente) : épisodes en
// téléchargement ou en attente d'import, affichés comme tels plutôt que manquants.
const queue = useQuery({
  queryKey: computed(() => seriesKeys.queue(props.value.slug)),
  queryFn: ({ signal }) => seriesApi.queue(props.value.slug, signal),
  enabled: open,
  refetchInterval: useLiveQuery({
    topic: () => (open.value ? `queue.sonarr.${props.value.slug}` : null),
    queryKey: () => seriesKeys.queue(props.value.slug),
    fallbackMs: SERIES_QUEUE_POLL_MS,
    family: 'downloads',
  }),
  retry: false,
});
const queued = computed(() => queuedEpisodes(queue.data.value ?? [], id.value));

// Sous-titres des épisodes (Bazarr, lot 33) : langues par épisode et recherche.
const subtitles = useSeriesSubtitles(() => id.value);
const subtitleSearch = ref<{ open: boolean; episodeId: number | null }>({
  open: false,
  episodeId: null,
});
// Un épisode sorti de la file vient d'être importé : épisodes et fichiers à relire.
watch(queued, (current, previous) => {
  if (![...previous.keys()].some((key) => !current.has(key))) return;
  for (const section of ['episodes', 'files'] as const)
    void queryClient.invalidateQueries({
      queryKey: seriesKeys.seriesSection(props.value.slug, id.value, section),
    });
});

const series = computed<SeriesDetail | undefined>(() => detail.data.value);

// ── Onglets (plan des écarts C1), gardés dans l'URL ─────────────────────────
const session = useSessionStore();
/** Distribution lue sur TMDB (Sonarr n'en donne pas) : onglet seulement avec TMDB. */
const castAvailable = computed(
  () =>
    isConfigured(session.services, 'tmdb') &&
    series.value?.tmdbId !== undefined &&
    series.value.tmdbId !== null &&
    series.value.tmdbId > 0,
);
// Sans droit d'écriture, pas d'onglet « Réglages » (#415) : il ne contient que
// l'édition et la suppression ; une adresse directe mène à l'onglet par défaut.
const { canWrite: sonarrWrite } = useServiceAccess('sonarr', () => props.value.slug);
const tabValues = computed(() =>
  (['saisons', 'fichiers', 'historique', 'distribution', 'reglages'] as const).filter(
    (value) =>
      (value !== 'distribution' || castAvailable.value) &&
      (value !== 'reglages' || sonarrWrite.value),
  ),
);
const tab = useDetailTab(tabValues);
const tabs = computed(() =>
  tabValues.value.map((value) => ({ value, label: t(`media.detail.tabs.${value}`) })),
);
const tmdbCast = useQuery({
  queryKey: computed(() => ['discover', 'detail', 'tv', series.value?.tmdbId ?? 0] as const),
  queryFn: ({ signal }) => discoverApi.detail('tv', series.value?.tmdbId ?? 0, signal),
  enabled: computed(() => castAvailable.value && tab.value === 'distribution'),
  staleTime: 300_000,
  retry: false,
});
const cast = computed(() =>
  (tmdbCast.data.value?.cast ?? []).map((person) => ({
    person: {
      personName: person.name,
      personTmdbId: null,
      character: person.character,
      job: null,
      department: null,
      type: 'cast' as const,
      image: person.profile,
    },
    role: person.character,
  })),
);
const config = useQuery({
  queryKey: computed(() => seriesKeys.config(props.value.slug)),
  queryFn: ({ signal }) => seriesApi.config(props.value.slug, signal),
  enabled: computed(() => open.value && tab.value === 'reglages'),
  staleTime: 60_000,
});
// Épisodes vus par l'utilisateur connecté (Tracearr, lot 7).
const watchedIndex = useWatched();
const watchedEpisodes = computed(() =>
  series.value === undefined
    ? null
    : showEpisodes(watchedIndex.value, {
        tvdbId: series.value.tvdbId,
        tmdbId: series.value.tmdbId,
      }),
);
const watched = computed(() =>
  series.value === undefined
    ? null
    : watchedProgress(watchedCount(watchedEpisodes.value), series.value.episodeCount),
);
const notFound = computed(
  () => detail.error.value instanceof ApiError && detail.error.value.status === 404,
);
const title = computed(() => series.value?.title ?? preview.value?.title ?? '');
// « Me notifier des sorties » (#458) : épisodes importés de cette série.
const importFollow = useImportFollow(() =>
  series.value
    ? { kind: 'series', slug: props.value.slug, itemId: series.value.id, title: title.value }
    : null,
);
const year = computed(() => series.value?.year ?? preview.value?.year ?? null);
const fanart = computed(() => posterUrl(series.value?.fanart ?? null, 'w1280'));
const poster = computed(() =>
  posterUrl(series.value?.poster ?? preview.value?.poster ?? null, 'w342'),
);
const posterLarge = computed(() =>
  posterUrl(series.value?.poster ?? preview.value?.poster ?? null, 'w780'),
);

/** Relit la fiche, ses épisodes et ses fichiers (après une commande ou une modification). */
async function reloadAll(): Promise<void> {
  await queryClient.invalidateQueries({ queryKey: seriesKeys.series(props.value.slug, id.value) });
}

// ── Bannière de la fiche ────────────────────────────────────────────────────

interface Banner {
  type: 'info' | 'success' | 'warning' | 'error';
  text: string;
}
const banner = ref<Banner | null>(null);
let bannerTimer: ReturnType<typeof setTimeout> | undefined;
function showBanner(type: Banner['type'], text: string): void {
  clearTimeout(bannerTimer);
  banner.value = { type, text };
  if (type !== 'info') bannerTimer = setTimeout(() => (banner.value = null), 5_000);
}
watch(id, () => {
  banner.value = null;
  panel.value = null;
  searches.value = {};
});

function errorText(error: unknown): string {
  if (error instanceof ApiError && error.code === 'NETWORK')
    return t('media.series.detail.network_error');
  return t('media.series.detail.unknown_error');
}

/** Suit une commande (`pollCmd`) : bilan dans la bannière ; `true` si elle a abouti. */
async function follow(cmdId: number, label: string, isSearch: boolean): Promise<boolean> {
  showBanner('info', t('media.series.warnings.cmd_in_progress_tpl', { label }));
  const result = await commands.follow(props.value.slug, cmdId, ({ status, elapsed }) => {
    const msg =
      status.message ??
      t('media.series.detail.search_in_progress_generic_tpl', { seconds: elapsed });
    showBanner('info', t('media.series.warnings.cmd_elapsed_tpl', { label, msg }));
  });
  if (result.outcome === 'failed') {
    const error = result.status.message ?? t('media.series.detail.unknown_error');
    showBanner('error', t('media.series.warnings.cmd_failed_tpl', { label, error }));
    return false;
  }
  if (result.outcome !== 'completed') return false;
  const count = reportedDownloads(result.status.message ?? '');
  if (count !== null && count > 0) {
    showBanner('success', t('media.series.warnings.cmd_dl_ok_tpl', { label, count }));
  } else if (count === 0 && isSearch) {
    showBanner('warning', t('media.series.warnings.cmd_nothing_tpl', { label }));
  } else {
    showBanner('success', t('media.series.warnings.cmd_done_tpl', { label }));
  }
  return true;
}

// ── Actions de la série ─────────────────────────────────────────────────────

const busy = reactive({ monitor: false, refresh: false, search: false, saving: false });

async function toggleMonitor(): Promise<void> {
  const current = series.value;
  if (current === undefined) return;
  busy.monitor = true;
  try {
    await seriesApi.monitor(props.value.slug, current.id, !current.monitored);
    emitChanged();
    await reloadAll();
  } catch (error) {
    showBanner('error', errorText(error));
  } finally {
    busy.monitor = false;
  }
}

async function refresh(): Promise<void> {
  busy.refresh = true;
  try {
    const started = await seriesApi.refresh(props.value.slug, id.value);
    if (started.cmdId !== null) {
      busy.refresh = false;
      if (await follow(started.cmdId, t('media.series.warnings.refresh_label'), false)) {
        emitChanged();
        await reloadAll();
      }
    }
  } catch (error) {
    showBanner('error', errorText(error));
  } finally {
    busy.refresh = false;
  }
}

async function searchMissing(): Promise<void> {
  busy.search = true;
  try {
    const started = await seriesApi.search(props.value.slug, id.value);
    busy.search = false;
    if (started.count === 0) {
      showBanner('success', t('media.api.no_missing_episodes'));
    } else if (started.cmdId !== null) {
      await follow(started.cmdId, t('media.series.detail.search_series'), true);
    }
  } catch (error) {
    showBanner('error', errorText(error));
  } finally {
    busy.search = false;
  }
}

// ── Saisons et épisodes ─────────────────────────────────────────────────────

const searches = ref<Record<string, SearchState>>({});

async function runSearch(
  key: string,
  start: () => Promise<{ cmdId: number | null }>,
  label: string,
) {
  searches.value = { ...searches.value, [key]: 'running' };
  try {
    const started = await start();
    if (started.cmdId !== null) await follow(started.cmdId, label, true);
    searches.value = { ...searches.value, [key]: 'done' };
  } catch (error) {
    searches.value = Object.fromEntries(
      Object.entries(searches.value).filter(([name]) => name !== key),
    );
    showBanner('error', errorText(error));
  }
}

function searchEpisode(episode: Episode): void {
  void runSearch(
    `e${episode.id}`,
    () => seriesApi.episodeSearch(props.value.slug, [episode.id]),
    t('media.series.detail.search_cmd_episode'),
  );
}
function searchSeason(season: number): void {
  void runSearch(
    `s${season}`,
    () => seriesApi.seasonSearch(props.value.slug, id.value, season),
    t('media.series.detail.search_season_tpl', { n: season }),
  );
}

async function seasonMonitor(season: number, monitored: boolean): Promise<void> {
  try {
    await seriesApi.seasonMonitor(props.value.slug, {
      seriesId: id.value,
      seasonNumber: season,
      monitored,
    });
    emitChanged();
    await reloadAll();
  } catch (error) {
    showBanner('error', errorText(error));
  }
}

/** Suivi d'un ou plusieurs épisodes (Maj+clic) : mis à jour aussitôt, annulé en cas d'échec. */
async function episodeMonitor(episodeIds: number[], monitored: boolean): Promise<void> {
  const key = seriesKeys.seriesSection(props.value.slug, id.value, 'episodes');
  const before = queryClient.getQueryData<Episode[]>(key);
  queryClient.setQueryData<Episode[]>(key, (list) =>
    (list ?? []).map((episode) =>
      episodeIds.includes(episode.id) ? { ...episode, monitored } : episode,
    ),
  );
  const results = await Promise.allSettled(
    episodeIds.map((episodeId) => seriesApi.episodeMonitor(props.value.slug, episodeId, monitored)),
  );
  if (results.some((result) => result.status === 'rejected')) {
    queryClient.setQueryData(key, before);
    showBanner('error', t('media.series.detail.error'));
  }
}

// La cible survit à la fermeture du dialogue, qui précède l'émission de `confirm`.
const fileToDelete = ref<number | null>(null);
const fileDeleteOpen = ref(false);
function askDeleteFile(fileId: number): void {
  fileToDelete.value = fileId;
  fileDeleteOpen.value = true;
}
async function deleteFile(): Promise<void> {
  const fileId = fileToDelete.value;
  if (fileId === null) return;
  try {
    await seriesApi.deleteFile(props.value.slug, fileId);
    showBanner('success', t('media.series.detail.file_deleted'));
    emitChanged();
    await reloadAll();
  } catch {
    showBanner('error', t('media.series.detail.file_delete_error'));
  }
}

// ── Panneaux (historique, fichiers, renommage, édition, releases) ──────────

type ReleaseTarget = { kind: 'episode'; episode: Episode } | { kind: 'season'; season: number };
type Panel =
  | { kind: 'history'; season: number }
  | { kind: 'files'; season: number }
  | { kind: 'rename'; season: number | null }
  | { kind: 'releases'; target: ReleaseTarget };
const panel = ref<Panel | null>(null);

const panelTitle = computed(() => {
  const value = panel.value;
  if (value === null) return '';
  switch (value.kind) {
    case 'history':
      return t('media.series.detail.history');
    case 'files':
      return t('media.series.detail.filemanager_season_title_tpl', { n: value.season });
    case 'rename':
      return t('media.series.detail.rename_files');
    case 'releases':
      return value.target.kind === 'season'
        ? t('media.series.detail.releases_season_tpl', { n: value.target.season })
        : t('media.series.detail.releases_episode_tpl', {
            label: episodeCode(
              value.target.episode.seasonNumber,
              value.target.episode.episodeNumber,
            ),
          });
  }
});

const history = useQuery({
  queryKey: computed(() => seriesKeys.seriesSection(props.value.slug, id.value, 'history')),
  queryFn: ({ signal }) => seriesApi.history(props.value.slug, id.value, signal),
  enabled: open,
  staleTime: 0,
  retry: false,
});

function openPanel(next: Panel): void {
  if (next.kind === 'releases') void loadReleases(next.target);
  panel.value = next;
}

async function onPanelSaved(): Promise<void> {
  emitChanged();
  await reloadAll();
}

// Recherche interactive.
interface ReleasesState {
  loading: boolean;
  error: 'timeout' | 'error' | null;
  list: SeriesRelease[];
  grabs: Record<string, GrabState>;
}
const releases = reactive<ReleasesState>({ loading: false, error: null, list: [], grabs: {} });
let releaseSeq = 0;
async function loadReleases(target: ReleaseTarget): Promise<void> {
  const seq = ++releaseSeq;
  Object.assign(releases, { loading: true, error: null, list: [], grabs: {} });
  try {
    const list =
      target.kind === 'episode'
        ? await seriesApi.episodeReleases(props.value.slug, target.episode.id)
        : await seriesApi.seasonReleases(props.value.slug, id.value, target.season);
    if (seq === releaseSeq) releases.list = list;
  } catch (error) {
    if (seq !== releaseSeq) return;
    releases.error =
      error instanceof ApiError && error.code === 'SEARCH_TIMED_OUT' ? 'timeout' : 'error';
  } finally {
    if (seq === releaseSeq) releases.loading = false;
  }
}
const labels = computed(() => releaseLabels(t, releases.list));
async function grab(release: SeriesRelease): Promise<void> {
  releases.grabs = { ...releases.grabs, [release.guid]: 'pending' };
  try {
    await seriesApi.grab(props.value.slug, release.guid, release.indexerId);
    releases.grabs = { ...releases.grabs, [release.guid]: 'done' };
    showBanner('success', t('media.series.detail.download_started'));
  } catch (error) {
    releases.grabs = { ...releases.grabs, [release.guid]: 'failed' };
    const message = error instanceof ApiError ? (error.serverMessage ?? '') : '';
    showBanner(
      'error',
      t('media.series.detail.grab_error_tpl', {
        error: message || t('media.series.detail.unknown_error'),
      }),
    );
  }
}

// ── Édition, suppression ────────────────────────────────────────────────────

async function saveEdit(changes: SeriesEditRequest): Promise<void> {
  busy.saving = true;
  try {
    const { series: updated } = await seriesApi.edit(props.value.slug, id.value, changes);
    queryClient.setQueryData(seriesKeys.series(props.value.slug, id.value), updated);
    showBanner('success', t('media.series.detail.series_updated'));
    emitChanged();
  } catch (error) {
    showBanner('error', t('media.series.detail.save_error_tpl', { error: errorText(error) }));
  } finally {
    busy.saving = false;
  }
}
async function updatePath(path: string): Promise<void> {
  try {
    const { series: updated } = await seriesApi.edit(props.value.slug, id.value, { path });
    queryClient.setQueryData(seriesKeys.series(props.value.slug, id.value), updated);
    showBanner('success', t('media.series.detail.path_updated'));
    emitChanged();
  } catch (error) {
    showBanner('error', t('media.series.detail.save_error_tpl', { error: errorText(error) }));
  }
}

const deleteOpen = ref(false);
const deleting = ref(false);
async function confirmRemove(deleteFiles: boolean, addImportExclusion: boolean): Promise<void> {
  deleting.value = true;
  try {
    await seriesApi.remove(props.value.slug, id.value, { deleteFiles, addImportExclusion });
    deleteOpen.value = false;
    emitChanged();
    // Bannière de la bibliothèque (état de l'historique).
    await router.replace({
      name: 'sonarr',
      params: { slug: props.value.slug },
      state: { removedSeries: title.value },
    });
  } catch (error) {
    deleteOpen.value = false;
    showBanner('error', errorText(error));
  } finally {
    deleting.value = false;
  }
}

// ── Affichage ───────────────────────────────────────────────────────────────

const overviewOpen = ref(false);
const progress = computed(() => {
  const value = series.value ?? preview.value;
  if (value === undefined) return null;
  return { files: value.episodeFileCount, total: value.episodeCount, percent: value.percent };
});
const stateDetail = computed(() => {
  const value = series.value;
  if (!value) return '';
  const status =
    value.status === 'continuing'
      ? t('media.series.status.continuing')
      : value.status === 'ended'
        ? t('media.series.status.ended')
        : null;
  return [t(value.monitored ? 'media.page.monitored' : 'media.page.unmonitored'), status]
    .filter((part): part is string => part !== null)
    .join(' · ');
});
/** Chiffres clés de la colonne : note, saisons, taille. */
const facts = computed(() => {
  const value = series.value;
  if (!value) return [];
  return [
    {
      key: 'rating',
      label: t('media.page.rating'),
      value: value.ratings && value.ratings > 0 ? value.ratings.toFixed(1) : null,
    },
    { key: 'seasons', label: t('media.page.seasons'), value: String(value.seasonCount) },
    {
      key: 'size',
      label: t('media.page.size'),
      value: (value.sizeGb ?? 0) > 0 ? formatGb(value.sizeGb ?? 0) : null,
    },
  ].filter((fact): fact is { key: string; label: string; value: string } => !!fact.value);
});
// Speed-dial (mobile, D130, P5b.4) : renommage, fichiers et édition, à la
// place du FAB d'ajout ; recherche et actualisation restent dans la rangée
// d'actions, avec le suivi.
const { smAndDown } = useDisplay();
// Mobile (refonte §4 bis) : barre d'actions fixe — recherche des manquants,
// suivi ; actualisation, renommage, fichiers et édition dans « Plus ».
useActionBar(() =>
  smAndDown.value && series.value
    ? {
        primary: {
          icon: msSearch,
          label: t('media.series.detail.search_monitored'),
          testId: 'series-search-missing',
          loading: busy.search,
          onClick: () => void searchMissing(),
        },
        items: [
          {
            icon: series.value.monitored ? msBookmarkFill : msBookmark,
            label: t(
              series.value.monitored
                ? 'media.series.detail.unmonitor'
                : 'media.series.detail.monitor',
            ),
            testId: 'series-monitor',
            loading: busy.monitor,
            pressed: series.value.monitored,
            onClick: () => void toggleMonitor(),
          },
        ],
        more: [
          ...importFollowAction(importFollow, t),
          {
            icon: msRefresh,
            label: t('media.series.detail.refresh_scan'),
            testId: 'series-refresh',
            onClick: () => void refresh(),
          },
          {
            icon: msEditSquare,
            label: t('media.series.detail.rename_files'),
            testId: 'series-rename-open',
            onClick: () => {
              openPanel({ kind: 'rename', season: null });
            },
          },
          {
            icon: msFileCopy,
            label: t('media.series.detail.manage_files'),
            testId: 'series-files-open',
            onClick: () => {
              tab.value = 'fichiers';
            },
          },
          {
            icon: msEdit,
            label: t('media.series.detail.modify'),
            testId: 'series-edit-open',
            onClick: () => {
              tab.value = 'reglages';
            },
          },
        ],
      }
    : null,
);
</script>

<template>
  <div class="detail-page" data-test="series-detail">
    <ServiceDownBanner service="sonarr" :instance="props.slug" />
    <DetailLayout
      :title="title"
      :fanart="fanart"
      :poster="poster"
      :poster-large="posterLarge"
      title-test="series-title"
      back-test="series-detail-close"
      tone="series"
      service="sonarr"
      :slug="props.slug"
      @back="goBack"
    >
      <template #title
        >{{ title }}<template v-if="year"> ({{ year }})</template></template
      >
      <template #meta>
        <MetaLine v-if="series" :muted="false" class="series-page__meta">
          <span v-if="series.network">{{ series.network }}</span>
          <span v-if="series.runtime" class="num">{{
            t('dashboard.quicklook.runtime', { min: series.runtime })
          }}</span>
          <span v-if="series.certification">{{ series.certification }}</span>
          <span v-for="genre in series.genres" :key="genre">{{ genre }}</span>
          <OpenInPlexLink
            type="show"
            :tvdb-id="series.tvdbId"
            :tmdb-id="series.tmdbId"
            :imdb-id="series.imdbId"
          />
        </MetaLine>
        <MetaLine v-if="series" :muted="false" class="series-page__meta" data-test="series-badges">
          <span v-if="series.status === 'continuing'">{{
            t('media.series.status.continuing')
          }}</span>
          <span v-else-if="series.status === 'ended'">{{ t('media.series.status.ended') }}</span>
          <span v-if="series.seriesType === 'anime'">{{ t('media.series.status.anime') }}</span>
          <span class="num">{{
            t('media.series.status.season_tpl', { count: series.seasonCount })
          }}</span>
          <WatchedBadge v-if="watched" :progress="watched" />
        </MetaLine>
        <DetailFacts v-if="series" :facts="facts" />
      </template>

      <!-- État : épisodes présents, suivi, statut de diffusion, taille -->
      <template v-if="series && progress" #status>
        <DetailState
          :color="progress.percent === 100 ? 'success' : 'warning'"
          :icon="progress.percent === 100 ? msCheckCircle : msError"
          :title="t('media.page.episodes', { files: progress.files, total: progress.total })"
          :subtitle="stateDetail"
        />
      </template>
      <!-- Actions (grand écran ; sur mobile, la barre d'actions fixe) : recherche
           d'abord, suivi (état explicite), renommage, actualisation ; fichiers et
           édition ont leurs onglets. -->
      <template v-if="series" #actions>
        <v-btn
          v-write
          :prepend-icon="msSearch"
          color="primary"
          variant="flat"
          :loading="busy.search"
          data-test="series-search-missing"
          @click="searchMissing"
          >{{ t('media.series.detail.search_monitored') }}</v-btn
        >
        <v-btn
          v-write
          :prepend-icon="series.monitored ? msBookmarkFill : msBookmark"
          variant="outlined"
          :aria-pressed="series.monitored"
          :loading="busy.monitor"
          data-test="series-monitor"
          @click="toggleMonitor"
          >{{
            t(series.monitored ? 'media.series.detail.unmonitor' : 'media.series.detail.monitor')
          }}</v-btn
        >
        <v-btn
          v-write
          :prepend-icon="msEditSquare"
          variant="outlined"
          data-test="series-rename-open"
          @click="openPanel({ kind: 'rename', season: null })"
          >{{ t('media.series.detail.rename_files') }}</v-btn
        >
        <v-btn
          v-write
          :icon="msRefresh"
          variant="outlined"
          :loading="busy.refresh"
          :aria-label="t('media.series.detail.refresh_scan')"
          :title="t('media.series.detail.refresh_scan')"
          data-test="series-refresh"
          @click="refresh"
        />
        <ImportFollowButton :follow="importFollow" />
      </template>

      <template v-if="series" #tabs>
        <DetailTabs v-model="tab" :tabs="tabs" />
      </template>

      <EmptyState v-if="notFound" :icon="msError" :title="t('media.api.series_not_found')" />
      <EmptyState
        v-else-if="detail.isError.value && !series"
        :icon="msError"
        :title="t('media.series.detail.load_error_short')"
      >
        <v-btn variant="tonal" @click="detail.refetch()">{{ t('common.action.retry') }}</v-btn>
      </EmptyState>
      <div v-else-if="!series" class="d-flex justify-center pa-8">
        <v-progress-circular indeterminate color="service" />
      </div>
      <template v-else>
        <v-alert
          v-if="banner"
          :type="banner.type"
          variant="tonal"
          density="compact"
          class="mb-3"
          data-test="series-detail-banner"
        >
          <div class="d-flex align-center ga-2">
            <v-progress-circular v-if="banner.type === 'info'" indeterminate size="16" width="2" />
            <span>{{ banner.text }}</span>
          </div>
        </v-alert>

        <!-- Saisons : synopsis, résumé, saisons et épisodes, suggestions -->
        <div v-if="tab === 'saisons'" class="detail-page__cards">
          <DetailCard :title="t('media.series.detail.synopsis')" class="detail-page__wide">
            <p
              class="text-body-medium detail-overview"
              :class="{ 'detail-overview--clamped': !overviewOpen }"
            >
              {{ series.overview || t('media.series.detail.no_synopsis') }}
            </p>
            <v-btn
              v-if="(series.overview ?? '').length > 280"
              variant="text"
              size="small"
              class="detail-link-action"
              @click="overviewOpen = !overviewOpen"
              >{{ t(overviewOpen ? 'common.action.close' : 'common.action.view_more') }}</v-btn
            >
          </DetailCard>

          <!-- Résumé (téléchargés, taille, manquants ; `B2-Fiche-Serie`), puis les
               saisons, une carte chacune. -->
          <DetailCard
            :title="t('media.series.detail.seasons')"
            :icon="msTv"
            class="detail-page__wide"
          >
            <div v-if="progress" class="series-summary" data-test="series-progress">
              <div class="series-summary__item">
                <span class="series-summary__label">{{ t('media.films.stats.downloaded') }}</span>
                <strong class="num">{{ progress.files }}/{{ progress.total }}</strong>
              </div>
              <div class="series-summary__item">
                <span class="series-summary__label">{{ t('media.series.stats.total_size') }}</span>
                <strong class="num">{{ formatGb(series.sizeGb ?? 0) }}</strong>
              </div>
              <div class="series-summary__item">
                <span class="series-summary__label">{{
                  t('media.films.filters.status.missing')
                }}</span>
                <strong
                  class="num"
                  :class="progress.total - progress.files > 0 ? 'text-error' : 'text-success'"
                  >{{ Math.max(0, progress.total - progress.files) }}</strong
                >
              </div>
              <v-progress-linear
                :model-value="progress.percent"
                :color="progress.percent === 100 ? 'success' : 'primary'"
                height="6"
                rounded
                class="series-summary__bar"
              />
            </div>
          </DetailCard>
          <div class="detail-page__wide">
            <v-progress-linear v-if="episodes.isPending.value" indeterminate color="service" />
            <SeriesSeasons
              v-else
              :slug="props.slug"
              :episodes="episodes.data.value ?? []"
              :files="files.data.value ?? []"
              :series-monitored="series.monitored"
              :searches="searches"
              :watched="watchedEpisodes"
              :queued="queued"
              :subtitles="subtitles.episodes.value"
              @season-monitor="seasonMonitor"
              @episode-monitor="episodeMonitor"
              @search-episode="searchEpisode"
              @interactive-episode="
                (episode) => openPanel({ kind: 'releases', target: { kind: 'episode', episode } })
              "
              @search-season="searchSeason"
              @interactive-season="
                (season) => openPanel({ kind: 'releases', target: { kind: 'season', season } })
              "
              @season-files="(season) => openPanel({ kind: 'files', season })"
              @season-rename="(season) => openPanel({ kind: 'rename', season })"
              @season-history="(season) => openPanel({ kind: 'history', season })"
              @delete-file="askDeleteFile"
              @subtitle-search="
                (episode) => (subtitleSearch = { open: true, episodeId: episode.id })
              "
            />
            <SubtitleSearchDialog
              v-model="subtitleSearch.open"
              kind="episode"
              :item-id="subtitleSearch.episodeId"
              :series-id="id"
              @downloaded="subtitles.query.refetch()"
            />
          </div>

          <!-- Suggestions TMDB : recommandations et similaires -->
          <DetailSuggestions type="tv" :tmdb-id="series.tmdbId" class="detail-page__wide" />
        </div>

        <!-- Fichiers de la série (en lecture seule sans droit d'écriture, #415) -->
        <DetailCard
          v-else-if="tab === 'fichiers'"
          :title="
            t(sonarrWrite ? 'media.series.detail.filemanager_title' : 'media.detail.tabs.fichiers')
          "
          data-test="series-files-tab"
        >
          <SeriesFileManager
            :slug="props.slug"
            :series-id="series.id"
            :season="null"
            :readonly="!sonarrWrite"
            @saved="onPanelSaved"
          />
        </DetailCard>

        <!-- Historique : frise complète -->
        <DetailCard
          v-else-if="tab === 'historique'"
          :title="t('media.series.detail.history')"
          :icon="msHistory"
          data-test="series-history-card"
        >
          <SeriesHistoryPanel :items="history.data.value" :season="null" />
        </DetailCard>

        <!-- Distribution (TMDB) -->
        <section v-else-if="tab === 'distribution'" data-test="series-cast">
          <v-progress-linear v-if="tmdbCast.isPending.value" indeterminate color="service" />
          <p v-else-if="cast.length === 0" class="text-body-medium text-muted">
            {{ t('media.films.detail.no_cast') }}
          </p>
          <MovieCredits v-else :people="cast" />
        </section>

        <!-- Réglages : édition (profil, suivi, dossier, étiquettes), suppression -->
        <template v-else-if="tab === 'reglages'">
          <DetailCard
            v-write
            :title="t('media.series.detail.modify')"
            :icon="msEdit"
            data-test="series-settings"
          >
            <SeriesEditPanel
              :slug="props.slug"
              :series="series"
              :config="config.data.value"
              :saving="busy.saving"
              @save="saveEdit"
              @update-path="updatePath"
              @delete="deleteOpen = true"
              @cancel="tab = 'saisons'"
            />
          </DetailCard>
          <!-- Suppression, repliée -->
          <v-expansion-panels v-write variant="accordion" class="mt-4 detail-more">
            <v-expansion-panel elevation="0" rounded="lg" eager>
              <v-expansion-panel-title>
                <span class="d-flex align-center ga-2 text-error"
                  ><v-icon :icon="msDelete" size="18" />{{ t('common.action.delete') }}</span
                >
              </v-expansion-panel-title>
              <v-expansion-panel-text>
                <v-btn
                  :prepend-icon="msDelete"
                  variant="tonal"
                  size="small"
                  color="error"
                  data-test="series-delete"
                  @click="deleteOpen = true"
                  >{{ t('media.series.detail.delete_series') }}</v-btn
                >
              </v-expansion-panel-text>
            </v-expansion-panel>
          </v-expansion-panels>
        </template>
      </template>
    </DetailLayout>

    <!-- Feuille de la section ouverte (bottom sheet sur mobile, dialogue sur desktop) -->
    <ResponsiveDialog
      :model-value="panel !== null"
      :title="panelTitle"
      :max-width="panel?.kind === 'releases' ? 1280 : 1000"
      @update:model-value="(v: boolean) => !v && (panel = null)"
    >
      <div v-if="panel && series" data-test="series-panel">
        <SeriesHistoryPanel
          v-if="panel.kind === 'history'"
          :items="history.data.value"
          :season="panel.season"
        />
        <SeriesFileManager
          v-else-if="panel.kind === 'files'"
          :slug="props.slug"
          :series-id="series.id"
          :season="panel.season"
          :readonly="!sonarrWrite"
          @saved="onPanelSaved"
        />
        <SeriesRenamePanel
          v-else-if="panel.kind === 'rename'"
          :slug="props.slug"
          :series-id="series.id"
          :season="panel.season"
          @done="onPanelSaved"
        />
        <div v-else-if="panel.kind === 'releases'" data-test="series-releases">
          <div v-if="releases.loading" class="d-flex align-center ga-2 pa-3 text-body-small">
            <v-progress-circular indeterminate size="16" width="2" />
            {{
              panel.target.kind === 'season'
                ? t('media.series.detail.interrogating_indexers_season_tpl', {
                    n: panel.target.season,
                  })
                : t('media.series.detail.interrogating_indexers')
            }}
          </div>
          <p v-else-if="releases.error" class="text-error text-body-small pa-3">
            {{
              releases.error === 'timeout'
                ? t('media.series.detail.loading_error_indexers')
                : t('media.series.detail.loading_error_full')
            }}
          </p>
          <p v-else-if="releases.list.length === 0" class="text-muted text-body-small pa-3">
            {{ t('media.series.detail.no_release_found') }}
          </p>
          <ArrReleaseList
            v-else
            :releases="releases.list"
            :grabs="releases.grabs"
            :labels="labels"
            @grab="(release) => grab(release as SeriesRelease)"
          />
        </div>
      </div>
      <template #actions>
        <v-btn variant="text" data-test="series-panel-back" @click="panel = null">{{
          t('media.series.detail.close')
        }}</v-btn>
      </template>
    </ResponsiveDialog>

    <BulkDeleteDialog
      v-model="deleteOpen"
      :titles="[title]"
      :loading="deleting"
      i18n-prefix="media.series.bulk"
      @confirm="confirmRemove"
    />
    <ConfirmDialog
      v-model="fileDeleteOpen"
      :message="t('media.series.detail.confirm_delete_file')"
      @confirm="deleteFile"
    />
  </div>
</template>

<style scoped>
/* Résumé : 3 statistiques (libellé 12 px, valeur 16 px 700), barre de 6 px. */
.series-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px 16px;
}
.series-summary__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  text-align: center;
}
.series-summary__label {
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
.series-summary__item strong {
  font-size: 1rem;
  font-weight: 700;
}
.series-summary__bar {
  grid-column: 1 / -1;
}
/* Méta du bandeau : texte du bandeau, à sa taille. */
.series-page__meta {
  font-size: inherit !important;
}
.series-page__meta :deep(a) {
  font-weight: 700;
  text-decoration: none;
}
.series-page__meta :deep(a:hover) {
  text-decoration: underline;
}
</style>
