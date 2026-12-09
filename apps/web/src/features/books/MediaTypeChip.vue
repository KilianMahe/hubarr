<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Badge du type de média d'une ligne de Chaptarr (lot 36) : livre ou livre
// audio, avec son icône, en badge neutre Cinéma (`StatusChip`) ; rien si le
// type est inconnu ; `overlay` sur une couverture.
import type { BookMediaType } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import StatusChip from '../../components/ds/StatusChip.vue';
import { msHeadphones, msMenuBook } from '../../components/symbols';

defineProps<{ mediaType: BookMediaType | null; overlay?: boolean }>();
const { t } = useI18n();
</script>

<template>
  <StatusChip
    v-if="mediaType"
    :label="t(`books.media.${mediaType}`)"
    :icon="mediaType === 'audiobook' ? msHeadphones : msMenuBook"
    :overlay="overlay"
    :data-test="`book-media-${mediaType}`"
  />
</template>
