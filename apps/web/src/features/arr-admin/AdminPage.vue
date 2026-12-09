<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Mise en page commune des pages d'administration Radarr/Sonarr (P3b), Lidarr
// et Chaptarr (lots 35b, 36b) : bannière « injoignable », navigation du
// service, titre et actions, alerte de chargement (`error_unreachable_<kind>`),
// bilan de la dernière action. Habillage Cinéma (design/cinema/DESIGN.md
// §4 bis, modèle Indexeurs) : marges communes (`.hb-page`), en-tête
// `SubPageHead` (titre, compteur en pilule, actions à droite).
import type { ArrKind } from '@hubarr/shared';
import SubPageHead from '../../components/ds/SubPageHead.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import ChaptarrNav from '../books/ChaptarrNav.vue';
import RadarrNav from '../movies/RadarrNav.vue';
import LidarrNav from '../music/LidarrNav.vue';
import SonarrNav from '../series/SonarrNav.vue';
import type { AdminFeedback } from './admin-api';

defineProps<{
  kind: ArrKind;
  slug: string;
  /** Titre (texte traduit). */
  title: string;
  /** Nombre affiché à côté du titre. */
  count?: number | null;
  loading?: boolean;
  /** Message d'échec du chargement (texte traduit), `null` sinon. */
  error?: string | null;
}>();
const feedback = defineModel<AdminFeedback | null>('feedback', { default: null });
</script>

<template>
  <v-container fluid class="arr-admin-page hb-page" :data-test="`arr-admin-page-${kind}`">
    <ServiceDownBanner v-if="kind === 'chaptarr'" service="chaptarr" />
    <ServiceDownBanner v-else :service="kind" :instance="slug" />
    <RadarrNav v-if="kind === 'radarr'" />
    <SonarrNav v-else-if="kind === 'sonarr'" />
    <LidarrNav v-else-if="kind === 'lidarr'" />
    <ChaptarrNav v-else />
    <SubPageHead :title="title" :count="count" title-test="arr-admin-title">
      <template v-if="$slots.actions" #default><slot name="actions" /></template>
    </SubPageHead>
    <v-alert
      v-if="feedback"
      :type="feedback.type"
      variant="tonal"
      density="compact"
      closable
      class="mb-3"
      data-test="arr-admin-feedback"
      @click:close="feedback = null"
      >{{ feedback.text }}</v-alert
    >
    <v-alert
      v-if="error"
      type="error"
      variant="tonal"
      density="compact"
      class="mb-3"
      data-test="arr-admin-error"
      >{{ error }}</v-alert
    >
    <v-progress-linear v-if="loading" indeterminate color="service" class="mb-3" />
    <slot v-else-if="!error" />
  </v-container>
</template>
