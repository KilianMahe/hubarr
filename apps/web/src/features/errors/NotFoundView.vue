<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
import { msNotListedLocation } from '../../components/symbols';
import { useI18n } from 'vue-i18n';
import EmptyState from '../../components/EmptyState.vue';

const { t } = useI18n();
</script>

<template>
  <v-container fluid class="hb-page" data-test="not-found">
    <EmptyState
      :icon="msNotListedLocation"
      :title="t('error.404.title')"
      :text="t('error.404.message')"
    >
      <v-btn :to="{ name: 'home' }" color="primary" variant="flat">{{
        t('error.action.home')
      }}</v-btn>
    </EmptyState>
  </v-container>
</template>
