<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Bouton de recherche d'une ligne des manquants : loupe, attente, puis
// résultat du lancement (coche ou croix).
import { msCheck, msClose, msSearch } from '../../components/symbols';
import { vWrite } from '../../app/access';
import type { MissingSearchState } from './series-detail';

defineProps<{ state?: MissingSearchState | undefined; label: string }>();

const ICONS: Record<MissingSearchState, string> = {
  running: msSearch,
  done: msCheck,
  failed: msClose,
};
const COLORS: Record<MissingSearchState, string> = {
  running: 'service-text',
  done: 'success',
  failed: 'error',
};
</script>

<template>
  <v-btn
    v-write
    :icon="ICONS[state ?? 'running']"
    :loading="state === 'running'"
    :color="COLORS[state ?? 'running']"
    variant="text"
    :aria-label="label"
    :title="label"
  />
</template>
