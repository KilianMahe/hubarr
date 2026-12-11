<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte « Préférences d'affichage » du profil : mode d'ouverture des
// bibliothèques Radarr et Sonarr, mode et filtre de la liste des torrents, tri
// de la page Téléchargements, cadence de rafraîchissement (lot 25), entrées du
// dock mobile (lot 4B) et, sur PC, du menu (ticket #408), enregistrées par leur
// propre fenêtre.
// Préférences du compte, appliquées à chaque ouverture de la page ; seules les
// lignes des services configurés sont proposées (le rafraîchissement l'est
// toujours).
import {
  DOWNLOAD_SORTS,
  LIBRARY_VIEW_MODES,
  REFRESH_RATES,
  TORRENT_CLIENTS,
  TORRENT_FILTERS,
  TORRENT_VIEWS,
  USENET_CLIENTS,
  userPreferencesSchema,
  type UserPreferences,
} from '@hubarr/shared';
import { useMutation } from '@tanstack/vue-query';
import { computed, reactive, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { api } from '../../app/api/client';
import { isConfigured } from '../../app/services';
import { useNotifyStore } from '../../app/stores/notify';
import { useSessionStore } from '../../app/stores/session';
import DockSetting from './DockSetting.vue';
import SidebarSetting from './SidebarSetting.vue';
import SettingRow from '../../components/ds/SettingRow.vue';
import SettingsCard from '../../components/ds/SettingsCard.vue';
import { msTune } from '../../components/symbols';

const { t } = useI18n();
const session = useSessionStore();
const notify = useNotifyStore();
// Le menu PC (barre latérale) n'existe qu'à partir de la largeur tablette.
const { smAndDown } = useDisplay();

const form = reactive<UserPreferences>({ ...session.userPreferences });
watch(
  () => session.userPreferences,
  (next) => Object.assign(form, next),
);

const radarr = computed(() => isConfigured(session.services, 'radarr'));
const sonarr = computed(() => isConfigured(session.services, 'sonarr'));
const torrents = computed(() =>
  TORRENT_CLIENTS.some((client) => isConfigured(session.services, client)),
);
// Page Téléchargements : un client torrent ou Usenet.
const downloads = computed(
  () => torrents.value || USENET_CLIENTS.some((client) => isConfigured(session.services, client)),
);

const libraryItems = (section: 'films' | 'series') => [
  { value: 'auto', title: t('profile.preferences.view_auto') },
  ...LIBRARY_VIEW_MODES.map((mode) => ({
    value: mode,
    title: t(`media.${section}.view.${mode}`),
  })),
];
const torrentViewItems = computed(() =>
  TORRENT_VIEWS.map((mode) => ({ value: mode, title: t(`qbittorrent.view.${mode}`) })),
);
const torrentFilterItems = computed(() =>
  TORRENT_FILTERS.map((filter) => ({ value: filter, title: t(`qbittorrent.filters.${filter}`) })),
);

const downloadSortItems = computed(() =>
  DOWNLOAD_SORTS.map((value) => ({ value, title: t(`downloads.unified.sorts.${value}`) })),
);

const refreshRateItems = computed(() =>
  REFRESH_RATES.map((value) => ({
    value,
    title: t(`profile.preferences.refresh_rates.${value}`),
  })),
);

const save = useMutation({
  // Le dock et le menu s'enregistrent par leur fenêtre : la valeur du compte est
  // renvoyée telle quelle.
  mutationFn: () =>
    api.post(
      '/api/profil/preferences',
      { ...form, dock: session.userPreferences.dock, sidebar: session.userPreferences.sidebar },
      userPreferencesSchema,
    ),
  onSuccess: (next) => {
    session.setUserPreferences(next);
    notify.success('flash.profile.preferences_updated');
  },
  onError: () => {
    notify.error('error.generic.message');
  },
});
</script>

<template>
  <SettingsCard
    :title="t('profile.preferences.section')"
    :icon="msTune"
    :description="t('profile.preferences.hint')"
    data-test="profile-preferences"
  >
    <div class="hb-setting-row">
      <DockSetting class="flex-grow-1" />
    </div>
    <div v-if="!smAndDown" class="hb-setting-row">
      <SidebarSetting class="flex-grow-1" />
    </div>
    <v-form @submit.prevent="save.mutate()">
      <SettingRow
        v-if="radarr"
        v-slot="{ labelId, helpId }"
        :title="t('profile.preferences.movies_view')"
      >
        <v-select
          v-model="form.moviesView"
          :items="libraryItems('films')"
          :aria-labelledby="labelId"
          :aria-describedby="helpId"
          hide-details
          data-test="pref-movies-view"
        />
      </SettingRow>
      <SettingRow
        v-if="sonarr"
        v-slot="{ labelId, helpId }"
        :title="t('profile.preferences.series_view')"
      >
        <v-select
          v-model="form.seriesView"
          :items="libraryItems('series')"
          :aria-labelledby="labelId"
          :aria-describedby="helpId"
          hide-details
          data-test="pref-series-view"
        />
      </SettingRow>
      <SettingRow
        v-if="torrents"
        v-slot="{ labelId, helpId }"
        :title="t('profile.preferences.torrents_view')"
      >
        <v-select
          v-model="form.torrentsView"
          :items="torrentViewItems"
          :aria-labelledby="labelId"
          :aria-describedby="helpId"
          hide-details
          data-test="pref-torrents-view"
        />
      </SettingRow>
      <SettingRow
        v-if="torrents"
        v-slot="{ labelId, helpId }"
        :title="t('profile.preferences.torrents_filter')"
        :help="
          form.torrentsFilter === 'stalled' ? t('profile.preferences.stalled_hint') : undefined
        "
      >
        <v-select
          v-model="form.torrentsFilter"
          :items="torrentFilterItems"
          :aria-labelledby="labelId"
          :aria-describedby="helpId"
          hide-details
          data-test="pref-torrents-filter"
        />
      </SettingRow>
      <SettingRow
        v-if="downloads"
        v-slot="{ labelId, helpId }"
        :title="t('profile.preferences.downloads_sort')"
      >
        <v-select
          v-model="form.downloadsSort"
          :items="downloadSortItems"
          :aria-labelledby="labelId"
          :aria-describedby="helpId"
          hide-details
          data-test="pref-downloads-sort"
        />
      </SettingRow>
      <SettingRow
        v-slot="{ labelId, helpId }"
        :title="t('profile.preferences.refresh_rate')"
        :help="t(`profile.preferences.refresh_rate_hints.${form.refreshRate}`)"
      >
        <v-select
          v-model="form.refreshRate"
          :items="refreshRateItems"
          :aria-labelledby="labelId"
          :aria-describedby="helpId"
          hide-details
          data-test="pref-refresh-rate"
        />
      </SettingRow>
      <div class="hb-settings-card__footer">
        <v-btn
          type="submit"
          color="primary"
          variant="flat"
          :loading="save.isPending.value"
          data-test="profile-preferences-save"
          >{{ t('common.action.save') }}</v-btn
        >
      </div>
    </v-form>
  </SettingsCard>
</template>
