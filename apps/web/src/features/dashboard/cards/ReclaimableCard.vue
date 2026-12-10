<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Place récupérable (ticket #377, admins) : synthèse des derniers résultats du
// Nettoyage (lot 15) et des Fichiers orphelins (lot 16), sans nouveau calcul.
// Case compacte (une rangée sur PC, S sur mobile, `useWidgetSize`) : total en
// Sora 40 et flèche vers la page Nettoyage. M sur mobile : total, puis la
// répartition nettoyage / orphelins. Case plus grande : répartition avec la
// date de chaque calcul, puis les plus gros titres du Nettoyage (affiche,
// taille, motif), autant que la case en contient (`v-fit`).
// États : calcul jamais lancé (bouton « Calculer », qui lance les calculs
// manquants), calcul en cours (relu toutes les 5 s), calcul en échec (signalé
// sur sa ligne), rien à récupérer.
import { formatBytes, sizeParts, type ReclaimablePart } from '@hubarr/shared';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { relativeTime } from '../../../app/format';
import { vFit } from '../../../app/fit';
import StatusChip from '../../../components/ds/StatusChip.vue';
import { msDeleteSweep } from '../../../components/symbols';
import { cleanupItemLabel, cleanupItemLocation } from '../../cleanup/cleanup-display';
import { useCleanupRefresh } from '../../cleanup/cleanup-api';
import { posterUrl } from '../../movies/movie-display';
import { useOrphansRefresh } from '../../orphans/orphans-api';
import { dashboardApi, reclaimableState, RECLAIMABLE_KEY } from '../dashboard-api';
import { isCompact, isOneRow, useWidgetSize } from '../widget-size';
import DashCard from './DashCard.vue';

const { t, locale } = useI18n();
const client = useQueryClient();
const query = useQuery({
  queryKey: RECLAIMABLE_KEY,
  queryFn: ({ signal }) => dashboardApi.reclaimable(signal),
  staleTime: 60_000,
  // Calcul en cours : relu jusqu'à son résultat.
  refetchInterval: (q) =>
    q.state.data?.cleanup.running === true || q.state.data?.orphans.running === true
      ? 5_000
      : false,
  retry: false,
});
const data = computed(() => query.data.value);
const state = computed(() => (data.value ? reclaimableState(data.value) : null));

const size = useWidgetSize();
const compact = computed(() => isCompact(size.value));
/** M sur mobile : total et répartition, sans les dates ni les titres. */
const oneRow = computed(() => isOneRow(size.value) && !compact.value);

const total = computed(
  () => sizeParts(state.value?.bytes ?? 0, locale.value) ?? { value: '0', unit: '' },
);
const bytes = (value: number) => formatBytes(value, locale.value);

interface Line {
  key: 'cleanup' | 'orphans';
  part: ReclaimablePart;
  to: { name: string };
}
const lines = computed<Line[]>(() =>
  data.value
    ? [
        { key: 'cleanup', part: data.value.cleanup, to: { name: 'cleanup' } },
        { key: 'orphans', part: data.value.orphans, to: { name: 'orphans' } },
      ]
    : [],
);
/** Date du calcul, état du calcul ou nombre d'entrées d'une ligne. */
function detail(line: Line): string {
  const { part } = line;
  if (part.running) return t('dashboard.reclaimable.running');
  if (part.computedAt === null) return t('dashboard.reclaimable.never');
  const count = t(`dashboard.reclaimable.count.${line.key}`, { count: part.count });
  if (oneRow.value) return count;
  const when = relativeTime(Date.parse(part.computedAt), Date.now(), locale.value);
  return t('dashboard.reclaimable.computed', { count, when });
}

// « Calculer » : lance les calculs jamais faits (ni en cours), puis relit la synthèse.
const cleanupRefresh = useCleanupRefresh();
const orphansRefresh = useOrphansRefresh();
const computing = ref(false);
async function compute(): Promise<void> {
  const value = data.value;
  if (!value) return;
  computing.value = true;
  const runs: Promise<unknown>[] = [];
  if (value.cleanup.computedAt === null && !value.cleanup.running) {
    runs.push(cleanupRefresh.mutateAsync());
  }
  if (value.orphans.computedAt === null && !value.orphans.running) {
    runs.push(orphansRefresh.mutateAsync());
  }
  // Les calculs tournent en tâche de fond : la synthèse suit leur état.
  setTimeout(() => void client.invalidateQueries({ queryKey: RECLAIMABLE_KEY }), 500);
  try {
    await Promise.allSettled(runs);
  } finally {
    computing.value = false;
    await client.invalidateQueries({ queryKey: RECLAIMABLE_KEY });
  }
}
</script>

<template>
  <DashCard
    :title="t('dashboard.reclaimable.title')"
    :icon="msDeleteSweep"
    :to="{ name: 'cleanup' }"
    :link-label="t('dashboard.reclaimable.cta')"
    :loading="query.isPending.value"
    data-test="card-reclaimable"
  >
    <template v-if="state" #append>
      <StatusChip
        v-if="state.running && !compact"
        size="x-small"
        color="info"
        :label="t('dashboard.reclaimable.running')"
        data-test="reclaimable-running"
      />
    </template>
    <template v-if="state">
      <div
        v-if="state.never"
        class="dash-card__empty d-flex flex-column align-center ga-2"
        data-test="reclaimable-never"
      >
        <p v-if="!compact" class="text-body-medium text-muted ma-0">
          {{ t('dashboard.reclaimable.never_text') }}
        </p>
        <v-btn
          color="primary"
          variant="tonal"
          size="small"
          :loading="computing || state.running"
          data-test="reclaimable-compute"
          @click="compute"
          >{{ t('dashboard.reclaimable.compute') }}</v-btn
        >
      </div>
      <p
        v-else-if="state.empty"
        class="dash-card__empty text-body-medium text-muted"
        data-test="reclaimable-empty"
      >
        {{ t('dashboard.reclaimable.empty') }}
      </p>
      <p v-else-if="compact" class="reclaimable__tile" data-test="reclaimable-tile">
        <span class="d-block hb-figure hb-figure--xl" data-test="reclaimable-total"
          >{{ total.value }}<span class="reclaimable__unit">{{ total.unit }}</span></span
        >
        <span class="reclaimable__caption">{{ t('dashboard.reclaimable.caption') }}</span>
      </p>
      <template v-else>
        <div class="reclaimable__summary" :class="{ 'reclaimable__summary--row': oneRow }">
          <p class="ma-0">
            <span class="d-block hb-figure" data-test="reclaimable-total"
              >{{ total.value }}<span class="reclaimable__unit">{{ total.unit }}</span></span
            >
            <span class="reclaimable__caption">{{ t('dashboard.reclaimable.caption') }}</span>
          </p>
          <ul class="reclaimable__parts">
            <li
              v-for="line in lines"
              :key="line.key"
              :data-part="line.key"
              data-test="reclaimable-part"
            >
              <router-link :to="line.to" class="reclaimable__link text-title-small">{{
                t(`dashboard.reclaimable.part.${line.key}`)
              }}</router-link>
              <span v-if="line.part.computedAt !== null" class="num text-body-small text-no-wrap">{{
                bytes(line.part.bytes)
              }}</span>
              <v-spacer />
              <StatusChip
                v-if="line.part.error !== null && !line.part.running"
                size="x-small"
                color="error"
                :label="t('dashboard.reclaimable.failed')"
                data-test="reclaimable-failed"
              />
              <span v-else class="text-body-small text-muted text-truncate">{{
                detail(line)
              }}</span>
            </li>
          </ul>
        </div>
        <ul
          v-if="!oneRow && data && data.top.length > 0"
          v-fit.floor
          class="reclaimable__top"
          :aria-label="t('dashboard.reclaimable.top')"
        >
          <li v-for="item in data.top" :key="item.key" data-test="reclaimable-item">
            <router-link :to="cleanupItemLocation(item)" class="reclaimable__item">
              <span class="reclaimable__poster">
                <img
                  v-if="item.poster"
                  :src="posterUrl(item.poster, 'w92') ?? undefined"
                  alt=""
                  loading="lazy"
                />
              </span>
              <span class="reclaimable__body">
                <span class="d-block text-body-medium font-weight-medium text-truncate">{{
                  cleanupItemLabel(item, t)
                }}</span>
                <span class="d-block text-body-small text-muted text-truncate">{{
                  item.reasons.map((reason) => t(`cleanup.reason.${reason}`)).join(' · ')
                }}</span>
              </span>
              <span class="num text-body-small text-no-wrap">{{ bytes(item.sizeBytes) }}</span>
            </router-link>
          </li>
        </ul>
      </template>
    </template>
  </DashCard>
</template>

<style scoped>
.reclaimable__tile {
  margin: auto 0 0;
}
.reclaimable__unit {
  margin-left: 0.2em;
  font-size: 0.5em;
  font-weight: 600;
}
.reclaimable__caption {
  color: rgb(var(--v-theme-muted));
  font-size: 13px;
}
.reclaimable__summary {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 10px;
}
/* M sur mobile : total à gauche, répartition à droite, posés en bas. */
.reclaimable__summary--row {
  flex: 1 1 auto;
  flex-direction: row;
  align-items: flex-end;
  gap: 16px;
}
.reclaimable__summary--row .reclaimable__parts {
  flex: 1 1 auto;
  min-width: 0;
}
.reclaimable__parts,
.reclaimable__top {
  list-style: none;
  margin: 0;
  padding: 0;
}
.reclaimable__parts li {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 24px;
}
.reclaimable__link {
  color: inherit;
  text-decoration: none;
  white-space: nowrap;
}
.reclaimable__link:hover,
.reclaimable__link:focus-visible {
  text-decoration: underline;
}
.reclaimable__top {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 14px;
}
.reclaimable__item {
  display: flex;
  align-items: center;
  gap: 10px;
  color: inherit;
  text-decoration: none;
}
.reclaimable__item:hover .reclaimable__body > :first-child,
.reclaimable__item:focus-visible .reclaimable__body > :first-child {
  text-decoration: underline;
}
.reclaimable__poster {
  flex: none;
  width: 28px;
  height: 42px;
  overflow: hidden;
  border-radius: 6px;
  background: rgb(var(--v-theme-track));
}
.reclaimable__poster img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.reclaimable__body {
  flex: 1 1 auto;
  min-width: 0;
}
</style>
