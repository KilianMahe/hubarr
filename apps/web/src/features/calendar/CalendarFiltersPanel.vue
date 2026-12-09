<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Contenu du panneau Filtres du calendrier (design/cinema/DESIGN.md §4
// Calendrier et §5) : « Masquer les non suivis » (interrupteur, activé par
// défaut), statuts, instances (s'il y en a plusieurs), sous-types de sortie
// des films (cases). Sur mobile, le type (puces) et l'abonnement iCal passent
// aussi ici.
// Chaque changement remonte un correctif (`update`), la vue garde l'état.
import { CALENDAR_DOWNLOAD_STATUSES, type CalendarDownloadStatus } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import FilterChips from '../../components/ds/FilterChips.vue';
import type { FilterChipOption } from '../../components/ds/types';
import ServiceDot from '../../components/ds/ServiceDot.vue';
import {
  RELEASE_FILTERS,
  type CalendarFilters,
  type KindFilter,
  type ReleaseFilter,
} from './calendar-api';

defineProps<{
  filters: CalendarFilters;
  instances: readonly { slug: string; name: string; color: string }[];
  /** Puces de type dans le panneau (mobile). */
  kindOptions?: FilterChipOption<KindFilter>[] | undefined;
}>();
const emit = defineEmits<{ update: [patch: Partial<CalendarFilters>]; reset: [] }>();
const { t } = useI18n();
</script>

<template>
  <div class="cal-filters" data-test="calendar-filters">
    <section v-if="kindOptions" class="cal-filters__group">
      <h3 class="cal-filters__label">{{ t('calendar.filter.kind') }}</h3>
      <FilterChips
        :model-value="filters.kind"
        :options="kindOptions"
        :label="t('calendar.filter.kind')"
        test-prefix="calendar-kind"
        @update:model-value="(kind: KindFilter) => emit('update', { kind })"
      />
    </section>

    <v-switch
      :model-value="filters.hideUnmonitored"
      :label="t('calendar.filter.hide_unmonitored')"
      color="primary"
      density="compact"
      hide-details
      data-test="calendar-filter-hide-unmonitored"
      @update:model-value="(v: boolean | null) => emit('update', { hideUnmonitored: v === true })"
    />

    <section class="cal-filters__group">
      <h3 class="cal-filters__label">{{ t('calendar.filter.statuses') }}</h3>
      <v-checkbox
        v-for="status in CALENDAR_DOWNLOAD_STATUSES"
        :key="status"
        :model-value="filters.statuses"
        :value="status"
        :label="t(`calendar.filter.status_${status}`)"
        density="compact"
        hide-details
        :data-test="`calendar-status-${status}`"
        @update:model-value="
          (v: CalendarDownloadStatus[] | null) => emit('update', { statuses: v ?? [] })
        "
      />
    </section>

    <section v-if="instances.length > 1" class="cal-filters__group">
      <h3 class="cal-filters__label">{{ t('calendar.filter.instances') }}</h3>
      <v-checkbox
        v-for="row in instances"
        :key="row.slug"
        :model-value="filters.instances"
        :value="row.slug"
        density="compact"
        hide-details
        :data-test="`calendar-instance-${row.slug}`"
        @update:model-value="(v: string[] | null) => emit('update', { instances: v ?? [] })"
      >
        <template #label>
          <span class="d-inline-flex align-center ga-2"
            ><ServiceDot :color="row.color" />{{ row.name }}</span
          >
        </template>
      </v-checkbox>
    </section>

    <section class="cal-filters__group">
      <h3 class="cal-filters__label">{{ t('calendar.filter.releases') }}</h3>
      <v-checkbox
        v-for="release in RELEASE_FILTERS"
        :key="release"
        :model-value="filters.releases"
        :value="release"
        :label="t(`calendar.filter.${release}`)"
        density="compact"
        hide-details
        :data-test="`calendar-release-${release}`"
        @update:model-value="(v: ReleaseFilter[] | null) => emit('update', { releases: v ?? [] })"
      />
    </section>

    <slot />

    <div class="d-flex justify-end">
      <v-btn variant="text" data-test="calendar-filters-reset" @click="emit('reset')">{{
        t('calendar.filter.reset')
      }}</v-btn>
    </div>
  </div>
</template>

<style scoped>
.cal-filters {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.cal-filters__group {
  display: flex;
  flex-direction: column;
}
.cal-filters__label {
  margin: 0 0 4px;
  color: rgb(var(--v-theme-muted));
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}
</style>
