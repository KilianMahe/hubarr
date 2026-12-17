<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Vue tableau de l'onglet Livres de BookOrbit (#558), comme celle de
// Chaptarr : couverture, titre (lien vers la fiche), auteurs, année, type,
// état de lecture et avancement. Un clic sur la ligne ouvre la fiche.
import type { BookorbitLibraryBook } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import StatusChip from '../../components/ds/StatusChip.vue';
import MediaTypeChip from '../books/MediaTypeChip.vue';
import { bookorbitAuthors, bookorbitCover } from './bookorbit-api';
import { bookorbitBookRoute, readStatusChip } from './library';

defineProps<{ books: readonly BookorbitLibraryBook[] }>();
const emit = defineEmits<{ open: [book: BookorbitLibraryBook] }>();
const { t } = useI18n();
</script>

<template>
  <v-card variant="outlined" class="hb-table-card">
    <v-table density="compact" class="bookorbit-table" hover>
      <thead>
        <tr>
          <th class="bookorbit-table__thumb-col" />
          <th>{{ t('books.table.title') }}</th>
          <th>{{ t('books.table.authors') }}</th>
          <th>{{ t('books.table.year') }}</th>
          <th>{{ t('books.table.type') }}</th>
          <th>{{ t('books.table.reading') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="book in books"
          :key="book.id"
          class="bookorbit-table__row"
          data-test="bookorbit-table-row"
          @click="emit('open', book)"
        >
          <td>
            <img
              v-if="book.hasCover"
              :src="bookorbitCover(book) ?? undefined"
              alt=""
              loading="lazy"
              class="bookorbit-table__cover"
            />
            <div v-else class="bookorbit-table__cover" />
          </td>
          <td class="font-weight-medium">
            <RouterLink
              :to="bookorbitBookRoute(book.id)"
              class="bookorbit-table__link"
              @click.stop
              >{{ book.title }}</RouterLink
            >
          </td>
          <td class="text-muted">{{ bookorbitAuthors(book) ?? '—' }}</td>
          <td class="text-muted num">{{ book.publishedYear ?? '—' }}</td>
          <td><MediaTypeChip :media-type="book.kind" /></td>
          <td>
            <div class="bookorbit-table__reading">
              <StatusChip
                v-if="readStatusChip(book.readStatus)"
                :label="t(`books.bookorbit.status.${book.readStatus}`)"
                :color="readStatusChip(book.readStatus)?.color"
              />
              <span v-if="book.progress !== null && book.progress > 0" class="num text-muted">{{
                `${String(Math.round(book.progress))} %`
              }}</span>
              <span
                v-if="
                  readStatusChip(book.readStatus) === null &&
                  (book.progress === null || book.progress === 0)
                "
                class="text-muted"
                >—</span
              >
            </div>
          </td>
        </tr>
      </tbody>
    </v-table>
  </v-card>
</template>

<style scoped>
.bookorbit-table__thumb-col {
  width: 48px;
}
.bookorbit-table__row {
  cursor: pointer;
}
.bookorbit-table__cover {
  display: block;
  width: 30px;
  height: 45px;
  object-fit: cover;
  border-radius: 4px;
  background: rgb(var(--v-theme-surface-alt));
}
.bookorbit-table__link {
  color: inherit;
  text-decoration: none;
}
.bookorbit-table__link:hover,
.bookorbit-table__link:focus-visible {
  text-decoration: underline;
}
.bookorbit-table__reading {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
