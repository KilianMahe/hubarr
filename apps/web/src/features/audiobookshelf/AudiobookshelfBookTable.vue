<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Vue tableau de l'onglet Livres d'Audiobookshelf (#618), comme celle de
// BookOrbit : couverture, titre (lien vers la fiche), auteurs, narrateurs,
// durée, état d'écoute et avancement. Un clic sur la ligne ouvre la fiche.
import type { AudiobookshelfLibraryBook } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import StatusChip from '../../components/ds/StatusChip.vue';
import { formatBookDuration } from '../books/books';
import { audiobookshelfCover } from './audiobookshelf-api';
import { audiobookshelfBookRoute, listenStatusChip } from './library';

defineProps<{ books: readonly AudiobookshelfLibraryBook[] }>();
const emit = defineEmits<{ open: [book: AudiobookshelfLibraryBook] }>();
const { t } = useI18n();
const duration = (book: AudiobookshelfLibraryBook) =>
  formatBookDuration(Math.round(book.durationSeconds / 60)) ?? '—';
</script>

<template>
  <v-card variant="outlined" class="hb-table-card">
    <v-table density="compact" class="abs-table" hover>
      <thead>
        <tr>
          <th class="abs-table__thumb-col" />
          <th>{{ t('books.table.title') }}</th>
          <th>{{ t('books.table.authors') }}</th>
          <th>{{ t('books.table.narrators') }}</th>
          <th>{{ t('books.table.duration') }}</th>
          <th>{{ t('books.table.listening') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="book in books"
          :key="book.id"
          class="abs-table__row"
          data-test="audiobookshelf-table-row"
          @click="emit('open', book)"
        >
          <td>
            <img
              v-if="book.hasCover"
              :src="audiobookshelfCover(book) ?? undefined"
              alt=""
              loading="lazy"
              class="abs-table__cover"
            />
            <div v-else class="abs-table__cover" />
          </td>
          <td class="font-weight-medium">
            <RouterLink
              :to="audiobookshelfBookRoute(book.id)"
              class="abs-table__link"
              @click.stop
              >{{ book.title }}</RouterLink
            >
          </td>
          <td class="text-muted">{{ book.author ?? '—' }}</td>
          <td class="text-muted">{{ book.narrator ?? '—' }}</td>
          <td class="text-muted num">{{ duration(book) }}</td>
          <td>
            <div class="abs-table__listening">
              <StatusChip
                v-if="listenStatusChip(book.status)"
                :label="t(`books.audiobookshelf.status.${book.status}`)"
                :color="listenStatusChip(book.status)?.color"
              />
              <span
                v-if="book.status === 'in_progress' && book.progress !== null"
                class="num text-muted"
                >{{ `${String(Math.round(book.progress))} %` }}</span
              >
              <span v-if="book.status === 'not_started'" class="text-muted">—</span>
            </div>
          </td>
        </tr>
      </tbody>
    </v-table>
  </v-card>
</template>

<style scoped>
.abs-table__thumb-col {
  width: 48px;
}
.abs-table__row {
  cursor: pointer;
}
.abs-table__cover {
  display: block;
  width: 30px;
  height: 30px;
  object-fit: cover;
  border-radius: 4px;
  background: rgb(var(--v-theme-surface-alt));
}
.abs-table__link {
  color: inherit;
  text-decoration: none;
}
.abs-table__link:hover,
.abs-table__link:focus-visible {
  text-decoration: underline;
}
.abs-table__listening {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
