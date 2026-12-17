// SPDX-License-Identifier: AGPL-3.0-or-later
// Critères des onglets Auteurs et Séries de BookOrbit (#508) : l'URL est la
// source de vérité (`groupsQueryOf`), la recherche est différée de 300 ms et
// passe dans la barre du haut sur mobile, comme dans l'onglet Livres.

import { BOOKORBIT_GROUP_SORTS, type BookorbitGroupsQuery } from '@hubarr/shared';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { useTopBarSearch } from '../../app/service-chrome';
import { groupsApiParams, groupsQueryOf, groupsRouteQuery } from './library';

export function useGroupsCriteria(placeholderKey: string) {
  const { t } = useI18n();
  const route = useRoute();
  const router = useRouter();
  const { smAndDown } = useDisplay();

  const query = computed(() => groupsQueryOf(route.query));
  const params = () => groupsApiParams(query.value);

  function navigate(change: Partial<BookorbitGroupsQuery>, replace = false): void {
    const next: BookorbitGroupsQuery = { ...query.value, page: 1, ...change };
    const location = { query: groupsRouteQuery(next) };
    void (replace ? router.replace(location) : router.push(location));
  }

  const sortItems = computed(() =>
    BOOKORBIT_GROUP_SORTS.map((value) => ({
      value,
      title: t(`books.bookorbit.group_sort.${value}`),
    })),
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
      ? { value: search.value, placeholder: t(placeholderKey), onInput: onSearch }
      : null,
  );

  return { query, params, navigate, sortItems, search, onSearch };
}
