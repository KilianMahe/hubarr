<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Case compacte d'un widget de débits (réseau et disques TrueNAS, ticket
// #588) : les débits l'un sous l'autre, flèche et unité atténuées, posés en
// bas de la case comme les autres chiffres compacts ; l'emplacement par défaut
// suit (état du lien…). `data-test` d'un débit : `<testPrefix>-<key>`.
import { computed } from 'vue';
import { useFormat } from '../../../app/format';

const props = defineProps<{
  /** Débits (octets/s) ; `null` : « — ». */
  rates: { key: string; arrow: string; label: string; value: number | null }[];
  testPrefix: string;
}>();
const format = useFormat();

/** Valeur et unité d'un débit (« 12,4 » et « Mo/s ») ; « — » sans relevé. */
function rateParts(value: number | null): { value: string; unit: string } {
  if (value === null) return { value: '—', unit: '' };
  const text = format.speed(value);
  const cut = text.lastIndexOf(' ');
  return cut < 0
    ? { value: text, unit: '' }
    : { value: text.slice(0, cut), unit: text.slice(cut + 1) };
}
const parts = computed(() => props.rates.map((rate) => ({ ...rate, ...rateParts(rate.value) })));
</script>

<template>
  <div class="rate-tile">
    <p
      v-for="rate in parts"
      :key="rate.key"
      class="rate-tile__rate"
      :data-test="`${testPrefix}-${rate.key}`"
    >
      <span class="rate-tile__arrow" :title="rate.label" aria-hidden="true">{{ rate.arrow }}</span>
      <span class="d-sr-only">{{ rate.label }}</span>
      <span class="hb-figure num">{{ rate.value }}</span>
      <span class="rate-tile__unit">{{ rate.unit }}</span>
    </p>
    <slot />
  </div>
</template>

<style scoped>
.rate-tile {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  margin-top: auto;
}
.rate-tile__rate {
  display: flex;
  align-items: baseline;
  gap: 4px;
  margin: 0;
  white-space: nowrap;
}
.rate-tile__arrow,
.rate-tile__unit {
  color: rgb(var(--v-theme-muted));
  font-size: 13px;
  font-weight: 600;
}
</style>
