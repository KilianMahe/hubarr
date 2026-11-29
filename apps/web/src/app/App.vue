<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Racine : une seule `v-app` (mise en page Vuetify), les layouts des routes
// dedans (shell, assistant, connexion) et les messages éphémères.
import AppSnackbar from '../components/AppSnackbar.vue';
</script>

<template>
  <v-app>
    <router-view />
    <AppSnackbar />
  </v-app>
</template>
