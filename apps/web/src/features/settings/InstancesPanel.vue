<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Radarr, Sonarr ou Lidarr dans la section « Services externes » : instances
// (`admin/_instance_rows.html.twig`) en tableau sur grand écran, en liste sur
// mobile, avec défaut, activation, test, édition et suppression. Désactiver ou supprimer la dernière instance active demande
// confirmation (le service disparaît du menu).
import {
  SERVICE_SETTINGS,
  instanceColor,
  type InstanceListResponse,
  type InstanceTestResponse,
  type InstanceType,
  type ServiceInstance,
} from '@hubarr/shared';
import { msAdd } from '../../components/symbols';
import { useMutation, useQueryClient } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { useOptimisticToggle } from '../../app/optimistic-toggle';
import { useNotifyStore } from '../../app/stores/notify';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import InstanceDialog from './InstanceDialog.vue';
import InstanceRowActions from './InstanceRowActions.vue';
import { serviceSettingsEntry } from '../../app/service-admin';
import { instanceActions, storeInstances } from './settings-api';
import ServiceLogo from './ServiceLogo.vue';
import ServiceStatusChip from './ServiceStatusChip.vue';
import { useHubarrTheme } from '../../app/theme/controller';
import type { HealthState } from './service-status';

const props = defineProps<{
  type: InstanceType;
  instances: ServiceInstance[];
  /** État de santé par slug d'instance. */
  health: Record<string, HealthState>;
  /** Temps de réponse par slug d'instance (ms). */
  latency?: Record<string, number | null> | undefined;
}>();

const { t } = useI18n();
const notify = useNotifyStore();
const queryClient = useQueryClient();
const { mdAndUp } = useDisplay();
const theme = useHubarrTheme();
/** Rang parmi les instances actives (celui des autres écrans), sinon parmi toutes. */
function enabledIndex(row: ServiceInstance): number {
  const enabled = props.instances.filter((item) => item.enabled);
  const index = enabled.findIndex((item) => item.id === row.id);
  return index >= 0 ? index : props.instances.indexOf(row);
}
const colorOf = (row: ServiceInstance) =>
  instanceColor(props.type, enabledIndex(row), theme.dark.value, row.color);
/** État du service : injoignable si une instance active l'est, en ligne si toutes répondent. */
const aggregate = computed((): HealthState => {
  const states = props.instances
    .filter((row) => row.enabled)
    .map((row) => props.health[row.slug] ?? 'checking');
  if (states.includes('down')) return 'down';
  if (states.length > 0 && states.every((state) => state === 'up')) return 'up';
  return states.includes('checking') ? 'checking' : 'unknown';
});
const label = computed(() => SERVICE_SETTINGS[props.type].label);
/** Pages d'administration de l'instance (Lidarr : qualité, métadonnées, dossiers, lot 35b). */
function settingsTo(row: ServiceInstance) {
  if (!row.enabled) return undefined;
  return serviceSettingsEntry(props.type, row.slug);
}
const enabledCount = computed(() => props.instances.filter((row) => row.enabled).length);

const dialogOpen = ref(false);
const editing = ref<ServiceInstance | null>(null);
const results = ref<Record<number, InstanceTestResponse>>({});
// La confirmation ferme le dialogue avant d'émettre `confirm` : l'action reste
// donc rangée jusqu'à la prochaine demande.
const confirmOpen = ref(false);
const pending = ref<{ message: string; run: () => void }>({ message: '', run: () => undefined });
function ask(message: string, run: () => void): void {
  pending.value = { message, run };
  confirmOpen.value = true;
}

function received(list: InstanceListResponse, flash?: string): void {
  storeInstances(queryClient, list);
  if (flash !== undefined) notify.success(flash);
}

const action = useMutation({
  // `flash` sert à onSuccess : la fonction de mutation ne lit que `run`.
  mutationFn: (vars: { run: () => Promise<InstanceListResponse>; flash: string }) => vars.run(),
  onSuccess: (list, { flash }) => {
    received(list, flash);
  },
  onError: () => {
    notify.error('error.generic.message');
  },
});

const test = useMutation({
  mutationFn: (row: ServiceInstance) => instanceActions.test(row.id),
  onSuccess: (result, row) => (results.value = { ...results.value, [row.id]: result }),
  onError: () => {
    notify.error('error.generic.message');
  },
});

function openDialog(row: ServiceInstance | null): void {
  editing.value = row;
  dialogOpen.value = true;
}

const menuToggle = useOptimisticToggle<number>();
function setMenu(row: ServiceInstance, visible: boolean): void {
  menuToggle.run(row.id, visible, () =>
    action.mutateAsync({
      run: () => instanceActions.menu(row.id, visible),
      flash: 'admin.flash.saved',
    }),
  );
}

function setDefault(row: ServiceInstance): void {
  action.mutate({
    run: () => instanceActions.setDefault(row.id),
    flash: 'admin.instances.flash.default_set',
  });
}

function isLastEnabled(row: ServiceInstance): boolean {
  return row.enabled && enabledCount.value === 1;
}

function toggle(row: ServiceInstance): void {
  const run = () => {
    action.mutate({
      run: () => instanceActions.toggle(row.id),
      flash: row.enabled ? 'admin.instances.flash.disabled' : 'admin.instances.flash.enabled',
    });
  };
  if (isLastEnabled(row))
    ask(t('admin.instances.action.disable_last_confirm', { service: label.value }), run);
  else run();
}

function remove(row: ServiceInstance): void {
  const message = isLastEnabled(row)
    ? t('admin.instances.action.delete_last_confirm', { name: row.name, service: label.value })
    : t('admin.instances.action.delete_confirm', { name: row.name });
  ask(message, () => {
    action.mutate({
      run: () => instanceActions.remove(row.id),
      flash: 'admin.instances.flash.deleted',
    });
  });
}
</script>

<template>
  <v-expansion-panel
    :value="type"
    :data-service-card="type"
    :data-setting="`service-${type}`"
    elevation="0"
  >
    <v-expansion-panel-title>
      <div class="d-flex align-center ga-3 flex-grow-1 min-w-0">
        <ServiceLogo :service="type" :size="mdAndUp ? 38 : 40" />
        <div class="min-w-0 flex-grow-1">
          <div class="inst-panel__name">{{ label }}</div>
          <div class="inst-panel__subtitle text-truncate">
            {{
              instances.length > 0
                ? t('admin.services.instances_count', { count: instances.length })
                : t(`admin.services.subtitle.${type}`)
            }}
          </div>
        </div>
        <ServiceStatusChip
          :saved="instances.length > 0"
          :disabled="enabledCount === 0"
          probe
          :health="aggregate"
        />
      </div>
    </v-expansion-panel-title>

    <v-expansion-panel-text>
      <!-- Grand écran : une ligne par instance (design/cinema/DESIGN.md §4
           Paramètres, `PC-Parametres-Services`) : point de couleur, nom,
           « Défaut », URL, état, « Dans le menu », activation, Tester, Modifier. -->
      <div v-if="instances.length > 0 && mdAndUp" class="inst-rows">
        <div
          v-for="row in instances"
          :key="row.id"
          class="inst-row"
          :class="{ 'inst-row--off': !row.enabled }"
          :data-instance-row="row.id"
        >
          <span class="inst-row__mark" :style="{ background: colorOf(row) }" aria-hidden="true" />
          <div class="inst-row__text">
            <div class="d-flex align-center ga-2">
              <span class="inst-row__name">{{ row.name }}</span>
              <span v-if="row.isDefault" class="inst-row__badge">{{
                t('admin.instances.badge.default')
              }}</span>
            </div>
            <div class="inst-row__url text-truncate" :title="row.url">{{ row.url }}</div>
          </div>
          <span
            v-if="results[row.id]"
            class="inst-row__result"
            :class="results[row.id]?.ok ? 'text-success' : 'text-error'"
            data-test="instance-test-result"
            >{{
              t(`admin.test.category.${results[row.id]?.category}`, {
                http: results[row.id]?.http ?? '',
              })
            }}</span
          >
          <ServiceStatusChip
            v-else
            saved
            :disabled="!row.enabled"
            probe
            :health="health[row.slug] ?? 'checking'"
            :latency="latency?.[row.slug]"
          />
          <v-checkbox
            :model-value="menuToggle.value(row.id, row.inMenu !== false)"
            :label="t('admin.instances.in_menu')"
            :title="t('admin.services.sidebar_toggle_title')"
            density="compact"
            hide-details
            class="inst-row__menu flex-grow-0"
            data-test="instance-in-menu"
            @update:model-value="(value: boolean | null) => setMenu(row, value === true)"
          />
          <v-switch
            :model-value="row.enabled"
            color="primary"
            density="compact"
            hide-details
            class="flex-grow-0"
            :aria-label="t('admin.instances.col.enabled')"
            data-test="instance-enabled"
            @click.prevent="toggle(row)"
          />
          <InstanceRowActions
            :row="row"
            :testing="test.isPending.value && test.variables.value?.id === row.id"
            :settings-to="settingsTo(row)"
            labelled
            @test="test.mutate(row)"
            @set-default="setDefault(row)"
            @edit="openDialog(row)"
            @remove="remove(row)"
          />
        </div>
      </div>
      <!-- Mobile (`B2-Parametres-Services`) : point, nom, « Défaut », état, URL,
           puis « Dans le menu » et Modifier ; le reste dans le menu de l'instance. -->
      <div v-else-if="instances.length > 0" class="inst-cards">
        <div
          v-for="row in instances"
          :key="row.id"
          class="inst-card"
          :class="{ 'inst-row--off': !row.enabled }"
          :data-instance-row="row.id"
        >
          <div class="inst-card__head">
            <span
              class="inst-card__mark"
              :style="{ background: colorOf(row) }"
              aria-hidden="true"
            />
            <span class="inst-row__name text-truncate">{{ row.name }}</span>
            <span v-if="row.isDefault" class="inst-row__badge">{{
              t('admin.instances.badge.default')
            }}</span>
            <span v-if="!row.enabled" class="inst-row__badge inst-row__badge--neutral">{{
              t('admin.services.state.disabled')
            }}</span>
            <v-spacer />
            <ServiceStatusChip
              v-if="row.enabled"
              saved
              :disabled="false"
              probe
              :health="health[row.slug] ?? 'checking'"
              :latency="latency?.[row.slug]"
            />
          </div>
          <div class="inst-row__url text-truncate" :title="row.url">{{ row.url }}</div>
          <div
            v-if="results[row.id]"
            class="text-body-small mt-1"
            :class="results[row.id]?.ok ? 'text-success' : 'text-error'"
            data-test="instance-test-result"
          >
            {{
              t(`admin.test.category.${results[row.id]?.category}`, {
                http: results[row.id]?.http ?? '',
              })
            }}
          </div>
          <div class="inst-card__actions">
            <v-switch
              :model-value="menuToggle.value(row.id, row.inMenu !== false)"
              :label="t('admin.instances.in_menu')"
              hide-details
              class="flex-grow-0"
              data-test="instance-in-menu"
              @update:model-value="(value) => setMenu(row, value === true)"
            />
            <v-spacer />
            <InstanceRowActions
              :row="row"
              :testing="test.isPending.value && test.variables.value?.id === row.id"
              :settings-to="settingsTo(row)"
              show-toggle
              @test="test.mutate(row)"
              @set-default="setDefault(row)"
              @toggle="toggle(row)"
              @edit="openDialog(row)"
              @remove="remove(row)"
            />
          </div>
        </div>
      </div>
      <p v-else class="text-body-medium text-muted mb-2">
        {{ t('admin.instances.empty.subtitle', { service: label }) }}
      </p>

      <div class="d-flex flex-wrap align-center ga-2 mt-2">
        <v-btn
          :prepend-icon="msAdd"
          variant="outlined"
          class="inst-add"
          data-test="instance-add"
          @click="openDialog(null)"
        >
          {{ t('admin.instances.add', { service: label }).replace(/^\+\s*/, '') }}
        </v-btn>
      </div>
    </v-expansion-panel-text>

    <InstanceDialog
      v-model="dialogOpen"
      :type="type"
      :instance="editing"
      :default-color="
        instanceColor(
          type,
          editing === null ? enabledCount : enabledIndex(editing),
          theme.dark.value,
        )
      "
      @saved="
        (list) =>
          received(
            list,
            editing === null ? 'admin.instances.flash.created' : 'admin.instances.flash.updated',
          )
      "
    />
    <ConfirmDialog
      v-model="confirmOpen"
      :message="pending.message"
      danger
      @confirm="pending.run()"
    />
  </v-expansion-panel>
</template>

<style scoped>
/* Interligne explicite : celui du titre d'un volet (1) colle les deux lignes et coupe le bas des lettres. */
.inst-panel__name {
  font-size: 15px;
  font-weight: 700;
  line-height: 1.35;
}
.inst-panel__subtitle {
  margin-top: 2px;
  color: rgb(var(--v-theme-muted));
  font-size: 12px;
  line-height: 1.4;
}
.inst-rows {
  margin: 0 -20px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.inst-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 20px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.inst-row--off {
  opacity: 0.6;
}
.inst-row__mark {
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: 50%;
}
.inst-row__text {
  flex: 1 1 auto;
  min-width: 0;
}
.inst-row__name {
  font-weight: 700;
}
/* Badge « Défaut » : pilule `info`. */
.inst-row__badge {
  display: inline-flex;
  flex: none;
  align-items: center;
  height: 22px;
  padding: 0 9px;
  border-radius: var(--hb-radius-badge);
  background: rgb(var(--v-theme-info-soft));
  color: rgb(var(--v-theme-info));
  font-size: 11px;
  font-weight: 700;
}
.inst-row__badge--neutral {
  background: rgb(var(--v-theme-neutral-soft));
  color: rgb(var(--v-theme-muted));
}
.inst-row__url {
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
.inst-row__menu :deep(.v-label) {
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  opacity: 1;
}
/* Mobile : une carte par instance, séparées par `line`. */
.inst-cards {
  margin: 0 -16px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.inst-card {
  padding: 12px 16px 4px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.inst-card__head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.inst-card__mark {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.inst-card__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 8px;
}
.inst-card__actions :deep(.v-label) {
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  opacity: 1;
}
.inst-row__result {
  flex: none;
  font-size: 0.8125rem;
}
.inst-add {
  border-style: dashed;
  color: rgb(var(--v-theme-link));
}
</style>
