<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Barre latérale PC (design/cinema/DESIGN.md §3) : 288 px, fond `sidebar`
// bordé à droite. De haut en bas : logo et version, puis la loupe de la
// recherche globale (Ctrl+K) et la cloche des notifications (ticket #330) ;
// entrées de navigation (`SidebarNavList`) ; en
// pied, le profil (avatar, nom et rôle), qui ouvre le menu du compte (Mon
// profil, À propos avec sa pastille de nouvelle version, repli en rail,
// déconnexion), puis les boutons ronds Paramètres (admins) et Thème.
// À propos reste accessible à tous les comptes (lien « Code source », AGPL).
// Repliable en rail (icônes seules, libellés en infobulle) : menu du compte ou
// touche `[`, choix mémorisé par navigateur. Entre 960 et 1279 px, la barre
// passe d'elle-même en rail sans toucher au choix enregistré ; le repli s'y
// inverse pour la session seulement.
import { APP_NAME } from '@hubarr/shared';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { applySidebarLayout, buildDrawerSections } from '../app/drawer';
import {
  isSidebarRailShortcut,
  sidebarRail,
  SIDEBAR_RAIL_SHORTCUT,
  toggleSidebarRail,
} from '../app/sidebar-rail';
import { useSessionStore } from '../app/stores/session';
import { useAppUpdateAvailable } from '../features/about/about-api';
import GlobalSearch from './GlobalSearch.vue';
import HubarrLogo from './HubarrLogo.vue';
import NotificationCenter from './NotificationCenter.vue';
import SidebarNavList from './SidebarNavList.vue';
import {
  msInfo,
  msLeftPanelClose,
  msLeftPanelOpen,
  msLogout,
  msPerson,
  msSettings,
} from './symbols';
import ThemeToggle from './ThemeToggle.vue';
import UserAvatar from './UserAvatar.vue';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ permanent: boolean }>();
const { t } = useI18n();
const session = useSessionStore();
const router = useRouter();
const { lgAndUp } = useDisplay();
async function logout(): Promise<void> {
  await session.logout().catch(() => undefined);
  await router.replace({ name: 'login' });
}

const updateAvailable = useAppUpdateAvailable();
const aboutLabel = computed(() =>
  updateAvailable.value
    ? `${t('about.title')} · ${t('about.update.available_short')}`
    : t('about.title'),
);

// Menu du compte (ticket #408) : ordre et masquages choisis dans le profil,
// appliqués après le masquage global et les droits.
const sections = computed(() =>
  applySidebarLayout(
    buildDrawerSections(session.services, { admin: session.isAdmin }),
    session.userPreferences.sidebar,
  ),
);

// Rail : barre permanente (grand écran) seulement. Sous `lg`, rail d'office ;
// le bouton et la touche `[` l'inversent sans l'enregistrer.
const autoRail = computed(() => !lgAndUp.value);
const autoExpanded = ref(false);
watch(autoRail, () => (autoExpanded.value = false));
const rail = computed(
  () => props.permanent && (autoRail.value ? !autoExpanded.value : sidebarRail.value),
);
function toggleRail(): void {
  if (autoRail.value) autoExpanded.value = !autoExpanded.value;
  else toggleSidebarRail();
}
const railToggleLabel = computed(() =>
  t(rail.value ? 'sidebar.footer.expand' : 'sidebar.footer.collapse'),
);
function onKeydown(event: KeyboardEvent): void {
  if (!props.permanent || !isSidebarRailShortcut(event)) return;
  event.preventDefault();
  toggleRail();
}
onMounted(() => {
  window.addEventListener('keydown', onKeydown);
});
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
});

const role = computed(() => (session.user ? t(`users.role.${session.user.role}`) : ''));
const accountLabel = computed(() =>
  session.user ? t('sidebar.footer.account', { name: session.user.displayName }) : '',
);
</script>

<template>
  <v-navigation-drawer
    v-model="open"
    :permanent="permanent"
    :temporary="!permanent"
    :rail="rail"
    rail-width="72"
    color="sidebar"
    width="288"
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
        <HubarrLogo :size="36" :with-name="false" />
        <span v-if="!rail" class="sidebar__name">
          <span class="sidebar__app">{{ APP_NAME }}</span>
          <span
            class="sidebar__version num text-muted"
            :title="session.version"
            data-test="drawer-version"
            >{{ session.version }}</span
          >
        </span>
      </router-link>
      <div v-if="session.user && props.permanent" class="sidebar__tools">
        <GlobalSearch sidebar />
        <NotificationCenter />
      </div>
    </div>

    <nav :aria-label="t('sidebar.aria_label')" class="sidebar__nav">
      <SidebarNavList :sections="sections" :rail="rail" />
    </nav>

    <template #append>
      <div class="sidebar__footer">
        <template v-if="session.user">
          <v-menu location="top start" :offset="8">
            <template #activator="{ props: menu }">
              <button
                v-bind="menu"
                type="button"
                class="sidebar__profile"
                :aria-label="accountLabel"
                :title="rail ? accountLabel : undefined"
                data-test="drawer-profile"
              >
                <v-badge
                  :model-value="updateAvailable"
                  dot
                  color="primary"
                  location="top end"
                  data-test="drawer-profile-update"
                >
                  <UserAvatar :user="session.user" :size="40" accent />
                </v-badge>
                <span v-if="!rail" class="sidebar__identity">
                  <span class="sidebar__user-name text-truncate">{{
                    session.user.displayName
                  }}</span>
                  <span class="sidebar__role text-muted text-truncate">{{ role }}</span>
                </span>
              </button>
            </template>
            <v-list class="sidebar__account" data-test="drawer-account-menu">
              <v-list-item
                :to="{ name: 'profile' }"
                :prepend-icon="msPerson"
                :title="t('profile.title')"
                data-test="drawer-profile-link"
              />
              <!-- Page À propos (aide, code source, licence). -->
              <v-list-item
                :to="{ name: 'about' }"
                :aria-label="aboutLabel"
                :title="t('about.title')"
                data-test="drawer-about"
              >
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
                <template v-if="updateAvailable" #subtitle>{{
                  t('about.update.available_short')
                }}</template>
              </v-list-item>
              <v-list-item
                v-if="props.permanent"
                :prepend-icon="rail ? msLeftPanelOpen : msLeftPanelClose"
                :title="railToggleLabel"
                :aria-expanded="!rail"
                data-test="drawer-rail-toggle"
                @click="toggleRail()"
              >
                <template #append>
                  <kbd class="sidebar__kbd">{{ SIDEBAR_RAIL_SHORTCUT }}</kbd>
                </template>
              </v-list-item>
              <v-divider class="my-1" />
              <v-list-item
                :prepend-icon="msLogout"
                :title="t('sidebar.footer.logout')"
                data-test="drawer-logout"
                @click="logout"
              />
            </v-list>
          </v-menu>
          <div class="sidebar__actions">
            <v-btn
              v-if="session.isAdmin"
              :to="{ name: 'settings' }"
              :icon="msSettings"
              variant="text"
              :aria-label="t('sidebar.footer.settings')"
              :title="t('sidebar.footer.settings')"
              data-test="drawer-settings"
            />
            <ThemeToggle />
          </div>
        </template>
        <span class="d-sr-only">{{ t('footer.version', { version: session.version }) }}</span>
      </div>
    </template>
  </v-navigation-drawer>
</template>

<style scoped>
.sidebar {
  border-inline-end: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.sidebar :deep(.v-navigation-drawer__content) {
  padding: 16px 12px 0;
}
.sidebar__brand {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 56px;
  padding-inline: 4px 0;
}
.sidebar__logo {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 10px;
  min-width: 0;
  border-radius: var(--hb-radius-nav-item);
}
/* Nom puis version sur deux lignes : une version longue (préversion) est tronquée. */
.sidebar__name {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.2;
}
.sidebar__app {
  font-family: var(--hb-font-heading);
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.3px;
}
.sidebar__version {
  overflow: hidden;
  font-size: var(--hb-text-micro);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sidebar__tools {
  display: flex;
  flex: none;
  align-items: center;
}
.sidebar__nav {
  padding-top: 8px;
}
.sidebar__footer {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 12px 0 16px;
  margin-inline: 12px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.sidebar__profile {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 10px;
  min-width: 0;
  min-height: var(--hb-touch-target);
  padding: 4px;
  border: 0;
  border-radius: var(--hb-radius-nav-item);
  background: transparent;
  color: rgb(var(--v-theme-on-surface));
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.sidebar__profile:hover {
  background: rgb(var(--v-theme-surface-alt));
}
.sidebar__profile:focus-visible {
  outline: var(--hb-focus-ring);
  outline-offset: var(--hb-focus-offset);
}
.sidebar__identity {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.25;
}
.sidebar__user-name {
  font-size: 14px;
  font-weight: 700;
}
.sidebar__role {
  font-size: 12px;
}
.sidebar__actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
}
.sidebar__account {
  min-width: 240px;
  padding: 6px;
  border-radius: var(--hb-radius-menu);
  box-shadow: var(--hb-shadow-floating);
}
.sidebar__account :deep(.v-list-item) {
  min-height: var(--hb-nav-item-height);
  border-radius: var(--hb-radius-nav-item);
}
.sidebar__kbd {
  padding: 1px 6px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 6px;
  color: rgb(var(--v-theme-muted));
  font: inherit;
  font-size: var(--hb-text-micro);
}
/* Rail : une colonne centrée (logo, recherche, notifications, compte, boutons). */
.sidebar--rail :deep(.v-navigation-drawer__content) {
  padding-inline: 8px;
}
.sidebar--rail .sidebar__brand {
  flex-direction: column;
  padding: 0;
}
.sidebar--rail .sidebar__logo {
  flex: 0 0 auto;
}
.sidebar--rail .sidebar__tools {
  flex-direction: column;
}
.sidebar--rail .sidebar__footer {
  flex-direction: column;
  margin-inline: 8px;
}
.sidebar--rail .sidebar__profile {
  flex: 0 0 auto;
  padding: 2px;
}
.sidebar--rail .sidebar__actions {
  flex-direction: column;
}
</style>
