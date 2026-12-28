<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Vue tableau de Découvrir (Vikunja #298), comme celle de l'onglet Livres :
// couverture, titre, auteurs, type, durée, date de sortie, note et raison. Un
// clic sur la ligne ouvre le détail.
import type { BookorbitDiscoverRequestState, BookorbitSuggestion } from '@hubarr/shared';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import MediaTypeChip from '../books/MediaTypeChip.vue';
import BookorbitSuggestionMarks from './BookorbitSuggestionMarks.vue';
import { discoverCoverUrl } from './discover';
import { suggestionKinds } from './discover-criteria';
import { bookorbitDuration } from './library';

defineProps<{
  suggestions: readonly BookorbitSuggestion[];
  states: ReadonlyMap<string, BookorbitDiscoverRequestState> | undefined;
  rating: (suggestion: BookorbitSuggestion) => string | null;
  reason: (suggestion: BookorbitSuggestion) => string | null;
}>();
const emit = defineEmits<{ open: [suggestion: BookorbitSuggestion] }>();
const { t } = useI18n();
const format = useFormat();
</script>

<template>
  <v-card variant="outlined" class="hb-table-card">
    <v-table density="compact" class="suggestion-table" hover>
      <thead>
        <tr>
          <th class="suggestion-table__thumb-col" />
          <th>{{ t('books.table.title') }}</th>
          <th>{{ t('books.table.authors') }}</th>
          <th>{{ t('books.table.type') }}</th>
          <th>{{ t('books.table.duration') }}</th>
          <th>{{ t('books.bookorbit.discover.table.release') }}</th>
          <th>{{ t('books.bookorbit.discover.table.rating') }}</th>
          <th>{{ t('books.bookorbit.discover.table.reason') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="suggestion in suggestions"
          :key="suggestion.key"
          class="suggestion-table__row"
          data-test="bookorbit-suggestion"
          @click="emit('open', suggestion)"
        >
          <td>
            <img
              v-if="suggestion.cover"
              :src="discoverCoverUrl(suggestion.cover) ?? undefined"
              alt=""
              loading="lazy"
              class="suggestion-table__cover"
              :class="{ 'suggestion-table__cover--square': suggestion.square }"
            />
            <div v-else class="suggestion-table__cover" />
          </td>
          <td class="font-weight-medium">
            <button
              type="button"
              class="suggestion-table__open"
              @click.stop="emit('open', suggestion)"
            >
              {{ suggestion.title }}
            </button>
            <div class="suggestion-table__marks">
              <BookorbitSuggestionMarks
                :suggestion="suggestion"
                :state="states?.get(suggestion.key)"
              />
            </div>
          </td>
          <td class="text-muted">{{ suggestion.authors.join(', ') || '—' }}</td>
          <td>
            <div class="d-flex ga-1">
              <MediaTypeChip
                v-for="kind in suggestionKinds(suggestion)"
                :key="kind"
                :media-type="kind"
              />
            </div>
          </td>
          <td class="text-muted num text-no-wrap">
            {{ bookorbitDuration(suggestion.durationSeconds) ?? '—' }}
          </td>
          <td class="text-muted num">
            {{
              suggestion.releaseDate === null
                ? '—'
                : format.date(`${suggestion.releaseDate}T12:00:00Z`)
            }}
          </td>
          <td class="text-muted num">{{ rating(suggestion) ?? '—' }}</td>
          <td class="text-muted" data-test="bookorbit-suggestion-reason">
            {{ reason(suggestion) ?? '—' }}
          </td>
        </tr>
      </tbody>
    </v-table>
  </v-card>
</template>

<style scoped>
.suggestion-table__thumb-col {
  width: 48px;
}
.suggestion-table__row {
  cursor: pointer;
}
.suggestion-table__cover {
  display: block;
  width: 30px;
  height: 45px;
  object-fit: cover;
  border-radius: 4px;
  background: rgb(var(--v-theme-surface-alt));
}
.suggestion-table__cover--square {
  height: 30px;
}
.suggestion-table__marks {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.suggestion-table__marks:not(:empty) {
  padding-block: 4px;
}
.suggestion-table__open {
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.suggestion-table__open:hover,
.suggestion-table__open:focus-visible {
  text-decoration: underline;
}
</style>
