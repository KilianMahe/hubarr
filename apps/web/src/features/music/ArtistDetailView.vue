<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Fiche d'un artiste Lidarr (lot 35, `/medias/:slug/musique/:id`) : bandeau
// (affiche carrée, fond, état des pistes, type, genres, liens), actions
// (rechercher les albums suivis, suivi, actualiser, supprimer), biographie,
// puis albums groupés par type (Album, EP, Single…) du plus récent au plus
// ancien : pochette, année, pistes présentes, suivi et recherche par album.
// Un album ouvre sa fiche. Gabarit des fiches Films (design/cinema/DESIGN.md
// §4 bis) : méta en ligne, albums en liste en carte.
import type { MusicAlbum } from '@hubarr/shared';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, reactive, ref } from 'vue';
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
import BulkDeleteDialog from '../../components/BulkDeleteDialog.vue';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import ImportFollowButton from '../../components/ImportFollowButton.vue';
import { importFollowAction, readOnlyBar, useImportFollow } from '../profile/import-follows';
import DetailCard from '../../components/ds/DetailCard.vue';
import DetailLayout from '../../components/ds/DetailLayout.vue';
import DetailState from '../../components/ds/DetailState.vue';
import MetaLine from '../../components/ds/MetaLine.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import {
  msAlbum,
  msBookmark,
  msBookmarkFill,
  msCheckCircle,
  msDelete,
  msError,
  msOpenInNew,
  msRefresh,
  msSearch,
} from '../../components/symbols';
import { musicApi, musicImageUrl, musicKeys } from './music-api';
import { MUSIC_STATE_COLORS, albumState, artistState, groupAlbums, yearOf } from './music';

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
  queryKey: computed(() => musicKeys.artist(slug.value, id.value)),
  queryFn: ({ signal }) => musicApi.artist(slug.value, id.value, signal),
  enabled: computed(() => id.value > 0),
  retry: false,
});
const artist = computed(() => detail.data.value?.artist);
const groups = computed(() => groupAlbums(detail.data.value?.albums ?? []));
const notFound = computed(
  () => detail.error.value instanceof ApiError && detail.error.value.status === 404,
);

const title = computed(() => artist.value?.name ?? '');
// « Me notifier des sorties » (#458) : chaque nouvel album importé de l'artiste.
const importFollow = useImportFollow(() =>
  artist.value
    ? { kind: 'artist', slug: slug.value, itemId: artist.value.id, title: title.value }
    : null,
);
const poster = computed(() =>
  artist.value
    ? musicImageUrl(slug.value, 'artist', artist.value.id, artist.value.poster, 500)
    : null,
);
const fanart = computed(() =>
  artist.value ? musicImageUrl(slug.value, 'artist', artist.value.id, artist.value.fanart) : null,
);
const state = computed(() => (artist.value ? artistState(artist.value) : 'empty'));
const meta = computed(() => {
  const current = artist.value;
  if (!current) return [];
  return [
    current.artistType,
    current.status === null
      ? null
      : t(`music.artist.status.${current.status === 'ended' ? 'ended' : 'continuing'}`),
    t('music.albums_count', { count: current.albumCount }),
    format.bytes(current.sizeOnDisk),
  ].filter((part): part is string => part !== null && part !== '');
});

function goBack(): void {
  const library = router.resolve({ name: 'lidarr', params: { slug: slug.value } });
  const back = (historyState(router) as { back?: unknown } | null)?.back;
  if (typeof back === 'string' && back.startsWith(library.path)) router.back();
  else void router.push(library);
}

function albumTo(album: MusicAlbum) {
  return { name: 'lidarr-album', params: { slug: slug.value, id: String(album.id) } };
}
function albumCover(album: MusicAlbum): string | null {
  return musicImageUrl(slug.value, 'album', album.id, album.cover, 250);
}

// ── Actions ─────────────────────────────────────────────────────────────────

const busy = reactive({ monitor: false, search: false, refresh: false, deleting: false });
const albumBusy = reactive(new Set<number>());

async function reload(): Promise<void> {
  await queryClient.invalidateQueries({ queryKey: musicKeys.all(slug.value) });
}

async function run(
  key: 'monitor' | 'search' | 'refresh',
  action: () => Promise<void>,
): Promise<void> {
  busy[key] = true;
  try {
    await action();
  } catch (error) {
    notifyError(notify, error, t, 'music.errors.action');
  } finally {
    busy[key] = false;
  }
}

const toggleMonitor = () =>
  run('monitor', async () => {
    if (!artist.value) return;
    await musicApi.monitorArtist(slug.value, id.value, !artist.value.monitored);
    await reload();
  });
const search = () =>
  run('search', async () => {
    await musicApi.searchArtist(slug.value, id.value);
    notify.info('music.actions.search_started');
  });
const refresh = () =>
  run('refresh', async () => {
    await musicApi.refreshArtist(slug.value, id.value);
    notify.info('music.actions.refresh_started');
  });

async function albumAction(album: MusicAlbum, kind: 'monitor' | 'search'): Promise<void> {
  albumBusy.add(album.id);
  try {
    if (kind === 'monitor') {
      await musicApi.monitorAlbum(slug.value, album.id, !album.monitored);
      await reload();
    } else {
      await musicApi.searchAlbum(slug.value, album.id);
      notify.info('music.actions.album_search_started', { title: album.title });
    }
  } catch (error) {
    notifyError(notify, error, t, 'music.errors.action');
  } finally {
    albumBusy.delete(album.id);
  }
}

const deleteOpen = ref(false);
async function confirmDelete(deleteFiles: boolean, addImportExclusion: boolean): Promise<void> {
  busy.deleting = true;
  try {
    await musicApi.deleteArtist(slug.value, id.value, { deleteFiles, addImportExclusion });
    notify.success('music.actions.deleted', { name: title.value });
    deleteOpen.value = false;
    queryClient.removeQueries({ queryKey: musicKeys.artist(slug.value, id.value) });
    await queryClient.invalidateQueries({ queryKey: musicKeys.all(slug.value) });
    void router.push({ name: 'lidarr', params: { slug: slug.value } });
  } catch (error) {
    notifyError(notify, error, t, 'music.errors.action');
  } finally {
    busy.deleting = false;
  }
}

// Barre d'actions fixe (mobile).
useActionBar(() =>
  smAndDown.value && artist.value && pageReadOnly.value
    ? readOnlyBar(importFollowAction(importFollow, t))
    : smAndDown.value && artist.value
      ? {
          primary: {
            icon: msSearch,
            label: t('music.actions.search_monitored'),
            testId: 'artist-search',
            loading: busy.search,
            onClick: () => void search(),
          },
          items: [
            {
              icon: artist.value.monitored ? msBookmarkFill : msBookmark,
              label: t(
                artist.value.monitored ? 'music.actions.unmonitor' : 'music.actions.monitor',
              ),
              testId: 'artist-monitor',
              loading: busy.monitor,
              pressed: artist.value.monitored,
              onClick: () => void toggleMonitor(),
            },
          ],
          more: [
            ...importFollowAction(importFollow, t),
            {
              icon: msRefresh,
              label: t('music.actions.refresh'),
              testId: 'artist-refresh',
              onClick: () => void refresh(),
            },
            {
              icon: msDelete,
              label: t('music.actions.delete'),
              testId: 'artist-delete',
              color: 'error',
              onClick: () => (deleteOpen.value = true),
            },
          ],
        }
      : null,
);
</script>

<template>
  <div class="detail-page" data-test="artist-detail">
    <ServiceDownBanner service="lidarr" :instance="slug" />
    <DetailLayout
      :title="title"
      :fanart="fanart"
      :poster="poster"
      title-test="artist-title"
      back-test="artist-back"
      tone="music"
      service="lidarr"
      :slug="slug"
      square
      @back="goBack"
    >
      <template v-if="artist" #status>
        <DetailState
          :color="MUSIC_STATE_COLORS[state]"
          :icon="state === 'complete' ? msCheckCircle : msError"
          :title="
            t('music.tracks_count', { files: artist.trackFileCount, total: artist.trackCount })
          "
          :subtitle="t(`music.state.${state}`)"
        />
      </template>
      <template v-if="artist" #meta>
        <MetaLine :muted="false" class="detail-meta detail-soft">
          <span v-for="part in meta" :key="part" class="num">{{ part }}</span>
          <span v-if="artist.disambiguation">{{ artist.disambiguation }}</span>
          <span v-for="genre in artist.genres" :key="genre">{{ genre }}</span>
        </MetaLine>
        <MetaLine
          v-if="artist.links.length > 0"
          :muted="false"
          class="detail-meta"
          data-test="artist-links"
        >
          <a
            v-for="link in artist.links"
            :key="link.url"
            :href="link.url"
            target="_blank"
            rel="noopener noreferrer"
            class="detail-link"
            >{{ link.name }}<v-icon :icon="msOpenInNew" size="12"
          /></a>
        </MetaLine>
      </template>
      <template v-if="artist" #actions>
        <v-btn
          v-write
          :prepend-icon="msSearch"
          color="primary"
          variant="flat"
          :loading="busy.search"
          data-test="artist-search"
          @click="search"
          >{{ t('music.actions.search_monitored') }}</v-btn
        >
        <v-btn
          v-write
          :prepend-icon="artist.monitored ? msBookmarkFill : msBookmark"
          variant="outlined"
          :aria-pressed="artist.monitored"
          :loading="busy.monitor"
          data-test="artist-monitor"
          @click="toggleMonitor"
          >{{ t(artist.monitored ? 'music.actions.unmonitor' : 'music.actions.monitor') }}</v-btn
        >
        <v-btn
          v-write
          :icon="msRefresh"
          variant="outlined"
          :loading="busy.refresh"
          :aria-label="t('music.actions.refresh')"
          :title="t('music.actions.refresh')"
          data-test="artist-refresh"
          @click="refresh"
        />
        <v-btn
          v-write
          :icon="msDelete"
          variant="outlined"
          color="error"
          :aria-label="t('music.actions.delete')"
          :title="t('music.actions.delete')"
          data-test="artist-delete"
          @click="deleteOpen = true"
        />
        <ImportFollowButton :follow="importFollow" />
      </template>

      <EmptyState v-if="notFound" :icon="msError" :title="t('music.errors.artist_not_found')" />
      <EmptyState
        v-else-if="detail.isError.value && !artist"
        :icon="msError"
        :title="t('error.generic.message')"
      >
        <v-btn variant="tonal" @click="detail.refetch()">{{ t('common.action.retry') }}</v-btn>
      </EmptyState>
      <div v-else-if="!artist" class="d-flex justify-center pa-8">
        <v-progress-circular indeterminate color="primary" />
      </div>
      <div v-else class="detail-page__cards">
        <DetailCard
          v-if="artist.overview"
          :title="t('music.artist.biography')"
          class="detail-page__wide"
        >
          <p class="text-body-medium detail-overview detail-overview--clamped">
            {{ artist.overview }}
          </p>
        </DetailCard>
        <EmptyState
          v-if="groups.length === 0"
          :icon="msAlbum"
          :title="t('music.artist.no_albums')"
          class="detail-page__wide"
        />
        <DetailCard
          v-for="group in groups"
          :key="group.type"
          :title="t('music.album_type', { type: group.type })"
          :icon="msAlbum"
          class="detail-page__wide"
          data-test="album-group"
        >
          <!-- Une ligne par album (liste en carte, design/cinema/DESIGN.md §4 bis) :
               pochette, titre, année, pistes, actions ; la ligne ouvre l'album. -->
          <ul class="hb-list-card hb-list-card--flush">
            <li
              v-for="album in group.albums"
              :key="album.id"
              class="hb-list-card__row hb-list-card__row--clickable"
              data-test="album-row"
              @click="router.push(albumTo(album))"
            >
              <span class="hb-list-card__thumb" aria-hidden="true">
                <v-img v-if="album.cover" :src="albumCover(album) ?? ''" cover />
                <v-icon v-else :icon="msAlbum" size="22" />
              </span>
              <div class="hb-list-card__main">
                <div class="hb-list-card__title">
                  <RouterLink :to="albumTo(album)" class="hb-list-card__link" @click.stop>{{
                    album.title
                  }}</RouterLink>
                </div>
                <div class="hb-list-card__line hb-list-card__line--wrap mt-1">
                  <span v-if="yearOf(album.releaseDate)" class="num">{{
                    yearOf(album.releaseDate)
                  }}</span>
                  <StatusChip
                    :label="
                      album.trackCount > 0
                        ? `${album.trackFileCount}/${album.trackCount}`
                        : t(`music.state.${albumState(album, now)}`)
                    "
                    :color="MUSIC_STATE_COLORS[albumState(album, now)]"
                    :title="t(`music.state.${albumState(album, now)}`)"
                  />
                  <span v-if="album.secondaryTypes.length > 0">{{
                    album.secondaryTypes.join(', ')
                  }}</span>
                </div>
              </div>
              <div class="hb-list-card__actions" @click.stop>
                <v-btn
                  v-write
                  :icon="msSearch"
                  size="small"
                  variant="text"
                  :disabled="albumBusy.has(album.id)"
                  :aria-label="t('music.actions.search_album')"
                  :title="t('music.actions.search_album')"
                  data-test="album-search"
                  @click="albumAction(album, 'search')"
                />
                <v-btn
                  v-write
                  :icon="album.monitored ? msBookmarkFill : msBookmark"
                  size="small"
                  variant="text"
                  :aria-pressed="album.monitored"
                  :disabled="albumBusy.has(album.id)"
                  :aria-label="
                    t(album.monitored ? 'music.actions.unmonitor' : 'music.actions.monitor')
                  "
                  :title="t(album.monitored ? 'music.actions.unmonitor' : 'music.actions.monitor')"
                  data-test="album-monitor"
                  @click="albumAction(album, 'monitor')"
                />
              </div>
            </li>
          </ul>
        </DetailCard>
      </div>
    </DetailLayout>

    <BulkDeleteDialog
      v-model="deleteOpen"
      :titles="[title]"
      :loading="busy.deleting"
      i18n-prefix="music.delete"
      @confirm="confirmDelete"
    />
  </div>
</template>
