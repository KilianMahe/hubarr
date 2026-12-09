<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte d'affiche des bibliothèques (design/cinema/DESIGN.md §5) : affiche
// 2:3 au rayon `--hb-radius-poster` (20 px sur PC, 22 px sur mobile), badge
// d'état clair en haut à gauche, action en haut à droite dans un rond de
// 30 px (slot `action`, suivi ; zone tactile de 44 px), badges en bas à
// gauche (slot `badges` : sous-titres, « Vu »), barre de progression en bas.
// Sous l'affiche : titre (Sora 14 px, tronqué) et sous-titre (année, 12 px
// `muted`). En sélection, les affiches non sélectionnées s'estompent, la
// sélection est encadrée d'accent avec une coche. Mur (`compact`) : point
// d'état sur l'affiche, sans légende.
import { msCheck } from '../symbols';
import StatusChip from './StatusChip.vue';
import { OVERLAY_BADGE } from './status';

const props = withDefaults(
  defineProps<{
    title: string;
    subtitle?: string | null;
    image?: string | null;
    status?: { label: string; color: string; title?: string } | null;
    /** Qualité du fichier : plus affichée sur l'affiche, reprise dans l'info-bulle. */
    quality?: string | null;
    progress?: number | null;
    compact?: boolean;
    /** Image carrée (artiste, pochette d'album). */
    square?: boolean;
    selectMode?: boolean;
    selected?: boolean;
  }>(),
  { subtitle: null, image: null, status: null, quality: null, progress: null },
);
const emit = defineEmits<{ open: []; select: [event: MouseEvent | KeyboardEvent] }>();
const tooltip = [props.title, props.subtitle, props.quality].filter(Boolean).join(' · ');
</script>

<template>
  <div
    class="poster-card"
    :class="{
      'poster-card--selected': selected,
      'poster-card--compact': compact,
      'poster-card--square': square,
      'poster-card--dimmed': selectMode && !selected,
    }"
    data-test="poster-card"
  >
    <button
      type="button"
      class="poster-card__hit"
      :aria-pressed="selectMode ? selected : undefined"
      :title="tooltip"
      @click="selectMode ? emit('select', $event) : emit('open')"
    >
      <div class="poster-card__poster">
        <img v-if="image" :src="image" :alt="title" loading="lazy" />
        <div v-else class="poster-card__no-poster text-body-small">{{ title }}</div>
        <span
          v-if="status && compact"
          class="poster-card__dot"
          :class="`bg-${status.color}`"
          role="img"
          :aria-label="status.title ?? status.label"
          :title="status.title ?? status.label"
        />
        <StatusChip
          v-else-if="status"
          overlay
          :label="status.label"
          :color="status.color"
          :title="status.title"
          class="poster-card__status"
        />
        <span v-if="progress !== null" class="poster-card__progress" aria-hidden="true">
          <span :style="{ width: `${Math.max(0, Math.min(100, progress))}%` }" />
        </span>
        <span v-if="selectMode" class="poster-card__check" aria-hidden="true">
          <v-icon v-if="selected" :icon="msCheck" size="16" />
        </span>
      </div>
      <div v-if="!compact" class="poster-card__caption">
        <span class="poster-card__title text-truncate">{{ title }}</span>
        <span v-if="subtitle" class="poster-card__subtitle num">{{ subtitle }}</span>
      </div>
    </button>
    <div v-if="$slots.badges && !selectMode" class="poster-card__badges">
      <slot name="badges" />
    </div>
    <div v-if="$slots.action && !selectMode" class="poster-card__action">
      <slot name="action" />
    </div>
  </div>
</template>

<style scoped>
.poster-card {
  position: relative;
  min-width: 0;
  transition: opacity 0.15s;
}
.poster-card--dimmed {
  opacity: 0.55;
}
.poster-card__hit {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  min-width: 0;
  padding: 0;
  cursor: pointer;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
}
.poster-card__hit:focus-visible {
  outline: var(--hb-focus-ring);
  outline-offset: var(--hb-focus-offset);
  border-radius: var(--hb-radius-poster);
}
.poster-card__poster {
  position: relative;
  aspect-ratio: 2 / 3;
  border-radius: var(--hb-radius-poster);
  overflow: hidden;
  background: rgb(var(--v-theme-surface-alt));
  outline: 2px solid transparent;
  outline-offset: -2px;
  transition: outline-color 0.15s;
}
.poster-card--square .poster-card__poster {
  aspect-ratio: 1;
}
.poster-card--compact .poster-card__poster,
.poster-card--compact .poster-card__hit:focus-visible {
  border-radius: var(--hb-radius-tile);
}
.poster-card--selected .poster-card__poster {
  outline-color: rgb(var(--v-theme-primary));
}
.poster-card__poster img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.poster-card__no-poster {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding: 8px;
  text-align: center;
}
.poster-card__status {
  position: absolute;
  top: 10px;
  left: 10px;
  max-width: calc(100% - 60px);
}
.poster-card__dot {
  position: absolute;
  top: 8px;
  left: 8px;
  width: 10px;
  height: 10px;
  border: 2px solid rgba(0, 0, 0, 0.45);
  border-radius: 50%;
}
/* Progression : barre de 4 px posée en bas de l'affiche, rail `track`,
   remplissage `primary` (design/cinema/DESIGN.md §5). */
.poster-card__progress {
  position: absolute;
  right: 10px;
  bottom: 10px;
  left: 10px;
  height: 4px;
  overflow: hidden;
  border-radius: 2px;
  background: rgb(var(--v-theme-track));
}
.poster-card__progress > span {
  display: block;
  height: 100%;
  border-radius: 2px;
  background: rgb(var(--v-theme-primary));
}
.poster-card__check {
  position: absolute;
  top: 10px;
  right: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: 2px solid rgba(255, 255, 255, 0.75);
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.35);
  color: rgb(var(--v-theme-on-primary));
}
.poster-card--selected .poster-card__check {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary));
}
.poster-card__caption {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.poster-card__title {
  min-width: 0;
  font-family: var(--hb-font-heading);
  font-size: 0.875rem;
  font-weight: 600;
}
.poster-card__subtitle {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
@media (max-width: 599px) {
  .poster-card__title {
    font-size: 0.8125rem;
  }
  .poster-card__status {
    top: 8px;
    left: 8px;
  }
}
.poster-card__badges {
  position: absolute;
  left: 10px;
  /* Bas gauche de l'affiche, au-dessus de la légende (2 lignes). */
  bottom: 62px;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  max-width: calc(100% - 20px);
}
.poster-card--compact .poster-card__badges {
  bottom: 8px;
}
@media (max-width: 599px) {
  .poster-card__badges {
    left: 8px;
    bottom: 58px;
  }
}
/* Action (suivi) : rond de 30 px translucide, zone tactile de 44 px. */
.poster-card__action {
  position: absolute;
  top: 3px;
  right: 3px;
  z-index: 2;
}
.poster-card__action :slotted(.poster-monitor) {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--hb-touch-target);
  height: var(--hb-touch-target);
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  color: v-bind('OVERLAY_BADGE.background');
}
.poster-card__action :slotted(.poster-monitor)::before {
  position: absolute;
  inset: 7px;
  border-radius: 50%;
  background: color-mix(in srgb, v-bind('OVERLAY_BADGE.text') 55%, transparent);
  content: '';
}
.poster-card__action :slotted(.poster-monitor) > .v-icon {
  position: relative;
}
.poster-card__action :slotted(.poster-monitor:focus-visible) {
  outline: var(--hb-focus-ring);
  outline-offset: -4px;
  border-radius: 50%;
}
</style>
