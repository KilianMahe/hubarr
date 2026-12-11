<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Fiche d'un téléchargement Usenet (état, catégorie, tailles, progression,
// débit, fin, identifiant, motif d'échec) et sa suppression : partagée par la
// page du client et la page Téléchargements (plan des écarts B6).
import type { UsenetClientId, UsenetDownload } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useServiceAccess, vWrite } from '../../app/access';
import { useFormat } from '../../app/format';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import { formatEta, nzbgetFailKey } from './usenet';

const props = defineProps<{ client: UsenetClientId; item: UsenetDownload | null }>();
const emit = defineEmits<{ close: []; delete: [id: string] }>();
const i18n = useI18n();
const { t } = i18n;
const format = useFormat();
// Droit sur le client de l'élément : la fiche sert aussi la page
// Téléchargements, qui n'a pas de service propre (#416).
const { canWrite } = useServiceAccess(() => props.client);
const open = computed({
  get: () => props.item !== null,
  set: (value: boolean) => {
    if (!value) emit('close');
  },
});
const failText = computed(() => {
  const item = props.item;
  if (!item) return null;
  const key = nzbgetFailKey(props.client, item.fail);
  return key !== null && i18n.te(key) ? t(key) : item.fail;
});
</script>

<template>
  <ResponsiveDialog v-model="open" :title="item?.name ?? ''" :max-width="560">
    <v-table v-if="item" density="compact" data-test="usenet-detail">
      <tbody>
        <tr>
          <th>{{ t('usenet.modal_detail.status') }}</th>
          <td>
            {{ t(`usenet.status.${item.status}`) }}
            <span class="text-muted">({{ item.rawStatus || t('usenet.modal_detail.none') }})</span>
          </td>
        </tr>
        <tr>
          <th>{{ t('usenet.modal_detail.category') }}</th>
          <td>{{ item.category || t('usenet.modal_detail.none') }}</td>
        </tr>
        <tr>
          <th>{{ t('usenet.modal_detail.size') }}</th>
          <td class="num">{{ format.bytes(item.size) }}</td>
        </tr>
        <tr>
          <th>{{ t('usenet.modal_detail.remaining') }}</th>
          <td class="num">{{ format.bytes(item.remaining) }}</td>
        </tr>
        <tr>
          <th>{{ t('usenet.modal_detail.progress') }}</th>
          <td class="num">{{ item.percentage.toFixed(1) }}%</td>
        </tr>
        <tr>
          <th>{{ t('usenet.modal_detail.speed') }}</th>
          <td class="num">
            {{ item.speed > 0 ? format.speed(item.speed) : t('usenet.modal_detail.none') }}
          </td>
        </tr>
        <tr>
          <th>{{ t('usenet.modal_detail.eta') }}</th>
          <td class="num">{{ formatEta(item.eta) }}</td>
        </tr>
        <tr>
          <th>{{ t('usenet.modal_detail.id') }}</th>
          <td>
            <code>{{ item.id }}</code>
          </td>
        </tr>
        <tr v-if="failText">
          <th>{{ t('usenet.modal_detail.fail') }}</th>
          <td class="text-error">{{ failText }}</td>
        </tr>
      </tbody>
    </v-table>
    <template #actions>
      <v-btn
        v-if="item"
        v-write="canWrite"
        color="error"
        variant="tonal"
        data-test="usenet-detail-delete"
        @click="emit('delete', item.id)"
        >{{ t('usenet.actions.delete') }}</v-btn
      >
      <v-btn variant="text" @click="emit('close')">{{ t('common.action.close') }}</v-btn>
    </template>
  </ResponsiveDialog>
</template>
