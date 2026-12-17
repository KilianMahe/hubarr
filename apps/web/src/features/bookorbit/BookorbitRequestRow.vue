<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Ligne d'une demande de livre BookOrbit (#509), composée comme celle des
// demandes Seerr (design/cinema/DESIGN.md §4 Demandes, `PC-Demandes`,
// `B2-Demandes-Attente`) : couverture (celle du livre BookOrbit une fois la
// demande satisfaite, sinon l'icône du type), titre, méta (type, année,
// série, langue), demandeur et délai, note du demandeur. Demande en attente
// et décision possible : sélecteur « Bibliothèque » (prérempli) puis
// Refuser (danger, contour) / Approuver (primaire). Sinon : badge d'état
// (point + libellé sur mobile) et détail (progression du téléchargement,
// raison d'un échec, note d'un refus). Sur mobile : carte, sélecteur et
// boutons de 48 px pleine largeur.
import type { BookorbitLibrary, BookorbitRequest } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { relativeTime } from '../../app/format';
import StatusChip from '../../components/ds/StatusChip.vue';
import StatusDot from '../../components/ds/StatusDot.vue';
import { STATUS_COLORS } from '../../components/ds/status';
import { msCheck, msHeadphones, msMenuBook } from '../../components/symbols';
import { bookorbitCoverById } from './bookorbit-api';
import { REQUEST_STATUS_KINDS, requestMeta } from './bookorbit-requests';
import { bookorbitBookRoute } from './library';

const library = defineModel<number | null>('library', { required: true });
const props = defineProps<{
  request: BookorbitRequest;
  libraries: readonly BookorbitLibrary[];
  /** Le compte et la clé BookOrbit peuvent décider. */
  canDecide: boolean;
  busy: string | null;
  /** Instant de référence du délai « il y a … » (ms). */
  now: number;
}>();
const emit = defineEmits<{ approve: []; reject: [] }>();
const { t, locale } = useI18n();
const { smAndDown } = useDisplay();

const deciding = computed(() => props.canDecide && props.request.status === 'pending');
const cover = computed(() => bookorbitCoverById(props.request.bookId));
const meta = computed(() => [
  t(`dashboard.bookorbit.kind.${props.request.kind}`),
  ...requestMeta(props.request),
]);
const authors = computed(() => props.request.authors.join(', '));
const initial = computed(() => props.request.requester.charAt(0).toUpperCase());
const ago = computed(() => {
  const created = Date.parse(props.request.createdAt);
  return Number.isNaN(created) ? null : relativeTime(created, props.now, locale.value);
});
const statusKind = computed(() => REQUEST_STATUS_KINDS[props.request.status]);
const statusLabel = computed(() => t(`requests.bookorbit.status.${props.request.status}`));
/** Détail sous la méta : téléchargement en cours, raison d'un échec, décision. */
const detail = computed((): string | null => {
  const { request } = props;
  if (
    request.download !== null &&
    ['grabbed', 'downloading', 'importing'].includes(request.status)
  ) {
    return t('requests.bookorbit.download', {
      progress: Math.round(request.download.progress),
      release: request.download.release,
    });
  }
  if (request.status === 'failed' || request.status === 'needs_review') return request.reason;
  if (request.status === 'rejected' && request.decidedBy !== null) {
    return request.decisionNote === null
      ? t('requests.bookorbit.rejected_by', { name: request.decidedBy })
      : t('requests.bookorbit.rejected_by_note', {
          name: request.decidedBy,
          note: request.decisionNote,
        });
  }
  if (request.status === 'approved' && request.decidedBy !== null) {
    return t('requests.bookorbit.approved_by', { name: request.decidedBy });
  }
  return null;
});
const libraryItems = computed(() =>
  props.libraries.map((row) => ({ value: row.id, title: row.name })),
);
</script>

<template>
  <div
    class="bo-request"
    :class="{ 'bo-request--mobile': smAndDown }"
    data-test="bookorbit-request"
    :data-status="request.status"
  >
    <div class="bo-request__head">
      <div class="bo-request__cover">
        <img v-if="cover" :src="cover" alt="" loading="lazy" />
        <v-icon
          v-else
          :icon="request.kind === 'audiobook' ? msHeadphones : msMenuBook"
          size="22"
          color="muted"
        />
      </div>
      <div class="bo-request__body">
        <router-link
          v-if="request.bookId !== null"
          :to="bookorbitBookRoute(request.bookId)"
          class="bo-request__title bo-request__title--link text-truncate"
          :title="request.title"
          data-test="bookorbit-request-book"
          >{{ request.title }}</router-link
        >
        <div v-else class="bo-request__title text-truncate" :title="request.title">
          {{ request.title }}
        </div>
        <div v-if="authors" class="bo-request__meta text-truncate">{{ authors }}</div>
        <div class="bo-request__meta">{{ meta.join(' · ') }}</div>
        <div class="bo-request__who">
          <span class="bo-request__avatar" aria-hidden="true">{{ initial }}</span>
          <span class="text-truncate">{{
            ago ? `${request.requester} · ${ago}` : request.requester
          }}</span>
        </div>
        <div v-if="request.note" class="bo-request__note" data-test="bookorbit-request-note">
          « {{ request.note }} »
        </div>
        <div v-if="detail" class="bo-request__detail" data-test="bookorbit-request-detail">
          {{ detail }}
        </div>
      </div>
    </div>

    <template v-if="deciding">
      <v-select
        v-model="library"
        :items="libraryItems"
        :label="t('requests.bookorbit.library')"
        :placeholder="t('requests.bookorbit.library_default')"
        persistent-placeholder
        variant="outlined"
        density="compact"
        hide-details
        class="bo-request__library"
        data-test="bookorbit-request-library"
      />
      <div class="bo-request__actions">
        <v-btn
          variant="outlined"
          color="error"
          :loading="busy === `${request.id}-reject`"
          :disabled="busy !== null"
          data-test="bookorbit-request-reject"
          @click="emit('reject')"
          >{{ t('requests.bookorbit.reject') }}</v-btn
        >
        <v-btn
          color="primary"
          variant="flat"
          :prepend-icon="smAndDown ? msCheck : undefined"
          :loading="busy === `${request.id}-approve`"
          :disabled="busy !== null"
          data-test="bookorbit-request-approve"
          @click="emit('approve')"
          >{{ t('requests.bookorbit.approve') }}</v-btn
        >
      </div>
    </template>
    <StatusDot
      v-else-if="smAndDown"
      :status="statusKind"
      :label="statusLabel"
      :size="7"
      class="bo-request__status"
      data-test="bookorbit-request-status"
    />
    <StatusChip
      v-else
      :color="STATUS_COLORS[statusKind]"
      :label="statusLabel"
      class="bo-request__status"
      data-test="bookorbit-request-status"
    />
  </div>
</template>

<style scoped>
/* Grand écran : couverture + texte | bibliothèque ou état | actions, padding 12 20. */
.bo-request {
  display: grid;
  align-items: center;
  gap: 8px 20px;
  padding: 12px 20px;
}
.bo-request + .bo-request {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.bo-request__head {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
}
.bo-request__cover {
  display: grid;
  flex: none;
  place-items: center;
  width: 52px;
  aspect-ratio: 2 / 3;
  overflow: hidden;
  border-radius: 8px;
  background: rgb(var(--v-theme-surface-alt));
}
.bo-request__cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.bo-request__body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.bo-request__title {
  font-size: 1rem;
  font-weight: 700;
}
.bo-request__title--link {
  color: inherit;
  text-decoration: none;
}
.bo-request__title--link:hover {
  text-decoration: underline;
}
.bo-request__meta,
.bo-request__who,
.bo-request__detail {
  color: rgb(var(--v-theme-muted));
  font-size: 0.8125rem;
}
.bo-request__who {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  margin-top: 4px;
}
.bo-request__note {
  margin-top: 4px;
  font-size: 0.8125rem;
  font-style: italic;
  overflow-wrap: anywhere;
}
.bo-request__detail {
  overflow-wrap: anywhere;
}
/* Avatar du demandeur : 22 px (24 sur mobile), `surfaceActive` / `info`. */
.bo-request__avatar {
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
.bo-request:not(.bo-request--mobile) .bo-request__head {
  display: contents;
}
.bo-request:not(.bo-request--mobile) {
  grid-template-columns: 52px minmax(0, 1fr) minmax(200px, 260px) auto;
}
.bo-request:not(.bo-request--mobile) .bo-request__library,
.bo-request:not(.bo-request--mobile) .bo-request__status {
  grid-column: 3;
  grid-row: 1;
}
.bo-request:not(.bo-request--mobile) .bo-request__status {
  grid-column: 3 / span 2;
  justify-self: end;
}
.bo-request:not(.bo-request--mobile) .bo-request__actions {
  grid-column: 4;
  grid-row: 1;
}
.bo-request__actions {
  display: flex;
  gap: 8px;
}

/* Mobile : carte, bibliothèque puis Refuser / Approuver de 48 px pleine largeur. */
.bo-request--mobile {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 14px;
  padding: var(--hb-card-padding);
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-card);
  background: rgb(var(--v-theme-surface));
}
.bo-request--mobile + .bo-request--mobile {
  margin-top: 12px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.bo-request--mobile .bo-request__head {
  align-items: flex-start;
  gap: 14px;
}
.bo-request--mobile .bo-request__cover {
  width: 56px;
  border-radius: 10px;
}
.bo-request--mobile .bo-request__title {
  font-family: var(--hb-font-heading);
}
.bo-request--mobile .bo-request__avatar {
  width: 24px;
  height: 24px;
}
.bo-request--mobile .bo-request__status {
  font-size: 0.8125rem;
  font-weight: 600;
}
.bo-request--mobile .bo-request__actions > * {
  flex: 1 1 0;
  --v-btn-height: var(--hb-filter-height);
}
</style>
