<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Recherche rapide (lot 9.2) : le champ de la recherche globale (films et
// séries des bibliothèques, puis TMDB), qui ouvre la même fenêtre de
// résultats que la barre latérale. Ctrl+K reste celui de la barre latérale.
import { useI18n } from 'vue-i18n';
import GlobalSearch from '../../../components/GlobalSearch.vue';
import DashCard from './DashCard.vue';

const { t } = useI18n();
</script>

<template>
  <DashCard :title="t('dashboard.search.title')" data-test="card-search">
    <GlobalSearch sidebar no-shortcut class="search-card__field" />
  </DashCard>
</template>

<style scoped>
.search-card__field :deep(.sidebar-search) {
  width: 100%;
  height: 44px;
  font-size: 0.875rem;
}
</style>
