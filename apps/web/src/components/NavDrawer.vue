<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Barre latérale (design/refonte/DESIGN.md §3) : permanente sur grand écran,
// tiroir temporaire sur mobile. De haut en bas : logo, version et
// notifications ; recherche globale ; Accueil, Découvrir, Calendrier,
// Demandes ; BIBLIOTHÈQUE (Films, Séries : une ligne par instance) ; PIPELINE
// (Téléchargements, Indexeurs, Sous-titres, Activité) ; carte Services ;
// compte, réglages et déconnexion ; liens Aide et Code source, bascule de thème.
// Repliable en rail sur grand écran (icônes seules, libellés en infobulle) :
// bouton du pied ou touche `[`, choix mémorisé par navigateur.
import { APP_NAME } from '@hubarr/shared';
import { computed, onBeforeUnmount, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { buildDrawerSections } from '../app/drawer';
import { DOCS_HREF, docsHref, SIDEBAR_LINKS } from '../app/navigation';
import {
  isSidebarRailShortcut,
  sidebarRail,
  SIDEBAR_RAIL_SHORTCUT,
  toggleSidebarRail,
} from '../app/sidebar-rail';
import { useSessionStore } from '../app/stores/session';
import GlobalSearch from './GlobalSearch.vue';
import HealthCard from './HealthCard.vue';
import HubarrLogo from './HubarrLogo.vue';
import NotificationCenter from './NotificationCenter.vue';
import SidebarNavList from './SidebarNavList.vue';
import { msLeftPanelClose, msLeftPanelOpen, msLogout, msSettings } from './symbols';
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

const sections = computed(() => buildDrawerSections(session.services, { admin: session.isAdmin }));

// Le lien d'aide suit la langue de l'interface.
const links = computed(() =>
  SIDEBAR_LINKS.map((item) =>
    item.href === DOCS_HREF ? { ...item, href: docsHref(locale.value) } : item,
  ),
);

// Rail : barre permanente (grand écran) seulement.
const rail = computed(() => props.permanent && sidebarRail.value);
const railToggleLabel = computed(() =>
  t(rail.value ? 'sidebar.footer.expand' : 'sidebar.footer.collapse'),
);
function onKeydown(event: KeyboardEvent): void {
  if (!props.permanent || !isSidebarRailShortcut(event)) return;
  event.preventDefault();
  toggleSidebarRail();
}
onMounted(() => {
  window.addEventListener('keydown', onKeydown);
});
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
});
</script>

<template>
  <v-navigation-drawer
    v-model="open"
    :permanent="permanent"
    :temporary="!permanent"
    :rail="rail"
    rail-width="64"
    color="sidebar"
    width="240"
    class="sidebar"
    :class="{ 'sidebar--rail': rail }"
    data-test="nav-drawer"
  >
    <div class="sidebar__brand">
      <router-link
        :to="{ name: 'home' }"
        :aria-label="t('topbar.brand.home')"
        class="sidebar__logo text-decoration-none text-high-emphasis"
      >
        <HubarrLogo :size="28" :with-name="false" />
        <span v-if="!rail" class="sidebar__name">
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
      <GlobalSearch sidebar :rail="rail" />
    </div>

    <nav :aria-label="t('sidebar.aria_label')">
      <SidebarNavList :sections="sections" :rail="rail" />
    </nav>

    <template #append>
      <div class="sidebar__footer">
        <HealthCard v-if="session.user" :compact="rail" />
        <div v-if="session.user" class="sidebar__user">
          <router-link
            :to="{ name: 'profile' }"
            class="sidebar__profile text-decoration-none text-high-emphasis"
            data-test="drawer-profile"
          >
            <UserAvatar :user="session.user" :size="32" />
            <span v-if="!rail" class="sidebar__identity">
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
            <template v-for="item in links" :key="item.labelKey">
              <v-btn
                v-if="rail"
                :href="item.href"
                target="_blank"
                rel="noopener"
                :icon="item.icon"
                size="small"
                variant="text"
                :aria-label="t(item.labelKey)"
                :title="t(item.labelKey)"
                :data-test="`drawer-footer-${item.labelKey}`"
              />
              <a
                v-else
                :href="item.href"
                target="_blank"
                rel="noopener"
                class="sidebar__link"
                :data-test="`drawer-footer-${item.labelKey}`"
                >{{ t(item.labelKey) }}</a
              >
            </template>
          </nav>
          <span v-if="props.permanent" class="sidebar__toggles">
            <ThemeToggle size="small" />
            <v-btn
              :icon="rail ? msLeftPanelOpen : msLeftPanelClose"
              size="small"
              variant="text"
              :aria-label="railToggleLabel"
              :aria-expanded="!rail"
              :title="`${railToggleLabel} (${SIDEBAR_RAIL_SHORTCUT})`"
              data-test="drawer-rail-toggle"
              @click="toggleSidebarRail()"
            />
          </span>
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
.sidebar__toggles {
  display: flex;
  align-items: center;
}
/* Rail : une colonne centrée (logo, notifications, recherche, compte, liens). */
.sidebar--rail .sidebar__brand {
  flex-direction: column;
  padding: 12px 0 4px;
}
.sidebar--rail .sidebar__logo {
  flex: 0 0 auto;
}
.sidebar--rail .sidebar__search {
  display: flex;
  justify-content: center;
  padding-inline: 0;
}
.sidebar--rail .sidebar__footer {
  align-items: center;
  padding-inline: 8px;
}
.sidebar--rail .sidebar__user,
.sidebar--rail .sidebar__links,
.sidebar--rail .sidebar__links nav,
.sidebar--rail .sidebar__toggles {
  flex-direction: column;
  gap: 2px;
  padding: 0;
}
.sidebar--rail .sidebar__profile {
  flex: 0 0 auto;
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
