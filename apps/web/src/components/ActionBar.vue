<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Barre d'actions des fiches sur mobile (design/cinema/DESIGN.md §4,
// `B2-Fiche-Film`, `B2-Fiche-Serie`) : pilule flottante de 64 px au rayon 32,
// à 20 px des bords et 18 px du bas (place du dock, `.hb-dock`), fond
// `surface` bordé, ombre des flottants. Action principale `primary` en
// `flex: 1`, actions secondaires en carrés de 48 × 44 nommés (bascule pressée
// en `primary`), puis le menu « Plus » pour le reste. Elle remplace le dock
// sur ces écrans ; le shell réserve sa place sous le contenu.
import { useI18n } from 'vue-i18n';
import type { ActionBarSpec } from '../app/service-chrome';
import { msMoreVert } from './symbols';

defineProps<{ bar: ActionBarSpec }>();
const { t } = useI18n();
</script>

<template>
  <div class="action-bar" role="toolbar" :aria-label="bar.primary.label" data-test="action-bar">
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
      :color="item.pressed ? 'primary' : item.color"
      :variant="item.pressed ? 'flat' : 'text'"
      class="action-bar__square"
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
          variant="text"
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
  </div>
</template>

<style scoped>
.action-bar {
  position: fixed;
  right: var(--hb-dock-inset);
  bottom: var(--hb-dock-bottom);
  left: var(--hb-dock-inset);
  z-index: 1004;
  display: flex;
  align-items: center;
  gap: 6px;
  height: var(--hb-dock-height);
  padding: 0 8px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: calc(var(--hb-dock-height) / 2);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--hb-shadow-floating);
}
.action-bar__primary.v-btn {
  --v-btn-height: 48px;
  flex: 1 1 auto;
  min-width: 0;
  border-radius: 24px;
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
/* Carrés de 48 × 44 aux bouts arrondis, bordés tant qu'ils ne sont pas pressés. */
.action-bar__square.v-btn {
  flex: none;
  width: 48px;
  height: 44px;
  border-radius: 22px;
}
.action-bar__square.v-btn--variant-text {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
</style>
