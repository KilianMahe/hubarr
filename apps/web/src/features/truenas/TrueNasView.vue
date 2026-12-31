<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Page TrueNAS (lot 5) : en-tête (nom, version, durée de fonctionnement),
// avertissements
// (connexion impossible, URL en clair), widgets processeur, mémoire, réseau
// (une interface chacun) et pools (un par pool, synthèse du stockage
// comprise), courbe d'aire de la période (mesures du monitoring), détail des
// disques (erreurs ZFS effaçables par un admin après confirmation, #456),
// alertes actives (ignorables par un admin, avec « Annuler » dans le toast,
// #409) ; seuils des notifications (admins).
import {
  TRUENAS_RANGES,
  type TrueNasDiskDetail,
  type TrueNasHistory,
  type TrueNasRange,
} from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { useFormat } from '../../app/format';
import { apiErrorText } from '../../app/api/error-text';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import AreaChart from '../../components/AreaChart.vue';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import EmptyState from '../../components/EmptyState.vue';
import PageHeader from '../../components/ds/PageHeader.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import { msClose, msTune } from '../../components/symbols';
import CpuWidget from './CpuWidget.vue';
import MemoryWidget from './MemoryWidget.vue';
import NetworkWidget from './NetworkWidget.vue';
import DisksSection from './DisksSection.vue';
import PoolWidget from './PoolWidget.vue';
import TrueNasSettingsDialog from './TrueNasSettingsDialog.vue';
import './widgets.css';
import {
  alertTone,
  uptimeParts,
  useTrueNasAlertDismiss,
  useTrueNasDiskClear,
  useTrueNasHistory,
  useTrueNasOverview,
  useTrueNasSettingsSave,
} from './truenas-api';

type Metric = 'cpu' | 'memory' | 'temperature' | 'network' | 'disks';

const GIB = 1024 ** 3;

const { t } = useI18n();
const { smAndDown } = useDisplay();
const format = useFormat();
const session = useSessionStore();
const notify = useNotifyStore();

const overview = useTrueNasOverview();
const range = ref<TrueNasRange>('24h');
const metric = ref<Metric>('cpu');
const history = useTrueNasHistory(range);
const settingsOpen = ref(false);
const saveSettings = useTrueNasSettingsSave();

const data = computed(() => overview.data.value);
const shownInterfaces = computed(() => data.value?.interfaces.filter((item) => !item.hidden) ?? []);
/** Masque une interface (réglage global) ; « Annuler » n'existe pas : les réglages la réaffichent. */
async function hideInterface(name: string): Promise<void> {
  const current = data.value?.settings.hiddenInterfaces ?? [];
  try {
    await saveSettings.mutateAsync({ hiddenInterfaces: [...new Set([...current, name])] });
    notify.success('truenas.network.hidden', { name }, { history: false });
  } catch (error) {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
  }
}
const alertDismiss = useTrueNasAlertDismiss();
/** Ignore une alerte ; « Annuler » du toast la rétablit (`alert.restore`). */
async function dismissAlert(id: string): Promise<void> {
  const failed = (error: unknown) => {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'error.generic.message') });
  };
  try {
    await alertDismiss.mutateAsync({ id, dismissed: true });
  } catch (error) {
    failed(error);
    return;
  }
  notify.success('truenas.alert_action.dismissed', undefined, {
    history: false,
    action: {
      key: 'truenas.alert_action.undo',
      handler: () => {
        alertDismiss.mutateAsync({ id, dismissed: false }).then(() => {
          notify.success('truenas.alert_action.restored', undefined, { history: false });
        }, failed);
      },
    },
  });
}
const diskClear = useTrueNasDiskClear();
const clearTarget = ref<TrueNasDiskDetail | null>(null);
const clearOpen = ref(false);
const canClearDisks = computed(() => session.isAdmin && data.value?.clearErrors === 'ready');
function askClear(disk: TrueNasDiskDetail): void {
  clearTarget.value = disk;
  clearOpen.value = true;
}
/** `zpool clear` du disque confirmé, puis relecture de l'aperçu. */
async function clearDisk(disk: TrueNasDiskDetail): Promise<void> {
  try {
    await diskClear.mutateAsync(disk.name);
    notify.success('truenas.clear.done', { disk: disk.name }, { history: false });
  } catch (error) {
    notify.error('common.labels.text', { text: apiErrorText(error, t, 'truenas.clear.failed') });
  }
}
const subtitle = computed(() => {
  const current = data.value;
  const system = current?.system;
  if (!current || !system) return null;
  const uptime = uptimeParts(system.uptimeSeconds);
  return [
    system.hostname,
    system.version,
    uptime === null ? null : t('truenas.uptime', uptime),
    current.transport === 'legacy' ? t('truenas.transport_legacy') : null,
  ]
    .filter(Boolean)
    .join(' · ');
});

const rangeOptions = computed(() =>
  TRUENAS_RANGES.map((value) => ({
    value,
    label: t(`truenas.range.${value}`),
    dataTest: `truenas-range-${value}`,
  })),
);
const metricOptions = computed(() =>
  (['cpu', 'memory', 'temperature', 'network', 'disks'] as const).map((value) => ({
    value,
    label: t(`truenas.metric.${value}`),
    dataTest: `truenas-metric-${value}`,
  })),
);
function labelsOf(value: TrueNasHistory): string[] {
  return value.cpu.map((_, i) => {
    const at = Date.parse(value.start) + i * value.bucketMinutes * 60_000;
    return (value.bucketMinutes >= 60 ? format.dayTime(at) : format.time(at)) ?? '';
  });
}
/**
 * Série affichée, et les suivantes : débit sortant pour le réseau ; écriture
 * pour les disques (lecture en aire, comme le widget de l'accueil) ; services
 * et total utilisé (pointillé) pour la mémoire (couleurs du donut du widget :
 * cache ZFS en primary, services en warning). Mémoire tracée en Gio pour une échelle ronde (0, 5, 10… Go), puis
 * remise en octets à l'affichage.
 */
const toGib = (values: (number | null)[]) =>
  values.map((item) => (item === null ? null : item / GIB));
function seriesOf(value: TrueNasHistory): {
  values: (number | null)[];
  secondary: (number | null)[] | undefined;
  tertiary: (number | null)[] | undefined;
} {
  if (metric.value === 'network')
    return { values: value.netIn, secondary: value.netOut, tertiary: undefined };
  if (metric.value === 'disks')
    return { values: value.diskRead ?? [], secondary: value.diskWrite, tertiary: undefined };
  if (metric.value === 'memory')
    return {
      values: toGib(value.memoryZfsCache),
      secondary: toGib(value.memoryServices),
      tertiary: toGib(value.memoryUsed),
    };
  return { values: value[metric.value], secondary: undefined, tertiary: undefined };
}
const seriesNames = computed((): [string, string] | [string, string, string] | undefined =>
  metric.value === 'network'
    ? [t('truenas.network.in'), t('truenas.network.out')]
    : metric.value === 'disks'
      ? [t('truenas.disk_io.read'), t('truenas.disk_io.write')]
      : metric.value === 'memory'
        ? [t('truenas.memory.zfs'), t('truenas.memory.services'), t('truenas.memory.used')]
        : undefined,
);
const chartFormat = (value: number) =>
  metric.value === 'network' || metric.value === 'disks'
    ? format.speed(value)
    : metric.value === 'memory'
      ? format.bytes(value * GIB)
      : metric.value === 'temperature'
        ? `${String(value)} °C`
        : `${String(value)} %`;
const chartName = computed(() => {
  const label =
    metric.value === 'temperature'
      ? t('truenas.cpu_temperature')
      : t(`truenas.metric.${metric.value}`);
  return `${label} · ${t(`truenas.range.${range.value}`)}`;
});
const chartEmpty = computed(() => {
  const value = history.data.value;
  if (value === undefined) return true;
  const { values, secondary, tertiary } = seriesOf(value);
  return [...values, ...(secondary ?? []), ...(tertiary ?? [])].every((item) => item === null);
});
</script>

<template>
  <v-container fluid class="truenas widget-page hb-page" data-test="truenas-view">
    <PageHeader
      service="truenas"
      :title="t('truenas.title')"
      :subtitle="smAndDown ? null : subtitle"
    >
      <v-btn
        v-if="session.isAdmin && data"
        :icon="msTune"
        variant="outlined"
        :aria-label="t('truenas.settings.title')"
        :title="t('truenas.settings.title')"
        data-test="truenas-settings"
        @click="settingsOpen = true"
      />
    </PageHeader>

    <v-progress-linear v-if="overview.isPending.value" indeterminate color="primary" />
    <template v-else-if="data">
      <v-alert
        v-if="data.error"
        type="error"
        variant="tonal"
        class="mb-4"
        data-test="truenas-error"
        >{{ t(`truenas.error.${data.error}`) }}</v-alert
      >
      <v-alert
        v-if="data.insecure"
        type="warning"
        variant="tonal"
        class="mb-4"
        data-test="truenas-insecure"
        >{{ t('admin.field.insecure_url') }}</v-alert
      >

      <template v-if="!data.error">
        <section
          class="truenas__widgets"
          :aria-label="t('truenas.now')"
          data-test="truenas-widgets"
        >
          <CpuWidget :cpu="data.cpu" :system="data.system" :threshold="data.settings.cpuPercent" />
          <MemoryWidget :memory="data.memory" />
          <NetworkWidget
            v-for="iface in shownInterfaces"
            :key="iface.name"
            :iface="iface"
            :can-hide="session.isAdmin"
            @hide="hideInterface(iface.name)"
          />
          <PoolWidget v-for="pool in data.pools" :key="pool.name" :pool="pool" />
        </section>
        <p v-if="data.pools.length === 0" class="text-body-medium text-muted mb-6">
          {{ t('truenas.pools_empty') }}
        </p>

        <v-card class="truenas__chart mb-6">
          <div class="hb-toolbar">
            <h2 class="hb-section-title">{{ t('truenas.history') }}</h2>
            <div class="hb-toolbar__controls">
              <SegmentedControl
                v-model="metric"
                :options="metricOptions"
                :aria-label="t('truenas.metric.label')"
                :block="smAndDown"
                :wrap="smAndDown"
              />
              <SegmentedControl
                v-model="range"
                :options="rangeOptions"
                :aria-label="t('truenas.range.label')"
                :block="smAndDown"
              />
            </div>
          </div>
          <p v-if="chartEmpty" class="text-center text-muted py-6" data-test="truenas-chart-empty">
            {{ t('truenas.history_empty') }}
          </p>
          <AreaChart
            v-else-if="history.data.value"
            :values="seriesOf(history.data.value).values"
            :secondary="seriesOf(history.data.value).secondary"
            :tertiary="seriesOf(history.data.value).tertiary"
            :series-names="seriesNames"
            :labels="labelsOf(history.data.value)"
            :name="chartName"
            :format="chartFormat"
            :empty-text="t('truenas.history_none')"
            data-test="truenas-chart"
          />
        </v-card>

        <template v-if="data.disks.length > 0">
          <h2 class="hb-section-title mb-3">{{ t('truenas.disks') }}</h2>
          <DisksSection
            :disks="data.disks"
            :can-clear="canClearDisks"
            :clearing="diskClear.isPending.value"
            class="mb-6"
            @clear="askClear"
          />
        </template>

        <h2 class="hb-section-title mb-3">{{ t('truenas.alerts') }}</h2>
        <p
          v-if="data.alerts.length === 0"
          class="text-body-medium text-muted"
          data-test="truenas-alerts-empty"
        >
          {{ t('truenas.alerts_empty') }}
        </p>
        <ul v-else class="hb-list-card" data-test="truenas-alerts">
          <li
            v-for="alert in data.alerts"
            :key="alert.id"
            class="hb-list-card__row"
            :data-alert="alert.id"
          >
            <div class="hb-list-card__main">
              <div class="truenas__alert-message">{{ alert.message }}</div>
              <div v-if="alert.at" class="hb-list-card__meta num">
                {{ format.dateTime(alert.at) }}
              </div>
            </div>
            <StatusChip
              class="truenas__alert-level"
              :color="alertTone(alert.level)"
              :label="t(`truenas.level.${alert.level}`)"
            />
            <v-btn
              v-if="session.isAdmin && alert.dismissable"
              class="truenas__alert-dismiss"
              :icon="msClose"
              size="small"
              variant="text"
              :disabled="alertDismiss.isPending.value"
              :aria-label="t('truenas.alert_action.dismiss')"
              :title="t('truenas.alert_action.dismiss')"
              data-test="truenas-alert-dismiss"
              @click="dismissAlert(alert.id)"
            />
          </li>
        </ul>
      </template>
    </template>
    <EmptyState v-else :title="t('error.generic.title')" :text="t('error.generic.message')" />

    <TrueNasSettingsDialog
      v-if="data"
      v-model="settingsOpen"
      :settings="data.settings"
      :interfaces="data.interfaces.map((item) => item.name)"
      :clear-errors="data.clearErrors"
    />
    <ConfirmDialog
      v-model="clearOpen"
      :message="clearTarget ? t('truenas.clear.confirm', { disk: clearTarget.name }) : ''"
      :confirm-label="t('truenas.clear.action')"
      danger
      focus-cancel
      @confirm="clearTarget && clearDisk(clearTarget)"
    />
  </v-container>
</template>

<style scoped>
.truenas__widgets {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  margin-bottom: 24px;
}
.truenas__chart {
  padding: 16px;
}
.truenas__alert-message {
  font-size: var(--hb-text-body);
  /* Lignes et puces du message (`normalizeAlerts`). */
  white-space: pre-line;
  overflow-wrap: anywhere;
}
.truenas__alert-level {
  flex: none;
  margin-inline-end: 8px;
}
.truenas__alert-dismiss {
  flex: none;
  margin-inline-start: -4px;
}
@media (min-width: 960px) {
  .truenas__widgets {
    grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
    gap: 16px;
  }
  .truenas__chart {
    padding: 18px 22px;
  }
}
</style>
