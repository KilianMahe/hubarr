<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Mise en page des pages Seerr (`_jellyseerr_nav.html.twig`) : bannière
// « injoignable », en-tête de service (titre unique, sous-titre de la page,
// actions, P5b.1 E5), navigation (demandes, utilisateurs), chargement et
// erreur, contenu. Les réglages et le système s'ouvrent depuis les paramètres
// de Hubarr (P5c.4, D140) : lien de retour, puis onglets des groupes et des pages (P5d.3). Sur
// mobile (P5b.4), les onglets de la route (`RouteTabs`, sous le titre)
// remplacent les onglets principaux. Le slot
// `top` s'affiche avant le chargement et l'erreur (retour d'une fiche) ; le
// slot `below` passe sous le titre de l'en-tête (sélecteur de service, mobile).
import { SERVICE_SETTINGS } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { useDisplay } from 'vuetify';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import PageHeader from '../../components/ds/PageHeader.vue';
import ServiceSettingsNav from '../../components/ServiceSettingsNav.vue';
import { useSessionStore } from '../../app/stores/session';

const props = defineProps<{
  title: string;
  /** Titre de l'en-tête à la place de « Seerr » (page des demandes). */
  heading?: string | undefined;
  /** Sans onglets Demandes / Utilisateurs (lien « Utilisateurs » dans les actions). */
  noNav?: boolean;
  /** Sous-titre de l'en-tête (demandes en attente…) ; à défaut, le titre de la page. */
  subtitle?: string | null | undefined;
  loading?: boolean;
  error?: boolean;
}>();
const { t } = useI18n();
const route = useRoute();
const { smAndDown } = useDisplay();
// Onglet des utilisateurs de Seerr réservé aux admins : sans lui, pas d'onglets.
const session = useSessionStore();
const settings = computed(() => String(route.name ?? '').startsWith('seerr-settings'));
const main = computed(() =>
  settings.value
    ? 'settings'
    : String(route.name ?? '').startsWith('seerr-user')
      ? 'users'
      : 'requests',
);
</script>

<template>
  <v-container fluid class="hb-page" data-test="seerr-page">
    <ServiceDownBanner service="seerr" />
    <PageHeader
      :service="heading ? undefined : 'seerr'"
      :title="heading ?? SERVICE_SETTINGS.seerr.label"
      :subtitle="props.subtitle ?? title"
    >
      <template v-if="$slots.subtitle" #subtitle><slot name="subtitle" /></template>
      <template v-if="$slots.actions" #default><slot name="actions" /></template>
      <template v-if="$slots.below" #below><slot name="below" /></template>
    </PageHeader>
    <ServiceSettingsNav v-if="settings" />
    <v-tabs
      v-else-if="!smAndDown && session.isAdmin && !noNav"
      :model-value="main"
      density="compact"
      color="service-text"
      class="mb-1"
      data-test="seerr-nav"
    >
      <v-tab value="requests" :to="{ name: 'seerr' }">{{ t('jellyseerr.nav.requests') }}</v-tab>
      <v-tab value="users" :to="{ name: 'seerr-users' }">{{ t('jellyseerr.nav.users') }}</v-tab>
    </v-tabs>
    <slot name="top" />
    <v-alert
      v-if="error"
      type="error"
      variant="tonal"
      density="compact"
      class="my-3"
      data-test="seerr-error"
      >{{ t('jellyseerr.users.cannot_reach') }}</v-alert
    >
    <v-progress-linear v-else-if="loading" indeterminate color="service" class="my-3" />
    <slot v-else />
  </v-container>
</template>
