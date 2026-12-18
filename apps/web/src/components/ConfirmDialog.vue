<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Confirmation d'une action : dialogue sur desktop, bottom sheet sur mobile,
// avec la croix de fermeture commune (sans titre). `focusCancel` place le
// focus sur « Annuler » à l'ouverture (action destructive : schéma « alert
// dialog » de Radix, une validation au clavier par mégarde ne détruit rien),
// sauf si le focus est déjà dans un champ de l'emplacement.
// Habillage Cinéma (design/cinema/DESIGN.md §5) : Annuler en secondaire,
// confirmation pleine (`primary`, ou `error` pour une action destructive).
// Emplacement facultatif sous le message (champ d'une note, par exemple).
import { nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { VBottomSheet, VDialog } from 'vuetify/components';
import DialogTitle from './DialogTitle.vue';

const open = defineModel<boolean>({ required: true });
const props = withDefaults(
  defineProps<{
    message: string;
    confirmLabel?: string | undefined;
    danger?: boolean;
    focusCancel?: boolean;
  }>(),
  {
    confirmLabel: undefined,
    danger: false,
    focusCancel: false,
  },
);
const emit = defineEmits<{ confirm: [] }>();
const { t } = useI18n();
const { smAndDown } = useDisplay();

const EDITABLE = 'input, textarea, select, [contenteditable]';
const card = ref<{ $el: HTMLElement } | null>(null);
const cancel = ref<{ $el: HTMLElement } | null>(null);
watch(open, async (value) => {
  if (!value || !props.focusCancel) return;
  // Après la mise en place du piège à focus du dialogue.
  await nextTick();
  setTimeout(() => {
    // Focus déjà posé dans un champ de l'emplacement (note) : on ne le reprend
    // pas, sinon la saisie commencée part dans « Annuler » et se perd (#586).
    const active = document.activeElement;
    if (active?.matches(EDITABLE) && card.value?.$el.contains(active)) return;
    cancel.value?.$el.focus();
  }, 50);
});

function confirm(): void {
  open.value = false;
  emit('confirm');
}
</script>

<template>
  <component :is="smAndDown ? VBottomSheet : VDialog" v-model="open" max-width="420">
    <v-card ref="card">
      <DialogTitle @close="open = false" />
      <v-card-text class="confirm-dialog__message pt-0">{{ message }}</v-card-text>
      <v-card-text v-if="$slots.default" class="pt-0"><slot /></v-card-text>
      <v-card-actions class="confirm-dialog__actions">
        <v-btn ref="cancel" variant="outlined" data-test="confirm-cancel" @click="open = false">{{
          t('common.action.cancel')
        }}</v-btn>
        <v-btn
          :color="danger ? 'error' : 'primary'"
          variant="flat"
          data-test="confirm"
          @click="confirm"
          >{{ confirmLabel ?? t('common.action.confirm') }}</v-btn
        >
      </v-card-actions>
    </v-card>
  </component>
</template>

<style scoped>
.confirm-dialog__message {
  font-size: 15px;
  white-space: pre-line;
}
.confirm-dialog__actions {
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  padding: 8px 24px 20px;
}
</style>
