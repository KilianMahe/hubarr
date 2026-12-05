<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Navigation des pages d'une instance Lidarr (lot 35).
import ArrNav from '../../components/ArrNav.vue';
import { LIDARR_PAGES } from './lidarr-pages';
defineProps<{ subtitle?: string | null }>();
</script>

<template>
  <ArrNav :pages="LIDARR_PAGES" kind="lidarr" :subtitle="subtitle" data-test="lidarr-nav">
    <slot />
  </ArrNav>
</template>
