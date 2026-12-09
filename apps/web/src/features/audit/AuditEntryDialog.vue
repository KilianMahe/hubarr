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
  <ResponsiveDialog
    v-model="open"
    :title="t('admin.audit.detail.title')"
    :max-width="640"
    fullscreen
  >
    <div v-if="entry" class="d-flex flex-column ga-3" data-test="audit-detail">
      <div class="d-flex flex-wrap align-center ga-3">
        <span class="audit-action">{{ t(actionLabelKey(entry.action)) }}</span>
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
          <dt>{{ fact.label }}</dt>
          <dd :class="{ code: fact.mono }" :data-test="`audit-detail-${fact.key}`">
            {{ fact.value }}
          </dd>
        </template>
      </dl>
      <template v-if="details">
        <h3 class="hb-micro-label">{{ t('admin.audit.detail.details') }}</h3>
        <pre class="hb-code-block audit-pre" data-test="audit-detail-details">{{ details }}</pre>
      </template>
    </div>
    <template #actions>
      <v-btn variant="text" data-test="audit-detail-close" @click="open = false">{{
        t('common.action.close')
      }}</v-btn>
    </template>
  </ResponsiveDialog>
</template>

<style scoped>
/* Action en Sora 17 ; faits en grille libellé (13 px `muted`) / valeur. */
.audit-action {
  font-family: var(--hb-font-heading);
  font-size: var(--hb-text-section-title);
  font-weight: 700;
}
.audit-facts {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 8px 16px;
  margin: 0;
  font-size: 0.875rem;
}
.audit-facts dt {
  color: rgb(var(--v-theme-muted));
}
.audit-facts dd {
  margin: 0;
  word-break: break-word;
}
.audit-pre {
  max-height: 40vh;
}
</style>
