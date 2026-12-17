<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Vignette d'affiche du tableau de bord (watchlist, tendances, ajouts) : un
// clic émet `open` (aperçu rapide, fiche d'un livre BookOrbit). Badge « Vu » (Tracearr) en bas de l'affiche,
// barre d'avancement d'un titre commencé (suivi de lecture, lot 8.2). État
// de téléchargement (Sorties du jour, ticket #430) : badge teinté du ton de
// l'état comme sur les affiches de Découvrir, en haut à gauche de l'affiche.
// `passive` : vignette qui n'ouvre rien.
import { useI18n } from 'vue-i18n';
import StatusChip from '../../../components/ds/StatusChip.vue';
import { msMovie, msStarFill, msTv } from '../../../components/symbols';
import WatchedBadge from '../../activity/WatchedBadge.vue';
import type { WatchedProgress } from '../../activity/watched';

defineProps<{
  title: string;
  subtitle: string;
  poster: string | null;
  tv: boolean;
  vote?: number | null | undefined;
  badge?: string | null | undefined;
  badgeColor?: string | undefined;
  watched?: WatchedProgress | null | undefined;
  /** Avancement (0-100) d'un titre commencé. */
  progress?: number | null | undefined;
  /** Icône sans affiche (album, livre) ; par défaut film ou série selon `tv`. */
  icon?: string | undefined;
  /** Sous-titre en couleur principale (sortie du jour). */
  accent?: boolean | undefined;
  /** Précision de l'infobulle seulement (titre d'un épisode). */
  detail?: string | null | undefined;
  /** État de téléchargement (couleur du thème et libellé). */
  status?: { color: string; label: string } | null | undefined;
  /** Vignette sans ouverture (rien à ouvrir pour ce compte) : ni lien ni clic. */
  passive?: boolean | undefined;
}>();
const { t } = useI18n();
const emit = defineEmits<{ open: [] }>();
</script>

<template>
  <v-card
    width="140"
    rounded="lg"
    class="poster-tile flex-shrink-0"
    v-on="passive ? {} : { click: () => emit('open') }"
  >
    <v-img :src="poster ?? ''" :aspect-ratio="2 / 3" cover class="bg-surface-alt">
      <template #error>
        <div class="d-flex align-center justify-center fill-height">
          <v-icon :icon="icon ?? (tv ? msTv : msMovie)" size="28" />
        </div>
      </template>
      <!-- Sans image, v-img ne passe pas par #error : même icône de repli. -->
      <div v-if="!poster" class="poster-tile__fallback" data-test="poster-fallback">
        <v-icon :icon="icon ?? (tv ? msTv : msMovie)" size="28" />
      </div>
      <div class="d-flex pa-1 ga-1">
        <StatusChip
          v-if="status"
          overlay
          tinted
          size="small"
          :color="status.color"
          :label="status.label"
          :title="status.label"
          class="poster-tile__status"
          data-test="poster-status"
        />
        <v-chip
          v-if="vote && vote > 0"
          size="x-small"
          variant="flat"
          color="surface"
          :prepend-icon="msStarFill"
          >{{ Math.round(vote * 10) / 10 }}</v-chip
        >
        <v-spacer />
        <v-chip v-if="badge" size="x-small" variant="flat" :color="badgeColor ?? 'surface'">{{
          badge
        }}</v-chip>
      </div>
      <div v-if="watched" class="poster-tile__watched">
        <WatchedBadge overlay :progress="watched" />
      </div>
      <v-progress-linear
        v-if="progress !== null && progress !== undefined"
        :model-value="progress"
        :aria-label="t('watch_progress.progress', { percent: Math.round(progress) })"
        color="primary"
        bg-color="surface"
        bg-opacity="0.7"
        height="4"
        absolute
        location="bottom"
        data-test="poster-progress"
      />
    </v-img>
    <div
      class="poster-tile__text pa-2"
      :title="[title, subtitle, detail].filter(Boolean).join(' · ')"
    >
      <div class="text-body-small font-weight-medium text-truncate">{{ title }}</div>
      <div
        class="text-label-small text-truncate"
        :class="accent ? 'poster-tile__subtitle--accent' : 'text-muted'"
      >
        {{ subtitle }}
      </div>
    </div>
  </v-card>
</template>

<style scoped>
/* Largeur de la tuile : repère du badge d'état sur une affiche étroite. */
.poster-tile__fallback {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.poster-tile {
  container-type: inline-size;
}
/* Affiche étroite (mobile en M) : le point seul, le libellé reste lu par les
   lecteurs d'écran et dans l'infobulle. */
@container (max-width: 99px) {
  .poster-tile__status {
    gap: 0;
    padding: 0 7px;
  }
  .poster-tile__status :deep(.status-chip__label) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
}
.poster-tile__subtitle--accent {
  color: rgb(var(--v-theme-primary));
  font-weight: 700;
}
.poster-tile__watched {
  position: absolute;
  left: 4px;
  bottom: 4px;
}
</style>
