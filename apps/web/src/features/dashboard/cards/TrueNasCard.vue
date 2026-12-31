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
import MeterRails from './MeterRails.vue';
import type { MeterRail } from './meter-rails';
import './gauge-tiles.css';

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
/** Rails de la case compacte : processeur, mémoire utilisée et pool le plus rempli (%). */
const rails = computed(() => {
  const value = data.value;
  if (!value) return [];
  const { used, total } = value.memory;
  const fullest = fullestPool(value.pools);
  const list: (Omit<MeterRail, 'color'> & { alert?: boolean })[] = [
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
      // Teinte d'alerte au-delà des seuils (`meterTone`) ; sinon la couleur principale.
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
    <MeterRails
      v-else-if="data && compact"
      :rails="rails"
      test-prefix="truenas-rail"
      data-test="truenas-mini"
    />
    <div v-else-if="data" v-fit class="gauge-tiles">
      <section class="gauge-tile" data-test="truenas-cpu">
        <h3 class="gauge-tile__title">{{ t('truenas.cpu.title') }}</h3>
        <p v-if="data.system?.model" class="gauge-tile__subtitle text-muted text-truncate">
          {{ data.system.model }}
        </p>
        <div class="gauge-tile__visual">
          <RingGauge
            :value="data.cpu.usage"
            :label="t('truenas.cpu.average')"
            :caption="t('truenas.cpu.average')"
            :tone="meterTone(data.cpu.usage)"
            :size="96"
            class="gauge-tile__gauge"
          />
          <dl class="gauge-facts" data-test="truenas-cpu-facts">
            <div v-for="fact in cpuFacts" :key="fact.key">
              <dt class="text-muted">{{ fact.label }}</dt>
              <dd class="num" :title="fact.value">{{ fact.value }}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section class="gauge-tile" data-test="truenas-memory">
        <h3 class="gauge-tile__title">{{ t('truenas.memory.title') }}</h3>
        <p class="gauge-tile__subtitle text-muted text-truncate">
          <span class="num">{{
            data.memory.total === null ? '—' : format.bytes(data.memory.total)
          }}</span>
          {{ t('truenas.memory.total') }}
        </p>
        <DonutChart
          v-if="memory.length > 0"
          :segments="memory"
          :size="96"
          class="gauge-tile__visual gauge-tile__donut"
        />
        <p v-else class="text-body-small text-muted mb-0">
          {{ t('truenas.memory.unavailable') }}
        </p>
      </section>

      <section
        v-for="pool in data.pools"
        :key="pool.name"
        class="gauge-tile"
        data-test="truenas-pool"
      >
        <h3 class="gauge-tile__title text-truncate">{{ pool.name }}</h3>
        <StatusDot
          :label="statusText(pool.status)"
          :color="poolTone(pool)"
          class="gauge-tile__subtitle text-body-small"
        />
        <div class="gauge-tile__visual">
          <RingGauge
            :value="poolUsedPercent(pool)"
            :label="t('truenas.pool.used')"
            :caption="t('truenas.pool.used_short')"
            :tone="meterTone(poolUsedPercent(pool))"
            :size="96"
            class="gauge-tile__gauge"
          />
          <dl class="gauge-facts" data-test="truenas-pool-facts">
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
