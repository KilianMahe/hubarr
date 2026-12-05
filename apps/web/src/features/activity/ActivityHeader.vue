<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// En-tête des pages d'activité (refonte « Salle de contrôle », DESIGN.md §4
// Activité) : « Activité », « Lectures en cours et statistiques », sélecteur
// de source à droite (sous le titre sur mobile). Avec une seule source, son
// nom passe dans le sous-titre. Sources : Tautulli, Tracearr, Emby (plan
// des écarts D2), Jellyfin (lot 28) et Plex (lot 6).
import {
  ACTIVITY_SERVICES,
  SERVICE_SETTINGS,
  serviceColor,
  type ActivityServiceId,
} from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { isConfigured, isVisibleInSidebar } from '../../app/services';
import { useSessionStore } from '../../app/stores/session';
import { useHubarrTheme } from '../../app/theme/controller';
import PageHeader from '../../components/ds/PageHeader.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';

const props = defineProps<{ current: ActivityServiceId }>();
const { t } = useI18n();
const router = useRouter();
const { smAndDown } = useDisplay();
const session = useSessionStore();
const theme = useHubarrTheme();

const options = computed(() =>
  ACTIVITY_SERVICES.filter(
    (id) =>
      id === props.current ||
      (isConfigured(session.services, id) && isVisibleInSidebar(session.services, id)),
  ).map((id) => ({
    value: id,
    label: SERVICE_SETTINGS[id].label,
    dot: serviceColor(id, theme.dark.value),
    dataTest: `activity-source-${id}`,
  })),
);
const subtitle = computed(() =>
  options.value.length > 1
    ? t('activity.subtitle')
    : `${SERVICE_SETTINGS[props.current].label} · ${t('activity.subtitle')}`,
);
function go(id: ActivityServiceId): void {
  if (id !== props.current) void router.push({ name: id });
}
</script>

<template>
  <PageHeader :title="t('activity.title')" :subtitle="subtitle">
    <template v-if="options.length > 1 && !smAndDown" #default>
      <SegmentedControl
        :model-value="current"
        :options="options"
        :aria-label="t('activity.source')"
        data-test="activity-source"
        @update:model-value="go"
      />
    </template>
    <template v-if="options.length > 1 && smAndDown" #below>
      <SegmentedControl
        :model-value="current"
        :options="options"
        :aria-label="t('activity.source')"
        block
        data-test="activity-source"
        @update:model-value="go"
      />
    </template>
  </PageHeader>
</template>
