<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Correspondances AniList → TVDB mémorisées depuis l'écran « Saison d'animés »
// (#610) : liste de toutes les saisons et instances, chacune avec son animé,
// la série Sonarr retenue et la saison où elle a été mémorisée ; « Oublier »
// la retire (la ligne redevient « à vérifier » au prochain aperçu).
// Dialogue sur PC, feuille du bas sur mobile (`ResponsiveDialog`).
import type { AnimeMapping } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import EmptyState from '../../components/EmptyState.vue';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import { msBookmark, msBookmarkRemove } from '../../components/symbols';
import { titleWithYear } from './anime-season';

const open = defineModel<boolean>({ required: true });
defineProps<{
  items: readonly AnimeMapping[];
  loading: boolean;
  error: boolean;
  canWrite: boolean;
  /** Id AniList de la correspondance en cours de suppression. */
  forgetting: number | null;
}>();
const emit = defineEmits<{ forget: [anilistId: number] }>();
const { t } = useI18n();
</script>

<template>
  <ResponsiveDialog
    v-model="open"
    :title="t('decouverte.anime_season.mapping.title')"
    :max-width="640"
    data-test="anime-season-mappings"
  >
    <p class="text-body-medium text-muted mb-3">
      {{ t('decouverte.anime_season.mapping.description') }}
    </p>
    <v-progress-linear v-if="loading" indeterminate color="primary" />
    <v-alert v-else-if="error" type="error" variant="tonal" density="compact">
      {{ t('decouverte.anime_season.mapping.load_error') }}
    </v-alert>
    <EmptyState
      v-else-if="items.length === 0"
      :icon="msBookmark"
      :title="t('decouverte.anime_season.mapping.empty')"
      data-test="anime-season-mappings-empty"
    />
    <ul v-else class="anime-mappings">
      <li
        v-for="item in items"
        :key="item.anilistId"
        class="anime-mappings__item"
        :data-test="`anime-season-mapping-${item.anilistId}`"
      >
        <div class="anime-mappings__text">
          <span class="text-body-large text-truncate">{{ item.title }}</span>
          <span class="text-body-small text-muted text-truncate">{{
            t('decouverte.anime_season.mapping.target', {
              title: titleWithYear(item.tvdbTitle, item.tvdbYear),
            })
          }}</span>
          <span v-if="item.season && item.year" class="text-body-small text-muted num">{{
            t('decouverte.anime_season.mapping.season', {
              season: t(`decouverte.anime_season.seasons.${item.season.toLowerCase()}`),
              year: item.year,
            })
          }}</span>
        </div>
        <v-btn
          v-if="canWrite"
          variant="text"
          size="small"
          color="error"
          :prepend-icon="msBookmarkRemove"
          :loading="forgetting === item.anilistId"
          :aria-label="t('decouverte.anime_season.mapping.forget_label', { title: item.title })"
          data-test="anime-season-mapping-forget"
          @click="emit('forget', item.anilistId)"
          >{{ t('decouverte.anime_season.mapping.forget') }}</v-btn
        >
      </li>
    </ul>
    <template #actions>
      <v-btn variant="text" @click="open = false">{{ t('common.action.close') }}</v-btn>
    </template>
  </ResponsiveDialog>
</template>

<style scoped>
.anime-mappings {
  list-style: none;
  margin: 0;
  padding: 0;
}
.anime-mappings__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  min-width: 0;
}
.anime-mappings__item + .anime-mappings__item {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.anime-mappings__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
</style>
