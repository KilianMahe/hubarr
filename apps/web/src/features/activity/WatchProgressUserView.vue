<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Page d'un utilisateur de Plex ou d'Emby (lot 8.2, admin :
// `/plex/utilisateurs/:user`, `/emby/utilisateurs/:user`), construite comme la page
// d'activité : chiffres en tuiles (lectures et temps de visionnage sur
// 30 jours pour Plex), puis « Reprendre », « À suivre » et séries en pause.
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { ApiError } from '../../app/api/client';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import StatTile from '../../components/ds/StatTile.vue';
import { msArrowBack, msPersonOff } from '../../components/symbols';
import ActivityHeader from './ActivityHeader.vue';
import SectionTabs from './SectionTabs.vue';
import WatchProgressSections from './WatchProgressSections.vue';
import { durationLabel, mediaServerApi, type MediaServerId } from './activity-api';
import {
  mediaServerRoutes,
  mediaServerSectionLabelKey,
  mediaServerSections,
} from './media-server-nav';
import { openMediaServerItem } from './quick-look';

const props = defineProps<{ service: MediaServerId; user: string }>();
const { t } = useI18n();

const detail = useQuery({
  queryKey: computed(() => [props.service, 'progress', 'user', props.user]),
  queryFn: ({ signal }) => mediaServerApi(props.service).userProgress(props.user, signal),
  staleTime: 60_000,
  retry: false,
});
const data = computed(() => detail.data.value);
const notFound = computed(
  () => detail.error.value instanceof ApiError && detail.error.value.status === 404,
);
const tiles = computed(() => {
  const user = data.value?.user;
  const progress = data.value?.progress;
  if (user === undefined || progress === undefined) return [];
  const list: { key: string; value: string | number }[] = [];
  if (user.plays !== null) {
    list.push(
      { key: 'plays', value: user.plays },
      { key: 'watch_time', value: durationLabel(Math.round((user.watchTimeMs ?? 0) / 1000)) },
    );
  }
  list.push(
    { key: 'resume', value: progress.resume.length },
    { key: 'next_up', value: progress.nextUp.length },
    { key: 'paused', value: progress.paused.length },
  );
  return list;
});
const empty = computed(() => {
  const progress = data.value?.progress;
  return (
    progress !== undefined &&
    progress.resume.length + progress.nextUp.length + progress.paused.length === 0
  );
});
</script>

<template>
  <v-container fluid :data-test="`${service}-progress-user`">
    <ServiceDownBanner :service="service" />
    <ActivityHeader :current="service" />
    <SectionTabs
      section="users"
      :sections="mediaServerSections(service, { isAdmin: true, canRead: true })"
      :routes="mediaServerRoutes(service)"
      label-prefix="media_server.nav"
      :label-key="(section) => mediaServerSectionLabelKey(service, section)"
    />
    <v-btn
      :to="{ name: mediaServerRoutes(service).users.name }"
      :prepend-icon="msArrowBack"
      variant="text"
      size="small"
      class="mb-2 ms-n2"
      data-test="progress-user-back"
      >{{ t('watch_progress.users.back') }}</v-btn
    >

    <EmptyState
      v-if="notFound"
      :icon="msPersonOff"
      :title="t('watch_progress.users.not_found')"
      data-test="progress-user-not-found"
    />
    <v-progress-linear v-else-if="detail.isPending.value" indeterminate color="service-text" />

    <template v-else-if="data">
      <div class="mb-3">
        <h2 class="text-title-large" data-test="progress-user-name">{{ data.user.name }}</h2>
        <p v-if="data.user.account" class="text-body-small text-muted">
          {{ t('watch_progress.users.account', { name: data.user.account.displayName }) }}
        </p>
      </div>
      <div class="stat-grid mb-6" data-test="progress-user-stats">
        <StatTile
          v-for="tile in tiles"
          :key="tile.key"
          :value="tile.value"
          :label="t(`watch_progress.tiles.${tile.key}`, { days: data.days })"
          :data-tile="tile.key"
          dense
        />
      </div>
      <v-alert v-if="!data.progress.available" type="warning" variant="tonal" density="compact">{{
        t('watch_progress.users.user_unavailable')
      }}</v-alert>
      <p v-else-if="empty" class="text-body-medium text-muted">
        {{ t('watch_progress.users.nothing') }}
      </p>
      <WatchProgressSections
        v-else
        :service="service"
        :progress="data.progress"
        @open="(id) => openMediaServerItem(service, id)"
      />
    </template>
  </v-container>
</template>
