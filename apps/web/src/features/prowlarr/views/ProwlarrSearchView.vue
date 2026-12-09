<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet « Recherche » des indexeurs (plan des écarts D3) : recherche
// multi-indexeurs, sortie de la page des indexeurs. La liste des indexeurs
// (choix d'un indexeur) vient de la vue d'ensemble, partagée avec cette page.
import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { useI18n } from 'vue-i18n';
import ServiceDownBanner from '../../../components/ServiceDownBanner.vue';
import ProwlarrNav from '../ProwlarrNav.vue';
import ProwlarrSearchCard from '../ProwlarrSearchCard.vue';
import { prowlarrApi, prowlarrKeys } from '../prowlarr-api';

const { t } = useI18n();
const overview = useQuery({
  queryKey: prowlarrKeys.overview,
  queryFn: ({ signal }) => prowlarrApi.overview(signal),
  placeholderData: keepPreviousData,
  retry: false,
});
</script>

<template>
  <v-container fluid class="hb-page" data-test="prowlarr-search-page">
    <ServiceDownBanner service="prowlarr" />
    <ProwlarrNav />
    <v-alert
      v-if="overview.isError.value"
      type="error"
      variant="tonal"
      density="compact"
      class="mb-3"
      data-test="prowlarr-error"
      >{{ t('prowlarr.common.error_unreachable') }}</v-alert
    >
    <v-progress-linear v-else-if="overview.isPending.value" indeterminate color="service" />
    <ProwlarrSearchCard v-else :indexers="overview.data.value?.indexers ?? []" />
  </v-container>
</template>
