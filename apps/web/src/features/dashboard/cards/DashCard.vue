<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Gabarit d'une carte de l'accueil (design/refonte/DESIGN.md §4) : titre de
// section (15/600, sans icône), contenu à droite du titre (`append`), lien
// d'action en accent suivi d'une flèche, état de chargement, contenu.
// `icon` reste accepté par les cartes mais n'est plus affiché ; la flèche
// finale des libellés (« Calendrier → ») est remplacée par l'icône.
import type { RouteLocationRaw } from 'vue-router';
import { msArrowForward } from '../../../components/symbols';

defineProps<{
  title: string;
  icon?: string | undefined;
  to?: RouteLocationRaw | undefined;
  linkLabel?: string | undefined;
  loading?: boolean;
}>();
</script>

<template>
  <v-card class="dash-card h-100">
    <div class="dash-card__head">
      <h2 class="dash-card__title">{{ title }}</h2>
      <v-spacer />
      <slot name="append" />
      <v-btn
        v-if="to && linkLabel"
        :to="to"
        :append-icon="msArrowForward"
        variant="text"
        color="link"
        size="small"
        class="dash-card__link"
        >{{ linkLabel.replace(/\s*→\s*$/, '') }}</v-btn
      >
    </div>
    <v-progress-linear v-if="loading" indeterminate color="primary" />
    <div class="dash-card__body">
      <slot />
    </div>
  </v-card>
</template>

<style scoped>
.dash-card__head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 56px;
  padding: 12px 12px 4px 20px;
}
.dash-card__title {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 600;
}
.dash-card__link {
  font-weight: 500;
}
/* La carte remplit sa case : le contenu prend la hauteur sous le titre et
   défile s'il la dépasse ; un message vide (`.dash-card__empty`) s'y centre. */
.dash-card {
  display: flex;
  flex-direction: column;
}
.dash-card__body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  padding: 0 20px 20px;
  overflow-y: auto;
  scrollbar-width: thin;
}
.dash-card__body > :slotted(.dash-card__empty) {
  margin-block: auto;
  text-align: center;
}
</style>
