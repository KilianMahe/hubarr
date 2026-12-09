<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Ligne de réglage (design/cinema/DESIGN.md §5, `PC-Parametres-Affichage`) :
// titre (15 px 700) et aide (13 px `muted`) à gauche, contrôle dans une
// colonne de 300 px à droite ; lignes séparées par `line`. Sous 960 px, le
// contrôle passe sous le texte, sauf `inline` (interrupteur) : il reste à
// droite. Le contrôle reçoit les identifiants du titre et de l'aide (slot
// `{ labelId, helpId }`) pour s'y rattacher (`aria-labelledby`,
// `aria-describedby`). Classes dans `design-system.css`.
import { useId } from 'vue';

withDefaults(
  defineProps<{
    title: string;
    help?: string | undefined;
    /** Contrôle court (interrupteur) : toujours à droite du texte. */
    inline?: boolean;
  }>(),
  { help: undefined, inline: false },
);
const labelId = useId();
const helpId = useId();
</script>

<template>
  <div class="hb-setting-row" :class="{ 'hb-setting-row--inline': inline }">
    <div class="hb-setting-row__text">
      <div :id="labelId" class="hb-setting-row__title">{{ title }}</div>
      <div v-if="help || $slots.help" :id="helpId" class="hb-setting-row__help">
        <slot name="help">{{ help }}</slot>
      </div>
    </div>
    <div class="hb-setting-row__control">
      <slot :label-id="labelId" :help-id="help || $slots.help ? helpId : undefined" />
    </div>
  </div>
</template>
