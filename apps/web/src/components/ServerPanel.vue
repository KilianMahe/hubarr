<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Onglet « Serveur » d'un service (P5b.4, D131) : pastille, nom et version du
// service, compteurs de la bibliothèque, puis ses pages d'administration et ses
// commandes en cartes de listes d'actions. Une commande peut demander confirmation.
// Habillage Cinéma : tuiles de chiffres (`StatTile`) et cartes de navigation
// de la page Plus (`.hb-nav-card*`).
import type { ServiceId } from '@hubarr/shared';
import { msChevronRight } from './symbols';
import { reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import ConfirmDialog from './ConfirmDialog.vue';
import StatTile from './ds/StatTile.vue';
import ServiceLogo from '../features/settings/ServiceLogo.vue';
import type { ServerGroup, ServerItem, ServerStat } from './server-panel';

defineProps<{
  service: ServiceId;
  title: string;
  version?: string | null;
  stats?: ServerStat[] | null;
  groups: ServerGroup[];
}>();
const { t } = useI18n();
const busy = reactive<Record<string, boolean>>({});
const pending = ref<ServerItem | null>(null);
const confirmOpen = ref(false);

async function execute(item: ServerItem): Promise<void> {
  if (!item.run || busy[item.id]) return;
  busy[item.id] = true;
  try {
    await item.run();
  } finally {
    busy[item.id] = false;
  }
}
function onClick(item: ServerItem): void {
  if (!item.run) return;
  if (item.confirm) {
    pending.value = item;
    confirmOpen.value = true;
    return;
  }
  void execute(item);
}
function onConfirm(): void {
  if (pending.value) void execute(pending.value);
}
</script>

<template>
  <section class="server-panel" data-test="server-panel">
    <div class="server-panel__head">
      <ServiceLogo :service="service" :size="56" />
      <h2 class="server-panel__title mt-3">{{ title }}</h2>
      <p v-if="version" class="text-body-medium text-muted num" data-test="server-version">
        {{ t('server.version', { version }) }}
      </p>
    </div>
    <div v-if="stats && stats.length > 0" class="hb-stat-row" data-test="server-stats">
      <StatTile
        v-for="stat in stats"
        :key="stat.label"
        :value="stat.value"
        :unit="stat.unit"
        :label="stat.label"
        wrap
        dense
      />
    </div>
    <div class="hb-nav-cards">
      <section v-for="(group, index) in groups" :key="index" class="hb-nav-card__section">
        <h3 v-if="group.title" :id="`server-group-${index}`" class="hb-nav-card__title">
          {{ group.title }}
        </h3>
        <ul
          class="hb-nav-card__card"
          :aria-labelledby="group.title ? `server-group-${index}` : undefined"
        >
          <li v-for="item in group.items" :key="item.id">
            <router-link
              v-if="item.to"
              :to="item.to"
              class="hb-nav-card__row"
              :data-test="`server-item-${item.id}`"
            >
              <span class="hb-nav-card__icon"><v-icon :icon="item.icon" size="18" /></span>
              <span class="hb-nav-card__label">{{ item.label }}</span>
              <v-icon :icon="msChevronRight" size="18" class="hb-nav-card__chevron" />
            </router-link>
            <button
              v-else
              type="button"
              class="hb-nav-card__row"
              :disabled="busy[item.id] === true"
              :aria-busy="busy[item.id] === true"
              :data-test="`server-item-${item.id}`"
              @click="onClick(item)"
            >
              <span class="hb-nav-card__icon"><v-icon :icon="item.icon" size="18" /></span>
              <span class="hb-nav-card__label">{{ item.label }}</span>
              <v-progress-circular
                v-if="busy[item.id]"
                indeterminate
                size="18"
                width="2"
                color="primary"
              />
            </button>
          </li>
        </ul>
      </section>
    </div>
    <ConfirmDialog v-model="confirmOpen" :message="pending?.confirm ?? ''" @confirm="onConfirm" />
  </section>
</template>

<style scoped>
/* Colonne de 720 px au plus (design/cinema/DESIGN.md §4 bis : cartes de
   navigation de la page Plus, tuiles de l'Accueil). */
.server-panel {
  max-width: 720px;
  margin: 0 auto;
}
.server-panel__head {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin: 8px 0 20px;
  text-align: center;
}
.server-panel__title {
  margin: 0;
  font-family: var(--hb-font-heading);
  font-size: 22px;
  font-weight: 700;
}
.server-panel__head p {
  margin: 0;
}
.hb-nav-card__row:disabled {
  cursor: progress;
  opacity: 0.6;
}
</style>
