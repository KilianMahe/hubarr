<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Repère de couleur d'une instance, d'un client ou d'un service
// (design/refonte/DESIGN.md §1.2 et §5) : carré de 8 px, rayon 2 px, posé
// devant un nom. Décoratif (le nom porte l'information), jamais un fond.
// `color` (couleur CSS) l'emporte sur la couleur de repère de `service`.
import { serviceColor, type ServiceId } from '@hubarr/shared';
import { computed } from 'vue';
import { useHubarrTheme } from '../../app/theme/controller';

const props = withDefaults(
  defineProps<{ service?: ServiceId | undefined; color?: string | undefined; size?: number }>(),
  { service: undefined, color: undefined, size: 8 },
);
const theme = useHubarrTheme();
const fill = computed(
  () =>
    props.color ??
    (props.service ? serviceColor(props.service, theme.dark.value) : 'rgb(var(--v-theme-neutral))'),
);
</script>

<template>
  <span
    class="service-dot"
    :style="{ '--dot-color': fill, '--dot-size': `${size}px` }"
    aria-hidden="true"
    data-test="service-dot"
  />
</template>

<style scoped>
.service-dot {
  display: inline-block;
  flex: none;
  width: var(--dot-size);
  height: var(--dot-size);
  border-radius: calc(var(--dot-size) / 4);
  background: var(--dot-color);
}
</style>
