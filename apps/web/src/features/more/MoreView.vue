<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Page « Plus » du mobile (design/cinema/DESIGN.md §3,
// `captures/B2-Menu-Complet-*.png`, `B2-Menu-Minimal-*.png`) : en-tête et
// boutons ronds (notifications, recherche), carte du profil (Paramètres pour
// les admins, déconnexion), puis les sections en cartes (`app/more.ts`) :
// Explorer, Bibliothèques, Pipeline, Infrastructure, dans l'ordre et avec les
// masquages du menu du compte (#557) ; « Personnaliser » ouvre la fenêtre du
// menu (la même que dans le profil). Pour les admins, une note
// compte les services non activés et mène à Paramètres › Services. En pied :
// carte Application (À propos, ouverte à tous, avec sa pastille de nouvelle
// version ; thème), puis la version.
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { buildMoreSections, hiddenServiceCount } from '../../app/more';
import { useSessionStore } from '../../app/stores/session';
import { useHubarrTheme } from '../../app/theme/controller';
import { useAppUpdateAvailable } from '../about/about-api';
import SidebarLayoutDialog from '../profile/SidebarLayoutDialog.vue';
import { settingsLocation } from '../settings/sections';
import PageHeader from '../../components/ds/PageHeader.vue';
import GlobalSearch from '../../components/GlobalSearch.vue';
import NavCardList from '../../components/NavCardList.vue';
import NotificationCenter from '../../components/NotificationCenter.vue';
import {
  msChevronRight,
  msDarkMode,
  msEdit,
  msInfo,
  msLightMode,
  msLogout,
  msSettings,
  msTune,
} from '../../components/symbols';
import UserAvatar from '../../components/UserAvatar.vue';

const { t } = useI18n();
const session = useSessionStore();
const router = useRouter();
const theme = useHubarrTheme();
const updateAvailable = useAppUpdateAvailable();

const sections = computed(() =>
  buildMoreSections(session.services, {
    admin: session.isAdmin,
    layout: session.userPreferences.sidebar,
  }),
);
const customizing = ref(false);
const hidden = computed(() => (session.isAdmin ? hiddenServiceCount(session.services) : 0));
const aboutLabel = computed(() =>
  updateAvailable.value ? `${t('about.title')} · ${t('about.update.available_short')}` : undefined,
);

async function logout(): Promise<void> {
  await session.logout().catch(() => undefined);
  await router.replace({ name: 'login' });
}
</script>

<template>
  <div class="more" data-test="more-view">
    <PageHeader :title="t('sidebar.mobile.more')">
      <template v-if="session.user">
        <NotificationCenter class="more__round" />
        <GlobalSearch class="more__round" />
      </template>
    </PageHeader>

    <section v-if="session.user" class="more__profile" data-test="more-user">
      <router-link
        :to="{ name: 'profile' }"
        class="more__identity"
        :aria-label="`${session.user.displayName} · ${t('profile.title')}`"
        data-test="drawer-profile"
      >
        <UserAvatar :user="session.user" :size="44" accent />
        <span class="more__who">
          <span class="more__name">{{ session.user.displayName }}</span>
          <span class="more__role">{{ t(`users.role.${session.user.role}`) }}</span>
        </span>
      </router-link>
      <v-btn
        v-if="session.isAdmin"
        :to="{ name: 'settings' }"
        :icon="msSettings"
        variant="text"
        :aria-label="t('sidebar.footer.settings')"
        :title="t('sidebar.footer.settings')"
        data-test="drawer-settings"
      />
      <v-btn
        :icon="msLogout"
        variant="text"
        :aria-label="t('topbar.profile.logout')"
        :title="t('topbar.profile.logout')"
        data-test="drawer-logout"
        @click="logout"
      />
    </section>

    <NavCardList :sections="sections" />

    <div v-if="session.user" class="more__customize">
      <v-btn
        variant="text"
        rounded="pill"
        size="small"
        :prepend-icon="msEdit"
        data-test="more-customize"
        @click="customizing = true"
        >{{ t('sidebar.mobile.customize') }}</v-btn
      >
    </div>
    <SidebarLayoutDialog v-if="session.user" v-model="customizing" />

    <!-- Services non activés (admins) : comptés ici, réglés dans Paramètres › Services. -->
    <p v-if="hidden > 0" class="more__hidden" data-test="more-hidden-services">
      <v-icon :icon="msTune" size="18" />
      <span class="more__hidden-text">{{
        t('sidebar.mobile.hidden_services', { count: hidden })
      }}</span>
      <router-link
        :to="settingsLocation('services')"
        class="more__manage"
        :aria-label="t('sidebar.mobile.manage_label')"
        data-test="more-manage-services"
        >{{ t('sidebar.mobile.manage') }}</router-link
      >
    </p>

    <section class="hb-nav-cards" data-test="drawer-footer">
      <h2 class="hb-nav-card__title">{{ t('sidebar.section.app') }}</h2>
      <ul class="hb-nav-card__card">
        <li>
          <router-link
            :to="{ name: 'about' }"
            class="hb-nav-card__row"
            :aria-label="aboutLabel"
            data-test="drawer-about"
          >
            <span class="hb-nav-card__icon">
              <v-badge
                :model-value="updateAvailable"
                dot
                color="primary"
                data-test="drawer-about-update"
              >
                <v-icon :icon="msInfo" size="18" />
              </v-badge>
            </span>
            <span class="hb-nav-card__label">
              {{ t('about.title') }}
              <span v-if="updateAvailable" class="more__sub" data-test="drawer-about-subtitle">{{
                t('about.update.available_short')
              }}</span>
            </span>
            <v-icon :icon="msChevronRight" size="18" class="hb-nav-card__chevron" />
          </router-link>
        </li>
        <li>
          <button
            type="button"
            class="hb-nav-card__row"
            data-test="theme-toggle"
            @click="theme.toggle()"
          >
            <span class="hb-nav-card__icon">
              <v-icon :icon="theme.dark.value ? msLightMode : msDarkMode" size="18" />
            </span>
            <span class="hb-nav-card__label">{{
              theme.dark.value ? t('topbar.theme.label_light') : t('topbar.theme.label_dark')
            }}</span>
          </button>
        </li>
      </ul>
    </section>

    <p class="more__version num" data-test="drawer-version">
      {{ t('footer.version', { version: session.version }) }}
    </p>
  </div>
</template>

<style scoped>
/* Marges 20 20 0, écart de 6 px entre les blocs. */
.more {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-width: 640px;
  margin-inline: auto;
  padding: 20px var(--hb-page-margin) 0;
}
/* Boutons ronds de 44 px bordés de l'en-tête (notifications, recherche). */
.more__round :deep(.v-btn--icon),
.more__round.v-btn--icon {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  background: rgb(var(--v-theme-surface));
  box-shadow: none;
}
/* Carte du profil : 68 px, rayon 24 ; avatar 44 px, nom 16/700, rôle 12 muted. */
.more__profile {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 68px;
  padding: 0 10px 0 14px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-card);
  background: rgb(var(--v-theme-surface));
}
.more__identity {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 12px;
  min-width: 0;
  min-height: var(--hb-touch-target);
  border-radius: var(--hb-radius-nav-item);
  color: rgb(var(--v-theme-on-surface));
  text-decoration: none;
}
.more__who {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.3;
}
.more__name {
  overflow: hidden;
  font-size: 16px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.more__role {
  color: rgb(var(--v-theme-muted));
  font-size: 12px;
}
/* Note des services masqués : 48 px au moins, 13 px `muted`, « Gérer » en 700 `primary`. */
.more__hidden {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  margin: 6px 0 0;
  padding-inline: 6px;
  color: rgb(var(--v-theme-muted));
  font-size: 13px;
}
.more__hidden-text {
  flex: 1 1 auto;
}
.more__manage {
  display: inline-flex;
  align-items: center;
  min-height: var(--hb-touch-target);
  padding-inline: 6px;
  border-radius: var(--hb-radius-nav-item);
  color: rgb(var(--v-theme-link));
  font-weight: 700;
  text-decoration: none;
}
/* « Personnaliser » : discret, aligné à droite sous les cartes. */
.more__customize {
  display: flex;
  justify-content: flex-end;
}
.more__sub {
  display: block;
  color: rgb(var(--v-theme-muted));
  font-size: 12px;
}
.more__version {
  margin: 8px 0 0;
  padding-inline: 6px;
  color: rgb(var(--v-theme-faint));
  font-size: 12px;
}
</style>
