<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Bibliothèques d'un serveur média (Tautulli, Plex) : nom, nombre
// d'éléments et, pour les séries, d'épisodes.
import type { MediaLibrary } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';

defineProps<{ libraries: MediaLibrary[] | undefined }>();
const { t } = useI18n();

function subtitle(lib: MediaLibrary): string {
  const items = t('activity.libraries.items', { count: lib.count });
  return lib.childCount !== null && lib.type === 'show'
    ? `${items} · ${t('activity.libraries.episodes', { count: lib.childCount })}`
    : items;
}
</script>

<template>
  <v-card variant="flat" border>
    <v-card-title class="text-title-small">{{ t('activity.libraries.title') }}</v-card-title>
    <v-progress-linear v-if="libraries === undefined" indeterminate color="service" />
    <p v-else-if="libraries.length === 0" class="text-muted px-4 pb-4">
      {{ t('activity.libraries.empty') }}
    </p>
    <v-list v-else density="compact" class="py-0">
      <v-list-item
        v-for="(lib, i) in libraries"
        :key="i"
        :title="lib.name ?? '—'"
        :subtitle="subtitle(lib)"
        data-test="library-row"
      />
    </v-list>
  </v-card>
</template>
