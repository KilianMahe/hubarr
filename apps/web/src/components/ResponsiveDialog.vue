<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Dialogue sur desktop, bottom sheet sur mobile : titre et croix de
// fermeture, contenu, actions en pied (`actions-start` à gauche, `actions` à
// droite).
// Avec des onglets (slot `tabs`), la fenêtre prend une hauteur fixe : seul le
// corps défile, le titre, les onglets et les actions restent en place, et
// changer d'onglet ne la redimensionne pas ; le contenu d'un onglet apparaît
// en fondu court, sans glissement ni animation de hauteur.
// `fullscreen` (formulaires et détails des Paramètres, lot 14A ; gabarit de
// `B2-Indexeur-Edit`, design/cinema/DESIGN.md §4 Indexeurs) : plein écran sur
// mobile au lieu de la feuille du bas, avec un pied fixe de 84 px (boutons de
// 48 px), titre en Sora 20 et Fermer rond partout.
// Fermée par programme (Enregistrer…), elle rend le focus à l'élément qui
// l'avait à l'ouverture (#560).
import { computed, useSlots } from 'vue';
import { useDisplay } from 'vuetify';
import { VBottomSheet, VDialog } from 'vuetify/components';
import { useReturnFocus } from '../app/return-focus';
import DialogTitle from './DialogTitle.vue';

const open = defineModel<boolean>({ required: true });
defineProps<{
  title: string;
  titleColor?: string;
  maxWidth?: number;
  fullscreen?: boolean;
  /** `data-test` de la carte (`responsive-dialog` par défaut). */
  dataTest?: string;
}>();
useReturnFocus(open);
const slots = useSlots();
const { smAndDown } = useDisplay();
const tabbed = computed(() => slots.tabs !== undefined);
// Les onglets (`v-window`) changent sans transition propre : le fondu est en CSS.
const windowDefaults = { VWindowItem: { transition: false, reverseTransition: false } };
</script>

<template>
  <component
    :is="smAndDown && !fullscreen ? VBottomSheet : VDialog"
    v-model="open"
    :fullscreen="fullscreen && smAndDown"
    :max-width="fullscreen && smAndDown ? undefined : (maxWidth ?? 560)"
    :scrollable="tabbed || fullscreen"
  >
    <v-card
      :class="{ 'responsive-dialog--tabbed': tabbed && !(fullscreen && smAndDown) }"
      :data-test="dataTest ?? 'responsive-dialog'"
    >
      <DialogTitle
        :title="title"
        :title-class="titleColor ? `text-${titleColor}` : undefined"
        :large="fullscreen"
        @close="open = false"
      />
      <template v-if="tabbed">
        <div class="responsive-dialog__tabs"><slot name="tabs" /></div>
        <v-divider />
      </template>
      <v-card-text :class="{ 'responsive-dialog__body': fullscreen }">
        <v-defaults-provider :defaults="tabbed ? windowDefaults : {}">
          <slot />
        </v-defaults-provider>
      </v-card-text>
      <v-divider v-if="tabbed || fullscreen" />
      <v-card-actions
        :class="{
          'responsive-dialog__actions': fullscreen,
          'responsive-dialog__actions--mobile': fullscreen && smAndDown,
        }"
      >
        <slot name="actions-start" />
        <v-spacer />
        <slot name="actions" />
      </v-card-actions>
    </v-card>
  </component>
</template>

<style scoped>
/* Hauteur fixe, bornée par l'écran : la base flexible de Vuetify
   (`flex: 1 1 100%`) l'emporterait sur `height`, d'où `flex-basis: auto`. */
.responsive-dialog--tabbed {
  flex: 0 1 auto;
  height: min(70vh, 720px);
}
@media (max-width: 959px) {
  .responsive-dialog--tabbed {
    height: 85dvh;
  }
}
.responsive-dialog--tabbed > .v-card-text {
  flex: 1 1 auto;
  min-height: 0;
}
.responsive-dialog__body {
  padding: 12px 20px 20px;
}
/* Pied des fenêtres `fullscreen` (`AdminDialog`) ; fixe de 84 px sur mobile. */
.responsive-dialog__actions {
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 20px;
}
.responsive-dialog__actions--mobile {
  flex-wrap: nowrap;
  min-height: 84px;
  padding-bottom: calc(12px + env(safe-area-inset-bottom));
}
.responsive-dialog__actions > :deep(.v-btn) {
  margin-inline-start: 0;
}
.responsive-dialog__tabs {
  padding-inline: 12px;
}
.responsive-dialog--tabbed :deep(.v-window-item--active) {
  animation: responsive-dialog-fade 150ms ease-out;
}
@keyframes responsive-dialog-fade {
  from {
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .responsive-dialog--tabbed :deep(.v-window-item--active) {
    animation: none;
  }
}
</style>
