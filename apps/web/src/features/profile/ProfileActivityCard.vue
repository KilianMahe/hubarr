<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte « Mes dernières actions » du profil (lot 11) : les dernières entrées
// du journal d'activité du compte connecté ; une entrée s'ouvre en détail.
import type { AuditEntry } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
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
  <v-card rounded="xl" class="pa-2" data-test="profile-activity">
    <v-card-title class="text-title-medium">{{ t('profile.activity.title') }}</v-card-title>
    <v-card-text>
      <p class="text-body-small text-muted mb-2">{{ t('profile.activity.subtitle') }}</p>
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
      <v-list v-else lines="two" density="compact" class="bg-transparent pa-0">
        <AuditEntryRow
          v-for="entry in entries"
          :key="entry.id"
          :entry="entry"
          @open="selected = entry"
        />
      </v-list>
    </v-card-text>
    <AuditEntryDialog v-model="detailOpen" :entry="selected" />
  </v-card>
</template>
