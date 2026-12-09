<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// État vide ou d'erreur d'un écran : icône, titre, texte et actions. Variante
// `inline` pour une liste vide dans une carte : plus compacte, icône « boîte
// vide » par défaut. Seule forme d'état vide de l'application. Habillage
// Cinéma (design/cinema/DESIGN.md §5) : icône dans un cercle `accentSoft`,
// titre en Sora.
import { msInbox } from './symbols';

defineProps<{ icon?: string; title: string; text?: string; inline?: boolean }>();
</script>

<template>
  <div class="hb-empty" :class="{ 'hb-empty--inline': inline }" data-test="empty-state">
    <span v-if="icon || inline" class="hb-empty__icon" aria-hidden="true">
      <v-icon :icon="icon ?? msInbox" :size="inline ? 22 : 28" />
    </span>
    <component :is="inline ? 'p' : 'h2'" class="hb-empty__title">
      {{ title }}
    </component>
    <p v-if="text" class="hb-empty__text">{{ text }}</p>
    <div v-if="$slots.default" class="hb-empty__actions">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.hb-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 32px 16px;
  text-align: center;
}
.hb-empty--inline {
  gap: 8px;
  padding: 24px 16px;
}
.hb-empty__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: rgb(var(--v-theme-accent-soft));
  color: rgb(var(--v-theme-on-accent-soft));
}
.hb-empty--inline .hb-empty__icon {
  width: 48px;
  height: 48px;
}
.hb-empty__title {
  margin: 0;
  font-family: var(--hb-font-heading);
  font-size: 20px;
  font-weight: 700;
  line-height: 1.3;
}
.hb-empty--inline .hb-empty__title {
  font-family: inherit;
  font-size: 15px;
}
.hb-empty__text {
  max-width: 32rem;
  margin: 0;
  color: rgb(var(--v-theme-muted));
  font-size: var(--hb-text-body);
}
.hb-empty__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 8px;
}
</style>
