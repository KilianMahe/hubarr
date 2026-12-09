<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Ligne d'une demande Seerr (design/cinema/DESIGN.md §4 Demandes,
// `PC-Demandes`, `B2-Demandes`, `B2-Demandes-Attente`) : affiche (52 × 78 sur
// PC, 56 × 84 sur mobile), titre, méta (type, année, « demandé en 4K »),
// demandeur (avatar + délai). Demande en attente : sélecteur « Destination »
// (serveur · profil, prérempli) puis Refuser (danger, contour) / Approuver
// (primaire). Sinon : badge d'état de 24 px sur PC, point + libellé sur
// mobile. Modifier, relancer et supprimer sont dans le menu « ⋯ » (44 px).
// Sur mobile : carte, destination et boutons de 48 px pleine largeur.
import type { SeerrDestinationServer, SeerrRequest } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { vWrite } from '../../app/access';
import { relativeTime } from '../../app/format';
import { fillLegacy } from '../../app/legacy-template';
import StatusChip from '../../components/ds/StatusChip.vue';
import StatusDot from '../../components/ds/StatusDot.vue';
import { STATUS_COLORS } from '../../components/ds/status';
import { msCheck, msDelete, msEdit, msMoreVert, msRefresh } from '../../components/symbols';
import SeerrDestinationPicker from './SeerrDestinationPicker.vue';
import {
  REQUEST_STATUS_KINDS,
  STATUS_KEYS,
  field,
  tmdbImage,
  type SeerrDestination,
} from './seerr-api';

const destination = defineModel<SeerrDestination | null>('destination', { required: true });
const props = defineProps<{
  request: SeerrRequest;
  servers: readonly SeerrDestinationServer[];
  serversLoading?: boolean;
  busy: string | null;
  /** Instant de référence du délai « il y a … » (ms). */
  now: number;
}>();
const emit = defineEmits<{
  approve: [];
  decline: [];
  retry: [];
  edit: [];
  delete: [];
}>();
const { t, locale } = useI18n();
const { smAndDown } = useDisplay();

const pending = computed(() => props.request.displayStatus === 'pending');
const kind = computed(() => (props.request.type === 'tv' ? 'sonarr' : 'radarr'));
const title = computed(
  () =>
    props.request.tmdb?.title ??
    fillLegacy(t('jellyseerr.index.edit_request_fallback_tpl'), { ID: props.request.id }),
);
const meta = computed(() =>
  [
    t(props.request.type === 'tv' ? 'jellyseerr.common.tv' : 'jellyseerr.common.movie'),
    props.request.tmdb?.releaseDate ? props.request.tmdb.releaseDate.slice(0, 4) : null,
    field<boolean>(props.request, 'is4k', false) ? t('jellyseerr.index.requested_4k') : null,
  ].filter((part) => part !== null),
);
const requester = computed(() =>
  field<string>(field(props.request, 'requestedBy', {}), 'displayName', '—'),
);
const initial = computed(() => requester.value.charAt(0).toUpperCase());
const ago = computed(() => {
  const createdAt = Date.parse(field<string>(props.request, 'createdAt', ''));
  return Number.isNaN(createdAt) ? null : relativeTime(createdAt, props.now, locale.value);
});
const poster = computed(() => tmdbImage(props.request.tmdb?.posterPath));
const statusKind = computed(
  () => REQUEST_STATUS_KINDS[props.request.displayStatus] ?? 'unmonitored',
);
const statusLabel = computed(() =>
  t(STATUS_KEYS[props.request.displayStatus] ?? 'common.labels.unknown'),
);
const canRetry = computed(() => ['processing', 'approved'].includes(props.request.displayStatus));
</script>

<template>
  <div class="seerr-row" :class="{ 'seerr-row--mobile': smAndDown }" data-test="seerr-request">
    <div class="seerr-row__head">
      <div class="seerr-row__poster">
        <img v-if="poster" :src="poster" alt="" loading="lazy" />
      </div>
      <div class="seerr-row__body">
        <div class="seerr-row__title text-truncate" :title="title">{{ title }}</div>
        <div class="seerr-row__meta">{{ meta.join(' · ') }}</div>
        <div class="seerr-row__who">
          <span class="seerr-row__avatar" aria-hidden="true">{{ initial }}</span>
          <span class="text-truncate">{{ ago ? `${requester} · ${ago}` : requester }}</span>
        </div>
      </div>
      <v-menu location="bottom end">
        <template #activator="{ props: menu }">
          <v-btn
            v-write
            v-bind="menu"
            :icon="msMoreVert"
            :variant="smAndDown ? 'outlined' : 'text'"
            class="seerr-row__more"
            :aria-label="t('jellyseerr.index.more_actions')"
            data-test="seerr-more"
          />
        </template>
        <v-list density="compact">
          <v-list-item :prepend-icon="msEdit" data-test="seerr-edit" @click="emit('edit')">
            <v-list-item-title>{{ t('jellyseerr.common.edit') }}</v-list-item-title>
          </v-list-item>
          <v-list-item
            v-if="canRetry"
            :prepend-icon="msRefresh"
            data-test="seerr-retry"
            @click="emit('retry')"
          >
            <v-list-item-title>{{ t('common.action.retry') }}</v-list-item-title>
          </v-list-item>
          <v-list-item
            :prepend-icon="msDelete"
            base-color="error"
            data-test="seerr-delete"
            @click="emit('delete')"
          >
            <v-list-item-title>{{ t('jellyseerr.common.delete') }}</v-list-item-title>
          </v-list-item>
        </v-list>
      </v-menu>
    </div>

    <template v-if="pending">
      <SeerrDestinationPicker
        v-model="destination"
        v-write
        :kind="kind"
        :servers="servers"
        :loading="serversLoading"
        class="seerr-row__dest"
      />
      <div class="seerr-row__actions">
        <v-btn
          v-write
          variant="outlined"
          color="error"
          class="seerr-row__decline"
          :loading="busy === `${request.id}-decline`"
          data-test="seerr-decline"
          @click="emit('decline')"
          >{{ t('jellyseerr.common.decline') }}</v-btn
        >
        <v-btn
          v-write
          color="primary"
          variant="flat"
          :prepend-icon="smAndDown ? msCheck : undefined"
          :loading="busy === `${request.id}-approve`"
          data-test="seerr-approve"
          @click="emit('approve')"
          >{{ t('jellyseerr.common.approve') }}</v-btn
        >
      </div>
    </template>
    <StatusDot
      v-else-if="smAndDown"
      :status="statusKind"
      :label="statusLabel"
      :size="7"
      class="seerr-row__status"
      data-test="seerr-request-status"
    />
    <StatusChip
      v-else
      :color="STATUS_COLORS[statusKind]"
      :label="statusLabel"
      class="seerr-row__status"
      data-test="seerr-request-status"
    />
  </div>
</template>

<style scoped>
/* Grand écran : affiche + texte | destination ou état | actions | ⋯ sur une
   ligne, padding 12 20, lignes séparées par `border`. */
.seerr-row {
  display: grid;
  align-items: center;
  gap: 8px 20px;
  padding: 12px 20px;
}
.seerr-row + .seerr-row {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.seerr-row__head {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
}
.seerr-row__poster {
  flex: none;
  width: 52px;
  aspect-ratio: 2 / 3;
  overflow: hidden;
  border-radius: 8px;
  background: rgb(var(--v-theme-surface-alt));
}
.seerr-row__poster img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.seerr-row__body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.seerr-row__title {
  font-size: 1rem;
  font-weight: 700;
}
.seerr-row__meta,
.seerr-row__who {
  color: rgb(var(--v-theme-muted));
  font-size: 0.8125rem;
}
.seerr-row__who {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  margin-top: 4px;
}
/* Avatar du demandeur : 22 px (24 sur mobile), `surfaceActive` / `info`. */
.seerr-row__avatar {
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: rgb(var(--v-theme-surface-active));
  color: rgb(var(--v-theme-info));
  font-size: 0.6875rem;
  font-weight: 700;
}
/* Le menu « ⋯ » est rangé dans l'en-tête ; sur grand écran, il passe en fin de ligne. */
.seerr-row:not(.seerr-row--mobile) .seerr-row__head {
  display: contents;
}
.seerr-row:not(.seerr-row--mobile) {
  grid-template-columns: 52px minmax(0, 1fr) minmax(220px, 300px) auto auto;
}
.seerr-row:not(.seerr-row--mobile) .seerr-row__more {
  grid-column: 5;
  grid-row: 1;
}
.seerr-row:not(.seerr-row--mobile) .seerr-row__dest,
.seerr-row:not(.seerr-row--mobile) .seerr-row__status {
  grid-column: 3;
  grid-row: 1;
}
.seerr-row:not(.seerr-row--mobile) .seerr-row__status {
  justify-self: end;
}
.seerr-row:not(.seerr-row--mobile) .seerr-row__actions {
  grid-column: 4;
  grid-row: 1;
}
.seerr-row__actions {
  display: flex;
  gap: 8px;
}

/* Mobile : carte, destination puis Refuser / Approuver de 48 px pleine largeur. */
.seerr-row--mobile {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 14px;
  padding: var(--hb-card-padding);
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-card);
  background: rgb(var(--v-theme-surface));
}
.seerr-row--mobile + .seerr-row--mobile {
  margin-top: 12px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.seerr-row--mobile .seerr-row__head {
  align-items: flex-start;
  gap: 14px;
}
.seerr-row--mobile .seerr-row__poster {
  width: 56px;
  border-radius: 10px;
}
.seerr-row--mobile .seerr-row__title {
  font-family: var(--hb-font-heading);
}
.seerr-row--mobile .seerr-row__avatar {
  width: 24px;
  height: 24px;
}
.seerr-row--mobile .seerr-row__status {
  font-size: 0.8125rem;
  font-weight: 600;
}
.seerr-row--mobile .seerr-row__actions > * {
  flex: 1 1 0;
  --v-btn-height: var(--hb-filter-height);
}
</style>
