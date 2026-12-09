<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Donne la taille de sa case à la carte de widget contenue (`useWidgetSize`),
// sans élément propre : la grille voit toujours une case vide quand la carte
// n'a rien à montrer.
import { provideWidgetSize, type WidgetSize } from './widget-size';

const props = defineProps<{ size: WidgetSize | null }>();
provideWidgetSize(() => props.size);
</script>

<template>
  <slot />
</template>
