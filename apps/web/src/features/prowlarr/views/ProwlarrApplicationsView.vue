<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet « Applications » des indexeurs (plan des écarts D3) : une tuile par
// application synchronisée, puis les profils de synchronisation en lecture.
// Leur gestion reste dans les paramètres de Prowlarr (lien « Gérer »,
// administrateurs).
import { SERVICE_COLORS, serviceColor, type ServiceId } from '@hubarr/shared';
import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { useI18n } from 'vue-i18n';
import { useSessionStore } from '../../../app/stores/session';
import { useHubarrTheme } from '../../../app/theme/controller';
import EmptyState from '../../../components/EmptyState.vue';
import ServiceDownBanner from '../../../components/ServiceDownBanner.vue';
import ServiceDot from '../../../components/ds/ServiceDot.vue';
import StatusChip from '../../../components/ds/StatusChip.vue';
import SubPageHead from '../../../components/ds/SubPageHead.vue';
import AppProfilesCard from '../AppProfilesCard.vue';
import ProwlarrNav from '../ProwlarrNav.vue';
import { prowlarrApi, prowlarrKeys } from '../prowlarr-api';

const { t } = useI18n();
const session = useSessionStore();
const theme = useHubarrTheme();
const overview = useQuery({
  queryKey: prowlarrKeys.overview,
  queryFn: ({ signal }) => prowlarrApi.overview(signal),
  placeholderData: keepPreviousData,
  retry: false,
});

/** Repère de couleur d'une application (Radarr, Sonarr…), neutre sinon. */
function appColor(implementation: string | null): string {
  const id = (implementation ?? '').toLowerCase();
  return id in SERVICE_COLORS
    ? serviceColor(id as ServiceId, theme.dark.value)
    : 'rgb(var(--v-theme-neutral))';
}
</script>

<template>
  <v-container fluid class="hb-page" data-test="prowlarr-applications">
    <ServiceDownBanner service="prowlarr" />
    <ProwlarrNav>
      <template v-if="session.isAdmin" #actions>
        <v-btn
          variant="outlined"
          :to="{ name: 'prowlarr-apps' }"
          data-test="prowlarr-apps-manage"
          >{{ t('prowlarr.apps.manage') }}</v-btn
        >
      </template>
    </ProwlarrNav>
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
    <section v-else class="mb-6" data-test="prowlarr-apps">
      <SubPageHead
        :title="t('prowlarr.index.apps_title')"
        :count="overview.data.value?.applications.length"
      />
      <EmptyState
        v-if="(overview.data.value?.applications ?? []).length === 0"
        inline
        :title="t('prowlarr.index.apps_empty')"
      />
      <div v-else class="apps-grid">
        <div
          v-for="app in overview.data.value?.applications ?? []"
          :key="app.id"
          class="apps-tile"
          data-test="prowlarr-app"
        >
          <ServiceDot :color="appColor(app.implementationName)" />
          <span class="apps-tile__name text-truncate" :title="app.name">{{ app.name }}</span>
          <StatusChip :label="t('prowlarr.index.apps_synced')" color="success" />
        </div>
      </div>
    </section>
    <AppProfilesCard readonly />
  </v-container>
</template>

<style scoped>
.apps-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 12px;
}
.apps-tile {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  min-height: 64px;
  padding: 12px 16px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-tile);
  background: rgb(var(--v-theme-surface));
}
.apps-tile__name {
  flex: 1 1 auto;
  font-weight: 700;
}
</style>
