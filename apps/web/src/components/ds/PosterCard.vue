<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte d'affiche (grilles et murs, design/refonte/DESIGN.md §4 et §5) :
// affiche 2:3 sans badge d'état ni de qualité ; sous l'affiche, le titre puis
// le point d'état et son libellé, et l'année (mono). Sur mobile, le point
// précède le titre et la ligne d'état disparaît. Barre de progression accent
// en bas de l'affiche ; action en haut à droite (slot `action`, suivi),
// badges en bas à gauche (slot `badges` : sous-titres, « Vu »). En sélection,
// les affiches non sélectionnées s'estompent, la sélection est encadrée
// d'accent avec une coche. Mur (`compact`) : point d'état sur l'affiche.
import { msCheck } from '../symbols';
import StatusDot from './StatusDot.vue';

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
        <span v-if="progress !== null" class="poster-card__progress" aria-hidden="true">
          <span :style="{ width: `${Math.max(0, Math.min(100, progress))}%` }" />
        </span>
        <span v-if="selectMode" class="poster-card__check" aria-hidden="true">
          <v-icon v-if="selected" :icon="msCheck" size="16" />
        </span>
      </div>
      <div v-if="!compact" class="poster-card__caption">
        <div class="poster-card__title">
          <span
            v-if="status"
            class="poster-card__title-dot"
            :class="`bg-${status.color}`"
            aria-hidden="true"
          />
          <span class="text-truncate">{{ title }}</span>
        </div>
        <div class="poster-card__meta">
          <StatusDot
            v-if="status"
            :label="status.label"
            :color="status.color"
            :title="status.title"
            class="poster-card__status"
            data-test="status-chip"
          />
          <span v-if="subtitle" class="poster-card__year mono">{{ subtitle }}</span>
        </div>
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
  gap: 8px;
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
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
  border-radius: 12px;
}
.poster-card__poster {
  position: relative;
  aspect-ratio: 2 / 3;
  border-radius: 12px;
  overflow: hidden;
  background: rgb(var(--v-theme-surface-alt));
  outline: 2px solid transparent;
  outline-offset: -2px;
  transition: outline-color 0.15s;
}
.poster-card--square .poster-card__poster {
  aspect-ratio: 1;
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
.poster-card__dot {
  position: absolute;
  top: 8px;
  left: 8px;
  width: 10px;
  height: 10px;
  border: 2px solid rgba(0, 0, 0, 0.45);
  border-radius: 50%;
}
/* Progression : barre accent de 4 px posée en bas de l'affiche. */
.poster-card__progress {
  position: absolute;
  right: 8px;
  bottom: 8px;
  left: 8px;
  height: 4px;
  overflow: hidden;
  border-radius: 2px;
  background: rgba(0, 0, 0, 0.55);
}
.poster-card__progress > span {
  display: block;
  height: 100%;
  border-radius: 2px;
  background: rgb(var(--v-theme-primary));
}
.poster-card__check {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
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
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 0.875rem;
  font-weight: 500;
}
.poster-card__title-dot {
  display: none;
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
}
.poster-card__meta {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
.poster-card__status {
  flex: 1 1 auto;
  min-width: 0;
}
.poster-card__year {
  /* Une année ne rétrécit jamais ; un texte plus long se tronque au lieu de déborder. */
  flex: 0 1 auto;
  min-width: 0;
  margin-left: auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.6875rem;
}
/* Mobile (grille de 3 colonnes) : point devant le titre, sans ligne d'état. */
@media (max-width: 599px) {
  .poster-card__title {
    font-size: 0.8125rem;
  }
  .poster-card__title-dot {
    display: inline-block;
  }
  .poster-card__meta {
    display: none;
  }
}
.poster-card__badges {
  position: absolute;
  left: 6px;
  /* Bas gauche de l'affiche, au-dessus de la légende (2 lignes). */
  bottom: 56px;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  max-width: calc(100% - 12px);
}
.poster-card--compact .poster-card__badges {
  bottom: 8px;
}
@media (max-width: 599px) {
  .poster-card__badges {
    bottom: 34px;
  }
}
.poster-card__action {
  position: absolute;
  top: 2px;
  right: 2px;
  z-index: 2;
}
/* Bouton posé sur l'affiche (suivi) : lisible sur une image claire. */
.poster-card__action :slotted(.poster-monitor) {
  display: inline-flex;
  padding: 4px;
  border: 0;
  border-radius: 6px;
  background: none;
  cursor: pointer;
  color: #fff;
  filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.7));
}
</style>
