<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte d'un utilisateur (Tracearr, Seerr) : avatar en initiales colorées,
// nom et sous-titre, chevron quand la carte ouvre la fiche ; deux chiffres en
// grille (`stats`), puis le reste (`default` : score, rôle…). Une action
// (`action`, suppression…) se place à droite du nom sans ouvrir la fiche.
import type { RouteLocationRaw } from 'vue-router';
import { avatarColor, initials } from '../../app/avatar';
import { msChevronRight } from '../symbols';

defineProps<{
  name: string | null;
  subtitle?: string | null;
  to?: RouteLocationRaw | undefined;
  /** Libellé accessible du lien vers la fiche. */
  label?: string | undefined;
  stats: { label: string; value: string }[];
}>();
</script>

<template>
  <v-card
    variant="flat"
    border
    rounded="lg"
    :to="to"
    :aria-label="to ? label : undefined"
    class="pa-3 user-card"
    :data-linked="to !== undefined"
  >
    <div class="d-flex align-center ga-3">
      <v-avatar :color="avatarColor(name)" size="44" class="text-title-medium">
        {{ initials(name) }}
      </v-avatar>
      <div class="flex-grow-1 overflow-hidden">
        <div class="text-title-small text-truncate" data-test="user-card-name">
          {{ name ?? '—' }}
        </div>
        <div v-if="subtitle !== undefined" class="text-body-small text-muted text-truncate">
          {{ subtitle ?? '—' }}
        </div>
      </div>
      <slot name="action" />
      <v-icon v-if="to" :icon="msChevronRight" class="text-muted" />
    </div>
    <div v-if="stats.length > 0" class="user-card__stats mt-3 text-body-small">
      <div v-for="stat in stats" :key="stat.label">
        <div class="text-title-small text-no-wrap">{{ stat.value }}</div>
        <div class="text-muted">{{ stat.label }}</div>
      </div>
    </div>
    <slot />
  </v-card>
</template>

<style scoped>
.user-card__stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
</style>
