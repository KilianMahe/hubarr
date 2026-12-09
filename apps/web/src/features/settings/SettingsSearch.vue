<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// « Rechercher un réglage » (lot 13C, design/cinema/DESIGN.md §4 Paramètres,
// `PC-Parametres-Affichage`) : champ en pilule de 44 px à droite du titre sur
// PC, en tête de la liste des sections sur mobile. Combobox (modèle de Base UI
// / Radix) : liste `listbox` groupée par section, flèches, Entrée, Échap ;
// l'option active est annoncée par `aria-activedescendant`, le focus reste dans
// le champ. Choisir un résultat ouvre sa section avec `?reglage=<ancre>`.
// Recherche côté client sur l'index de `settings-search.ts`, sans raccourci
// propre (Ctrl+K reste la recherche globale).
import { computed, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { isConfigured } from '../../app/services';
import { useSessionStore } from '../../app/stores/session';
import { msSearch } from '../../components/symbols';
import { settingsRouteName } from './sections';
import {
  SETTING_QUERY,
  searchSettings,
  type SettingEntry,
  type SettingHit,
} from './settings-search';

const { t } = useI18n();
const router = useRouter();
const session = useSessionStore();

const query = ref<string | null>('');
const open = ref(false);
const active = ref(-1);
const listId = useId();

const visible = (entry: SettingEntry) =>
  entry.service === undefined || isConfigured(session.services, entry.service);
const groups = computed(() =>
  searchSettings(query.value ?? '', (key, params) => t(key, params ?? {}), visible),
);
/** Résultats dans l'ordre de la liste, pour la navigation au clavier. */
const hits = computed(() => groups.value.flatMap((group) => group.hits));
const typed = computed(() => (query.value ?? '').trim() !== '');
const expanded = computed(() => open.value && typed.value);
const optionId = (index: number) => `${listId}-${index}`;
const indexOf = (hit: SettingHit) => hits.value.indexOf(hit);

function onInput(value: string | null): void {
  query.value = value;
  open.value = true;
  active.value = (value ?? '').trim() === '' ? -1 : 0;
}

function choose(hit: SettingHit): void {
  const { section, anchor } = hit.entry;
  open.value = false;
  query.value = '';
  active.value = -1;
  void router.push({
    name: settingsRouteName(section),
    query: anchor === null ? {} : { [SETTING_QUERY]: anchor },
  });
}

function onKeydown(event: KeyboardEvent): void {
  const count = hits.value.length;
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    open.value = true;
    if (count === 0) return;
    const step = event.key === 'ArrowDown' ? 1 : -1;
    active.value = (active.value + step + count) % count;
  } else if (event.key === 'Home' && expanded.value && count > 0) {
    event.preventDefault();
    active.value = 0;
  } else if (event.key === 'End' && expanded.value && count > 0) {
    event.preventDefault();
    active.value = count - 1;
  } else if (event.key === 'Enter') {
    const hit = hits.value[active.value];
    if (expanded.value && hit !== undefined) {
      event.preventDefault();
      choose(hit);
    }
  } else if (event.key === 'Escape') {
    // Échap ferme la liste, puis vide le champ (comportement de Radix).
    if (expanded.value) open.value = false;
    else query.value = '';
    active.value = -1;
  }
}
</script>

<template>
  <div class="settings-search" data-test="settings-search">
    <v-filter-field
      :model-value="query"
      :prepend-inner-icon="msSearch"
      :placeholder="t('admin.search.placeholder')"
      :aria-label="t('admin.search.placeholder')"
      role="combobox"
      aria-autocomplete="list"
      :aria-expanded="expanded ? 'true' : 'false'"
      :aria-controls="listId"
      :aria-activedescendant="expanded && active >= 0 ? optionId(active) : undefined"
      autocomplete="off"
      variant="outlined"
      clearable
      class="settings-search__field"
      data-test="settings-search-input"
      @update:model-value="onInput"
      @keydown="onKeydown"
      @focus="open = true"
      @blur="open = false"
    />
    <!-- Liste toujours présente (cible d'`aria-controls`), masquée fermée. -->
    <div
      v-show="expanded"
      :id="listId"
      role="listbox"
      :aria-label="t('admin.search.results')"
      class="settings-search__list"
      data-test="settings-search-results"
    >
      <template v-if="hits.length > 0">
        <div
          v-for="group in groups"
          :key="group.section"
          role="group"
          :aria-labelledby="`${listId}-${group.section}`"
        >
          <div
            :id="`${listId}-${group.section}`"
            class="hb-micro-label settings-search__group"
            role="presentation"
          >
            {{ group.label }}
          </div>
          <div
            v-for="hit in group.hits"
            :id="optionId(indexOf(hit))"
            :key="`${hit.entry.section}-${hit.entry.anchor}`"
            role="option"
            :aria-selected="indexOf(hit) === active ? 'true' : 'false'"
            class="settings-search__option"
            :class="{ 'settings-search__option--active': indexOf(hit) === active }"
            :data-setting-result="hit.entry.anchor ?? hit.entry.section"
            @mousedown.prevent
            @mousemove="active = indexOf(hit)"
            @click="choose(hit)"
          >
            <span class="settings-search__title">{{ hit.title }}</span>
            <span v-if="hit.help" class="settings-search__help">{{ hit.help }}</span>
          </div>
        </div>
      </template>
      <div v-else class="settings-search__empty" data-test="settings-search-empty">
        {{ t('admin.search.empty') }}
      </div>
    </div>
    <span class="d-sr-only" role="status">{{
      expanded ? t('admin.search.count', { count: hits.length }) : ''
    }}</span>
  </div>
</template>

<style scoped>
.settings-search {
  position: relative;
  width: 100%;
}
/* Liste flottante sous le champ : surface, rayon des menus, ombre flottante. */
.settings-search__list {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  left: 0;
  z-index: 20;
  max-height: min(60vh, 420px);
  padding: 6px;
  overflow-y: auto;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-menu);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--hb-shadow-floating);
}
.settings-search__group {
  padding: 10px 10px 4px;
}
.settings-search__option {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-height: 44px;
  justify-content: center;
  padding: 8px 10px;
  border-radius: var(--hb-radius-control);
  cursor: pointer;
}
.settings-search__option--active {
  background: rgb(var(--v-theme-surface-alt));
}
.settings-search__title {
  font-size: 0.875rem;
  font-weight: 700;
}
.settings-search__help {
  display: -webkit-box;
  overflow: hidden;
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.settings-search__empty {
  padding: 12px 10px;
  color: rgb(var(--v-theme-muted));
  font-size: 0.875rem;
}
</style>
