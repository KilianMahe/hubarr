<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Pastille du type de média d'une ligne de Chaptarr (lot 36) : livre ou livre
// audio, avec son icône ; rien si le type est inconnu.
import type { BookMediaType } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import { msHeadphones, msMenuBook } from '../../components/symbols';

defineProps<{ mediaType: BookMediaType | null }>();
const { t } = useI18n();
</script>

<template>
  <v-chip
    v-if="mediaType"
    size="x-small"
    label
    variant="tonal"
    :prepend-icon="mediaType === 'audiobook' ? msHeadphones : msMenuBook"
    :data-test="`book-media-${mediaType}`"
    >{{ t(`books.media.${mediaType}`) }}</v-chip
  >
</template>
