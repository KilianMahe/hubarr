<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Section « Services externes » (design/cinema/DESIGN.md §4 Paramètres,
// `PC-Parametres-Services`, `B2-Parametres-Services`) : en-tête (titre en
// Sora, « N connectés sur 20 », recherche), familles en micro-libellés, une
// carte par famille dont chaque service est une ligne repliable (chevron) ;
// services connectés en premier, ouverts sur PC, repliés sur mobile. La carte
// « Livres audio » (#510), qui n'est pas un service, suit celle d'Audible.
import {
  isInstanceType,
  SERVICE_SETTINGS,
  SETTINGS_SERVICE_GROUPS,
  type FlatServiceId,
  type InstanceType,
  type ServiceId,
  type SettingsResponse,
} from '@hubarr/shared';
import { msSearch } from '../../components/symbols';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { useServicesHealth } from '../../app/health';
import AudiobooksPanel from './AudiobooksPanel.vue';
import InstancesPanel from './InstancesPanel.vue';
import ServiceCard from './ServiceCard.vue';
import { healthStateOf, type HealthState } from './service-status';

const props = defineProps<{
  settings: SettingsResponse;
  /** Dans l'assistant de premier démarrage : la carte porte déjà le titre. */
  embedded?: boolean;
}>();
const { t } = useI18n();
const health = useServicesHealth();
const search = ref<string | null>('');

function isConnected(id: ServiceId): boolean {
  return isInstanceType(id)
    ? props.settings.instances[id].length > 0
    : props.settings.services[id].saved;
}

const subtitleKey = (id: ServiceId) =>
  `admin.services.subtitle.${id === 'seerr' ? 'jellyseerr' : id}`;

const needle = computed(() => (search.value ?? '').trim().toLowerCase());
/** Carte « Livres audio » montrée par la recherche. */
const audiobooksShown = computed(
  () =>
    needle.value === '' ||
    `${t('admin.audiobooks.title')} ${t('admin.audiobooks.subtitle')}`
      .toLowerCase()
      .includes(needle.value),
);

const groups = computed(() => {
  return SETTINGS_SERVICE_GROUPS.map((group) => {
    const ids = (group.ids as readonly ServiceId[]).filter(
      (id) =>
        needle.value === '' ||
        `${SERVICE_SETTINGS[id].label} ${t(subtitleKey(id))}`.toLowerCase().includes(needle.value),
    );
    // Services connectés d'abord, puis les autres.
    return {
      labelKey: group.labelKey,
      ids: [...ids.filter(isConnected), ...ids.filter((id) => !isConnected(id))],
      audiobooks: (group.ids as readonly ServiceId[]).includes('audible') && audiobooksShown.value,
    };
  }).filter((group) => group.ids.length > 0 || group.audiobooks);
});

const allIds = SETTINGS_SERVICE_GROUPS.flatMap((group) => group.ids as readonly ServiceId[]);
const connectedCount = computed(() => allIds.filter(isConnected).length);

const noneConnected = computed(() =>
  SETTINGS_SERVICE_GROUPS.every((group) => group.ids.every((id) => !isConnected(id))),
);

// Services connectés ouverts au premier affichage, comme l'original ; sur
// mobile, liste compacte repliée, dépliée à la demande (P5b.1 R2).
const opened = ref<string[]>([]);
const { smAndDown, mdAndUp } = useDisplay();
watch(
  () => props.settings,
  (settings, previous) => {
    if (previous !== undefined || smAndDown.value) return;
    opened.value = SETTINGS_SERVICE_GROUPS.flatMap(
      (group) => group.ids as readonly ServiceId[],
    ).filter((id) =>
      isInstanceType(id) ? settings.instances[id].length > 0 : settings.services[id].saved,
    );
    if (settings.audiobooks.enabled) opened.value.push('audiobooks');
  },
  { immediate: true },
);

function healthOf(id: ServiceId): HealthState {
  if (health.isError.value) return 'unknown';
  return healthStateOf(health.data.value?.services[id]);
}

function instanceHealth(type: InstanceType): Record<string, HealthState> {
  const rows = health.data.value?.instances[type] ?? [];
  return Object.fromEntries(rows.map((row) => [row.slug, healthStateOf(row.state)]));
}

function instanceLatency(type: InstanceType): Record<string, number | null> {
  const rows = health.data.value?.instances[type] ?? [];
  return Object.fromEntries(rows.map((row) => [row.slug, row.latencyMs ?? null]));
}

const flat = (id: ServiceId) => id as FlatServiceId;
</script>

<template>
  <section id="section-services" data-section="services">
    <div class="services-head">
      <!-- Mobile : le titre de la page est déjà le nom de la section. -->
      <h2 v-if="mdAndUp && !embedded" class="services-head__title">
        {{ t('admin.nav.services') }}
      </h2>
      <span class="services-head__count" data-test="services-count">{{
        t('admin.services.connected_count', { connected: connectedCount, total: allIds.length })
      }}</span>
      <v-filter-field
        v-model="search"
        :prepend-inner-icon="msSearch"
        :placeholder="t('admin.services.search_placeholder')"
        :aria-label="t('admin.services.search_placeholder')"
        density="compact"
        variant="outlined"
        rounded="pill"
        hide-details
        clearable
        class="services-head__search"
        data-test="services-search"
      />
    </div>
    <p v-if="noneConnected" class="text-body-medium text-muted mb-4">
      {{ t('admin.services.none_connected') }}
    </p>

    <div v-for="group in groups" :key="group.labelKey" class="services-family">
      <h3 class="hb-micro-label services-group">{{ t(group.labelKey) }}</h3>
      <v-expansion-panels v-model="opened" multiple variant="accordion" class="services-panels">
        <template v-for="id in group.ids" :key="id">
          <InstancesPanel
            v-if="isInstanceType(id)"
            :type="id"
            :instances="settings.instances[id]"
            :health="instanceHealth(id)"
            :latency="instanceLatency(id)"
          />
          <ServiceCard
            v-else
            :id="flat(id)"
            :state="settings.services[flat(id)]"
            :sidebar-visible="settings.sidebar[id] ?? true"
            :health="healthOf(id)"
            :latency="health.data.value?.latency?.[id]"
            :audible="id === 'audible' ? settings.audible : undefined"
          />
          <AudiobooksPanel
            v-if="id === 'audible' && group.audiobooks"
            :settings="settings.audiobooks"
            :open="opened.includes('audiobooks')"
          />
        </template>
        <!-- Audible écarté par la recherche : la carte « Livres audio » seule. -->
        <AudiobooksPanel
          v-if="group.audiobooks && !group.ids.includes('audible')"
          :settings="settings.audiobooks"
          :open="opened.includes('audiobooks')"
        />
      </v-expansion-panels>
    </div>
    <p v-if="groups.length === 0" class="text-body-medium text-muted">
      {{ t('admin.services.no_match') }}
    </p>
  </section>
</template>

<style scoped>
.services-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin-bottom: 20px;
}
/* Sora 24 sur PC, 18 sur mobile. */
.services-head__title {
  margin: 0;
  font-family: var(--hb-font-heading);
  font-size: 18px;
  font-weight: 700;
}
.services-head__count {
  color: rgb(var(--v-theme-muted));
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.services-head__search {
  flex: 1 1 100%;
}
@media (min-width: 960px) {
  .services-head__title {
    font-size: 24px;
  }
  .services-head__search {
    flex: 0 1 300px;
    margin-inline-start: auto;
  }
}
@media (max-width: 959px) {
  .services-head__count {
    margin-inline-start: auto;
  }
}
.services-family + .services-family {
  margin-top: 24px;
}
.services-group {
  margin: 0 0 8px 4px;
}
/* Une carte par famille, sans padding : rayon 24, services séparés par `line`. */
.services-panels {
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-card);
  background: rgb(var(--v-theme-surface));
}
.services-panels :deep(> .v-expansion-panel) {
  border-radius: 0 !important;
  background: transparent;
}
.services-panels :deep(> .v-expansion-panel:not(:first-child)) {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.services-panels :deep(> .v-expansion-panel::after) {
  display: none;
}
.services-panels :deep(.v-expansion-panel-title) {
  min-height: 66px;
  padding: 14px 20px;
}
.services-panels :deep(.v-expansion-panel-title__overlay) {
  opacity: 0;
}
.services-panels :deep(.v-expansion-panel-title:hover) {
  background: rgb(var(--v-theme-surface-alt));
}
.services-panels :deep(.v-expansion-panel-text__wrapper) {
  padding: 0 20px 16px;
}
@media (max-width: 959px) {
  .services-panels :deep(.v-expansion-panel-title) {
    padding: 14px 16px;
  }
  .services-panels :deep(.v-expansion-panel-text__wrapper) {
    padding: 0 16px 16px;
  }
}
</style>
