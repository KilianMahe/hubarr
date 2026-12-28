<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglets des pages d'un service sur mobile (étape 3b) : segmenté de 52 px
// (segments de 44 px, actif en `pill`, `B2-Films`), comme tous les onglets
// sur mobile (`design-system.css`) ; rangée défilante, barre de défilement
// masquée, sans icône, libellés courts (`shortLabelKey`) dont le nom
// accessible reste le libellé complet. Un onglet à menu (groupe des
// paramètres d'un service) ouvre la liste de ses pages ; un compteur
// (`badge`) suit le libellé. `data-test` des onglets : `route-tab-<clé>`
// ou leur `testId`. L'onglet actif est amené au centre de la rangée, sinon le
// dernier d'une rangée longue s'ouvrirait coupé.
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { routeTabActive, routeTabMenuActive, type RouteTab } from '../app/navigation';
import { msKeyboardArrowDown } from './symbols';

const props = defineProps<{ items: RouteTab[] }>();
const { t } = useI18n();
const route = useRoute();
const active = computed(() => props.items.find((item) => routeTabActive(item, route)) ?? null);
const testId = (item: RouteTab) => item.testId ?? `route-tab-${item.labelKey}`;
/** Libellé affiché : court, s'il existe. */
const shown = (item: RouteTab) => t(item.shortLabelKey ?? item.labelKey);

const row = ref<HTMLElement | null>(null);
function centerActive(): void {
  const tab = row.value?.querySelector<HTMLElement>('.route-tabs__tab--active');
  if (!row.value || !tab) return;
  const offset = tab.getBoundingClientRect().left - row.value.getBoundingClientRect().left;
  row.value.scrollLeft += offset - (row.value.clientWidth - tab.offsetWidth) / 2;
}
onMounted(centerActive);
watch(active, () => void nextTick(centerActive));
</script>

<template>
  <nav
    ref="row"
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
            {{ shown(item) }}<v-icon :icon="msKeyboardArrowDown" size="16" />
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
            :active="routeTabMenuActive(entry, route)"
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
        :aria-label="item.shortLabelKey ? t(item.labelKey) : undefined"
        :data-test="testId(item)"
      >
        {{ shown(item) }}
        <span v-if="item.badge" class="route-tabs__badge num">{{ item.badge }}</span>
      </router-link>
    </template>
  </nav>
</template>

<style scoped>
/* Segmenté de 52 px sur `surface`, segments de 44 px. */
.route-tabs {
  display: flex;
  gap: 2px;
  padding: 3px;
  overflow-x: auto;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-pill);
  background: rgb(var(--v-theme-surface));
  scrollbar-width: none;
}
.route-tabs::-webkit-scrollbar {
  display: none;
}
.route-tabs__tab {
  display: inline-flex;
  flex: 1 0 auto;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: var(--hb-touch-target);
  padding: 0 14px;
  border: 0;
  border-radius: var(--hb-radius-pill);
  background: transparent;
  color: rgb(var(--v-theme-muted));
  font: inherit;
  font-size: 0.875rem;
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}
.route-tabs__tab--active {
  background: rgb(var(--v-theme-pill));
  color: rgb(var(--v-theme-on-pill));
}
.route-tabs__tab:focus-visible {
  outline: var(--hb-focus-ring);
  outline-offset: -3px;
}
.route-tabs__badge {
  display: inline-flex;
  align-items: center;
  height: var(--hb-badge-height);
  min-width: var(--hb-badge-height);
  justify-content: center;
  padding: 0 8px;
  border-radius: var(--hb-radius-badge);
  background: rgb(var(--v-theme-error-soft));
  color: rgb(var(--v-theme-error));
  font-size: 0.75rem;
  font-weight: 700;
}
</style>
