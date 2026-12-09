<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Réglages Jellyfin de Seerr (`settings/jellyfin.html.twig`, routes n° 86,
// 113) : en lecture seule comme l'original (bibliothèques, adresse, TLS, URL
// de base et externe, identifiant du serveur ; clé masquée par le serveur),
// et analyse manuelle des bibliothèques. Cinéma (design/cinema/DESIGN.md
// §4 bis) : deux cartes de réglages, faits et bibliothèques en liste.
import { msRefresh } from '../../../components/symbols';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiErrorText } from '../../../app/api/error-text';
import { useNotifyStore } from '../../../app/stores/notify';
import SettingsCard from '../../../components/ds/SettingsCard.vue';
import StatusChip from '../../../components/ds/StatusChip.vue';
import SeerrPage from '../SeerrPage.vue';
import { field, seerrApi, text } from '../seerr-api';

const { t } = useI18n();
const notify = useNotifyStore();
const jellyfin = useQuery({
  queryKey: ['seerr', 'jellyfin'],
  queryFn: ({ signal }) => seerrApi.jellyfin(signal),
  retry: false,
});
const syncing = ref(false);
const rows = computed(() => {
  const j = jellyfin.data.value;
  if (!j) return [];
  return [
    ['internal_name', field(j, 'name', '—')],
    ['ip_hostname', `${field(j, 'ip', '—')}:${field(j, 'port', '')}`],
    ['tls_label', j.useSsl === true ? t('jellyseerr.common.yes') : t('jellyseerr.common.no')],
    ['base_url', field(j, 'urlBase', '—')],
    [
      'external_url',
      field(j, 'externalHostname', t('jellyseerr.settings.jellyfin.not_configured')),
    ],
    [
      'forgot_password_url',
      field(j, 'jellyfinForgotPasswordUrl', t('jellyseerr.settings.jellyfin.not_configured')),
    ],
    ['server_id', field(j, 'serverId', '—')],
  ] as const;
});
const libraries = computed(
  () => field<unknown[]>(jellyfin.data.value, 'libraries', []) as Record<string, unknown>[],
);
async function sync(): Promise<void> {
  syncing.value = true;
  try {
    await seerrApi.jellyfinSync();
    notify.success('jellyseerr.common.saved');
  } catch (error) {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'jellyseerr.common.error') });
  } finally {
    syncing.value = false;
  }
}
</script>

<template>
  <SeerrPage
    :title="t('jellyseerr.settings.jellyfin.title')"
    :loading="jellyfin.isPending.value"
    :error="jellyfin.isError.value"
  >
    <div class="hb-card-grid seerr-jellyfin">
      <SettingsCard
        :title="t('jellyseerr.settings.jellyfin.settings_title')"
        data-test="seerr-jellyfin"
      >
        <dl class="hb-facts">
          <template v-for="[key, value] in rows" :key="key">
            <dt>{{ t(`jellyseerr.settings.jellyfin.${key}`) }}</dt>
            <dd>{{ value }}</dd>
          </template>
        </dl>
      </SettingsCard>
      <SettingsCard
        :title="t('jellyseerr.settings.jellyfin.libraries_title')"
        :description="t('jellyseerr.settings.jellyfin.manual_scan_desc')"
      >
        <template #actions>
          <v-btn
            :prepend-icon="msRefresh"
            variant="tonal"
            color="primary"
            :loading="syncing"
            data-test="seerr-jellyfin-sync"
            @click="sync"
            >{{ t('jellyseerr.settings.jellyfin.run_scan') }}</v-btn
          >
        </template>
        <ul class="hb-list-card hb-list-card--flush">
          <li v-for="lib in libraries" :key="text(lib.id)" class="hb-list-card__row">
            <div class="hb-list-card__main">
              <div class="hb-list-card__title">{{ text(lib.name) }}</div>
              <div class="hb-list-card__meta">
                {{
                  t(
                    lib.type === 'show'
                      ? 'jellyseerr.settings.jellyfin.lib_tv'
                      : 'jellyseerr.settings.jellyfin.lib_movies',
                  )
                }}
              </div>
            </div>
            <StatusChip
              :color="lib.enabled ? 'success' : undefined"
              :label="
                t(
                  lib.enabled
                    ? 'jellyseerr.settings.jellyfin.lib_enabled'
                    : 'jellyseerr.settings.jellyfin.lib_disabled',
                )
              "
            />
          </li>
          <li v-if="libraries.length === 0" class="hb-list-card__empty">
            {{ t('jellyseerr.settings.jellyfin.no_library') }}
          </li>
        </ul>
      </SettingsCard>
    </div>
  </SeerrPage>
</template>
