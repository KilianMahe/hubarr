<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Filtres des films manquants : recherche par titre, profil de qualité, état
// de sortie (sortis, en salles, annoncés) et tri (sortie, ajout, titre, année).
import { MISSING_SORTS, type MissingSort, type MissingStatus } from '@hubarr/shared';
import { msSearch } from '../../components/symbols';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps<{
  profiles: { id: number; name: string }[];
  profile: number;
  status: MissingStatus;
  sort: MissingSort;
}>();
const emit = defineEmits<{
  'update:profile': [profile: number | null];
  'update:status': [status: MissingStatus | null];
  'update:sort': [sort: MissingSort | null];
}>();
const search = defineModel<string | null>('search', { required: true });
const { t } = useI18n();
const profileItems = computed(() => [
  { value: 0, title: t('media.arr_lists.profile_all') },
  ...props.profiles.map((entry) => ({ value: entry.id, title: entry.name })),
]);
const statusItems = computed(() => [
  { value: 'all', title: t('media.films_missing.filter_status_all') },
  { value: 'released', title: t('media.films_missing.filter_released') },
  { value: 'inCinemas', title: t('media.films_missing.filter_in_cinemas') },
  { value: 'announced', title: t('media.films_missing.filter_announced') },
]);
const sortItems = computed(() =>
  MISSING_SORTS.map((value) => ({
    value,
    title: t(`media.films_missing.sort.${value.replace('-', '_')}`),
  })),
);
</script>

<template>
  <div class="missing-filters mb-3">
    <v-filter-field
      v-model="search"
      :prepend-inner-icon="msSearch"
      :placeholder="t('media.arr_lists.search_movie')"
      :aria-label="t('media.arr_lists.search_movie')"
      density="compact"
      variant="outlined"
      clearable
      class="missing-filters__search"
      data-test="missing-search-field"
    />
    <v-filter-select
      :model-value="profile"
      :items="profileItems"
      :label="t('media.arr_lists.profile')"
      density="compact"
      variant="outlined"
      data-test="missing-profile"
      @update:model-value="(value: number | null) => emit('update:profile', value)"
    />
    <v-filter-select
      :model-value="status"
      :items="statusItems"
      :label="t('media.films_missing.filter_status')"
      density="compact"
      variant="outlined"
      data-test="missing-status"
      @update:model-value="(value: MissingStatus | null) => emit('update:status', value)"
    />
    <v-filter-select
      :model-value="sort"
      :items="sortItems"
      :label="t('media.films_missing.sort_label')"
      density="compact"
      variant="outlined"
      data-test="missing-sort"
      @update:model-value="(value: MissingSort | null) => emit('update:sort', value)"
    />
  </div>
</template>

<style scoped>
.missing-filters {
  display: grid;
  grid-template-columns: minmax(0, 360px) repeat(3, minmax(0, 220px));
  gap: 12px;
}
@media (max-width: 960px) {
  .missing-filters {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .missing-filters__search {
    grid-column: 1 / -1;
  }
}
@media (max-width: 600px) {
  .missing-filters {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }
}
</style>
