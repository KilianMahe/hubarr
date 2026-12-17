<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Ligne « Dans le menu » (ticket #408) : résumé du menu du compte, puis
// fenêtre de choix (`SidebarLayoutDialog.vue`). Le menu choisi vaut pour la
// barre latérale du PC et la page Plus du mobile (#557).
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { applySidebarLayout, buildDrawerSections, type DrawerMenuSection } from '../../app/drawer';
import { useSessionStore } from '../../app/stores/session';
import SidebarLayoutDialog from './SidebarLayoutDialog.vue';

const { t } = useI18n();
const session = useSessionStore();

/** Sections du compte, après masquage global et droits, dans l'ordre par défaut. */
const defaults = computed(() => buildDrawerSections(session.services, { admin: session.isAdmin }));
const layout = computed(() => session.userPreferences.sidebar);
const count = (sections: readonly DrawerMenuSection[]) =>
  sections.reduce((sum, section) => sum + section.items.length, 0);
/** Clés des sections et entrées, dans l'ordre (comparaison avec le menu par défaut). */
const keysOf = (sections: readonly DrawerMenuSection[]) =>
  sections.flatMap((section) => [section.id, ...section.items.map((item) => item.key)]);
/**
 * Résumé : « Par défaut » tant que l'ordre est celui par défaut et que rien
 * n'est masqué parmi les entrées du compte ; sinon nombre d'entrées masquées.
 */
const summary = computed(() => {
  const shown = applySidebarLayout(defaults.value, layout.value);
  const ordered = applySidebarLayout(defaults.value, layout.value, { hide: false });
  const hidden = count(defaults.value) - count(shown);
  const reordered = keysOf(ordered).join() !== keysOf(defaults.value).join();
  return reordered || hidden > 0
    ? t('profile.sidebar.summary_custom', { hidden })
    : t('profile.sidebar.summary_default');
});

const open = ref(false);
</script>

<template>
  <div class="sidebar-setting" data-test="sidebar-setting">
    <div class="d-flex align-center flex-wrap ga-2">
      <span class="text-title-small flex-grow-1">{{ t('profile.sidebar.title') }}</span>
      <v-btn
        variant="tonal"
        rounded="pill"
        size="small"
        class="sidebar-setting__summary"
        :aria-label="t('profile.sidebar.edit', { summary })"
        data-test="sidebar-edit"
        @click="open = true"
      >
        <span data-test="sidebar-summary">{{ summary }}</span>
      </v-btn>
    </div>
    <p class="text-body-small text-muted mt-1 mb-0">{{ t('profile.sidebar.hint') }}</p>

    <SidebarLayoutDialog v-model="open" />
  </div>
</template>

<style scoped>
.sidebar-setting__summary {
  text-transform: none;
  letter-spacing: normal;
  max-width: 100%;
}
</style>
