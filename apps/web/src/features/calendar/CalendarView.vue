<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Calendrier (design/cinema/DESIGN.md §4 Calendrier, `PC-Calendrier`,
// `B2-Agenda`) : sorties Radarr, épisodes Sonarr, albums Lidarr et livres
// Chaptarr de toutes les instances, dédoublonnés par le serveur, et tomes
// annoncés des suivis Audible du compte (#460). Carte du mois
// à points (aucun titre dans la grille, conçue pour 1 000+ sorties, 640 px au
// plus) et liste du jour choisi, à droite sur grand écran, dessous sinon.
// En-tête PC : type en puces, « Filtres · N » (statuts, instances, non suivis,
// sous-types ; mémorisés dans le navigateur), iCal. Mobile : un bouton rond
// Filtres à pastille de compteur, qui ouvre une feuille du bas (type et iCal
// compris). `?date=AAAA-MM-JJ` choisit le jour à l'ouverture.
// Bannières « injoignable » par service ; une sortie ouvre l'aperçu rapide
// (film, série), la fiche de l'album ou du livre, ou le suivi Audible.
import {
  AUDIBLE_CALENDAR_SLUG,
  CHAPTARR_CALENDAR_SLUG,
  dayInZone,
  type CalendarEvent,
} from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { VBottomSheet } from 'vuetify/components';
import DialogTitle from '../../components/DialogTitle.vue';
import PageHeader from '../../components/ds/PageHeader.vue';
import FilterChips from '../../components/ds/FilterChips.vue';
import type { FilterChipOption } from '../../components/ds/types';
import { msCalendarMonth, msContentCopy, msFilterList } from '../../components/symbols';
import { absoluteAppUrl } from '../../app/base-path';
import { openQuickLook } from '../../app/overlays';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import { useHubarrTheme } from '../../app/theme/controller';
import { instanceColor, serviceColor } from '@hubarr/shared';
import CalendarFiltersPanel from './CalendarFiltersPanel.vue';
import CalendarMonth from './CalendarMonth.vue';
import DayAgenda from './DayAgenda.vue';
import {
  activeFilterCount,
  byDay,
  calendarApi,
  defaultFilters,
  filterEvents,
  readStoredFilters,
  storeFilters,
  type CalendarFilters,
  type KindFilter,
} from './calendar-api';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const session = useSessionStore();
const notify = useNotifyStore();
const theme = useHubarrTheme();
const { smAndDown } = useDisplay();

const query = useQuery({
  queryKey: ['calendar'],
  queryFn: ({ signal }) => calendarApi.events(signal),
  staleTime: 60_000,
  retry: false,
});

const today = computed(
  () =>
    dayInZone(new Date(), session.preferences.display_timezone) ??
    new Date().toISOString().slice(0, 10),
);
const isDay = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const selected = ref(isDay(route.query.date) ? route.query.date : today.value);
const month = ref(`${selected.value.slice(0, 7)}-01`);

function shift(delta: -1 | 1): void {
  const d = new Date(`${month.value}T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + delta);
  month.value = d.toISOString().slice(0, 10);
  // Nouveau mois : aujourd'hui s'il en fait partie, sinon le 1er.
  selected.value = today.value.startsWith(month.value.slice(0, 7)) ? today.value : month.value;
}
function goToday(): void {
  selected.value = today.value;
  month.value = `${today.value.slice(0, 7)}-01`;
}

const filters = ref<CalendarFilters>(readStoredFilters());
watch(
  filters,
  (value) => {
    storeFilters(value);
  },
  { deep: true },
);
const filterCount = computed(() => activeFilterCount(filters.value));
function patchFilters(patch: Partial<CalendarFilters>): void {
  filters.value = { ...filters.value, ...patch };
}
function resetFilters(): void {
  filters.value = { ...defaultFilters(), kind: filters.value.kind };
}
const filtersOpen = ref(false);

const colors = computed(() => ({
  film: serviceColor('radarr', theme.dark.value),
  episode: serviceColor('sonarr', theme.dark.value),
  album: serviceColor('lidarr', theme.dark.value),
  book: serviceColor('chaptarr', theme.dark.value),
  audible: serviceColor('audible', theme.dark.value),
}));
/** Films et épisodes proposés quand Radarr, ou Sonarr, est lisible. */
const showFilms = computed(() => query.data.value?.radarrConfigured !== false);
const showEpisodes = computed(() => query.data.value?.sonarrConfigured !== false);
/** Albums proposés quand une instance Lidarr est lisible (lot 35c). */
const showAlbums = computed(() => query.data.value?.lidarrConfigured === true);
/** Livres proposés quand Chaptarr est lisible (lot 36c). */
const showBooks = computed(() => query.data.value?.chaptarrConfigured === true);
/** Tomes Audible proposés quand le compte suit au moins un élément (#460). */
const showAudible = computed(() => query.data.value?.audibleConfigured === true);
/** Puces de type (`calendar-kind-*`), point de couleur du service en repère. */
const kindOptions = computed<FilterChipOption<KindFilter>[]>(() => [
  { value: 'all', label: t('calendar.filter.all') },
  ...(showFilms.value
    ? [{ value: 'film' as const, label: t('calendar.legend.film'), dot: colors.value.film }]
    : []),
  ...(showEpisodes.value
    ? [
        {
          value: 'episode' as const,
          label: t('calendar.legend.episode'),
          dot: colors.value.episode,
        },
      ]
    : []),
  ...(showAlbums.value
    ? [{ value: 'album' as const, label: t('calendar.legend.album'), dot: colors.value.album }]
    : []),
  ...(showBooks.value
    ? [{ value: 'book' as const, label: t('calendar.legend.book'), dot: colors.value.book }]
    : []),
  ...(showAudible.value
    ? [
        {
          value: 'audible' as const,
          label: t('calendar.legend.audible'),
          dot: colors.value.audible,
        },
      ]
    : []),
]);
const kind = computed({
  get: () => filters.value.kind,
  set: (value: KindFilter) => {
    patchFilters({ kind: value });
  },
});

/**
 * Instances lisibles, avec leur couleur de repère (filtre et liste du jour) ;
 * Chaptarr, instance unique, sous son repère fixe (`chaptarr`, lot 36c), de
 * même qu'Audible (`audible`, #460).
 */
const instances = computed(() => [
  ...(['radarr', 'sonarr', 'lidarr'] as const).flatMap((service) =>
    (session.services.instances[service] ?? [])
      .filter((row) => row.enabled)
      .map((row, index) => ({
        slug: row.slug,
        name: row.name,
        color: instanceColor(service, index, theme.dark.value, row.color),
      })),
  ),
  ...(showBooks.value
    ? [{ slug: CHAPTARR_CALENDAR_SLUG, name: 'Chaptarr', color: colors.value.book }]
    : []),
  ...(showAudible.value
    ? [{ slug: AUDIBLE_CALENDAR_SLUG, name: 'Audible', color: colors.value.audible }]
    : []),
]);
const instanceColors = computed(() => new Map(instances.value.map((row) => [row.slug, row.color])));

const events = computed(() => filterEvents(query.data.value?.events ?? [], filters.value));
const days = computed(() => byDay(events.value));
const dayEvents = computed(() => days.value.get(selected.value) ?? []);

function open(ev: CalendarEvent): void {
  if (ev.id === null) return;
  if (ev.type === 'album') {
    void router.push({
      name: 'lidarr-album',
      params: { slug: ev.instanceSlug, id: String(ev.id) },
    });
    return;
  }
  if (ev.type === 'book') {
    void router.push({ name: 'chaptarr-book', params: { id: String(ev.id) } });
    return;
  }
  if (ev.type === 'audible') {
    // Fiche du tome dans son suivi Audible (#532), sinon celle du suivi.
    if (ev.asin)
      void router.push({ name: 'audible-book', params: { id: String(ev.id), asin: ev.asin } });
    else void router.push({ name: 'audible-follow', params: { id: String(ev.id) } });
    return;
  }
  openQuickLook({
    kind: 'library',
    type: ev.type === 'film' ? 'movie' : 'series',
    slug: ev.instanceSlug,
    id: ev.id,
  });
}

/** Services injoignables (instances lisibles seulement). */
const SERVICE_NAMES = {
  radarr: 'Radarr',
  sonarr: 'Sonarr',
  lidarr: 'Lidarr',
  chaptarr: 'Chaptarr',
} as const;
const failedServices = computed(() => {
  const data = query.data.value;
  if (data === undefined) return [];
  return (['radarr', 'sonarr', 'lidarr', 'chaptarr'] as const).filter(
    (service) => data[`${service}Failed`] === true,
  );
});
const banner = computed(() => {
  const data = query.data.value;
  if (data === undefined) return null;
  if (
    !data.radarrConfigured &&
    !data.sonarrConfigured &&
    data.lidarrConfigured !== true &&
    data.chaptarrConfigured !== true &&
    data.audibleConfigured !== true
  ) {
    return 'none';
  }
  const failed = failedServices.value;
  if (failed.length === 2 && failed.includes('radarr') && failed.includes('sonarr')) return 'both';
  if (failed.length >= 2) return 'several';
  return failed[0] ?? null;
});
const bannerParams = computed(() => ({
  services: failedServices.value.map((service) => SERVICE_NAMES[service]).join(', '),
}));
const icalUrl = computed(() => absoluteAppUrl('/calendrier.ics'));
async function copyIcal(): Promise<void> {
  try {
    await navigator.clipboard.writeText(icalUrl.value);
    notify.success('common.labels.copied', undefined, { history: false });
  } catch {
    notify.error('error.generic.message');
  }
}
</script>

<template>
  <v-container fluid class="calendar-page hb-page" data-test="calendar-view">
    <PageHeader
      :title="t('sidebar.nav.calendar')"
      :subtitle="smAndDown ? null : t('calendar.subtitle')"
    >
      <!-- Mobile : un bouton rond Filtres (type et iCal compris), pastille du
           nombre de filtres actifs. -->
      <span v-if="smAndDown" class="calendar-page__filters-btn">
        <v-btn
          :icon="msFilterList"
          variant="outlined"
          :aria-label="t('calendar.filter.open_label', { count: filterCount })"
          :title="t('calendar.filter.open')"
          data-test="calendar-filters-open"
          @click="filtersOpen = true"
        />
        <span v-if="filterCount > 0" class="calendar-page__badge num" aria-hidden="true">{{
          filterCount
        }}</span>
      </span>
      <template v-else>
        <FilterChips
          v-model="kind"
          :options="kindOptions"
          :label="t('calendar.filter.kind')"
          test-prefix="calendar-kind"
        />
        <v-menu v-model="filtersOpen" :close-on-content-click="false" location="bottom end">
          <template #activator="{ props }">
            <v-btn
              v-bind="props"
              :prepend-icon="msFilterList"
              variant="outlined"
              :aria-label="t('calendar.filter.open_label', { count: filterCount })"
              data-test="calendar-filters-open"
              ><span class="num">{{
                t('calendar.filter.open_count', { count: filterCount })
              }}</span></v-btn
            >
          </template>
          <v-card width="340" class="pa-4">
            <CalendarFiltersPanel
              :filters="filters"
              :instances="instances"
              @update="patchFilters"
              @reset="resetFilters"
            />
          </v-card>
        </v-menu>
        <v-menu location="bottom end">
          <template #activator="{ props }">
            <v-btn
              v-bind="props"
              :prepend-icon="msCalendarMonth"
              variant="outlined"
              :title="t('calendar.nav.ical_title')"
              data-test="calendar-ical"
              >{{ t('calendar.nav.ical') }}</v-btn
            >
          </template>
          <v-card max-width="420" class="pa-4">
            <div class="text-body-small mb-3">{{ t('calendar.nav.ical_title') }}</div>
            <v-text-field
              :model-value="icalUrl"
              readonly
              hide-details
              density="compact"
              :aria-label="t('calendar.nav.ical_title')"
            >
              <template #append-inner>
                <v-btn
                  :icon="msContentCopy"
                  size="small"
                  variant="text"
                  :aria-label="t('common.labels.copy')"
                  @click="copyIcal"
                />
              </template>
            </v-text-field>
          </v-card>
        </v-menu>
      </template>
    </PageHeader>

    <v-alert
      v-if="banner === 'none'"
      type="info"
      variant="tonal"
      class="mb-4"
      :title="t('calendar.info.none_configured_title')"
      >{{ t('calendar.info.none_configured_body') }}</v-alert
    >
    <v-alert
      v-else-if="banner"
      type="warning"
      variant="tonal"
      class="mb-4"
      :title="t(`calendar.error.${banner}_unreachable_title`, bannerParams)"
      data-test="calendar-banner"
      >{{ t(`calendar.error.${banner}_unreachable_body`, bannerParams) }}</v-alert
    >

    <v-progress-linear
      v-if="query.isFetching.value"
      indeterminate
      color="primary"
      class="mb-2"
      height="2"
    />

    <div class="calendar-page__layout">
      <CalendarMonth
        :month="month"
        :selected="selected"
        :today="today"
        :days="days"
        :colors="colors"
        :show-films="showFilms"
        :show-episodes="showEpisodes"
        :show-albums="showAlbums"
        :show-books="showBooks"
        :show-audible="showAudible"
        class="calendar-page__month"
        @select="(day: string) => (selected = day)"
        @shift="shift"
        @today="goToday"
      />
      <DayAgenda
        :day="selected"
        :today="today"
        :events="dayEvents"
        :colors="colors"
        :instance-colors="instanceColors"
        @open="open"
      />
    </div>

    <!-- Mobile : filtres en feuille du bas (§4 bis), type et iCal compris. -->
    <VBottomSheet v-if="smAndDown" v-model="filtersOpen">
      <v-card>
        <DialogTitle :title="t('calendar.filter.open')" @close="filtersOpen = false" />
        <v-card-text>
          <CalendarFiltersPanel
            :filters="filters"
            :instances="instances"
            :kind-options="kindOptions"
            @update="patchFilters"
            @reset="resetFilters"
          >
            <section>
              <h3 class="calendar-page__label">{{ t('calendar.nav.ical') }}</h3>
              <p class="text-body-small text-muted mb-2">{{ t('calendar.nav.ical_title') }}</p>
              <v-text-field
                :model-value="icalUrl"
                readonly
                hide-details
                density="compact"
                :aria-label="t('calendar.nav.ical_title')"
              >
                <template #append-inner>
                  <v-btn
                    :icon="msContentCopy"
                    variant="text"
                    :aria-label="t('common.labels.copy')"
                    @click="copyIcal"
                  />
                </template>
              </v-text-field>
            </section>
          </CalendarFiltersPanel>
        </v-card-text>
      </v-card>
    </VBottomSheet>
  </v-container>
</template>

<style scoped>
/* Carte du mois (640 px au plus) et liste du jour côte à côte dès que les
   deux tiennent ; dessous sinon. */
.calendar-page__layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}
.calendar-page__month {
  width: 100%;
  max-width: 640px;
}
@media (min-width: 1280px) {
  .calendar-page__layout {
    grid-template-columns: minmax(0, 640px) minmax(0, 1fr);
  }
}
@media (max-width: 959px) {
  .calendar-page__layout {
    gap: 16px;
  }
  .calendar-page__month {
    max-width: none;
  }
}
/* Bouton rond Filtres (mobile) : pastille de compteur de 20 px `primary`,
   décalée de 5 px vers l'extérieur. */
.calendar-page__filters-btn {
  position: relative;
  display: inline-flex;
  flex: none;
}
.calendar-page__badge {
  position: absolute;
  top: -5px;
  right: -5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  border-radius: 10px;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
  font-size: 11px;
  font-weight: 800;
  line-height: 1;
  pointer-events: none;
}
.calendar-page__label {
  margin: 0 0 4px;
  color: rgb(var(--v-theme-muted));
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}
</style>
