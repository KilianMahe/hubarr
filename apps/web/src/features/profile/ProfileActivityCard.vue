<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte « Mes dernières actions » du profil (lot 11) : les dernières entrées
// du journal d'activité du compte connecté ; une entrée s'ouvre en détail.
import type { AuditEntry } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import { msHistory } from '../../components/symbols';
import AuditEntryDialog from '../audit/AuditEntryDialog.vue';
import AuditEntryRow from '../audit/AuditEntryRow.vue';
import { PROFILE_AUDIT_KEY, fetchProfileAudit } from '../audit/audit-api';

const { t } = useI18n();
const activity = useQuery({
  queryKey: PROFILE_AUDIT_KEY,
  queryFn: ({ signal }) => fetchProfileAudit(signal),
});
const entries = computed(() => activity.data.value?.entries ?? []);

const selected = ref<AuditEntry | null>(null);
const detailOpen = computed({
  get: () => selected.value !== null,
  set: (value: boolean) => {
    if (!value) selected.value = null;
  },
});
</script>

<template>
  <SettingsCard
    data-test="profile-activity"
    :title="t('profile.activity.title')"
    :icon="msHistory"
    :description="t('profile.activity.subtitle')"
  >
    <v-progress-linear v-if="activity.isPending.value" indeterminate color="primary" />
    <v-alert v-else-if="activity.isError.value" type="error" variant="tonal">{{
      t('error.generic.message')
    }}</v-alert>
    <p
      v-else-if="entries.length === 0"
      class="text-body-medium text-muted"
      data-test="profile-activity-empty"
    >
      {{ t('profile.activity.empty') }}
    </p>
    <ul v-else class="hb-list-card hb-list-card--flush">
      <AuditEntryRow
        v-for="entry in entries"
        :key="entry.id"
        :entry="entry"
        @open="selected = entry"
      />
    </ul>
    <AuditEntryDialog v-model="detailOpen" :entry="selected" />
  </SettingsCard>
</template>
