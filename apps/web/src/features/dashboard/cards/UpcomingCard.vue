<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Cette semaine (design/cinema/DESIGN.md §4) : sorties des 7 prochains jours
// en rangée d'affiches (2:3, rayon 14 ; 52 × 78 au rayon 10 sur mobile) qui
// défile à l'horizontale, titre puis jour (aujourd'hui en couleur principale)
// et détail (heure, épisode, type de sortie). Une affiche ouvre l'aperçu
// rapide de sa bibliothèque ; le lien mène au calendrier.
import type { UpcomingItem } from '@hubarr/shared';
import { msCalendarToday, msMovie, msTv } from '../../../components/symbols';
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../../app/format';
import { openQuickLook } from '../../../app/overlays';
import {
  dashboardApi,
  upcomingByDay,
  upcomingMeta,
  upcomingRef,
  weekdayKey,
} from '../dashboard-api';
import DashCard from './DashCard.vue';

const { t } = useI18n();
const format = useFormat();
const query = useQuery({
  queryKey: ['dashboard', 'upcoming'],
  queryFn: ({ signal }) => dashboardApi.upcoming(signal),
  staleTime: 45_000,
  retry: false,
});
/** Sorties dans l'ordre des jours, chacune avec l'étiquette de son jour. */
const items = computed(() => {
  const data = query.data.value;
  if (!data) return [];
  return upcomingByDay(data.today, data.days, data.items).flatMap((day) =>
    day.items.map((item) => ({
      item,
      key: `${item.type}-${item.id}-${item.episodeCode ?? ''}-${day.day}`,
      day: t('dashboard.upcoming.day', {
        weekday: t(weekdayKey(day.day)).slice(0, 3),
        day: day.dayOfMonth,
      }),
      today: day.isToday,
    })),
  );
});
const meta = (item: UpcomingItem) => upcomingMeta(item, t, (iso) => format.time(iso));
function open(item: UpcomingItem): void {
  const ref = upcomingRef(item);
  if (ref !== null) openQuickLook(ref);
}
</script>

<template>
  <DashCard
    v-if="query.data.value?.available !== false"
    :title="t('dashboard.upcoming.title')"
    :icon="msCalendarToday"
    :to="{ name: 'calendar' }"
    :link-label="t('dashboard.upcoming.calendar_cta')"
    :loading="query.isFetching.value"
    data-test="card-upcoming"
  >
    <p
      v-if="query.data.value && query.data.value.items.length === 0"
      class="dash-card__empty text-body-medium text-muted text-center py-4"
    >
      {{ t('dashboard.upcoming.empty') }}
    </p>
    <div v-else class="week">
      <ul class="week__strip">
        <li v-for="entry in items" :key="entry.key" class="week__item">
          <button
            type="button"
            class="week__hit"
            :title="[entry.item.title, entry.day, meta(entry.item)].filter(Boolean).join(' · ')"
            :aria-label="
              [entry.item.title, entry.day, meta(entry.item)].filter(Boolean).join(' · ')
            "
            data-test="upcoming-item"
            @click="open(entry.item)"
          >
            <span class="week__poster">
              <img v-if="entry.item.poster" :src="entry.item.poster" alt="" loading="lazy" />
              <v-icon
                v-else
                :icon="entry.item.type === 'movie' ? msMovie : msTv"
                size="24"
                aria-hidden="true"
              />
            </span>
            <span class="week__title">{{ entry.item.title }}</span>
            <span class="week__day" :class="{ 'week__day--today': entry.today }"
              >{{ entry.day
              }}<template v-if="meta(entry.item)"> · {{ meta(entry.item) }}</template></span
            >
          </button>
        </li>
      </ul>
    </div>
  </DashCard>
</template>

<style scoped>
/* La rangée prend la hauteur du corps de la carte : les affiches s'y
   règlent (unités de conteneur), titre et jour en dessous. */
.week {
  flex: 1 1 auto;
  min-height: 78px;
  container-type: size;
}
.week__strip {
  display: flex;
  gap: 12px;
  height: 100%;
  margin: 0;
  padding: 0;
  overflow-x: auto;
  list-style: none;
  scrollbar-width: thin;
}
.week__item {
  --week-poster-h: clamp(78px, calc(100cqh - 40px), 420px);
  flex: none;
  width: calc(var(--week-poster-h) * 2 / 3);
}
.week__hit {
  display: flex;
  flex-direction: column;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.week__hit:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
  border-radius: 14px;
}
.week__poster {
  display: grid;
  height: var(--week-poster-h);
  overflow: hidden;
  place-items: center;
  border-radius: 14px;
  background: rgb(var(--v-theme-surface-alt));
  color: rgb(var(--v-theme-muted));
}
.week__poster img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.week__title {
  margin-top: 6px;
  overflow: hidden;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.week__day {
  overflow: hidden;
  color: rgb(var(--v-theme-muted));
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.week__day--today {
  color: rgb(var(--v-theme-primary));
  font-weight: 700;
}
/* Case trop basse pour le texte (M sur mobile) : affiches seules, le titre
   restant dans le nom accessible et l'infobulle. */
@container (max-height: 119px) {
  .week__title,
  .week__day {
    display: none;
  }
}
/* Mobile : affiches de 52 × 78 au rayon 10. */
@media (max-width: 599px) {
  .week__item {
    --week-poster-h: 78px;
  }
  .week__poster {
    border-radius: 10px;
  }
}
</style>
