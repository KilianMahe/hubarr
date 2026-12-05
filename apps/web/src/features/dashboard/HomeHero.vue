<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Bandeau de l'accueil, en tête de page sur toute la largeur et hors de la
// grille des widgets (ni déplaçable ni retirable) : jour, date et heure
// (fuseau d'affichage, relus toutes les 30 s), salutation (titre de la page),
// actions de la page (slot `actions` : disposition, cloche sur mobile), titre
// mis en avant (film de la bibliothèque avec fanart, sinon tendance TMDB) sur
// son image de fond, puis les compteurs de la bibliothèque (films, séries,
// sorties sous 7 jours). Sans titre à mettre en avant, le bandeau garde la
// salutation et les compteurs, sur le fond de la carte.
import {
  DARK_PALETTE,
  TORRENT_CLIENTS,
  USENET_CLIENTS,
  dayInZone,
  hourInZone,
} from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { useFormat } from '../../app/format';
import { useRefreshInterval } from '../../app/live';
import { openQuickLook } from '../../app/overlays';
import { usePageHeader } from '../../app/page-header';
import { isConfigured } from '../../app/services';
import { useStreamCount } from '../../app/streams';
import { themeName } from '../../app/theme/vuetify-theme';
import { useSessionStore } from '../../app/stores/session';
import {
  msCalendarMonth,
  msDownload,
  msMovie,
  msPlayCircle,
  msStarFill,
  msTv,
  msViewList,
} from '../../components/symbols';
import {
  LIVE_POLL_MS,
  dashboardApi,
  greetingKey,
  throughputTotals,
  weekdayKey,
} from './dashboard-api';
import { useDashboardQueue } from './use-dashboard-queue';

const { t } = useI18n();
const format = useFormat();
const session = useSessionStore();
const { smAndDown } = useDisplay();

// Salutation et horloge.
const now = ref(new Date());
const clock = setInterval(() => (now.value = new Date()), 30_000);
onBeforeUnmount(() => {
  clearInterval(clock);
});
const tz = computed(() => session.preferences.display_timezone);
const greeting = computed(
  () =>
    `${t(greetingKey(hourInZone(now.value, tz.value) ?? 12))}, ${session.user?.displayName ?? ''}`,
);
const weekday = computed(() => t(weekdayKey(dayInZone(now.value, tz.value) ?? '2026-01-05')));
usePageHeader(() => ({ title: greeting.value, subtitle: null }));

// Mise en avant tirée au hasard par le serveur : relue à chaque visite du
// tableau de bord, mais plus au retour sur l'onglet ni toutes les 45 s, ce qui
// changeait l'image de fond (et la redécodait) sous les yeux (P5d.1, V22).
const hero = useQuery({
  queryKey: ['dashboard', 'hero'],
  queryFn: ({ signal }) => dashboardApi.hero(signal),
  staleTime: 10 * 60_000,
  refetchOnWindowFocus: false,
  retry: false,
});
const spot = computed(() => hero.data.value?.spotlight ?? null);
// Sur l'image (assombrie), la note prend le jaune du thème sombre dans les deux thèmes.
const ratingColor = DARK_PALETTE.warning;
// Point « à traiter » : sur l'image, le jaune-orange du thème sombre ; sinon celui du thème.
const warnColor = computed(() =>
  spot.value ? DARK_PALETTE.warning : 'rgb(var(--v-theme-warning))',
);

// Activité en direct : débit des clients de téléchargement lisibles (même lecture
// que le widget Débit), éléments des files Radarr/Sonarr (lecture partagée avec
// « À traiter » et les indicateurs), lectures en cours (source d'activité).
const downloads = computed(() =>
  [...TORRENT_CLIENTS, ...USENET_CLIENTS].some(
    (id) => isConfigured(session.services, id) && session.can(id, null, 'read'),
  ),
);
const throughput = useQuery({
  queryKey: ['dashboard', 'throughput'],
  queryFn: ({ signal }) => dashboardApi.throughput(signal),
  enabled: downloads,
  refetchInterval: useRefreshInterval('downloads', LIVE_POLL_MS),
  retry: false,
});
const queue = useDashboardQueue();
const streams = useStreamCount();

interface Stat {
  key: string;
  icon: string;
  value: string;
  /** Précision au survol (débit montant). */
  title?: string;
  /** Point orange : éléments à traiter. */
  warn?: boolean;
}

/** Compteurs : un service absent ou illisible n'a pas de compteur. */
const stats = computed<Stat[]>(() => {
  const list: Stat[] = [];
  const data = hero.data.value;
  if (data !== undefined) {
    if (data.stats.films !== null)
      list.push({ key: 'films', icon: msMovie, value: String(data.stats.films) });
    if (data.stats.series !== null)
      list.push({ key: 'series', icon: msTv, value: String(data.stats.series) });
    if (data.stats.films !== null || data.stats.series !== null)
      list.push({ key: 'upcoming', icon: msCalendarMonth, value: String(data.upcomingCount) });
  }
  const clients = throughput.data.value?.clients ?? [];
  if (downloads.value && (throughput.isPending.value || clients.length > 0)) {
    const total = throughputTotals(clients);
    list.push({
      key: 'speed',
      icon: msDownload,
      // Mobile : sans flèche, la valeur tient dans un tiers de largeur.
      value: throughput.data.value
        ? `${smAndDown.value ? '' : '↓ '}${format.speed(total.down)}`
        : '…',
      title: `↑ ${format.speed(total.up)}`,
    });
  }
  if (queue.instances.value.length > 0) {
    list.push({
      key: 'queue',
      icon: msViewList,
      value: queue.loading.value ? '…' : String(queue.rows.value.length),
      warn: queue.problems.value.length > 0,
      ...(queue.problems.value.length > 0
        ? { title: t('dashboard.home.queues_blocked', { count: queue.problems.value.length }) }
        : {}),
    });
  }
  if (streams.source.value !== null) {
    list.push({
      key: 'streams',
      icon: msPlayCircle,
      value: streams.loading.value ? '…' : String(streams.streamCount.value),
    });
  }
  return list;
});
</script>

<template>
  <v-card
    class="home-hero"
    :class="{ 'home-hero--image': spot, 'home-hero--mobile': smAndDown }"
    data-test="dashboard-hero"
  >
    <v-img
      v-if="spot"
      :src="spot.url"
      cover
      class="home-hero__bg"
      :gradient="
        smAndDown
          ? 'to bottom, rgba(0,0,0,.55), rgba(0,0,0,.85)'
          : 'to right, rgba(0,0,0,.85) 0%, rgba(0,0,0,.55) 50%, rgba(0,0,0,.2) 100%'
      "
      aria-hidden="true"
    />
    <div class="home-hero__content">
      <div class="home-hero__head">
        <div class="home-hero__heading">
          <div class="home-hero__overline" data-test="dashboard-clock">
            {{ weekday }} · {{ format.date(now) }} · {{ format.time(now) }}
          </div>
          <h1 class="home-hero__greeting">
            <span data-test="page-title">{{ greeting }}</span>
          </h1>
        </div>
        <!-- Sur l'image : boutons du thème sombre, lisibles dans les deux thèmes. -->
        <div v-if="$slots.actions" class="home-hero__actions">
          <v-theme-provider :theme="spot ? themeName('dark') : undefined">
            <slot name="actions" />
          </v-theme-provider>
        </div>
      </div>

      <div v-if="spot" class="home-hero__spot">
        <v-chip size="small" variant="flat" color="primary" class="home-hero__badge" label>{{
          t(`dashboard.hero_badge.${spot.badge}`)
        }}</v-chip>
        <h2 class="home-hero__title">{{ spot.title }}</h2>
        <div class="home-hero__meta text-body-small">
          <span v-if="spot.rating" class="home-hero__rating" :style="{ color: ratingColor }"
            ><v-icon :icon="msStarFill" size="14" />
            {{ Math.round(spot.rating * 10) / 10 }}/10</span
          >
          <span v-if="spot.year">{{ spot.year }}</span>
          <span v-if="spot.runtime">{{
            t('dashboard.quicklook.runtime', { min: spot.runtime })
          }}</span>
          <v-chip v-if="spot.quality" size="x-small" variant="outlined" label>{{
            spot.quality
          }}</v-chip>
          <v-chip v-for="g in spot.genres" :key="g" size="x-small" variant="outlined" label>{{
            g
          }}</v-chip>
        </div>
        <p v-if="spot.overview" class="home-hero__overview text-body-medium">
          {{ spot.overview }}
        </p>
        <v-btn
          v-if="spot.ref"
          variant="flat"
          color="white"
          class="home-hero__cta"
          data-test="hero-cta"
          @click="openQuickLook(spot.ref)"
          >{{
            t(
              spot.source === 'library'
                ? 'dashboard.hero_badge.cta_view'
                : 'dashboard.hero_badge.cta_discover',
            )
          }}</v-btn
        >
      </div>

      <template v-if="stats.length > 0">
        <div class="home-hero__divider" role="presentation" />
        <dl class="home-hero__stats">
          <div
            v-for="s in stats"
            :key="s.key"
            class="home-hero__stat"
            :title="s.title"
            :data-stat="s.key"
            data-test="hero-stat"
          >
            <span class="home-hero__stat-icon" aria-hidden="true"
              ><v-icon :icon="s.icon" size="20"
            /></span>
            <dt class="home-hero__stat-label">
              {{ t(`dashboard.hero.stats.${s.key}`) }}
              <!-- Éléments à traiter : texte sur grand écran, point (et texte lu) sur mobile. -->
              <span v-if="s.warn" class="home-hero__warn" :style="{ color: warnColor }">
                <template v-if="!smAndDown">· {{ s.title }}</template>
                <template v-else
                  ><span aria-hidden="true">●</span>
                  <span class="d-sr-only">{{ s.title }}</span></template
                >
              </span>
            </dt>
            <dd class="home-hero__stat-value mono" data-test="hero-stat-value">{{ s.value }}</dd>
          </div>
        </dl>
      </template>
    </div>
  </v-card>
</template>

<style scoped>
.home-hero {
  position: relative;
  overflow: hidden;
  margin-bottom: 20px;
}
.home-hero__bg {
  position: absolute;
  inset: 0;
}
/* Texte sur l'image : blanc dans les deux thèmes (le dégradé assombrit le fond). */
.home-hero--image {
  color: #fff;
}
.home-hero__content {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 32px 40px 24px;
}
.home-hero--mobile .home-hero__content {
  gap: 12px;
  padding: 20px 16px 16px;
}
.home-hero__head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}
.home-hero__heading {
  flex: 1 1 auto;
  min-width: 0;
}
.home-hero__actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
}
.home-hero__overline {
  font-size: 0.75rem;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.75;
}
.home-hero__greeting {
  margin: 6px 0 0;
  font-size: 2.5rem;
  font-weight: 700;
  line-height: 1.15;
  overflow-wrap: anywhere;
}
.home-hero--mobile .home-hero__greeting {
  font-size: 1.5rem;
}
.home-hero__spot {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  max-width: 640px;
}
.home-hero__badge {
  text-transform: uppercase;
  letter-spacing: 0.06em;
  font-weight: 600;
}
.home-hero__title {
  margin: 0;
  font-size: 1.75rem;
  font-weight: 700;
  line-height: 1.2;
}
.home-hero--mobile .home-hero__title {
  font-size: 1.25rem;
}
.home-hero__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}
.home-hero__overview {
  display: -webkit-box;
  margin: 0;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  opacity: 0.9;
}
.home-hero--mobile .home-hero__overview {
  -webkit-line-clamp: 2;
  line-clamp: 2;
}
.home-hero__cta {
  margin-top: 4px;
  color: #000;
}
.home-hero__divider {
  height: 1px;
  background: currentColor;
  opacity: 0.15;
}
.home-hero__stats {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 32px;
  margin: 0;
}
.home-hero--mobile .home-hero__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
/* Icône à gauche, valeur au-dessus du libellé. */
.home-hero__stat {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  grid-template-areas:
    'icon value'
    'icon label';
  align-items: center;
  column-gap: 10px;
}
.home-hero__stat-icon {
  display: grid;
  grid-area: icon;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.home-hero--image .home-hero__stat-icon {
  background: rgba(255, 255, 255, 0.12);
}
.home-hero__stat-value {
  grid-area: value;
  margin: 0;
  font-size: 1.125rem;
  font-weight: 700;
  line-height: 1.2;
}
.home-hero__stat-label {
  grid-area: label;
  font-size: 0.6875rem;
  font-weight: 500;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  opacity: 0.75;
}
/* Mobile : trois compteurs par ligne, sans icône ; valeur et libellé sur une ligne. */
.home-hero--mobile .home-hero__stat-icon {
  display: none;
}
.home-hero--mobile .home-hero__stat-value {
  font-size: 1rem;
}
.home-hero--mobile .home-hero__stat-value,
.home-hero--mobile .home-hero__stat-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
