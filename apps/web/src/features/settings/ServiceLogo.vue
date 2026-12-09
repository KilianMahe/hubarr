<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Vignette d'un service : initiale sur sa couleur de repère, au rayon 11
// (design/cinema/DESIGN.md §1.7 : repère, pas un fond de carte ; logos
// définitifs à venir, ATTRIBUTION.md).
import { SERVICE_SETTINGS, readableOn, serviceColor, type ServiceId } from '@hubarr/shared';
import { computed } from 'vue';
import { useHubarrTheme } from '../../app/theme/controller';

const props = withDefaults(defineProps<{ service: ServiceId; size?: number }>(), { size: 36 });
const theme = useHubarrTheme();
const color = computed(() => serviceColor(props.service, theme.dark.value));
const text = computed(() => readableOn(color.value));
</script>

<template>
  <v-avatar :size="size" :color="color" class="service-logo font-weight-bold" aria-hidden="true">
    <span :style="{ color: text }">{{ SERVICE_SETTINGS[service].label.charAt(0) }}</span>
  </v-avatar>
</template>

<style scoped>
.service-logo {
  border-radius: 11px;
}
</style>
