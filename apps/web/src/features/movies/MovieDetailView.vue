<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Fiche d'un film (`#modal-film` de `films.html.twig`, P2.4), en **page** à
// défilement en cartes (`/medias/:slug/films/:id`, P5b.3) ;
// l'ancien lien profond `?open=<id>` de la bibliothèque y redirige (D88).
//
// En-tête sur l'image de fond (affiche, titre, statut, métadonnées, notes,
// genres, liens), rangée d'actions (suivi, recherche automatique et
// interactive, actualisation), puis onglets dans l'URL (`?onglet=`, plan des
// écarts C1) : Aperçu (synopsis et sous-titres, fichier, historique récent,
// distribution, suggestions), Fichiers (informations techniques, extras,
// renommage, gestion des fichiers ; page de la release sur l'indexeur, #407),
// Historique (frise, liste de blocage),
// Distribution (distribution et équipe en puces), Réglages (édition, titres
// alternatifs, suppression). Les releases s'ouvrent en bottom sheet sur mobile
// et en dialogue sur desktop (`ResponsiveDialog`).
import type {
  ArrRelease,
  MovieCredit,
  MovieDetail,
  MovieEditRequest,
  MovieLibraryItem,
} from '@hubarr/shared';
import {
  msBookmark,
  msBookmarkFill,
  msCheckCircle,
  msArrowForward,
  msDelete,
  msDescription,
  msEdit,
  msError,
  msGridView,
  msHistory,
  msRefresh,
  msSchedule,
  msSearch,
} from '../../components/symbols';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, onBeforeUnmount, reactive, ref, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { historyState } from '../../app/router/history-state';
import { useDisplay } from 'vuetify';
import { ApiError } from '../../app/api/client';
import { useActionBar } from '../../app/service-chrome';
import { useFormat } from '../../app/format';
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
import ArrReleaseList from '../../components/ArrReleaseList.vue';
import type { GrabState } from '../../components/release-sort';
import BulkDeleteDialog from '../../components/BulkDeleteDialog.vue';
import MovieSubtitles from '../bazarr/MovieSubtitles.vue';
import WatchedBadge from '../activity/WatchedBadge.vue';
import { useWatched } from '../activity/watched';
import DetailSuggestions from '../discover/DetailSuggestions.vue';
import MovieCredits from './MovieCredits.vue';
import MovieEditPanel from './MovieEditPanel.vue';
import MovieFilesPanel from './MovieFilesPanel.vue';
import MovieHistoryTimeline from './MovieHistoryTimeline.vue';
import ReleasePageLink from '../../components/ReleasePageLink.vue';
import { releasePage } from '../../components/release-page';
import MovieRenameCard from './MovieRenameCard.vue';
import {
  bestRelease,
  castOf,
  crewOf,
  fallbackStep,
  searchOutcome,
  type SearchOutcome,
  formatRuntime,
  ratingsOf,
  releaseInfo,
  statusBadges,
  techRows,
  type BadgeKind,
  type TechKey,
} from './movie-detail';
import { posterUrl } from './movie-display';
import { moviesApi, moviesKeys } from './movies-api';
import { useArrCommand } from './useArrCommand';
import { useServiceAccess, vWrite } from '../../app/access';

const route = useRoute();
const router = useRouter();
// Paramètres de la route (la page est réutilisée d'un film à l'autre).
const props = computed(() => ({
  slug: String(route.params.slug ?? ''),
  movieId: Number(route.params.id) || null,
}));

const { t } = useI18n();
const format = useFormat();
const queryClient = useQueryClient();
const commands = useArrCommand();

const open = computed(() => props.value.movieId !== null);
const id = computed(() => props.value.movieId ?? 0);

// Film de la bibliothèque déjà en cache : en-tête affiché avant la fiche complète.
const preview = computed(() =>
  queryClient
    .getQueriesData<{ items?: MovieLibraryItem[] }>({
      queryKey: [...moviesKeys.all(props.value.slug), 'library'],
    })
    .flatMap(([, data]) => data?.items ?? [])
    .find((item) => item.id === id.value),
);
// Indexeurs actifs (messages de la recherche), lus avec les alertes de la
// bibliothèque : réservés au droit d'écriture (#414), comme la recherche.
const { canWrite: radarrWrite } = useServiceAccess('radarr', () => props.value.slug);
const warnings = useQuery({
  queryKey: computed(() => moviesKeys.warnings(props.value.slug)),
  queryFn: ({ signal }) => moviesApi.warnings(props.value.slug, signal),
  enabled: radarrWrite,
  staleTime: 60_000,
  retry: false,
});
const indexerCount = computed(() => warnings.data.value?.indexerCount ?? 0);

/** Le film a changé : la bibliothèque sera relue au retour. */
function emitChanged(): void {
  void queryClient.invalidateQueries({
    queryKey: [...moviesKeys.all(props.value.slug), 'library'],
  });
}
/** Retour à la bibliothèque : arrière si on en vient, sinon navigation. */
function goBack(): void {
  const library = router.resolve({ name: 'radarr', params: { slug: props.value.slug } });
  const back = (historyState(router) as { back?: unknown } | null)?.back;
  if (typeof back === 'string' && back.startsWith(library.path)) router.back();
  else void router.push(library);
}

// ── Données ─────────────────────────────────────────────────────────────────

const detail = useQuery({
  queryKey: computed(() => moviesKeys.movie(props.value.slug, id.value)),
  queryFn: ({ signal }) => moviesApi.detail(props.value.slug, id.value, signal),
  enabled: open,
  retry: false,
});
const movie = computed<MovieDetail | undefined>(() => detail.data.value);
// « Me notifier des sorties » (#458) : imports de ce film.
const importFollow = useImportFollow(() =>
  movie.value
    ? { kind: 'movie', slug: props.value.slug, itemId: movie.value.id, title: movie.value.title }
    : null,
);
// « Vu » par l'utilisateur connecté (Tracearr, lot 7).
const watchedIndex = useWatched();
const watched = computed(() => {
  const id = movie.value?.tmdbId;
  return id !== undefined && id !== null && watchedIndex.value.movies.has(id);
});
const notFound = computed(
  () => detail.error.value instanceof ApiError && detail.error.value.status === 404,
);

const credits = useQuery({
  queryKey: computed(() => moviesKeys.movieSection(props.value.slug, id.value, 'credits')),
  queryFn: ({ signal }) => moviesApi.credits(props.value.slug, id.value, signal),
  enabled: open,
  staleTime: 300_000,
  retry: false,
});
// Personnes suivies (listes d'import TMDb Person) : marque-page des crédits.
const following = useQuery({
  queryKey: computed(() => moviesKeys.following(props.value.slug)),
  queryFn: ({ signal }) => moviesApi.following(props.value.slug, signal),
  enabled: open,
  staleTime: 60_000,
  retry: false,
});
function isFollowed(person: MovieCredit): boolean {
  return (
    person.personTmdbId !== null &&
    following.data.value?.[String(person.personTmdbId)] !== undefined
  );
}
function followLabel(person: MovieCredit): string {
  return `${t('media.films.detail.bookmark_artist')} — ${person.personName}`;
}
/** Bascule le suivi aussitôt à l'écran, comme l'original (sans attendre Radarr). */
async function toggleFollow(person: MovieCredit): Promise<void> {
  const personId = person.personTmdbId;
  if (personId === null) return;
  const key = moviesKeys.following(props.value.slug);
  const listId = following.data.value?.[String(personId)];
  const update = (next: number | undefined) =>
    queryClient.setQueryData<Record<string, number>>(key, (old) => {
      const rest = Object.entries(old ?? {}).filter(([id]) => id !== String(personId));
      return Object.fromEntries(next === undefined ? rest : [...rest, [String(personId), next]]);
    });
  try {
    if (listId !== undefined) {
      update(undefined);
      await moviesApi.unfollow(props.value.slug, listId);
    } else {
      update(0);
      const result = await moviesApi.follow(props.value.slug, {
        personTmdbId: personId,
        personName: person.personName,
        type: person.type,
        job: person.job ?? '',
      });
      update(result.listId ?? 0);
    }
  } catch {
    update(listId);
    showFeedback('error', t('media.films.detail.network_error'), false, 5_000);
  }
}

const extras = useQuery({
  queryKey: computed(() => moviesKeys.movieSection(props.value.slug, id.value, 'extras')),
  queryFn: ({ signal }) => moviesApi.extras(props.value.slug, id.value, signal),
  enabled: computed(() => open.value && movie.value?.hasFile === true),
  retry: false,
});

// Onglets de la fiche (plan des écarts C1), gardés dans l'URL.
// Sans droit d'écriture, pas d'onglet « Réglages » (#415) : il ne contient que
// l'édition et la suppression ; une adresse directe mène à l'onglet par défaut.
const TAB_VALUES = ['apercu', 'fichiers', 'historique', 'distribution', 'reglages'] as const;
const tabValues = computed(() =>
  TAB_VALUES.filter((value) => value !== 'reglages' || radarrWrite.value),
);
const tab = useDetailTab(tabValues);
const tabs = computed(() =>
  tabValues.value.map((value) => ({ value, label: t(`media.detail.tabs.${value}`) })),
);
/** Distribution de l'aperçu : les premières puces, puis « Tout voir ». */
const CAST_PREVIEW = 12;
const history = useQuery({
  queryKey: computed(() => moviesKeys.movieSection(props.value.slug, id.value, 'history')),
  queryFn: ({ signal }) => moviesApi.history(props.value.slug, id.value, signal),
  enabled: open,
  retry: false,
});
const blocklist = useQuery({
  queryKey: computed(() => moviesKeys.movieSection(props.value.slug, id.value, 'blocklist')),
  queryFn: ({ signal }) => moviesApi.movieBlocklist(props.value.slug, id.value, signal),
  enabled: computed(() => open.value && tab.value === 'historique'),
  retry: false,
});
const configWanted = computed(() => open.value && tab.value === 'reglages');
const config = useQuery({
  queryKey: computed(() => moviesKeys.config(props.value.slug)),
  queryFn: ({ signal }) => moviesApi.config(props.value.slug, signal),
  enabled: configWanted,
  staleTime: 60_000,
});

// ── Affichage ───────────────────────────────────────────────────────────────

const title = computed(() => movie.value?.title ?? preview.value?.title ?? '');
const year = computed(() => movie.value?.year ?? preview.value?.year ?? null);
const fanart = computed(() => posterUrl(movie.value?.fanart ?? null, 'w1280'));
const poster = computed(() =>
  posterUrl(movie.value?.poster ?? preview.value?.poster ?? null, 'w342'),
);
const posterLarge = computed(() =>
  posterUrl(movie.value?.poster ?? preview.value?.poster ?? null, 'w780'),
);
const imdbUrl = computed(() =>
  movie.value?.imdbId
    ? `https://www.imdb.com/title/${encodeURIComponent(movie.value.imdbId)}/`
    : null,
);
const tmdbUrl = computed(() =>
  movie.value?.tmdbId ? `https://www.themoviedb.org/movie/${movie.value.tmdbId}` : null,
);
const ratings = computed(() => (movie.value ? ratingsOf(movie.value) : { imdb: null, tmdb: null }));
const badges = computed(() => (movie.value ? statusBadges(movie.value) : []));
const tech = computed(() => (movie.value ? techRows(movie.value) : []));
/** Page de la release du fichier sur l'indexeur (#407), d'après l'historique du film. */
const release = computed(() =>
  movie.value?.hasFile ? releasePage(history.data.value ?? []) : null,
);
/** Fichier de l'aperçu : chemin, qualité et taille. */
const techSummary = computed(() =>
  tech.value.filter((row) => row.key === 'path' || row.key === 'quality' || row.key === 'size'),
);
const cast = computed(() =>
  castOf(credits.data.value ?? []).map((person) => ({ person, role: person.character ?? '' })),
);
const crew = computed(() =>
  crewOf(credits.data.value ?? []).map((entry) => ({
    person: entry.person,
    role: entry.jobs.join(', '),
  })),
);

const BADGES: Record<BadgeKind, { color: string; label: string; tip: string }> = {
  monitored: {
    color: 'service-text',
    label: 'media.films.detail.follow',
    tip: 'media.films.status.radarr_monitors',
  },
  unmonitored: {
    color: 'muted',
    label: 'media.films.status.unmonitored',
    tip: 'media.films.status.radarr_not_monitored',
  },
  downloaded: {
    color: 'success',
    label: 'media.films.status.downloaded',
    tip: 'media.films.status.file_on_disk',
  },
  unavailable: { color: 'info', label: '', tip: '' },
  missing: {
    color: 'warning',
    label: 'media.films.status.missing',
    tip: 'media.films.status.released_not_found',
  },
};
/** État principal (disponibilité) ; le suivi passe dans la précision. */
const mainBadge = computed<BadgeKind>(
  () => badges.value.find((b) => b !== 'monitored' && b !== 'unmonitored') ?? 'missing',
);
const STATE_ICONS: Record<BadgeKind, string> = {
  monitored: msBookmarkFill,
  unmonitored: msBookmark,
  downloaded: msCheckCircle,
  unavailable: msSchedule,
  missing: msError,
};
const stateDetail = computed(() => {
  const value = movie.value;
  if (!value) return '';
  return [
    t(value.monitored ? 'media.page.monitored' : 'media.page.unmonitored'),
    value.quality,
    value.sizeOnDisk > 0 ? format.bytes(value.sizeOnDisk) : null,
  ]
    .filter((part): part is string => typeof part === 'string' && part !== '')
    .join(' · ');
});
/** Chiffres clés de la colonne : notes, qualité, taille. */
const facts = computed(() => {
  const value = movie.value;
  if (!value) return [];
  // Date de sortie, ou date annoncée (et son type) si le film n'est pas sorti.
  const release = releaseInfo(value);
  return [
    release === null
      ? { key: 'release', label: '', value: null }
      : release.released
        ? {
            key: 'release',
            label: t('media.detail.release'),
            value: format.date(release.date),
          }
        : {
            key: 'release',
            label: t('media.detail.release_announced'),
            value: `${format.date(release.date) ?? ''} · ${t(`calendar.event.type_${release.kind}`)}`,
          },
    { key: 'imdb', label: 'IMDb', value: ratings.value.imdb },
    { key: 'tmdb', label: 'TMDB', value: ratings.value.tmdb },
    { key: 'quality', label: t('media.page.quality'), value: value.quality },
    {
      key: 'size',
      label: t('media.page.size'),
      value: value.sizeOnDisk > 0 ? format.bytes(value.sizeOnDisk) : null,
    },
  ].filter((fact): fact is { key: string; label: string; value: string } => !!fact.value);
});
function badgeLabel(kind: BadgeKind): string {
  if (kind !== 'unavailable') return t(BADGES[kind].label);
  const inCinemas = movie.value?.status === 'inCinemas';
  return (
    t('media.films.status.indisponible_prefix') +
    t(inCinemas ? 'media.films.status.in_cinemas' : 'media.films.status.announced')
  );
}
function badgeTip(kind: BadgeKind): string {
  if (kind !== 'unavailable') return t(BADGES[kind].tip);
  return t(
    movie.value?.status === 'inCinemas'
      ? 'media.films.status.in_cinemas_tip'
      : 'media.films.status.announced_tip',
  );
}

const TECH_LABELS: Record<TechKey, string> = {
  path: 'media.films.detail.path',
  quality: 'media.films.detail.quality',
  video: 'media.films.detail.video',
  hdr: 'media.films.detail.video',
  audio: 'media.films.detail.audio',
  languages: 'media.films.detail.languages',
  subtitles: 'media.films.detail.subtitles',
  size: 'media.films.table.size',
  group: 'media.films.detail.release_group',
  formats: 'media.films.detail.formats_col',
};
function techLabel(key: TechKey): string {
  return key === 'hdr' ? 'HDR' : t(TECH_LABELS[key]);
}

const extrasText = computed(() => {
  const list = extras.data.value;
  if (list === undefined) return extras.isError.value ? t('media.films.detail.no_extras') : null;
  if (list.length === 0) return t('media.films.detail.no_extras');
  return (
    String(list.length) +
    t('media.films.detail.extras_suffix') +
    list.map((extra) => extra.relativePath ?? extra.extension ?? '?').join(', ')
  );
});

// ── Retour d'action (`search-feedback` d'origine) ──────────────────────────

interface Feedback {
  type: 'info' | 'success' | 'warning' | 'error';
  text: string;
  spinner: boolean;
}
const feedback = ref<Feedback | null>(null);
let feedbackTimer: ReturnType<typeof setTimeout> | undefined;
/** Minuteries de la recherche directe, arrêtées au démontage. */
const timers = new Set<ReturnType<typeof setInterval>>();
function showFeedback(type: Feedback['type'], text: string, spinner = false, hideAfter = 0): void {
  clearTimeout(feedbackTimer);
  feedback.value = { type, text, spinner };
  if (hideAfter > 0) feedbackTimer = setTimeout(() => (feedback.value = null), hideAfter);
}
onBeforeUnmount(() => {
  clearTimeout(feedbackTimer);
  for (const timer of timers) clearInterval(timer);
});

const busy = reactive({
  search: false,
  refresh: false,
  monitor: false,
  delete: false,
  edit: false,
});

// Nouvelle fiche : retours effacés.
watch(
  () => props.value.movieId,
  () => {
    feedback.value = null;
    clearTimeout(feedbackTimer);
    releasesPanel.open = false;
  },
);

/** Recharge la fiche et ce qui en dépend, et prévient la bibliothèque. */
async function reloadMovie(): Promise<void> {
  emitChanged();
  await queryClient.invalidateQueries({ queryKey: moviesKeys.movie(props.value.slug, id.value) });
}

// ── Suivi ───────────────────────────────────────────────────────────────────

async function toggleMonitor(): Promise<void> {
  const current = movie.value;
  if (current === undefined) return;
  busy.monitor = true;
  try {
    const { monitored } = await moviesApi.monitor(props.value.slug, current.id, !current.monitored);
    queryClient.setQueryData<MovieDetail>(moviesKeys.movie(props.value.slug, current.id), (old) =>
      old ? { ...old, monitored } : old,
    );
    emitChanged();
  } catch {
    showFeedback('error', t('media.films.detail.network_error'), false, 5_000);
  } finally {
    busy.monitor = false;
  }
}

// ── Recherche automatique ──────────────────────────────────────────────────

function indexersMessage(count: number): string {
  if (count <= 0) return t('media.films.detail.search_indexers_generic');
  return t(
    count > 1
      ? 'media.films.detail.search_indexers_plural'
      : 'media.films.detail.search_indexers_sing',
    { count },
  );
}
function queryingMessage(count: number): string {
  return t(
    count > 1
      ? 'media.films.detail.search_idx_query_plural'
      : 'media.films.detail.search_idx_query_sing',
    { count },
  );
}

/**
 * Après la commande : film dans la file ou grab récent ? Sinon, interrogation
 * directe des indexeurs et grab de la meilleure release acceptée (l'original
 * faisait de même pour compenser une recherche automatique sans résultat).
 */
async function checkSearchResult(movieId: number): Promise<void> {
  showFeedback('info', t('media.films.detail.search_results_check'), true);
  let outcome: SearchOutcome;
  try {
    const [items, queue] = await Promise.all([
      moviesApi.history(props.value.slug, movieId),
      moviesApi.queue(props.value.slug),
    ]);
    outcome = searchOutcome(movieId, items, queue);
  } catch {
    showFeedback('success', t('media.films.detail.search_completed'), false, 5_000);
    return;
  }
  if (outcome.kind === 'queue') {
    showFeedback(
      'success',
      t('media.films.detail.search_download_in_progress', {
        title: outcome.title,
        status: outcome.status,
      }),
    );
    return;
  }
  if (outcome.kind === 'grabbed') {
    showFeedback(
      'success',
      t('media.films.detail.search_torrent_grabbed', { indexer: outcome.indexer }),
    );
    return;
  }
  await searchIndexersDirectly(movieId);
}

async function searchIndexersDirectly(movieId: number): Promise<void> {
  showFeedback('info', t('media.films.detail.search_no_auto_result'), true);
  const steps = [
    t('media.films.detail.search_idx_connect'),
    queryingMessage(indexerCount.value),
    t('media.films.detail.search_torrents_searching'),
    t('media.films.detail.search_torrents_analysing'),
  ];
  let elapsed = 0;
  const countdown = setInterval(() => {
    elapsed += 1;
    const step = steps[fallbackStep(elapsed, steps.length)] ?? '';
    showFeedback(
      'info',
      step + t('media.films.detail.search_progress_elapsed', { seconds: elapsed }),
      true,
    );
  }, 1_000);
  timers.add(countdown);
  let releases: ArrRelease[];
  try {
    releases = await moviesApi.releases(props.value.slug, movieId);
  } catch {
    showFeedback('warning', t('media.films.detail.search_indexer_timeout'), false, 8_000);
    return;
  } finally {
    clearInterval(countdown);
    timers.delete(countdown);
  }
  const best = bestRelease(releases);
  const approved = releases.filter((release) => release.approved).length;
  if (best === null) {
    if (releases.length > 0) {
      showFeedback(
        'warning',
        t('media.films.detail.search_no_quality_match', { count: releases.length }),
        false,
        10_000,
      );
    } else {
      showFeedback('warning', t('media.films.detail.search_no_torrent_found'), false, 8_000);
    }
    return;
  }
  showFeedback(
    'info',
    t('media.films.detail.search_results_grab_best', { total: releases.length, approved }),
    true,
  );
  try {
    await moviesApi.grab(props.value.slug, movieId, best.guid, best.indexerId);
    showFeedback(
      'success',
      t('media.films.detail.search_grab_started', {
        indexer: best.indexer,
        title: best.title.substring(0, 50),
      }),
      false,
      10_000,
    );
  } catch (error) {
    if (error instanceof ApiError && error.code === 'NETWORK') {
      showFeedback('warning', t('media.films.detail.search_grab_network_error'), false, 8_000);
    } else {
      showFeedback(
        'warning',
        t('media.films.detail.search_grab_failed_manual', {
          count: approved,
          error: errorMessage(error),
        }),
        false,
        10_000,
      );
    }
  }
}

/** Message d'erreur lisible (celui de Radarr quand il en donne un). */
function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message || t('media.films.detail.unknown_error');
  return t('media.films.detail.unknown_error');
}

// ── Recherche interactive ──────────────────────────────────────────────────

interface ReleasesPanel {
  open: boolean;
  loading: boolean;
  error: boolean;
  items: ArrRelease[];
  /** État du grab par guid. */
  grabs: Record<string, GrabState>;
}
const releasesPanel = reactive<ReleasesPanel>({
  open: false,
  loading: false,
  error: false,
  items: [],
  grabs: {},
});
async function openReleases(): Promise<void> {
  const current = movie.value;
  if (current === undefined) return;
  feedback.value = null;
  Object.assign(releasesPanel, { open: true, loading: true, error: false, items: [], grabs: {} });
  try {
    releasesPanel.items = await moviesApi.releases(props.value.slug, current.id);
  } catch {
    releasesPanel.error = true;
  } finally {
    releasesPanel.loading = false;
  }
}
async function grabRelease(release: ArrRelease): Promise<void> {
  const current = movie.value;
  if (current === undefined || releasesPanel.grabs[release.guid] === 'pending') return;
  releasesPanel.grabs[release.guid] = 'pending';
  try {
    await moviesApi.grab(props.value.slug, current.id, release.guid, release.indexerId);
    releasesPanel.grabs[release.guid] = 'done';
    showFeedback('success', t('media.films.detail.grab_launched', { title: release.title }));
  } catch (error) {
    releasesPanel.grabs[release.guid] = 'failed';
    showFeedback('error', t('media.films.detail.grab_failed_err', { error: errorMessage(error) }));
  }
}

async function runSearch(): Promise<void> {
  const current = movie.value;
  if (current === undefined) return;
  busy.search = true;
  showFeedback('info', t('media.films.detail.search_start', { title: current.title }), true);
  try {
    const started = await moviesApi.search(props.value.slug, current.id);
    if (started.cmdId === null) {
      showFeedback('error', t('media.films.detail.search_cannot_launch'));
      return;
    }
    showFeedback('info', indexersMessage(indexerCount.value), true);
    const result = await commands.follow(props.value.slug, started.cmdId, ({ elapsed }) => {
      const suffix =
        elapsed >= 10 ? t('media.films.detail.search_progress_elapsed', { seconds: elapsed }) : '';
      showFeedback('info', queryingMessage(indexerCount.value) + suffix, true);
    });
    if (result.outcome === 'completed') await checkSearchResult(current.id);
    else if (result.outcome === 'failed') {
      const error = result.status.message ?? t('media.films.detail.unknown_error');
      showFeedback('error', t('media.films.detail.search_failed', { error }), false, 8_000);
    }
  } catch {
    showFeedback('error', t('media.films.detail.search_network_error'));
  } finally {
    busy.search = false;
  }
}

// ── Actualiser et scanner ──────────────────────────────────────────────────

async function runRefresh(): Promise<void> {
  const current = movie.value;
  if (current === undefined) return;
  busy.refresh = true;
  showFeedback('info', t('media.films.detail.refresh_in_progress'), true);
  try {
    const started = await moviesApi.refresh(props.value.slug, current.id);
    if (started.cmdId === null) {
      showFeedback('error', t('media.films.detail.refresh_launch_error'));
      return;
    }
    const result = await commands.follow(props.value.slug, started.cmdId, () => undefined);
    if (result.outcome === 'completed') {
      showFeedback('success', t('media.films.detail.refresh_done'), false, 4_000);
      await queryClient.invalidateQueries({
        queryKey: moviesKeys.movie(props.value.slug, current.id),
      });
      emitChanged();
    } else if (result.outcome === 'failed') {
      showFeedback('error', t('media.films.detail.refresh_failed'));
    }
  } catch {
    showFeedback('error', t('media.films.detail.network_error'));
  } finally {
    busy.refresh = false;
  }
}

// ── Suppression ────────────────────────────────────────────────────────────

type DeleteChoice = 'radarr' | 'file' | 'all';
const deleteChoice = ref<DeleteChoice | null>(null);
const deleteConfirmOpen = ref(false);
const deleteDialogOpen = ref(false);
function askDelete(choice: DeleteChoice): void {
  deleteChoice.value = choice;
  deleteConfirmOpen.value = true;
}
const deleteMessage = computed(() => {
  switch (deleteChoice.value) {
    case 'file':
      return t('media.films.detail.del_file_confirm', { title: title.value });
    case 'all':
      return t('media.films.detail.del_film_and_file_confirm', { title: title.value });
    default:
      return t('media.films.detail.edit_delete_confirm', { title: title.value });
  }
});

async function removeMovie(deleteFiles: boolean, addImportExclusion = false): Promise<void> {
  const current = movie.value;
  if (current === undefined) return;
  busy.delete = true;
  showFeedback('info', t('media.films.detail.delete_in_progress'), true);
  try {
    await moviesApi.remove(props.value.slug, current.id, { deleteFiles, addImportExclusion });
    showFeedback('success', t('media.films.detail.delete_success'));
    emitChanged();
    // Bannière de la bibliothèque (état de l'historique, comme l'original après la fermeture).
    await router.replace({
      name: 'radarr',
      params: { slug: props.value.slug },
      state: { removedMovie: current.title },
    });
  } catch {
    showFeedback('error', t('media.films.detail.delete_error_msg'));
  } finally {
    busy.delete = false;
  }
}

async function deleteFilesOnly(): Promise<void> {
  const current = movie.value;
  if (current === undefined) return;
  busy.delete = true;
  showFeedback('info', t('media.films.detail.delete_in_progress'), true);
  try {
    const files = await moviesApi.files(props.value.slug, current.id);
    if (files.length === 0) {
      showFeedback('error', t('media.films.detail.no_file_found'));
      return;
    }
    for (const file of files) await moviesApi.deleteFile(props.value.slug, file.id);
    showFeedback('success', t('media.films.detail.file_delete_success'), false, 5_000);
    await reloadMovie();
  } catch {
    showFeedback('error', t('media.films.detail.delete_error_msg'));
  } finally {
    busy.delete = false;
  }
}

function confirmDelete(): void {
  if (deleteChoice.value === 'file') void deleteFilesOnly();
  else void removeMovie(deleteChoice.value === 'all');
}

// ── Édition ────────────────────────────────────────────────────────────────

const editFeedback = ref<{ type: 'success' | 'error'; text: string } | null>(null);
async function saveEdit(
  changes: MovieEditRequest,
  success = t('media.films.detail.edit_saved'),
): Promise<void> {
  const current = movie.value;
  if (current === undefined) return;
  busy.edit = true;
  try {
    const result = await moviesApi.edit(props.value.slug, current.id, changes);
    queryClient.setQueryData(moviesKeys.movie(props.value.slug, current.id), result.movie);
    editFeedback.value = { type: 'success', text: success };
    setTimeout(() => (editFeedback.value = null), 3_000);
    emitChanged();
  } catch {
    editFeedback.value = {
      type: 'error',
      text: t('media.films.detail.edit_error', { error: t('media.films.detail.unknown_error') }),
    };
  } finally {
    busy.edit = false;
  }
}
const overviewOpen = ref(false);

// Mobile (refonte §4 bis) : barre d'actions fixe — recherche, recherche
// interactive, suivi ; actualisation et réglages (onglet) dans « Plus ».
const { smAndDown } = useDisplay();
useActionBar(() =>
  smAndDown.value && movie.value
    ? {
        primary: {
          icon: msSearch,
          label: t('media.films.detail.search'),
          testId: 'movie-search',
          loading: busy.search,
          onClick: () => void runSearch(),
        },
        items: [
          {
            icon: msGridView,
            label: t('media.films.detail.interactive_search'),
            testId: 'movie-interactive',
            loading: releasesPanel.loading,
            onClick: () => void openReleases(),
          },
          {
            icon: movie.value.monitored ? msBookmarkFill : msBookmark,
            label: t(
              movie.value.monitored ? 'media.films.detail.unfollow' : 'media.films.detail.follow',
            ),
            testId: 'movie-monitor',
            loading: busy.monitor,
            pressed: movie.value.monitored,
            onClick: () => void toggleMonitor(),
          },
        ],
        more: [
          ...importFollowAction(importFollow, t),
          {
            icon: msRefresh,
            label: t('media.films.detail.refresh_scan'),
            testId: 'movie-refresh',
            onClick: () => void runRefresh(),
          },
          {
            icon: msEdit,
            label: t('media.films.detail.edit'),
            testId: 'movie-edit-fab',
            onClick: () => {
              tab.value = 'reglages';
            },
          },
        ],
      }
    : null,
);

const renameCard = useTemplateRef<InstanceType<typeof MovieRenameCard>>('renameCard');

function onFilesChanged(): void {
  void reloadMovie();
}
</script>

<template>
  <div class="detail-page" data-test="movie-detail">
    <ServiceDownBanner service="radarr" :instance="props.slug" />
    <!-- En-tête : image de fond, affiche, titre, statut, métadonnées -->
    <DetailLayout
      :title="title"
      :fanart="fanart"
      :poster="poster"
      :poster-large="posterLarge"
      title-test="movie-title"
      back-test="movie-detail-close"
      tone="movie"
      service="radarr"
      :slug="props.slug"
      @back="goBack"
    >
      <template #title
        >{{ title }}<template v-if="year"> ({{ year }})</template></template
      >
      <template #meta>
        <div
          v-if="movie?.originalTitle && movie.originalTitle !== movie.title"
          class="text-body-small detail-soft mb-1"
        >
          {{ t('media.films.detail.original_title_prefix') }}{{ movie.originalTitle }}
        </div>
        <MetaLine v-if="movie" :muted="false" class="movie-page__meta" data-test="movie-meta">
          <WatchedBadge v-if="watched" :progress="{ kind: 'all' }" />
          <span v-if="movie.runtime" class="num">{{ formatRuntime(movie.runtime) }}</span>
          <span v-if="movie.certification">{{ movie.certification }}</span>
          <span v-for="genre in movie.genres" :key="genre">{{ genre }}</span>
          <a v-if="imdbUrl" :href="imdbUrl" target="_blank" rel="noopener" class="detail-link"
            >IMDb</a
          >
          <a v-if="tmdbUrl" :href="tmdbUrl" target="_blank" rel="noopener" class="detail-link"
            >TMDB</a
          >
          <OpenInPlexLink type="movie" :tmdb-id="movie.tmdbId" :imdb-id="movie.imdbId" />
        </MetaLine>
        <DetailFacts v-if="movie" :facts="facts" />
      </template>

      <!-- État : disponibilité, suivi, qualité et taille du fichier -->
      <template v-if="movie" #status>
        <DetailState
          :color="BADGES[mainBadge].color"
          :icon="STATE_ICONS[mainBadge]"
          :title="badgeLabel(mainBadge)"
          :subtitle="stateDetail"
          :tip="badgeTip(mainBadge)"
          data-test="movie-badges"
        />
      </template>
      <!-- Actions (grand écran ; sur mobile, la barre d'actions fixe) : recherche
           d'abord, recherche interactive, suivi (état explicite, G2), actualisation. -->
      <template v-if="movie" #actions>
        <v-btn
          v-write
          :prepend-icon="msSearch"
          color="primary"
          variant="flat"
          :loading="busy.search"
          data-test="movie-search"
          @click="runSearch"
          >{{ t('media.films.detail.search') }}</v-btn
        >
        <v-btn
          v-write
          :prepend-icon="msGridView"
          variant="outlined"
          :loading="releasesPanel.loading"
          data-test="movie-interactive"
          @click="openReleases"
          >{{ t('media.films.detail.interactive_search') }}</v-btn
        >
        <v-btn
          v-write
          :prepend-icon="movie.monitored ? msBookmarkFill : msBookmark"
          variant="outlined"
          :aria-pressed="movie.monitored"
          :loading="busy.monitor"
          data-test="movie-monitor"
          @click="toggleMonitor"
          >{{
            t(movie.monitored ? 'media.films.detail.unfollow' : 'media.films.detail.follow')
          }}</v-btn
        >
        <v-btn
          v-write
          :icon="msRefresh"
          variant="outlined"
          :loading="busy.refresh"
          :aria-label="t('media.films.detail.refresh_scan')"
          :title="t('media.films.detail.refresh_scan')"
          data-test="movie-refresh"
          @click="runRefresh"
        />
        <ImportFollowButton :follow="importFollow" />
      </template>

      <template v-if="movie" #tabs>
        <DetailTabs v-model="tab" :tabs="tabs" />
      </template>

      <EmptyState v-if="notFound" :icon="msError" :title="t('media.api.movie_not_found')" />
      <EmptyState
        v-else-if="detail.isError.value && !movie"
        :icon="msError"
        :title="t('media.films.detail.loading_error_short')"
      >
        <v-btn variant="tonal" @click="detail.refetch()">{{ t('common.action.retry') }}</v-btn>
      </EmptyState>
      <div v-else-if="!movie" class="d-flex justify-center pa-8">
        <v-progress-circular indeterminate color="service" />
      </div>
      <template v-else>
        <v-alert
          v-if="feedback"
          :type="feedback.type"
          variant="tonal"
          density="compact"
          class="mb-3"
          data-test="movie-feedback"
        >
          <div class="d-flex align-center ga-2">
            <v-progress-circular v-if="feedback.spinner" indeterminate size="16" width="2" />
            <span>{{ feedback.text }}</span>
          </div>
        </v-alert>

        <!-- Aperçu : synopsis, fichier, historique récent, distribution, suggestions -->
        <template v-if="tab === 'apercu'">
          <div class="detail-page__cards">
            <DetailCard :title="t('media.films.detail.synopsis')" class="detail-page__wide">
              <p
                class="text-body-medium detail-overview"
                :class="{ 'detail-overview--clamped': !overviewOpen }"
              >
                {{ movie.overview || t('media.films.detail.no_synopsis') }}
              </p>
              <v-btn
                v-if="(movie.overview ?? '').length > 280"
                variant="text"
                size="small"
                class="px-0"
                @click="overviewOpen = !overviewOpen"
                >{{ t(overviewOpen ? 'common.action.close' : 'common.action.view_more') }}</v-btn
              >
              <MovieSubtitles :radarr-id="id" />
              <p v-if="movie.studio" class="text-body-small text-muted mb-0">
                {{ t('media.films.detail.studio_prefix') }}{{ movie.studio }}
              </p>
            </DetailCard>

            <DetailCard
              :title="t('media.detail.file')"
              :icon="msDescription"
              class="detail-page__span-7"
              data-test="movie-file-card"
            >
              <dl v-if="techSummary.length > 0" class="movie-page__tech">
                <template v-for="row in techSummary" :key="row.key">
                  <dt class="text-muted">{{ techLabel(row.key) }}</dt>
                  <dd>
                    <code v-if="row.key === 'path'" class="text-body-small">{{ row.text }}</code>
                    <template v-else-if="row.chips">{{ row.chips.join(', ') }}</template>
                    <template v-else-if="row.bytes !== undefined">{{
                      format.bytes(row.bytes)
                    }}</template>
                    <template v-else>{{ row.text }}</template>
                  </dd>
                </template>
                <template v-if="release">
                  <dt class="text-muted">{{ t('media.release_page.label') }}</dt>
                  <dd><ReleasePageLink :page="release" /></dd>
                </template>
              </dl>
              <div v-else class="detail-empty" data-test="movie-file-empty">
                <div class="text-body-medium font-weight-medium">
                  {{ t('media.detail.no_file_title') }}
                </div>
                <p class="text-body-small text-muted mb-0">
                  {{
                    t(
                      movie.monitored
                        ? 'media.detail.no_file_monitored'
                        : 'media.detail.no_file_unmonitored',
                    )
                  }}
                </p>
              </div>
              <v-btn
                variant="text"
                size="small"
                class="detail-link-action mt-2"
                :append-icon="msArrowForward"
                data-test="movie-goto-files"
                @click="tab = 'fichiers'"
                >{{ t('media.films.detail.manage_files') }}</v-btn
              >
            </DetailCard>

            <DetailCard
              :title="t('media.films.detail.history')"
              :icon="msHistory"
              class="detail-page__span-5"
              data-test="movie-history-card"
            >
              <v-progress-linear v-if="history.isPending.value" indeterminate color="service" />
              <p
                v-else-if="history.isError.value || (history.data.value ?? []).length === 0"
                class="text-body-medium text-muted"
              >
                {{ t('media.films.detail.no_history') }}
              </p>
              <MovieHistoryTimeline v-else :items="(history.data.value ?? []).slice(0, 3)" />
              <v-btn
                variant="text"
                size="small"
                class="detail-link-action"
                :append-icon="msArrowForward"
                data-test="movie-goto-history"
                @click="tab = 'historique'"
                >{{ t('common.action.view_all') }}</v-btn
              >
            </DetailCard>

            <DetailCard
              v-if="cast.length > 0"
              :title="t('media.films.detail.cast')"
              class="detail-page__wide"
              data-test="movie-cast-summary"
            >
              <MovieCredits :people="cast" :limit="CAST_PREVIEW" @more="tab = 'distribution'">
                <template #action="{ person }">
                  <button
                    v-if="person.personTmdbId !== null"
                    v-write
                    type="button"
                    class="movie-page__follow"
                    :class="{ 'movie-page__follow--on': isFollowed(person) }"
                    :aria-pressed="isFollowed(person)"
                    :title="t('media.films.detail.bookmark_artist')"
                    :aria-label="followLabel(person)"
                    data-test="person-follow"
                    @click="toggleFollow(person)"
                  >
                    <v-icon :icon="isFollowed(person) ? msBookmarkFill : msBookmark" size="16" />
                  </button>
                </template>
              </MovieCredits>
            </DetailCard>
          </div>

          <DetailSuggestions type="movie" :tmdb-id="movie.tmdbId" class="mt-4" />
        </template>

        <!-- Fichiers : informations techniques, extras, renommage, gestion -->
        <template v-else-if="tab === 'fichiers'">
          <DetailCard
            :title="t('media.films.detail.file_info')"
            :icon="msDescription"
            class="mb-4"
            data-test="movie-files-tab"
          >
            <dl v-if="tech.length > 0" class="movie-page__tech" data-test="movie-techinfo">
              <template v-for="row in tech" :key="row.key">
                <dt class="text-muted">{{ techLabel(row.key) }}</dt>
                <dd>
                  <code v-if="row.key === 'path'" class="text-body-small">{{ row.text }}</code>
                  <template v-else-if="row.chips">
                    <v-chip
                      v-for="chip in row.chips"
                      :key="chip"
                      size="x-small"
                      variant="tonal"
                      class="mr-1"
                      >{{ chip }}</v-chip
                    >
                    <span v-if="row.score" class="text-body-small text-muted">{{ row.score }}</span>
                  </template>
                  <template v-else-if="row.bytes !== undefined">{{
                    format.bytes(row.bytes)
                  }}</template>
                  <template v-else>{{ row.text }}</template>
                </dd>
              </template>
              <template v-if="release">
                <dt class="text-muted">{{ t('media.release_page.label') }}</dt>
                <dd><ReleasePageLink :page="release" /></dd>
              </template>
            </dl>
            <p v-else class="text-body-medium text-muted">
              {{ t('media.films.detail.no_file_found') }}
            </p>
            <p v-if="movie.hasFile && extrasText" class="text-body-small text-muted">
              {{ extrasText }}
            </p>
            <MovieRenameCard
              v-if="movie.hasFile"
              ref="renameCard"
              :key="movie.id"
              :slug="props.slug"
              :movie="movie"
              @renamed="reloadMovie"
            />
          </DetailCard>
          <DetailCard v-write :title="t('media.films.detail.manage_files')" data-test="panel-files">
            <MovieFilesPanel
              :slug="props.slug"
              :movie="movie"
              @changed="onFilesChanged"
              @rename="renameCard?.rename()"
            />
          </DetailCard>
        </template>

        <!-- Historique : frise complète, liste de blocage -->
        <div v-else-if="tab === 'historique'" class="detail-page__cards">
          <DetailCard
            :title="t('media.films.detail.history')"
            :icon="msHistory"
            data-test="movie-history-full"
          >
            <v-progress-linear v-if="history.isPending.value" indeterminate color="service" />
            <p
              v-else-if="history.isError.value || (history.data.value ?? []).length === 0"
              class="text-body-medium text-muted mb-0"
            >
              {{ t('media.films.detail.no_history') }}
            </p>
            <MovieHistoryTimeline v-else :items="history.data.value ?? []" />
          </DetailCard>
          <DetailCard :title="t('media.films_blocklist.title')" data-test="movie-blocklist">
            <v-progress-linear v-if="blocklist.isPending.value" indeterminate color="service" />
            <p
              v-else-if="blocklist.isError.value || (blocklist.data.value ?? []).length === 0"
              class="text-body-medium text-muted mb-0"
            >
              {{ t('media.films_blocklist.empty') }}
            </p>
            <v-list v-else density="compact" class="py-0">
              <v-list-item
                v-for="item in blocklist.data.value ?? []"
                :key="item.id"
                :title="item.sourceTitle ?? '—'"
                :subtitle="
                  [
                    item.quality,
                    item.indexer,
                    item.message,
                    item.date ? format.dateTime(item.date) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                "
              />
            </v-list>
          </DetailCard>
        </div>

        <!-- Distribution et équipe -->
        <template v-else-if="tab === 'distribution'">
          <v-progress-linear v-if="credits.isPending.value" indeterminate color="service" />
          <p v-else-if="cast.length === 0 && crew.length === 0" class="text-body-medium text-muted">
            {{ t('media.films.detail.no_cast') }}
          </p>
          <template v-else>
            <section v-if="cast.length > 0" data-test="movie-cast">
              <h2 class="movie-page__section">{{ t('media.films.detail.cast') }}</h2>
              <MovieCredits :people="cast">
                <template #action="{ person }">
                  <button
                    v-if="person.personTmdbId !== null"
                    v-write
                    type="button"
                    class="movie-page__follow"
                    :class="{ 'movie-page__follow--on': isFollowed(person) }"
                    :aria-pressed="isFollowed(person)"
                    :title="t('media.films.detail.bookmark_artist')"
                    :aria-label="followLabel(person)"
                    data-test="person-follow"
                    @click="toggleFollow(person)"
                  >
                    <v-icon :icon="isFollowed(person) ? msBookmarkFill : msBookmark" size="16" />
                  </button>
                </template>
              </MovieCredits>
            </section>
            <section v-if="crew.length > 0" class="mt-6" data-test="movie-crew">
              <h2 class="movie-page__section">{{ t('media.films.detail.crew') }}</h2>
              <MovieCredits :people="crew">
                <template #action="{ person }">
                  <button
                    v-if="person.personTmdbId !== null"
                    v-write
                    type="button"
                    class="movie-page__follow"
                    :class="{ 'movie-page__follow--on': isFollowed(person) }"
                    :aria-pressed="isFollowed(person)"
                    :title="t('media.films.detail.bookmark_artist')"
                    :aria-label="followLabel(person)"
                    data-test="person-follow"
                    @click="toggleFollow(person)"
                  >
                    <v-icon :icon="isFollowed(person) ? msBookmarkFill : msBookmark" size="16" />
                  </button>
                </template>
              </MovieCredits>
            </section>
          </template>
        </template>

        <!-- Réglages : édition (profil, suivi, dossier, étiquettes), titres, suppression -->
        <template v-else-if="tab === 'reglages'">
          <DetailCard
            v-write
            :title="t('media.films.detail.edit_modify')"
            :icon="msEdit"
            data-test="panel-edit"
          >
            <v-alert
              v-if="editFeedback"
              :type="editFeedback.type"
              variant="tonal"
              density="compact"
              class="mb-3"
              data-test="movie-edit-feedback"
              >{{ editFeedback.text }}</v-alert
            >
            <MovieEditPanel
              :slug="props.slug"
              :movie="movie"
              :config="config.data.value"
              :saving="busy.edit"
              @save="saveEdit"
              @update-path="(path) => saveEdit({ path }, t('media.films.banner.path_update'))"
              @delete="deleteDialogOpen = true"
              @cancel="tab = 'apercu'"
            />
          </DetailCard>
          <DetailCard
            v-if="movie.alternateTitles.length > 0"
            :title="t('media.films.detail.titles')"
            class="mt-4"
          >
            <v-table density="compact">
              <thead>
                <tr>
                  <th>{{ t('media.films.detail.alt_title') }}</th>
                  <th>{{ t('media.films.detail.source') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(alt, index) in movie.alternateTitles" :key="index">
                  <td>{{ alt.title || '—' }}</td>
                  <td>
                    <v-chip size="x-small" variant="tonal">{{ alt.sourceType || '—' }}</v-chip>
                  </td>
                </tr>
              </tbody>
            </v-table>
          </DetailCard>
          <!-- Suppression : repliée, boutons lisibles en entier (G2) -->
          <v-expansion-panels v-write variant="accordion" class="mt-4 detail-more">
            <v-expansion-panel elevation="0" rounded="lg" eager>
              <v-expansion-panel-title>
                <span class="d-flex align-center ga-2 text-error"
                  ><v-icon :icon="msDelete" size="18" />{{ t('common.action.delete') }}</span
                >
              </v-expansion-panel-title>
              <v-expansion-panel-text>
                <div class="d-flex flex-wrap ga-2">
                  <v-btn
                    color="warning"
                    variant="tonal"
                    size="small"
                    :disabled="busy.delete"
                    data-test="movie-delete-radarr"
                    @click="askDelete('radarr')"
                    >{{ t('media.films.detail.remove_from_radarr') }}</v-btn
                  >
                  <v-btn
                    v-if="movie.hasFile"
                    color="error"
                    variant="tonal"
                    size="small"
                    :disabled="busy.delete"
                    data-test="movie-delete-file"
                    @click="askDelete('file')"
                    >{{ t('media.films.detail.delete_file') }}</v-btn
                  >
                  <v-btn
                    color="error"
                    variant="tonal"
                    size="small"
                    :disabled="busy.delete"
                    data-test="movie-delete-all"
                    @click="askDelete('all')"
                    >{{ t('media.films.detail.delete_all') }}</v-btn
                  >
                </div>
              </v-expansion-panel-text>
            </v-expansion-panel>
          </v-expansion-panels>
        </template>
      </template>
    </DetailLayout>

    <!-- Feuilles (bottom sheet sur mobile, dialogue sur desktop) -->
    <ResponsiveDialog
      v-model="releasesPanel.open"
      :title="t('media.films.detail.releases_available')"
      :max-width="1280"
    >
      <div data-test="movie-releases">
        <div v-if="releasesPanel.loading" class="pa-4 text-center text-body-medium text-muted">
          <v-progress-circular indeterminate size="18" width="2" class="mr-2" />
          {{ t('media.films.detail.interrogating_indexers') }}
        </div>
        <p v-else-if="releasesPanel.error" class="pa-4 text-body-medium text-error">
          {{ t('media.films.detail.loading_error') }}
        </p>
        <p
          v-else-if="releasesPanel.items.length === 0"
          class="pa-4 text-center text-body-medium text-muted"
        >
          {{ t('media.films.detail.no_release_found') }}
        </p>
        <ArrReleaseList
          v-else
          :releases="releasesPanel.items"
          :grabs="releasesPanel.grabs"
          @grab="grabRelease"
        />
      </div>
      <template #actions>
        <v-btn variant="text" @click="releasesPanel.open = false">{{
          t('media.films.detail.close')
        }}</v-btn>
      </template>
    </ResponsiveDialog>

    <ConfirmDialog
      v-model="deleteConfirmOpen"
      :message="deleteMessage"
      :confirm-label="t('common.action.delete')"
      danger
      @confirm="confirmDelete"
    />
    <BulkDeleteDialog
      v-model="deleteDialogOpen"
      :titles="movie ? [year ? `${movie.title} (${year})` : movie.title] : []"
      :loading="busy.delete"
      @confirm="(files, exclusion) => ((deleteDialogOpen = false), removeMovie(files, exclusion))"
    />
  </div>
</template>

<style scoped>
.movie-page__tech {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 6px 12px;
  margin: 0 0 12px;
  font-size: 0.85rem;
}
.movie-page__tech dd {
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
}
.movie-page__follow {
  display: inline-flex;
  flex: none;
  padding: 4px;
  border: 0;
  border-radius: 50%;
  cursor: pointer;
  color: rgba(var(--v-theme-on-surface), 0.6);
  background: transparent;
}
.movie-page__section {
  margin: 0 0 12px;
  font-size: 0.9375rem;
  font-weight: 600;
}
.movie-page__follow--on {
  color: rgb(var(--v-theme-primary));
}
/* Méta du bandeau : texte du bandeau, 14 px (13 px sur mobile). */
.movie-page__meta {
  font-size: inherit !important;
}
.movie-page__meta :deep(a) {
  font-weight: 700;
  text-decoration: none;
}
.movie-page__meta :deep(a:hover) {
  text-decoration: underline;
}
</style>
