<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Paramètres, réservés aux admins (lot 13) : six groupes de sections, une
// route par section (`sections.ts`). Desktop : liste latérale groupée à
// gauche, la section à droite ; `/admin/settings` ouvre « Services ».
// Mobile : `/admin/settings` liste les sections, chacune s'ouvre en page
// (titre = section, bouton retour vers la liste).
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
import NotificationsSection from './NotificationsSection.vue';
import StalledSection from './StalledSection.vue';
import PlaybackAlertsSection from './PlaybackAlertsSection.vue';
import ServicesSection from './ServicesSection.vue';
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
  if (mdAndUp.value || section.value === null) return t('admin.page.subtitle');
  return t(settingsGroupLabelKey(section.value));
});
</script>

<template>
  <v-container style="max-width: 1200px">
    <PageHeader :title="title" :subtitle="subtitle" />

    <div class="settings-layout" :class="{ 'settings-layout--side': mdAndUp }">
      <!-- Desktop : navigation verticale groupée ; mobile : la liste est la page `/admin/settings`. -->
      <nav
        v-if="mdAndUp || section === null"
        :aria-label="t('admin.nav.aria_label')"
        class="settings-nav"
        :class="{ 'settings-nav--page': !mdAndUp }"
        data-test="settings-nav"
      >
        <template v-for="group in SETTINGS_TREE" :key="group.id">
          <div
            :id="`settings-group-${group.id}`"
            class="settings-nav__group"
            :data-test="`settings-group-${group.id}`"
          >
            {{ t(group.labelKey) }}
          </div>
          <v-list
            :density="mdAndUp ? 'compact' : 'default'"
            nav
            active-class="settings-nav__active"
            :aria-labelledby="`settings-group-${group.id}`"
            class="bg-transparent py-0"
          >
            <v-list-item
              v-for="item in group.sections"
              :key="item.id"
              :to="settingsLocation(item.id)"
              :title="t(item.labelKey)"
              :prepend-icon="mdAndUp ? undefined : item.icon"
              :append-icon="mdAndUp ? undefined : msChevronRight"
              :data-test="`tab-${item.id}`"
            />
          </v-list>
        </template>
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
          <NotificationsSection v-else-if="section === 'notifications'" />
          <BackupSection v-else-if="section === 'backup'" :settings="settings.data.value" />
          <AuditSection v-else-if="section === 'audit'" />
          <LogsSection v-else-if="section === 'logs'" />
        </template>
      </div>
    </div>
  </v-container>
</template>

<style scoped>
.settings-layout--side {
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}
.settings-nav {
  position: sticky;
  top: 24px;
}
.settings-nav--page {
  position: static;
  max-width: 640px;
  margin-inline: -10px;
}
.settings-nav__group {
  margin: 16px 0 4px;
  padding-inline: 8px;
  color: rgb(var(--v-theme-faint));
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.settings-nav__group:first-child {
  margin-top: 0;
}
.settings-nav--page .settings-nav__group {
  padding-inline: 18px;
}
.settings-nav--page .settings-nav__group:first-child {
  margin-top: 12px;
}
.settings-nav--page :deep(.v-list) {
  padding-inline: 10px;
}
.settings-nav :deep(.v-list-item) {
  color: rgb(var(--v-theme-muted));
}
.settings-nav--page :deep(.v-list-item) {
  min-height: 44px;
  border-radius: 9px;
  color: rgb(var(--v-theme-on-surface));
}
.settings-nav :deep(.settings-nav__active) {
  background: rgb(var(--v-theme-surface-alt));
  color: rgb(var(--v-theme-on-surface));
}
.settings-nav :deep(.settings-nav__active .v-list-item__overlay) {
  opacity: 0;
}
.settings-content {
  min-width: 0;
}
</style>
