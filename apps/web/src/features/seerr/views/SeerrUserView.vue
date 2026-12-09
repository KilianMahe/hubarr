<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Fiche d'un utilisateur Seerr (`jellyseerr/user_detail.html.twig`, routes
// n° 74, 77-82) : onglets paramètres généraux (nom, e-mail, Discord, langue,
// régions, quotas), mot de passe (8 caractères, confirmation), permissions
// (arbre de l'original : parents, prérequis, 4K), notifications (Discord,
// Telegram, Pushbullet, Pushover), demandes récentes ; suppression. Retour
// à la liste au-dessus des onglets, comme sur la fiche Tracearr ; chaque
// formulaire a un bouton « Annuler » qui rétablit les valeurs enregistrées.
// Cinéma (design/cinema/DESIGN.md §4 bis, modèle Paramètres) : formulaires
// en cartes de réglages (`SettingsCard`, `SettingRow`), demandes récentes
// en liste en carte avec badge d'état.
import { SEERR_PERMISSION_TREE } from '@hubarr/shared';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { apiErrorText } from '../../../app/api/error-text';
import { useNotifyStore } from '../../../app/stores/notify';
import { fillLegacy } from '../../../app/legacy-template';
import ConfirmDialog from '../../../components/ConfirmDialog.vue';
import SettingRow from '../../../components/ds/SettingRow.vue';
import SettingsCard from '../../../components/ds/SettingsCard.vue';
import StatusChip from '../../../components/ds/StatusChip.vue';
import SubPageHead from '../../../components/ds/SubPageHead.vue';
import { msArrowBack } from '../../../components/symbols';
import SeerrPage from '../SeerrPage.vue';
import {
  STATUS_COLORS,
  STATUS_KEYS,
  field,
  permissionState,
  seerrApi,
  togglePermission,
  text,
} from '../seerr-api';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const notify = useNotifyStore();
const queryClient = useQueryClient();
const id = computed(() => Number(route.params.id));
const detail = useQuery({
  queryKey: computed(() => ['seerr', 'user', id.value]),
  queryFn: ({ signal }) => seerrApi.user(id.value, signal),
  retry: false,
});
const tab = ref('general');
interface GeneralForm {
  username: string | null;
  email: string | null;
  discordId: string | null;
  locale: string | null;
  discoverRegion: string | null;
  originalLanguage: string | null;
  streamingRegion: string | null;
  movieQuotaLimit: number | string | null;
  movieQuotaDays: number | string | null;
  tvQuotaLimit: number | string | null;
  tvQuotaDays: number | string | null;
}
interface NotifForm {
  discordId: string | null;
  telegramChatId: string | null;
  telegramSendSilently: boolean;
  pushbulletAccessToken: string | null;
  pushoverApplicationToken: string | null;
  pushoverUserKey: string | null;
}
const general = reactive<GeneralForm>({
  username: null,
  email: null,
  discordId: null,
  locale: null,
  discoverRegion: null,
  originalLanguage: null,
  streamingRegion: null,
  movieQuotaLimit: null,
  movieQuotaDays: null,
  tvQuotaLimit: null,
  tvQuotaDays: null,
});
const notifs = reactive<NotifForm>({
  discordId: null,
  telegramChatId: null,
  telegramSendSilently: false,
  pushbulletAccessToken: null,
  pushoverApplicationToken: null,
  pushoverUserKey: null,
});
const permissions = ref(0);
const password = ref('');
const confirm = ref('');
const deleteOpen = ref(false);
// Valeurs enregistrées de chaque formulaire, pour « Annuler » et l'état modifié.
const saved = reactive({ general: '', notifs: '' });
function resetGeneral(): void {
  const s = detail.data.value?.settings;
  Object.assign(general, {
    username: field<string | null>(s, 'username', null),
    email: field<string | null>(s, 'email', null),
    discordId: field<string | null>(s, 'discordId', null),
    locale: field<string | null>(s, 'locale', null),
    discoverRegion: field<string | null>(s, 'discoverRegion', null),
    originalLanguage: field<string | null>(s, 'originalLanguage', null),
    streamingRegion: field<string | null>(s, 'streamingRegion', null),
    movieQuotaLimit: field<number | null>(s, 'movieQuotaLimit', null),
    movieQuotaDays: field<number | null>(s, 'movieQuotaDays', null),
    tvQuotaLimit: field<number | null>(s, 'tvQuotaLimit', null),
    tvQuotaDays: field<number | null>(s, 'tvQuotaDays', null),
  });
  saved.general = JSON.stringify(general);
}
function resetNotifs(): void {
  const n = detail.data.value?.notifications;
  Object.assign(notifs, {
    discordId: field<string | null>(n, 'discordId', null),
    telegramChatId: field<string | null>(n, 'telegramChatId', null),
    telegramSendSilently: field<boolean>(n, 'telegramSendSilently', false),
    pushbulletAccessToken: field<string | null>(n, 'pushbulletAccessToken', null),
    pushoverApplicationToken: field<string | null>(n, 'pushoverApplicationToken', null),
    pushoverUserKey: field<string | null>(n, 'pushoverUserKey', null),
  });
  saved.notifs = JSON.stringify(notifs);
}
function resetPermissions(): void {
  permissions.value = detail.data.value?.user.permissions ?? 0;
}
function load(): void {
  if (!detail.data.value) return;
  resetGeneral();
  resetNotifs();
  resetPermissions();
}
watch(() => detail.data.value, load, { immediate: true });
const dirty = computed(() => ({
  general: JSON.stringify(general) !== saved.general,
  password: password.value !== '' || confirm.value !== '',
  perms: permissions.value !== (detail.data.value?.user.permissions ?? 0),
  notifs: JSON.stringify(notifs) !== saved.notifs,
}));
function cancelPassword(): void {
  password.value = '';
  confirm.value = '';
}
const regions = computed(() =>
  (detail.data.value?.regions ?? []).map((r) => ({
    value: text(r.iso_3166_1),
    title: text(r.english_name, r.name, r.iso_3166_1),
  })),
);
const languages = computed(() =>
  (detail.data.value?.languages ?? []).map((l) => ({
    value: text(l.iso_639_1),
    title: text(l.english_name, l.name, l.iso_639_1),
  })),
);

async function run(task: () => Promise<unknown>, after?: () => void): Promise<void> {
  try {
    await task();
    notify.success('jellyseerr.common.saved');
    after?.();
    await queryClient.invalidateQueries({ queryKey: ['seerr', 'user', id.value] });
  } catch (error) {
    notify.error('common.labels.text', {
      text: apiErrorText(error, t, 'jellyseerr.common.error_action_failed'),
    });
  }
}
const quotaNumber = (value: string | number | null | undefined) =>
  value === null || value === undefined || value === '' ? null : Number(value);
const saveGeneral = () =>
  run(() =>
    seerrApi.userAction(id.value, 'settings', {
      ...general,
      movieQuotaLimit: quotaNumber(general.movieQuotaLimit),
      movieQuotaDays: quotaNumber(general.movieQuotaDays),
      tvQuotaLimit: quotaNumber(general.tvQuotaLimit),
      tvQuotaDays: quotaNumber(general.tvQuotaDays),
    }),
  );
const passwordError = computed(() =>
  password.value === ''
    ? null
    : password.value.length < 8
      ? 'jellyseerr.user_detail.password_min_length'
      : password.value !== confirm.value
        ? 'jellyseerr.user_detail.password_mismatch'
        : null,
);
</script>

<template>
  <SeerrPage
    :title="
      detail.data.value
        ? text(detail.data.value.user.displayName, detail.data.value.user.email)
        : t('jellyseerr.users.page_title')
    "
    :loading="detail.isPending.value"
    :error="detail.isError.value"
  >
    <template v-if="detail.data.value" #actions>
      <v-btn
        color="error"
        variant="tonal"
        data-test="seerr-user-delete"
        @click="deleteOpen = true"
        >{{ t('jellyseerr.common.delete') }}</v-btn
      >
    </template>
    <template #top>
      <v-btn
        :to="{ name: 'seerr-users' }"
        :prepend-icon="msArrowBack"
        variant="text"
        size="small"
        class="mb-2 ms-n2"
        data-test="seerr-user-back"
        >{{ t('jellyseerr.nav.users') }}</v-btn
      >
    </template>
    <template v-if="detail.data.value">
      <v-tabs v-model="tab" class="mb-4">
        <v-tab value="general">{{ t('jellyseerr.user_detail.tab_general') }}</v-tab>
        <v-tab value="password">{{ t('jellyseerr.user_detail.tab_password') }}</v-tab>
        <v-tab value="perms" data-test="seerr-tab-perms">{{
          t('jellyseerr.user_detail.tab_perms')
        }}</v-tab>
        <v-tab value="notifs">{{ t('jellyseerr.user_detail.tab_notifs') }}</v-tab>
        <v-tab value="requests">{{ t('jellyseerr.user_detail.tab_requests') }}</v-tab>
      </v-tabs>
      <v-window v-model="tab">
        <v-window-item value="general">
          <div class="hb-stack hb-form">
            <SettingsCard :title="t('jellyseerr.user_detail.section_profile')">
              <SettingRow
                v-slot="{ labelId }"
                :title="t('jellyseerr.user_detail.field_display_name')"
              >
                <v-text-field
                  v-model="general.username"
                  :aria-labelledby="labelId"
                  density="compact"
                  hide-details="auto"
                />
              </SettingRow>
              <SettingRow v-slot="{ labelId }" :title="t('jellyseerr.user_detail.field_email')">
                <v-text-field
                  v-model="general.email"
                  :aria-labelledby="labelId"
                  density="compact"
                  hide-details="auto"
                />
              </SettingRow>
              <SettingRow
                v-slot="{ labelId }"
                :title="t('jellyseerr.user_detail.field_discord_id')"
              >
                <v-text-field
                  v-model="general.discordId"
                  :aria-labelledby="labelId"
                  density="compact"
                  hide-details="auto"
                />
              </SettingRow>
            </SettingsCard>
            <SettingsCard :title="t('jellyseerr.user_detail.section_regions_languages')">
              <SettingRow
                v-slot="{ labelId }"
                :title="t('jellyseerr.user_detail.discover_country')"
              >
                <v-select
                  v-model="general.discoverRegion"
                  :items="regions"
                  :aria-labelledby="labelId"
                  clearable
                  density="compact"
                  hide-details
                />
              </SettingRow>
              <SettingRow
                v-slot="{ labelId }"
                :title="t('jellyseerr.user_detail.discover_language')"
              >
                <v-select
                  v-model="general.originalLanguage"
                  :items="languages"
                  :aria-labelledby="labelId"
                  clearable
                  density="compact"
                  hide-details
                />
              </SettingRow>
              <SettingRow
                v-slot="{ labelId }"
                :title="t('jellyseerr.user_detail.streaming_country')"
              >
                <v-select
                  v-model="general.streamingRegion"
                  :items="regions"
                  :aria-labelledby="labelId"
                  clearable
                  density="compact"
                  hide-details
                />
              </SettingRow>
            </SettingsCard>
            <SettingsCard :title="t('jellyseerr.user_detail.section_quotas')">
              <SettingRow :title="t('jellyseerr.user_detail.movie_request_limit')">
                <div class="hb-field-pair">
                  <v-text-field
                    v-model="general.movieQuotaLimit"
                    :aria-label="t('jellyseerr.user_detail.movie_request_limit')"
                    type="number"
                    density="compact"
                    hide-details
                  />
                  <span>{{ t('jellyseerr.settings.settings_users.movies_every') }}</span>
                  <v-text-field
                    v-model="general.movieQuotaDays"
                    :aria-label="t('jellyseerr.user_detail.days')"
                    type="number"
                    density="compact"
                    hide-details
                  />
                  <span>{{ t('jellyseerr.user_detail.days') }}</span>
                </div>
              </SettingRow>
              <SettingRow :title="t('jellyseerr.user_detail.tv_request_limit')">
                <div class="hb-field-pair">
                  <v-text-field
                    v-model="general.tvQuotaLimit"
                    :aria-label="t('jellyseerr.user_detail.tv_request_limit')"
                    type="number"
                    density="compact"
                    hide-details
                  />
                  <span>{{ t('jellyseerr.settings.settings_users.tv_every') }}</span>
                  <v-text-field
                    v-model="general.tvQuotaDays"
                    :aria-label="t('jellyseerr.user_detail.days')"
                    type="number"
                    density="compact"
                    hide-details
                  />
                  <span>{{ t('jellyseerr.user_detail.days') }}</span>
                </div>
              </SettingRow>
            </SettingsCard>
            <div class="hb-form__actions">
              <v-btn
                variant="text"
                :disabled="!dirty.general"
                data-test="seerr-user-cancel"
                @click="resetGeneral"
                >{{ t('jellyseerr.common.cancel') }}</v-btn
              >
              <v-btn color="primary" data-test="seerr-user-save" @click="saveGeneral">{{
                t('jellyseerr.common.save_changes')
              }}</v-btn>
            </div>
          </div>
        </v-window-item>
        <v-window-item value="password">
          <div class="hb-stack hb-form">
            <SettingsCard
              :title="t('jellyseerr.user_detail.tab_password')"
              :description="t('jellyseerr.user_detail.password_warning')"
            >
              <SettingRow
                v-slot="{ labelId, helpId }"
                :title="t('jellyseerr.user_detail.new_password')"
                :help="t('jellyseerr.user_detail.placeholder_min8')"
              >
                <v-text-field
                  v-model="password"
                  :aria-labelledby="labelId"
                  :aria-describedby="helpId"
                  type="password"
                  autocomplete="new-password"
                  density="compact"
                  hide-details
                />
              </SettingRow>
              <SettingRow
                v-slot="{ labelId }"
                :title="t('jellyseerr.user_detail.confirm_password')"
              >
                <v-text-field
                  v-model="confirm"
                  :aria-labelledby="labelId"
                  type="password"
                  autocomplete="new-password"
                  density="compact"
                  hide-details="auto"
                  :error-messages="passwordError ? [t(passwordError)] : []"
                />
              </SettingRow>
            </SettingsCard>
            <div class="hb-form__actions">
              <v-btn
                variant="text"
                :disabled="!dirty.password"
                data-test="seerr-password-cancel"
                @click="cancelPassword"
                >{{ t('jellyseerr.common.cancel') }}</v-btn
              >
              <v-btn
                color="primary"
                :disabled="password === '' || passwordError !== null"
                @click="
                  run(() => seerrApi.userAction(id, 'password', { password }), cancelPassword)
                "
                >{{ t('jellyseerr.user_detail.save_password') }}</v-btn
              >
            </div>
          </div>
        </v-window-item>
        <v-window-item value="perms">
          <div class="hb-stack hb-form">
            <SettingsCard :title="t('jellyseerr.user_detail.tab_perms')" data-test="seerr-perms">
              <div class="pb-3">
                <template v-for="node in SEERR_PERMISSION_TREE" :key="node.bit">
                  <h4
                    v-if="
                      node.section &&
                      !permissionState(node.bit, permissions, detail.data.value.has4k).hidden
                    "
                    class="hb-micro-label mt-4 mb-1"
                  >
                    {{ t(`jellyseerr.user_detail.perms.${node.section}`) }}
                  </h4>
                  <v-checkbox
                    v-if="!permissionState(node.bit, permissions, detail.data.value.has4k).hidden"
                    :model-value="
                      permissionState(node.bit, permissions, detail.data.value.has4k).checked
                    "
                    :disabled="
                      permissionState(node.bit, permissions, detail.data.value.has4k).disabled
                    "
                    :label="t(`jellyseerr.user_detail.perms.${node.key}_label`)"
                    :messages="t(`jellyseerr.user_detail.perms.${node.key}_desc`)"
                    :class="{ 'ms-6': node.parent !== undefined }"
                    density="compact"
                    :data-test="`seerr-perm-${node.bit}`"
                    @update:model-value="permissions = togglePermission(permissions, node.bit)"
                  />
                </template>
              </div>
            </SettingsCard>
            <div class="hb-form__actions">
              <v-btn
                variant="text"
                :disabled="!dirty.perms"
                data-test="seerr-perms-cancel"
                @click="resetPermissions"
                >{{ t('jellyseerr.common.cancel') }}</v-btn
              >
              <v-btn
                color="primary"
                data-test="seerr-perms-save"
                @click="run(() => seerrApi.userAction(id, 'permissions', { permissions }))"
                >{{ t('jellyseerr.common.save_changes') }}</v-btn
              >
            </div>
          </div>
        </v-window-item>
        <v-window-item value="notifs">
          <div class="hb-stack hb-form">
            <SettingsCard :title="t('jellyseerr.user_detail.tab_notifs')">
              <SettingRow
                v-slot="{ labelId }"
                :title="t('jellyseerr.user_detail.notif_discord_id_label')"
              >
                <v-text-field
                  v-model="notifs.discordId"
                  :aria-labelledby="labelId"
                  density="compact"
                  hide-details="auto"
                />
              </SettingRow>
              <SettingRow
                v-slot="{ labelId }"
                :title="t('jellyseerr.user_detail.notif_telegram_id_label')"
              >
                <v-text-field
                  v-model="notifs.telegramChatId"
                  :aria-labelledby="labelId"
                  density="compact"
                  hide-details="auto"
                />
              </SettingRow>
              <SettingRow
                v-slot="{ labelId }"
                :title="t('jellyseerr.user_detail.notif_telegram_silent')"
                inline
              >
                <v-switch
                  v-model="notifs.telegramSendSilently"
                  :aria-labelledby="labelId"
                  color="primary"
                  hide-details
                />
              </SettingRow>
              <SettingRow
                v-slot="{ labelId }"
                :title="t('jellyseerr.user_detail.notif_pushbullet_label')"
              >
                <v-text-field
                  v-model="notifs.pushbulletAccessToken"
                  :aria-labelledby="labelId"
                  density="compact"
                  hide-details="auto"
                />
              </SettingRow>
              <SettingRow
                v-slot="{ labelId }"
                :title="t('jellyseerr.user_detail.notif_pushover_app_label')"
              >
                <v-text-field
                  v-model="notifs.pushoverApplicationToken"
                  :aria-labelledby="labelId"
                  density="compact"
                  hide-details="auto"
                />
              </SettingRow>
              <SettingRow
                v-slot="{ labelId }"
                :title="t('jellyseerr.user_detail.notif_pushover_user_label')"
              >
                <v-text-field
                  v-model="notifs.pushoverUserKey"
                  :aria-labelledby="labelId"
                  density="compact"
                  hide-details="auto"
                />
              </SettingRow>
            </SettingsCard>
            <div class="hb-form__actions">
              <v-btn
                variant="text"
                :disabled="!dirty.notifs"
                data-test="seerr-notifs-cancel"
                @click="resetNotifs"
                >{{ t('jellyseerr.common.cancel') }}</v-btn
              >
              <v-btn
                color="primary"
                @click="run(() => seerrApi.userAction(id, 'notifications', { ...notifs }))"
                >{{ t('jellyseerr.common.save_changes') }}</v-btn
              >
            </div>
          </div>
        </v-window-item>
        <v-window-item value="requests">
          <SubPageHead
            :title="t('jellyseerr.user_detail.tab_requests')"
            :count="detail.data.value.requests.length"
          />
          <ul class="hb-list-card" :aria-label="t('jellyseerr.user_detail.tab_requests')">
            <li
              v-for="request in detail.data.value.requests"
              :key="request.id"
              class="hb-list-card__row"
            >
              <div class="hb-list-card__main hb-list-card__title">
                <span class="text-truncate">{{
                  request.tmdb?.title ??
                  fillLegacy(t('jellyseerr.index.edit_request_fallback_tpl'), { ID: request.id })
                }}</span>
              </div>
              <StatusChip
                :color="STATUS_COLORS[request.displayStatus]"
                :label="t(STATUS_KEYS[request.displayStatus] ?? 'common.labels.unknown')"
              />
            </li>
            <li v-if="detail.data.value.requests.length === 0" class="hb-list-card__empty">
              {{ t('jellyseerr.user_detail.no_requests') }}
            </li>
          </ul>
        </v-window-item>
      </v-window>
    </template>
    <ConfirmDialog
      v-model="deleteOpen"
      :message="t('jellyseerr.common.confirm_delete_user_irreversible')"
      :confirm-label="t('jellyseerr.common.delete')"
      danger
      @confirm="
        run(
          () => seerrApi.userAction(id, 'delete'),
          () => router.push({ name: 'seerr-users' }),
        )
      "
    />
  </SeerrPage>
</template>
