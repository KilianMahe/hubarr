<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Écran hors session (connexion, premier démarrage ; design/cinema/DESIGN.md
// §4 bis) : carte centrée sur le dégradé de la zone de salutation, plein
// écran, logo au-dessus, bascule de thème en haut à droite et pied de
// licence (`AuthFooter`, lien « Code source » de l'AGPL). Le dégradé est
// le même dans les deux thèmes ; la carte suit le thème.
import AuthFooter from './AuthFooter.vue';
import HubarrLogo from './HubarrLogo.vue';
import ThemeToggle from './ThemeToggle.vue';

// Largeur de la carte : connexion (étroite), assistant (large), étape des
// services de l'assistant (très large, pour la liste des paramètres).
withDefaults(defineProps<{ size?: 'default' | 'wide' | 'xl' }>(), { size: 'default' });
</script>

<template>
  <v-main class="hb-auth">
    <div class="hb-auth__top hb-on-image">
      <ThemeToggle />
    </div>
    <div
      class="hb-auth__body"
      :class="{ 'hb-auth__body--wide': size === 'wide', 'hb-auth__body--xl': size === 'xl' }"
    >
      <HubarrLogo :size="56" class="hb-auth__logo" />
      <slot name="above" />
      <v-card class="hb-auth__card">
        <slot />
      </v-card>
      <AuthFooter class="hb-auth__footer" />
    </div>
  </v-main>
</template>
