<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Barre du bas mobile (design/refonte/DESIGN.md §3, `captures/MobileNav.png`) :
// cinq entrées au plus, l'active marquée d'une pastille derrière son icône.
// Les entrées viennent de `app/mobile-nav.ts`.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { mobileNavActive, mobileNavItems } from '../app/mobile-nav';
import { useNotifyStore } from '../app/stores/notify';
import { useSessionStore } from '../app/stores/session';

const { t } = useI18n();
const route = useRoute();
const session = useSessionStore();
const notify = useNotifyStore();
// Films et Séries suivent la dernière instance consultée (`lastInstances`, réactif).
const items = computed(() => mobileNavItems(session.services));
const active = computed(() => mobileNavActive(route));
</script>

<template>
  <v-bottom-navigation
    grow
    bg-color="sidebar"
    height="64"
    class="mobile-nav"
    tag="nav"
    :aria-label="t('sidebar.aria_label')"
    data-test="mobile-nav"
  >
    <v-btn
      v-for="item in items"
      :key="item.key"
      :to="item.to"
      :active="item.key === active"
      :aria-current="item.key === active ? 'page' : undefined"
      class="mobile-nav__item"
      :data-test="`mobile-nav-${item.key}`"
    >
      <v-badge
        v-if="item.key === 'more' && notify.unread > 0"
        dot
        color="primary"
        :aria-label="t('topbar.notifications.label', { count: notify.unread })"
        data-test="mobile-nav-unread"
      >
        <v-icon :icon="item.icon" />
      </v-badge>
      <v-icon v-else :icon="item.icon" />
      <span class="mobile-nav__label">{{ t(item.labelKey) }}</span>
    </v-btn>
  </v-bottom-navigation>
</template>

<style scoped>
.mobile-nav {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.mobile-nav__item {
  min-width: 0;
  padding: 0 2px;
  color: rgb(var(--v-theme-muted));
}
/* Pastille 52 × 30 derrière l'icône de l'entrée active. */
.mobile-nav__item .v-icon {
  box-sizing: content-box;
  padding: 3px 15px;
  border-radius: 15px;
}
.mobile-nav__item.v-btn--active {
  color: rgb(var(--v-theme-on-surface));
}
.mobile-nav__item.v-btn--active :deep(.v-btn__overlay) {
  opacity: 0;
}
.mobile-nav__item.v-btn--active .v-icon {
  background: rgb(var(--v-theme-accent-soft));
  color: rgb(var(--v-theme-on-accent-soft));
}
.mobile-nav__label {
  max-width: 100%;
  overflow: hidden;
  font-size: 0.75rem;
  letter-spacing: normal;
  text-overflow: ellipsis;
  text-transform: none;
  white-space: nowrap;
}
</style>
