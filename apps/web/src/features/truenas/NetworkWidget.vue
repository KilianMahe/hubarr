<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Widget d'une interface réseau : nom, état du lien (point + libellé), puis
// adresse, débits et courbe de la dernière heure (`NetworkInterfaceDetails`,
// partagé avec le widget de l'accueil). Un admin peut la masquer (réglages
// TrueNAS pour la réafficher).
import type { TrueNasOverview } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import StatusDot from '../../components/ds/StatusDot.vue';
import { msVisibilityOff } from '../../components/symbols';
import NetworkInterfaceDetails from './NetworkInterfaceDetails.vue';

defineProps<{
  iface: TrueNasOverview['interfaces'][number];
  /** Bouton « Masquer » (admins). */
  canHide?: boolean;
}>();
defineEmits<{ hide: [] }>();
const { t } = useI18n();
</script>

<template>
  <v-card variant="flat" border class="widget" :data-interface="iface.name">
    <div class="widget__head">
      <h2 class="widget__title mono">{{ iface.name }}</h2>
      <StatusDot
        v-if="iface.linkUp !== null"
        class="text-body-small ms-auto"
        :color="iface.linkUp ? 'success' : 'error'"
        :label="iface.linkUp ? t('truenas.network.up') : t('truenas.network.down')"
      />
      <v-btn
        v-if="canHide"
        :class="{ 'ms-auto': iface.linkUp === null }"
        :icon="msVisibilityOff"
        size="small"
        variant="text"
        :aria-label="t('truenas.network.hide', { name: iface.name })"
        :title="t('truenas.network.hide', { name: iface.name })"
        data-test="interface-hide"
        @click="$emit('hide')"
      />
    </div>
    <NetworkInterfaceDetails :iface="iface" />
  </v-card>
</template>
