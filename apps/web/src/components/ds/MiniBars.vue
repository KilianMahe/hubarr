<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Histogramme minimal des cartes de l'accueil (design/cinema/DESIGN.md §4) :
// une barre par valeur, hauteur proportionnelle au maximum, alignées en bas.
// `tone="ramp"` (Débit) : barres `bar`, l'avant-dernière `bar-2`, la plus
// récente `primary` ; `tone="primary"` (Lectures par jour) : toutes `primary`.
// Étiquettes facultatives sous les barres ; le détail des valeurs est donné
// aux lecteurs d'écran par `label` (image nommée), les barres étant décoratives.
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    values: readonly number[];
    /** Nom accessible de l'histogramme (valeurs comprises). */
    label: string;
    labels?: readonly string[] | undefined;
    tone?: 'ramp' | 'primary';
    /** Rayon des barres (px). */
    radius?: number;
    /** Écart entre les barres (px). */
    gap?: number;
  }>(),
  { labels: undefined, tone: 'ramp', radius: 2, gap: 3 },
);

const bars = computed(() => {
  const max = Math.max(0, ...props.values);
  const last = props.values.length - 1;
  return props.values.map((value, i) => ({
    // Une barre nulle reste visible (trait de 4 %).
    height: max === 0 ? 4 : Math.max(4, (value / max) * 100),
    color: props.tone === 'primary' || i === last ? 'primary' : i === last - 1 ? 'bar-2' : 'bar',
  }));
});
</script>

<template>
  <div class="mini-bars" role="img" :aria-label="label" data-test="mini-bars">
    <div class="mini-bars__plot" :style="{ gap: `${gap}px` }">
      <span
        v-for="(bar, i) in bars"
        :key="i"
        class="mini-bars__bar"
        :class="`mini-bars__bar--${bar.color}`"
        :style="{ height: `${bar.height}%`, borderRadius: `${radius}px` }"
      />
    </div>
    <div v-if="labels" class="mini-bars__labels" :style="{ gap: `${gap}px` }" aria-hidden="true">
      <span v-for="(text, i) in labels" :key="i">{{ text }}</span>
    </div>
  </div>
</template>

<style scoped>
.mini-bars {
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.mini-bars__plot {
  display: flex;
  flex: 1 1 auto;
  align-items: flex-end;
  min-height: 0;
}
.mini-bars__bar {
  flex: 1 1 0;
  min-width: 0;
}
.mini-bars__bar--bar {
  background: rgb(var(--v-theme-bar));
}
.mini-bars__bar--bar-2 {
  background: rgb(var(--v-theme-bar-2));
}
.mini-bars__bar--primary {
  background: rgb(var(--v-theme-primary));
}
.mini-bars__labels {
  display: flex;
  margin-top: 6px;
}
.mini-bars__labels > span {
  flex: 1 1 0;
  min-width: 0;
  color: rgb(var(--v-theme-muted));
  font-size: 11px;
  text-align: center;
}
</style>
