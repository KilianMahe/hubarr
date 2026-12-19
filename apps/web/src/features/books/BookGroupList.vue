<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts" generic="Id extends number | string">
// Liste des auteurs ou des séries des onglets Auteurs et Séries de Chaptarr,
// de BookOrbit (#558) et d'Audiobookshelf (#618, identifiants textuels), dans le mode d'affichage choisi : grille ou mur
// d'affiches (`PosterCard`), lignes (`MediaListItem` : auteurs, nombre de
// livres, état, type de média, avancement) ou tableau (colonnes Auteurs et
// État seulement si une entrée en a). Une entrée ouvre sa fiche.
import type { BookViewMode } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import MediaListItem from '../../components/ds/MediaListItem.vue';
import PosterCard from '../../components/ds/PosterCard.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import MediaTypeChip from './MediaTypeChip.vue';
import type { BookGroupItem } from './view-modes';

const props = defineProps<{
  items: readonly BookGroupItem<Id>[];
  mode: BookViewMode;
  /** Affiche carrée (portrait d'auteur BookOrbit, couvertures de livres audio). */
  square?: boolean;
  /** Préfixe des `data-test` : `<testId>-card`, `<testId>-row`, `<testId>-table-row`. */
  testId: string;
}>();
const emit = defineEmits<{ open: [id: Id] }>();
const { t } = useI18n();

const withAuthors = computed(() => props.items.some((item) => item.authors !== null));
const withStatus = computed(() => props.items.some((item) => item.status !== null));
const progressText = (item: BookGroupItem<Id>) => item.status?.label ?? item.progressLabel;
</script>

<template>
  <div
    v-if="mode === 'grid' || mode === 'wall'"
    class="hb-library-grid"
    :class="{ 'hb-library-grid--wall': mode === 'wall' }"
    :data-test="`${testId}-grid`"
  >
    <PosterCard
      v-for="item in items"
      :key="item.id"
      :title="item.title"
      :subtitle="item.subtitle"
      :image="item.image"
      :status="item.status"
      :progress="item.progress"
      :square="square"
      :compact="mode === 'wall'"
      :data-test="`${testId}-card`"
      @open="emit('open', item.id)"
    >
      <template v-if="item.mediaType" #badges>
        <MediaTypeChip :media-type="item.mediaType" overlay />
      </template>
    </PosterCard>
  </div>

  <v-card v-else-if="mode === 'extended'" variant="flat" class="hb-library-list">
    <MediaListItem
      v-for="item in items"
      :key="item.id"
      :title="item.title"
      :image="item.image"
      :square="square"
      :data-test="`${testId}-row`"
      @open="emit('open', item.id)"
    >
      <template #meta>
        <span v-if="item.authors">{{ item.authors }}</span>
        <span class="num">{{ t('books.library.books_count', { count: item.books }) }}</span>
      </template>
      <template #chips>
        <StatusChip v-if="item.status" :label="item.status.title" :color="item.status.color" />
        <MediaTypeChip :media-type="item.mediaType" />
        <span v-if="item.progress !== null" class="book-group__progress" aria-hidden="true">
          <span
            class="book-group__progress-fill"
            :class="`bg-${item.status?.color ?? 'primary'}`"
            :style="{ width: `${item.progress}%` }"
          />
        </span>
        <span v-if="progressText(item)" class="num text-muted">{{ progressText(item) }}</span>
      </template>
    </MediaListItem>
  </v-card>

  <v-card v-else variant="outlined" class="hb-table-card">
    <v-table density="compact" hover>
      <thead>
        <tr>
          <th class="book-group__thumb-col" />
          <th>{{ t('books.table.title') }}</th>
          <th v-if="withAuthors">{{ t('books.table.authors') }}</th>
          <th>{{ t('books.table.books') }}</th>
          <th class="book-group__progress-col">{{ t('books.table.progress') }}</th>
          <th v-if="withStatus">{{ t('books.table.state') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="item in items"
          :key="item.id"
          class="book-group__row"
          :data-test="`${testId}-table-row`"
          @click="emit('open', item.id)"
        >
          <td>
            <img
              v-if="item.image"
              :src="item.image"
              alt=""
              loading="lazy"
              class="book-group__cover"
              :class="{ 'book-group__cover--square': square }"
            />
            <div
              v-else
              class="book-group__cover"
              :class="{ 'book-group__cover--square': square }"
            />
          </td>
          <td class="font-weight-medium">
            <a href="#" class="book-group__link" @click.prevent.stop="emit('open', item.id)">{{
              item.title
            }}</a>
            <MediaTypeChip v-if="item.mediaType" :media-type="item.mediaType" class="ml-2" />
          </td>
          <td v-if="withAuthors" class="text-muted">{{ item.authors ?? '—' }}</td>
          <td class="text-muted num">{{ item.books }}</td>
          <td>
            <div class="book-group__books">
              <span v-if="item.progress !== null" class="book-group__bar" aria-hidden="true">
                <span
                  class="book-group__progress-fill"
                  :class="`bg-${item.status?.color ?? 'primary'}`"
                  :style="{ width: `${item.progress}%` }"
                />
              </span>
              <span class="num">{{ progressText(item) ?? '—' }}</span>
            </div>
          </td>
          <td v-if="withStatus">
            <StatusChip v-if="item.status" :label="item.status.title" :color="item.status.color" />
          </td>
        </tr>
      </tbody>
    </v-table>
  </v-card>
</template>

<style scoped>
.book-group__thumb-col {
  width: 48px;
}
.book-group__progress-col {
  width: 180px;
}
.book-group__row {
  cursor: pointer;
}
.book-group__cover {
  display: block;
  width: 30px;
  height: 45px;
  object-fit: cover;
  border-radius: 4px;
  background: rgb(var(--v-theme-surface-alt));
}
.book-group__cover--square {
  height: 30px;
}
.book-group__link {
  color: inherit;
  text-decoration: none;
}
.book-group__link:hover,
.book-group__link:focus-visible {
  text-decoration: underline;
}
.book-group__books {
  display: flex;
  align-items: center;
  gap: 8px;
}
.book-group__bar,
.book-group__progress {
  position: relative;
  display: inline-block;
  height: 4px;
  border-radius: 2px;
  overflow: hidden;
  background: rgba(var(--v-theme-on-surface), 0.12);
}
.book-group__bar {
  flex: 1;
  height: 6px;
  border-radius: 3px;
}
.book-group__progress {
  width: 64px;
}
.book-group__progress-fill {
  position: absolute;
  inset: 0 auto 0 0;
}
</style>
