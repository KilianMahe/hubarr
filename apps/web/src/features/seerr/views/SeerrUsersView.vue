<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Utilisateurs Seerr (`jellyseerr/users.html.twig`, routes n° 73, 75-77 ;
// design/cinema/DESIGN.md §4 bis, modèle Demandes) : en-tête SubPageHead
// avec compteur et recherche, une ligne par utilisateur dans une liste en
// carte (avatar, nom lien, rôle, e-mail, demandes, inscription), création
// d'un utilisateur local, import depuis Jellyfin (utilisateurs non encore
// importés), suppression confirmée (ni le propriétaire ni un admin), lien
// vers la fiche. Sur mobile, création et import passent dans un menu ⋮.
import type { SeerrUser } from '@hubarr/shared';
import {
  msDelete,
  msGroup,
  msInput,
  msMoreVert,
  msPersonAdd,
  msSearch,
} from '../../../components/symbols';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { avatarColor, initials } from '../../../app/avatar';
import { apiErrorText } from '../../../app/api/error-text';
import { useFormat } from '../../../app/format';
import { fillLegacy } from '../../../app/legacy-template';
import { useNotifyStore } from '../../../app/stores/notify';
import ConfirmDialog from '../../../components/ConfirmDialog.vue';
import ResponsiveDialog from '../../../components/ResponsiveDialog.vue';
import EmptyState from '../../../components/EmptyState.vue';
import MetaLine from '../../../components/ds/MetaLine.vue';
import StatusChip from '../../../components/ds/StatusChip.vue';
import SubPageHead from '../../../components/ds/SubPageHead.vue';
import SeerrPage from '../SeerrPage.vue';
import { field, seerrApi, text } from '../seerr-api';

const { t } = useI18n();
const format = useFormat();
const { smAndDown } = useDisplay();
const notify = useNotifyStore();
const queryClient = useQueryClient();
const users = useQuery({
  queryKey: ['seerr', 'users'],
  queryFn: ({ signal }) => seerrApi.users(signal),
  retry: false,
});
const search = ref('');
const shown = computed(() => {
  const needle = search.value.trim().toLowerCase();
  return (users.data.value?.users ?? []).filter(
    (u) =>
      needle === '' || `${u.displayName ?? ''} ${u.email ?? ''}`.toLowerCase().includes(needle),
  );
});
const router = useRouter();
const userTo = (u: SeerrUser) => ({ name: 'seerr-user', params: { id: u.id } });
/** Rôle Seerr : admin en danger, gestionnaire en avertissement, utilisateur neutre. */
const ROLE_COLORS: Record<string, string | undefined> = { admin: 'error', manager: 'warning' };
const roleLabel = (u: SeerrUser) =>
  t(`jellyseerr.user_detail.role_${u.role === 'limited' ? 'user' : u.role}`);
const deletable = (u: SeerrUser) =>
  u.id !== 1 && u.role !== 'admin' && ((u.permissions ?? 0) & (4 | 8)) === 0;

async function run(task: () => Promise<unknown>): Promise<boolean> {
  try {
    await task();
    notify.success('jellyseerr.common.saved');
    await queryClient.invalidateQueries({ queryKey: ['seerr'] });
    return true;
  } catch (error) {
    notify.error('common.labels.text', {
      text: apiErrorText(error, t, 'jellyseerr.common.error_action_failed'),
    });
    return false;
  }
}

const deleteTarget = ref<SeerrUser | null>(null);
const deleteOpen = ref(false);

const createOpen = ref(false);
const email = ref('');
const password = ref('');
async function create(): Promise<void> {
  if (await run(() => seerrApi.createUser(email.value, password.value))) {
    createOpen.value = false;
    email.value = '';
    password.value = '';
  }
}

const importOpen = ref(false);
const selected = ref<string[]>([]);
const jellyfin = useQuery({
  queryKey: ['seerr', 'jellyfin-users'],
  queryFn: ({ signal }) => seerrApi.jellyfinUsers(signal),
  enabled: importOpen,
  retry: false,
});
async function importUsers(): Promise<void> {
  if (await run(() => seerrApi.importJellyfin(selected.value))) {
    importOpen.value = false;
    selected.value = [];
  }
}
</script>

<template>
  <SeerrPage
    :title="t('jellyseerr.users.page_title')"
    :loading="users.isPending.value"
    :error="users.isError.value"
  >
    <template #actions>
      <!-- Sur mobile, un menu ⋮ : deux boutons à libellé ne tiennent pas à côté du titre. -->
      <v-menu v-if="smAndDown" location="bottom end">
        <template #activator="{ props: menu }">
          <v-btn
            v-bind="menu"
            :icon="msMoreVert"
            variant="text"
            :aria-label="t('common.action.more_actions')"
            data-test="seerr-users-more"
          />
        </template>
        <v-list density="compact">
          <v-list-item
            :prepend-icon="msPersonAdd"
            :title="t('jellyseerr.users.create_user')"
            data-test="seerr-user-create"
            @click="createOpen = true"
          />
          <v-list-item
            :prepend-icon="msInput"
            :title="t('jellyseerr.users.import_jellyfin')"
            data-test="seerr-user-import"
            @click="importOpen = true"
          />
        </v-list>
      </v-menu>
      <template v-else>
        <v-btn
          :prepend-icon="msPersonAdd"
          variant="tonal"
          data-test="seerr-user-create"
          @click="createOpen = true"
          >{{ t('jellyseerr.users.create_user') }}</v-btn
        >
        <v-btn
          :prepend-icon="msInput"
          variant="tonal"
          data-test="seerr-user-import"
          @click="importOpen = true"
          >{{ t('jellyseerr.users.import_jellyfin') }}</v-btn
        >
      </template>
    </template>
    <SubPageHead
      :title="t('jellyseerr.users.page_title')"
      :count="(users.data.value?.users ?? []).length"
    >
      <v-filter-field
        v-if="(users.data.value?.users ?? []).length > 6"
        v-model="search"
        :prepend-inner-icon="msSearch"
        :placeholder="t('jellyseerr.users.search_placeholder')"
        :aria-label="t('jellyseerr.users.search_placeholder')"
        density="compact"
        hide-details
        clearable
        class="hb-search-field"
        data-test="seerr-users-search"
      />
    </SubPageHead>
    <EmptyState
      v-if="(users.data.value?.users ?? []).length === 0"
      :icon="msGroup"
      :title="t('jellyseerr.users.empty')"
      inline
    />
    <ul v-else class="hb-list-card" :aria-label="t('jellyseerr.users.page_title')">
      <li
        v-for="user in shown"
        :key="user.id"
        class="hb-list-card__row"
        :class="{ 'hb-list-card__row--clickable': user.id !== 1 }"
        :data-linked="user.id !== 1"
        data-test="seerr-user-row"
        @click="user.id !== 1 && router.push(userTo(user))"
      >
        <v-avatar
          :color="avatarColor(user.displayName || user.email)"
          size="40"
          class="seerr-users__avatar"
          aria-hidden="true"
          >{{ initials(user.displayName || user.email) }}</v-avatar
        >
        <div class="hb-list-card__main">
          <div class="hb-list-card__title">
            <RouterLink
              v-if="user.id !== 1"
              :to="userTo(user)"
              class="hb-list-card__link"
              data-test="user-card-name"
              @click.stop
              >{{ user.displayName || user.email || '—' }}</RouterLink
            >
            <span v-else class="text-truncate" data-test="user-card-name">{{
              user.displayName || user.email || '—'
            }}</span>
            <StatusChip :label="roleLabel(user)" :color="ROLE_COLORS[user.role]" />
          </div>
          <div v-if="user.displayName && user.email" class="hb-list-card__meta text-truncate">
            {{ user.email }}
          </div>
          <MetaLine class="hb-list-card__meta">
            <span
              >{{ t('jellyseerr.users.col_requests') }}
              <span class="num">{{ field(user, 'requestCount', 0) }}</span></span
            >
            <span v-if="field(user, 'createdAt', null)"
              >{{ t('jellyseerr.users.col_registered') }}
              <span class="num">{{ format.date(field(user, 'createdAt', '')) }}</span></span
            >
          </MetaLine>
        </div>
        <div v-if="deletable(user)" class="hb-list-card__actions">
          <v-btn
            :icon="msDelete"
            variant="text"
            color="error"
            :aria-label="t('jellyseerr.users.action_delete')"
            data-test="seerr-user-delete"
            @click.stop="
              deleteTarget = user;
              deleteOpen = true;
            "
          />
        </div>
      </li>
      <li v-if="shown.length === 0" class="hb-list-card__empty">
        {{ t('jellyseerr.users.no_match') }}
      </li>
    </ul>

    <ConfirmDialog
      v-model="deleteOpen"
      :message="
        fillLegacy(t('jellyseerr.common.confirm_delete_user_tpl'), {
          NAME: deleteTarget?.displayName ?? '',
        })
      "
      :confirm-label="t('jellyseerr.common.delete')"
      danger
      @confirm="deleteTarget && run(() => seerrApi.userAction(deleteTarget!.id, 'delete'))"
    />

    <ResponsiveDialog
      v-model="createOpen"
      :title="t('jellyseerr.users.create_user_modal_title')"
      :max-width="460"
    >
      <v-text-field
        v-model="email"
        :label="t('jellyseerr.users.email_required_label')"
        :placeholder="t('jellyseerr.users.email_placeholder')"
        type="email"
        density="compact"
        data-test="seerr-create-email"
      />
      <v-text-field
        v-model="password"
        :label="t('jellyseerr.users.password_label')"
        type="password"
        density="compact"
        data-test="seerr-create-password"
      />
      <template #actions>
        <v-btn variant="text" @click="createOpen = false">{{
          t('jellyseerr.common.cancel')
        }}</v-btn>
        <v-btn color="service" variant="flat" data-test="seerr-create-submit" @click="create">{{
          t('jellyseerr.users.create_btn')
        }}</v-btn>
      </template>
    </ResponsiveDialog>

    <ResponsiveDialog
      v-model="importOpen"
      :title="t('jellyseerr.users.import_modal_title')"
      :max-width="520"
    >
      <v-progress-linear v-if="jellyfin.isPending.value" indeterminate color="service" />
      <p v-else-if="(jellyfin.data.value?.users ?? []).length === 0" class="text-muted">
        {{ t('jellyseerr.users.all_jellyfin_imported') }}
      </p>
      <template v-else>
        <p class="text-body-small text-muted mb-2">
          {{ t('jellyseerr.users.select_users_to_import') }}
        </p>
        <v-checkbox
          v-for="user in jellyfin.data.value?.users ?? []"
          :key="text(user.id)"
          v-model="selected"
          :value="text(user.id)"
          :label="text(user.username, user.id)"
          density="compact"
          hide-details
          data-test="seerr-import-user"
        />
      </template>
      <template #actions>
        <v-btn variant="text" @click="importOpen = false">{{
          t('jellyseerr.common.cancel')
        }}</v-btn>
        <v-btn
          color="service"
          variant="flat"
          :disabled="selected.length === 0"
          data-test="seerr-import-submit"
          @click="importUsers"
          >{{ t('jellyseerr.users.import_btn') }}</v-btn
        >
      </template>
    </ResponsiveDialog>
  </SeerrPage>
</template>

<style scoped>
.seerr-users__avatar {
  font-weight: 700;
}
</style>
