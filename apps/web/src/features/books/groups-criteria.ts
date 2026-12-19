// SPDX-License-Identifier: AGPL-3.0-or-later
// Critères des onglets Auteurs et Séries des bibliothèques de lecture
// (BookOrbit, #508 ; Audiobookshelf, #618) : l'URL est la source de vérité
// (`groupsQueryOf`, valeurs par défaut omises), la recherche est différée de
// 300 ms et passe dans la barre du haut sur mobile, comme dans l'onglet
// Livres. Le type de livre (`kind`, séries BookOrbit, #626) n'est lu que si la
// liste le propose. Fonctions pures testées hors composant.

import {
  BOOK_GROUP_SORTS,
  BOOK_GROUPS_MAX_PAGE,
  BOOKORBIT_KIND_FILTERS,
  type BookGroupsQuery,
  type BookorbitKindFilter,
} from '@hubarr/shared';
import { computed, onBeforeUnmount, ref, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter, type LocationQuery } from 'vue-router';
import { useDisplay } from 'vuetify';
import { useTopBarSearch } from '../../app/service-chrome';

const first = (value: LocationQuery[string] | undefined): string => {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === 'string' ? raw : '';
};

/** Critères d'une liste : communs, plus le type de livre (`all` si la liste ne le propose pas). */
export interface GroupsCriteria extends BookGroupsQuery {
  kind: BookorbitKindFilter;
}

/** Critères d'une liste d'auteurs ou de séries lus dans l'URL (valeur inconnue → défaut). */
export function groupsQueryOf(query: LocationQuery, withKind = false): GroupsCriteria {
  const page = Number.parseInt(first(query.page), 10);
  const sort = first(query.sort);
  const kind = first(query.kind);
  return {
    kind:
      withKind && (BOOKORBIT_KIND_FILTERS as readonly string[]).includes(kind)
        ? (kind as BookorbitKindFilter)
        : 'all',
    q: first(query.q).trim().slice(0, 200),
    sort: (BOOK_GROUP_SORTS as readonly string[]).includes(sort)
      ? (sort as BookGroupsQuery['sort'])
      : 'name',
    page: Number.isInteger(page) && page > 0 ? Math.min(page, BOOK_GROUPS_MAX_PAGE) : 1,
  };
}

/** Requête de l'URL et de l'API d'une liste : seules les valeurs différentes du défaut. */
export function groupsRouteQuery(query: GroupsCriteria): Record<string, string> {
  return {
    ...(query.q === '' ? {} : { q: query.q }),
    ...(query.kind === 'all' ? {} : { kind: query.kind }),
    ...(query.sort === 'name' ? {} : { sort: query.sort }),
    ...(query.page > 1 ? { page: String(query.page) } : {}),
  };
}

export function groupsApiParams(query: GroupsCriteria): URLSearchParams {
  return new URLSearchParams(groupsRouteQuery(query));
}

/** Critères de la page, tri, recherche différée (barre du haut sur mobile). */
export function useGroupsCriteria(
  // Getters : la même vue sert aux auteurs et aux séries, seul l'onglet change.
  placeholderKey: MaybeRefOrGetter<string>,
  options: { kind?: MaybeRefOrGetter<boolean> } = {},
) {
  const { t } = useI18n();
  const route = useRoute();
  const router = useRouter();
  const { smAndDown } = useDisplay();

  const query = computed(() => groupsQueryOf(route.query, toValue(options.kind) === true));
  const params = () => groupsApiParams(query.value);

  function navigate(change: Partial<GroupsCriteria>, replace = false): void {
    const next: GroupsCriteria = { ...query.value, page: 1, ...change };
    const location = { query: groupsRouteQuery(next) };
    void (replace ? router.replace(location) : router.push(location));
  }

  const sortItems = computed(() =>
    BOOK_GROUP_SORTS.map((value) => ({ value, title: t(`books.group_sort.${value}`) })),
  );

  const search = ref(query.value.q);
  let timer: ReturnType<typeof setTimeout> | undefined;
  watch(
    () => query.value.q,
    (value) => {
      if (value !== search.value.trim()) search.value = value;
    },
  );
  function onSearch(value: string | null): void {
    search.value = value ?? '';
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (search.value.trim() !== query.value.q) navigate({ q: search.value.trim() }, true);
    }, 300);
  }
  onBeforeUnmount(() => {
    clearTimeout(timer);
  });
  useTopBarSearch(() =>
    smAndDown.value
      ? { value: search.value, placeholder: t(toValue(placeholderKey)), onInput: onSearch }
      : null,
  );

  return { query, params, navigate, sortItems, search, onSearch };
}
