<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Dialogue sur desktop, bottom sheet sur mobile : titre et croix de
// fermeture, contenu, actions en pied (`actions-start` à gauche, `actions` à
// droite).
// Avec des onglets (slot `tabs`), la fenêtre prend une hauteur fixe : seul le
// corps défile, le titre, les onglets et les actions restent en place, et
// changer d'onglet ne la redimensionne pas ; le contenu d'un onglet apparaît
// en fondu court, sans glissement ni animation de hauteur.
import { computed, useSlots } from 'vue';
import { useDisplay } from 'vuetify';
import { VBottomSheet, VDialog } from 'vuetify/components';
import DialogTitle from './DialogTitle.vue';

const open = defineModel<boolean>({ required: true });
defineProps<{ title: string; titleColor?: string; maxWidth?: number }>();
const slots = useSlots();
const { smAndDown } = useDisplay();
const tabbed = computed(() => slots.tabs !== undefined);
// Les onglets (`v-window`) changent sans transition propre : le fondu est en CSS.
const windowDefaults = { VWindowItem: { transition: false, reverseTransition: false } };
</script>

<template>
  <component
    :is="smAndDown ? VBottomSheet : VDialog"
    v-model="open"
    :max-width="maxWidth ?? 560"
    :scrollable="tabbed"
  >
    <v-card :class="{ 'responsive-dialog--tabbed': tabbed }" data-test="responsive-dialog">
      <DialogTitle
        :title="title"
        :title-class="titleColor ? `text-${titleColor}` : undefined"
        @close="open = false"
      />
      <template v-if="tabbed">
        <div class="responsive-dialog__tabs"><slot name="tabs" /></div>
        <v-divider />
      </template>
      <v-card-text>
        <v-defaults-provider :defaults="tabbed ? windowDefaults : {}">
          <slot />
        </v-defaults-provider>
      </v-card-text>
      <v-divider v-if="tabbed" />
      <v-card-actions>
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
