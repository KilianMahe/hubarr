<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Détail d'une entrée du journal d'activité : action, résultat, auteur et rôle,
// date, cible, service, adresse IP, route, puis détails consignés (champs de la
// liste blanche, jamais un secret).
import type { AuditEntry } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import StatusDot from '../../components/ds/StatusDot.vue';
import { actionLabelKey, actorLabel, auditServiceLabel, targetText } from './audit-api';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ entry: AuditEntry | null }>();
const { t } = useI18n();
const format = useFormat();

const facts = computed(() => {
  const entry = props.entry;
  if (entry === null) return [];
  const rows: { key: string; label: string; value: string; mono?: boolean }[] = [
    { key: 'at', label: t('admin.audit.detail.at'), value: format.dateTime(entry.at, true) ?? '' },
    {
      key: 'actor',
      label: t('admin.audit.detail.actor'),
      value: `${actorLabel(entry, t)} (${t(`admin.audit.role.${entry.role}`)})`,
    },
  ];
  const target = targetText(entry);
  if (target !== null)
    rows.push({ key: 'target', label: t('admin.audit.detail.target'), value: target });
  if (entry.targetId !== null && entry.targetLabel !== null)
    rows.push({
      key: 'target-id',
      label: t('admin.audit.detail.target_id'),
      value: entry.targetId,
      mono: true,
    });
  if (entry.service !== null)
    rows.push({
      key: 'service',
      label: t('admin.audit.detail.service'),
      value: auditServiceLabel(entry.service),
    });
  if (entry.instance !== null)
    rows.push({ key: 'instance', label: t('admin.audit.detail.instance'), value: entry.instance });
  if (entry.errorCode !== null)
    rows.push({
      key: 'error',
      label: t('admin.audit.detail.error'),
      value: entry.errorCode,
      mono: true,
    });
  if (entry.ip !== null)
    rows.push({ key: 'ip', label: t('admin.audit.detail.ip'), value: entry.ip, mono: true });
  if (entry.route !== null)
    rows.push({
      key: 'route',
      label: t('admin.audit.detail.route'),
      value: entry.route,
      mono: true,
    });
  return rows;
});

const details = computed(() =>
  props.entry?.details == null ? null : JSON.stringify(props.entry.details, null, 2),
);
</script>

<template>
  <ResponsiveDialog v-model="open" :title="t('admin.audit.detail.title')" :max-width="640">
    <div v-if="entry" class="d-flex flex-column ga-3" data-test="audit-detail">
      <div class="d-flex flex-wrap align-center ga-3">
        <span class="text-title-medium">{{ t(actionLabelKey(entry.action)) }}</span>
        <StatusDot
          :label="
            entry.result === 'failure'
              ? t('admin.audit.result.failure')
              : t('admin.audit.result.success')
          "
          :color="entry.result === 'failure' ? 'error' : 'success'"
        />
      </div>
      <dl class="audit-facts">
        <template v-for="fact in facts" :key="fact.key">
          <dt class="text-body-medium text-muted">{{ fact.label }}</dt>
          <dd
            class="text-body-medium"
            :class="{ 'audit-facts__mono': fact.mono }"
            :data-test="`audit-detail-${fact.key}`"
          >
            {{ fact.value }}
          </dd>
        </template>
      </dl>
      <template v-if="details">
        <div class="text-label-large">{{ t('admin.audit.detail.details') }}</div>
        <pre class="audit-pre" data-test="audit-detail-details">{{ details }}</pre>
      </template>
    </div>
  </ResponsiveDialog>
</template>

<style scoped>
.audit-facts {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 6px 16px;
  margin: 0;
}
.audit-facts dd {
  margin: 0;
  word-break: break-word;
}
.audit-facts__mono {
  font-family: var(--hb-font-mono);
  font-size: 0.85rem;
}
.audit-pre {
  font-family: var(--hb-font-mono);
  font-size: 0.8rem;
  white-space: pre-wrap;
  word-break: break-word;
  background: rgba(var(--v-theme-on-surface), 0.05);
  border-radius: 8px;
  padding: 12px;
  margin: 0;
  max-height: 40vh;
  overflow: auto;
}
</style>
