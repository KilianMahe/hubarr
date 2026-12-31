<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Mesures du moment d'une carte graphique, en trois widgets : utilisation
// (anneau, encodage et décodage vidéo), mémoire vidéo (anneau, utilisée,
// libre, totale) et état (température colorée selon le seuil de l'alerte,
// ventilateur, consommation, fréquences). Une mesure que la carte ne donne pas
// n'a pas de ligne ; un widget sans mesure disparaît.
import type { GpuCard } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import RingGauge from '../../components/RingGauge.vue';
import { meterTone } from '../truenas/truenas-api';
import { gpuMemoryPercent, gpuTemperatureTone, gpuVideoMeasures } from './gpu-api';

const props = defineProps<{ gpu: GpuCard; threshold: number }>();
const { t, n } = useI18n();
const format = useFormat();

interface Fact {
  key: string;
  label: string;
  value: string;
  /** Point coloré devant la valeur. */
  tone?: string;
}
const percent = (value: number) => `${String(Math.round(value))} %`;
const whole = (value: number) => n(Math.round(value));

const video = computed<Fact[]>(() =>
  gpuVideoMeasures(props.gpu).map(({ key, value }) => ({
    key,
    label: t(`gpu.${key}`),
    value: percent(value),
  })),
);
const memoryPercent = computed(() => gpuMemoryPercent(props.gpu));
const memory = computed<Fact[]>(() => {
  const { memoryUsed: used, memoryTotal: total } = props.gpu;
  const facts: Fact[] = [];
  if (used !== null)
    facts.push({ key: 'used', label: t('gpu.memory.used'), value: format.bytes(used) });
  if (used !== null && total !== null)
    facts.push({
      key: 'free',
      label: t('gpu.memory.free'),
      value: format.bytes(Math.max(0, total - used)),
    });
  if (total !== null)
    facts.push({ key: 'total', label: t('gpu.memory.total'), value: format.bytes(total) });
  return facts;
});
const state = computed<Fact[]>(() => {
  const { temperature, fanPercent, fanRpm, power, powerLimit, clockCore, clockMemory } = props.gpu;
  const facts: Fact[] = [];
  if (temperature !== null)
    facts.push({
      key: 'temperature',
      label: t('gpu.temperature'),
      value: t('host.sensors.value', { value: Math.round(temperature) }),
      tone: gpuTemperatureTone(temperature, props.threshold),
    });
  const fan = [
    fanPercent === null ? null : percent(fanPercent),
    fanRpm === null ? null : t('gpu.unit.rpm', { value: whole(fanRpm) }),
  ].filter((value) => value !== null);
  if (fan.length > 0) facts.push({ key: 'fan', label: t('gpu.fan'), value: fan.join(' · ') });
  if (power !== null)
    facts.push({
      key: 'power',
      label: t('gpu.power'),
      value:
        powerLimit === null
          ? t('gpu.unit.watts', { value: whole(power) })
          : t('gpu.power_of', { value: whole(power), limit: whole(powerLimit) }),
    });
  if (clockCore !== null)
    facts.push({
      key: 'clock-core',
      label: t('gpu.clock_core'),
      value: t('gpu.unit.megahertz', { value: whole(clockCore) }),
    });
  if (clockMemory !== null)
    facts.push({
      key: 'clock-memory',
      label: t('gpu.clock_memory'),
      value: t('gpu.unit.megahertz', { value: whole(clockMemory) }),
    });
  return facts;
});
</script>

<template>
  <div class="gpu-widgets">
    <v-card
      v-if="gpu.utilization !== null || video.length > 0"
      class="widget"
      data-test="gpu-usage"
    >
      <h3 class="widget__title">{{ t('gpu.usage') }}</h3>
      <div class="gpu-widgets__body">
        <dl v-if="video.length > 0" class="gpu-widgets__facts text-body-medium">
          <div v-for="fact in video" :key="fact.key" :data-fact="fact.key">
            <dt class="text-muted">{{ fact.label }}</dt>
            <dd class="num">{{ fact.value }}</dd>
          </div>
        </dl>
        <RingGauge :value="gpu.utilization" :label="t('gpu.usage')" :size="100" />
      </div>
    </v-card>

    <v-card v-if="memory.length > 0" class="widget" data-test="gpu-memory">
      <h3 class="widget__title">{{ t('gpu.memory.title') }}</h3>
      <div class="gpu-widgets__body">
        <dl class="gpu-widgets__facts text-body-medium">
          <div v-for="fact in memory" :key="fact.key" :data-fact="fact.key">
            <dt class="text-muted">{{ fact.label }}</dt>
            <dd class="num">{{ fact.value }}</dd>
          </div>
        </dl>
        <RingGauge
          v-if="memoryPercent !== null"
          :value="memoryPercent"
          :label="t('gpu.memory.title')"
          :tone="meterTone(memoryPercent)"
          :size="100"
        />
      </div>
    </v-card>

    <v-card v-if="state.length > 0" class="widget" data-test="gpu-state">
      <h3 class="widget__title">{{ t('gpu.state.title') }}</h3>
      <div class="gpu-widgets__body">
        <dl class="gpu-widgets__facts text-body-medium">
          <div v-for="fact in state" :key="fact.key" :data-fact="fact.key">
            <dt class="text-muted">{{ fact.label }}</dt>
            <dd class="num">
              <span
                v-if="fact.tone"
                class="gpu-widgets__dot"
                :data-tone="fact.tone"
                :style="{ background: `rgb(var(--v-theme-${fact.tone}))` }"
                aria-hidden="true"
              />{{ fact.value }}
            </dd>
          </div>
        </dl>
      </div>
    </v-card>
  </div>
</template>

<style scoped>
.gpu-widgets {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}
.gpu-widgets__body {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 24px;
}
.gpu-widgets__facts {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  margin: 0;
}
.gpu-widgets__facts > div {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.gpu-widgets__facts dd {
  margin: 0;
  text-align: right;
}
.gpu-widgets__dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-inline-end: 6px;
  border-radius: 50%;
}
@media (min-width: 960px) {
  .gpu-widgets {
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 16px;
  }
}
</style>
