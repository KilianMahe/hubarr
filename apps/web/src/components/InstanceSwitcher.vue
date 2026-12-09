<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Sélecteur d'instance Radarr, Sonarr ou Lidarr (design/cinema/DESIGN.md §5) : sur grand écran, bouton « ● Nom · N instances ▾ » et
// menu des instances de la même famille ; sur mobile, contrôle segmenté
// pleine largeur (3 instances au plus) ou liste déroulante au-delà. Changer
// d'instance garde la page affichée (bibliothèque, file d'attente…).
import { SERVICE_SETTINGS, instanceColor, type InstanceType } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { useSessionStore } from '../app/stores/session';
import { useHubarrTheme } from '../app/theme/controller';
import SegmentedControl from './ds/SegmentedControl.vue';
import ServiceDot from './ds/ServiceDot.vue';
import { msCheck, msKeyboardArrowDown } from './symbols';
import { instancesOf } from '../app/services';

const props = defineProps<{ service: InstanceType }>();
const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const session = useSessionStore();
const theme = useHubarrTheme();
const { smAndDown } = useDisplay();

const instances = computed(() =>
  instancesOf(session.services, props.service)
    .filter((row) => row.enabled)
    .map((row, index) => ({
      ...row,
      color: instanceColor(props.service, index, theme.dark.value, row.color),
    })),
);
const slug = computed(() => String(route.params.slug ?? ''));
const current = computed(() => instances.value.find((row) => row.slug === slug.value) ?? null);
const label = computed(() =>
  t('media.instance_switcher.label', { service: SERVICE_SETTINGS[props.service].label }),
);
const targetOf = (target: string) => ({
  name: route.name ?? undefined,
  params: { ...route.params, slug: target },
  query: route.query,
});
function go(target: string): void {
  if (target !== slug.value) void router.push(targetOf(target));
}
</script>

<template>
  <template v-if="instances.length > 1">
    <!-- Mobile : contrôle segmenté (≤ 3 instances), sinon liste déroulante. -->
    <template v-if="smAndDown">
      <SegmentedControl
        v-if="instances.length <= 3"
        :model-value="slug"
        :options="instances.map((row) => ({ value: row.slug, label: row.name }))"
        :aria-label="label"
        block
        class="instance-switcher__segmented"
        data-test="instance-switcher"
        @update:model-value="go"
      />
      <v-select
        v-else
        :model-value="slug"
        :items="instances.map((row) => ({ value: row.slug, title: row.name }))"
        :aria-label="label"
        hide-details
        data-test="instance-switcher"
        @update:model-value="(value: string) => go(value)"
      />
    </template>
    <v-menu v-else location="bottom start">
      <template #activator="{ props: activator }">
        <button
          v-bind="activator"
          type="button"
          class="instance-switcher"
          :aria-label="label"
          data-test="instance-switcher"
        >
          <ServiceDot :color="current?.color" :service="service" />
          <span class="instance-switcher__name">{{ current?.name ?? slug }}</span>
          <span class="instance-switcher__count">{{
            t('media.instance_switcher.count', { count: instances.length })
          }}</span>
          <v-icon :icon="msKeyboardArrowDown" size="16" />
        </button>
      </template>
      <v-list density="compact" nav :aria-label="label">
        <v-list-item
          v-for="row in instances"
          :key="row.slug"
          :to="targetOf(row.slug)"
          :active="row.slug === slug"
          color="primary"
          :data-test="`instance-option-${row.slug}`"
        >
          <template #prepend>
            <ServiceDot :color="row.color" class="me-3" />
          </template>
          <v-list-item-title>{{ row.name }}</v-list-item-title>
          <template v-if="row.slug === slug" #append>
            <v-icon :icon="msCheck" size="18" />
          </template>
        </v-list-item>
      </v-list>
    </v-menu>
  </template>
</template>

<style scoped>
.instance-switcher {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 30px;
  padding: 0 8px 0 10px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 8px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font: inherit;
  font-size: 0.8125rem;
  cursor: pointer;
}
.instance-switcher:hover {
  background: rgb(var(--v-theme-surface-alt));
}
.instance-switcher:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
.instance-switcher__count {
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
.instance-switcher__segmented {
  margin-bottom: 4px;
}
</style>
