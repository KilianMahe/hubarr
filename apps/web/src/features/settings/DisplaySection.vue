<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Section « Affichage » (design/cinema/DESIGN.md §4 Paramètres) :
// - PC (`PC-Parametres-Affichage`) : cartes Général, Date et heure, Données
//   en direct en lignes de réglage (segmenté pour les choix courts, liste pour
//   les longues, interrupteur pour oui/non), Menu latéral (puces à bascule par
//   famille et aperçu du menu), Disposition par défaut de l'accueil,
//   Réinitialisation ;
// - mobile (`B2-Parametres-Affichage`, `B2-Parametres-Menu`) : carte
//   Préférences en champs à libellé, Sections du menu (une ligne par service,
//   « Dans le dock » en pied), disposition et réinitialisation.
// Le thème (Clair, Sombre, Auto) est propre au navigateur (`useHubarrTheme`).
// Le reste s'enregistre tout seul (lot 13B) : chaque changement part, après
// une courte pause qui regroupe les changements rapprochés, en envoi partiel
// (seuls les réglages modifiés) ; en cas d'échec, les valeurs enregistrées
// reviennent.
import {
  DISPLAY_OPTIONS,
  DISPLAY_OPTION_KEYS,
  SERVICE_SETTINGS,
  dashboardSectionLabelKey,
  defaultDisplayValues,
  displayOptionLabelKey,
  formatDate,
  formatTime,
  settingsResponseSchema,
  type DashboardSection,
  type DisplayOptionKey,
  type DisplayOptionSpec,
  type FlatServiceId,
  type ServiceId,
  type SettingsResponse,
  type SettingsSaveRequest,
  type ThemeMode,
} from '@hubarr/shared';
import { useMutation, useQueryClient } from '@tanstack/vue-query';
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { api } from '../../app/api/client';
import { moveItem, useSortable } from '../../app/sortable';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import { useHubarrTheme } from '../../app/theme/controller';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import type { SegmentedOption } from '../../components/ds/types';
import SettingRow from '../../components/ds/SettingRow.vue';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import ToggleChips from '../../components/ds/ToggleChips.vue';
import {
  msArrowDownward,
  msArrowUpward,
  msCheck,
  msChevronRight,
  msDashboard,
  msDragIndicator,
  msMenu,
  msRestartAlt,
  msSchedule,
  msSync,
  msTune,
} from '../../components/symbols';
import DockSetting from '../profile/DockSetting.vue';
import {
  DISPLAY_CARDS,
  MENU_ENTRY_KEY,
  REFRESH_SERVICE,
  SIDEBAR_GROUPS,
  SIDEBAR_IDS,
  menuPreview,
  type DisplayRow,
} from './display-section';
import { SETTINGS_KEY, saveSettings, servicesFromSettings } from './settings-api';

const props = defineProps<{ settings: SettingsResponse }>();
const { t } = useI18n();
const { mdAndUp } = useDisplay();
const notify = useNotifyStore();
const session = useSessionStore();
const queryClient = useQueryClient();
const theme = useHubarrTheme();

const shownKeys = DISPLAY_OPTION_KEYS.filter((key) => !('hidden' in DISPLAY_OPTIONS[key]));
const values = reactive<Record<DisplayOptionKey, string>>(defaultDisplayValues());
const sidebar = reactive<Record<string, boolean>>({});
const layout = ref<{ key: DashboardSection; visible: boolean }[]>([]);
const confirmReset = ref(false);

/** Pause qui regroupe les changements rapprochés (liste, glisser-déposer). */
const SAVE_DELAY_MS = 400;
let timer: ReturnType<typeof setTimeout> | undefined;
let inFlight = false;

function reset(settings: SettingsResponse): void {
  Object.assign(values, settings.display);
  Object.assign(sidebar, settings.sidebar);
  layout.value = settings.dashboard.map((row) => ({ ...row }));
}
// Réglages reçus (chargement, enregistrement) : repris tels quels, sauf si un
// changement attend encore son envoi (il serait écrasé).
watch(
  () => props.settings,
  (next) => {
    if (timer === undefined && !inFlight) reset(next);
  },
  { immediate: true },
);

// --- Préférences -----------------------------------------------------------

/** Service configuré (rafraîchissement d'un client, sections du menu). */
function configured(id: string): boolean {
  if (id === 'calendar') return true;
  if (id === 'radarr' || id === 'sonarr' || id === 'lidarr')
    return props.settings.instances[id].some((row) => row.enabled);
  return props.settings.services[id as FlatServiceId].configured;
}

/** Lignes affichées : un rafraîchissement seulement pour un client configuré. */
function rowsOf(rows: readonly DisplayRow[]): readonly DisplayRow[] {
  return rows.filter((row) => {
    const service = REFRESH_SERVICE[row.key];
    return service === undefined || configured(service);
  });
}

function itemsOf(key: DisplayOptionKey): { value: string; title: string }[] {
  const spec = DISPLAY_OPTIONS[key];
  if (!('options' in spec)) return [];
  return (spec.options as readonly string[]).map((value) => ({
    value,
    title: t(displayOptionLabelKey(key, value)),
  }));
}

/** Segments : libellés courts (« 2 s », « Off », « 200 », « 24 h »). */
function segmentsOf(key: DisplayOptionKey): SegmentedOption<string>[] {
  const spec = DISPLAY_OPTIONS[key];
  if (!('options' in spec)) return [];
  return (spec.options as readonly string[]).map((value) => ({
    value,
    label: shortLabel(key, value),
    dataTest: `${key}-${value}`,
  }));
}
function shortLabel(key: DisplayOptionKey, value: string): string {
  if (key === 'display_time_format') return t(`admin.display.time_format.short.${value}`);
  if (key === 'display_page_size') return value;
  return value === '0'
    ? t('admin.display.refresh_short.off')
    : t('admin.display.refresh_short.seconds', { seconds: Number(value) });
}

function helpOf(key: DisplayOptionKey): string | undefined {
  if (key === 'display_date_format' || key === 'display_time_format') return preview(key);
  if (key === 'display_timezone') return t('admin.display.timezone.help');
  const spec: DisplayOptionSpec = DISPLAY_OPTIONS[key];
  return spec.helpKey === undefined ? undefined : t(spec.helpKey);
}

/** « Aperçu : 21/04/2026 », « Aperçu : 14:30 » selon le brouillon. */
function preview(key: 'display_date_format' | 'display_time_format'): string {
  const prefs = {
    dateFormat: values.display_date_format,
    timeFormat: values.display_time_format,
    timezone:
      values.display_timezone === '' ? props.settings.systemTimezone : values.display_timezone,
  };
  const now = new Date();
  const sample = key === 'display_date_format' ? formatDate(now, prefs) : formatTime(now, prefs);
  return t('admin.display.preview', { value: sample ?? '' });
}

const timezoneItems = computed(() => [
  {
    value: '',
    title: t('admin.display.timezone.system', { timezone: props.settings.systemTimezone }),
  },
  ...props.settings.timezones.map((zone) => ({ value: zone, title: zone })),
]);

const themeOptions = computed<SegmentedOption<ThemeMode>[]>(() => [
  { value: 'light', label: t('admin.display.theme.options.light'), dataTest: 'theme-light' },
  { value: 'dark', label: t('admin.display.theme.options.dark'), dataTest: 'theme-dark' },
  { value: 'auto', label: t('admin.display.theme.options.auto'), dataTest: 'theme-auto' },
]);
const themeItems = computed(() =>
  themeOptions.value.map((option) => ({ value: option.value, title: option.label ?? '' })),
);

// --- Menu latéral ----------------------------------------------------------

const sidebarLabel = (id: string) =>
  id === 'calendar' ? t('admin.internal.calendar.label') : SERVICE_SETTINGS[id as ServiceId].label;
const visibleCount = computed(() => SIDEBAR_IDS.filter((id) => sidebar[id] !== false).length);

/** Puces cochées d'une famille (lecture et écriture du brouillon). */
function checkedOf(ids: readonly string[]): string[] {
  return ids.filter((id) => sidebar[id] !== false);
}
function setChecked(ids: readonly string[], checked: string[]): void {
  for (const id of ids) sidebar[id] = checked.includes(id);
}
const chipsOf = (ids: readonly string[]) =>
  ids.map((id) => ({ value: id, label: sidebarLabel(id), dataTest: `sidebar-toggle-${id}` }));

function setAll(visible: boolean): void {
  for (const id of SIDEBAR_IDS) sidebar[id] = visible;
}

const preview_ = computed(() => menuPreview(servicesFromSettings(props.settings), sidebar));
const entryLabel = (entry: { labelKey: string; label?: string | undefined }) =>
  entry.label ?? t(entry.labelKey);

/** Mobile : une ligne par service, titre = entrée de menu, sous-titre = service. */
const menuRows = computed(() =>
  SIDEBAR_IDS.map((id) => ({
    id,
    title: t(MENU_ENTRY_KEY[id as keyof typeof MENU_ENTRY_KEY]),
    service: sidebarLabel(id),
    active: configured(id),
  })),
);

// --- Disposition de l'accueil ----------------------------------------------

function move(index: number, delta: number): void {
  const target = index + delta;
  if (target < 0 || target >= layout.value.length) return;
  layout.value = moveItem(layout.value, index, target);
}
// Glisser-déposer par la poignée de la ligne (souris ou doigt).
const layoutList = ref<HTMLElement | null>(null);
const sortable = useSortable(layout, layoutList);

// --- Enregistrement immédiat -----------------------------------------------

/** État affiché à côté du titre : rien, envoi en cours, enregistré. */
const saveState = ref<'idle' | 'saving' | 'saved'>('idle');

/** Réglages enregistrés : cache de la page, préférences du shell. */
function received(next: SettingsResponse): void {
  queryClient.setQueryData(SETTINGS_KEY, next);
  session.setPreferences({
    ...next.display,
    display_timezone:
      next.display.display_timezone === '' ? next.systemTimezone : next.display.display_timezone,
  });
}

/** Réglages qui diffèrent de ceux enregistrés ; `undefined` si aucun. */
function patchOf(saved: SettingsResponse): SettingsSaveRequest | undefined {
  const patch: SettingsSaveRequest = {};
  const display = Object.fromEntries(
    shownKeys.filter((key) => values[key] !== saved.display[key]).map((key) => [key, values[key]]),
  );
  if (Object.keys(display).length > 0) patch.display = display;
  const changed = SIDEBAR_IDS.filter(
    (id) => (sidebar[id] !== false) !== (saved.sidebar[id] !== false),
  );
  if (changed.length > 0)
    patch.sidebar = Object.fromEntries(changed.map((id) => [id, sidebar[id] !== false]));
  const sameLayout =
    layout.value.length === saved.dashboard.length &&
    layout.value.every(
      (row, index) =>
        row.key === saved.dashboard[index]?.key && row.visible === saved.dashboard[index].visible,
    );
  if (!sameLayout)
    patch.dashboard = {
      order: layout.value.map((row) => row.key),
      hidden: layout.value.filter((row) => !row.visible).map((row) => row.key),
    };
  return Object.keys(patch).length > 0 ? patch : undefined;
}

/**
 * Envoie les réglages modifiés, un envoi à la fois : un changement fait
 * pendant un envoi attend sa fin (nouvelle pause), puis part à son tour.
 */
async function flush(): Promise<void> {
  clearTimeout(timer);
  timer = undefined;
  if (inFlight) {
    schedule();
    return;
  }
  const patch = patchOf(props.settings);
  if (patch === undefined) return;
  inFlight = true;
  saveState.value = 'saving';
  try {
    received(await saveSettings(patch));
    saveState.value = 'saved';
  } catch {
    // Valeurs enregistrées restaurées, changement en attente abandonné.
    clearTimeout(timer);
    timer = undefined;
    reset(props.settings);
    saveState.value = 'idle';
    notify.error('error.generic.message');
  } finally {
    inFlight = false;
  }
}

function schedule(): void {
  clearTimeout(timer);
  timer = setTimeout(() => void flush(), SAVE_DELAY_MS);
}

watch(
  [values, sidebar, layout],
  () => {
    if (patchOf(props.settings) !== undefined) schedule();
  },
  { deep: true },
);
// Page quittée pendant la pause : le changement part quand même.
onBeforeUnmount(() => {
  if (timer !== undefined) void flush();
});

const resetDisplay = useMutation({
  mutationFn: () =>
    api.post('/api/admin/settings/reset-display', undefined, settingsResponseSchema),
  onSuccess: (next) => {
    received(next);
    notify.success('admin.flash.display_reset_full');
  },
  onError: () => {
    notify.error('error.generic.message');
  },
});
</script>

<template>
  <section id="section-display" data-section="display" class="display-section">
    <div class="display-section__head">
      <div v-if="mdAndUp">
        <h2 class="display-section__title">{{ t('admin.display.title') }}</h2>
        <p class="display-section__description">{{ t('admin.display.description') }}</p>
      </div>
      <p v-else class="display-section__description">{{ t('admin.display.autosave') }}</p>
      <!-- État de l'enregistrement immédiat, annoncé sans prendre le focus. -->
      <span class="display-section__status" role="status" data-test="display-save-state">
        <template v-if="saveState === 'saving'">{{ t('admin.display.saving') }}</template>
        <template v-else-if="saveState === 'saved'">
          <v-icon :icon="msCheck" size="16" />{{ t('admin.display.saved') }}
        </template>
      </span>
    </div>

    <div class="display-section__cards">
      <!-- PC : une carte par famille de préférences, en lignes de réglage. -->
      <template v-if="mdAndUp">
        <SettingsCard
          v-for="card in DISPLAY_CARDS"
          :key="card.id"
          :title="t(`admin.display.cards.${card.id}`)"
          :icon="card.id === 'general' ? msTune : card.id === 'datetime' ? msSchedule : msSync"
          :data-display-card="card.id"
        >
          <template v-for="row in rowsOf(card.rows)" :key="row.key">
            <SettingRow
              :title="t(DISPLAY_OPTIONS[row.key].labelKey)"
              :help="helpOf(row.key)"
              :inline="row.control === 'switch'"
              :data-display-option="row.key"
              :data-setting="row.key"
            >
              <template #default="{ labelId, helpId }">
                <v-switch
                  v-if="row.control === 'switch'"
                  :model-value="values[row.key] === '1'"
                  :aria-labelledby="labelId"
                  :aria-describedby="helpId"
                  hide-details
                  @update:model-value="(on) => (values[row.key] = on ? '1' : '0')"
                />
                <SegmentedControl
                  v-else-if="row.control === 'segmented'"
                  v-model="values[row.key]"
                  :options="segmentsOf(row.key)"
                  :aria-label="t(DISPLAY_OPTIONS[row.key].labelKey)"
                  block
                />
                <v-autocomplete
                  v-else-if="row.control === 'timezone'"
                  v-model="values[row.key]"
                  :items="timezoneItems"
                  :aria-labelledby="labelId"
                  density="compact"
                  hide-details
                />
                <v-select
                  v-else
                  v-model="values[row.key]"
                  :items="itemsOf(row.key)"
                  :aria-labelledby="labelId"
                  density="compact"
                  hide-details
                />
              </template>
            </SettingRow>
            <!-- Thème, propre au navigateur : après la page d'accueil. -->
            <SettingRow
              v-if="row.key === 'display_home_page'"
              :title="t('admin.display.theme.label')"
              :help="t('admin.display.theme.help')"
              data-display-option="theme"
              data-setting="theme"
            >
              <SegmentedControl
                :model-value="theme.mode.value"
                :options="themeOptions"
                :aria-label="t('admin.display.theme.label')"
                block
                @update:model-value="theme.setMode"
              />
            </SettingRow>
          </template>
        </SettingsCard>
      </template>

      <!-- Mobile : préférences en champs à libellé. -->
      <SettingsCard
        v-else
        :title="t('admin.display.preferences.title')"
        :description="t('admin.display.preferences.subtitle')"
        data-display-card="preferences"
      >
        <div class="display-section__fields">
          <template v-for="card in DISPLAY_CARDS" :key="card.id">
            <template v-for="row in rowsOf(card.rows)" :key="row.key">
              <div :data-display-option="row.key" :data-setting="row.key">
                <v-switch
                  v-if="row.control === 'switch'"
                  :model-value="values[row.key] === '1'"
                  :label="t(DISPLAY_OPTIONS[row.key].labelKey)"
                  :hint="helpOf(row.key)"
                  persistent-hint
                  @update:model-value="(on) => (values[row.key] = on ? '1' : '0')"
                />
                <v-autocomplete
                  v-else-if="row.control === 'timezone'"
                  v-model="values[row.key]"
                  :items="timezoneItems"
                  :label="t(DISPLAY_OPTIONS[row.key].labelKey)"
                  :hint="helpOf(row.key)"
                  persistent-hint
                />
                <v-select
                  v-else
                  v-model="values[row.key]"
                  :items="itemsOf(row.key)"
                  :label="t(DISPLAY_OPTIONS[row.key].labelKey)"
                  :hint="row.control === 'segmented' ? undefined : helpOf(row.key)"
                  :persistent-hint="row.control !== 'segmented'"
                  :hide-details="row.control === 'segmented'"
                />
              </div>
              <v-select
                v-if="row.key === 'display_home_page'"
                :model-value="theme.mode.value"
                :items="themeItems"
                :label="t('admin.display.theme.label')"
                :hint="t('admin.display.theme.help')"
                persistent-hint
                data-display-option="theme"
                data-setting="theme"
                @update:model-value="theme.setMode"
              />
            </template>
          </template>
        </div>
      </SettingsCard>

      <!-- Menu latéral. -->
      <SettingsCard
        v-if="mdAndUp"
        :title="t('admin.display.sidebar.title')"
        :icon="msMenu"
        data-display-card="sidebar"
        data-setting="sidebar"
      >
        <template #actions>
          <span class="display-section__count num" data-test="sidebar-count">{{
            t('admin.display.sidebar.count', { visible: visibleCount, total: SIDEBAR_IDS.length })
          }}</span>
          <v-btn
            variant="outlined"
            size="small"
            data-test="sidebar-hide-all"
            @click="setAll(false)"
          >
            {{ t('admin.display.sidebar.hide_all') }}
          </v-btn>
          <v-btn variant="outlined" size="small" data-test="sidebar-show-all" @click="setAll(true)">
            {{ t('admin.display.sidebar.show_all') }}
          </v-btn>
        </template>
        <div class="display-menu">
          <div class="display-menu__groups">
            <div v-for="group in SIDEBAR_GROUPS" :key="group.labelKey" class="display-menu__group">
              <h4 class="hb-micro-label">{{ t(group.labelKey) }}</h4>
              <ToggleChips
                :model-value="checkedOf(group.ids)"
                :options="chipsOf(group.ids)"
                :label="t(group.labelKey)"
                @update:model-value="(checked) => setChecked(group.ids, checked)"
              />
            </div>
          </div>
          <aside class="display-menu__preview" data-test="menu-preview">
            <div class="display-menu__preview-title">
              {{ t('admin.display.sidebar.preview_title') }}
            </div>
            <div class="display-menu__preview-help">
              {{ t('admin.display.sidebar.preview_help') }}
            </div>
            <template v-for="section in preview_" :key="section.key">
              <div class="hb-micro-label display-menu__preview-section">
                {{
                  t(section.titleKey ?? 'admin.display.sidebar.preview_head', {
                    count: section.entries.length,
                  })
                }}
              </div>
              <ul class="display-menu__preview-list">
                <li
                  v-for="entry in section.entries"
                  :key="entry.key"
                  :class="{ 'display-menu__preview-entry--hidden': entry.hidden }"
                  :data-preview-entry="entry.key"
                  :data-hidden="entry.hidden || undefined"
                >
                  <v-icon :icon="msChevronRight" size="14" />
                  <span>{{ entryLabel(entry) }}</span>
                  <span v-if="entry.hidden" class="d-sr-only">{{
                    t('admin.display.sidebar.preview_hidden')
                  }}</span>
                </li>
              </ul>
            </template>
          </aside>
        </div>
        <!-- Dock du compte (mobile), réglable aussi depuis le PC. -->
        <div class="display-menu-rows__dock" data-setting="dock">
          <DockSetting />
        </div>
      </SettingsCard>

      <!-- Mobile : une ligne par service, puis les entrées du dock. -->
      <SettingsCard
        v-else
        :title="t('admin.display.sidebar.mobile_title')"
        :description="t('admin.display.sidebar.mobile_description')"
        data-display-card="sidebar"
        data-setting="sidebar"
      >
        <div class="display-menu-rows">
          <SettingRow
            v-for="row in menuRows"
            :key="row.id"
            :title="row.title"
            :help="
              row.active
                ? row.service
                : t('admin.display.sidebar.inactive', { service: row.service })
            "
            inline
            :class="{ 'display-menu-rows__row--off': !row.active }"
          >
            <template #default="{ labelId, helpId }">
              <v-switch
                :model-value="row.active && sidebar[row.id] !== false"
                :disabled="!row.active"
                :aria-labelledby="labelId"
                :aria-describedby="helpId"
                hide-details
                :data-sidebar-toggle="row.id"
                @update:model-value="(on) => (sidebar[row.id] = on === true)"
              />
            </template>
          </SettingRow>
        </div>
        <div class="display-menu-rows__dock" data-setting="dock">
          <DockSetting />
        </div>
      </SettingsCard>

      <!-- Disposition par défaut de l'accueil. -->
      <SettingsCard
        :title="t('admin.display.dashboard_layout.title')"
        :icon="mdAndUp ? msDashboard : undefined"
        :description="t('admin.display.dashboard_layout.description')"
        data-display-card="layout"
        data-setting="dashboard-layout"
      >
        <ul ref="layoutList" class="display-layout" data-test="dashboard-layout">
          <li
            v-for="(row, index) in layout"
            :key="row.key"
            class="display-layout__row"
            :class="{ 'display-layout__row--dragging': sortable.dragging.value === index }"
            :data-dashboard-row="row.key"
            data-sortable-item
          >
            <v-icon
              :icon="msDragIndicator"
              class="display-layout__handle"
              :aria-label="t('admin.display.dashboard_layout.drag')"
              data-test="layout-drag"
              v-on="sortable.handle(index)"
            />
            <v-checkbox-btn
              v-model="row.visible"
              :aria-label="t(dashboardSectionLabelKey(row.key))"
              class="flex-grow-0"
            />
            <span class="display-layout__label" :class="{ 'text-muted': !row.visible }">{{
              t(dashboardSectionLabelKey(row.key))
            }}</span>
            <v-btn
              :icon="msArrowUpward"
              :aria-label="t('admin.display.dashboard_layout.move_up')"
              :disabled="index === 0"
              variant="text"
              size="small"
              data-test="move-up"
              @click="move(index, -1)"
            />
            <v-btn
              :icon="msArrowDownward"
              :aria-label="t('admin.display.dashboard_layout.move_down')"
              :disabled="index === layout.length - 1"
              variant="text"
              size="small"
              @click="move(index, 1)"
            />
          </li>
        </ul>
        <p class="display-section__hint">{{ t('admin.display.dashboard_layout.reset_hint') }}</p>
      </SettingsCard>
    </div>

    <SettingsCard
      :title="t('admin.backup.reset.title')"
      :icon="mdAndUp ? msRestartAlt : undefined"
      :description="t('admin.backup.reset.subtitle')"
      danger
      class="mt-4"
      data-setting="display-reset"
    >
      <div class="pb-3">
        <v-btn
          color="error"
          variant="outlined"
          :loading="resetDisplay.isPending.value"
          data-test="display-reset"
          @click="confirmReset = true"
        >
          {{ t('admin.backup.reset.cta') }}
        </v-btn>
      </div>
    </SettingsCard>
    <ConfirmDialog
      v-model="confirmReset"
      :message="t('admin.backup.reset.confirm')"
      danger
      @confirm="resetDisplay.mutate()"
    />
  </section>
</template>

<style scoped>
.display-section__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}
.display-section__status {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  min-height: 20px;
  color: rgb(var(--v-theme-muted));
  font-size: 13px;
}
.display-section__title {
  margin: 0;
  font-family: var(--hb-font-heading);
  font-size: 24px;
  font-weight: 700;
}
.display-section__description {
  margin: 4px 0 0;
  color: rgb(var(--v-theme-muted));
  font-size: 13px;
}
.display-section__cards {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.display-section__fields {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 8px 0 12px;
}
.display-section__count {
  color: rgb(var(--v-theme-muted));
  font-size: 13px;
}
.display-section__hint {
  margin: 8px 0 12px;
  color: rgb(var(--v-theme-muted));
  font-size: 12px;
}

/* Menu latéral : familles à gauche, aperçu de 230 px à droite. */
.display-menu {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 230px;
  gap: 24px;
  padding: 8px 0 16px;
}
.display-menu__group + .display-menu__group {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.display-menu__group .hb-micro-label {
  margin-bottom: 8px;
}
.display-menu__preview {
  align-self: start;
  padding: 14px 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 18px;
  background: rgb(var(--v-theme-background));
}
.display-menu__preview-title {
  font-family: var(--hb-font-heading);
  font-size: 15px;
  font-weight: 700;
}
.display-menu__preview-help {
  margin-bottom: 4px;
  color: rgb(var(--v-theme-muted));
  font-size: 12px;
}
.display-menu__preview-section {
  margin-top: 12px;
  padding-inline: 8px;
}
.display-menu__preview-list {
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
}
.display-menu__preview-list > li {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  padding-inline: 8px;
  font-size: 13px;
  font-weight: 600;
}
.display-menu__preview-list > li > .v-icon {
  color: rgb(var(--v-theme-muted));
}
.display-menu__preview-entry--hidden {
  opacity: 0.35;
  text-decoration: line-through;
}

/* Mobile : lignes de 56 px, service non activé à .55. */
.display-menu-rows :deep(.hb-setting-row) {
  min-height: 56px;
  padding-block: 8px;
}
.display-menu-rows__row--off {
  opacity: 0.55;
}
.display-menu-rows__dock {
  padding: 12px 0;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

/* Disposition : lignes de 52 px, poignée, case, Monter / Descendre. */
.display-layout {
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}
.display-layout__row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 52px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.display-layout__row--dragging {
  background: rgb(var(--v-theme-surface-active));
  cursor: grabbing;
}
.display-layout__handle {
  color: rgb(var(--v-theme-muted));
  cursor: grab;
  /* Le doigt déplace la ligne au lieu de faire défiler la page. */
  touch-action: none;
}
.display-layout__label {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 14px;
  font-weight: 600;
}
</style>
