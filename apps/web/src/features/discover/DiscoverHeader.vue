<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// En-tête des pages de Découvrir (Découverte, Explorateur, Collections,
// Watchlist, Saison d'animés) : titre de la page, puis sur grand écran les
// onglets utilisables qui les relient (sur mobile, `PageHeader` les affiche
// d'après `meta.tabs`).
import { computed } from 'vue';
import { useDisplay } from 'vuetify';
import { DISCOVER_TABS, visibleRouteTabs } from '../../app/home-tabs';
import { useSessionStore } from '../../app/stores/session';
import HomeTabs from '../../components/HomeTabs.vue';
import PageHeader from '../../components/ds/PageHeader.vue';

defineProps<{ title: string; subtitle?: string | null }>();
const { smAndDown } = useDisplay();
const session = useSessionStore();
const tabs = computed(() =>
  visibleRouteTabs(DISCOVER_TABS, {
    services: session.services,
    isAdmin: session.isAdmin,
    can: session.can,
  }),
);
</script>

<template>
  <PageHeader :title="title" :subtitle="subtitle ?? null" />
  <HomeTabs v-if="!smAndDown && tabs.length > 0" :items="tabs" class="mb-4" />
</template>
