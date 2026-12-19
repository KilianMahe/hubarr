// SPDX-License-Identifier: AGPL-3.0-or-later
// Mise en forme commune des onglets « Mon BookOrbit » (#527, #578) et « Mon
// Audiobookshelf » (#619) d'Activité : tuiles du moment, écoute ou lecture
// par jour, choix de la période, bilan de la période et résumé de la carte
// de chaleur. `medium` choisit le vocabulaire des libellés partagés (lecture
// ou écoute) : les clés concernées sont des `select` ICU sur `medium`.

import {
  BOOKORBIT_ROLLING_PERIOD,
  type BookorbitPeriodKey,
  type BookorbitPeriodStats,
  type BookorbitReadingDay,
  type Chart,
} from '@hubarr/shared';
import { computed, type Ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { durationLabel } from './activity-api';
import { weekTrend } from './reading-stats';

/** Vocabulaire des libellés : lecture (BookOrbit) ou écoute (Audiobookshelf). */
export type ReadingMedium = 'reading' | 'listening';

/** Jours de l'histogramme. */
export const DAILY_DAYS = 30;

/** Statistiques du moment, communes à BookOrbit et Audiobookshelf. */
export interface ReadingNow {
  books: { inProgress: number; completed: number };
  meanProgress: number;
  todaySeconds: number;
  weekSeconds: number;
  previousWeekSeconds: number;
  currentStreak: number;
  longestStreak: number;
  activeDays: number;
  days: BookorbitReadingDay[];
}

type Summary = BookorbitPeriodStats['summary'];

/** Statistiques d'une période ; l'objectif de lecture n'existe que chez BookOrbit. */
export interface ReadingPeriod {
  period: BookorbitPeriodStats['period'];
  years: number[];
  summary: Omit<Summary, 'goalBooks' | 'goalReachedOn'> &
    Partial<Pick<Summary, 'goalBooks' | 'goalReachedOn'>>;
}

/** Tuile : clé (attribut `data-tile`), libellé, valeur et détail. */
export interface ReadingTile {
  key: string;
  label: string;
  value: string | number;
  detail: string | undefined;
}

export function useReadingView(options: {
  now: Ref<ReadingNow | undefined>;
  stats: Ref<ReadingPeriod | undefined>;
  period: Ref<BookorbitPeriodKey>;
  medium: ReadingMedium;
}) {
  const { t, locale } = useI18n();
  const { now, stats, period, medium } = options;

  /** Rien sur les 12 derniers mois ni sur une année passée. */
  const empty = computed(
    () => now.value?.activeDays === 0 && (stats.value?.years.length ?? 1) <= 1,
  );

  const periods = computed(() => [
    { value: BOOKORBIT_ROLLING_PERIOD, title: t('activity.reading.period.rolling') },
    ...(stats.value?.years ?? []).map((year) => ({ value: String(year), title: String(year) })),
  ]);
  const periodTitle = computed(
    () => periods.value.find((option) => option.value === period.value)?.title ?? period.value,
  );

  const trendText = (current: number, previous: number) => {
    const trend = weekTrend(current, previous);
    return trend === null ? undefined : `${trend > 0 ? '+' : ''}${String(trend)}`;
  };

  const tile = (
    key: string,
    value: string | number,
    detail?: string,
    group = 'tiles',
  ): ReadingTile => ({
    key,
    label: t(`activity.reading.${group}.${key}`, { medium }),
    value,
    detail,
  });

  /** Six tuiles du moment. */
  const tiles = computed<ReadingTile[]>(() => {
    const d = now.value;
    const trend = d === undefined ? undefined : trendText(d.weekSeconds, d.previousWeekSeconds);
    return [
      tile('today', d ? durationLabel(d.todaySeconds) : '—'),
      tile(
        'week',
        d ? durationLabel(d.weekSeconds) : '—',
        trend === undefined ? undefined : t('activity.reading.tiles.trend', { percent: trend }),
      ),
      tile(
        'streak',
        d ? t('activity.reading.days', { count: d.currentStreak }) : '—',
        d ? t('activity.reading.tiles.record', { count: d.longestStreak }) : undefined,
      ),
      tile('active_days', d?.activeDays ?? '—'),
      tile(
        'completed',
        d?.books.completed ?? '—',
        d ? t('activity.reading.tiles.in_progress', { count: d.books.inProgress }) : undefined,
      ),
      tile('progress', d ? `${String(Math.round(d.meanProgress))} %` : '—'),
    ];
  });

  const dayFormat = computed(
    () => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'long', timeZone: 'UTC' }),
  );
  const dateLabel = (day: string) => dayFormat.value.format(new Date(`${day}T12:00:00Z`));

  /** Bilan de la période : temps, livres terminés (et objectif), jours, plus longue série. */
  const summaryTiles = computed<ReadingTile[]>(() => {
    const s = stats.value?.summary;
    if (s === undefined) return [];
    const trend = trendText(s.totalSeconds, s.previousTotalSeconds);
    const goal =
      s.goalBooks === undefined || s.goalBooks === null
        ? undefined
        : s.goalReachedOn === undefined || s.goalReachedOn === null
          ? t('activity.reading.summary.goal', { count: s.goalBooks })
          : t('activity.reading.summary.goal_reached', { date: dateLabel(s.goalReachedOn) });
    return [
      tile(
        'total',
        durationLabel(s.totalSeconds),
        trend === undefined ? undefined : t('activity.reading.summary.trend', { percent: trend }),
        'summary',
      ),
      tile('finished', s.finished, goal, 'summary'),
      tile(
        'days_read',
        s.daysRead,
        t('activity.reading.summary.days_elapsed', { count: s.daysElapsed }),
        'summary',
      ),
      tile(
        'longest',
        t('activity.reading.days', { count: s.longestStreak }),
        s.longestStreakEnd === null
          ? undefined
          : t('activity.reading.summary.longest_end', { date: dateLabel(s.longestStreakEnd) }),
        'summary',
      ),
    ];
  });

  /** Lecture ou écoute par jour, en minutes, des `DAILY_DAYS` derniers jours. */
  const daily = computed<Chart | undefined>(() => {
    const d = now.value;
    if (d === undefined) return undefined;
    const days = d.days.slice(-DAILY_DAYS);
    const format = new Intl.DateTimeFormat(locale.value, {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    });
    return {
      categories: days.map((day) => format.format(new Date(`${day.day}T12:00:00Z`))),
      series: [
        {
          name: t('activity.reading.minutes'),
          data: days.map((day) => Math.round(day.seconds / 60)),
        },
      ],
    };
  });
  const dailyTitle = computed(() => t('activity.reading.daily', { days: DAILY_DAYS, medium }));
  const minutes = (value: number) => durationLabel(value * 60);

  const heatmapLabel = computed(() =>
    stats.value === undefined
      ? ''
      : t('activity.reading.heatmap.label', {
          period: periodTitle.value,
          count: stats.value.summary.daysRead,
          longest: stats.value.summary.longestStreak,
          medium,
        }),
  );

  return {
    empty,
    periods,
    periodTitle,
    tiles,
    summaryTiles,
    daily,
    dailyTitle,
    minutes,
    heatmapLabel,
  };
}
