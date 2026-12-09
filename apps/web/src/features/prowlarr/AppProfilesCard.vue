<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Profils de synchronisation (`sync-profiles-body` et `pw-modal-profile` de
// `prowlarr/apps.html.twig`) : liste, ajout, modification, suppression
// confirmée (refusée par Prowlarr si un indexeur l'utilise). En lecture seule
// (`readonly`) sur l'onglet « Applications » des indexeurs (plan des écarts D3).
// Cinéma (§4 bis, modèle Indexeurs) : tableau en carte sur PC, une ligne par
// profil sur mobile.
import {
  prowlarrAppProfileSchema,
  type ProwlarrAppProfile,
  type ProwlarrAppProfileRequest,
} from '@hubarr/shared';
import { msAdd, msEdit } from '../../components/symbols';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { api } from '../../app/api/client';
import { apiErrorText } from '../../app/api/error-text';
import { fillLegacy } from '../../app/legacy-template';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import AdminDialog from '../arr-admin/AdminDialog.vue';
import { useConfirmAction } from '../arr-admin/admin-api';
import { PROWLARR_API, prowlarrApi, prowlarrKeys } from './prowlarr-api';
import EmptyState from '../../components/EmptyState.vue';
import StatusChip from '../../components/ds/StatusChip.vue';

const props = defineProps<{ readonly?: boolean }>();
const { t } = useI18n();
const { smAndDown } = useDisplay();
/** Options d'un profil sur mobile : « RSS On · Auto Search On · … ». */
const flags = (profile: ProwlarrAppProfile): string =>
  (
    [
      ['prowlarr.apps.profile_col_rss', profile.enableRss],
      ['prowlarr.apps.profile_col_auto', profile.enableAutomaticSearch],
      ['prowlarr.apps.profile_col_interactive', profile.enableInteractiveSearch],
    ] as const
  )
    .map(([key, on]) => `${t(key)} ${t(on ? 'prowlarr.common.on' : 'prowlarr.common.off')}`)
    .concat(`${t('prowlarr.apps.profile_col_seeders')} ${profile.minimumSeeders}`)
    .join(' · ');
const queryClient = useQueryClient();
const confirm = useConfirmAction();
const profiles = useQuery({
  queryKey: prowlarrKeys.appProfiles,
  queryFn: ({ signal }) => prowlarrApi.appProfiles(signal),
  retry: false,
});

const dialog = reactive<{
  open: boolean;
  id: number | null;
  saving: boolean;
  error: string | null;
}>({
  open: false,
  id: null,
  saving: false,
  error: null,
});
const form = ref<ProwlarrAppProfileRequest>({
  name: '',
  enableRss: true,
  enableAutomaticSearch: true,
  enableInteractiveSearch: true,
  minimumSeeders: 1,
});

function edit(profile: ProwlarrAppProfile | null): void {
  dialog.id = profile?.id ?? null;
  dialog.error = null;
  form.value = profile
    ? {
        name: profile.name,
        enableRss: profile.enableRss,
        enableAutomaticSearch: profile.enableAutomaticSearch,
        enableInteractiveSearch: profile.enableInteractiveSearch,
        minimumSeeders: profile.minimumSeeders,
      }
    : {
        name: '',
        enableRss: true,
        enableAutomaticSearch: true,
        enableInteractiveSearch: true,
        minimumSeeders: 1,
      };
  dialog.open = true;
}

async function refresh(): Promise<void> {
  await queryClient.invalidateQueries({ queryKey: prowlarrKeys.appProfiles });
}

async function save(): Promise<void> {
  if (form.value.name.trim() === '') {
    dialog.error = t('media.arr_admin.schema_modal.error_name_required');
    return;
  }
  dialog.saving = true;
  try {
    const path = dialog.id === null ? '/app-profile/add' : `/app-profile/${dialog.id}/update`;
    await api.post(`${PROWLARR_API}${path}`, form.value, prowlarrAppProfileSchema);
    dialog.open = false;
    await refresh();
  } catch (failure) {
    dialog.error = apiErrorText(failure, t, 'prowlarr.apps.profile_save_error');
  } finally {
    dialog.saving = false;
  }
}

function askDelete(): void {
  const id = dialog.id;
  if (id === null) return;
  confirm.ask(t('prowlarr.apps.confirm_delete_profile'), async () => {
    try {
      await api.post(`${PROWLARR_API}/app-profile/${id}/delete`, {});
      dialog.open = false;
      await refresh();
    } catch (failure) {
      dialog.error = apiErrorText(failure, t, 'prowlarr.apps.profile_save_error');
    }
  });
}
</script>

<template>
  <v-card variant="outlined" class="hb-table-card" data-test="app-profiles">
    <div class="app-profiles__head">
      <h2 class="hb-section-title">{{ t('prowlarr.apps.profiles_title') }}</h2>
      <v-btn
        v-if="!props.readonly"
        variant="outlined"
        :prepend-icon="msAdd"
        data-test="app-profile-add"
        @click="edit(null)"
        >{{ t('prowlarr.common.add') }}</v-btn
      >
    </div>
    <v-progress-linear v-if="profiles.isPending.value" indeterminate color="service" />
    <EmptyState
      v-else-if="(profiles.data.value ?? []).length === 0"
      inline
      :title="t('prowlarr.apps.profile_empty')"
    />
    <!-- Mobile : une ligne par profil (nom, puis options actives et seeders). -->
    <ul v-else-if="smAndDown" class="hb-list-card hb-list-card--flush app-profiles__list">
      <li
        v-for="profile in profiles.data.value"
        :key="profile.id"
        class="hb-list-card__row"
        data-test="app-profile-row"
      >
        <div class="hb-list-card__main">
          <div class="hb-list-card__title">{{ profile.name }}</div>
          <div class="hb-list-card__meta">{{ flags(profile) }}</div>
        </div>
        <div v-if="!props.readonly" class="hb-list-card__actions">
          <v-btn
            :icon="msEdit"
            variant="text"
            :aria-label="t('prowlarr.common.edit')"
            data-test="app-profile-edit"
            @click="edit(profile)"
          />
        </div>
      </li>
    </ul>
    <v-table v-else density="compact">
      <thead>
        <tr>
          <th>{{ t('prowlarr.common.name') }}</th>
          <th>{{ t('prowlarr.apps.profile_col_rss') }}</th>
          <th>{{ t('prowlarr.apps.profile_col_auto') }}</th>
          <th>{{ t('prowlarr.apps.profile_col_interactive') }}</th>
          <th>{{ t('prowlarr.apps.profile_col_seeders') }}</th>
          <th v-if="!props.readonly" class="text-end">{{ t('prowlarr.common.actions') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="profile in profiles.data.value" :key="profile.id" data-test="app-profile-row">
          <td class="font-weight-bold">{{ profile.name }}</td>
          <td
            v-for="(flag, index) in [
              profile.enableRss,
              profile.enableAutomaticSearch,
              profile.enableInteractiveSearch,
            ]"
            :key="index"
          >
            <StatusChip
              :label="t(flag ? 'prowlarr.common.on' : 'prowlarr.common.off')"
              :color="flag ? 'success' : undefined"
            />
          </td>
          <td class="text-muted">{{ profile.minimumSeeders }}</td>
          <td v-if="!props.readonly" class="text-end">
            <v-btn
              :icon="msEdit"
              size="small"
              variant="text"
              :aria-label="t('prowlarr.common.edit')"
              data-test="app-profile-edit"
              @click="edit(profile)"
            />
          </td>
        </tr>
      </tbody>
    </v-table>
  </v-card>

  <AdminDialog
    v-model="dialog.open"
    :title="
      dialog.id === null
        ? t('prowlarr.apps.profile_new_title')
        : fillLegacy(t('prowlarr.apps.profile_edit_title_tpl'), { NAME: form.name })
    "
    :error="dialog.error"
    :saving="dialog.saving"
    :max-width="480"
    @save="save"
  >
    <template v-if="dialog.id !== null" #extra>
      <v-btn color="error" variant="text" data-test="app-profile-delete" @click="askDelete">{{
        t('prowlarr.common.delete')
      }}</v-btn>
    </template>
    <v-text-field
      v-model="form.name"
      :label="t('prowlarr.apps.profile_name')"
      variant="outlined"
      density="compact"
      data-test="app-profile-name"
    />
    <v-switch
      v-model="form.enableRss"
      :label="t('prowlarr.apps.profile_rss')"
      color="service"
      density="compact"
      hide-details
    />
    <v-switch
      v-model="form.enableAutomaticSearch"
      :label="t('prowlarr.apps.profile_auto_search')"
      color="service"
      density="compact"
      hide-details
    />
    <v-switch
      v-model="form.enableInteractiveSearch"
      :label="t('prowlarr.apps.profile_interactive_search')"
      color="service"
      density="compact"
      hide-details
      class="mb-3"
    />
    <v-text-field
      :model-value="form.minimumSeeders"
      :label="t('prowlarr.apps.profile_min_seeders')"
      type="number"
      min="0"
      variant="outlined"
      density="compact"
      @update:model-value="
        form.minimumSeeders = Math.max(0, Number.parseInt(String($event), 10) || 0)
      "
    />
  </AdminDialog>
  <ConfirmDialog
    v-model="confirm.open.value"
    :message="confirm.message.value"
    danger
    @confirm="confirm.confirm"
  />
</template>

<style scoped>
.app-profiles__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 64px;
  padding: 12px 12px 12px 20px;
}
@media (max-width: 959px) {
  .app-profiles__head {
    padding-inline-start: 16px;
  }
}
.app-profiles__list {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.app-profiles__list > .hb-list-card__row {
  padding-inline: 16px 8px;
}
</style>
