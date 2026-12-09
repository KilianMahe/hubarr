<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet « Sorties » d'une instance Lidarr (lot 35) : albums suivis sortis
// ces 14 derniers jours ou attendus dans les 90 prochains, en deux sections
// (« À venir » puis « Récentes ») ; pochette, artiste, date, état. Une ligne
// ouvre la fiche de l'album. Sections en en-têtes de sous-page et listes en
// carte Cinéma (design/cinema/DESIGN.md §4 bis).
import {
  MUSIC_RELEASES_FUTURE_DAYS,
  MUSIC_RELEASES_PAST_DAYS,
  type MusicAlbum,
} from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useFormat } from '../../app/format';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import SubPageHead from '../../components/ds/SubPageHead.vue';
import { msAlbum, msEventUpcoming, msWarning } from '../../components/symbols';
import { useRoutePage } from '../movies/useRoutePage';
import LidarrNav from './LidarrNav.vue';
import { musicApi, musicImageUrl, musicKeys } from './music-api';
import { MUSIC_STATE_COLORS, albumState } from './music';

const { t } = useI18n();
const format = useFormat();
const { slug } = useRoutePage();
const router = useRouter();
const now = Date.now();

const releases = useQuery({
  queryKey: () => musicKeys.releases(slug.value),
  queryFn: ({ signal }) => musicApi.releases(slug.value, signal),
  staleTime: 60_000,
  retry: false,
});

const sections = computed(() => {
  const items = releases.data.value?.items ?? [];
  const time = (album: MusicAlbum) =>
    album.releaseDate === null ? 0 : Date.parse(album.releaseDate);
  const upcoming = items.filter((album) => time(album) > now).sort((a, b) => time(a) - time(b));
  const recent = items.filter((album) => time(album) <= now).sort((a, b) => time(b) - time(a));
  return [
    { key: 'upcoming', title: t('music.releases.upcoming'), albums: upcoming },
    { key: 'recent', title: t('music.releases.recent'), albums: recent },
  ].filter((section) => section.albums.length > 0);
});

function albumTo(album: MusicAlbum) {
  return { name: 'lidarr-album', params: { slug: slug.value, id: String(album.id) } };
}
</script>

<template>
  <v-container fluid class="hb-page" data-test="lidarr-releases-page">
    <ServiceDownBanner service="lidarr" :instance="slug" />
    <LidarrNav />
    <v-progress-linear v-if="releases.isPending.value" indeterminate color="primary" />
    <EmptyState
      v-else-if="releases.isError.value"
      :icon="msWarning"
      :title="t('error.generic.message')"
    >
      <v-btn variant="tonal" @click="releases.refetch()">{{ t('common.action.retry') }}</v-btn>
    </EmptyState>
    <EmptyState
      v-else-if="sections.length === 0"
      :icon="msEventUpcoming"
      :title="
        t('music.releases.empty', {
          past: MUSIC_RELEASES_PAST_DAYS,
          future: MUSIC_RELEASES_FUTURE_DAYS,
        })
      "
    />
    <section
      v-for="section in sections"
      :key="section.key"
      class="mb-6"
      :data-test="`music-releases-${section.key}`"
    >
      <SubPageHead :title="section.title" :count="section.albums.length" />
      <!-- Liste en carte (design/cinema/DESIGN.md §4 bis) : pochette, titre et
           état, puis artiste, type et date. -->
      <ul class="hb-list-card">
        <li
          v-for="album in section.albums"
          :key="album.id"
          class="hb-list-card__row hb-list-card__row--clickable"
          data-test="music-release"
          @click="router.push(albumTo(album))"
        >
          <span class="hb-list-card__thumb" aria-hidden="true">
            <v-img
              v-if="album.cover"
              :src="musicImageUrl(slug, 'album', album.id, album.cover, 250) ?? ''"
              cover
            />
            <v-icon v-else :icon="msAlbum" size="22" />
          </span>
          <div class="hb-list-card__main">
            <div class="hb-list-card__line">
              <span class="hb-list-card__title">
                <RouterLink :to="albumTo(album)" class="hb-list-card__link" @click.stop>{{
                  album.title
                }}</RouterLink>
              </span>
              <StatusChip
                :label="t(`music.state.${albumState(album, now)}`)"
                :color="MUSIC_STATE_COLORS[albumState(album, now)]"
              />
            </div>
            <div class="hb-list-card__meta">
              {{
                [
                  album.artistName,
                  album.albumType,
                  album.releaseDate ? format.date(album.releaseDate) : null,
                ]
                  .filter(Boolean)
                  .join(' · ')
              }}
            </div>
          </div>
        </li>
      </ul>
    </section>
  </v-container>
</template>
