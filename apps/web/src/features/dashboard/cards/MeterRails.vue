<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Rails de 6 px d'une case compacte de l'accueil (design/cinema/DESIGN.md §4) :
// libellé court, mesure en barre, valeur. Widgets TrueNAS et Carte graphique.
import type { MeterRail } from './meter-rails';

defineProps<{ rails: MeterRail[]; testPrefix: string }>();
</script>

<template>
  <ul class="meter-rails">
    <li
      v-for="rail in rails"
      :key="rail.key"
      :title="rail.title"
      :data-test="`${testPrefix}-${rail.key}`"
    >
      <span class="meter-rails__label">{{ rail.label }}</span>
      <span
        class="meter-rails__track"
        v-bind="
          rail.percent === null
            ? {}
            : {
                role: 'meter',
                'aria-valuemin': 0,
                'aria-valuemax': 100,
                'aria-valuenow': rail.percent,
                'aria-valuetext': rail.text,
              }
        "
        :aria-label="rail.title ?? rail.label"
        ><span
          :class="`bg-${rail.color}`"
          :data-tone="rail.color"
          :style="{ width: `${rail.percent ?? 0}%` }"
      /></span>
      <span class="meter-rails__value num">{{
        rail.percent === null ? '—' : (rail.text ?? `${rail.percent} %`)
      }}</span>
    </li>
  </ul>
</template>

<style scoped>
.meter-rails {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  justify-content: flex-end;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.meter-rails li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
}
.meter-rails__label {
  flex: none;
  /* « Disque » : le plus long des trois libellés. */
  width: 40px;
  color: rgb(var(--v-theme-muted));
}
.meter-rails__track {
  flex: 1 1 auto;
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: rgb(var(--v-theme-track));
}
.meter-rails__track > span {
  display: block;
  height: 100%;
  border-radius: inherit;
}
.meter-rails__value {
  flex: none;
  min-width: 36px;
  font-weight: 600;
  text-align: right;
}
</style>
