<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Navigation des pages de paramètres d'un service (P5d.3, V24),
// ouvertes par le bouton « Paramètres » de sa carte dans `/admin/settings` :
// retour aux paramètres (ou à la page de l'instance quand on vient de son
// engrenage, lot 23 : `admin-return.ts`), puis une rangée d'onglets par groupe (configuration,
// système…) et une seconde avec les pages du groupe courant. Le service vient
// de la route (`meta.service`), l'instance Radarr/Sonarr de son `slug`. Sur
// mobile, les onglets du shell sous le titre (`RouteTabs`, en segmenté)
// portent les groupes et leurs pages : seul le retour reste ici. Habillage Cinéma (design/cinema/
// DESIGN.md §4 Paramètres) : onglets soulignés de 48 px sur PC, filet
// `line` sous chaque rangée.
import { SERVICE_SETTINGS } from '@hubarr/shared';
import { msArrowBack } from './symbols';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { useDisplay } from 'vuetify';
import { adminOrigin } from '../app/admin-return';
import { useSessionStore } from '../app/stores/session';
import {
  SETTINGS_SERVICES_LOCATION,
  activeAdminGroup,
  isAdministered,
  serviceAdminGroups,
} from '../app/service-admin';
import { instancesOf } from '../app/services';

const { t } = useI18n();
const route = useRoute();
const { smAndDown } = useDisplay();
const service = computed(() => {
  const value = route.meta.service;
  return typeof value === 'string' && isAdministered(value) ? value : null;
});
const groups = computed(() =>
  service.value === null ? [] : serviceAdminGroups(service.value, String(route.params.slug ?? '')),
);
const group = computed(() => activeAdminGroup(groups.value, route.name));
const label = computed(() => (service.value === null ? '' : SERVICE_SETTINGS[service.value].label));
const session = useSessionStore();
// Nom de l'instance Radarr/Sonarr, sinon du service (libellé du retour à l'origine).
const originName = computed(() => {
  const value = service.value;
  if (value !== 'radarr' && value !== 'sonarr') return label.value;
  const slug = String(route.params.slug ?? '');
  return instancesOf(session.services, value).find((row) => row.slug === slug)?.name ?? label.value;
});
const back = computed(() =>
  adminOrigin.value === null
    ? { to: SETTINGS_SERVICES_LOCATION, label: t('admin.service_admin.back') }
    : {
        to: adminOrigin.value,
        label: t('admin.service_admin.back_to', { name: originName.value }),
      },
);
</script>

<template>
  <nav class="service-settings-nav mb-3" data-test="service-settings-nav">
    <v-btn
      :to="back.to"
      :prepend-icon="msArrowBack"
      variant="text"
      class="service-settings-nav__back mb-2"
      data-test="settings-back"
      >{{ back.label }}</v-btn
    >
    <template v-if="groups.length > 0 && !smAndDown">
      <v-tabs
        :model-value="group?.labelKey"
        show-arrows
        class="service-settings-nav__groups"
        :aria-label="t('admin.service_admin.groups', { service: label })"
        data-test="service-settings-groups"
      >
        <v-tab
          v-for="item in groups"
          :key="item.labelKey"
          :value="item.labelKey"
          :to="item.links[0]?.to"
          data-test="admin-group"
          >{{ t(item.labelKey) }}</v-tab
        >
      </v-tabs>
      <v-tabs
        v-if="group"
        :model-value="route.name"
        show-arrows
        class="service-settings-nav__pages"
        :aria-label="t(group.labelKey)"
        data-test="service-settings-pages"
      >
        <v-tab
          v-for="item in group.links"
          :key="item.id"
          :value="item.id"
          :to="item.to"
          :prepend-icon="item.icon"
          :data-test="`admin-link-${item.id}`"
          >{{ t(item.labelKey) }}</v-tab
        >
      </v-tabs>
    </template>
  </nav>
</template>

<style scoped>
.service-settings-nav__back {
  margin-inline-start: -12px;
}
.service-settings-nav__groups,
.service-settings-nav__pages {
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
</style>
