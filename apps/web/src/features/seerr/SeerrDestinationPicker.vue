<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Sélecteur « Destination » d'une demande (refonte « Salle de contrôle »,
// DESIGN.md §4 Demandes) : un seul champ « ● Serveur · Profil ». La liste
// regroupe les profils par serveur Seerr (repère de couleur, « par défaut »,
// 4K) ; menu sur grand écran, feuille du bas sur mobile (§4 bis), où le
// libellé « Vers » passe dans le champ.
import type { SeerrDestinationServer } from '@hubarr/shared';
import { instanceColor } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { VBottomSheet, VMenu } from 'vuetify/components';
import { useHubarrTheme } from '../../app/theme/controller';
import DialogTitle from '../../components/DialogTitle.vue';
import ServiceDot from '../../components/ds/ServiceDot.vue';
import { msCheck, msKeyboardArrowDown } from '../../components/symbols';
import type { SeerrDestination } from './seerr-api';

const model = defineModel<SeerrDestination | null>({ required: true });
const props = defineProps<{
  kind: 'radarr' | 'sonarr';
  servers: readonly SeerrDestinationServer[];
  loading?: boolean;
  disabled?: boolean;
}>();
const { t } = useI18n();
const { smAndDown } = useDisplay();
const theme = useHubarrTheme();
const open = ref(false);

const rows = computed(() =>
  props.servers.map((srv, index) => ({
    ...srv,
    color: instanceColor(props.kind, index, theme.dark.value),
  })),
);
const current = computed(() => {
  const value = model.value;
  if (value === null) return null;
  const server = rows.value.find((srv) => srv.id === value.serverId);
  if (server === undefined) return null;
  return {
    server,
    profile: server.profiles.find((p) => p.id === value.profileId)?.name ?? null,
  };
});
function pick(serverId: number, profileId: number): void {
  model.value = { serverId, profileId };
  open.value = false;
}
</script>

<template>
  <div class="seerr-dest" :class="{ 'seerr-dest--mobile': smAndDown }">
    <div v-if="!smAndDown" class="seerr-dest__label">{{ t('jellyseerr.index.destination') }}</div>
    <component
      :is="smAndDown ? VBottomSheet : VMenu"
      v-model="open"
      :disabled="disabled || servers.length === 0"
      v-bind="smAndDown ? {} : { location: 'bottom start', maxHeight: 360 }"
    >
      <template #activator="{ props: activator }">
        <button
          type="button"
          v-bind="activator"
          class="seerr-dest__field"
          :disabled="disabled || servers.length === 0"
          :aria-label="t('jellyseerr.index.destination')"
          data-test="seerr-destination"
        >
          <span v-if="smAndDown" class="seerr-dest__to">{{
            t('jellyseerr.index.destination_to')
          }}</span>
          <template v-if="current">
            <ServiceDot :color="current.server.color" />
            <span class="seerr-dest__server text-truncate">{{ current.server.name }}</span>
            <span v-if="current.profile" class="seerr-dest__profile text-truncate"
              >· {{ current.profile }}</span
            >
          </template>
          <span v-else class="seerr-dest__empty">{{
            loading ? t('jellyseerr.common.loading') : t('jellyseerr.index.no_destination')
          }}</span>
          <v-icon :icon="msKeyboardArrowDown" size="18" class="seerr-dest__chevron" />
        </button>
      </template>
      <v-card min-width="280">
        <DialogTitle
          v-if="smAndDown"
          :title="t('jellyseerr.index.destination')"
          @close="open = false"
        />
        <v-list density="compact" data-test="seerr-destination-list">
          <template v-for="srv in rows" :key="srv.id">
            <v-list-subheader>
              <span class="d-inline-flex align-center ga-2">
                <ServiceDot :color="srv.color" />{{ srv.name }}
                <span v-if="srv.is4k" class="seerr-dest__tag mono">4K</span>
                <span v-if="srv.isDefault" class="text-faint">{{
                  t('jellyseerr.index.default_server')
                }}</span>
              </span>
            </v-list-subheader>
            <v-list-item
              v-for="profile in srv.profiles"
              :key="`${srv.id}-${profile.id}`"
              :active="model?.serverId === srv.id && model?.profileId === profile.id"
              :data-test="`seerr-destination-${srv.id}-${profile.id}`"
              @click="pick(srv.id, profile.id)"
            >
              <v-list-item-title>{{ profile.name }}</v-list-item-title>
              <template
                v-if="model?.serverId === srv.id && model?.profileId === profile.id"
                #append
              >
                <v-icon :icon="msCheck" size="18" />
              </template>
            </v-list-item>
          </template>
        </v-list>
      </v-card>
    </component>
  </div>
</template>

<style scoped>
.seerr-dest {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.seerr-dest__label,
.seerr-dest__to {
  color: rgb(var(--v-theme-faint));
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}
.seerr-dest__to {
  margin-inline-end: 4px;
}
.seerr-dest__field {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 40px;
  padding: 0 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 10px;
  background: rgb(var(--v-theme-control));
  color: inherit;
  font-size: 0.875rem;
  text-align: start;
  cursor: pointer;
}
.seerr-dest--mobile .seerr-dest__field {
  height: 48px;
}
.seerr-dest__field:disabled {
  cursor: default;
  opacity: 0.6;
}
.seerr-dest__field:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 1px;
}
.seerr-dest__server {
  font-weight: 500;
}
.seerr-dest__profile,
.seerr-dest__empty {
  color: rgb(var(--v-theme-muted));
}
.seerr-dest__chevron {
  margin-inline-start: auto;
  color: rgb(var(--v-theme-muted));
}
.seerr-dest__tag {
  padding: 0 4px;
  border-radius: 4px;
  background: rgb(var(--v-theme-surface-alt));
  font-size: 0.6875rem;
}
</style>
