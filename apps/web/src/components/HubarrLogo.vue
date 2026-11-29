<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Logo de Hubarr : un moyeu relié à quatre services, trait sombre sur un carré
// arrondi lavande (même dessin et mêmes couleurs que public/favicon.svg, dans
// les deux variantes du thème : c'est la marque, pas une couleur du thème).
import { APP_NAME } from '@hubarr/shared';

withDefaults(defineProps<{ size?: number; withName?: boolean }>(), { size: 32, withName: true });
</script>

<template>
  <span class="d-inline-flex align-center ga-3">
    <span
      class="hubarr-logo__mark d-inline-flex align-center justify-center"
      :style="{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: `${Math.round(size * 0.3)}px`,
      }"
      aria-hidden="true"
    >
      <svg
        :width="size * 0.6"
        :height="size * 0.6"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.2"
        stroke-linecap="round"
      >
        <circle cx="12" cy="12" r="3" />
        <circle cx="5" cy="5" r="1.6" />
        <circle cx="19" cy="5" r="1.6" />
        <circle cx="5" cy="19" r="1.6" />
        <circle cx="19" cy="19" r="1.6" />
        <path d="M7 7l2.5 2.5M17 7l-2.5 2.5M7 17l2.5-2.5M17 17l-2.5-2.5" />
      </svg>
    </span>
    <span v-if="withName" class="text-title-large font-weight-bold">{{ APP_NAME }}</span>
  </span>
</template>

<style scoped>
.hubarr-logo__mark {
  flex: none;
  background: #8b8cf8;
  color: #0b0c0e;
}
</style>
