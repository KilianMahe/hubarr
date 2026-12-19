// SPDX-License-Identifier: AGPL-3.0-or-later
// Page Audible (#459) : suivis du compte (relus toutes les 5 min), recherche
// dans le catalogue, suivre (tomes choisis, #544), ne plus suivre, vérifier,
// surveiller un suivi ou ses tomes (#533), plusieurs suivis à la fois (#544),
// chercher les tomes manquants (#512) ou un tome (#628) ; fonctions pures
// (couverture proxifiée, domaine d'un marché, prochain tome) testées hors
// composant.

import {
  AUDIBLE_MARKET_DOMAINS,
  audibleAuthorMatchResponseSchema,
  audibleBookDetailsSchema,
  audibleBookMatchResponseSchema,
  audibleFollowsResponseSchema,
  audibleMissingSearchResponseSchema,
  audibleSearchResponseSchema,
  audiobookAutoSearchResponseSchema,
  audiobookDismissResponseSchema,
  audiobookDownloadSchema,
  audiobookSearchResponseSchema,
  type AudiobookDownloadRequest,
  type AudiobookDownloadState,
  type AudibleBook,
  type AudibleBookStatus,
  type AudibleBooksMonitor,
  type AudibleFollow,
  type AudibleFollowMonitor,
  type AudibleFollowCreate,
  type AudibleFollowsMonitor,
  type AudibleFollowsResponse,
  type AudibleMarket,
  type Book,
} from '@hubarr/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { api } from '../../app/api/client';
import { isConfigured } from '../../app/services';
import { useSessionStore } from '../../app/stores/session';

export const AUDIBLE_KEY = ['audible'] as const;
export const AUDIBLE_REFRESH_MS = 5 * 60_000;
/** File d'attente des livres audio (#539), relue après chaque envoi au client. */
export const AUDIOBOOK_QUEUE_KEY = [...AUDIBLE_KEY, 'queue'] as const;

/** Après un envoi au client : suivis et file d'attente relus. */
function afterSend(client: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    client.invalidateQueries({ queryKey: AUDIBLE_KEY, exact: true }),
    client.invalidateQueries({ queryKey: AUDIOBOOK_QUEUE_KEY }),
  ]);
}

/** Relecture des suivis pendant un import dans BookOrbit (#511) ou une recherche automatique (#512). */
export const AUDIBLE_IMPORT_REFRESH_MS = 5_000;

/**
 * Un tome des suivis est-il en cours d'import dans BookOrbit, ou une
 * recherche automatique des livres audio en cours (#512) ?
 */
export function importRunning(data: AudibleFollowsResponse | undefined): boolean {
  return (
    data?.autoSearching === true ||
    (data?.follows.some((follow) =>
      follow.books.some((book) => book.download?.state === 'importing'),
    ) ??
      false)
  );
}

export function useAudibleFollows(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: AUDIBLE_KEY,
    queryFn: ({ signal }) => api.get('/api/audible', audibleFollowsResponseSchema, signal),
    // Import ou recherche automatique en cours : suivi rapproché, jusqu'à la fin.
    refetchInterval: (query) =>
      importRunning(query.state.data) ? AUDIBLE_IMPORT_REFRESH_MS : AUDIBLE_REFRESH_MS,
    enabled: () => toValue(enabled),
  });
}

/**
 * Versions d'un tome sur les indexeurs du tag « Livres audio » (#510), lues à
 * l'ouverture de la boîte (`enabled`) : Prowlarr interroge chaque indexeur en
 * direct (jusqu'à 90 s), d'où une minute de fraîcheur et aucun nouvel essai.
 */
export function useAudiobookVersions(
  followId: MaybeRefOrGetter<number>,
  asin: MaybeRefOrGetter<string>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  return useQuery({
    queryKey: [...AUDIBLE_KEY, 'versions', followId, asin] as const,
    queryFn: ({ signal }) =>
      api.get(
        `/api/audible/${String(toValue(followId))}/livres/${encodeURIComponent(toValue(asin))}/versions`,
        audiobookSearchResponseSchema,
        signal,
      ),
    enabled: () => toValue(enabled) && toValue(asin) !== '',
    staleTime: 60_000,
    retry: false,
  });
}

/**
 * « Télécharger » une version de la dernière recherche d'un tome (#531) :
 * envoyée au client de la chaîne ; les suivis et la file sont relus pour
 * montrer l'état et la progression du téléchargement sur le tome (les
 * versions, elles, ne sont pas recherchées de nouveau).
 */
export function useAudiobookDownload() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { followId: number; asin: string; guid: string }) =>
      api.post(
        `/api/audible/${String(input.followId)}/livres/${encodeURIComponent(input.asin)}/telecharger`,
        { guid: input.guid } satisfies AudiobookDownloadRequest,
        audiobookDownloadSchema,
      ),
    onSettled: () => afterSend(client),
  });
}

/**
 * « Recherche automatique » d'un tome (#628) : le serveur cherche puis envoie
 * au client la meilleure version acceptée ; les suivis et la file sont relus
 * pour montrer le téléchargement sur le tome.
 */
export function useAudiobookAutoSearch() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { followId: number; asin: string }) =>
      api.post(
        `/api/audible/${String(input.followId)}/livres/${encodeURIComponent(input.asin)}/chercher`,
        {},
        audiobookAutoSearchResponseSchema,
      ),
    onSettled: () => afterSend(client),
  });
}

/**
 * « Importer dans BookOrbit » le dernier téléchargement d'un tome (#511) :
 * le serveur vérifie le téléchargement puis envoie les fichiers en tâche de
 * fond (état `importing`) ; les suivis sont relus pour suivre l'import.
 */
export function useAudiobookImport() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { followId: number; asin: string }) =>
      api.post(
        `/api/audible/${String(input.followId)}/livres/${encodeURIComponent(input.asin)}/importer`,
        {},
        audiobookDownloadSchema,
      ),
    onSettled: () => client.invalidateQueries({ queryKey: AUDIBLE_KEY, exact: true }),
  });
}

/**
 * « Effacer l'échec » du dernier téléchargement d'un tome (#582) : ses
 * téléchargements en échec sont supprimés, les suivis relus.
 */
export function useAudiobookDismiss() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { followId: number; asin: string }) =>
      api.post(
        `/api/audible/${String(input.followId)}/livres/${encodeURIComponent(input.asin)}/effacer-echec`,
        {},
        audiobookDismissResponseSchema,
      ),
    // Relecture non attendue : la puce disparaît avec elle, après le toast.
    onSettled: () => {
      void client.invalidateQueries({ queryKey: AUDIBLE_KEY, exact: true });
    },
  });
}

/** « Importer dans BookOrbit » proposé : import réglé, téléchargement en cours ou fini. */
export function importable(
  data: AudibleFollowsResponse | undefined,
  book: Pick<AudibleBook, 'download'> | null,
): boolean {
  const state = book?.download?.state;
  return data?.audiobooksImport === true && (state === 'downloading' || state === 'completed');
}

/**
 * Fiche d'un tome dans le catalogue Audible (#532) : résumé, narrateurs,
 * durée… Gardée côté serveur 6 h ; une heure de fraîcheur ici, sans nouvel
 * essai (la page garde les données du suivi si Audible ne répond pas).
 */
export function useAudibleBookDetails(
  followId: MaybeRefOrGetter<number>,
  asin: MaybeRefOrGetter<string>,
) {
  return useQuery({
    queryKey: [...AUDIBLE_KEY, 'details', followId, asin] as const,
    queryFn: ({ signal }) =>
      api.get(
        `/api/audible/${String(toValue(followId))}/livres/${encodeURIComponent(toValue(asin))}`,
        audibleBookDetailsSchema,
        signal,
      ),
    enabled: () => toValue(followId) > 0 && toValue(asin) !== '',
    staleTime: 60 * 60_000,
    retry: false,
  });
}

/** Service Audible activé et lisible par le compte (boutons des pages Chaptarr, #461). */
export function useAudibleAvailable() {
  const session = useSessionStore();
  return computed(
    () => isConfigured(session.services, 'audible') && session.can('audible', null, 'read'),
  );
}

function matchUrl(path: 'livres' | 'auteurs', id: number, market: AudibleMarket): string {
  const params = new URLSearchParams({ market });
  return `/api/audible/chaptarr/${path}/${String(id)}?${params.toString()}`;
}

/** Livre de Chaptarr sur Audible, lu à l'ouverture de la boîte (`enabled`). */
export function useAudibleBookMatch(
  id: MaybeRefOrGetter<number>,
  market: MaybeRefOrGetter<AudibleMarket>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  return useQuery({
    queryKey: [...AUDIBLE_KEY, 'chaptarr', 'book', id, market] as const,
    queryFn: ({ signal }) =>
      api.get(
        matchUrl('livres', toValue(id), toValue(market)),
        audibleBookMatchResponseSchema,
        signal,
      ),
    enabled: () => toValue(enabled) && toValue(id) > 0,
    staleTime: 60_000,
    retry: false,
  });
}

/** Séries d'un auteur de Chaptarr sur Audible, lues à l'ouverture de la boîte. */
export function useAudibleAuthorMatch(
  id: MaybeRefOrGetter<number>,
  market: MaybeRefOrGetter<AudibleMarket>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  return useQuery({
    queryKey: [...AUDIBLE_KEY, 'chaptarr', 'author', id, market] as const,
    queryFn: ({ signal }) =>
      api.get(
        matchUrl('auteurs', toValue(id), toValue(market)),
        audibleAuthorMatchResponseSchema,
        signal,
      ),
    enabled: () => toValue(enabled) && toValue(id) > 0,
    staleTime: 60_000,
    retry: false,
  });
}

/**
 * Suivis du compte liés à un livre de Chaptarr : le livre lui-même (même
 * ASIN) ou une série qui le contient (par ASIN, ou rapproché par Chaptarr).
 */
export function linkedFollows(
  follows: readonly AudibleFollow[],
  book: Pick<Book, 'id' | 'asin'>,
): AudibleFollow[] {
  const asin = book.asin?.toUpperCase() ?? null;
  return follows.filter(
    (follow) =>
      (asin !== null && follow.asin.toUpperCase() === asin) ||
      follow.books.some(
        (item) =>
          item.chaptarrId === book.id || (asin !== null && item.asin.toUpperCase() === asin),
      ),
  );
}

/** Recherche lancée à la validation (`query` vide : aucune). */
export function useAudibleSearch(
  query: MaybeRefOrGetter<string>,
  market: MaybeRefOrGetter<AudibleMarket>,
) {
  const client = useQueryClient();
  const search = useQuery({
    queryKey: [...AUDIBLE_KEY, 'search', query, market] as const,
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ q: toValue(query), market: toValue(market) });
      return api.get(
        `/api/audible/recherche?${params.toString()}`,
        audibleSearchResponseSchema,
        signal,
      );
    },
    enabled: () => toValue(query).trim() !== '',
    staleTime: 60_000,
    retry: false,
  });
  return {
    ...search,
    /**
     * Annule la recherche en cours (#624) : la requête est abandonnée (le
     * serveur interrompt ses appels au catalogue) et la recherche revient à
     * son état d'avant, sans erreur.
     */
    cancel: () =>
      client.cancelQueries({
        queryKey: [...AUDIBLE_KEY, 'search', toValue(query), toValue(market)],
      }),
  };
}

/** Mutations : la réponse est la liste à jour, posée telle quelle dans le cache. */
export function useAudibleActions() {
  const client = useQueryClient();
  const received = (next: AudibleFollowsResponse) => {
    client.setQueryData(AUDIBLE_KEY, next);
    // Résultats de recherche et correspondances Chaptarr : la mention « Suivi » change.
    void client.invalidateQueries({ queryKey: [...AUDIBLE_KEY, 'search'] });
    void client.invalidateQueries({ queryKey: [...AUDIBLE_KEY, 'chaptarr'] });
  };
  return {
    follow: useMutation({
      mutationFn: (body: AudibleFollowCreate) =>
        api.post('/api/audible/add', body, audibleFollowsResponseSchema),
      onSuccess: received,
    }),
    unfollow: useMutation({
      mutationFn: (id: number) =>
        api.post(`/api/audible/${String(id)}/delete`, undefined, audibleFollowsResponseSchema),
      onSuccess: received,
    }),
    /** Suivi actif et suivi des nouveaux tomes (#533). */
    monitor: useMutation({
      mutationFn: (input: { id: number } & AudibleFollowMonitor) => {
        const { id, ...body } = input;
        return api.post(`/api/audible/${String(id)}/suivi`, body, audibleFollowsResponseSchema);
      },
      onSuccess: received,
    }),
    /** Modification en masse depuis la bibliothèque (#544). */
    monitorMany: useMutation({
      mutationFn: (body: AudibleFollowsMonitor) =>
        api.post('/api/audible/suivi', body, audibleFollowsResponseSchema),
      onSuccess: received,
    }),
    /** Suivi d'un tome ou d'une plage de tomes (#533). */
    monitorBooks: useMutation({
      mutationFn: (input: { id: number } & AudibleBooksMonitor) => {
        const { id, ...body } = input;
        return api.post(
          `/api/audible/${String(id)}/livres/suivi`,
          body,
          audibleFollowsResponseSchema,
        );
      },
      onSuccess: received,
    }),
    /** « Chercher les manquants » d'un suivi (#512) : liste à jour et tomes mis en recherche. */
    searchMissing: useMutation({
      mutationFn: (id: number) =>
        api.post(
          `/api/audible/${String(id)}/chercher-manquants`,
          undefined,
          audibleMissingSearchResponseSchema,
        ),
      onSuccess: received,
    }),
    check: useMutation({
      mutationFn: (id: number | null) =>
        api.post(
          id === null ? '/api/audible/check' : `/api/audible/${String(id)}/check`,
          undefined,
          audibleFollowsResponseSchema,
        ),
      onSuccess: received,
    }),
  };
}

/** Couverture servie par le proxy de Hubarr (chemin relatif à `<base>`). */
export function audibleImageUrl(file: string | null): string | null {
  return file === null ? null : `api/audible/images/${encodeURIComponent(file)}`;
}

/** Site d'Audible d'un marché (`audible.fr`), nom de marque non traduit. */
export function marketLabel(market: AudibleMarket): string {
  return `audible.${AUDIBLE_MARKET_DOMAINS[market]}`;
}

/** Prochain tome annoncé d'un suivi. */
export function nextBook(follow: AudibleFollow): AudibleBook | null {
  return follow.books.find((book) => book.asin === follow.nextAsin) ?? null;
}

/** Tomes sortis / connus d'un suivi (puce et barre de la grille, comme les épisodes d'une série). */
export function releasedCount(follow: AudibleFollow): { released: number; total: number } {
  return {
    released: follow.books.filter((book) => book.state === 'released').length,
    total: follow.books.length,
  };
}

/** Couleur de la puce d'un suivi : échec du relevé, tome annoncé à venir, sinon complet. */
export function followColor(follow: AudibleFollow): string {
  if (follow.lastError !== null) return 'error';
  return follow.nextAsin === null ? 'success' : 'info';
}

/** Tomes montrés par section de l'onglet « Sorties » (à venir, puis récentes). */
export const AUDIBLE_RELEASES_LIMIT = 15;

export interface AudibleRelease {
  follow: AudibleFollow;
  book: AudibleBook;
}

/**
 * Tomes des suivis retenus par `keep` ; un tome suivi deux fois (sa série et
 * lui-même) n'apparaît qu'une fois.
 */
function collectBooks(
  follows: readonly AudibleFollow[],
  keep: (book: AudibleBook) => boolean,
): AudibleRelease[] {
  const seen = new Set<string>();
  const releases: AudibleRelease[] = [];
  for (const follow of follows) {
    for (const book of follow.books) {
      const key = `${follow.market}:${book.asin}`;
      if (!keep(book) || seen.has(key)) continue;
      seen.add(key);
      releases.push({ follow, book });
    }
  }
  return releases;
}

/** Derniers tomes sortis des suivis du compte, du plus récent au plus ancien. */
export function latestReleases(
  follows: readonly AudibleFollow[],
  limit = AUDIBLE_RELEASES_LIMIT,
): AudibleRelease[] {
  return collectBooks(follows, (book) => book.state === 'released' && book.releaseDate !== null)
    .sort((a, b) => (b.book.releaseDate ?? '').localeCompare(a.book.releaseDate ?? ''))
    .slice(0, limit);
}

/**
 * Prochaines sorties des suivis du compte (#482) : tomes annoncés, du plus
 * proche au plus lointain, puis tomes à date inconnue (dans l'ordre des
 * suivis et des tomes).
 */
export function upcomingReleases(
  follows: readonly AudibleFollow[],
  limit = AUDIBLE_RELEASES_LIMIT,
): AudibleRelease[] {
  const books = collectBooks(follows, (book) => book.state !== 'released');
  const dated = books
    .filter(({ book }) => book.state === 'announced')
    .sort((a, b) => (a.book.releaseDate ?? '').localeCompare(b.book.releaseDate ?? ''));
  const undated = books.filter(({ book }) => book.state === 'unknown');
  return [...dated, ...undated].slice(0, limit);
}

/** Jusqu'à combien de jours une sortie à venir s'affiche en décompte (un mois). */
export const AUDIBLE_COUNTDOWN_DAYS = 30;

/**
 * Décompte d'une sortie datée « AAAA-MM-JJ » (« dans 20 jours », « demain »,
 * « aujourd'hui ») si elle tombe dans les `AUDIBLE_COUNTDOWN_DAYS` jours, en
 * jours du calendrier local ; sinon `null` (date affichée telle quelle).
 */
export function releaseCountdown(
  date: string | null,
  locale: string,
  now: Date = new Date(),
): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date ?? '');
  if (match === null) return null;
  const [, year, month, day] = match;
  const target = Date.UTC(Number(year), Number(month) - 1, Number(day));
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((target - today) / 86_400_000);
  if (days < 0 || days > AUDIBLE_COUNTDOWN_DAYS) return null;
  return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(days, 'day');
}

/**
 * Explication du statut d'un tome cherché automatiquement (#512) : « en
 * recherche », ou motif du dernier essai et prochain essai (ou abandon).
 * `null` pour les autres statuts.
 */
export function autoSearchHint(
  t: (key: string, values?: Record<string, unknown>) => string,
  book: Pick<AudibleBook, 'status' | 'state' | 'autoSearch'>,
): string | null {
  const status = bookStatus(book);
  if (status === 'searching') return t('audiobooks.auto_search.queued_hint');
  const search = book.autoSearch;
  if (status !== 'not_found' || search == null) return null;
  const reason = t(`audiobooks.auto_search.reason.${search.reason}`);
  return search.nextAttemptAt === null
    ? t('audiobooks.auto_search.gave_up', { reason, date: new Date(search.lastAttemptAt) })
    : t('audiobooks.auto_search.retry', { reason, date: new Date(search.nextAttemptAt) });
}

/** Le suivi a-t-il des tomes manquants que « Chercher les manquants » relancerait ? */
export function hasSearchable(follow: AudibleFollow): boolean {
  return follow.books.some((book) =>
    ['missing', 'searching', 'not_found'].includes(bookStatus(book)),
  );
}

/** Couleur du statut d'un tome (#533), comme celle d'un épisode dans les Séries. */
export const BOOK_STATUS_COLORS: Record<AudibleBookStatus, string> = {
  present: 'success',
  downloading: 'primary',
  searching: 'primary',
  not_found: 'error',
  missing: 'warning',
  upcoming: 'info',
  unmonitored: 'muted',
};

/**
 * Statut d'un tome (#533) ; réponse sans statut : déduit de la sortie (manquant
 * si sorti, sinon à venir).
 */
export function bookStatus(book: Pick<AudibleBook, 'status' | 'state'>): AudibleBookStatus {
  return book.status ?? (book.state === 'released' ? 'missing' : 'upcoming');
}

/** Suivi actif (#533) ; réponse sans le champ : actif. */
export function followMonitored(follow: Pick<AudibleFollow, 'monitored'>): boolean {
  return follow.monitored !== false;
}

/** Couleur du badge d'état d'un tome. */
export const BOOK_STATE_COLORS: Record<AudibleBook['state'], string> = {
  released: 'success',
  announced: 'info',
  unknown: 'muted',
};

/** Couleur de l'état du dernier téléchargement d'un tome (#531), libellé à côté. */
export const DOWNLOAD_STATE_COLORS: Record<AudiobookDownloadState, string> = {
  searched: 'muted',
  downloading: 'info',
  completed: 'success',
  importing: 'info',
  imported: 'success',
  failed: 'error',
};

/** Recherche Chaptarr d'un tome (« Ajouter à Chaptarr ») : titre et premier auteur. */
export function chaptarrTerm(book: Pick<AudibleBook, 'title'>, authors: string): string {
  const author = authors.split(',')[0]?.trim() ?? '';
  return author === '' ? book.title : `${book.title} ${author}`;
}

/** Langues du catalogue (nom anglais en minuscules) → code BCP 47. */
const AUDIBLE_LANGUAGE_CODES: Record<string, string> = {
  english: 'en',
  french: 'fr',
  german: 'de',
  spanish: 'es',
  italian: 'it',
  portuguese: 'pt',
  japanese: 'ja',
  dutch: 'nl',
  swedish: 'sv',
  danish: 'da',
  norwegian: 'no',
  finnish: 'fi',
  polish: 'pl',
  russian: 'ru',
  chinese: 'zh',
  mandarin_chinese: 'zh',
  hindi: 'hi',
  catalan: 'ca',
};

/**
 * Langue d'un tome (`french`) dans la langue de l'interface (« Français ») ;
 * langue inconnue : le nom du catalogue, avec une majuscule.
 */
export function audibleLanguageLabel(language: string, locale: string): string {
  const code = AUDIBLE_LANGUAGE_CODES[language.toLowerCase().replace(/\s+/g, '_')];
  const name =
    code === undefined ? language : new Intl.DisplayNames([locale], { type: 'language' }).of(code);
  const label = name ?? language;
  return label.charAt(0).toLocaleUpperCase(locale) + label.slice(1);
}
