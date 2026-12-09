<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Zone de salutation de l'accueil (design/cinema/DESIGN.md §4, planches
// `PC-Accueil` et `B2-Home`) : en tête de page, hors de la grille des widgets
// (ni déplaçable ni retirable), sur le dégradé fixe de la zone, identique en
// clair et en sombre. Jour, date et heure (fuseau d'affichage, relus toutes
// les 30 s), salutation (titre de la page), boutons ronds translucides (slot
// `actions` : recherche et cloche sur mobile, disposition), chiffres clés (films, séries,
// sorties sous 7 jours, débit, files, lectures ; les trois premiers disponibles
// sur mobile).
//
// PC : image du titre mis en avant (film de la bibliothèque avec fanart, sinon
// tendance TMDB) dans un calque à droite, en fondu vers la gauche, et carte
// « Dans votre bibliothèque » en bas à droite. Mobile (lot 5B, #320) : la même
// image en fond de toute la zone, voilée et en fondu vers le bas, et une seule
// ligne « Titre · année › » en pied, qui ouvre la fiche. Sans titre à mettre
// en avant, le dégradé seul.
//
// Mode édition de l'accueil (`editing`, lot 6) : badge « Zone fixe » (la zone
// n'est ni déplaçable ni retirable), à côté de la date sur PC, dans la ligne
// de pied sur mobile.
import { TORRENT_CLIENTS, USENET_CLIENTS, dayInZone, hourInZone } from '@hubarr/shared';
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
import { useSessionStore } from '../../app/stores/session';
import {
  msCalendarMonth,
  msChevronRight,
  msDownload,
  msMovie,
  msPlayArrowFill,
  msPlayCircle,
  msTv,
  msViewList,
  msLock,
} from '../../components/symbols';
import {
  LIVE_POLL_MS,
  dashboardApi,
  greetingKey,
  throughputTotals,
  weekdayKey,
} from './dashboard-api';
import { useDashboardQueue } from './use-dashboard-queue';

defineProps<{
  /** Mode édition de l'accueil : badge « Zone fixe ». */
  editing?: boolean;
}>();
const { t, locale } = useI18n();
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
/** Date en capitales espacées : courte sur mobile (jour et heure). */
const clockText = computed(() =>
  (smAndDown.value
    ? [weekday.value, format.time(now.value)]
    : [weekday.value, format.date(now.value), format.time(now.value)]
  ).join(' · '),
);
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
/** Titre mis en avant : image et carte sur PC, image et ligne de pied sur mobile. */
const spot = computed(() => hero.data.value?.spotlight ?? null);
const ctaKey = computed(() =>
  spot.value?.source === 'library'
    ? 'dashboard.hero_badge.cta_view'
    : 'dashboard.hero_badge.cta_discover',
);
const rating = computed(() =>
  spot.value?.rating
    ? new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1 }).format(spot.value.rating)
    : null,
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

type StatKey = 'films' | 'series' | 'upcoming' | 'speed' | 'queue' | 'streams';
interface Stat {
  key: StatKey;
  value: string;
  /** Nombre pour l'accord du libellé (pluriel). */
  count: number;
  /** Précision au survol (débit montant, éléments à traiter). */
  title?: string;
  /** Point orange : éléments à traiter (texte lu par les lecteurs d'écran). */
  warn?: boolean;
}

/** Ordre de priorité sur mobile, où seuls les trois premiers disponibles s'affichent. */
/** Icône de chaque chiffre (décorative : le libellé dit ce qu'il compte). */
const STAT_ICONS: Record<StatKey, string> = {
  films: msMovie,
  series: msTv,
  upcoming: msCalendarMonth,
  speed: msDownload,
  queue: msViewList,
  streams: msPlayCircle,
};

const MOBILE_ORDER: readonly StatKey[] = [
  'films',
  'series',
  'speed',
  'queue',
  'streams',
  'upcoming',
];

/** Chiffres, dans l'ordre PC : un service absent ou illisible n'a pas de chiffre. */
const allStats = computed<Stat[]>(() => {
  const list: Stat[] = [];
  const data = hero.data.value;
  const counted = (key: StatKey, count: number): Stat => ({ key, value: String(count), count });
  if (data !== undefined) {
    if (data.stats.films !== null) list.push(counted('films', data.stats.films));
    if (data.stats.series !== null) list.push(counted('series', data.stats.series));
    if (data.stats.films !== null || data.stats.series !== null)
      list.push(counted('upcoming', data.upcomingCount));
  }
  const clients = throughput.data.value?.clients ?? [];
  if (downloads.value && (throughput.isPending.value || clients.length > 0)) {
    const total = throughputTotals(clients);
    list.push({
      key: 'speed',
      // L'icône de téléchargement tient lieu de flèche descendante.
      value: throughput.data.value ? format.speed(total.down) : '…',
      count: 0,
      title: `↑ ${format.speed(total.up)}`,
    });
  }
  if (queue.instances.value.length > 0) {
    const problems = queue.problems.value.length;
    list.push({
      key: 'queue',
      value: queue.loading.value ? '…' : String(queue.rows.value.length),
      count: queue.rows.value.length,
      warn: problems > 0,
      ...(problems > 0 ? { title: t('dashboard.home.queues_blocked', { count: problems }) } : {}),
    });
  }
  if (streams.source.value !== null) {
    list.push({
      key: 'streams',
      value: streams.loading.value ? '…' : String(streams.streamCount.value),
      count: streams.streamCount.value,
    });
  }
  return list;
});
const stats = computed<Stat[]>(() =>
  smAndDown.value
    ? [...allStats.value]
        .sort((a, b) => MOBILE_ORDER.indexOf(a.key) - MOBILE_ORDER.indexOf(b.key))
        .slice(0, 3)
    : allStats.value,
);
</script>

<template>
  <section
    class="home-hero"
    :class="{ 'home-hero--mobile': smAndDown }"
    aria-labelledby="home-hero-title"
    data-test="dashboard-hero"
  >
    <!-- Image du titre mis en avant : décorative (le titre est dans la carte). -->
    <div v-if="spot" class="home-hero__image" aria-hidden="true" data-test="hero-image">
      <v-img
        :src="spot.url"
        cover
        :position="smAndDown ? 'center 30%' : undefined"
        class="home-hero__img"
        alt=""
      />
    </div>

    <div class="home-hero__top">
      <div class="home-hero__overline">
        <span data-test="dashboard-clock">{{ clockText }}</span>
        <span v-if="editing && !smAndDown" class="home-hero__fixed" data-test="hero-fixed"
          ><v-icon :icon="msLock" size="12" />{{ t('dashboard.layout.fixed_zone') }}</span
        >
      </div>
      <div v-if="$slots.actions" class="home-hero__actions hb-on-image">
        <slot name="actions" />
      </div>
    </div>

    <div class="home-hero__body">
      <div class="home-hero__main">
        <h1 id="home-hero-title" class="home-hero__greeting">
          <span data-test="page-title">{{ greeting }}</span>
        </h1>
        <dl v-if="stats.length > 0" class="home-hero__stats">
          <div
            v-for="s in stats"
            :key="s.key"
            class="home-hero__stat"
            :title="s.title"
            :data-stat="s.key"
            data-test="hero-stat"
          >
            <span class="home-hero__stat-icon" aria-hidden="true"
              ><v-icon :icon="STAT_ICONS[s.key]" :size="smAndDown ? 16 : 20"
            /></span>
            <dt
              class="home-hero__stat-label"
              :class="{ 'd-sr-only': smAndDown && s.key === 'speed' }"
            >
              {{ t(`dashboard.hero.stats.${s.key}`, { count: s.count }) }}
              <template v-if="s.warn">
                <span class="home-hero__warn" aria-hidden="true" data-test="hero-stat-warn" />
                <span class="d-sr-only">{{ s.title }}</span>
              </template>
            </dt>
            <dd class="home-hero__stat-value num" data-test="hero-stat-value">{{ s.value }}</dd>
          </div>
        </dl>
      </div>

      <article v-if="spot && !smAndDown" class="home-hero__spot" data-test="hero-spot">
        <span class="home-hero__badge">{{ t(`dashboard.hero_badge.${spot.badge}`) }}</span>
        <h2 class="home-hero__title">{{ spot.title }}</h2>
        <div class="home-hero__meta num">
          <span v-if="rating">★ {{ rating }}/10</span>
          <span v-if="spot.year">{{ spot.year }}</span>
          <span v-if="spot.runtime">{{
            t('dashboard.quicklook.runtime', { min: spot.runtime })
          }}</span>
        </div>
        <div v-if="spot.quality || spot.genres.length > 0" class="home-hero__tags">
          <span v-if="spot.quality" class="home-hero__tag">{{ spot.quality }}</span>
          <span v-for="g in spot.genres" :key="g" class="home-hero__tag">{{ g }}</span>
        </div>
        <p v-if="spot.overview" class="home-hero__overview">{{ spot.overview }}</p>
        <v-btn
          v-if="spot.ref"
          :prepend-icon="msPlayArrowFill"
          variant="flat"
          class="home-hero__cta"
          data-test="hero-cta"
          @click="openQuickLook(spot.ref)"
          >{{ t(ctaKey) }}</v-btn
        >
      </article>
    </div>

    <!-- Mobile : ligne de pied, titre mis en avant (ouvre la fiche) et badge
         « Zone fixe » du mode édition. -->
    <div v-if="smAndDown && (spot || editing)" class="home-hero__foot">
      <component
        :is="spot.ref ? 'button' : 'div'"
        v-if="spot"
        :type="spot.ref ? 'button' : undefined"
        class="home-hero__spot-line"
        data-test="hero-spot-line"
        @click="spot.ref && openQuickLook(spot.ref)"
      >
        <span class="home-hero__spot-title">{{ spot.title }}</span>
        <span v-if="spot.year" class="home-hero__spot-year num">· {{ spot.year }}</span>
        <span v-if="spot.ref" class="d-sr-only">, {{ t(ctaKey) }}</span>
        <v-icon v-if="spot.ref" :icon="msChevronRight" size="18" aria-hidden="true" />
      </component>
      <span v-if="editing" class="home-hero__fixed home-hero__fixed--foot" data-test="hero-fixed"
        ><v-icon :icon="msLock" size="12" />{{ t('dashboard.layout.fixed_zone') }}</span
      >
    </div>
  </section>
</template>

<style scoped>
/* Mesures des planches `PC-Accueil` (480 px minimum à la demande de
   l'utilisateur, 420 sur la planche, rayon 32, padding
   24 28 28 36) et `B2-Home` (rayon 28, padding 12 12 16 20). */
.home-hero {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 480px;
  margin-bottom: var(--hb-grid-gap);
  padding: 24px 28px 28px 36px;
  overflow: hidden;
  border-radius: var(--hb-radius-hero);
  background: var(--hb-hero-gradient);
  color: var(--hb-hero-text);
}
.home-hero--mobile {
  gap: 0;
  min-height: 232px;
  padding: 12px 12px 16px 20px;
  background: var(--hb-hero-gradient-mobile);
}

/* Calque image : 62 % de la largeur à droite, fondu vers la gauche, voilé
   pour garder le texte blanc lisible. */
.home-hero__image {
  position: absolute;
  inset: 0 0 0 auto;
  width: 62%;
  -webkit-mask-image: linear-gradient(to right, transparent, #000 38%);
  mask-image: linear-gradient(to right, transparent, #000 38%);
}
.home-hero__img {
  height: 100%;
}
.home-hero__image::after {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--hb-hero-image-veil);
}
/* Mobile : l'image couvre toute la zone, en fondu vers le bas (les chiffres
   et la ligne de pied restent sur le dégradé), sous le voile indigo et la
   lueur orangée de la zone. */
.home-hero--mobile .home-hero__image {
  width: 100%;
  -webkit-mask-image: linear-gradient(to bottom, #000 40%, transparent 92%);
  mask-image: linear-gradient(to bottom, #000 40%, transparent 92%);
}
.home-hero--mobile .home-hero__image::after {
  background: var(--hb-hero-image-veil-mobile);
}

.home-hero__top,
.home-hero__body {
  position: relative;
  display: flex;
  gap: 24px;
}
.home-hero__top {
  align-items: flex-start;
  justify-content: space-between;
}
.home-hero--mobile .home-hero__top {
  align-items: center;
  gap: 12px;
}
.home-hero__overline {
  min-width: 0;
  padding-top: 12px;
  color: var(--hb-hero-text-soft);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 1.4px;
  text-transform: uppercase;
}
.home-hero--mobile .home-hero__overline {
  padding-top: 0;
  font-size: var(--hb-text-micro);
  letter-spacing: var(--hb-tracking-micro);
}
/* Badge « Zone fixe » : 26 px, blanc à .18, 11 px 700. */
.home-hero__fixed {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  margin-left: 12px;
  padding: 0 10px;
  border-radius: var(--hb-radius-pill);
  background: var(--hb-hero-fixed);
  color: var(--hb-hero-text);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: normal;
  text-transform: none;
  vertical-align: middle;
}
.home-hero__fixed--foot {
  flex: none;
  margin: 0 0 0 auto;
}

/* Ligne de pied mobile : « Titre · année › » sur une ligne (points de
   suspension), cible tactile de 44 px. */
.home-hero__foot {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  margin-top: 8px;
}
.home-hero__spot-line {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  gap: 4px;
  min-width: 0;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--hb-hero-text);
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  text-align: start;
}
button.home-hero__spot-line {
  cursor: pointer;
}
.home-hero__spot-line:focus-visible {
  border-radius: 8px;
  outline: 2px solid var(--hb-hero-text);
  outline-offset: 2px;
}
.home-hero__spot-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.home-hero__spot-year {
  flex: none;
  color: var(--hb-hero-text-soft);
  font-weight: 500;
}
.home-hero__actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
}
.home-hero--mobile .home-hero__actions {
  gap: 4px;
}

.home-hero__body {
  flex: 1 1 auto;
  align-items: flex-end;
  justify-content: space-between;
}
.home-hero__main {
  min-width: 0;
}
.home-hero__greeting {
  margin: 0;
  font-family: var(--hb-font-heading);
  font-size: 40px;
  font-weight: 700;
  letter-spacing: -1px;
  line-height: 1.15;
  overflow-wrap: anywhere;
}
.home-hero--mobile .home-hero__greeting {
  margin-top: 4px;
  font-size: 28px;
  letter-spacing: -0.5px;
}

/* Chiffres : icône dans une pastille translucide, valeur 20 px au-dessus du
   libellé sur PC ; « 16 films » en ligne derrière une petite icône sur
   mobile (13 px). */
.home-hero__stats {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 28px;
  margin: 20px 0 0;
  font-size: 14px;
}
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
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--hb-hero-card);
}
.home-hero__stat-value {
  grid-area: value;
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.25;
}
.home-hero__stat-label {
  display: flex;
  grid-area: label;
  align-items: center;
  gap: 6px;
  color: rgba(255, 255, 255, 0.9);
}
/* PC moyen (barre latérale + carte de mise en avant) : six chiffres en deux
   rangées régulières de trois plutôt qu'un retour à la ligne quelconque. */
@media (max-width: 1599px) {
  .home-hero__stats {
    display: grid;
    grid-template-columns: repeat(3, max-content);
    column-gap: 28px;
  }
}
.home-hero--mobile .home-hero__stats {
  display: flex;
  flex-wrap: nowrap;
  gap: 14px;
  margin-top: 16px;
  font-size: 13px;
}
.home-hero--mobile .home-hero__stat {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  white-space: nowrap;
}
/* Mobile : le libellé suit la valeur, l'icône les précède. */
.home-hero--mobile .home-hero__stat-icon {
  order: -2;
  width: auto;
  height: auto;
  background: none;
}
.home-hero--mobile .home-hero__stat-value {
  order: -1;
  font-size: 13px;
  line-height: inherit;
}
.home-hero__warn {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--hb-hero-warn);
}

/* Carte « Dans votre bibliothèque » : 380 px, padding 16 18, rayon 22. */
.home-hero__spot {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  width: 380px;
  max-width: 45%;
  padding: 16px 18px;
  border-radius: 22px;
  background: var(--hb-hero-card);
}
.home-hero__badge {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 10px;
  border-radius: var(--hb-radius-badge);
  background: var(--hb-hero-badge);
  color: var(--hb-hero-on-badge);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.4px;
  text-transform: uppercase;
}
.home-hero__title {
  margin: 0;
  font-family: var(--hb-font-heading);
  font-size: 22px;
  font-weight: 700;
  line-height: 1.2;
}
.home-hero__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0 6px;
  color: var(--hb-hero-text-soft);
  font-size: 13px;
}
.home-hero__meta > span + span::before {
  content: '·';
  margin-inline-end: 6px;
}
.home-hero__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.home-hero__tag {
  padding: 2px 8px;
  border: 1px solid rgba(255, 255, 255, 0.4);
  border-radius: var(--hb-radius-badge);
  font-size: 11px;
  font-weight: 600;
}
.home-hero__overview {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  color: var(--hb-hero-text-soft);
  font-size: 13px;
}
.home-hero__cta {
  margin-top: 4px;
  background: var(--hb-hero-badge);
  color: var(--hb-hero-on-cta);
}
.home-hero__cta:focus-visible {
  outline-color: var(--hb-hero-text);
}

@media (prefers-reduced-motion: reduce) {
  .home-hero__image :deep(*) {
    transition: none;
  }
}
</style>
