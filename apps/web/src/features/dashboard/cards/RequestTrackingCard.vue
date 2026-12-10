<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Suivi des demandes (ticket #380) : étape réelle de chaque demande Seerr,
// de la demande à la disponibilité (Radarr ou Sonarr, file d'attente). Un
// admin voit les demandes de tous (avec le demandeur), un autre compte les
// siennes. Case compacte (une rangée sur PC, S sur mobile, `useWidgetSize`) :
// variante accent, nombre de demandes en cours en Sora 40 (`CardCount`), dont
// les bloquées, flèche vers les demandes. Case plus grande : une ligne par
// demande (bloquées d'abord), avec sa frise d'étapes, l'étape ou le blocage, la
// progression du téléchargement ; autant de lignes que la case en contient
// (`v-fit`). Grande case (L sur mobile, trois rangées et plus sur PC) : en
// plus, le motif du blocage et l'action associée. Un titre ouvre l'aperçu
// rapide TMDB.
import { useQuery } from '@tanstack/vue-query';
import type { RequestTrackItem } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../../app/format';
import { openQuickLook } from '../../../app/overlays';
import { useSessionStore } from '../../../app/stores/session';
import { vFit } from '../../../app/fit';
import StatusChip from '../../../components/ds/StatusChip.vue';
import { msTimelapse } from '../../../components/symbols';
import { dashboardApi } from '../dashboard-api';
import { STAGE_COUNT, stageIndex, trackAction, trackColor } from '../request-tracking';
import { isCompact, useWidgetSize } from '../widget-size';
import CardCount from './CardCount.vue';
import DashCard from './DashCard.vue';

const { t } = useI18n();
const format = useFormat();
const session = useSessionStore();
const query = useQuery({
  queryKey: ['dashboard', 'request-tracking'],
  queryFn: ({ signal }) => dashboardApi.requestTracking(signal),
  staleTime: 45_000,
  refetchInterval: 60_000,
  retry: false,
});
const data = computed(() => query.data.value);

const size = useWidgetSize();
const compact = computed(() => isCompact(size.value));
/** Grande case : motif du blocage et action. */
const large = computed(() => {
  const s = size.value;
  if (s === null) return true;
  return s.mobile ? s.m === 'l' : s.h >= 3;
});

const canRead = (service: Parameters<typeof session.can>[0], slug: string | null) =>
  session.can(service, slug, 'read');
const action = (item: RequestTrackItem) => trackAction(item, canRead);

/** Libellé de l'état : le blocage s'il y en a un, sinon l'étape. */
const label = (item: RequestTrackItem) =>
  item.issue === null
    ? t(`dashboard.request_tracking.stage_${item.stage}`)
    : t(`dashboard.request_tracking.issue_${item.issue}`);

/** Détail sous le titre : progression et fin estimée, épisodes, demandeur. */
const detail = (item: RequestTrackItem) => {
  const parts: string[] = [];
  if (item.progress !== null)
    parts.push(t('dashboard.request_tracking.progress', { value: item.progress }));
  if (item.eta !== null && item.stage === 'downloading')
    parts.push(t('dashboard.request_tracking.eta', { time: format.dayTime(item.eta) }));
  if (item.episodes !== null && item.episodes.total > 0)
    parts.push(t('dashboard.request_tracking.episodes', item.episodes));
  if (item.requestedBy !== null)
    parts.push(t('dashboard.request_tracking.by', { name: item.requestedBy }));
  return parts.join(' · ');
};
</script>

<template>
  <DashCard
    v-if="data?.available !== false"
    :title="t('dashboard.request_tracking.title')"
    :icon="msTimelapse"
    :to="session.can('seerr', null, 'read') ? { name: 'seerr' } : undefined"
    :link-label="t('dashboard.requests.manage_cta')"
    :loading="query.isFetching.value"
    :accent="compact"
    data-test="card-request-tracking"
  >
    <p
      v-if="data && !data.linked"
      class="dash-card__empty text-body-medium text-muted"
      data-test="request-tracking-unlinked"
    >
      {{ t('dashboard.my_requests.unlinked') }}
    </p>
    <CardCount
      v-else-if="compact && data"
      :count="data.total"
      count-test="request-tracking-total"
      data-test="request-tracking-mini"
    >
      {{ t('dashboard.request_tracking.in_progress', { count: data.total }) }}
      <span v-if="data.blocked > 0" class="d-block" data-test="request-tracking-blocked">{{
        t('dashboard.request_tracking.blocked', { count: data.blocked })
      }}</span>
    </CardCount>
    <p
      v-else-if="data && data.items.length === 0"
      class="dash-card__empty text-body-medium text-muted text-center py-4"
    >
      {{
        data.all
          ? t('dashboard.request_tracking.empty_all')
          : t('dashboard.request_tracking.empty_mine')
      }}
    </p>
    <ul v-else-if="data" v-fit.floor class="tracking__list">
      <li
        v-for="item in data.items"
        :key="item.id"
        class="tracking__row"
        data-test="request-tracking-row"
        :data-stage="item.stage"
        :data-issue="item.issue ?? undefined"
      >
        <v-avatar rounded="sm" size="40" color="surface-alt" class="tracking__poster"
          ><v-img v-if="item.poster" :src="item.poster" cover
        /></v-avatar>
        <div class="tracking__body">
          <div class="tracking__head">
            <button
              type="button"
              class="tracking__title text-body-medium font-weight-medium text-truncate"
              @click="openQuickLook({ kind: 'tmdb', type: item.type, id: item.tmdbId })"
            >
              {{ item.title }}
            </button>
            <StatusChip
              :label="label(item)"
              :color="trackColor(item)"
              size="x-small"
              data-test="request-tracking-state"
            />
          </div>
          <div
            class="tracking__steps"
            :style="{ '--step-color': `var(--v-theme-${trackColor(item)})` }"
            role="img"
            :aria-label="
              t('dashboard.request_tracking.steps_label', {
                step: stageIndex(item) + 1,
                total: STAGE_COUNT,
                stage: t(`dashboard.request_tracking.stage_${item.stage}`),
              })
            "
          >
            <span
              v-for="n in STAGE_COUNT"
              :key="n"
              class="tracking__step"
              :class="{ 'tracking__step--done': n - 1 <= stageIndex(item) }"
            />
          </div>
          <p v-if="detail(item)" class="tracking__detail text-body-small text-muted">
            {{ detail(item) }}
          </p>
          <p
            v-if="large && item.issue !== null"
            class="tracking__issue text-body-small"
            data-test="request-tracking-issue"
          >
            <span class="text-truncate">{{
              t(`dashboard.request_tracking.reason_${item.issue}`)
            }}</span>
            <v-btn
              v-if="action(item)"
              :to="action(item)?.to"
              size="small"
              variant="text"
              color="primary"
              class="tracking__action"
              data-test="request-tracking-action"
              >{{ t(action(item)?.labelKey ?? '') }}</v-btn
            >
          </p>
        </div>
      </li>
    </ul>
  </DashCard>
</template>

<style scoped>
.tracking__list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.tracking__row {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
}
.tracking__poster {
  flex: none;
}
.tracking__body {
  flex: 1;
  min-width: 0;
}
.tracking__head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.tracking__title {
  flex: 1;
  min-width: 0;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.tracking__title:hover,
.tracking__title:focus-visible {
  text-decoration: underline;
}
.tracking__steps {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 3px;
  margin-top: 6px;
}
.tracking__step {
  height: 4px;
  border-radius: 2px;
  background: rgb(var(--v-theme-track));
}
.tracking__step--done {
  background: rgb(var(--step-color));
}
.tracking__detail {
  margin: 4px 0 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tracking__issue {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  margin: 2px 0 0;
}
.tracking__action {
  flex: none;
  margin-left: auto;
}
</style>
