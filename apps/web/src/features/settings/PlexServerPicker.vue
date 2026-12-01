<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Configuration du service Plex par le compte Plex (lot 7.4) : « Se connecter
// à Plex » (flux PIN), puis choix d'un serveur dont le compte est propriétaire
// et d'une de ses adresses. Le choix remplit l'URL et le jeton du formulaire
// du service, enregistrés ensuite par son bouton habituel ; le jeton du compte
// Plex ne quitte jamais le serveur de Hubarr.
import {
  plexPinResponseSchema,
  plexServersResponseSchema,
  type PlexOwnedServer,
  type PlexServerConnection,
} from '@hubarr/shared';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from '../../app/api/client';
import { usePlexPin } from '../../app/plex-pin';
import { msOpenInNew } from '../../components/symbols';
import { plexLoginErrorKey } from '../auth/plex-login';

const emit = defineEmits<{ select: [value: { url: string; token: string }] }>();
const { t } = useI18n();

const found = ref<{ servers: PlexOwnedServer[]; shared: number } | null>(null);
const serverId = ref<string | null>(null);
const uri = ref<string | null>(null);

const plex = usePlexPin<{ servers: PlexOwnedServer[]; shared: number }>({
  pin: () => api.post('/api/admin/settings/plex/pin', {}, plexPinResponseSchema),
  check: async () => {
    const result = await api.post(
      '/api/admin/settings/plex/servers',
      {},
      plexServersResponseSchema,
    );
    return result.status === 'pending' ? null : result;
  },
  done: (result) => {
    found.value = result;
    serverId.value = result.servers[0]?.id ?? null;
  },
  errorKey: plexLoginErrorKey,
});

function connect(): void {
  found.value = null;
  void plex.start();
}

const server = computed(() => found.value?.servers.find((s) => s.id === serverId.value) ?? null);
// Première adresse du serveur choisi (locale d'abord, relais en dernier).
watch(server, (next) => (uri.value = next?.connections[0]?.uri ?? null), { immediate: true });
const connection = computed(() => server.value?.connections.find((c) => c.uri === uri.value));

const kind = (c: PlexServerConnection) => (c.relay ? 'relay' : c.local ? 'local' : 'remote');

function choose(): void {
  if (server.value === null || connection.value === undefined) return;
  emit('select', { url: connection.value.uri, token: server.value.accessToken });
  found.value = null;
}
</script>

<template>
  <div class="d-flex flex-column ga-2 mb-3" data-test="plex-setup">
    <div class="d-flex flex-wrap align-center ga-2">
      <v-btn
        variant="flat"
        color="plex"
        :append-icon="msOpenInNew"
        :loading="plex.state.value === 'waiting'"
        data-test="plex-setup-connect"
        @click="connect"
        >{{ t('admin.services.plex.connect') }}</v-btn
      >
      <span class="text-body-small text-muted">{{ t('admin.services.plex.hint') }}</span>
    </div>
    <div
      v-if="plex.state.value === 'waiting'"
      class="text-body-small text-muted d-flex flex-wrap align-center ga-2"
      role="status"
      data-test="plex-setup-waiting"
    >
      <span class="flex-grow-1">{{ t('login.plex.waiting') }}</span>
      <a
        v-if="plex.authUrl.value"
        :href="plex.authUrl.value"
        target="_blank"
        rel="noopener"
        data-test="plex-setup-open"
        >{{ t('login.plex.open') }}</a
      >
      <v-btn size="small" variant="text" @click="plex.cancel()">{{
        t('common.action.cancel')
      }}</v-btn>
    </div>
    <v-alert
      v-if="plex.error.value"
      type="error"
      variant="tonal"
      density="compact"
      role="alert"
      data-test="plex-setup-error"
      >{{ t(plex.error.value) }}</v-alert
    >

    <template v-if="found">
      <v-alert
        v-if="found.servers.length === 0"
        type="info"
        variant="tonal"
        density="compact"
        data-test="plex-setup-none"
        >{{ t('admin.services.plex.none') }}</v-alert
      >
      <template v-else>
        <v-select
          v-model="serverId"
          :items="found.servers"
          item-title="name"
          item-value="id"
          :label="t('admin.services.plex.server')"
          hide-details
          data-test="plex-setup-server"
        />
        <v-radio-group
          v-model="uri"
          :label="t('admin.services.plex.address')"
          hide-details
          data-test="plex-setup-address"
        >
          <v-radio
            v-for="c in server?.connections ?? []"
            :key="c.uri"
            :value="c.uri"
            :data-test="`plex-setup-uri-${kind(c)}`"
          >
            <template #label>
              <span class="text-break">{{ c.uri }}</span>
              <v-chip size="x-small" class="ms-2" :color="c.relay ? 'warning' : undefined">{{
                t(`admin.services.plex.kind.${kind(c)}`)
              }}</v-chip>
            </template>
          </v-radio>
        </v-radio-group>
        <v-alert
          v-if="connection?.relay"
          type="warning"
          variant="tonal"
          density="compact"
          data-test="plex-setup-relay"
          >{{ t('admin.services.plex.relay_warning') }}</v-alert
        >
        <div>
          <v-btn
            color="primary"
            variant="flat"
            :disabled="connection === undefined"
            data-test="plex-setup-use"
            @click="choose"
            >{{ t('admin.services.plex.use') }}</v-btn
          >
        </div>
      </template>
      <p v-if="found.shared > 0" class="text-body-small text-muted" data-test="plex-setup-shared">
        {{ t('admin.services.plex.shared', { count: found.shared }) }}
      </p>
    </template>
  </div>
</template>
