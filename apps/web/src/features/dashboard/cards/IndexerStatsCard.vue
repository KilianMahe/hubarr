<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Statistiques des indexeurs (ticket #383, admins) : activité de Prowlarr sur
// les dernières 24 heures (`/api/prowlarr/indexer/stats?period=24h`).
// Case compacte (une rangée sur PC, S sur mobile, `useWidgetSize`) : requêtes
// et taux d'échec en grand, flèche vers la page des indexeurs. M sur mobile :
// tuiles des totaux (requêtes, grabs, échecs, temps de réponse moyen). Case
// plus grande : tuiles, puis le tableau par indexeur, les plus en échec
// d'abord, autant de lignes que la case en contient (`v-fit`).
// Les indexeurs en erreur restent signalés par « À faire » : le widget ne
// montre que des compteurs.
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { vFit } from '../../../app/fit';
import StatTile from '../../../components/ds/StatTile.vue';
import { msRadar } from '../../../components/symbols';
import { prowlarrApi, prowlarrKeys } from '../../prowlarr/prowlarr-api';
import { summarizeIndexerStats } from '../indexer-stats';
import { isCompact, isOneRow, useWidgetSize } from '../widget-size';
import DashCard from './DashCard.vue';

const { t, locale } = useI18n();
const query = useQuery({
  queryKey: prowlarrKeys.stats('24h'),
  queryFn: ({ signal }) => prowlarrApi.stats('24h', signal),
  staleTime: 60_000,
  refetchInterval: 5 * 60_000,
  retry: false,
});
const summary = computed(() => (query.data.value ? summarizeIndexerStats(query.data.value) : null));
const empty = computed(() => summary.value !== null && summary.value.rows.length === 0);

const size = useWidgetSize();
const compact = computed(() => isCompact(size.value));
/** M sur mobile : tuiles seules. */
const oneRow = computed(() => isOneRow(size.value) && !compact.value);

const count = (value: number) => new Intl.NumberFormat(locale.value).format(value);
const rate = computed(() =>
  summary.value?.failureRate == null
    ? '—'
    : new Intl.NumberFormat(locale.value, { style: 'percent', maximumFractionDigits: 1 }).format(
        summary.value.failureRate,
      ),
);
const ms = (value: number | null) =>
  value === null ? '—' : t('dashboard.indexer_stats.ms', { value: count(value) });
</script>

<template>
  <DashCard
    :title="t('dashboard.indexer_stats.title')"
    :icon="msRadar"
    :to="{ name: 'prowlarr' }"
    :link-label="t('dashboard.indexer_stats.cta')"
    :loading="query.isPending.value"
    data-test="card-indexer-stats"
  >
    <p v-if="query.isError.value" class="dash-card__empty text-body-medium text-muted">
      {{ t('dashboard.indexer_stats.unavailable') }}
    </p>
    <p
      v-else-if="empty"
      class="dash-card__empty text-body-medium text-muted"
      data-test="indexer-stats-empty"
    >
      {{ t('dashboard.indexer_stats.empty') }}
    </p>
    <!-- Côte à côte ; libellé court sur une case étroite (S sur mobile). -->
    <div
      v-else-if="summary && compact"
      class="indexer-stats__figures"
      data-test="indexer-stats-figures"
    >
      <p class="ma-0" data-figure="queries">
        <span class="d-block hb-figure indexer-stats__figure">{{ count(summary.queries) }}</span>
        <span class="indexer-stats__caption indexer-stats__caption--long">{{
          t('dashboard.indexer_stats.queries_24h', { count: summary.queries })
        }}</span>
        <span class="indexer-stats__caption indexer-stats__caption--short">{{
          t('dashboard.indexer_stats.queries_short', { count: summary.queries })
        }}</span>
      </p>
      <p class="ma-0" data-figure="failure-rate">
        <span
          class="d-block hb-figure indexer-stats__figure"
          :class="{ 'text-error': summary.failures > 0 }"
          >{{ rate }}</span
        >
        <span class="indexer-stats__caption">{{ t('dashboard.indexer_stats.failure_rate') }}</span>
      </p>
    </div>
    <template v-else-if="summary">
      <!-- Case étroite : Grabs, puis Réponse, laissés au tableau. -->
      <div class="indexer-stats__band" :class="{ 'indexer-stats__band--bottom': oneRow }">
        <div class="indexer-stats__tiles" data-test="indexer-stats-tiles">
          <StatTile
            :label="t('prowlarr.index.col_queries')"
            :value="count(summary.queries)"
            color="primary"
            data-tile="queries"
            dense
          />
          <StatTile
            :label="t('prowlarr.index.col_grabs')"
            :value="count(summary.grabs)"
            color="success"
            class="indexer-stats__grabs-tile"
            data-tile="grabs"
            dense
          />
          <StatTile
            :label="t('prowlarr.index.col_failures')"
            :value="count(summary.failures)"
            :detail="summary.failureRate === null ? undefined : rate"
            :color="summary.failures > 0 ? 'error' : undefined"
            data-tile="failures"
            dense
          />
          <StatTile
            :label="t('dashboard.indexer_stats.response')"
            class="indexer-stats__response-tile"
            :value="ms(summary.responseMs)"
            color="info"
            data-tile="response"
            dense
          />
        </div>
      </div>
      <template v-if="!oneRow">
        <div class="indexer-stats__line indexer-stats__head" aria-hidden="true">
          <div class="indexer-stats__row text-label-small text-muted">
            <span>{{ t('dashboard.indexer_stats.indexer') }}</span>
            <span>{{ t('prowlarr.index.col_queries') }}</span>
            <span>{{ t('prowlarr.index.col_grabs') }}</span>
            <span>{{ t('prowlarr.index.col_failures') }}</span>
            <span class="indexer-stats__response">{{
              t('dashboard.indexer_stats.response_short')
            }}</span>
          </div>
        </div>
        <ul v-fit.floor class="indexer-stats__list" :aria-label="t('dashboard.indexer_stats.list')">
          <li
            v-for="item in summary.rows"
            :key="item.id"
            class="indexer-stats__line"
            data-test="indexer-stats-row"
            :aria-label="
              t('dashboard.indexer_stats.row_label', {
                name: item.name,
                queries: item.queries,
                grabs: item.grabs,
                failures: item.failures,
              })
            "
          >
            <span class="indexer-stats__row">
              <span class="text-body-medium font-weight-medium text-truncate">{{ item.name }}</span>
              <span class="num text-body-small">{{ count(item.queries) }}</span>
              <span class="num text-body-small">{{ count(item.grabs) }}</span>
              <span
                class="num text-body-small"
                :class="{ 'text-error font-weight-bold': item.failures > 0 }"
                data-test="indexer-stats-failures"
                >{{ count(item.failures) }}</span
              >
              <span class="num text-body-small text-muted indexer-stats__response">{{
                ms(item.responseMs)
              }}</span>
            </span>
          </li>
        </ul>
      </template>
    </template>
  </DashCard>
</template>

<style scoped>
.indexer-stats__figures {
  display: flex;
  align-items: flex-end;
  gap: 20px;
  margin-top: auto;
  container-type: inline-size;
}
.indexer-stats__figures > p {
  min-width: 0;
}
.indexer-stats__figure {
  font-size: 32px;
  white-space: nowrap;
}
.indexer-stats__caption {
  display: block;
  overflow: hidden;
  color: rgb(var(--v-theme-muted));
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.indexer-stats__caption--short {
  display: none;
}
@container (max-width: 359px) {
  .indexer-stats__figure {
    font-size: 28px;
  }
}
@container (max-width: 199px) {
  .indexer-stats__figure {
    font-size: 24px;
  }
}
@container (max-width: 359px) {
  .indexer-stats__caption--long {
    display: none;
  }
  .indexer-stats__caption--short {
    display: block;
  }
}
.indexer-stats__band {
  flex: none;
  container-type: inline-size;
}
/* M sur mobile : tuiles posées en bas de la case. */
.indexer-stats__band--bottom {
  margin-top: auto;
}
.indexer-stats__tiles {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
@container (max-width: 479px) {
  .indexer-stats__tiles {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .indexer-stats__grabs-tile {
    display: none;
  }
}
@container (max-width: 299px) {
  .indexer-stats__tiles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .indexer-stats__response-tile {
    display: none;
  }
}
.indexer-stats__line {
  container-type: inline-size;
}
.indexer-stats__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) repeat(3, 56px) 64px;
  align-items: center;
  gap: 8px;
  min-height: 28px;
}
.indexer-stats__row > :not(:first-child) {
  overflow: hidden;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.indexer-stats__head {
  flex: none;
  margin-top: 14px;
  padding-bottom: 4px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.indexer-stats__list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
}
/* Case étroite : sans la colonne du temps de réponse. */
@container (max-width: 379px) {
  .indexer-stats__row {
    grid-template-columns: minmax(0, 1fr) 58px 40px 46px;
  }
  .indexer-stats__response {
    display: none;
  }
}
</style>
