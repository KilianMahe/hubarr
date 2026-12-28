// SPDX-License-Identifier: AGPL-3.0-or-later
// Critères des listes *arr portés par l'URL (P5c.5, V5, V6) :
// historique et liste de blocage (tri par colonne, recherche par titre),
// cutoff (recherche, profil), films manquants (recherche, profil, état, tri),
// épisodes manquants (recherche, nombre et tri par série). Un tri ou un filtre ajoute une entrée à
// l'historique du navigateur ; la recherche, différée de 300 ms, la remplace
// (comme les bibliothèques, D87). Les autres paramètres (`eventType`) sont gardés.

import {
  arrListParams,
  arrListQueryFrom,
  cutoffParams,
  cutoffQueryFrom,
  defaultDirection,
  missingEpisodesParams,
  missingEpisodesQueryFrom,
  missingParams,
  missingQueryFrom,
  type ArrListKind,
  type ArrListQuery,
  type ArrListSort,
  type CutoffQuery,
  type MissingCount,
  type MissingEpisodesQuery,
  type MissingQuery,
  type MissingSeriesSort,
  type MissingSort,
  type MissingStatus,
} from '@hubarr/shared';
import { computed, onBeforeUnmount, ref, watch, type Ref } from 'vue';
import { useRoute, useRouter, type LocationQuery } from 'vue-router';

const SEARCH_DEBOUNCE_MS = 300;

/** Recherche différée liée au critère `q` de l'URL. */
function useDebouncedSearch(
  current: () => string,
  apply: (value: string) => void,
): Ref<string | null> {
  const search = ref<string | null>(current());
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Champ effacé (croix de `clearable`) : `null`.
  const text = (value: string | null) => (value ?? '').trim();
  watch(search, (value) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (text(value) !== current()) apply(text(value));
    }, SEARCH_DEBOUNCE_MS);
  });
  // Navigation (retour arrière, lien) : le champ suit l'URL.
  watch(current, (value) => {
    if (value !== text(search.value)) search.value = value;
  });
  onBeforeUnmount(() => {
    clearTimeout(timer);
  });
  return search;
}

function withoutKeys(query: LocationQuery, keys: readonly string[]): LocationQuery {
  return Object.fromEntries(Object.entries(query).filter(([key]) => !keys.includes(key)));
}

const LIST_KEYS = ['page', 'sort', 'dir', 'q'] as const;

export function useArrList(kind: ArrListKind) {
  const route = useRoute();
  const router = useRouter();
  const slug = computed(() => String(route.params.slug ?? ''));
  const query = computed(() => arrListQueryFrom(kind, route.query));
  /** Paramètres de l'API : critères de la liste et filtres propres à la page. */
  const params = computed(() => ({
    ...(Object.fromEntries(
      Object.entries(withoutKeys(route.query, LIST_KEYS)).flatMap(([key, value]) =>
        typeof value === 'string' ? [[key, value]] : [],
      ),
    ) as Record<string, string>),
    ...arrListParams(query.value),
  }));

  function go(next: Partial<ArrListQuery>, replace = false): void {
    const target = {
      query: {
        ...withoutKeys(route.query, LIST_KEYS),
        ...arrListParams({ ...query.value, ...next }),
      },
    };
    void (replace ? router.replace(target) : router.push(target));
  }

  /** Même colonne : sens inversé ; autre colonne : son sens par défaut. Retour en page 1. */
  function sortBy(sort: ArrListSort): void {
    const dir =
      query.value.sort === sort
        ? query.value.dir === 'asc'
          ? 'desc'
          : 'asc'
        : defaultDirection(sort);
    go({ sort, dir, page: 1 });
  }
  const setPage = (page: number) => {
    go({ page });
  };
  const search = useDebouncedSearch(
    () => query.value.q,
    (q) => {
      go({ q, page: 1 }, true);
    },
  );
  return { route, router, slug, query, params, sortBy, setPage, search };
}

const CUTOFF_KEYS = ['page', 'q', 'profile'] as const;

export function useCutoffList() {
  const route = useRoute();
  const router = useRouter();
  const slug = computed(() => String(route.params.slug ?? ''));
  const query = computed(() => cutoffQueryFrom(route.query));
  const params = computed(() => cutoffParams(query.value));

  function go(next: Partial<CutoffQuery>, replace = false): void {
    const target = {
      query: {
        ...withoutKeys(route.query, CUTOFF_KEYS),
        ...cutoffParams({ ...query.value, ...next }),
      },
    };
    void (replace ? router.replace(target) : router.push(target));
  }
  const setPage = (page: number) => {
    go({ page });
  };
  const setProfile = (profile: number | null) => {
    go({ profile: profile ?? 0, page: 1 });
  };
  const search = useDebouncedSearch(
    () => query.value.q,
    (q) => {
      go({ q, page: 1 }, true);
    },
  );
  return { slug, query, params, setPage, setProfile, search };
}

const MISSING_EPISODES_KEYS = ['page', 'q', 'count', 'sort'] as const;

/** Épisodes manquants : recherche par titre ; par série, nombre d'épisodes manquants et tri. */
export function useMissingEpisodesList() {
  const route = useRoute();
  const router = useRouter();
  const slug = computed(() => String(route.params.slug ?? ''));
  const query = computed(() => missingEpisodesQueryFrom(route.query));
  const params = computed(() => missingEpisodesParams(query.value));

  function go(next: Partial<MissingEpisodesQuery>, replace = false): void {
    const target = {
      query: {
        ...withoutKeys(route.query, MISSING_EPISODES_KEYS),
        ...missingEpisodesParams({ ...query.value, ...next }),
      },
    };
    void (replace ? router.replace(target) : router.push(target));
  }
  const setPage = (page: number) => {
    go({ page });
  };
  const setCount = (count: MissingCount) => {
    go({ count, page: 1 });
  };
  const setSort = (sort: MissingSeriesSort | null) => {
    go({ sort: sort ?? 'aired-desc', page: 1 });
  };
  /** Première page, sans les critères propres à l'affichage par série. */
  const resetView = () => {
    const { page, count, sort } = query.value;
    if (page > 1 || count !== 'all' || sort !== 'aired-desc')
      go({ page: 1, count: 'all', sort: 'aired-desc' });
  };
  const search = useDebouncedSearch(
    () => query.value.q,
    (q) => {
      go({ q, page: 1 }, true);
    },
  );
  return { slug, query, params, setPage, setCount, setSort, resetView, search };
}

const MISSING_KEYS = ['page', 'q', 'profile', 'status', 'sort'] as const;

export function useMissingList() {
  const route = useRoute();
  const router = useRouter();
  const slug = computed(() => String(route.params.slug ?? ''));
  const query = computed(() => missingQueryFrom(route.query));
  const params = computed(() => missingParams(query.value));

  function go(next: Partial<MissingQuery>, replace = false): void {
    const target = {
      query: {
        ...withoutKeys(route.query, MISSING_KEYS),
        ...missingParams({ ...query.value, ...next }),
      },
    };
    void (replace ? router.replace(target) : router.push(target));
  }
  const setPage = (page: number) => {
    go({ page });
  };
  const setProfile = (profile: number | null) => {
    go({ profile: profile ?? 0, page: 1 });
  };
  const setStatus = (status: MissingStatus | null) => {
    go({ status: status ?? 'all', page: 1 });
  };
  const setSort = (sort: MissingSort | null) => {
    go({ sort: sort ?? 'release-desc', page: 1 });
  };
  const search = useDebouncedSearch(
    () => query.value.q,
    (q) => {
      go({ q, page: 1 }, true);
    },
  );
  return { slug, query, params, setPage, setProfile, setStatus, setSort, search };
}
