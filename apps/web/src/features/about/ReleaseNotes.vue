<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Notes de version d'une release de Hubarr (Markdown assaini, voir
// `release-notes.ts`). Les titres des notes (`### Added`…) restent sous le
// titre de la carte : `h3`, quel que soit leur niveau d'origine.
import { computed } from 'vue';
import { parseReleaseNotes } from './release-notes';
import ReleaseInline from './ReleaseInline.vue';

const props = defineProps<{ markdown: string }>();
const blocks = computed(() => parseReleaseNotes(props.markdown));
</script>

<template>
  <div class="release-notes text-body-medium">
    <template v-for="(block, index) in blocks" :key="index">
      <h3 v-if="block.type === 'heading'" class="text-title-small release-notes__heading">
        <ReleaseInline :nodes="block.children" />
      </h3>
      <ul v-else-if="block.type === 'list'" class="release-notes__list">
        <li v-for="(item, position) in block.items" :key="position">
          <ReleaseInline :nodes="item" />
        </li>
      </ul>
      <p v-else class="release-notes__paragraph"><ReleaseInline :nodes="block.children" /></p>
    </template>
  </div>
</template>

<style scoped>
.release-notes {
  overflow-wrap: anywhere;
}
.release-notes__heading {
  margin: 12px 0 4px;
}
.release-notes__heading:first-child {
  margin-top: 0;
}
.release-notes__list {
  margin: 0 0 8px;
  padding-left: 20px;
}
.release-notes__list li + li {
  margin-top: 6px;
}
.release-notes__paragraph {
  margin: 0 0 8px;
}
.release-notes :deep(code) {
  font-size: 0.9em;
  padding: 0 4px;
  border-radius: 4px;
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.release-notes :deep(a) {
  color: rgb(var(--v-theme-primary));
}
</style>
