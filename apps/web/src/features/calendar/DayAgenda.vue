<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Liste du jour choisi (design/cinema/DESIGN.md §4 Calendrier, `PC-Calendrier`,
// `B2-Agenda`) : titre du jour (Sora) et résumé, puis une carte par sortie
// (barre de la couleur du type collée à gauche, affiche, titre, ligne de méta
// « heure · code · titre de l'épisode » et instances, badge d'état avec son
// fond). Films d'abord,
// puis albums (lot 35c : titre de l'album, artiste en sous-titre), livres
// (lot 36c : auteur et format en sous-titre), tomes Audible (#460 : série,
// numéro et marché en sous-titre, état « annoncé » ou « disponible »), puis
// épisodes par heure, toutes affichées. Les épisodes d'une même série
// forment une carte (« 3x01 – 3x04 », nombre d'épisodes) qui déplie leur
// détail. La première d'une saison porte la mention « Nouvelle saison ». Une
// carte d'épisode ou de film ouvre l'aperçu rapide de sa bibliothèque, celle
// d'un album ou d'un livre sa fiche, celle d'un tome Audible son suivi.
// Sorties déjà vues par le compte (« Vu », lot 30) : atténuées, avec une coche
// (un groupe l'est quand tous ses épisodes sont vus).
// Sortie suivie par plusieurs instances (lot 32) : une pastille par instance
// (repère et nom sur ordinateur, repères seuls sur mobile), l'état de chacune
// en infobulle ; la pastille d'état est celle de la plus avancée.
import {
  AUDIBLE_CALENDAR_SLUG,
  type CalendarDownloadStatus,
  type CalendarEvent,
  type CalendarEventInstance,
} from '@hubarr/shared';
import { computed, reactive, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { msCheckCircleFill } from '../../components/symbols';
import ServiceDot from '../../components/ds/ServiceDot.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import { STATUS_COLORS } from '../../components/ds/status';
import { useFormat } from '../../app/format';
import { useSessionStore } from '../../app/stores/session';
import { episodeKey, showEpisodes, useWatched } from '../activity/watched';
import { marketLabel } from '../audible/audible-api';
import {
  dayHeading,
  episodeCode,
  episodeRange,
  eventKey,
  groupDay,
  isSeasonPremiere,
  sortDay,
  summarize,
  type CalendarColors,
} from './calendar-api';

const props = defineProps<{
  day: string;
  today: string;
  events: readonly CalendarEvent[];
  colors: CalendarColors;
  /** Couleur de repère de chaque instance, par slug. */
  instanceColors: ReadonlyMap<string, string>;
}>();
const emit = defineEmits<{ open: [event: CalendarEvent] }>();
const { t, locale } = useI18n();
const format = useFormat();
const session = useSessionStore();
const { smAndDown } = useDisplay();

const watched = useWatched();
function isWatched(ev: CalendarEvent): boolean {
  if (ev.type === 'album' || ev.type === 'book' || ev.type === 'audible') return false;
  if (ev.type === 'film') return ev.tmdbId !== null && watched.value.movies.has(ev.tmdbId);
  if (ev.season === null || ev.episode === null) return false;
  const episodes = showEpisodes(watched.value, { tvdbId: ev.tvdbId, tmdbId: ev.tmdbId });
  return episodes?.has(episodeKey(ev.season, ev.episode)) === true;
}

const sorted = computed(() => sortDay(props.events, session.preferences.display_timezone));

/** Groupes dépliés, refermés au changement de jour. */
const open = reactive(new Set<string>());
watch(
  () => props.day,
  () => {
    open.clear();
  },
);

/** Lignes affichées : sorties seules, en-têtes de groupe et épisodes dépliés. */
type Row =
  | { kind: 'event'; key: string; event: CalendarEvent; nested: boolean }
  | { kind: 'group'; key: string; event: CalendarEvent; events: CalendarEvent[] };
const rows = computed<Row[]>(() =>
  groupDay(sorted.value).flatMap((item): Row[] => {
    if (item.kind === 'single')
      return [{ kind: 'event', key: item.key, event: item.event, nested: false }];
    const [first] = item.events;
    if (!first) return [];
    const head: Row = { kind: 'group', key: item.key, event: first, events: item.events };
    if (!open.has(item.key)) return [head];
    return [
      head,
      ...item.events.map((ev): Row => ({
        kind: 'event',
        key: eventKey(ev),
        event: ev,
        nested: true,
      })),
    ];
  }),
);
function activate(row: Row) {
  if (row.kind === 'event') emit('open', row.event);
  else if (open.has(row.key)) open.delete(row.key);
  else open.add(row.key);
}
const premiereOf = (row: Row) =>
  row.kind === 'group' ? row.events.some(isSeasonPremiere) : isSeasonPremiere(row.event);
const rowWatched = (row: Row) =>
  row.kind === 'group' ? row.events.every(isWatched) : isWatched(row.event);
/** Instances d'une ligne (d'un groupe : celles de ses épisodes, sans doublon). */
function rowInstances(row: Row): CalendarEventInstance[] {
  if (row.kind === 'event') return row.event.instances;
  const bySlug = new Map<string, CalendarEventInstance>();
  for (const ev of row.events)
    for (const i of ev.instances) if (!bySlug.has(i.slug)) bySlug.set(i.slug, i);
  return [...bySlug.values()];
}
/** Bulle d'une instance : son nom et son état (Audible : le nom seul, l'état est dans le badge). */
const instanceTitle = (i: CalendarEventInstance) =>
  i.slug === AUDIBLE_CALENDAR_SLUG
    ? i.name
    : `${i.name} · ${t(`calendar.status.${i.downloadStatus}`)}`;
const rowSubtitle = (row: Row) =>
  row.kind === 'group' ? episodeRange(row.events) : subtitleOf(row.event);

const heading = computed(() => dayHeading(props.day, locale.value, smAndDown.value));
const summary = computed(() => {
  const s = summarize(props.events);
  const parts: string[] = [];
  if (props.day === props.today) parts.push(t('calendar.nav.today'));
  const counts: string[] = [];
  if (s.films > 0) counts.push(t('calendar.day.films', { count: s.films }));
  if (s.albums > 0) counts.push(t('calendar.day.albums', { count: s.albums }));
  if (s.books > 0) counts.push(t('calendar.day.books', { count: s.books }));
  if (s.audible > 0) counts.push(t('calendar.day.audible', { count: s.audible }));
  if (s.episodes > 0) counts.push(t('calendar.day.episodes', { count: s.episodes }));
  if (counts.length > 0) parts.push(counts.join(', '));
  return parts.join(' · ');
});

/** Badge d'état : téléchargé vert, en cours et à venir bleus, manquant orange, non suivi neutre. */
const statusColor = (status: CalendarDownloadStatus) => STATUS_COLORS[status];
/** Libellé d'état : « Annoncé » ou « Disponible » pour un tome Audible, sinon le statut de téléchargement. */
const statusLabel = (ev: CalendarEvent) =>
  ev.audibleState === undefined
    ? t(`calendar.status.${ev.downloadStatus}`)
    : t(`audible.book.state.${ev.audibleState}`);

const titleOf = (ev: CalendarEvent) => (ev.type === 'episode' ? (ev.seriesTitle ?? '') : ev.title);
function subtitleOf(ev: CalendarEvent): string {
  if (ev.type === 'film') return t(`calendar.event.release_${ev.releaseType}`);
  if (ev.type === 'album') return ev.artistName ?? t('calendar.event.type_album');
  if (ev.type === 'book') {
    // Livre (lot 36c) : auteur et format.
    const media = t(`books.media.${ev.mediaType ?? 'ebook'}`);
    return ev.authorName ? `${ev.authorName} · ${media}` : media;
  }
  if (ev.type === 'audible') {
    // Tome Audible (#460) : série et numéro (sinon l'auteur), puis le marché.
    const series =
      ev.seriesTitle === null
        ? ev.authorName
        : ev.sequence == null
          ? ev.seriesTitle
          : `${ev.seriesTitle} · ${t('audible.book.sequence', { sequence: ev.sequence })}`;
    const market = ev.market === undefined ? null : marketLabel(ev.market);
    return [series, market].filter((v) => v != null && v !== '').join(' · ');
  }
  return ev.title ? `${episodeCode(ev)} · ${ev.title}` : episodeCode(ev);
}
const timeOf = (ev: CalendarEvent) => (ev.airDateUtc ? format.time(ev.airDateUtc) : null);
</script>

<template>
  <section class="agenda" data-test="calendar-day">
    <header class="agenda__head">
      <h2 class="agenda__title" data-test="calendar-day-title">{{ heading }}</h2>
      <span v-if="summary" class="agenda__summary text-muted">{{ summary }}</span>
    </header>

    <p v-if="events.length === 0" class="agenda__empty text-muted">
      {{ t('calendar.day.empty') }}
    </p>
    <ul v-else class="agenda__list">
      <li
        v-for="row in rows"
        :key="row.key"
        :class="{ agenda__nested: row.kind === 'event' && row.nested }"
      >
        <button
          type="button"
          class="agenda-item"
          :class="{ 'agenda-item--watched': rowWatched(row) }"
          :disabled="row.kind === 'event' && row.event.id === null"
          :data-test="row.kind === 'group' ? 'calendar-event-group' : 'calendar-event'"
          :data-status="row.kind === 'event' ? row.event.downloadStatus : undefined"
          :aria-expanded="row.kind === 'group' ? open.has(row.key) : undefined"
          @click="activate(row)"
        >
          <span
            class="agenda-item__bar"
            :style="{ background: colors[row.event.type] }"
            aria-hidden="true"
          />
          <span class="agenda-item__poster">
            <v-img v-if="row.event.poster" :src="row.event.poster" cover alt="" />
          </span>
          <span class="agenda-item__body">
            <span class="agenda-item__heading">
              <span class="agenda-item__title">{{ titleOf(row.event) }}</span>
              <v-icon
                v-if="rowWatched(row)"
                class="agenda-item__watched"
                :icon="msCheckCircleFill"
                size="16"
                role="img"
                :aria-label="t('activity.watched.title')"
                data-test="calendar-event-watched"
              />
              <span
                v-if="premiereOf(row)"
                class="agenda-item__premiere"
                data-test="calendar-event-premiere"
                >{{ t('calendar.event.season_premiere') }}</span
              >
            </span>
            <!-- Méta : heure · sous-titre, puis les instances (nom et repère
                 sur ordinateur ; repères seuls sur mobile, s'il y en a
                 plusieurs). -->
            <span class="agenda-item__meta">
              <span v-if="timeOf(row.event)" class="num">{{ timeOf(row.event) }}</span>
              <span v-if="timeOf(row.event)" aria-hidden="true">·</span>
              <span class="agenda-item__subtitle">{{ rowSubtitle(row) }}</span>
              <span
                v-if="smAndDown && rowInstances(row).length > 1"
                class="agenda-item__instances"
                data-test="calendar-event-instances"
              >
                <span
                  v-for="i in rowInstances(row)"
                  :key="i.slug"
                  class="agenda-item__instance"
                  :title="instanceTitle(i)"
                >
                  <ServiceDot :color="instanceColors.get(i.slug)" />
                  <span class="d-sr-only">{{ i.name }}</span>
                </span>
              </span>
              <template v-else-if="!smAndDown">
                <span aria-hidden="true">·</span>
                <span class="agenda-item__instances" data-test="calendar-event-instances">
                  <span
                    v-for="i in rowInstances(row)"
                    :key="i.slug"
                    class="agenda-item__instance"
                    :title="instanceTitle(i)"
                    data-test="calendar-event-instance"
                  >
                    <ServiceDot :color="instanceColors.get(i.slug)" />
                    <span class="text-truncate">{{ i.name }}</span>
                  </span>
                </span>
              </template>
            </span>
          </span>
          <span
            v-if="row.kind === 'group'"
            class="agenda-item__count num"
            :aria-label="t('calendar.day.group', { count: row.events.length })"
            data-test="calendar-event-count"
            >{{ row.events.length }}</span
          >
          <StatusChip
            v-else
            class="agenda-item__status"
            :color="statusColor(row.event.downloadStatus)"
            :label="statusLabel(row.event)"
            data-test="calendar-event-status"
          />
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.agenda__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
  margin-bottom: 12px;
}
.agenda__title {
  margin: 0;
  font-family: var(--hb-font-heading);
  font-size: 20px;
  font-weight: 700;
  line-height: 1.3;
}
.agenda__summary {
  font-size: 13px;
}
.agenda__empty {
  padding: 24px 0;
  font-size: 0.875rem;
}
.agenda__list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.agenda__nested {
  margin-inline-start: 24px;
}
/* Carte de sortie : rayon 20, barre de type de 5 px collée à gauche. */
.agenda-item {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  overflow: hidden;
  padding: 12px 16px 12px 0;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 20px;
  background: rgb(var(--v-theme-surface));
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.agenda-item:hover:not(:disabled) {
  background: rgb(var(--v-theme-surface-alt));
}
.agenda-item:disabled {
  cursor: default;
}
.agenda-item:focus-visible {
  outline: var(--hb-focus-ring);
  outline-offset: 2px;
}
.agenda-item--watched .agenda-item__poster,
.agenda-item--watched .agenda-item__body {
  opacity: 0.6;
}
.agenda-item__watched {
  flex: none;
  align-self: center;
  color: rgb(var(--v-theme-success));
}
.agenda-item__bar {
  flex: none;
  align-self: stretch;
  width: 5px;
}
.agenda-item__poster {
  flex: none;
  width: 48px;
  height: 72px;
  overflow: hidden;
  border-radius: 10px;
  background: rgb(var(--v-theme-surface-alt));
}
.agenda-item__poster :deep(.v-img) {
  height: 100%;
}
.agenda-item__body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.agenda-item__heading {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.agenda-item__premiere {
  flex: none;
  padding: 1px 8px;
  border-radius: var(--hb-radius-badge);
  background: rgb(var(--v-theme-info-soft));
  color: rgb(var(--v-theme-info));
  font-size: 0.6875rem;
  font-weight: 700;
}
.agenda-item__title {
  overflow: hidden;
  font-size: 16px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.agenda-item__meta {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: rgb(var(--v-theme-muted));
  font-size: 13px;
}
.agenda-item__subtitle {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.agenda-item__instances {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  gap: 4px 10px;
  min-width: 0;
  overflow: hidden;
}
.agenda-item__instance {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.agenda-item__status {
  flex: none;
  max-width: 45%;
}
.agenda-item__count {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 2px solid rgb(var(--v-theme-info));
  border-radius: 50%;
  color: rgb(var(--v-theme-info));
  font-size: 0.8125rem;
  font-weight: 700;
}
/* Mobile : titre du jour Sora 17, carte au rayon 18, barre de 4 px, affiche
   40 × 60. */
@media (max-width: 959px) {
  .agenda__title {
    font-size: 17px;
  }
  .agenda__summary {
    font-size: 12px;
  }
  .agenda__list {
    gap: 10px;
  }
  .agenda-item {
    gap: 12px;
    padding: 10px 14px 10px 0;
    border-radius: 18px;
  }
  .agenda__nested {
    margin-inline-start: 16px;
  }
  .agenda-item__bar {
    width: 4px;
  }
  .agenda-item__poster {
    width: 40px;
    height: 60px;
    border-radius: 8px;
  }
  .agenda-item__title {
    font-size: 15px;
  }
  .agenda-item__meta {
    font-size: 12px;
  }
}
</style>
