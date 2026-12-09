<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Distribution ou équipe d'une fiche en puces personne (design/cinema/
// DESIGN.md §4, `PC-Fiche-Film`) : grille de puces `surface-alt` au rayon 16,
// avatar de 36 px `info` (photo TMDB ou initiales), nom 14 px 700, rôle. Avec `limit`, les premières puces
// seulement, puis « Tout voir (N) » (`more`). Le marque-page « Suivre cet
// artiste » (P2.6) passe par le slot `action`.
import type { MovieCredit } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { initials } from '../../app/avatar';
import { posterUrl } from './movie-display';

const props = defineProps<{
  people: { person: MovieCredit; role: string }[];
  limit?: number;
}>();
const emit = defineEmits<{ more: [] }>();
const { t } = useI18n();

const shown = computed(() =>
  props.limit === undefined ? props.people : props.people.slice(0, props.limit),
);
const hidden = computed(() => props.people.length - shown.value.length);

/** Photo TMDB en `w185` (l'original chargeait l'image d'origine). */
function photo(url: string | null): string | null {
  return posterUrl(url, 'w185');
}
</script>

<template>
  <div class="credits" role="list">
    <div
      v-for="(entry, index) in shown"
      :key="index"
      class="credits__chip"
      role="listitem"
      data-test="credit-chip"
    >
      <span class="credits__avatar">
        <img
          v-if="photo(entry.person.image)"
          :src="photo(entry.person.image) ?? ''"
          :alt="entry.person.personName"
          loading="lazy"
        />
        <template v-else>{{ initials(entry.person.personName) }}</template>
      </span>
      <span class="credits__text">
        <span class="credits__name">{{ entry.person.personName }}</span>
        <span v-if="entry.role" class="credits__role">{{ entry.role }}</span>
      </span>
      <slot name="action" :person="entry.person" />
    </div>
    <v-btn
      v-if="hidden > 0"
      variant="text"
      size="small"
      class="credits__more"
      data-test="credits-more"
      @click="emit('more')"
      >{{ t('media.detail.see_all_count', { count: people.length }) }}</v-btn
    >
  </div>
</template>

<style scoped>
.credits {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  align-items: center;
  gap: 12px;
}
.credits__chip {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 16px;
  background: rgb(var(--v-theme-surface-alt));
}
.credits__avatar {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  overflow: hidden;
  border-radius: 50%;
  background: rgb(var(--v-theme-info-soft));
  color: rgb(var(--v-theme-info));
  font-size: 0.75rem;
  font-weight: 700;
}
.credits__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.credits__text {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
}
.credits__name,
.credits__role {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.credits__name {
  font-size: 0.875rem;
  font-weight: 700;
}
.credits__role {
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
.credits__more {
  justify-self: start;
}
@media (max-width: 599px) {
  .credits {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
