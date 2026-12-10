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
    <GlobalSearch field no-shortcut class="search-card__field" />
  </DashCard>
</template>

<style scoped>
.search-card__field {
  container-type: inline-size;
}
.search-card__field :deep(.sidebar-search) {
  width: 100%;
  height: 44px;
  font-size: 0.875rem;
}
.search-card__field :deep(.sidebar-search__label) {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* Case étroite (S sur mobile) : le champ garde la loupe et le libellé, sans
   l'indication du raccourci (ticket #376). */
@container (max-width: 240px) {
  .search-card__field :deep(.sidebar-search__kbd) {
    display: none;
  }
}
</style>
