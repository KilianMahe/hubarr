<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Série proposée dans la fenêtre de rapprochement manuel de la saison
// d'animés (#633) : candidat de Sonarr ou résultat d'une recherche, avec son
// affiche, son titre, son année, son titre d'origine, son id TVDB et s'il est
// déjà dans Sonarr. « Choisir » en fait le choix de la ligne ; la série
// choisie porte « Choisie » et « Retirer ». Sans id TVDB, elle ne peut pas
// être choisie (l'import Sonarr passe par TVDB). Ligne de `hb-list-card`.
import type { AnimeMatchResult } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import StatusChip from '../../components/ds/StatusChip.vue';
import { msCheck, msLiveTv } from '../../components/symbols';

defineProps<{ item: AnimeMatchResult; chosen: boolean }>();
const emit = defineEmits<{ choose: []; clear: [] }>();
const { t } = useI18n();
</script>

<template>
  <li
    class="hb-list-card__row"
    :class="{ 'anime-match-item--chosen': chosen }"
    data-test="anime-season-manual-result"
  >
    <span class="hb-list-card__thumb hb-list-card__thumb--cover" aria-hidden="true">
      <v-img v-if="item.poster" :src="item.poster" cover />
      <v-icon v-else :icon="msLiveTv" size="22" />
    </span>
    <div class="hb-list-card__main">
      <div class="hb-list-card__title">
        <span class="text-truncate">{{ item.title }}</span>
        <span v-if="item.year !== null" class="text-muted num font-weight-regular">{{
          item.year
        }}</span>
      </div>
      <div v-if="item.originalTitle" class="hb-list-card__meta text-truncate">
        {{ item.originalTitle }}
      </div>
      <div class="anime-match-item__chips">
        <StatusChip
          v-if="chosen"
          color="primary"
          :icon="msCheck"
          :label="t('decouverte.anime_season.manual.chosen')"
          data-test="anime-season-manual-chosen"
        />
        <StatusChip
          v-if="item.seriesId !== null"
          color="info"
          :label="t('decouverte.anime_season.manual.in_sonarr')"
          data-test="anime-season-manual-in-sonarr"
        />
        <StatusChip
          v-if="item.tvdbId === null"
          color="warning"
          :label="t('decouverte.anime_season.manual.no_tvdb')"
          data-test="anime-season-manual-no-tvdb"
        />
        <span v-else class="text-body-small text-muted num">{{
          t('decouverte.anime_season.manual.tvdb_id', { id: item.tvdbId })
        }}</span>
      </div>
    </div>
    <div class="hb-list-card__actions">
      <v-btn
        v-if="chosen"
        variant="text"
        :aria-label="t('decouverte.anime_season.manual.clear_label', { title: item.title })"
        data-test="anime-season-manual-clear"
        @click="emit('clear')"
        >{{ t('decouverte.anime_season.manual.clear') }}</v-btn
      >
      <v-btn
        v-else
        color="primary"
        variant="tonal"
        :disabled="item.tvdbId === null"
        :aria-label="t('decouverte.anime_season.manual.choose_label', { title: item.title })"
        data-test="anime-season-manual-choose"
        @click="emit('choose')"
        >{{ t('decouverte.anime_season.manual.choose') }}</v-btn
      >
    </div>
  </li>
</template>

<style scoped>
.anime-match-item--chosen {
  background: rgba(var(--v-theme-primary), 0.08);
}
.anime-match-item__chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
}
</style>
