<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Utilisateurs Seerr (`jellyseerr/users.html.twig`, routes n° 73, 75-77) :
// recherche, une carte par utilisateur comme pour Tracearr (`UserCard` : nom,
// e-mail, demandes, inscription, rôle), création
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
import { useDisplay } from 'vuetify';
import { apiErrorText } from '../../../app/api/error-text';
import { useFormat } from '../../../app/format';
import { fillLegacy } from '../../../app/legacy-template';
import { useNotifyStore } from '../../../app/stores/notify';
import ConfirmDialog from '../../../components/ConfirmDialog.vue';
import ResponsiveDialog from '../../../components/ResponsiveDialog.vue';
import EmptyState from '../../../components/EmptyState.vue';
import UserCard from '../../../components/ds/UserCard.vue';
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
    <div class="d-flex align-center flex-wrap ga-2 mb-3">
      <h2 class="text-title-medium">{{ t('jellyseerr.users.page_title') }}</h2>
      <v-chip size="small" variant="tonal">{{ (users.data.value?.users ?? []).length }}</v-chip>
      <v-spacer />
      <v-filter-field
        v-if="(users.data.value?.users ?? []).length > 6"
        v-model="search"
        :prepend-inner-icon="msSearch"
        :placeholder="t('jellyseerr.users.search_placeholder')"
        :aria-label="t('jellyseerr.users.search_placeholder')"
        density="compact"
        hide-details
        clearable
        class="seerr-users__search"
        data-test="seerr-users-search"
      />
    </div>
    <EmptyState
      v-if="(users.data.value?.users ?? []).length === 0"
      :icon="msGroup"
      :title="t('jellyseerr.users.empty')"
      inline
    />
    <div v-else class="seerr-users__grid">
      <UserCard
        v-for="user in shown"
        :key="user.id"
        :name="user.displayName || user.email || null"
        :subtitle="user.displayName ? (user.email ?? null) : null"
        :to="user.id !== 1 ? { name: 'seerr-user', params: { id: user.id } } : undefined"
        :label="user.displayName || user.email || ''"
        :stats="[
          {
            label: t('jellyseerr.users.col_requests'),
            value: String(field(user, 'requestCount', 0)),
          },
          {
            label: t('jellyseerr.users.col_registered'),
            value: field(user, 'createdAt', null)
              ? (format.date(field(user, 'createdAt', '')) ?? '—')
              : '—',
          },
        ]"
        data-test="seerr-user-row"
      >
        <template v-if="deletable(user)" #action>
          <v-btn
            :icon="msDelete"
            size="small"
            variant="text"
            color="error"
            :aria-label="t('jellyseerr.users.action_delete')"
            data-test="seerr-user-delete"
            @click.prevent.stop="
              deleteTarget = user;
              deleteOpen = true;
            "
          />
        </template>
        <div class="mt-3">
          <v-chip
            size="x-small"
            label
            :color="
              user.role === 'admin' ? 'error' : user.role === 'manager' ? 'warning' : undefined
            "
            >{{
              t(`jellyseerr.user_detail.role_${user.role === 'limited' ? 'user' : user.role}`)
            }}</v-chip
          >
        </div>
      </UserCard>
    </div>
    <p v-if="shown.length === 0 && (users.data.value?.users ?? []).length > 0" class="text-muted">
      {{ t('jellyseerr.users.no_match') }}
    </p>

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
.seerr-users__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}
.seerr-users__search {
  max-width: 260px;
}
</style>
