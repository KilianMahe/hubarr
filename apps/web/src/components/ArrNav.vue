<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// En-tête et navigation des pages d'une instance Radarr, Sonarr ou Lidarr
// (`_radarr_nav`, `_sonarr_nav` ; page Musique, lot 35) : en-tête de service (logo, nom, instance
// avec sélecteur s'il y en a plusieurs, sous-titre et actions de la page,
// P5b.1 F4), puis onglets défilants, sur toutes les tailles, et le menu
// « Plus » des pages d'usage (activité, recherché, découverte, P3b). Les pages
// de configuration et de système s'ouvrent depuis les paramètres de Hubarr
// (P5c.4, D140) : sur ces pages, retour aux paramètres et onglets des
// paramètres du service (groupes, puis pages, P5d.3) remplacent
// onglets et menu. Refonte §4 : fil d'Ariane « Films / ● Instance ▾ », titre =
// instance, point d'état dans le sous-titre ; sur mobile, titre « Films » ou
// « Séries », sélecteur segmenté sous le titre, pages en onglets (`PageHeader`)
// et onglet « Serveur ».
import {
  ARR_KINDS,
  SERVICE_SETTINGS,
  formatBytes,
  libraryInfoSchema,
  type ArrKind,
  type InstanceType,
} from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { api } from '../app/api/client';
import { msKeyboardArrowDown, msPending, msSettings } from './symbols';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { useDisplay } from 'vuetify';
import type { ArrPage } from '../app/navigation';
import { healthColor } from '../app/drawer';
import { serviceSettingsEntry } from '../app/service-admin';
import { useServicesHealth } from '../app/health';
import { instancesOf } from '../app/services';
import { useSessionStore } from '../app/stores/session';
import { adminMenu } from '../features/arr-admin/admin-pages';
import PageHeader from './ds/PageHeader.vue';
import StatusDot from './ds/StatusDot.vue';
import InstanceSwitcher from './InstanceSwitcher.vue';
import ServiceSettingsNav from './ServiceSettingsNav.vue';

const props = defineProps<{
  pages: readonly ArrPage[];
  kind?: InstanceType;
  /** Complément du sous-titre (total de la bibliothèque…), après l'instance. */
  subtitle?: string | null | undefined;
}>();
const { t, locale } = useI18n();
const route = useRoute();
const session = useSessionStore();
const { smAndDown } = useDisplay();
const slug = computed(() => String(route.params.slug ?? ''));
const instances = computed(() =>
  props.kind ? instancesOf(session.services, props.kind).filter((row) => row.enabled) : [],
);
/** Service doté de pages d'administration dans Hubarr (Radarr, Sonarr, Lidarr). */
const adminKind = computed((): ArrKind | null =>
  props.kind !== undefined && (ARR_KINDS as readonly string[]).includes(props.kind)
    ? props.kind
    : null,
);
/** Famille de la bibliothèque et segment de son API. */
const FAMILY: Record<InstanceType, { labelKey: string; api: string }> = {
  radarr: { labelKey: 'sidebar.nav.films', api: 'films' },
  sonarr: { labelKey: 'sidebar.nav.series', api: 'sonarr' },
  lidarr: { labelKey: 'sidebar.nav.music', api: 'musique' },
};
const instance = computed(() => instances.value.find((row) => row.slug === slug.value) ?? null);
// Titre : l'instance sur grand écran, la famille (Films, Séries) sur mobile,
// où le sélecteur segmenté nomme l'instance.
const familyLabel = computed(() => t(FAMILY[props.kind ?? 'radarr'].labelKey));
const headerTitle = computed(() =>
  smAndDown.value
    ? familyLabel.value
    : (instance.value?.name ?? (props.kind ? SERVICE_SETTINGS[props.kind].label : '')),
);
// État de l'instance (point « En ligne » / « Injoignable » du sous-titre).
const healthQuery = useServicesHealth();
const health = computed(() =>
  props.kind && slug.value
    ? healthColor(healthQuery.data.value, { service: props.kind, instance: slug.value })
    : null,
);
// Version et dossier racine de l'instance (plan des écarts A3), grand écran.
const info = useQuery({
  queryKey: computed(() => ['library-info', props.kind, slug.value]),
  queryFn: ({ signal }) =>
    api.get(
      `/api/medias/${encodeURIComponent(slug.value)}/${FAMILY[props.kind ?? 'radarr'].api}/info`,
      libraryInfoSchema,
      signal,
    ),
  enabled: computed(() => props.kind !== undefined && slug.value !== '' && !smAndDown.value),
  staleTime: 10 * 60_000,
  retry: false,
});
const infoParts = computed(() => {
  const data = info.data.value;
  if (!data) return [];
  const [first, ...others] = data.rootFolders;
  return [
    data.version ? `v${data.version}` : null,
    first ? (others.length > 0 ? `${first.path} +${others.length}` : first.path) : null,
    first?.freeSpace != null
      ? t('media.library.free_space', { size: formatBytes(first.freeSpace, locale.value) })
      : null,
  ].filter((part): part is string => part !== null);
});
// Pages d'administration de l'instance (menu « Plus ») : admins seulement.
const menu = computed(() =>
  adminKind.value && session.isAdmin ? adminMenu(adminKind.value, 'service') : [],
);
const settingsPage = computed(() => route.meta.serviceSettings === true);
// Engrenage de l'en-tête (lot 23) : paramètres de l'instance affichée, admins
// seulement ; leur bouton retour ramène ici (`admin-return.ts`).
const settingsEntry = computed(() =>
  adminKind.value && session.isAdmin && !settingsPage.value && slug.value
    ? serviceSettingsEntry(adminKind.value, slug.value)
    : null,
);
const settingsLabel = computed(() =>
  t('admin.service_admin.open_instance', {
    name: instance.value?.name ?? (props.kind ? SERVICE_SETTINGS[props.kind].label : ''),
  }),
);
const adminActive = computed(() => typeof route.meta.adminPage === 'string');
const activeTab = computed(() =>
  props.pages.some((page) => page.name === route.name) ? route.name : null,
);
</script>

<template>
  <div>
    <PageHeader v-if="kind" :service="smAndDown ? undefined : kind" :title="headerTitle">
      <!-- Fil d'Ariane : famille, puis sélecteur d'instance (grand écran). -->
      <template #breadcrumb>
        <span>{{ familyLabel }}</span>
        <template v-if="instances.length > 1">
          <span class="text-neutral" aria-hidden="true">/</span>
          <InstanceSwitcher :service="kind" />
        </template>
      </template>
      <template v-if="subtitle || health || infoParts.length > 0" #subtitle>
        <span v-if="subtitle">{{ subtitle }}</span>
        <span
          v-if="infoParts.length > 0 && !smAndDown"
          class="arr-nav__info mono"
          :title="info.data.value?.rootFolders.map((folder) => folder.path).join('\n')"
          data-test="arr-library-info"
          >{{ infoParts.join(' · ') }}</span
        >
        <StatusDot
          v-if="health && !smAndDown"
          :color="health === 'success' ? 'success' : 'error'"
          :label="
            health === 'success' ? t('topbar.health.status.ok') : t('topbar.health.status.down')
          "
          data-test="arr-instance-health"
        />
      </template>
      <template v-if="$slots.default || settingsEntry" #default>
        <slot />
        <v-tooltip v-if="settingsEntry" :text="settingsLabel" location="bottom">
          <template #activator="{ props: tooltip }">
            <v-btn
              v-bind="tooltip"
              :to="settingsEntry"
              :icon="msSettings"
              size="small"
              variant="text"
              :aria-label="settingsLabel"
              data-test="arr-settings"
            />
          </template>
        </v-tooltip>
      </template>
      <template v-if="smAndDown && instances.length > 1" #below>
        <InstanceSwitcher :service="kind" />
      </template>
    </PageHeader>
    <ServiceSettingsNav v-if="settingsPage" />
    <div v-else-if="!smAndDown" class="arr-nav d-flex align-center mb-3">
      <v-tabs
        :model-value="activeTab"
        color="service-text"
        density="compact"
        show-arrows
        class="arr-nav__tabs"
      >
        <v-tab
          v-for="page in pages"
          :key="page.name"
          :value="page.name"
          :to="{ name: page.name, params: { slug } }"
          :prepend-icon="page.icon"
          >{{ t(page.labelKey) }}</v-tab
        >
      </v-tabs>
      <v-menu v-if="menu.length > 0" location="bottom end" max-height="70vh">
        <template #activator="{ props: activator }">
          <v-btn
            v-bind="activator"
            :prepend-icon="msPending"
            :append-icon="msKeyboardArrowDown"
            :variant="adminActive ? 'tonal' : 'text'"
            :color="adminActive ? 'service-text' : undefined"
            size="small"
            class="ms-1 flex-shrink-0"
            data-test="arr-admin-menu"
            >{{ t('media.group.more') }}</v-btn
          >
        </template>
        <v-list density="compact" nav min-width="240">
          <template v-for="(group, index) in menu" :key="group.group">
            <v-divider v-if="index > 0" class="my-1" />
            <v-list-subheader>{{ t(group.labelKey) }}</v-list-subheader>
            <v-list-item
              v-for="item in group.pages"
              :key="item.name"
              :to="{ name: item.name, params: { slug } }"
              :prepend-icon="item.icon"
              :title="t(item.labelKey)"
              :active="route.name === item.name"
              color="service-text"
              :data-test="`arr-admin-link-${item.name}`"
            />
          </template>
        </v-list>
      </v-menu>
    </div>
  </div>
</template>

<style scoped>
.arr-nav__info {
  font-size: 0.75rem;
}
.arr-nav {
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.arr-nav__tabs {
  min-width: 0;
  flex: 1 1 auto;
}
</style>
