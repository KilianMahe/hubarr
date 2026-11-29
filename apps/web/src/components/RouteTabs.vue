<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglets des pages d'un service sur mobile (étape 3b) : rangée défilante,
// barre de défilement masquée, onglet actif souligné à l'accent. Un onglet à
// menu (groupe des paramètres d'un service) ouvre la liste de ses pages ; un
// compteur (`badge`) suit le libellé. Les `data-test` des onglets sont ceux de
// l'ancienne barre basse du service (`bottom-nav-<clé>` ou `testId`).
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { bottomNavActive, bottomNavMenuActive, type BottomNavItem } from '../app/navigation';
import { msKeyboardArrowDown } from './symbols';

const props = defineProps<{ items: BottomNavItem[] }>();
const { t } = useI18n();
const route = useRoute();
const active = computed(() => props.items.find((item) => bottomNavActive(item, route)) ?? null);
const testId = (item: BottomNavItem) => item.testId ?? `bottom-nav-${item.labelKey}`;
</script>

<template>
  <nav
    class="route-tabs"
    :aria-label="active ? t(active.labelKey) : undefined"
    data-test="route-tabs"
  >
    <template v-for="item in items" :key="item.labelKey">
      <v-menu v-if="item.menu" location="bottom start" max-height="70vh">
        <template #activator="{ props: activator }">
          <button
            v-bind="activator"
            type="button"
            class="route-tabs__tab"
            :class="{ 'route-tabs__tab--active': item === active }"
            :aria-current="item === active ? 'page' : undefined"
            :data-test="testId(item)"
          >
            <v-icon :icon="item.icon" size="18" />{{ t(item.labelKey)
            }}<v-icon :icon="msKeyboardArrowDown" size="16" />
          </button>
        </template>
        <v-list density="compact" nav :aria-label="t(item.labelKey)">
          <v-list-item
            v-for="entry in item.menu"
            :key="entry.id"
            :to="entry.to"
            :replace="entry.replace === true"
            :prepend-icon="entry.icon"
            :title="t(entry.labelKey)"
            :active="bottomNavMenuActive(entry, route)"
            color="primary"
            :data-test="entry.testId ?? `admin-link-${entry.id}`"
          />
        </v-list>
      </v-menu>
      <router-link
        v-else
        :to="item.to"
        :replace="item.replace === true"
        class="route-tabs__tab"
        :class="{ 'route-tabs__tab--active': item === active }"
        :aria-current="item === active ? 'page' : undefined"
        :data-test="testId(item)"
      >
        <v-icon :icon="item.icon" size="18" />{{ t(item.labelKey) }}
        <span v-if="item.badge" class="route-tabs__badge mono">{{ item.badge }}</span>
      </router-link>
    </template>
  </nav>
</template>

<style scoped>
.route-tabs {
  display: flex;
  gap: 4px;
  margin: 0 -16px 12px;
  padding: 0 16px;
  overflow-x: auto;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  scrollbar-width: none;
}
.route-tabs::-webkit-scrollbar {
  display: none;
}
.route-tabs__tab {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  margin-bottom: -1px;
  padding: 0 10px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: rgb(var(--v-theme-subtle));
  font: inherit;
  font-size: 0.875rem;
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}
.route-tabs__tab--active {
  border-bottom-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-surface));
  font-weight: 600;
}
.route-tabs__tab:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: -2px;
}
.route-tabs__badge {
  padding: 0 6px;
  border-radius: 6px;
  background: rgb(var(--v-theme-error-soft));
  color: rgb(var(--v-theme-error));
  font-size: 0.75rem;
}
</style>
