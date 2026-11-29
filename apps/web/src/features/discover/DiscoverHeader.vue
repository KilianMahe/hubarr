<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// En-tête des pages de Découvrir (Découverte, Explorateur, Collections,
// Watchlist) : titre de la page, puis sur grand écran les onglets qui les relient
// (sur mobile, `PageHeader` les affiche d'après `meta.bottomNav`).
import { useDisplay } from 'vuetify';
import { DISCOVER_TABS } from '../../app/home-tabs';
import HomeTabs from '../../components/HomeTabs.vue';
import PageHeader from '../../components/ds/PageHeader.vue';

defineProps<{ title: string; subtitle?: string | null }>();
const { smAndDown } = useDisplay();
const tabs = DISCOVER_TABS;
</script>

<template>
  <PageHeader :title="title" :subtitle="subtitle ?? null" />
  <HomeTabs v-if="!smAndDown" :items="tabs" class="mb-4" />
</template>
