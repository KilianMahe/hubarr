<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Sélecteur des services d'une famille, sur le modèle d'`InstanceSwitcher`
// (Radarr, Sonarr) : Livres (Chaptarr, BookOrbit, Audiobookshelf et Audible,
// #508, #532, #618) et Demandes (Seerr et BookOrbit, #509). Sur grand écran, bouton « ● Nom ▾ » et menu des
// services ; sur mobile, contrôle segmenté pleine largeur. Rien quand un seul
// service est affiché. Changer de service ouvre sa page de la famille (les
// services n'ont pas les mêmes pages).
import type { ServiceId } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import {
  REQUEST_ROUTES,
  serviceLabel,
  shownBookServices,
  shownRequestServices,
} from '../app/services';
import { useSessionStore } from '../app/stores/session';
import SegmentedControl from './ds/SegmentedControl.vue';
import ServiceDot from './ds/ServiceDot.vue';
import { msCheck, msKeyboardArrowDown } from './symbols';

type Family = 'books' | 'requests';

const props = defineProps<{ family: Family; current: ServiceId }>();
const { t } = useI18n();
const router = useRouter();
const session = useSessionStore();
const { smAndDown } = useDisplay();

/** Services affichés de la famille, et page ouverte pour chacun. */
const FAMILIES: Record<
  Family,
  { shown: () => ServiceId[]; route: (id: ServiceId) => string; labelKey: string }
> = {
  books: {
    shown: () => shownBookServices(session.services),
    route: (id) => id,
    labelKey: 'books.switcher.label',
  },
  requests: {
    shown: () => shownRequestServices(session.services),
    route: (id) => (id === 'bookorbit' ? REQUEST_ROUTES.bookorbit : REQUEST_ROUTES.seerr),
    labelKey: 'requests.switcher.label',
  },
};

const config = computed(() => FAMILIES[props.family]);
const sources = computed(() => config.value.shown().map((id) => ({ id, name: serviceLabel(id) })));
const label = computed(() => t(config.value.labelKey));
const targetOf = (id: ServiceId) => ({ name: config.value.route(id) });
function go(id: ServiceId): void {
  if (id !== props.current) void router.push(targetOf(id));
}
</script>

<template>
  <template v-if="sources.length > 1">
    <SegmentedControl
      v-if="smAndDown"
      :model-value="current"
      :options="
        sources.map((row) => ({
          value: row.id,
          label: row.name,
          dataTest: `${family}-source-${row.id}`,
        }))
      "
      :aria-label="label"
      block
      class="family-switcher__segmented"
      :data-test="`${family}-switcher`"
      @update:model-value="go"
    />
    <v-menu v-else location="bottom start">
      <template #activator="{ props: activator }">
        <button
          v-bind="activator"
          type="button"
          class="family-switcher"
          :aria-label="label"
          :data-test="`${family}-switcher`"
        >
          <ServiceDot :service="current" />
          <span>{{ serviceLabel(current) }}</span>
          <v-icon :icon="msKeyboardArrowDown" size="16" />
        </button>
      </template>
      <v-list density="compact" nav :aria-label="label">
        <v-list-item
          v-for="row in sources"
          :key="row.id"
          :to="targetOf(row.id)"
          :active="row.id === current"
          color="primary"
          :data-test="`${family}-source-${row.id}`"
        >
          <template #prepend>
            <ServiceDot :service="row.id" class="me-3" />
          </template>
          <v-list-item-title>{{ row.name }}</v-list-item-title>
          <template v-if="row.id === current" #append>
            <v-icon :icon="msCheck" size="18" />
          </template>
        </v-list-item>
      </v-list>
    </v-menu>
  </template>
</template>

<style scoped>
/* Même gabarit que le sélecteur d'instance (`InstanceSwitcher`). */
.family-switcher {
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
.family-switcher:hover {
  background: rgb(var(--v-theme-surface-alt));
}
.family-switcher:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
.family-switcher__segmented {
  margin-bottom: 4px;
}
/* Segments à la largeur de leur nom (« Audiobookshelf » est long) : quatre
   services tiennent en 390 px ; au-delà, le contrôle défile. */
.family-switcher__segmented :deep(.segmented__item) {
  flex: 1 1 auto;
  padding: 0 10px;
}
</style>
