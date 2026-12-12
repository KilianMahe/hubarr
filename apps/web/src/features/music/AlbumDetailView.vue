<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Fiche d'un album Lidarr (lot 35, `/medias/:slug/musique/albums/:id`) :
// bandeau (pochette carrée, état des pistes, artiste, date, type, durée),
// actions (rechercher, suivi), présentation, puis pistes par disque : numéro,
// titre, durée, qualité du fichier présent ou « Manquante ». Le fil d'Ariane
// passe par la fiche de l'artiste.
import type { MusicTrack } from '@hubarr/shared';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, reactive } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { historyState } from '../../app/router/history-state';
import { useDisplay } from 'vuetify';
import { pageReadOnly, vWrite } from '../../app/access';
import { ApiError } from '../../app/api/client';
import { notifyError } from '../../app/api/error-toast';
import { useFormat } from '../../app/format';
import { useActionBar } from '../../app/service-chrome';
import { useNotifyStore } from '../../app/stores/notify';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import ImportFollowButton from '../../components/ImportFollowButton.vue';
import { importFollowAction, readOnlyBar, useImportFollow } from '../profile/import-follows';
import DetailCard from '../../components/ds/DetailCard.vue';
import DetailLayout from '../../components/ds/DetailLayout.vue';
import DetailState from '../../components/ds/DetailState.vue';
import MetaLine from '../../components/ds/MetaLine.vue';
import QualityChip from '../../components/ds/QualityChip.vue';
import StatusDot from '../../components/ds/StatusDot.vue';
import {
  msBookmark,
  msBookmarkFill,
  msCheckCircle,
  msError,
  msMusicNote,
  msSearch,
} from '../../components/symbols';
import { musicApi, musicImageUrl, musicKeys } from './music-api';
import { MUSIC_STATE_COLORS, albumState, formatTrackDuration } from './music';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const queryClient = useQueryClient();
const notify = useNotifyStore();
const format = useFormat();
const { smAndDown } = useDisplay();

const slug = computed(() => String(route.params.slug ?? ''));
const id = computed(() => Number(route.params.id) || 0);
const now = Date.now();

const detail = useQuery({
  queryKey: computed(() => musicKeys.album(slug.value, id.value)),
  queryFn: ({ signal }) => musicApi.album(slug.value, id.value, signal),
  enabled: computed(() => id.value > 0),
  retry: false,
});
const album = computed(() => detail.data.value?.album);
const artist = computed(() => detail.data.value?.artist);
const notFound = computed(
  () => detail.error.value instanceof ApiError && detail.error.value.status === 404,
);

const title = computed(() => album.value?.title ?? '');
// « Me notifier des sorties » (#458) : import de cet album.
const importFollow = useImportFollow(() =>
  album.value
    ? { kind: 'album', slug: slug.value, itemId: album.value.id, title: title.value }
    : null,
);
const cover = computed(() =>
  album.value ? musicImageUrl(slug.value, 'album', album.value.id, album.value.cover, 500) : null,
);
const state = computed(() => (album.value ? albumState(album.value, now) : 'empty'));
const artistTo = computed(() =>
  artist.value
    ? { name: 'lidarr-artist', params: { slug: slug.value, id: String(artist.value.id) } }
    : null,
);
const parent = computed(() =>
  artist.value && artistTo.value ? { label: artist.value.name, to: artistTo.value } : null,
);
const meta = computed(() => {
  const current = album.value;
  if (!current) return [];
  return [
    current.releaseDate === null ? null : format.date(current.releaseDate),
    [current.albumType, ...current.secondaryTypes].filter(Boolean).join(' · '),
    current.duration > 0 ? formatTrackDuration(current.duration) : null,
    current.sizeOnDisk > 0 ? format.bytes(current.sizeOnDisk) : null,
  ].filter((part): part is string => part !== null && part !== '');
});

/** Pistes groupées par disque (un seul groupe sans titre pour un album simple). */
const discs = computed(() => {
  const groups = new Map<number, MusicTrack[]>();
  for (const track of detail.data.value?.tracks ?? []) {
    groups.set(track.mediumNumber, [...(groups.get(track.mediumNumber) ?? []), track]);
  }
  return [...groups.entries()].map(([medium, tracks]) => ({ medium, tracks }));
});

function goBack(): void {
  if (artistTo.value === null) {
    void router.push({ name: 'lidarr', params: { slug: slug.value } });
    return;
  }
  const target = router.resolve(artistTo.value);
  const back = (historyState(router) as { back?: unknown } | null)?.back;
  if (typeof back === 'string' && back === target.fullPath) router.back();
  else void router.push(target);
}

// ── Actions ─────────────────────────────────────────────────────────────────

const busy = reactive({ monitor: false, search: false });

async function toggleMonitor(): Promise<void> {
  if (!album.value) return;
  busy.monitor = true;
  try {
    await musicApi.monitorAlbum(slug.value, id.value, !album.value.monitored);
    await queryClient.invalidateQueries({ queryKey: musicKeys.all(slug.value) });
  } catch (error) {
    notifyError(notify, error, t, 'music.errors.action');
  } finally {
    busy.monitor = false;
  }
}

async function search(): Promise<void> {
  busy.search = true;
  try {
    await musicApi.searchAlbum(slug.value, id.value);
    notify.info('music.actions.album_search_started', { title: title.value });
  } catch (error) {
    notifyError(notify, error, t, 'music.errors.action');
  } finally {
    busy.search = false;
  }
}

useActionBar(() =>
  smAndDown.value && album.value && pageReadOnly.value
    ? readOnlyBar(importFollowAction(importFollow, t))
    : smAndDown.value && album.value
      ? {
          primary: {
            icon: msSearch,
            label: t('music.actions.search_album'),
            testId: 'album-search',
            loading: busy.search,
            onClick: () => void search(),
          },
          items: [
            {
              icon: album.value.monitored ? msBookmarkFill : msBookmark,
              label: t(album.value.monitored ? 'music.actions.unmonitor' : 'music.actions.monitor'),
              testId: 'album-monitor',
              loading: busy.monitor,
              pressed: album.value.monitored,
              onClick: () => void toggleMonitor(),
            },
          ],
          more: importFollowAction(importFollow, t),
        }
      : null,
);
</script>

<template>
  <div class="detail-page" data-test="album-detail">
    <ServiceDownBanner service="lidarr" :instance="slug" />
    <DetailLayout
      :title="title"
      :poster="cover"
      title-test="album-title"
      back-test="album-back"
      tone="music"
      service="lidarr"
      :slug="slug"
      :parent="parent"
      square
      @back="goBack"
    >
      <template v-if="album" #status>
        <DetailState
          :color="MUSIC_STATE_COLORS[state]"
          :icon="state === 'complete' ? msCheckCircle : msError"
          :title="t('music.tracks_count', { files: album.trackFileCount, total: album.trackCount })"
          :subtitle="t(`music.state.${state}`)"
        />
      </template>
      <template v-if="album" #meta>
        <MetaLine :muted="false" class="detail-meta detail-soft">
          <router-link
            v-if="artist && artistTo"
            :to="artistTo"
            class="detail-link"
            data-test="album-artist"
            >{{ artist.name }}</router-link
          >
          <span v-for="part in meta" :key="part" class="num">{{ part }}</span>
          <span v-for="genre in album.genres" :key="genre">{{ genre }}</span>
        </MetaLine>
      </template>
      <template v-if="album" #actions>
        <v-btn
          v-write
          :prepend-icon="msSearch"
          color="primary"
          variant="flat"
          :loading="busy.search"
          data-test="album-search"
          @click="search"
          >{{ t('music.actions.search_album') }}</v-btn
        >
        <v-btn
          v-write
          :prepend-icon="album.monitored ? msBookmarkFill : msBookmark"
          variant="outlined"
          :aria-pressed="album.monitored"
          :loading="busy.monitor"
          data-test="album-monitor"
          @click="toggleMonitor"
          >{{ t(album.monitored ? 'music.actions.unmonitor' : 'music.actions.monitor') }}</v-btn
        >
        <ImportFollowButton :follow="importFollow" />
      </template>

      <EmptyState v-if="notFound" :icon="msError" :title="t('music.errors.album_not_found')" />
      <EmptyState
        v-else-if="detail.isError.value && !album"
        :icon="msError"
        :title="t('error.generic.message')"
      >
        <v-btn variant="tonal" @click="detail.refetch()">{{ t('common.action.retry') }}</v-btn>
      </EmptyState>
      <div v-else-if="!album" class="d-flex justify-center pa-8">
        <v-progress-circular indeterminate color="primary" />
      </div>
      <div v-else class="detail-page__cards">
        <DetailCard
          v-if="album.overview"
          :title="t('music.album.overview')"
          class="detail-page__wide"
        >
          <p class="text-body-medium detail-overview detail-overview--clamped">
            {{ album.overview }}
          </p>
        </DetailCard>
        <DetailCard
          :title="t('music.album.tracks')"
          :icon="msMusicNote"
          class="detail-page__wide"
          data-test="album-tracks"
        >
          <EmptyState v-if="discs.length === 0" inline :title="t('music.album.no_tracks')" />
          <section v-for="disc in discs" :key="disc.medium">
            <h3 v-if="discs.length > 1" class="text-title-small mt-2 mb-1">
              {{ t('music.album.disc', { n: disc.medium }) }}
            </h3>
            <ol class="track-list">
              <li v-for="track in disc.tracks" :key="track.id" class="track" data-test="track-row">
                <span class="track__number num text-muted">{{ track.trackNumber }}</span>
                <span class="track__title text-truncate">
                  {{ track.title }}
                  <QualityChip v-if="track.explicit" quality="E" class="ms-1" />
                </span>
                <StatusDot
                  :label="
                    track.hasFile
                      ? (track.quality ?? t('music.track.present'))
                      : t('music.track.missing')
                  "
                  :color="track.hasFile ? 'success' : album.monitored ? 'error' : 'muted'"
                  class="track__state"
                />
                <span class="track__duration num text-muted">{{
                  track.duration > 0 ? formatTrackDuration(track.duration) : ''
                }}</span>
              </li>
            </ol>
          </section>
        </DetailCard>
      </div>
    </DetailLayout>
  </div>
</template>

<style scoped>
.track-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.track {
  display: grid;
  grid-template-columns: 2.5em minmax(0, 1fr) auto 4em;
  gap: 12px;
  align-items: center;
  min-height: 40px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.track:last-child {
  border-bottom: 0;
}
.track__duration {
  text-align: right;
}
@media (max-width: 599px) {
  .track {
    grid-template-columns: 2em minmax(0, 1fr) 3.5em;
  }
  .track__state {
    grid-column: 2;
    grid-row: 2;
    margin-bottom: 6px;
  }
}
</style>
