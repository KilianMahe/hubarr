<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Barre d'actions fixe des fiches sur mobile (design/refonte/DESIGN.md §4 bis,
// `ActionBar`) : action principale pleine largeur (50 px), actions secondaires
// en carrés de 50 × 50 (nommées pour les lecteurs d'écran), puis le menu
// « Plus » pour le reste. Elle remplace la barre du bas sur ces écrans.
import { useI18n } from 'vue-i18n';
import type { ActionBarSpec } from '../app/service-chrome';
import { msMoreVert } from './symbols';

defineProps<{ bar: ActionBarSpec }>();
const { t } = useI18n();
</script>

<template>
  <v-footer app class="action-bar" data-test="action-bar">
    <v-btn
      :prepend-icon="bar.primary.icon"
      color="primary"
      variant="flat"
      class="action-bar__primary"
      :loading="bar.primary.loading"
      :data-test="bar.primary.testId"
      @click="bar.primary.onClick()"
      ><span class="action-bar__label">{{ bar.primary.label }}</span></v-btn
    >
    <v-btn
      v-for="item in bar.items"
      :key="item.label"
      :icon="item.icon"
      :color="item.color"
      variant="outlined"
      class="action-bar__square"
      :class="{ 'action-bar__square--on': item.pressed }"
      :loading="item.loading"
      :aria-label="item.label"
      :title="item.label"
      :aria-pressed="item.pressed"
      :data-test="item.testId"
      @click="item.onClick()"
    />
    <v-menu v-if="bar.more && bar.more.length > 0" location="top end">
      <template #activator="{ props: activator }">
        <v-btn
          v-bind="activator"
          :icon="msMoreVert"
          variant="outlined"
          class="action-bar__square"
          :aria-label="t('common.action.more_actions')"
          :title="t('common.action.more_actions')"
          data-test="action-bar-more"
        />
      </template>
      <v-list density="compact" nav>
        <v-list-item
          v-for="item in bar.more"
          :key="item.label"
          :prepend-icon="item.icon"
          :title="item.label"
          :base-color="item.color"
          :data-test="item.testId"
          @click="item.onClick()"
        />
      </v-list>
    </v-menu>
  </v-footer>
</template>

<style scoped>
.action-bar {
  display: flex;
  gap: 10px;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  background: rgb(var(--v-theme-sidebar));
}
.action-bar__primary {
  --v-btn-height: 50px;
  flex: 1 1 auto;
  border-radius: 14px;
  min-width: 0;
  font-weight: 600;
}
/* Libellé long (« Rechercher les livres suivis ») : points de suspension plutôt
   qu'un texte qui déborde sous l'icône. */
.action-bar__primary :deep(.v-btn__content) {
  min-width: 0;
}
.action-bar__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.action-bar__square {
  --v-btn-height: 50px;
  flex: none;
  width: 50px;
  height: 50px;
  border-color: rgb(var(--v-theme-control));
  border-radius: 14px;
}
.action-bar__square--on {
  background: rgb(var(--v-theme-accent-soft));
  color: rgb(var(--v-theme-on-accent-soft));
}
</style>
