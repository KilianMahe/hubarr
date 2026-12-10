<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Vignette d'affiche du tableau de bord (watchlist, tendances, ajouts) : un
// clic ouvre l'aperçu rapide. Badge « Vu » (Tracearr) en bas de l'affiche,
// barre d'avancement d'un titre commencé (suivi de lecture, lot 8.2).
import { useI18n } from 'vue-i18n';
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
}>();
const { t } = useI18n();
const emit = defineEmits<{ open: [] }>();
</script>

<template>
  <v-card width="140" rounded="lg" class="poster-tile flex-shrink-0" @click="emit('open')">
    <v-img :src="poster ?? ''" :aspect-ratio="2 / 3" cover class="bg-surface-alt">
      <template #error>
        <div class="d-flex align-center justify-center fill-height">
          <v-icon :icon="icon ?? (tv ? msTv : msMovie)" size="28" />
        </div>
      </template>
      <div class="d-flex pa-1 ga-1">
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
    <div class="poster-tile__text pa-2" :title="[title, subtitle].filter(Boolean).join(' · ')">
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
