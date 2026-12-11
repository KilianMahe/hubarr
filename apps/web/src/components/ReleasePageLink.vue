<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Lien vers la page de la release sur l'indexeur (#407) : nom de l'indexeur
// (ou « l'indexeur ») et icône, ouvert dans un nouvel onglet.
import { useI18n } from 'vue-i18n';
import type { ReleasePage } from './release-page';
import { msOpenInNew } from './symbols';

defineProps<{ page: ReleasePage }>();
const { t } = useI18n();
</script>

<template>
  <a
    :href="page.url"
    target="_blank"
    rel="noopener noreferrer"
    class="release-page-link"
    :title="
      t('media.release_page.open', { indexer: page.indexer ?? t('media.release_page.indexer') })
    "
    data-test="release-page-link"
    >{{ page.indexer ?? t('media.release_page.indexer')
    }}<v-icon :icon="msOpenInNew" size="14" class="ms-1" aria-hidden="true"
  /></a>
</template>

<style scoped>
.release-page-link {
  display: inline-flex;
  align-items: center;
  color: rgb(var(--v-theme-primary));
  text-decoration: none;
  overflow-wrap: anywhere;
}
.release-page-link:hover,
.release-page-link:focus-visible {
  text-decoration: underline;
}
</style>
