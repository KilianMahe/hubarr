<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Raccourcis (lot 9.3) : liens propres au compte vers des pages de Hubarr ou
// des services externes (ouverts dans un nouvel onglet). « Modifier » ouvre
// la fenêtre d'édition (en dehors du mode « Modifier la disposition », où le
// contenu des widgets est inerte).
import { isInternalShortcut } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { buildDrawerSections } from '../../../app/drawer';
import { useSessionStore } from '../../../app/stores/session';
import { msEdit, msLink, msOpenInNew } from '../../../components/symbols';
import { dashboardApi, shortcutHint, shortcutPages } from '../dashboard-api';
import DashCard from './DashCard.vue';
import ShortcutsDialog from './ShortcutsDialog.vue';

const { t } = useI18n();
const router = useRouter();
const session = useSessionStore();
const query = useQuery({
  queryKey: ['dashboard', 'shortcuts'],
  queryFn: ({ signal }) => dashboardApi.shortcuts(signal),
  staleTime: Infinity,
  retry: false,
});
const items = computed(() => query.data.value?.items ?? []);
const pages = computed(() =>
  shortcutPages(
    buildDrawerSections(session.services, { admin: session.isAdmin }),
    t,
    (to) => router.resolve(to).fullPath,
  ),
);
/** Icône d'une page connue de la barre latérale, sinon lien générique. */
const iconOf = (url: string) =>
  isInternalShortcut(url)
    ? (pages.value.find((page) => page.path === url)?.icon ?? msLink)
    : msOpenInNew;
const editing = ref(false);
</script>

<template>
  <DashCard
    :title="t('dashboard.shortcuts.title')"
    :loading="query.isPending.value"
    data-test="card-shortcuts"
  >
    <template #append>
      <v-btn
        :icon="msEdit"
        :aria-label="t('dashboard.shortcuts.edit')"
        :title="t('dashboard.shortcuts.edit')"
        variant="text"
        size="small"
        data-test="shortcuts-edit"
        @click="editing = true"
      />
    </template>
    <p
      v-if="query.data.value && items.length === 0"
      class="dash-card__empty text-body-medium text-muted"
      data-test="shortcuts-empty"
    >
      {{ t('dashboard.shortcuts.empty') }}
    </p>
    <ul v-else class="shortcuts">
      <li v-for="(item, index) in items" :key="index">
        <v-card
          v-bind="
            isInternalShortcut(item.url)
              ? { to: item.url }
              : { href: item.url, target: '_blank', rel: 'noopener noreferrer' }
          "
          variant="tonal"
          class="shortcut"
          :aria-label="
            isInternalShortcut(item.url)
              ? item.label
              : t('dashboard.shortcuts.external', { label: item.label })
          "
          data-test="shortcut"
        >
          <v-icon :icon="iconOf(item.url)" size="20" class="shortcut__icon" />
          <span class="shortcut__text">
            <span class="text-body-medium text-truncate">{{ item.label }}</span>
            <span class="text-body-small text-muted text-truncate">{{
              shortcutHint(item.url)
            }}</span>
          </span>
        </v-card>
      </li>
    </ul>
    <ShortcutsDialog v-if="editing" v-model="editing" :items="items" :pages="pages" />
  </DashCard>
</template>

<style scoped>
.shortcuts {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.shortcut {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 52px;
  padding: 8px 12px;
}
.shortcut__icon {
  flex: none;
}
.shortcut__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
</style>
