<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// État d'un service dans les paramètres (design/cinema/DESIGN.md
// §4 Paramètres) : point de couleur et libellé (« En ligne »,
// « Injoignable »…), comme partout ailleurs.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import StatusDot from '../../components/ds/StatusDot.vue';
import type { StatusKind } from '../../components/ds/status';
import type { HealthState } from './service-status';

const props = defineProps<{
  saved: boolean;
  disabled: boolean;
  probe: boolean;
  /**
   * Service sans URL ni clé (Audible) : jamais sondé en fond (#563), son état
   * est celui de l'interrupteur, « Activé » ou « Désactivé ».
   */
  keyless?: boolean;
  health: HealthState;
  /** Temps de réponse (ms), affiché après « En ligne ». */
  latency?: number | null | undefined;
}>();
const { t } = useI18n();

const state = computed((): { key: string; kind: StatusKind } | null => {
  if (props.keyless)
    return props.disabled
      ? { key: 'admin.services.state.disabled', kind: 'paused' }
      : { key: 'admin.services.state.enabled', kind: 'downloaded' };
  if (!props.saved) return { key: 'admin.services.state.new', kind: 'unmonitored' };
  if (props.disabled) return { key: 'admin.services.state.disabled', kind: 'paused' };
  if (!props.probe) return null;
  switch (props.health) {
    case 'checking':
      return { key: 'admin.services.state.checking', kind: 'queued' };
    case 'up':
      return { key: 'admin.services.state.up', kind: 'downloaded' };
    case 'down':
      return { key: 'admin.services.state.down', kind: 'error' };
    case 'unknown':
      return { key: 'admin.services.state.unknown', kind: 'unmonitored' };
  }
  return null;
});
</script>

<template>
  <StatusDot
    v-if="state"
    :status="state.kind"
    :label="
      health === 'up' && probe && latency != null && !disabled && saved
        ? `${t(state.key)} · ${t('admin.services.latency', { ms: latency })}`
        : t(state.key)
    "
    class="service-state flex-shrink-0 me-2"
    data-test="service-state"
  />
</template>

<style scoped>
.service-state {
  font-size: 0.8125rem;
  line-height: 1.4;
}
/* Très petit écran : le point seul (le libellé reste lu, R2). */
@media (max-width: 599px) {
  .service-state :deep(.status-dot__label) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
}
</style>
