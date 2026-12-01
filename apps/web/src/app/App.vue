<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Racine : une seule `v-app` (mise en page Vuetify), les layouts des routes
// dedans (shell, assistant, connexion) et les messages éphémères.
import AppToaster from '../components/AppToaster.vue';
</script>

<template>
  <v-app>
    <router-view />
    <AppToaster />
  </v-app>
</template>
