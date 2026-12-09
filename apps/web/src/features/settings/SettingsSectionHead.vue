<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// En-tête commun des sections des Paramètres (design/cinema/DESIGN.md §4
// Paramètres et §4 bis, sur le modèle d'Affichage) : titre en Sora 24 sur PC
// (sur mobile, le titre de la page est déjà le nom de la section), description
// en 13 px `muted`, actions à droite (slot `actions`), qui passent sous le
// texte quand la place manque. Classes dans `design-system.css`.
import { useDisplay } from 'vuetify';

defineProps<{ title: string; description?: string | undefined }>();
const { mdAndUp } = useDisplay();
</script>

<template>
  <div
    v-if="mdAndUp || description || $slots.description || $slots.actions"
    class="hb-section-head"
  >
    <div class="hb-section-head__text">
      <h2 v-if="mdAndUp" class="hb-section-head__title">{{ title }}</h2>
      <p v-if="description || $slots.description" class="hb-section-head__description">
        <slot name="description">{{ description }}</slot>
      </p>
    </div>
    <div v-if="$slots.actions" class="hb-section-head__actions"><slot name="actions" /></div>
  </div>
</template>
