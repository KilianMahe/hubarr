<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// En-tête commun des dialogues et bottom sheets : titre (texte ou slot) et
// croix de fermeture à droite, toujours présente, pour fermer de la même façon
// partout (desktop comme mobile). `large` : titre en Sora 20 et Fermer rond de
// 44 px (fenêtres d'administration, design/cinema/DESIGN.md §4 Indexeurs,
// `B2-Indexeur-Edit`).
import { msClose } from './symbols';
import { useI18n } from 'vue-i18n';

defineProps<{
  title?: string | undefined;
  titleClass?: string | undefined;
  large?: boolean;
}>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
</script>

<template>
  <div
    class="dialog-title d-flex ga-2"
    :class="large ? 'dialog-title--large' : 'align-start pt-3 ps-6 pe-3'"
  >
    <div
      class="dialog-title__text text-wrap flex-grow-1"
      :class="[large ? 'dialog-title__text--large' : 'text-title-large pt-2', titleClass]"
    >
      <slot>{{ title }}</slot>
    </div>
    <v-btn
      :icon="msClose"
      :size="large ? 'default' : 'small'"
      :variant="large ? 'outlined' : 'text'"
      class="flex-shrink-0"
      :aria-label="t('common.action.close')"
      data-test="dialog-close"
      @click="emit('close')"
    />
  </div>
</template>

<style scoped>
.dialog-title__text {
  min-width: 0;
  overflow-wrap: anywhere;
}
.dialog-title--large {
  align-items: center;
  padding: 14px 20px 6px;
}
.dialog-title__text--large {
  font-family: var(--hb-font-heading);
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.3;
}
</style>
