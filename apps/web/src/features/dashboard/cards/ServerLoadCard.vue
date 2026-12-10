<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Charge du serveur (ticket #382, admins) : processeur et réseau de TrueNAS
// (à défaut, de la machine lue par Glances, ticket #398, ou de l'hôte de
// Hubarr, ticket #397),
// lectures en cours dont transcodages (lecture fusionnée de la page Activité)
// et débit des clients de téléchargement, mis en regard pour comprendre ce
// qui charge la machine. Aucune lecture propre : celles des widgets TrueNAS
// et Débit en direct et de la page Activité, mêmes clés de requête
// (`server-load.ts`). Seules les sources configurées sont lues et montrées.
// S sur mobile : processeur, transcodages et débit descendant, en valeurs.
// Case d'une rangée (PC, ou M sur mobile) : trois rails avec leurs valeurs
// (processeur, part transcodée des lectures, débit face au plus haut des
// dernières minutes). Case plus haute : le rail du réseau de TrueNAS (face au
// pic de sa dernière heure), puis les courbes superposées des dernières
// minutes avec les repères des lectures, à la hauteur restante (`v-fit`).
import { ACTIVITY_SERVICES, TORRENT_CLIENTS, USENET_CLIENTS, type ServiceId } from '@hubarr/shared';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { vFit } from '../../../app/fit';
import { useFormat } from '../../../app/format';
import { isConfigured } from '../../../app/services';
import { useSessionStore } from '../../../app/stores/session';
import { msSpeed } from '../../../components/symbols';
import { useAllServersNow } from '../../activity/activity-hub';
import { useGlancesOverview } from '../../glances/glances-api';
import { useHostOverview } from '../../host/host-api';
import { meterTone, useTrueNasOverview } from '../../truenas/truenas-api';
import { useThroughputQuery } from '../live-widgets';
import {
  netPeak,
  pushLoadSample,
  relativePercent,
  serverLoadSnapshot,
  type ServerLoadSample,
  type ServerLoadSeries,
} from '../server-load';
import { isOneRow, useWidgetSize } from '../widget-size';
import DashCard from './DashCard.vue';
import ServerLoadChart from './ServerLoadChart.vue';

const { t } = useI18n();
const format = useFormat();
const session = useSessionStore();
const has = (id: ServiceId) => isConfigured(session.services, id);
const nasOn = computed(() => has('truenas'));
/** Sans TrueNAS, Glances s'il est configuré, sinon l'hôte de Hubarr (widget réservé aux admins). */
const glancesOn = computed(() => !nasOn.value && has('glances'));
const hostOn = computed(() => !nasOn.value && !glancesOn.value);
/** Machine mesurée, pour les libellés et le lien du widget. */
const machine = computed(() => (nasOn.value ? 'truenas' : glancesOn.value ? 'glances' : 'host'));
const playOn = computed(() => ACTIVITY_SERVICES.some(has));
const downOn = computed(() => [...TORRENT_CLIENTS, ...USENET_CLIENTS].some(has));

const nas = useTrueNasOverview(nasOn);
const glances = useGlancesOverview(glancesOn);
const host = useHostOverview(hostOn);
const throughput = useThroughputQuery(downOn);
const now = useAllServersNow(playOn);
const loading = computed(
  () =>
    (nasOn.value && nas.isPending.value) ||
    (glancesOn.value && glances.isPending.value) ||
    (hostOn.value && host.isPending.value) ||
    (downOn.value && throughput.isPending.value) ||
    (playOn.value && now.isPending.value),
);

const snapshot = computed(() =>
  serverLoadSnapshot({
    truenas: nasOn.value ? nas.data.value : undefined,
    glances: glancesOn.value ? glances.data.value : undefined,
    host: hostOn.value ? host.data.value : undefined,
    throughput: downOn.value ? throughput.data.value : undefined,
    now: playOn.value ? now.data.value : undefined,
  }),
);

// Un relevé à chaque lecture reçue (la courbe repart à zéro au rechargement).
const samples = ref<ServerLoadSample[]>([]);
watch(
  () =>
    Math.max(
      nas.dataUpdatedAt.value,
      glances.dataUpdatedAt.value,
      host.dataUpdatedAt.value,
      throughput.dataUpdatedAt.value,
      now.dataUpdatedAt.value,
    ),
  (at) => {
    if (at === 0) return;
    samples.value = pushLoadSample(samples.value, { at, ...snapshot.value });
  },
  { immediate: true },
);

const size = useWidgetSize();
/** S sur mobile : valeurs seules, sans rail. */
const tiny = computed(() => size.value?.mobile === true && size.value.m === 's');
/** Une rangée (PC, ou M sur mobile) : trois rails, ni réseau ni courbes. */
const oneRow = computed(() => isOneRow(size.value));

const speed = (value: number | null) => (value === null ? '—' : format.speed(value));
const percent = (value: number | null) => (value === null ? '—' : `${Math.round(value)} %`);

interface Rail {
  key: 'cpu' | 'transcodes' | 'down' | 'net';
  label: string;
  /** Nom accessible et infobulle. */
  title: string;
  percent: number | null;
  value: string;
  color: string;
}

const MACHINE_KEYS = {
  truenas: { cpu: 'cpu_title', net: 'net_title', cta: 'dashboard.truenas.cta', route: 'truenas' },
  glances: {
    cpu: 'cpu_title_glances',
    net: 'net_title_glances',
    cta: 'dashboard.server_load.glances_cta',
    route: 'glances',
  },
  host: {
    cpu: 'cpu_title_host',
    net: 'net_title_host',
    cta: 'dashboard.server_load.host_cta',
    route: 'host',
  },
} as const;
const keys = computed(() => MACHINE_KEYS[machine.value]);
const cpuTitle = computed(() => t(`dashboard.server_load.${keys.value.cpu}`));

const rails = computed<Rail[]>(() => {
  const s = snapshot.value;
  const cpu = s.cpu === null ? null : Math.round(Math.min(100, Math.max(0, s.cpu)));
  const tone = meterTone(cpu);
  const list: Rail[] = [
    {
      key: 'cpu',
      label: t('dashboard.server_load.cpu'),
      title: cpuTitle.value,
      percent: cpu,
      value: percent(cpu),
      color: tone === 'warning' || tone === 'error' ? tone : 'primary',
    },
  ];
  if (playOn.value) {
    const streams = s.streams ?? 0;
    const transcodes = s.transcodes ?? 0;
    list.push({
      key: 'transcodes',
      label: t('dashboard.server_load.transcodes'),
      title:
        s.streams === null
          ? t('dashboard.server_load.transcodes_title')
          : t('dashboard.server_load.transcodes_of', { transcodes, streams }),
      percent: s.streams === null ? null : streams === 0 ? 0 : (transcodes / streams) * 100,
      value: s.streams === null ? '—' : `${transcodes} / ${streams}`,
      color: transcodes > 0 ? 'warning' : 'primary',
    });
  }
  if (downOn.value) {
    list.push({
      key: 'down',
      label: t('dashboard.server_load.down'),
      title: t('dashboard.server_load.down_title'),
      percent: relativePercent(
        s.down,
        samples.value.map((sample) => sample.down),
      ),
      value: speed(s.down),
      color: 'success',
    });
  }
  if (!oneRow.value) {
    list.push({
      key: 'net',
      label: t('dashboard.server_load.net'),
      title: t(`dashboard.server_load.${keys.value.net}`),
      percent: relativePercent(s.net, [
        netPeak(
          nasOn.value ? nas.data.value : undefined,
          hostOn.value ? host.data.value : undefined,
          glancesOn.value ? glances.data.value : undefined,
        ),
      ]),
      value: speed(s.net),
      color: 'primary',
    });
  }
  return list;
});

/** S sur mobile : processeur, transcodages, débit descendant. */
const figures = computed(() => {
  const s = snapshot.value;
  const list: { key: string; label: string; title: string; value: string }[] = [
    {
      key: 'cpu',
      label: t('dashboard.server_load.cpu'),
      title: cpuTitle.value,
      value: percent(s.cpu),
    },
  ];
  if (playOn.value)
    list.push({
      key: 'transcodes',
      label: t('dashboard.server_load.transcodes'),
      title: t('dashboard.server_load.transcodes_title'),
      value: s.transcodes === null ? '—' : String(s.transcodes),
    });
  if (downOn.value)
    list.push({
      key: 'down',
      label: t('dashboard.server_load.down'),
      title: t('dashboard.server_load.down_title'),
      value: speed(s.down),
    });
  return list;
});

const series = computed<ServerLoadSeries[]>(() => {
  const s = snapshot.value;
  const list: ServerLoadSeries[] = [
    { key: 'cpu', name: t('dashboard.server_load.cpu'), current: percent(s.cpu) },
  ];
  if (downOn.value)
    list.push({ key: 'down', name: t('dashboard.server_load.down'), current: speed(s.down) });
  list.push({ key: 'net', name: t('dashboard.server_load.net'), current: speed(s.net) });
  return list;
});
const chartName = computed(() =>
  t('dashboard.server_load.chart', {
    values: rails.value.map((rail) => `${rail.title} : ${rail.value}`).join(', '),
  }),
);
</script>

<template>
  <DashCard
    :title="t('dashboard.server_load.title')"
    :icon="msSpeed"
    :to="{ name: keys.route }"
    :link-label="t(keys.cta)"
    :loading="loading"
    data-test="card-server-load"
  >
    <ul v-if="tiny" class="load-figures" data-test="server-load-figures">
      <li
        v-for="figure in figures"
        :key="figure.key"
        :data-figure="figure.key"
        :title="figure.title"
      >
        <span class="load-figures__label">{{ figure.label }}</span>
        <span class="load-figures__value hb-figure">{{ figure.value }}</span>
      </li>
    </ul>
    <div v-else v-fit class="load" :class="{ 'load--row': oneRow }">
      <ul class="load-rails" data-test="server-load-rails">
        <li
          v-for="rail in rails"
          :key="rail.key"
          :title="rail.title"
          :data-rail="rail.key"
          data-test="server-load-rail"
        >
          <span class="load-rails__label">{{ rail.label }}</span>
          <span
            class="load-rails__track"
            v-bind="
              rail.percent === null
                ? {}
                : {
                    role: 'meter',
                    'aria-valuemin': 0,
                    'aria-valuemax': 100,
                    'aria-valuenow': Math.round(rail.percent),
                    'aria-valuetext': rail.value,
                  }
            "
            :aria-label="rail.title"
            ><span :class="`bg-${rail.color}`" :style="{ width: `${rail.percent ?? 0}%` }"
          /></span>
          <span class="load-rails__value num">{{ rail.value }}</span>
        </li>
      </ul>
      <div v-if="!oneRow" class="load__chart">
        <ServerLoadChart
          v-if="samples.length > 1"
          :samples="samples"
          :series="series"
          :playback="playOn"
          :playback-label="t('dashboard.server_load.playback_marks')"
          :playback-title="t('dashboard.server_load.playback_marks_title')"
          :name="chartName"
        />
        <p v-else class="text-body-small text-muted mb-0" data-test="server-load-collecting">
          {{ t('dashboard.server_load.collecting') }}
        </p>
      </div>
    </div>
  </DashCard>
</template>

<style scoped>
/* S sur mobile : libellé à gauche, valeur à droite, posés en bas de la case. */
.load-figures {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  justify-content: flex-end;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.load-figures li {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}
.load-figures__label {
  overflow: hidden;
  color: rgb(var(--v-theme-muted));
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.load-figures__value {
  flex: none;
  font-size: 17px;
}
.load {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 14px;
  min-height: 0;
}
/* Une rangée : les rails en bas de la case. */
.load--row {
  justify-content: flex-end;
}
.load-rails {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.load-rails li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
}
.load-rails__label {
  flex: none;
  width: 56px;
  overflow: hidden;
  color: rgb(var(--v-theme-muted));
  text-overflow: ellipsis;
  white-space: nowrap;
}
.load-rails__track {
  flex: 1 1 auto;
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: rgb(var(--v-theme-track));
}
.load-rails__track > span {
  display: block;
  height: 100%;
  border-radius: inherit;
}
.load-rails__value {
  flex: none;
  min-width: 64px;
  font-weight: 600;
  text-align: right;
  white-space: nowrap;
}
/* Base nulle : la place mesurée ne dépend pas de la hauteur des courbes. */
.load__chart {
  flex: 1 1 0;
  min-height: 90px;
}
</style>
