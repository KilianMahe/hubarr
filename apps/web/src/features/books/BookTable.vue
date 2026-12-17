<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Vue tableau de la page Livres de Chaptarr (#558), comme celle des films :
// couverture, titre, auteur, année, type de média, taille, état. Un clic sur
// la ligne ouvre la fiche.
import type { Book } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import StatusChip from '../../components/ds/StatusChip.vue';
import { bookImageUrl } from './books-api';
import { BOOK_STATE_COLORS, bookState, yearOf } from './books';
import MediaTypeChip from './MediaTypeChip.vue';

defineProps<{ books: readonly Book[]; now: number }>();
const emit = defineEmits<{ open: [id: number] }>();
const { t } = useI18n();
const format = useFormat();
</script>

<template>
  <v-card variant="outlined" class="hb-table-card">
    <v-table density="compact" class="book-table" hover>
      <thead>
        <tr>
          <th class="book-table__thumb-col" />
          <th>{{ t('books.table.title') }}</th>
          <th>{{ t('books.table.author') }}</th>
          <th>{{ t('books.table.year') }}</th>
          <th>{{ t('books.table.type') }}</th>
          <th>{{ t('books.table.size') }}</th>
          <th>{{ t('books.table.state') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="book in books"
          :key="book.id"
          class="book-table__row"
          data-test="book-table-row"
          @click="emit('open', book.id)"
        >
          <td>
            <img
              v-if="book.cover"
              :src="bookImageUrl('book', book.id, book.cover, 250) ?? undefined"
              alt=""
              loading="lazy"
              class="book-table__cover"
            />
            <div v-else class="book-table__cover" />
          </td>
          <td class="font-weight-medium">
            <a href="#" class="book-table__link" @click.prevent.stop="emit('open', book.id)">{{
              book.title
            }}</a>
          </td>
          <td class="text-muted">{{ book.authorName ?? '—' }}</td>
          <td class="text-muted num">{{ yearOf(book.releaseDate) ?? '—' }}</td>
          <td>
            <MediaTypeChip v-if="book.mediaType" :media-type="book.mediaType" />
            <span v-else class="text-muted">—</span>
          </td>
          <td class="text-muted num">
            {{ book.sizeOnDisk > 0 ? format.bytes(book.sizeOnDisk) : '—' }}
          </td>
          <td>
            <StatusChip
              :label="t(`books.state.${bookState(book, now)}`)"
              :color="BOOK_STATE_COLORS[bookState(book, now)]"
            />
          </td>
        </tr>
      </tbody>
    </v-table>
  </v-card>
</template>

<style scoped>
.book-table__thumb-col {
  width: 48px;
}
.book-table__row {
  cursor: pointer;
}
.book-table__cover {
  display: block;
  width: 30px;
  height: 45px;
  object-fit: cover;
  border-radius: 4px;
  background: rgb(var(--v-theme-surface-alt));
}
.book-table__link {
  color: inherit;
  text-decoration: none;
}
.book-table__link:hover,
.book-table__link:focus-visible {
  text-decoration: underline;
}
</style>
