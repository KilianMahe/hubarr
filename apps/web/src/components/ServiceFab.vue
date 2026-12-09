<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Bouton d'action flottant de la page sur mobile (design/cinema/DESIGN.md §3,
// `captures/B2-Indexeurs-*.png`) : rond de 56 px `primary`, à 20 px de la
// droite, au-dessus du dock (`aboveNav`) ou à 20 px du bas sans dock. Avec des
// actions, il devient un speed-dial (fiches film et série) : les actions
// s'empilent au-dessus, libellées.
import { msClose } from './symbols';
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { FabAction, FabSpec } from '../app/service-chrome';

const props = defineProps<{ fab: FabSpec; aboveNav?: boolean }>();
const { t } = useI18n();
const open = ref(false);

function run(action: FabAction): void {
  open.value = false;
  action.onClick();
}
</script>

<template>
  <div class="service-fab" :class="{ 'service-fab--above-nav': aboveNav }">
    <v-speed-dial
      v-if="props.fab.actions && props.fab.actions.length > 0"
      v-model="open"
      location="top end"
      transition="slide-y-reverse-transition"
    >
      <template #activator="{ props: activator }">
        <v-btn
          v-bind="activator"
          :icon="open ? msClose : props.fab.icon"
          color="primary"
          variant="flat"
          class="service-fab__btn"
          :aria-label="open ? t('common.action.close') : props.fab.label"
          :aria-expanded="open"
          :data-test="props.fab.testId ?? 'service-fab'"
        />
      </template>
      <v-btn
        v-for="action in props.fab.actions"
        :key="action.label"
        :prepend-icon="action.icon"
        :color="action.color ?? 'surface-alt'"
        rounded="pill"
        variant="flat"
        elevation="4"
        class="service-fab__action"
        :data-test="action.testId"
        @click="run(action)"
        >{{ action.label }}</v-btn
      >
    </v-speed-dial>
    <v-btn
      v-else
      :icon="props.fab.icon"
      color="primary"
      variant="flat"
      class="service-fab__btn"
      :aria-label="props.fab.label"
      :title="props.fab.label"
      :data-test="props.fab.testId ?? 'service-fab'"
      @click="props.fab.onClick?.()"
    />
  </div>
</template>

<style scoped>
.service-fab {
  position: fixed;
  right: var(--hb-dock-inset);
  bottom: calc(20px + env(safe-area-inset-bottom, 0px));
  z-index: 1004;
  display: flex;
  align-items: center;
  justify-content: center;
}
/* Au-dessus du dock : 98 px du bas (18 + 64 + 16), plus la zone sûre. */
.service-fab--above-nav {
  bottom: var(--hb-dock-space);
}
.service-fab__btn.v-btn {
  width: var(--hb-fab-size);
  height: var(--hb-fab-size);
  border-radius: 50%;
  box-shadow: var(--hb-shadow-floating-small);
}
.service-fab__action {
  text-transform: none;
  letter-spacing: normal;
}
</style>
