<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte graphique (Vikunja #308) : une tuile par carte lue par gpu-dashboard
// (anneau de l'utilisation, puis encodage, décodage, mémoire et température ;
// une mesure absente n'a pas de ligne). Même lecture que la page (relue toutes
// les 10 s). Case d'une rangée (S et M sur mobile) : rails de l'utilisation,
// de la mémoire et de la température (rapportée au seuil de l'alerte) de la
// carte la plus occupée. Les tuiles qui ne tiennent pas sont masquées (`v-fit`).
import type { GpuCard } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { vFit } from '../../../app/fit';
import { useFormat } from '../../../app/format';
import RingGauge from '../../../components/RingGauge.vue';
import {
  gpuMemoryPercent,
  gpuTemperatureTone,
  gpuVideoMeasures,
  useGpuOverview,
} from '../../gpu/gpu-api';
import { isOneRow, useWidgetSize } from '../widget-size';
import DashCard from './DashCard.vue';
import MeterRails from './MeterRails.vue';
import type { MeterRail } from './meter-rails';
import './gauge-tiles.css';

const { t } = useI18n();
const format = useFormat();
const query = useGpuOverview();
const data = computed(() => query.data.value);
const size = useWidgetSize();
const compact = computed(() => isOneRow(size.value));

/** Carte la plus occupée (la première à égalité) : seule montrée sur une case compacte. */
const busiest = computed(() =>
  (data.value?.gpus ?? []).reduce<GpuCard | null>(
    (best, gpu) =>
      best === null || (gpu.utilization ?? -1) > (best.utilization ?? -1) ? gpu : best,
    null,
  ),
);
const bounded = (value: number | null) =>
  value === null ? null : Math.round(Math.min(100, Math.max(0, value)));
const degrees = (value: number) => t('host.sensors.value', { value: Math.round(value) });
/** Teinte d'alerte seulement ; sinon la couleur principale. */
const railTone = (tone: string) => (tone === 'warning' || tone === 'error' ? tone : 'primary');

const rails = computed<MeterRail[]>(() => {
  const gpu = busiest.value;
  const threshold = data.value?.settings.temperature;
  if (gpu === null || threshold === undefined) return [];
  const list: MeterRail[] = [
    {
      key: 'usage',
      label: t('dashboard.gpu.usage_short'),
      title: t('gpu.usage'),
      percent: bounded(gpu.utilization),
      color: 'primary',
    },
  ];
  const memory = gpuMemoryPercent(gpu);
  if (memory !== null)
    list.push({
      key: 'memory',
      label: t('dashboard.gpu.memory_short'),
      title: t('gpu.memory.title'),
      percent: bounded(memory),
      color: 'primary',
    });
  if (gpu.temperature !== null)
    list.push({
      key: 'temperature',
      label: t('dashboard.gpu.temperature_short'),
      title: t('gpu.temperature'),
      percent: bounded((gpu.temperature / threshold) * 100),
      text: degrees(gpu.temperature),
      color: railTone(gpuTemperatureTone(gpu.temperature, threshold)),
    });
  return list;
});

function factsOf(gpu: GpuCard): { key: string; label: string; value: string; tone?: string }[] {
  const threshold = data.value?.settings.temperature ?? 0;
  const facts: ReturnType<typeof factsOf> = gpuVideoMeasures(gpu).map(({ key, value }) => ({
    key,
    label: t(`gpu.${key}`),
    value: `${String(Math.round(value))} %`,
  }));
  if (gpu.memoryUsed !== null)
    facts.push({
      key: 'memory',
      label: t('gpu.metric.memory'),
      value:
        gpu.memoryTotal === null
          ? format.bytes(gpu.memoryUsed)
          : t('host.used_of', {
              used: format.bytes(gpu.memoryUsed),
              total: format.bytes(gpu.memoryTotal),
            }),
    });
  if (gpu.temperature !== null) {
    const tone = gpuTemperatureTone(gpu.temperature, threshold);
    facts.push({
      key: 'temperature',
      label: t('gpu.temperature'),
      value: degrees(gpu.temperature),
      ...(tone === 'warning' || tone === 'error' ? { tone } : {}),
    });
  }
  return facts;
}
</script>

<template>
  <DashCard
    :title="t('dashboard.gpu.title')"
    :to="{ name: 'gpu' }"
    :link-label="t('dashboard.gpu.cta')"
    :loading="query.isPending.value"
    data-test="card-gpu"
  >
    <p v-if="data && data.error !== null" class="dash-card__empty text-body-medium text-muted">
      {{ t('dashboard.gpu.unreachable') }}
    </p>
    <p v-else-if="data && busiest === null" class="dash-card__empty text-body-medium text-muted">
      {{ t('gpu.empty.title') }}
    </p>
    <MeterRails
      v-else-if="data && compact"
      :rails="rails"
      test-prefix="gpu-rail"
      data-test="gpu-mini"
    />
    <div v-else-if="data" v-fit class="gauge-tiles">
      <section v-for="gpu in data.gpus" :key="gpu.id" class="gauge-tile" data-test="gpu-tile">
        <h3 class="gauge-tile__title text-truncate">{{ gpu.name }}</h3>
        <div class="gauge-tile__visual">
          <RingGauge
            :value="gpu.utilization"
            :label="t('gpu.usage')"
            :size="96"
            class="gauge-tile__gauge"
          />
          <dl class="gauge-facts">
            <div v-for="fact in factsOf(gpu)" :key="fact.key" :data-fact="fact.key">
              <dt class="text-muted">{{ fact.label }}</dt>
              <dd class="num" :class="fact.tone && `text-${fact.tone}`" :title="fact.value">
                {{ fact.value }}
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </div>
  </DashCard>
</template>
