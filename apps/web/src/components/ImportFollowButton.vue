<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Bouton cloche « Me notifier des sorties » / « Ne plus me notifier » (#458),
// rangée d'actions des pages détail sur grand écran, carré comme
// l'actualisation (sur mobile : entrée du menu « Plus » de la barre d'actions,
// `importFollowAction`). Ouvert à tous les comptes qui lisent l'instance :
// pas de `v-write`.
import { useI18n } from 'vue-i18n';
import type { ImportFollowControl } from '../features/profile/import-follows';

const props = defineProps<{ follow: ImportFollowControl }>();
const { t } = useI18n();
</script>

<template>
  <v-btn
    v-if="props.follow.ready.value"
    :icon="props.follow.icon.value"
    variant="outlined"
    :color="props.follow.following.value ? 'primary' : undefined"
    :aria-pressed="props.follow.following.value"
    :aria-label="t(props.follow.labelKey.value)"
    :title="t(props.follow.labelKey.value)"
    :loading="props.follow.loading.value"
    data-test="import-follow"
    @click="props.follow.toggle()"
  />
</template>
