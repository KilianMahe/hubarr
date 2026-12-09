<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Sources de l'activité fusionnée qui n'ont pas répondu : les données
// affichées viennent des autres (aucune si toutes sont en panne).
import { SERVICE_SETTINGS, type ActivitySourceState } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { downSources } from './activity-hub';

const props = defineProps<{ states: readonly ActivitySourceState[] | undefined }>();
const { t } = useI18n();
const down = computed(() => downSources(props.states));
const names = computed(() => down.value.map((id) => SERVICE_SETTINGS[id].label).join(', '));
</script>

<template>
  <v-alert
    v-if="down.length > 0"
    type="warning"
    variant="tonal"
    density="compact"
    class="mb-3"
    data-test="activity-sources-down"
    >{{ t('activity.hub.sources_down', { count: down.length, names }) }}</v-alert
  >
</template>
