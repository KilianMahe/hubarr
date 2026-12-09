<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet « File d'attente » d'une instance Radarr (P5c.6, V18) :
// films en téléchargement ou en attente d'import, « Actualiser la liste », et
// par ligne la fiche du film, « Actualiser et scanner », « Gérer l'import »,
// téléchargement forcé et suppression. Un film importé relance la bibliothèque.
import { useQueryClient } from '@tanstack/vue-query';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import QueuePageHeader from '../dashboard/QueuePageHeader.vue';
import QueuePanel from './QueuePanel.vue';
import RadarrNav from './RadarrNav.vue';
import { moviesKeys } from './movies-api';
import { useRoutePage } from './useRoutePage';

const { slug } = useRoutePage();
const queryClient = useQueryClient();

function onImported(): void {
  void queryClient.invalidateQueries({ queryKey: moviesKeys.all(slug.value) });
}
</script>

<template>
  <v-container fluid class="radarr-page hb-page" data-test="radarr-queue-page">
    <ServiceDownBanner service="radarr" :instance="slug" />
    <RadarrNav />
    <QueuePageHeader service="radarr" :slug="slug" />
    <QueuePanel :slug="slug" :manual-import-running="false" standalone @imported="onImported" />
  </v-container>
</template>
