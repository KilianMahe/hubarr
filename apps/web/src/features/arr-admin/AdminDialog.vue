<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Dialogue d'édition des pages d'administration (P3b) : plein écran sur
// mobile, contenu défilant, message d'erreur en tête, actions en pied
// (Annuler et Enregistrer, plus les actions propres au formulaire).
// Cinéma (design/cinema/DESIGN.md §4 Indexeurs, `B2-Indexeur-Edit`) : titre
// en Sora 20 et Fermer rond ; fenêtre de 720 px sur PC, plein écran sur
// `surface` sur mobile avec un pied fixe de 84 px ; Enregistrer en primaire
// pour tous les services (un seul accent).
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import DialogTitle from '../../components/DialogTitle.vue';

const open = defineModel<boolean>({ required: true });
withDefaults(
  defineProps<{
    title: string;
    error?: string | null;
    saving?: boolean;
    saveLabel?: string | undefined;
    maxWidth?: number;
    /** Masque le bouton Enregistrer (dialogue en lecture seule). */
    hideSave?: boolean;
  }>(),
  { error: null, saving: false, saveLabel: undefined, maxWidth: 720, hideSave: false },
);
const emit = defineEmits<{ save: [] }>();
const { t } = useI18n();
const { smAndDown } = useDisplay();
</script>

<template>
  <v-dialog
    v-model="open"
    :fullscreen="smAndDown"
    :max-width="smAndDown ? undefined : maxWidth"
    scrollable
  >
    <v-card class="admin-dialog" data-test="arr-admin-dialog">
      <DialogTitle :title="title" large @close="open = false" />
      <v-card-text class="admin-dialog__body">
        <v-alert
          v-if="error"
          type="error"
          variant="tonal"
          density="compact"
          class="mb-4"
          data-test="arr-admin-dialog-error"
          >{{ error }}</v-alert
        >
        <slot />
      </v-card-text>
      <v-divider />
      <v-card-actions
        class="admin-dialog__actions"
        :class="{ 'admin-dialog__actions--mobile': smAndDown }"
      >
        <slot name="extra" />
        <v-spacer />
        <v-btn variant="text" data-test="arr-admin-dialog-cancel" @click="open = false">{{
          t('common.action.cancel')
        }}</v-btn>
        <v-btn
          v-if="!hideSave"
          color="primary"
          variant="flat"
          :loading="saving"
          data-test="arr-admin-dialog-save"
          @click="emit('save')"
          >{{ saveLabel ?? t('common.action.save') }}</v-btn
        >
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.admin-dialog__body {
  padding: 12px 20px 20px;
}
.admin-dialog__actions {
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 20px;
}
/* Pied fixe de 84 px (mobile) : boutons de 48 px. */
.admin-dialog__actions--mobile {
  flex-wrap: nowrap;
  min-height: 84px;
  padding-bottom: calc(12px + env(safe-area-inset-bottom));
}
.admin-dialog__actions > :deep(.v-btn) {
  margin-inline-start: 0;
}
</style>
