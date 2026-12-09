<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Classement numéroté du résumé du visionnage (spectateurs, films, séries,
// clients) : affiche, libellé (lien facultatif) et détail en chiffres tabulaires
// (« 12 lectures · 8 h »). Partagé par le résumé des serveurs média (lot 8.1)
// et le résumé de la semaine (lot 39).
import type { WatchRankItem } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import type { RouteLocationRaw } from 'vue-router';
import { durationLabel } from './activity-api';

const props = defineProps<{
  title: string;
  items: readonly WatchRankItem[];
  /** Lien d'un élément (fiche d'un spectateur Tracearr), `null` sans lien. */
  linkOf?: (item: WatchRankItem) => RouteLocationRaw | null;
}>();
const { t } = useI18n();

const link = (item: WatchRankItem) => props.linkOf?.(item) ?? null;
const detail = (item: WatchRankItem) =>
  `${t('watch_summary.plays', { count: item.plays })} · ${durationLabel(Math.round(item.watchTimeMs / 1000))}`;
</script>

<template>
  <v-card variant="flat" border>
    <v-card-title class="text-title-small">{{ title }}</v-card-title>
    <p v-if="items.length === 0" class="text-muted text-body-small px-4 pb-4">
      {{ t('watch_summary.empty') }}
    </p>
    <ol v-else class="watch-rank__list">
      <li
        v-for="(item, index) in items"
        :key="item.id"
        class="watch-rank__row"
        data-test="watch-summary-row"
      >
        <span class="watch-rank__rank text-title-small">{{ index + 1 }}</span>
        <v-img
          v-if="item.poster"
          :src="item.poster"
          width="28"
          height="42"
          cover
          class="rounded flex-grow-0"
          alt=""
        />
        <div class="watch-rank__main">
          <router-link
            v-if="link(item)"
            :to="link(item)!"
            class="watch-rank__label text-body-medium"
            >{{ item.label }}</router-link
          >
          <span v-else class="watch-rank__label text-body-medium text-truncate">{{
            item.label
          }}</span>
          <span class="text-body-small text-muted num">{{ detail(item) }}</span>
        </div>
      </li>
    </ol>
  </v-card>
</template>

<style scoped>
.watch-rank__list {
  list-style: none;
  margin: 0;
  padding: 0 0 8px;
}
.watch-rank__row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 16px;
}
.watch-rank__rank {
  width: 16px;
  text-align: center;
  opacity: 0.7;
}
.watch-rank__main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.watch-rank__label {
  color: inherit;
  text-decoration: none;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
a.watch-rank__label:hover,
a.watch-rank__label:focus-visible {
  text-decoration: underline;
}
</style>
