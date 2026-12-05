<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Calendrier (refonte « Salle de contrôle », design/refonte/DESIGN.md §4
// Calendrier et §4 bis) : sorties Radarr, épisodes Sonarr et sorties d'albums
// Lidarr (lot 35c) de toutes les instances, dédoublonnés par le serveur. Carte mois à points (aucun titre
// dans la grille, conçue pour 1 000+ sorties) et liste du jour choisi, à
// droite sur grand écran, dessous sur mobile. En-tête : type (segmenté),
// Filtres (statuts, instances, non suivis, sous-types ; mémorisés dans le
// navigateur), iCal. `?date=AAAA-MM-JJ` choisit le jour à l'ouverture.
// Bannières « injoignable » par service ; une sortie ouvre l'aperçu rapide
// (film, série) ou la fiche de l'album.
import { CHAPTARR_CALENDAR_SLUG, dayInZone, type CalendarEvent } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { VBottomSheet } from 'vuetify/components';
import DialogTitle from '../../components/DialogTitle.vue';
import PageHeader from '../../components/ds/PageHeader.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import type { SegmentedOption } from '../../components/ds/types';
import { msContentCopy, msFilterList } from '../../components/symbols';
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
}));
/** Albums proposés quand une instance Lidarr est lisible (lot 35c). */
const showAlbums = computed(() => query.data.value?.lidarrConfigured === true);
/** Livres proposés quand Chaptarr est lisible (lot 36c). */
const showBooks = computed(() => query.data.value?.chaptarrConfigured === true);
const kindOptions = computed<SegmentedOption<KindFilter>[]>(() => [
  { value: 'all', label: t('calendar.filter.all'), dataTest: 'calendar-kind-all' },
  {
    value: 'film',
    label: t('calendar.legend.film'),
    dot: colors.value.film,
    dataTest: 'calendar-kind-film',
  },
  {
    value: 'episode',
    label: t('calendar.legend.episode'),
    dot: colors.value.episode,
    dataTest: 'calendar-kind-episode',
  },
  ...(showAlbums.value
    ? [
        {
          value: 'album' as const,
          label: t('calendar.legend.album'),
          dot: colors.value.album,
          dataTest: 'calendar-kind-album',
        },
      ]
    : []),
  ...(showBooks.value
    ? [
        {
          value: 'book' as const,
          label: t('calendar.legend.book'),
          dot: colors.value.book,
          dataTest: 'calendar-kind-book',
        },
      ]
    : []),
]);

/**
 * Instances lisibles, avec leur couleur de repère (filtre et liste du jour) ;
 * Chaptarr, instance unique, sous son repère fixe (`chaptarr`, lot 36c).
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
    data.chaptarrConfigured !== true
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
  <v-container fluid class="calendar-page py-4" data-test="calendar-view">
    <PageHeader
      :title="t('sidebar.nav.calendar')"
      :subtitle="smAndDown ? null : t('calendar.subtitle')"
    >
      <!-- Mobile : un bouton Filtres (type et iCal compris) dans l'en-tête. -->
      <v-badge
        v-if="smAndDown"
        :content="filterCount"
        :model-value="filterCount > 0"
        color="primary"
      >
        <v-btn
          :icon="msFilterList"
          variant="outlined"
          :aria-label="t('calendar.filter.open')"
          :title="t('calendar.filter.open')"
          data-test="calendar-filters-open"
          @click="filtersOpen = true"
        />
      </v-badge>
      <template v-else>
        <SegmentedControl
          :model-value="filters.kind"
          :options="kindOptions"
          :aria-label="t('calendar.filter.kind')"
          @update:model-value="(kind: KindFilter) => patchFilters({ kind })"
        />
        <v-menu v-model="filtersOpen" :close-on-content-click="false" location="bottom end">
          <template #activator="{ props }">
            <v-btn
              v-bind="props"
              :prepend-icon="msFilterList"
              variant="outlined"
              data-test="calendar-filters-open"
              >{{ t('calendar.filter.open') }}
              <span v-if="filterCount > 0" class="calendar-page__count mono">{{
                filterCount
              }}</span></v-btn
            >
          </template>
          <v-card width="320" class="pa-4">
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
              variant="outlined"
              :title="t('calendar.nav.ical_title')"
              data-test="calendar-ical"
              >{{ t('calendar.nav.ical') }}</v-btn
            >
          </template>
          <v-card max-width="420" class="pa-3">
            <div class="text-body-small mb-2">{{ t('calendar.nav.ical_title') }}</div>
            <v-text-field
              :model-value="icalUrl"
              readonly
              hide-details
              class="mono"
              :aria-label="t('calendar.nav.ical_title')"
            >
              <template #append-inner>
                <v-btn
                  :icon="msContentCopy"
                  size="x-small"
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
        :show-albums="showAlbums"
        :show-books="showBooks"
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
                class="mono"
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
.calendar-page__layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}
.calendar-page__month {
  max-width: 640px;
}
/* Grand écran : carte mois (40 %) et liste du jour (60 %), la carte grandit
   avec la largeur (cases proportionnelles). */
@media (min-width: 1280px) {
  .calendar-page__month {
    max-width: none;
  }
  .calendar-page__layout {
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
    gap: 28px;
  }
}
@media (max-width: 959px) {
  .calendar-page__layout {
    gap: 20px;
  }
  .calendar-page__month {
    max-width: none;
  }
}
.calendar-page__count {
  margin-left: 8px;
  padding: 1px 6px;
  border-radius: 5px;
  background: rgb(var(--v-theme-accent-soft));
  color: rgb(var(--v-theme-on-accent-soft));
  font-size: 0.6875rem;
}
.calendar-page__label {
  margin: 0 0 4px;
  color: rgb(var(--v-theme-faint));
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}
</style>
