<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Badge d'état commun (téléchargé, manquant, en file, en pause, erreur…,
// design/cinema/DESIGN.md §5) : pilule de 24 px, point (ou icône) et libellé,
// jamais la couleur seule ; tons ok, warn, danger, info et neutre sur leur
// fond teinté. `overlay` : badge clair posé sur une affiche, point aux
// couleurs de la variante claire ; `size="small"` (cartes TMDB mobiles) :
// 22 px, 10 px, point de 6 px ; `tinted` (avec `overlay`) : fond et texte
// teintés du ton, en couleurs de la variante claire (affiches TMDB).
import { computed } from 'vue';
import { OVERLAY_BADGE, badgeTone } from './status';

const props = defineProps<{
  label: string;
  color?: string | undefined;
  icon?: string | undefined;
  title?: string | undefined;
  overlay?: boolean;
  size?: 'x-small' | 'small' | undefined;
  tinted?: boolean;
}>();
const tone = computed(() => badgeTone(props.color));
const style = computed(() =>
  props.overlay
    ? {
        '--badge-bg': props.tinted
          ? OVERLAY_BADGE.tints[tone.value].background
          : OVERLAY_BADGE.background,
        '--badge-fg': props.tinted ? OVERLAY_BADGE.tints[tone.value].text : OVERLAY_BADGE.text,
        '--badge-dot': OVERLAY_BADGE.dots[tone.value],
      }
    : undefined,
);
</script>

<template>
  <span
    class="status-chip"
    :class="[
      `status-chip--${tone}`,
      { 'status-chip--overlay': overlay, 'status-chip--small': size === 'small' },
    ]"
    :style="style"
    :title="title"
    :data-tone="tone"
    data-test="status-chip"
  >
    <v-icon v-if="icon" :icon="icon" size="14" class="status-chip__icon" />
    <span v-else class="status-chip__dot" aria-hidden="true" />
    <span class="status-chip__label">{{ label }}</span>
  </span>
</template>

<style scoped>
.status-chip {
  --badge-bg: rgb(var(--v-theme-neutral-soft));
  --badge-fg: rgb(var(--v-theme-neutral));
  --badge-dot: currentColor;
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  height: var(--hb-badge-height);
  padding: 0 10px;
  border-radius: var(--hb-radius-badge);
  background: var(--badge-bg);
  color: var(--badge-fg);
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
}
.status-chip--success {
  --badge-bg: rgb(var(--v-theme-success-soft));
  --badge-fg: rgb(var(--v-theme-success));
}
.status-chip--warning {
  --badge-bg: rgb(var(--v-theme-warning-soft));
  --badge-fg: rgb(var(--v-theme-warning));
}
.status-chip--error {
  --badge-bg: rgb(var(--v-theme-error-soft));
  --badge-fg: rgb(var(--v-theme-error));
}
.status-chip--info {
  --badge-bg: rgb(var(--v-theme-info-soft));
  --badge-fg: rgb(var(--v-theme-info));
}
/* Sur une affiche : badge clair légèrement translucide, 11 px. */
.status-chip--overlay {
  background: color-mix(in srgb, var(--badge-bg) 95%, transparent);
  font-size: 11px;
}
.status-chip--small {
  gap: 5px;
  height: 22px;
  padding: 0 8px;
  font-size: 10px;
}
.status-chip__dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--badge-dot);
}
.status-chip--small .status-chip__dot {
  width: 6px;
  height: 6px;
}
.status-chip__icon {
  flex: none;
  color: var(--badge-dot);
}
.status-chip__label {
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
