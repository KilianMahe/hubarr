<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Ligne du journal d'activité : action, puis date, auteur (section des
// paramètres) et cible ; résultat en point + libellé (jamais la couleur seule).
import type { AuditEntry } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import StatusDot from '../../components/ds/StatusDot.vue';
import { actionLabelKey, actorLabel, contextText } from './audit-api';

const props = defineProps<{ entry: AuditEntry; showActor?: boolean }>();
const emit = defineEmits<{ open: [] }>();
const { t } = useI18n();
const format = useFormat();

const meta = computed(() =>
  [
    format.dateTime(props.entry.at) ?? '',
    ...(props.showActor ? [actorLabel(props.entry, t)] : []),
    contextText(props.entry),
  ]
    .filter((part) => part !== '')
    .join(' · '),
);
const failed = computed(() => props.entry.result === 'failure');
</script>

<template>
  <v-list-item
    rounded="lg"
    class="audit-row"
    :data-test="`audit-${entry.id}`"
    :data-action="entry.action"
    @click="emit('open')"
  >
    <v-list-item-title class="audit-row__title">{{
      t(actionLabelKey(entry.action))
    }}</v-list-item-title>
    <v-list-item-subtitle class="audit-row__meta">{{ meta }}</v-list-item-subtitle>
    <template #append>
      <StatusDot
        :label="failed ? t('admin.audit.result.failure') : t('admin.audit.result.success')"
        :color="failed ? 'error' : 'success'"
        class="ms-3"
        data-test="audit-result-dot"
      />
    </template>
  </v-list-item>
</template>

<style scoped>
.audit-row__title {
  white-space: normal;
}
.audit-row__meta {
  white-space: normal;
  word-break: break-word;
}
</style>
