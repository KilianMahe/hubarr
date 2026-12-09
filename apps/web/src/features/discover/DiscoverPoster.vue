<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Affiche des pages Découvrir (design/cinema/DESIGN.md §4 Découvrir et §4 bis :
// `PC-Decouvrir`, `B2-Decouvrir` ; base de `MediaCard`, des collections et de
// la watchlist) : affiche 2:3 au rayon 16 dans un bouton qui ouvre l'élément,
// cadre `surface` bordé sans image (icône), badges et actions posés sur
// l'affiche (slot `overlay` : badge d'état en bas à gauche avec la classe
// `discover-poster__badge`, en haut à gauche avec `--top` ; actions
// positionnées par le parent) ; sous l'affiche, le
// titre (14 px 700, tronqué) et la méta (12 px `muted`, chiffres tabulaires),
// puis le reste (slot par défaut : note personnelle, actions).
import { msMovie } from '../../components/symbols';

withDefaults(
  defineProps<{
    title: string;
    image?: string | null | undefined;
    /** Icône sans affiche (film par défaut). */
    icon?: string | undefined;
    meta?: string | null | undefined;
    /** Description accessible et info-bulle de l'affiche (recommandation). */
    reason?: string | null | undefined;
    width?: number | string | undefined;
    /** Attribut `data-test` du bouton d'ouverture. */
    openTest?: string | undefined;
  }>(),
  {
    image: null,
    icon: undefined,
    meta: null,
    reason: null,
    width: undefined,
    openTest: 'media-card-open',
  },
);
const emit = defineEmits<{ open: [] }>();
</script>

<template>
  <div class="discover-poster" :style="width ? { width: `${width}px`, flex: 'none' } : undefined">
    <div class="discover-poster__poster">
      <button
        type="button"
        class="discover-poster__open"
        :aria-label="title"
        :aria-description="reason ?? undefined"
        :data-test="openTest"
        @click="emit('open')"
      >
        <v-tooltip v-if="reason" activator="parent" location="bottom" :text="reason" />
        <v-img :src="image ?? ''" :aspect-ratio="2 / 3" cover>
          <template #placeholder>
            <div class="d-flex align-center justify-center fill-height">
              <v-icon :icon="icon ?? msMovie" size="32" />
            </div>
          </template>
          <template #error>
            <div class="d-flex align-center justify-center fill-height">
              <v-icon :icon="icon ?? msMovie" size="32" />
            </div>
          </template>
        </v-img>
      </button>
      <slot name="overlay" />
    </div>
    <div class="discover-poster__title text-truncate" :title="title">{{ title }}</div>
    <div v-if="meta" class="discover-poster__meta num">{{ meta }}</div>
    <slot />
  </div>
</template>

<style scoped>
.discover-poster {
  min-width: 0;
}
.discover-poster__poster {
  position: relative;
  overflow: hidden;
  border-radius: 16px;
  /* Sans image : cadre `surface` bordé, visible sur le fond des deux thèmes. */
  background: rgb(var(--v-theme-surface));
  box-shadow: inset 0 0 0 1px rgba(var(--v-border-color), var(--v-border-opacity));
}
.discover-poster__open {
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}
.discover-poster__open:focus-visible {
  outline: var(--hb-focus-ring);
  outline-offset: -2px;
  border-radius: 16px;
}
:slotted(.discover-poster__badge) {
  position: absolute;
  bottom: 8px;
  left: 8px;
  max-width: calc(100% - 16px);
  pointer-events: none;
}
:slotted(.discover-poster__badge--top) {
  top: 8px;
  bottom: auto;
}
@media (max-width: 959px) {
  :slotted(.discover-poster__badge) {
    bottom: 6px;
    left: 6px;
    max-width: calc(100% - 12px);
  }
  :slotted(.discover-poster__badge--top) {
    top: 6px;
    bottom: auto;
  }
}
.discover-poster__title {
  margin-top: 10px;
  font-size: 0.875rem;
  font-weight: 700;
}
.discover-poster__meta {
  margin-top: 2px;
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
</style>
