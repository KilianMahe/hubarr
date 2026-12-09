<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// En-tête de page (design/cinema/DESIGN.md §4, `PC-Films`, `B2-Films`) :
// vignette du service (48 px au rayon 14, grand écran) à gauche d'une colonne
// qui empile le fil d'Ariane ou surtitre (slot `breadcrumb`, 13 px `muted` :
// famille et sélecteur d'instance), la ligne au-dessus du titre (slot
// `overline` : date de l'accueil), le titre (Sora 32 / 28) et la méta
// (`subtitle` ou slot, 13 px `muted`) ; actions à droite (slot par défaut).
// Seul titre de l'écran : il n'y a plus de barre du haut.
// Sur mobile : compteur `count` en pastille `info` à côté du titre, retour
// sur les pages ouvertes depuis « Plus », recherche locale de la page
// (`useTopBarSearch`) derrière un bouton rond qui déplie le champ, puis
// onglets des pages du service (`useRouteTabs`) en segmenté de 52 px.
import type { ServiceId } from '@hubarr/shared';
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { useMobileNav } from '../../app/mobile-nav';
import { usePageHeader } from '../../app/page-header';
import { useRouteTabs } from '../../app/route-tabs';
import { chrome } from '../../app/service-chrome';
import ServiceLogo from '../../features/settings/ServiceLogo.vue';
import RouteTabs from '../RouteTabs.vue';
import { msArrowBack, msSearch } from '../symbols';

const props = defineProps<{
  service?: ServiceId | undefined;
  title: string;
  subtitle?: string | null;
  /** Compteur de la page (mobile) : pastille `info` à côté du titre. */
  count?: number | null | undefined;
}>();
const { t, n } = useI18n();
const route = useRoute();
const router = useRouter();
const { smAndDown } = useDisplay();
usePageHeader(() => ({ title: props.title, subtitle: props.subtitle ?? null }));

const tabs = useRouteTabs();
const search = computed(() => (smAndDown.value ? chrome.search.value : null));
// Recherche mobile repliée derrière son bouton ; toujours dépliée tant qu'elle filtre.
const searchOpen = ref(false);
const searchShown = computed(
  () => search.value !== null && (searchOpen.value || search.value.value !== ''),
);
const searchField = ref<{ focus: () => void } | null>(null);
async function toggleSearch(): Promise<void> {
  if (searchShown.value && search.value?.value === '') {
    searchOpen.value = false;
    return;
  }
  searchOpen.value = true;
  await nextTick();
  searchField.value?.focus();
}
watch(
  () => route.name,
  () => (searchOpen.value = false),
);
// Écran de second niveau (ouvert depuis « Plus ») : retour à gauche du titre.
const { active: dockActive } = useMobileNav();
const back = computed(
  () => smAndDown.value && route.name !== 'more' && dockActive.value === 'more',
);
function goBack(): void {
  const state = window.history.state as { back?: unknown } | null;
  if (state?.back) router.back();
  // Page ouverte directement (lien d'une notification) : sa page parente, sinon « Plus ».
  else void router.push(route.meta.backTo ?? { name: 'more' });
}
</script>

<template>
  <header class="page-header" :class="{ 'page-header--mobile': smAndDown }" data-test="page-header">
    <div class="page-header__row">
      <v-btn
        v-if="back"
        :icon="msArrowBack"
        variant="text"
        class="page-header__back"
        :aria-label="t('common.action.back')"
        data-test="page-back"
        @click="goBack"
      />
      <ServiceLogo
        v-if="service && !smAndDown"
        :service="service"
        :size="48"
        class="page-header__logo"
      />
      <div class="page-header__text">
        <div v-if="$slots.breadcrumb && !smAndDown" class="page-header__breadcrumb text-muted">
          <slot name="breadcrumb" />
        </div>
        <div v-if="$slots.overline" class="page-header__overline text-muted">
          <slot name="overline" />
        </div>
        <h1 class="page-header__title">
          <span class="text-truncate" data-test="page-title">{{ title }}</span>
          <span
            v-if="smAndDown && count !== undefined && count !== null"
            class="page-header__count num"
            data-test="page-count"
            >{{ n(count) }}</span
          >
        </h1>
        <div v-if="subtitle || $slots.subtitle" class="page-header__meta text-muted">
          <slot name="subtitle">{{ subtitle }}</slot>
        </div>
      </div>
      <div v-if="$slots.default || search" class="page-header__actions">
        <v-btn
          v-if="search"
          :icon="msSearch"
          variant="outlined"
          :aria-label="search.placeholder"
          :aria-expanded="searchShown"
          :title="search.placeholder"
          data-test="page-search-toggle"
          @click="toggleSearch"
        />
        <slot />
      </div>
    </div>
    <!-- Sous l'en-tête (sélecteur d'instance segmenté sur mobile), avant les onglets. -->
    <slot name="below" />
    <v-text-field
      v-if="search && searchShown"
      ref="searchField"
      :model-value="search.value"
      :placeholder="search.placeholder"
      :aria-label="search.placeholder"
      :prepend-inner-icon="msSearch"
      type="search"
      enterkeyhint="search"
      density="compact"
      rounded="pill"
      hide-details
      clearable
      class="page-header__search"
      data-test="page-search"
      @update:model-value="(value: string | null) => search?.onInput(value ?? '')"
    />
    <RouteTabs v-if="smAndDown && tabs.length > 0" :items="tabs" class="page-header__tabs" />
  </header>
</template>

<style scoped>
.page-header {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 16px;
}
.page-header--mobile {
  gap: 14px;
  margin-bottom: 14px;
}
.page-header__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  min-height: 44px;
}
.page-header--mobile .page-header__row {
  flex-wrap: nowrap;
  gap: 8px;
}
.page-header__back {
  margin-inline-start: -8px;
}
.page-header__logo {
  flex: none;
  border-radius: 14px !important;
  font-size: 1.25rem;
}
.page-header__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1 1 auto;
  min-width: 0;
}
.page-header__breadcrumb {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.8125rem;
}
.page-header__overline {
  font-size: 0.8125rem;
}
.page-header__title {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  margin: 0;
  font-family: var(--hb-font-heading);
  font-size: var(--hb-text-page-title);
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: var(--hb-tracking-page-title);
}
/* Compteur : pastille de 26 px `info`. */
.page-header__count {
  display: inline-flex;
  flex: none;
  align-items: center;
  height: 26px;
  padding: 0 10px;
  border-radius: 13px;
  background: rgb(var(--v-theme-info-soft));
  color: rgb(var(--v-theme-info));
  font-family: var(--hb-font-ui);
  font-size: 0.8125rem;
  font-weight: 700;
  letter-spacing: normal;
}
.page-header__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  min-width: 0;
  font-size: 0.8125rem;
}
.page-header__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  margin-left: auto;
}
.page-header--mobile .page-header__actions {
  flex-wrap: nowrap;
  gap: 8px;
}
.page-header__tabs {
  margin-bottom: 0;
}
</style>
