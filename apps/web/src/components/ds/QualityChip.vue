<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Puce de qualité (« Bluray-1080p », « WEBDL-2160p »…) : jamais tronquée au
// milieu ; coupée à droite avec le nom complet en infobulle. Badge neutre
// (design/cinema/DESIGN.md §5) ; `overlay` : badge clair sur une affiche.
import { OVERLAY_BADGE } from './status';

defineProps<{ quality: string; overlay?: boolean }>();
</script>

<template>
  <span
    class="quality-chip"
    :class="{ 'quality-chip--overlay': overlay }"
    :title="quality"
    data-test="quality-chip"
    >{{ quality }}</span
  >
</template>

<style scoped>
.quality-chip {
  display: inline-block;
  flex-shrink: 1;
  max-width: 100%;
  height: var(--hb-badge-height);
  padding: 0 10px;
  border-radius: var(--hb-radius-badge);
  background: rgb(var(--v-theme-neutral-soft));
  color: rgb(var(--v-theme-neutral));
  font-size: 0.75rem;
  font-weight: 700;
  line-height: var(--hb-badge-height);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.quality-chip--overlay {
  background: color-mix(in srgb, v-bind('OVERLAY_BADGE.background') 95%, transparent);
  color: v-bind('OVERLAY_BADGE.text');
  font-size: 11px;
}
</style>
