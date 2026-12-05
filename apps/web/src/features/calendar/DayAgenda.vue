<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Liste du jour choisi (design/refonte/DESIGN.md §4 Calendrier) : titre du
// jour et résumé, puis une carte par sortie (barre de la couleur du type,
// affiche, titre, sous-titre, heure en mono et instance, état). Films d'abord,
// puis albums (lot 35c : titre de l'album, artiste en sous-titre), livres
// (lot 36c : auteur et format en sous-titre), puis
// épisodes par heure, toutes affichées. Les épisodes d'une même série
// forment une carte (« 3x01 – 3x04 », nombre d'épisodes) qui déplie leur
// détail. La première d'une saison porte la mention « Nouvelle saison ». Une
// carte d'épisode ou de film ouvre l'aperçu rapide de sa bibliothèque, celle
// d'un album ou d'un livre sa fiche.
// Sorties déjà vues par le compte (« Vu », lot 30) : atténuées, avec une coche
// (un groupe l'est quand tous ses épisodes sont vus).
// Sortie suivie par plusieurs instances (lot 32) : une pastille par instance
// (repère et nom sur ordinateur, repères seuls sur mobile), l'état de chacune
// en infobulle ; la pastille d'état est celle de la plus avancée.
import type { CalendarDownloadStatus, CalendarEvent, CalendarEventInstance } from '@hubarr/shared';
import { computed, reactive, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { msCheckCircleFill } from '../../components/symbols';
import ServiceDot from '../../components/ds/ServiceDot.vue';
import StatusDot from '../../components/ds/StatusDot.vue';
import { useFormat } from '../../app/format';
import { useSessionStore } from '../../app/stores/session';
import { episodeKey, showEpisodes, useWatched } from '../activity/watched';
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
  if (ev.type === 'album' || ev.type === 'book') return false;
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
const instanceTitle = (i: CalendarEventInstance) =>
  `${i.name} · ${t(`calendar.status.${i.downloadStatus}`)}`;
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
  if (s.episodes > 0) counts.push(t('calendar.day.episodes', { count: s.episodes }));
  if (counts.length > 0) parts.push(counts.join(', '));
  return parts.join(' · ');
});

/** Texte et fond teinté de la pastille d'état (gris lisible pour « non suivi »). */
const TONES: Record<CalendarDownloadStatus, [text: string, soft: string]> = {
  downloaded: ['success', 'success-soft'],
  downloading: ['primary', 'accent-soft'],
  missing: ['warning', 'warning-soft'],
  upcoming: ['info', 'info-soft'],
  unmonitored: ['faint', 'surface-alt'],
};
function statusStyle(status: CalendarDownloadStatus): Record<string, string> {
  const [text, soft] = TONES[status];
  const style: Record<string, string> = { color: `rgb(var(--v-theme-${text}))` };
  if (!smAndDown.value) style.background = `rgb(var(--v-theme-${soft}))`;
  return style;
}

const titleOf = (ev: CalendarEvent) => (ev.type === 'episode' ? (ev.seriesTitle ?? '') : ev.title);
function subtitleOf(ev: CalendarEvent): string {
  if (ev.type === 'film') return t(`calendar.event.release_${ev.releaseType}`);
  if (ev.type === 'album') return ev.artistName ?? t('calendar.event.type_album');
  if (ev.type === 'book') {
    // Livre (lot 36c) : auteur et format.
    const media = t(`books.media.${ev.mediaType ?? 'ebook'}`);
    return ev.authorName ? `${ev.authorName} · ${media}` : media;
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
            <span v-if="!smAndDown" class="agenda-item__subtitle">{{ rowSubtitle(row) }}</span>
            <span class="agenda-item__meta">
              <template v-if="smAndDown">
                <span v-if="timeOf(row.event)" class="mono">{{ timeOf(row.event) }}</span>
                <span v-if="timeOf(row.event)" aria-hidden="true">·</span>
                <span class="text-truncate">{{ rowSubtitle(row) }}</span>
                <span
                  v-if="rowInstances(row).length > 1"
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
              </template>
              <template v-else>
                <span v-if="timeOf(row.event)" class="mono">{{ timeOf(row.event) }}</span>
                <span v-if="timeOf(row.event)" aria-hidden="true">·</span>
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
            class="agenda-item__count mono"
            :aria-label="t('calendar.day.group', { count: row.events.length })"
            data-test="calendar-event-count"
            >{{ row.events.length }}</span
          >
          <span
            v-else
            class="agenda-item__status"
            :class="{ 'agenda-item__status--pill': !smAndDown }"
            :style="statusStyle(row.event.downloadStatus)"
            data-test="calendar-event-status"
          >
            <StatusDot
              :status="row.event.downloadStatus"
              :label="t(`calendar.status.${row.event.downloadStatus}`)"
            />
          </span>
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
  gap: 4px 12px;
  margin-bottom: 14px;
}
.agenda__title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  letter-spacing: -0.01em;
}
.agenda__summary {
  font-size: 0.8125rem;
}
.agenda__empty {
  padding: 24px 0;
  font-size: 0.875rem;
}
.agenda__list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.agenda__nested {
  margin-inline-start: 24px;
}
.agenda-item {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 12px 16px 12px 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 14px;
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
  outline: 2px solid rgb(var(--v-theme-primary));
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
  width: 3px;
  border-radius: 2px;
}
.agenda-item__poster {
  flex: none;
  width: 44px;
  height: 66px;
  overflow: hidden;
  border-radius: 6px;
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
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}
.agenda-item__premiere {
  flex: none;
  padding: 1px 6px;
  border-radius: 6px;
  background: rgb(var(--v-theme-info-soft));
  color: rgb(var(--v-theme-info));
  font-size: 0.6875rem;
  font-weight: 600;
}
.agenda-item__title {
  overflow: hidden;
  font-size: 0.9375rem;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.agenda-item__subtitle {
  overflow: hidden;
  color: rgb(var(--v-theme-subtle));
  font-size: 0.8125rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.agenda-item__meta {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
.agenda-item__instances {
  display: flex;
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
  font-size: 0.75rem;
  font-weight: 500;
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
  font-weight: 600;
}
.agenda-item__status--pill {
  padding: 4px 10px;
  border-radius: 8px;
}
@media (max-width: 959px) {
  .agenda__title {
    font-size: 1rem;
  }
  .agenda-item {
    gap: 12px;
    padding: 10px 12px 10px 10px;
  }
  .agenda__nested {
    margin-inline-start: 16px;
  }
  .agenda-item__poster {
    width: 36px;
    height: 54px;
  }
}
</style>
