<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Contenu d'une ligne du widget « À faire » (icône d'état, titre, détail,
// indicateur d'action), le même dans le lien, le bouton de menu ou la ligne
// sans action (#413). L'indicateur est décoratif : c'est toute la ligne qui
// réagit.
defineProps<{
  tone: 'warning' | 'error' | 'accent';
  icon: string;
  title: string;
  detail: string | null;
  /** Chevron ou « plus » ; aucun pour une ligne sans action. */
  trailing?: string | undefined;
  /** Libellé de l'action, lu après le contenu par les lecteurs d'écran. */
  action?: string | null | undefined;
  /** Action en cours : indicateur de chargement à la place de l'icône finale. */
  busy?: boolean | undefined;
}>();
</script>

<template>
  <span class="attention-line__icon" :class="`attention-line__icon--${tone}`" aria-hidden="true">
    <v-icon :icon="icon" size="18" />
  </span>
  <span class="attention-line__text">
    <span class="attention-line__title">{{ title }}</span>
    <span v-if="detail" class="attention-line__detail text-muted">{{ detail }}</span>
    <span v-if="action" class="d-sr-only">{{ action }}</span>
  </span>
  <v-progress-circular
    v-if="busy"
    indeterminate
    size="18"
    width="2"
    class="attention-line__go"
    aria-hidden="true"
  />
  <v-icon
    v-else-if="trailing"
    :icon="trailing"
    size="20"
    class="attention-line__go text-muted"
    aria-hidden="true"
  />
</template>

<style scoped>
.attention-line__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
}
.attention-line__icon--warning {
  background: rgb(var(--v-theme-warning-soft));
  color: rgb(var(--v-theme-warning));
}
.attention-line__icon--error {
  background: rgb(var(--v-theme-error-soft));
  color: rgb(var(--v-theme-error));
}
.attention-line__icon--accent {
  background: rgb(var(--v-theme-accent-soft));
  color: rgb(var(--v-theme-on-accent-soft));
}
.attention-line__text {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.attention-line__title {
  overflow: hidden;
  font-size: 14px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.attention-line__detail {
  overflow: hidden;
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.attention-line__go {
  flex: none;
  margin-right: 6px;
}
</style>
