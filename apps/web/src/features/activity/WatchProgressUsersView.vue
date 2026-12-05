<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Suivi des utilisateurs de Plex ou d'Emby (lot 8.2), page des admins
// (`/plex/utilisateurs`, `/emby/utilisateurs`), onglet « Utilisateurs » des pages de ces serveurs :
// pour Plex, totaux sur 30 jours tirés de l'historique ; puis une carte par
// utilisateur, qui ouvre sa page. Liste légère (lot 26.1) : le suivi d'un
// utilisateur n'est lu qu'à l'ouverture de sa page.
import type { WatchProgressUser } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { relativeTime } from '../../app/format';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import StatTile from '../../components/ds/StatTile.vue';
import UserCard from '../../components/ds/UserCard.vue';
import { msGroup } from '../../components/symbols';
import ActivityHeader from './ActivityHeader.vue';
import SectionTabs from './SectionTabs.vue';
import { durationLabel, mediaServerApi, type MediaServerId } from './activity-api';
import {
  mediaServerRoutes,
  mediaServerSectionLabelKey,
  mediaServerSections,
} from './media-server-nav';

const props = defineProps<{ service: MediaServerId }>();
const { t, locale } = useI18n();

const query = useQuery({
  queryKey: computed(() => [props.service, 'progress', 'users']),
  queryFn: ({ signal }) => mediaServerApi(props.service).progressUsers(signal),
  staleTime: 5 * 60_000,
  retry: false,
});
const data = computed(() => query.data.value);
const hours = (ms: number) => durationLabel(Math.round(ms / 1000));
const tiles = computed(() => {
  const history = data.value?.history;
  if (history === null || history === undefined) return [];
  return [
    { key: 'watch_time', value: hours(history.watchTimeMs) },
    { key: 'plays', value: history.plays },
    { key: 'viewers', value: history.viewers },
  ];
});
const route = (user: WatchProgressUser) => ({
  name: mediaServerRoutes(props.service).user.name,
  params: { user: user.id },
});
const subtitle = (user: WatchProgressUser) =>
  user.account === null
    ? null
    : t('watch_progress.users.account', { name: user.account.displayName });
function stats(user: WatchProgressUser) {
  if (user.plays === null) return [];
  const days = { days: data.value?.history?.days ?? 30 };
  return [
    { label: t('watch_progress.tiles.plays', days), value: String(user.plays) },
    { label: t('watch_progress.tiles.watch_time', days), value: hours(user.watchTimeMs ?? 0) },
  ];
}
function activity(user: WatchProgressUser) {
  const at = user.lastActivityAt === null ? Number.NaN : Date.parse(user.lastActivityAt);
  return Number.isNaN(at)
    ? t('watch_progress.users.no_activity')
    : t('watch_progress.users.last_activity', { when: relativeTime(at, Date.now(), locale.value) });
}
</script>

<template>
  <v-container fluid :data-test="`${service}-progress-users`">
    <ServiceDownBanner :service="service" />
    <ActivityHeader :current="service" />
    <SectionTabs
      section="users"
      :sections="mediaServerSections(service, { isAdmin: true, canRead: true })"
      :routes="mediaServerRoutes(service)"
      label-prefix="media_server.nav"
      :label-key="(section) => mediaServerSectionLabelKey(service, section)"
    />
    <p class="text-body-small text-muted mb-3">
      {{ t(`watch_progress.users.subtitle.${service}`, { days: data?.history?.days ?? 30 }) }}
    </p>
    <v-progress-linear v-if="query.isFetching.value" indeterminate color="service" class="mb-2" />
    <v-alert
      v-if="data && !data.available"
      type="warning"
      variant="tonal"
      density="compact"
      data-test="progress-users-unavailable"
      >{{ t('watch_progress.users.unavailable') }}</v-alert
    >
    <template v-else-if="data">
      <div v-if="tiles.length > 0" class="stat-grid mb-3" data-test="progress-users-totals">
        <StatTile
          v-for="tile in tiles"
          :key="tile.key"
          :value="tile.value"
          :label="t(`watch_summary.tiles.${tile.key}`)"
          :data-tile="tile.key"
          dense
        />
      </div>
      <v-alert
        v-if="data.history?.truncated"
        type="info"
        variant="tonal"
        density="compact"
        class="mb-3"
        >{{ t('watch_summary.truncated') }}</v-alert
      >
      <EmptyState
        v-if="data.users.length === 0"
        :icon="msGroup"
        :title="t('watch_progress.users.empty')"
        inline
      />
      <div v-else class="progress-users__grid">
        <UserCard
          v-for="user in data.users"
          :key="user.id"
          :name="user.name"
          :subtitle="subtitle(user)"
          :to="route(user)"
          :label="t('watch_progress.users.open', { name: user.name })"
          :stats="stats(user)"
          data-test="progress-user-card"
        >
          <p
            class="text-body-small text-muted mt-2 mb-0 text-truncate"
            data-test="progress-user-activity"
          >
            {{ activity(user) }}
          </p>
        </UserCard>
      </div>
    </template>
  </v-container>
</template>

<style scoped>
.progress-users__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}
</style>
