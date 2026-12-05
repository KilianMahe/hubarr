<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Affiche agrandissable (ticket #204) : la vignette est un bouton qui ouvre
// l'affiche en grand dans un dialogue sur fond assombri, ajustée à la fenêtre
// (desktop comme mobile). Fermeture au clic, par Échap ou par le bouton
// « Fermer » ; le focus revient à la vignette à la fermeture.
import { ref, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { msClose } from '../symbols';

defineProps<{
  /** Vignette affichée dans la fiche. */
  src: string;
  /** Affiche en grande taille (dialogue). */
  large: string;
  /** Titre du média (libellés accessibles). */
  title: string;
}>();
const { t } = useI18n();
const open = ref(false);
const trigger = useTemplateRef<HTMLButtonElement>('trigger');
</script>

<template>
  <button
    ref="trigger"
    type="button"
    class="poster-zoom__trigger"
    aria-haspopup="dialog"
    :aria-expanded="open"
    :aria-label="t('media.detail.posterZoom.open', { title })"
    :title="t('media.detail.posterZoom.open', { title })"
    data-test="poster-zoom"
    @click="open = true"
  >
    <img :src="src" alt="" />
  </button>
  <v-dialog
    v-model="open"
    width="auto"
    max-width="none"
    :opacity="0.85"
    transition="fade-transition"
    content-class="poster-zoom"
    :aria-label="t('media.detail.posterZoom.dialog', { title })"
    @after-leave="trigger?.focus()"
  >
    <div class="poster-zoom__frame" data-test="poster-zoom-dialog" @click="open = false">
      <img :src="large" :alt="title" class="poster-zoom__image" />
      <v-btn
        :icon="msClose"
        color="surface"
        size="small"
        class="poster-zoom__close"
        :aria-label="t('common.action.close')"
        :title="t('common.action.close')"
        data-test="dialog-close"
        @click.stop="open = false"
      />
    </div>
  </v-dialog>
</template>

<style scoped>
.poster-zoom__trigger {
  display: block;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background: none;
  cursor: zoom-in;
}
.poster-zoom__trigger:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: -2px;
}
.poster-zoom__trigger img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.poster-zoom__frame {
  position: relative;
  cursor: zoom-out;
}
/* Affiche ajustée à la fenêtre, marges comprises, sans déformation. */
.poster-zoom__image {
  display: block;
  max-width: calc(100vw - 48px);
  max-height: calc(100dvh - 48px);
  border-radius: 14px;
  object-fit: contain;
}
.poster-zoom__close {
  position: absolute;
  top: 8px;
  right: 8px;
}
</style>
