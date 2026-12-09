<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Ligne du journal d'activité : action, puis date, auteur (section des
// paramètres) et cible ; résultat en point + libellé (jamais la couleur seule).
// Ligne d'une liste en carte (`hb-list-card`, lot 14A).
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
  <!-- Toute la ligne ouvre le détail à la souris ; l'action est le bouton du
       clavier et des lecteurs d'écran. -->
  <li
    class="hb-list-card__row hb-list-card__row--clickable"
    :data-test="`audit-${entry.id}`"
    :data-action="entry.action"
    @click="emit('open')"
  >
    <div class="hb-list-card__main">
      <button type="button" class="hb-list-card__open audit-row__title" @click.stop="emit('open')">
        {{ t(actionLabelKey(entry.action)) }}
      </button>
      <div class="hb-list-card__meta audit-row__meta">{{ meta }}</div>
    </div>
    <StatusDot
      :label="failed ? t('admin.audit.result.failure') : t('admin.audit.result.success')"
      :color="failed ? 'error' : 'success'"
      class="flex-shrink-0 me-2"
      data-test="audit-result-dot"
    />
  </li>
</template>

<style scoped>
/* Action en 14 px 700, sur plusieurs lignes au besoin. */
.audit-row__title {
  font-size: 0.875rem;
  font-weight: 700;
  white-space: normal;
}
.audit-row__meta {
  word-break: break-word;
}
</style>
