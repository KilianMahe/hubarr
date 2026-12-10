<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// TrueNAS (lot 9.2) : les jauges de la page TrueNAS en tuiles — processeur
// (anneau de l'utilisation moyenne, puis cœurs, threads, utilisation max et
// cœur le plus chaud), mémoire (donut libre / cache ZFS / services) et une
// tuile par pool (état, anneau de l'espace utilisé, puis capacité, espace
// libre, topologie et disques en erreur). Chaque tuile suit le même schéma :
// le visuel, puis une liste au format de la légende du donut. Les tuiles se
// rangent selon la largeur du widget. Même lecture que la page (relue toutes
// les 10 s) ; le détail reste sur la page TrueNAS. Case d'une rangée
// (design/cinema/DESIGN.md §4, `useWidgetSize` ; S et M sur mobile) : rails de
// 6 px de l'utilisation du processeur, de la mémoire et du pool le plus rempli
// (orange puis rouge au-delà des seuils des jauges). Tuile assez large :
// liste à droite du visuel. Les tuiles qui ne tiennent pas sont masquées
// (`v-fit`).
import type { TrueNasPool } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../../app/format';
import DonutChart, { type DonutSegment } from '../../../components/DonutChart.vue';
import RingGauge from '../../../components/RingGauge.vue';
import StatusDot from '../../../components/ds/StatusDot.vue';
import {
  fullestPool,
  meterTone,
  peak,
  poolDisksWithErrors,
  poolTone,
  poolTopologyLabel,
  poolUsedPercent,
  useTrueNasOverview,
} from '../../truenas/truenas-api';
import { vFit } from '../../../app/fit';
import { isOneRow, useWidgetSize } from '../widget-size';
import DashCard from './DashCard.vue';

const i18n = useI18n();
const { t } = i18n;
const format = useFormat();
const query = useTrueNasOverview();
const data = computed(() => query.data.value);

const memory = computed<DonutSegment[]>(() => {
  const value = data.value?.memory;
  if (value?.free == null || value.zfsCache === null || value.services === null) return [];
  return [
    { key: 'free', label: t('truenas.memory.free'), value: value.free, color: 'info' },
    { key: 'zfs', label: t('truenas.memory.zfs'), value: value.zfsCache, color: 'primary' },
    {
      key: 'services',
      label: t('truenas.memory.services'),
      value: value.services,
      color: 'warning',
    },
  ].map((segment) => ({ ...segment, text: format.bytes(segment.value) }));
});

const size = useWidgetSize();
const compact = computed(() => isOneRow(size.value));
interface Rail {
  key: string;
  label: string;
  /** Nom accessible et infobulle, quand le libellé court ne suffit pas. */
  title?: string;
  percent: number | null;
  /** Teinte d'alerte au-delà des seuils (`meterTone`) ; sinon la couleur principale. */
  alert?: boolean;
}

/** Rails de la case compacte : processeur, mémoire utilisée et pool le plus rempli (%). */
const rails = computed(() => {
  const value = data.value;
  if (!value) return [];
  const { used, total } = value.memory;
  const fullest = fullestPool(value.pools);
  const list: Rail[] = [
    { key: 'cpu', label: t('dashboard.truenas.cpu'), percent: value.cpu.usage },
    {
      key: 'ram',
      label: t('dashboard.truenas.ram'),
      percent: used === null || total === null || total === 0 ? null : (used / total) * 100,
    },
  ];
  if (value.pools.length > 0) {
    list.push({
      key: 'disk',
      label: t('dashboard.truenas.disk'),
      ...(fullest && { title: t('dashboard.truenas.disk_pool', { pool: fullest.pool.name }) }),
      percent: fullest?.percent ?? null,
      alert: true,
    });
  }
  return list.map((rail) => {
    const percent =
      rail.percent === null ? null : Math.round(Math.min(100, Math.max(0, rail.percent)));
    const tone = rail.alert ? meterTone(percent) : 'primary';
    return {
      ...rail,
      percent,
      color: tone === 'warning' || tone === 'error' ? tone : 'primary',
    };
  });
});

interface Fact {
  key: string;
  label: string;
  value: string;
  warn?: boolean;
}

const cpuFacts = computed<Fact[]>(() => {
  const value = data.value;
  if (!value) return [];
  const highest = peak(value.cpu.threads);
  const hottest = peak(value.cpu.temperatures);
  return [
    {
      key: 'cores',
      label: t('truenas.cpu.cores'),
      value: String(value.system?.physicalCores ?? '—'),
    },
    {
      key: 'threads',
      label: t('truenas.cpu.threads'),
      value: String(value.system?.cores ?? value.cpu.threads.length),
    },
    {
      key: 'highest',
      label: t('truenas.cpu.highest'),
      value:
        highest === null
          ? '—'
          : t('truenas.cpu.highest_value', { value: highest.value, count: highest.count }),
    },
    {
      key: 'hottest',
      label: t('truenas.cpu.hottest'),
      value:
        hottest === null
          ? '—'
          : t('truenas.cpu.hottest_value', { value: hottest.value, count: hottest.count }),
    },
  ];
});

function poolFacts(pool: TrueNasPool): Fact[] {
  const errors = poolDisksWithErrors(pool);
  return [
    {
      key: 'usable',
      label: t('truenas.pool.usable'),
      value: pool.size === null ? '—' : format.bytes(pool.size),
    },
    {
      key: 'free',
      label: t('truenas.pool.free'),
      value: pool.free === null ? '—' : format.bytes(pool.free),
    },
    { key: 'topology', label: t('truenas.pool.topology'), value: poolTopologyLabel(pool, t) },
    {
      key: 'errors',
      label: t('truenas.pool.disks_errors'),
      value: t('truenas.pool.of', { count: errors, total: pool.disks.length }),
      warn: errors > 0,
    },
  ];
}
function statusText(status: string): string {
  const key = `truenas.pool.status.${status.toLowerCase()}`;
  return i18n.te(key) ? t(key) : status;
}
</script>

<template>
  <DashCard
    :title="t('dashboard.truenas.title')"
    :to="{ name: 'truenas' }"
    :link-label="t('dashboard.truenas.cta')"
    :loading="query.isPending.value"
    data-test="card-truenas"
  >
    <p v-if="data && data.error !== null" class="dash-card__empty text-body-medium text-muted">
      {{ t('dashboard.truenas.unreachable') }}
    </p>
    <ul v-else-if="data && compact" class="nas-rails" data-test="truenas-mini">
      <li
        v-for="rail in rails"
        :key="rail.key"
        :title="rail.title"
        :data-test="`truenas-rail-${rail.key}`"
      >
        <span class="nas-rails__label">{{ rail.label }}</span>
        <span
          class="nas-rails__track"
          v-bind="
            rail.percent === null
              ? {}
              : {
                  role: 'meter',
                  'aria-valuemin': 0,
                  'aria-valuemax': 100,
                  'aria-valuenow': rail.percent,
                }
          "
          :aria-label="rail.title ?? rail.label"
          ><span
            :class="`bg-${rail.color}`"
            :data-tone="rail.color"
            :style="{ width: `${rail.percent ?? 0}%` }"
        /></span>
        <span class="nas-rails__value num">{{
          rail.percent === null ? '—' : `${rail.percent} %`
        }}</span>
      </li>
    </ul>
    <div v-else-if="data" v-fit class="nas-tiles">
      <section class="nas-tile" data-test="truenas-cpu">
        <h3 class="nas-tile__title">{{ t('truenas.cpu.title') }}</h3>
        <p v-if="data.system?.model" class="nas-tile__subtitle text-muted text-truncate">
          {{ data.system.model }}
        </p>
        <div class="nas-tile__visual">
          <RingGauge
            :value="data.cpu.usage"
            :label="t('truenas.cpu.average')"
            :caption="t('truenas.cpu.average')"
            :tone="meterTone(data.cpu.usage)"
            :size="96"
            class="nas-tile__gauge"
          />
          <dl class="nas-facts" data-test="truenas-cpu-facts">
            <div v-for="fact in cpuFacts" :key="fact.key">
              <dt class="text-muted">{{ fact.label }}</dt>
              <dd class="num" :title="fact.value">{{ fact.value }}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section class="nas-tile" data-test="truenas-memory">
        <h3 class="nas-tile__title">{{ t('truenas.memory.title') }}</h3>
        <p class="nas-tile__subtitle text-muted text-truncate">
          <span class="num">{{
            data.memory.total === null ? '—' : format.bytes(data.memory.total)
          }}</span>
          {{ t('truenas.memory.total') }}
        </p>
        <DonutChart
          v-if="memory.length > 0"
          :segments="memory"
          :size="96"
          class="nas-tile__visual nas-tile__donut"
        />
        <p v-else class="text-body-small text-muted mb-0">
          {{ t('truenas.memory.unavailable') }}
        </p>
      </section>

      <section
        v-for="pool in data.pools"
        :key="pool.name"
        class="nas-tile"
        data-test="truenas-pool"
      >
        <h3 class="nas-tile__title text-truncate">{{ pool.name }}</h3>
        <StatusDot
          :label="statusText(pool.status)"
          :color="poolTone(pool)"
          class="nas-tile__subtitle text-body-small"
        />
        <div class="nas-tile__visual">
          <RingGauge
            :value="poolUsedPercent(pool)"
            :label="t('truenas.pool.used')"
            :caption="t('truenas.pool.used_short')"
            :tone="meterTone(poolUsedPercent(pool))"
            :size="96"
            class="nas-tile__gauge"
          />
          <dl class="nas-facts" data-test="truenas-pool-facts">
            <div v-for="fact in poolFacts(pool)" :key="fact.key">
              <dt class="text-muted">{{ fact.label }}</dt>
              <dd class="num" :class="{ 'text-warning': fact.warn }" :title="fact.value">
                {{ fact.value }}
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </div>
  </DashCard>
</template>

<style scoped>
.nas-rails {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  justify-content: flex-end;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.nas-rails li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
}
.nas-rails__label {
  flex: none;
  /* « Disque » : le plus long des trois libellés. */
  width: 40px;
  color: rgb(var(--v-theme-muted));
}
.nas-rails__track {
  flex: 1 1 auto;
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: rgb(var(--v-theme-track));
}
.nas-rails__track > span {
  display: block;
  height: 100%;
  border-radius: inherit;
}
.nas-rails__value {
  flex: none;
  min-width: 36px;
  font-weight: 600;
  text-align: right;
}
/* Tuiles bordées comme les indicateurs ; autant par ligne que la largeur le permet. */
.nas-tiles {
  display: grid;
  flex: 1 1 auto;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 12px;
}
.nas-tile {
  display: flex;
  flex-direction: column;
  min-width: 0;
  container-type: inline-size;
  padding: 12px 16px 16px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
}
.nas-tile__title {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 600;
}
.nas-tile__subtitle {
  margin: 2px 0 12px;
  font-size: 0.75rem;
}
/* Visuel puis liste, le tout centré dans la place restante (tuiles d'une même
   ligne de même hauteur). */
.nas-tile__visual {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: auto 0;
}
.nas-tile__gauge {
  align-self: center;
}
/* Tuile large : visuel à gauche, liste à droite (case de deux rangées). */
@container (min-width: 230px) {
  .nas-tile__visual {
    flex-direction: row;
    align-items: center;
    gap: 16px;
  }
  .nas-tile__visual > .nas-facts {
    flex: 1 1 auto;
    min-width: 0;
  }
  .nas-tile__donut {
    align-items: center;
  }
  .nas-tile__donut :deep(.donut__legend) {
    flex: 1 1 auto;
  }
}
/* Donut et légende empilés : la tuile est étroite. */
.nas-tile__donut {
  align-items: stretch;
}
.nas-tile__donut :deep(svg) {
  align-self: center;
}
.nas-tile__donut :deep(.donut__legend) {
  /* La base de 140 px de la légende deviendrait sa hauteur en colonne. */
  flex: none;
  font-size: 0.75rem;
}
/* Liste au format de la légende du donut : libellé à gauche, valeur à droite. */
.nas-facts {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  font-size: 0.75rem;
}
.nas-facts > div {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}
.nas-facts dt {
  flex: none;
}
.nas-facts dd {
  min-width: 0;
  margin: 0 0 0 auto;
  overflow: hidden;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
