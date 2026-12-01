<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Confirmation d'une action : dialogue sur desktop, bottom sheet sur mobile,
// avec la croix de fermeture commune (sans titre). `focusCancel` place le
// focus sur « Annuler » à l'ouverture (action destructive : schéma « alert
// dialog » de Radix, une validation au clavier par mégarde ne détruit rien).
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

const cancel = ref<{ $el: HTMLElement } | null>(null);
watch(open, async (value) => {
  if (!value || !props.focusCancel) return;
  // Après la mise en place du piège à focus du dialogue.
  await nextTick();
  setTimeout(() => cancel.value?.$el.focus(), 50);
});

function confirm(): void {
  open.value = false;
  emit('confirm');
}
</script>

<template>
  <component :is="smAndDown ? VBottomSheet : VDialog" v-model="open" max-width="420">
    <v-card>
      <DialogTitle @close="open = false" />
      <v-card-text class="text-body-large pt-0" style="white-space: pre-line">{{
        message
      }}</v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn ref="cancel" variant="text" data-test="confirm-cancel" @click="open = false">{{
          t('common.action.cancel')
        }}</v-btn>
        <v-btn
          :color="danger ? 'error' : 'service'"
          variant="flat"
          data-test="confirm"
          @click="confirm"
          >{{ confirmLabel ?? t('common.action.confirm') }}</v-btn
        >
      </v-card-actions>
    </v-card>
  </component>
</template>
