<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// En-tête de la page « Activité » (design/cinema/DESIGN.md §4 Activité,
// `B2-Activite`) : « Activité » (Sora 28 sur mobile), « Lectures en cours et
// statistiques », puis, sur les onglets communs et dès que les sources
// voient plusieurs serveurs, le **filtre par serveur** (l'ancien sélecteur
// de source) : segmenté au rayon 26, actif en `background` / `text`, point de
// 8 px de la couleur du serveur ; à droite du titre sur grand écran, pleine
// largeur dessous sur mobile. Puis les onglets de la page (soulignés sur
// grand écran ; en segmenté sous le titre sur mobile, `meta.bottomNav`).
import { serviceColor, type ActivityServer } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { useSessionStore } from '../../app/stores/session';
import { useHubarrTheme } from '../../app/theme/controller';
import PageHeader from '../../components/ds/PageHeader.vue';
import SegmentedControl from '../../components/ds/SegmentedControl.vue';
import SectionTabs from './SectionTabs.vue';
import {
  ACTIVITY_ROUTES,
  activitySections,
  sectionLabelKey,
  type ActivitySection,
} from './activity-nav';

const props = defineProps<{
  section: ActivitySection;
  /** Serveurs du filtre ; sans filtre si absent ou s'il n'y en a qu'un. */
  servers?: readonly ActivityServer[] | undefined;
}>();
/** Serveur filtré (`key`), `''` pour tous. */
const server = defineModel<string>('server', { default: '' });
const { t } = useI18n();
const { smAndDown } = useDisplay();
const session = useSessionStore();
const theme = useHubarrTheme();

const sections = computed(() =>
  activitySections({ services: session.services, isAdmin: session.isAdmin, can: session.can }),
);
const options = computed(() => {
  const list = props.servers ?? [];
  if (list.length < 2) return [];
  return [
    { value: '', label: t('activity.servers.all'), dataTest: 'activity-server-all' },
    ...list.map((item) => ({
      value: item.key,
      label: item.name,
      ...(item.kind === null ? {} : { dot: serviceColor(item.kind, theme.dark.value) }),
      dataTest: `activity-server-${item.key}`,
    })),
  ];
});
</script>

<template>
  <PageHeader :title="t('activity.title')" :subtitle="t('activity.subtitle')">
    <template v-if="options.length > 0 && !smAndDown" #default>
      <SegmentedControl
        v-model="server"
        :options="options"
        :aria-label="t('activity.servers.label')"
        tone="background"
        size="large"
        data-test="activity-server"
      />
    </template>
    <template v-if="options.length > 0 && smAndDown" #below>
      <SegmentedControl
        v-model="server"
        :options="options"
        :aria-label="t('activity.servers.label')"
        tone="background"
        size="large"
        block
        class="activity-header__servers"
        data-test="activity-server"
      />
    </template>
  </PageHeader>
  <SectionTabs
    v-if="sections.length > 1"
    :section="section"
    :sections="sections"
    :routes="ACTIVITY_ROUTES"
    label-prefix="activity.nav"
    :label-key="sectionLabelKey"
    data-test="activity-nav"
  />
</template>

<style scoped>
.activity-header__servers {
  margin-top: 12px;
}
</style>
