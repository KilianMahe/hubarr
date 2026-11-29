<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Section « Services externes » (`admin/_services_list.html.twig`) : services
// regroupés par catégorie, recherche, services connectés en premier et ouverts.
import {
  SERVICE_SETTINGS,
  SETTINGS_SERVICE_GROUPS,
  isInstanceType,
  type FlatServiceId,
  type ServiceId,
  type SettingsResponse,
} from '@hubarr/shared';
import { msSearch } from '../../components/symbols';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { useServicesHealth } from '../../app/health';
import InstancesPanel from './InstancesPanel.vue';
import ServiceCard from './ServiceCard.vue';
import { healthStateOf, type HealthState } from './service-status';

const props = defineProps<{ settings: SettingsResponse }>();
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

const groups = computed(() => {
  const needle = (search.value ?? '').trim().toLowerCase();
  return SETTINGS_SERVICE_GROUPS.map((group) => {
    const ids = (group.ids as readonly ServiceId[]).filter(
      (id) =>
        needle === '' ||
        `${SERVICE_SETTINGS[id].label} ${t(subtitleKey(id))}`.toLowerCase().includes(needle),
    );
    // Services connectés d'abord, puis les autres.
    return {
      labelKey: group.labelKey,
      ids: [...ids.filter(isConnected), ...ids.filter((id) => !isConnected(id))],
    };
  }).filter((group) => group.ids.length > 0);
});

const allIds = SETTINGS_SERVICE_GROUPS.flatMap((group) => group.ids as readonly ServiceId[]);
const connectedCount = computed(() => allIds.filter(isConnected).length);

const noneConnected = computed(() =>
  SETTINGS_SERVICE_GROUPS.every((group) => group.ids.every((id) => !isConnected(id))),
);

// Services connectés ouverts au premier affichage, comme l'original ; sur
// mobile, liste compacte repliée, dépliée à la demande (P5b.1 R2).
const opened = ref<string[]>([]);
const { smAndDown } = useDisplay();
watch(
  () => props.settings,
  (settings, previous) => {
    if (previous !== undefined || smAndDown.value) return;
    opened.value = SETTINGS_SERVICE_GROUPS.flatMap(
      (group) => group.ids as readonly ServiceId[],
    ).filter((id) =>
      isInstanceType(id) ? settings.instances[id].length > 0 : settings.services[id].saved,
    );
  },
  { immediate: true },
);

function healthOf(id: ServiceId): HealthState {
  if (health.isError.value) return 'unknown';
  return healthStateOf(health.data.value?.services[id]);
}

function instanceHealth(type: 'radarr' | 'sonarr'): Record<string, HealthState> {
  const rows = health.data.value?.instances[type] ?? [];
  return Object.fromEntries(rows.map((row) => [row.slug, healthStateOf(row.state)]));
}

function instanceLatency(type: 'radarr' | 'sonarr'): Record<string, number | null> {
  const rows = health.data.value?.instances[type] ?? [];
  return Object.fromEntries(rows.map((row) => [row.slug, row.latencyMs ?? null]));
}

const flat = (id: ServiceId) => id as FlatServiceId;
</script>

<template>
  <section id="section-services" data-section="services">
    <div class="services-head">
      <h2 class="services-head__title">{{ t('admin.nav.services') }}</h2>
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
        hide-details
        clearable
        class="services-head__search"
      />
    </div>
    <p v-if="noneConnected" class="text-body-medium text-muted mb-4">
      {{ t('admin.services.none_connected') }}
    </p>

    <div v-for="group in groups" :key="group.labelKey" class="mb-6">
      <div class="services-group">{{ t(group.labelKey) }}</div>
      <v-expansion-panels v-model="opened" multiple variant="accordion" class="services-panels">
        <template v-for="id in group.ids" :key="id">
          <InstancesPanel
            v-if="id === 'radarr' || id === 'sonarr'"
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
          />
        </template>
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
.services-head__title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
}
.services-head__count {
  color: rgb(var(--v-theme-muted));
  font-size: 0.8125rem;
}
.services-head__search {
  flex: 0 1 280px;
  margin-inline-start: auto;
}
@media (max-width: 599px) {
  .services-head__search {
    flex-basis: 100%;
  }
}
.services-group {
  margin-bottom: 8px;
  color: rgb(var(--v-theme-faint));
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.services-panels {
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 16px;
}
</style>
