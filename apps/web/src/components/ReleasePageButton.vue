<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Bouton icône vers la page de la release sur l'indexeur (URL d'informations
// de Radarr/Sonarr) : ligne de file d'attente (#407), torrent ou élément
// Usenet de la page Téléchargements (#428). Nouvel onglet, sans référent ;
// visible en lecture seule. Le clic ne remonte pas à la ligne (ouverture de
// la fiche, sélection).
import { useI18n } from 'vue-i18n';
import { msOpenInNew } from './symbols';

defineProps<{
  url: string;
  /** Nom du film, de l'épisode ou du téléchargement (libellé accessible). */
  name: string;
  size?: 'small' | 'default';
  variant?: 'text' | 'outlined';
}>();
const { t } = useI18n();
</script>

<template>
  <v-btn
    :href="url"
    target="_blank"
    rel="noopener noreferrer"
    :icon="msOpenInNew"
    :size="size ?? 'small'"
    :variant="variant ?? 'text'"
    :title="t('media.release_page.of', { title: name })"
    :aria-label="t('media.release_page.of', { title: name })"
    data-row-stop
    @click.stop
  />
</template>
