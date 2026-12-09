<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte d'un groupe de réglages (design/cinema/DESIGN.md §4 Paramètres,
// `PC-Parametres-Affichage`) : pastille d'icône de 34 px (`surfaceActive` /
// `info`), titre en Sora 17, description facultative, actions à droite de
// l'en-tête (slot `actions`), puis les lignes (`SettingRow`) ou tout autre
// contenu. Rayon 24, padding 18 22 6 sur PC, 16 sur mobile.
import { useId } from 'vue';

defineProps<{
  title: string;
  icon?: string | undefined;
  description?: string | undefined;
  /** Variante danger (réinitialisation) : titre et pastille en `error`. */
  danger?: boolean;
}>();
const titleId = useId();
</script>

<template>
  <section
    class="hb-settings-card"
    :class="{ 'hb-settings-card--danger': danger }"
    :aria-labelledby="titleId"
  >
    <header class="hb-settings-card__head">
      <span v-if="icon" class="hb-settings-card__icon" aria-hidden="true"
        ><v-icon :icon="icon" size="18"
      /></span>
      <h3 :id="titleId" class="hb-settings-card__title">{{ title }}</h3>
      <div v-if="$slots.actions" class="hb-settings-card__actions"><slot name="actions" /></div>
    </header>
    <p v-if="description" class="hb-settings-card__description">{{ description }}</p>
    <div class="hb-settings-card__body"><slot /></div>
  </section>
</template>
