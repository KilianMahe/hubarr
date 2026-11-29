<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Barre latérale (design/refonte/DESIGN.md §3) : permanente sur grand écran,
// tiroir temporaire sur mobile. De haut en bas : logo, version et
// notifications ; recherche globale ; Accueil, Découvrir, Calendrier,
// Demandes ; BIBLIOTHÈQUE (Films, Séries : une ligne par instance) ; PIPELINE
// (Téléchargements, Indexeurs, Sous-titres, Activité) ; carte Services ;
// compte, réglages et déconnexion ; liens Aide et Code source, bascule de thème.
import { APP_NAME } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { buildDrawerSections } from '../app/drawer';
import { DOCS_HREF, docsHref, SIDEBAR_LINKS } from '../app/navigation';
import { useSessionStore } from '../app/stores/session';
import GlobalSearch from './GlobalSearch.vue';
import HealthCard from './HealthCard.vue';
import HubarrLogo from './HubarrLogo.vue';
import NotificationCenter from './NotificationCenter.vue';
import SidebarNavList from './SidebarNavList.vue';
import { msLogout, msSettings } from './symbols';
import ThemeToggle from './ThemeToggle.vue';
import UserAvatar from './UserAvatar.vue';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ permanent: boolean }>();
const { t, locale } = useI18n();
const session = useSessionStore();
const router = useRouter();
async function logout(): Promise<void> {
  await session.logout().catch(() => undefined);
  await router.replace({ name: 'login' });
}

const sections = computed(() => buildDrawerSections(session.services));

// Le lien d'aide suit la langue de l'interface.
const links = computed(() =>
  SIDEBAR_LINKS.map((item) =>
    item.href === DOCS_HREF ? { ...item, href: docsHref(locale.value) } : item,
  ),
);
</script>

<template>
  <v-navigation-drawer
    v-model="open"
    :permanent="permanent"
    :temporary="!permanent"
    color="sidebar"
    width="240"
    class="sidebar"
    data-test="nav-drawer"
  >
    <div class="sidebar__brand">
      <router-link
        :to="{ name: 'home' }"
        :aria-label="t('topbar.brand.home')"
        class="sidebar__logo text-decoration-none text-high-emphasis"
      >
        <HubarrLogo :size="28" :with-name="false" />
        <span class="sidebar__name">
          <span class="text-title-medium font-weight-bold">{{ APP_NAME }}</span>
          <span
            class="sidebar__version mono text-faint"
            :title="session.version"
            data-test="drawer-version"
            >{{ session.version }}</span
          >
        </span>
      </router-link>
      <NotificationCenter v-if="session.user && props.permanent" class="ms-auto" />
    </div>
    <!-- Notifications, recherche et thème : barre du haut sur mobile (étape 3b). -->
    <div v-if="session.user && props.permanent" class="sidebar__search">
      <GlobalSearch sidebar />
    </div>

    <nav :aria-label="t('sidebar.aria_label')">
      <SidebarNavList :sections="sections" />
    </nav>

    <template #append>
      <div class="sidebar__footer">
        <HealthCard v-if="session.user" />
        <div v-if="session.user" class="sidebar__user">
          <router-link
            :to="{ name: 'profile' }"
            class="sidebar__profile text-decoration-none text-high-emphasis"
            data-test="drawer-profile"
          >
            <UserAvatar :user="session.user" :size="32" />
            <span class="sidebar__identity">
              <span class="text-body-medium text-truncate">{{ session.user.displayName }}</span>
              <span class="text-label-small text-muted text-truncate">{{
                t(`users.role.${session.user.role}`)
              }}</span>
            </span>
          </router-link>
          <v-btn
            v-if="session.isAdmin"
            :to="{ name: 'settings' }"
            :icon="msSettings"
            size="small"
            variant="text"
            :aria-label="t('sidebar.footer.settings')"
            :title="t('sidebar.footer.settings')"
            data-test="drawer-settings"
          />
          <v-btn
            :icon="msLogout"
            size="small"
            variant="text"
            :aria-label="t('topbar.profile.logout')"
            :title="t('topbar.profile.logout')"
            data-test="drawer-logout"
            @click="logout"
          />
        </div>
        <div class="sidebar__links">
          <nav :aria-label="t('sidebar.footer.aria_label')" data-test="drawer-footer">
            <a
              v-for="item in links"
              :key="item.labelKey"
              :href="item.href"
              target="_blank"
              rel="noopener"
              class="sidebar__link"
              :data-test="`drawer-footer-${item.labelKey}`"
              >{{ t(item.labelKey) }}</a
            >
          </nav>
          <ThemeToggle v-if="props.permanent" size="small" />
        </div>
        <span class="d-sr-only">{{ t('footer.version', { version: session.version }) }}</span>
      </div>
    </template>
  </v-navigation-drawer>
</template>

<style scoped>
.sidebar__brand {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 56px;
  padding: 12px 12px 4px 16px;
}
.sidebar__logo {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
/* Nom puis version sur deux lignes : une version longue (préversion) est tronquée. */
.sidebar__name {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.2;
}
.sidebar__version {
  overflow: hidden;
  font-size: 0.6875rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sidebar__search {
  padding: 8px 12px 4px;
}
.sidebar__footer {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 12px 12px;
}
.sidebar__user {
  display: flex;
  align-items: center;
  gap: 2px;
}
.sidebar__profile {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 4px;
  border-radius: 9px;
}
.sidebar__profile:hover {
  background: rgb(var(--v-theme-surface-alt));
}
.sidebar__identity {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.25;
}
.sidebar__links {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-inline-start: 4px;
}
.sidebar__links nav {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.sidebar__link {
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
  text-decoration: none;
}
.sidebar__link:hover,
.sidebar__link:focus-visible {
  color: rgb(var(--v-theme-on-surface));
  text-decoration: underline;
}
</style>
