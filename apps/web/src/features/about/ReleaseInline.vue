<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Éléments en ligne des notes de version (texte, gras, italique, code, liens
// `https://` seulement) : rendu par composants, sans `v-html`.
import type { Inline } from './release-notes';

defineProps<{ nodes: Inline[] }>();
</script>

<template>
  <template v-for="(node, index) in nodes" :key="index">
    <template v-if="node.type === 'text'">{{ node.text }}</template>
    <strong v-else-if="node.type === 'strong'"><ReleaseInline :nodes="node.children" /></strong>
    <em v-else-if="node.type === 'em'"><ReleaseInline :nodes="node.children" /></em>
    <code v-else-if="node.type === 'code'" class="code">{{ node.text }}</code>
    <a v-else :href="node.href" target="_blank" rel="noopener noreferrer"
      ><ReleaseInline :nodes="node.children"
    /></a>
  </template>
</template>
