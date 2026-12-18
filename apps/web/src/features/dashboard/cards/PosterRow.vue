<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Rangée d'affiches commune aux widgets de films et séries de l'accueil
// (ajouts récents, tendances, liste de suivi, reprendre, cette semaine,
// recommandés ; ticket #375) : en-tête et lien « Tout voir » de `MediaRow`,
// défilement horizontal par flèches, état vide facultatif. Dans une case de
// la grille (ou l'aperçu du catalogue), les affiches suivent la hauteur de la
// case (S/M/L sur mobile, rangées sur PC) au lieu de déborder : image 2:3 et
// deux lignes de texte ; case trop basse pour le texte : affiches seules, le
// titre restant dans le nom accessible et l'infobulle. Emplacement `actions` :
// commandes de l'en-tête (choix « Tout / Mes séries » de Cette semaine).
// Dans une case, l'en-tête a la même hauteur avec ou sans lien ni commande :
// à case égale, toutes les rangées ont des affiches de même taille (#613).
import type { RouteLocationRaw } from 'vue-router';
import MediaRow from '../../discover/MediaRow.vue';
import { useWidgetSize } from '../widget-size';

defineProps<{
  title: string;
  to?: RouteLocationRaw | undefined;
  linkLabel?: string | undefined;
  loading?: boolean | undefined;
  /** Message affiché à la place des affiches (rangée vide). */
  empty?: string | null | undefined;
  /** `data-test` du message vide (par défaut `poster-row-empty`). */
  emptyTest?: string | undefined;
}>();
const size = useWidgetSize();
</script>

<template>
  <MediaRow
    :title="title"
    v-bind="to && linkLabel ? { to, linkLabel } : {}"
    :loading="loading ?? false"
    class="poster-row"
    :class="{ 'poster-row--fit': size !== null }"
  >
    <template v-if="$slots.actions" #actions><slot name="actions" /></template>
    <p
      v-if="empty"
      class="poster-row__empty text-body-medium text-muted"
      :data-test="emptyTest ?? 'poster-row-empty'"
    >
      {{ empty }}
    </p>
    <slot v-else />
  </MediaRow>
</template>

<style scoped>
.poster-row__empty {
  margin: 0;
  align-self: center;
}
/* Dans une case : la rangée prend la hauteur restante sous l'en-tête. */
.poster-row--fit {
  display: flex;
  flex-direction: column;
  margin-bottom: 0;
}
/* En-tête d'une ligne à la hauteur d'un bouton (lien « Tout voir », commande),
   qu'il en ait ou non : la hauteur laissée aux affiches ne dépend que de la
   case. Titre trop long : tronqué. */
.poster-row--fit :deep(.media-row__bar) {
  flex-wrap: nowrap !important;
  height: 36px;
}
.poster-row--fit :deep(.media-row__title) {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.poster-row--fit :deep(.media-row__bar > .v-btn) {
  flex-shrink: 0;
}
.poster-row--fit :deep(.scroll-row) {
  flex: 1 1 auto;
  min-height: 0;
}
.poster-row--fit :deep(.scroll-row__track) {
  height: 100%;
  container-type: size;
}
/* Largeur tirée de la hauteur de la rangée : image 2:3 plus deux lignes de
   texte (56 px). */
.poster-row--fit :deep(.scroll-row__track > :not(.poster-row__empty)) {
  width: clamp(52px, calc((100cqh - 56px) * 2 / 3), 220px) !important;
  /* Case plus haute que l'affiche la plus grande : cartes calées en haut. */
  align-self: start;
}
.poster-row--fit :deep(.scroll-row__track > .v-skeleton-loader) {
  height: auto !important;
  aspect-ratio: 2 / 3;
}
/* Case trop basse pour le texte (une rangée sur PC, M sur mobile) : affiches
   seules, à la hauteur de la rangée. */
@container (max-height: 139px) {
  .poster-row--fit :deep(.scroll-row__track > :not(.poster-row__empty)) {
    width: calc(100cqh * 2 / 3) !important;
  }
  /* Masqué à l'œil seulement : le texte reste lu par les lecteurs d'écran. */
  .poster-row--fit :deep(.poster-tile__text),
  .poster-row--fit :deep(.discover-poster__title),
  .poster-row--fit :deep(.discover-poster__meta) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}
</style>
