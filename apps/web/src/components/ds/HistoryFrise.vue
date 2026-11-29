<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Frise d'historique d'une fiche (design/refonte/DESIGN.md §4, plan des
// écarts C2) : un point coloré par type d'évènement, le libellé (et l'épisode),
// puis la date relative et les détails (qualité, indexeur, client) en mono ;
// la release ou le chemin importé en dernière ligne, tronqué.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { relativeTime, useFormat } from '../../app/format';

export interface FriseEntry {
  key: string | number;
  title: string;
  /** Couleur du thème du point (`success`, `info`, `error`…). */
  color: string;
  date: string | null;
  details: (string | null)[];
  source?: string | null;
}

const props = defineProps<{ entries: FriseEntry[]; testId?: string }>();
const { locale } = useI18n();
const format = useFormat();
const now = Date.now();
const rows = computed(() =>
  props.entries.map((entry) => {
    const at = entry.date === null ? Number.NaN : Date.parse(entry.date);
    return {
      ...entry,
      when: Number.isNaN(at) ? null : relativeTime(at, now, locale.value),
      exact: entry.date === null ? '' : (format.dateTime(entry.date) ?? ''),
      meta: entry.details.filter((part): part is string => part !== null && part !== ''),
    };
  }),
);
</script>

<template>
  <ol class="frise">
    <li
      v-for="row in rows"
      :key="row.key"
      class="frise__item"
      :data-test="testId ?? 'history-item'"
    >
      <span class="frise__dot" :class="`bg-${row.color}`" aria-hidden="true" />
      <div class="frise__body">
        <div class="frise__title">{{ row.title }}</div>
        <div class="frise__meta">
          <time v-if="row.when" :datetime="row.date ?? undefined" :title="row.exact">{{
            row.when
          }}</time>
          <span v-for="(part, index) in row.meta" :key="index" class="mono">{{ part }}</span>
        </div>
        <div v-if="row.source" class="frise__source" :title="row.source">{{ row.source }}</div>
      </div>
    </li>
  </ol>
</template>

<style scoped>
.frise {
  margin: 0;
  padding: 0;
  list-style: none;
}
.frise__item {
  position: relative;
  display: flex;
  gap: 12px;
  padding-bottom: 14px;
}
/* Trait vertical entre deux points. */
.frise__item:not(:last-child)::before {
  content: '';
  position: absolute;
  top: 14px;
  bottom: 0;
  left: 3px;
  width: 1px;
  background: rgba(var(--v-border-color), var(--v-border-opacity));
}
.frise__dot {
  flex: none;
  width: 8px;
  height: 8px;
  margin-top: 6px;
  border-radius: 50%;
}
.frise__body {
  min-width: 0;
}
.frise__title {
  font-size: 0.875rem;
  font-weight: 500;
}
.frise__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0 6px;
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
.frise__meta > * + *::before {
  content: '·';
  margin-right: 6px;
}
.frise__source {
  overflow: hidden;
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
