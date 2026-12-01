<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// En-tête de page (design/refonte/DESIGN.md §5) : fil d'Ariane facultatif
// (slot `breadcrumb`, futur sélecteur d'instance), ligne au-dessus du titre
// (slot `overline` : date de l'accueil), pastille du service,
// titre, ligne de méta-données (`subtitle` ou slot), actions à droite (slot
// par défaut). Seul titre de l'écran : il n'y a plus de barre du haut.
// Sur mobile (§4 bis) : titre 24 px, bouton retour sur les pages ouvertes
// depuis « Plus », onglets des pages du service (`useRouteTabs`) puis
// recherche locale de la page (bibliothèques, `useTopBarSearch`).
import type { ServiceId } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { mobileNavActive } from '../../app/mobile-nav';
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
}>();
const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { smAndDown } = useDisplay();
usePageHeader(() => ({ title: props.title, subtitle: props.subtitle ?? null }));

const tabs = useRouteTabs();
const search = computed(() => (smAndDown.value ? chrome.search.value : null));
// Écran de second niveau (ouvert depuis « Plus ») : retour à gauche du titre.
const back = computed(
  () => smAndDown.value && route.name !== 'more' && mobileNavActive(route) === 'more',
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
      <div class="page-header__text">
        <div v-if="$slots.breadcrumb && !smAndDown" class="page-header__breadcrumb text-muted">
          <slot name="breadcrumb" />
        </div>
        <div v-if="$slots.overline" class="page-header__overline text-muted">
          <slot name="overline" />
        </div>
        <h1 class="page-header__title">
          <ServiceLogo v-if="service" :service="service" :size="smAndDown ? 28 : 34" />
          <span class="text-truncate" data-test="page-title">{{ title }}</span>
        </h1>
        <div v-if="subtitle || $slots.subtitle" class="page-header__meta text-muted">
          <slot name="subtitle">{{ subtitle }}</slot>
        </div>
      </div>
      <div v-if="$slots.default" class="page-header__actions">
        <slot />
      </div>
    </div>
    <!-- Sous l'en-tête (sélecteur d'instance segmenté sur mobile), avant les onglets. -->
    <slot name="below" />
    <!-- Onglets puis recherche : les onglets restent à la même place d'une page à l'autre. -->
    <RouteTabs v-if="smAndDown && tabs.length > 0" :items="tabs" class="page-header__tabs" />
    <v-text-field
      v-if="search"
      :model-value="search.value"
      :placeholder="search.placeholder"
      :aria-label="search.placeholder"
      :prepend-inner-icon="msSearch"
      type="search"
      enterkeyhint="search"
      hide-details
      clearable
      class="page-header__search"
      data-test="page-search"
      @update:model-value="(value: string | null) => search?.onInput(value ?? '')"
    />
  </header>
</template>

<style scoped>
.page-header {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 20px;
}
.page-header--mobile {
  margin-bottom: 8px;
}
.page-header__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  min-height: 40px;
}
.page-header--mobile .page-header__row {
  flex-wrap: nowrap;
  gap: 8px;
}
.page-header__back {
  margin-inline-start: -8px;
}
.page-header__text {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1 1 auto;
  min-width: 0;
}
.page-header--mobile .page-header__text {
  gap: 2px;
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
  gap: 12px;
  min-width: 0;
  margin: 0;
  font-size: 1.75rem;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.02em;
}
.page-header--mobile .page-header__title {
  gap: 10px;
  font-size: 1.5rem;
}
.page-header__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-size: 0.8125rem;
}
.page-header__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-left: auto;
}
.page-header--mobile .page-header__actions {
  flex-wrap: nowrap;
  gap: 2px;
}
.page-header__tabs {
  margin-bottom: 0;
}
</style>
