<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Paramètres, réservés aux admins (design/cinema/DESIGN.md §4 Paramètres) :
// six groupes de sections, une route par section (`sections.ts`).
// PC (`PC-Parametres-*`) : en-tête, onglets soulignés des six groupes, puces
// des sections du groupe (absentes pour un groupe d'une seule section),
// contenu de 1000 px au plus ; `/admin/settings` ouvre « Services ».
// Mobile (`B2-Parametres-*`) : `/admin/settings` liste les sections en
// cartes groupées, chacune s'ouvre en page (titre = section, sous-titre =
// groupe, retour vers la liste), sans puces : la liste en tient lieu
// (décision du test du lot 13).
// « Rechercher un réglage » (lot 13C, `SettingsSearch`) : à droite du titre sur
// PC, en tête de la liste des sections sur mobile ; `?reglage=<ancre>` fait
// défiler jusqu'au réglage choisi, le met en évidence et lui donne le focus.
import { useQuery } from '@tanstack/vue-query';
import { computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import PageHeader from '../../components/ds/PageHeader.vue';
import { msChevronRight } from '../../components/symbols';
import BackupSection from './BackupSection.vue';
import DisplaySection from './DisplaySection.vue';
import LanguagesSection from './LanguagesSection.vue';
import AuditSection from '../audit/AuditSection.vue';
import LogsSection from '../logs/LogsSection.vue';
import CleanupSettingsSection from '../cleanup/CleanupSettingsSection.vue';
import OrphanSettingsSection from '../orphans/OrphanSettingsSection.vue';
import PlexLanguagesSection from '../plex-languages/PlexLanguagesSection.vue';
import MonitoringSettingsSection from '../monitoring/MonitoringSettingsSection.vue';
import GithubReleasesSection from '../github-releases/GithubReleasesSection.vue';
import NotificationsSection from './NotificationsSection.vue';
import StalledSection from './StalledSection.vue';
import PlaybackAlertsSection from './PlaybackAlertsSection.vue';
import ServicesSection from './ServicesSection.vue';
import SettingsSearch from './SettingsSearch.vue';
import TasksSection from './TasksSection.vue';
import UsersSection from '../users/UsersSection.vue';
import { useSessionStore } from '../../app/stores/session';
import { SETTINGS_KEY, fetchSettings, servicesFromSettings } from './settings-api';
import {
  SETTINGS_TREE,
  sectionFromHash,
  settingsGroupLabelKey,
  settingsLocation,
  settingsSection,
} from './sections';
import { SETTING_QUERY, revealSetting } from './settings-search';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { mdAndUp } = useDisplay();

const settings = useQuery({
  queryKey: SETTINGS_KEY,
  queryFn: ({ signal }) => fetchSettings(signal),
});

// Chaque modification met à jour le tiroir et les gardes sans recharger le bootstrap.
const session = useSessionStore();
watch(
  () => settings.data.value,
  (data) => {
    if (data !== undefined) session.setServices(servicesFromSettings(data));
  },
);

/** Section affichée ; `null` : liste des sections (mobile). */
const section = computed(() => route.meta.settingsSection ?? null);

// Ancienne adresse `#section-<id>` atteinte depuis la liste elle-même (même route :
// la garde `beforeEnter` ne repasse pas) ; desktop : pas de page « liste », la
// première section s'ouvre.
watch(
  [section, mdAndUp, () => route.hash],
  ([current, wide, hash]) => {
    if (current !== null) return;
    const legacy = sectionFromHash(hash);
    if (legacy !== null) void router.replace(settingsLocation(legacy));
    else if (wide) void router.replace(settingsLocation('services'));
  },
  { immediate: true },
);

const title = computed(() =>
  section.value !== null && !mdAndUp.value
    ? t(settingsSection(section.value).labelKey)
    : t('admin.page.title'),
);
const subtitle = computed(() => {
  if (mdAndUp.value) return t('admin.page.subtitle');
  if (section.value === null) return t('admin.page.subtitle_short');
  return t(settingsGroupLabelKey(section.value));
});

// Réglage choisi dans la recherche : montré une fois rendu, puis retiré de
// l'adresse (une nouvelle recherche du même réglage repasse ici).
watch(
  () => [section.value, route.query[SETTING_QUERY]] as const,
  async ([current, anchor]) => {
    if (current === null || typeof anchor !== 'string' || anchor === '') return;
    await revealSetting(anchor);
    if (route.query[SETTING_QUERY] !== anchor) return;
    const query = Object.fromEntries(
      Object.entries(route.query).filter(([key]) => key !== SETTING_QUERY),
    );
    void router.replace({ query, hash: route.hash });
  },
  { immediate: true },
);

/** Groupe de la section affichée (onglet actif sur PC). */
const activeGroup = computed(() => {
  const current = section.value;
  if (current === null) return null;
  return SETTINGS_TREE.find((group) => group.id === settingsSection(current).group) ?? null;
});
/** Onglets PC : chaque groupe mène à sa première section. */
const tabs = SETTINGS_TREE.flatMap((group) => {
  const first = group.sections[0];
  return first === undefined
    ? []
    : [{ ...group, first: first.id, single: group.sections.length === 1 }];
});
/** Puces des sections du groupe (PC) ; aucune sur mobile, la liste en tient lieu. */
const chips = computed(() => {
  if (section.value === null || !mdAndUp.value) return [];
  const sections = activeGroup.value?.sections ?? [];
  return sections.length > 1 ? sections : [];
});
</script>

<template>
  <div class="hb-page settings-page">
    <PageHeader :title="title" :subtitle="subtitle">
      <!-- « Rechercher un réglage » (lot 13C) : à droite du titre sur PC. -->
      <div v-if="mdAndUp" class="settings-page__search"><SettingsSearch /></div>
    </PageHeader>

    <!-- PC : onglets des six groupes ; un groupe d'une seule section porte le
         `data-test` de sa section (`tab-<id>`). -->
    <nav
      v-if="mdAndUp"
      class="settings-tabs"
      :aria-label="t('admin.nav.aria_label')"
      data-test="settings-nav"
    >
      <v-tabs :model-value="activeGroup?.id ?? null" show-arrows>
        <v-tab
          v-for="group in tabs"
          :key="group.id"
          :value="group.id"
          :to="settingsLocation(group.first)"
          :data-test="`settings-group-${group.id}`"
          ><span :data-test="group.single ? `tab-${group.first}` : undefined">{{
            t(group.labelKey)
          }}</span></v-tab
        >
      </v-tabs>
    </nav>

    <!-- Mobile : la liste des sections, en cartes groupées. -->
    <nav
      v-else-if="section === null"
      :aria-label="t('admin.nav.aria_label')"
      class="hb-nav-cards"
      data-test="settings-nav"
    >
      <SettingsSearch class="settings-page__search-mobile" />
      <section v-for="group in SETTINGS_TREE" :key="group.id" class="hb-nav-card__section">
        <h2
          :id="`settings-group-${group.id}`"
          class="hb-nav-card__title"
          :data-test="`settings-group-${group.id}`"
        >
          {{ t(group.labelKey) }}
        </h2>
        <ul class="hb-nav-card__card" :aria-labelledby="`settings-group-${group.id}`">
          <li v-for="item in group.sections" :key="item.id">
            <router-link
              :to="settingsLocation(item.id)"
              class="hb-nav-card__row"
              :data-test="`tab-${item.id}`"
            >
              <span class="hb-nav-card__icon"><v-icon :icon="item.icon" size="18" /></span>
              <span class="hb-nav-card__label">{{ t(item.labelKey) }}</span>
              <v-icon :icon="msChevronRight" size="18" class="hb-nav-card__chevron" />
            </router-link>
          </li>
        </ul>
      </section>
    </nav>

    <!-- PC : puces des sections du groupe. -->
    <nav
      v-if="chips.length > 0"
      class="settings-chips"
      :aria-label="activeGroup ? t(activeGroup.labelKey) : undefined"
      data-test="settings-chips"
    >
      <router-link
        v-for="item in chips"
        :key="item.id"
        :to="settingsLocation(item.id)"
        class="settings-chips__item"
        :class="{ 'settings-chips__item--active': item.id === section }"
        :aria-current="item.id === section ? 'page' : undefined"
        :data-test="`tab-${item.id}`"
        >{{ t(item.labelKey) }}</router-link
      >
    </nav>

    <div v-if="section !== null" class="settings-content">
      <v-progress-linear v-if="settings.isPending.value" indeterminate color="primary" />
      <v-alert v-else-if="settings.isError.value" type="error" variant="tonal">{{
        t('error.generic.message')
      }}</v-alert>
      <template v-else-if="settings.data.value">
        <ServicesSection v-if="section === 'services'" :settings="settings.data.value" />
        <UsersSection v-else-if="section === 'users'" />
        <DisplaySection v-else-if="section === 'display'" :settings="settings.data.value" />
        <LanguagesSection v-else-if="section === 'languages'" />
        <TasksSection v-else-if="section === 'tasks'" />
        <StalledSection v-else-if="section === 'stalled'" />
        <PlaybackAlertsSection v-else-if="section === 'playback-alerts'" />
        <CleanupSettingsSection v-else-if="section === 'cleanup'" />
        <OrphanSettingsSection v-else-if="section === 'orphans'" />
        <PlexLanguagesSection v-else-if="section === 'plex-languages'" />
        <MonitoringSettingsSection v-else-if="section === 'monitoring'" />
        <GithubReleasesSection v-else-if="section === 'github-releases'" />
        <NotificationsSection v-else-if="section === 'notifications'" />
        <BackupSection v-else-if="section === 'backup'" :settings="settings.data.value" />
        <AuditSection v-else-if="section === 'audit'" />
        <LogsSection v-else-if="section === 'logs'" />
      </template>
    </div>
  </div>
</template>

<style scoped>
/* Contenu de 1000 px au plus, centré (PC) ; marges de page communes (`.hb-page`). */
.settings-page {
  max-width: calc(1000px + 2 * var(--hb-page-margin));
  margin-inline: auto;
}
.settings-page__search {
  width: 320px;
}
.settings-page__search-mobile {
  margin-bottom: 4px;
}
.settings-tabs {
  margin-bottom: 16px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
/* Puces de 40 px en pilule, active `pill` ; la rangée défile si elle déborde. */
.settings-chips {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
  overflow-x: auto;
  scrollbar-width: none;
}
.settings-chips::-webkit-scrollbar {
  display: none;
}
.settings-chips__item {
  display: inline-flex;
  flex: none;
  align-items: center;
  height: 40px;
  padding: 0 16px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-pill);
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font-size: 0.8125rem;
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
}
.settings-chips__item:hover {
  background: rgb(var(--v-theme-surface-alt));
}
.settings-chips__item--active,
.settings-chips__item--active:hover {
  border-color: rgb(var(--v-theme-pill));
  background: rgb(var(--v-theme-pill));
  color: rgb(var(--v-theme-on-pill));
}
.settings-chips__item:focus-visible {
  outline: var(--hb-focus-ring);
  outline-offset: var(--hb-focus-offset);
}
.settings-content {
  min-width: 0;
}
</style>
