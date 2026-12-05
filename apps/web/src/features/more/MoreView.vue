<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Page « Plus » du mobile (design/refonte/DESIGN.md §3 et §4 bis,
// `captures/MobileMore.png`) : carte du compte (profil, notifications,
// déconnexion), recherche globale, puis les groupes Explorer
// (Découvrir, Demandes ; le Calendrier est dans la barre du bas), Pipeline (Téléchargements, Indexeurs,
// Sous-titres, Activité), Infrastructure (TrueNAS, Services pour les
// admins) et Application (Réglages, À propos, thème). À propos
// porte une pastille pour les admins quand une nouvelle version est publiée.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { buildDrawerSections, type DrawerServiceSection } from '../../app/drawer';
import { useSessionStore } from '../../app/stores/session';
import { useHubarrTheme } from '../../app/theme/controller';
import { useAppUpdateAvailable } from '../about/about-api';
import PageHeader from '../../components/ds/PageHeader.vue';
import GlobalSearch from '../../components/GlobalSearch.vue';
import NotificationCenter from '../../components/NotificationCenter.vue';
import SidebarNavList from '../../components/SidebarNavList.vue';
import {
  msChevronRight,
  msDarkMode,
  msInfo,
  msLightMode,
  msLogout,
  msSettings,
} from '../../components/symbols';
import UserAvatar from '../../components/UserAvatar.vue';

const { t } = useI18n();
const session = useSessionStore();
const router = useRouter();
const theme = useHubarrTheme();
const updateAvailable = useAppUpdateAvailable();

// Bibliothèques : dans la barre du bas (la section ne garde que
// Maintenance) ; Accueil et Calendrier aussi.
const sections = computed<DrawerServiceSection[]>(() =>
  buildDrawerSections(session.services, { admin: session.isAdmin })
    .map((section) => {
      if (section.titleKey === 'sidebar.section.library') {
        return {
          ...section,
          items: section.items.filter((item) => item.key === 'maintenance'),
        };
      }
      return section.titleKey === null
        ? {
            titleKey: 'sidebar.section.explore',
            items: section.items.filter(
              (item) => item.key !== 'sidebar.nav.home' && item.key !== 'calendar',
            ),
          }
        : section;
    })
    .filter((section) => section.items.length > 0),
);
async function logout(): Promise<void> {
  await session.logout().catch(() => undefined);
  await router.replace({ name: 'login' });
}
</script>

<template>
  <v-container class="more py-4" data-test="more-view">
    <PageHeader :title="t('sidebar.mobile.more')" />

    <section v-if="session.user" class="more__card more__user" data-test="more-user">
      <router-link
        :to="{ name: 'profile' }"
        class="more__profile text-decoration-none text-high-emphasis"
        data-test="drawer-profile"
      >
        <UserAvatar :user="session.user" :size="44" />
        <span class="more__identity">
          <span class="text-body-large font-weight-medium text-truncate">{{
            session.user.displayName
          }}</span>
          <span class="text-body-small text-muted">{{ t(`users.role.${session.user.role}`) }}</span>
        </span>
      </router-link>
      <NotificationCenter />
      <v-btn
        :icon="msLogout"
        variant="text"
        :aria-label="t('topbar.profile.logout')"
        :title="t('topbar.profile.logout')"
        data-test="drawer-logout"
        @click="logout"
      />
    </section>

    <div v-if="session.user" class="more__search">
      <GlobalSearch sidebar />
    </div>

    <SidebarNavList :sections="sections" class="more__nav" />

    <h2 class="more__section">{{ t('sidebar.section.app') }}</h2>
    <v-list nav density="compact" class="more__app" data-test="drawer-footer">
      <v-list-item
        v-if="session.isAdmin"
        :to="{ name: 'settings' }"
        :prepend-icon="msSettings"
        :title="t('sidebar.footer.settings')"
        :append-icon="msChevronRight"
        data-test="drawer-settings"
      />
      <v-list-item
        :to="{ name: 'about' }"
        :title="t('about.title')"
        :append-icon="msChevronRight"
        data-test="drawer-about"
      >
        <!-- Slot plutôt que la prop : `subtitle` n'accepte pas `undefined`, et `false` s'affiche (#265). -->
        <template v-if="updateAvailable" #subtitle>{{
          t('about.update.available_short')
        }}</template>
        <template #prepend>
          <v-badge
            :model-value="updateAvailable"
            dot
            color="primary"
            data-test="drawer-about-update"
          >
            <v-icon :icon="msInfo" />
          </v-badge>
        </template>
      </v-list-item>
      <v-list-item
        :prepend-icon="theme.dark.value ? msLightMode : msDarkMode"
        :title="theme.dark.value ? t('topbar.theme.label_light') : t('topbar.theme.label_dark')"
        data-test="theme-toggle"
        @click="theme.toggle()"
      />
    </v-list>
    <p class="text-body-small text-faint mono mt-2" data-test="drawer-version">
      {{ t('footer.version', { version: session.version }) }}
    </p>
  </v-container>
</template>

<style scoped>
.more {
  max-width: 640px;
}
.more__card {
  padding: 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-card);
  background: rgb(var(--v-theme-surface));
}
.more__user {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 12px;
}
.more__profile {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.more__identity {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.more__search {
  margin-bottom: 12px;
}
.more__search :deep(.sidebar-search) {
  height: 44px;
}
.more__nav,
.more__app {
  margin-inline: -10px;
}
.more__app {
  padding-inline: 10px;
  background: transparent;
}
.more__nav :deep(.sidebar__item) {
  min-height: 44px;
}
.more__app :deep(.v-list-item) {
  min-height: 44px;
  border-radius: 9px;
}
.more__section {
  margin: 16px 0 4px;
  color: rgb(var(--v-theme-faint));
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
</style>
