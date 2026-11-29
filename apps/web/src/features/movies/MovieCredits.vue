<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Distribution ou équipe d'une fiche en puces avatar (plan des écarts C2) :
// photo TMDB (ou initiales), nom, rôle. Avec `limit`, les premières puces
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
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.credits__chip {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  max-width: 260px;
  padding: 8px 14px 8px 8px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
}
.credits__avatar {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  overflow: hidden;
  border-radius: 50%;
  background: rgb(var(--v-theme-surface-alt));
  font-size: 0.8125rem;
  font-weight: 600;
}
.credits__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.credits__text {
  display: flex;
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
  font-weight: 500;
}
.credits__role {
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
</style>
