<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Suggestions de Découvrir (Vikunja #298), dans le mode d'affichage choisi
// (`view`, ceux de l'onglet Livres : grille, mur, étendu, tableau) ou, sans
// lui, en lignes sur une à trois colonnes. Une ligne donne : couverture relayée, auteurs, série, narrateurs, durée, date de
// sortie, note, et le livre à l'origine de la suggestion (sauf sur la fiche
// de ce livre, `hideReason`). Un clic ouvre le détail : résumé, toutes les
// raisons (liens vers les fiches), pages publiques Audible et Goodreads, et
// actions (Vikunja #302). `states` : demandes déjà faites, par suggestion.
import type {
  BookorbitDiscoverReason,
  BookorbitDiscoverRequestState,
  BookorbitSuggestion,
  BookViewMode,
} from '@hubarr/shared';
import { computed, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormat } from '../../app/format';
import ResponsiveDialog from '../../components/ResponsiveDialog.vue';
import MediaListItem from '../../components/ds/MediaListItem.vue';
import MetaLine from '../../components/ds/MetaLine.vue';
import PosterCard from '../../components/ds/PosterCard.vue';
import { msHeadphones, msMenuBook, msOpenInNew, msStarFill } from '../../components/symbols';
import MediaTypeChip from '../books/MediaTypeChip.vue';
import BookorbitSuggestionActions from './BookorbitSuggestionActions.vue';
import BookorbitSuggestionMarks from './BookorbitSuggestionMarks.vue';
import BookorbitSuggestionTable from './BookorbitSuggestionTable.vue';
import { DISCOVER_SITE_NAMES, discoverCoverUrl, localToday } from './discover';
import { suggestionKinds } from './discover-criteria';
import { bookorbitBookRoute, bookorbitDuration } from './library';

const props = defineProps<{
  suggestions: readonly BookorbitSuggestion[];
  states?: ReadonlyMap<string, BookorbitDiscoverRequestState>;
  view?: BookViewMode;
  hideReason?: boolean;
}>();
const { t, locale } = useI18n();
const format = useFormat();

const shown = shallowRef<BookorbitSuggestion | null>(null);
/** Suggestion ouverte, à jour après une action ; gardée si elle quitte la liste. */
const opened = computed(
  () => props.suggestions.find((item) => item.key === shown.value?.key) ?? shown.value,
);
const open = ref(false);
function show(suggestion: BookorbitSuggestion): void {
  shown.value = suggestion;
  open.value = true;
}

const oneDecimal = computed(
  () => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1 }),
);
const integer = computed(() => new Intl.NumberFormat(locale.value));

const icon = (suggestion: BookorbitSuggestion) => (suggestion.square ? msHeadphones : msMenuBook);
const reasonText = (reason: BookorbitDiscoverReason) =>
  t(`books.bookorbit.discover.reason.${reason.kind}`, { title: reason.title });
const firstReason = (suggestion: BookorbitSuggestion) =>
  suggestion.reasons[0] === undefined ? null : reasonText(suggestion.reasons[0]);
const ratingText = (suggestion: BookorbitSuggestion) =>
  suggestion.ratings[0] === undefined
    ? null
    : oneDecimal.value.format(suggestion.ratings[0].rating);

/** Date de sortie en badge d'un livre pas encore sorti. */
function upcoming({ releaseDate }: BookorbitSuggestion) {
  return releaseDate !== null && releaseDate > localToday()
    ? { label: format.date(`${releaseDate}T12:00:00Z`) ?? releaseDate, color: 'info' }
    : null;
}

function facts(suggestion: BookorbitSuggestion): string[] {
  const { seriesName, seriesIndex, narrators, releaseDate } = suggestion;
  return [
    seriesName === null
      ? null
      : seriesIndex === null
        ? seriesName
        : t('books.bookorbit.book.series_index', { name: seriesName, index: seriesIndex }),
    narrators.length === 0 ? null : t('books.book.narrator', { name: narrators.join(', ') }),
    bookorbitDuration(suggestion.durationSeconds),
    releaseDate === null ? null : format.date(`${releaseDate}T12:00:00Z`),
  ].filter((fact) => fact !== null);
}
</script>

<template>
  <div>
    <div
      v-if="view === 'grid' || view === 'wall'"
      class="hb-library-grid suggestions-grid"
      :class="{ 'hb-library-grid--wall': view === 'wall' }"
      data-test="bookorbit-suggestion-grid"
    >
      <PosterCard
        v-for="suggestion in suggestions"
        :key="suggestion.key"
        :title="suggestion.title"
        :subtitle="suggestion.authors.join(', ') || null"
        :image="discoverCoverUrl(suggestion.cover)"
        :square="suggestion.square"
        :status="upcoming(suggestion)"
        :compact="view === 'wall'"
        data-test="bookorbit-suggestion"
        @open="show(suggestion)"
      >
        <template #badges>
          <MediaTypeChip
            v-for="kind in suggestionKinds(suggestion)"
            :key="kind"
            :media-type="kind"
            overlay
          />
          <BookorbitSuggestionMarks
            :suggestion="suggestion"
            :state="states?.get(suggestion.key)"
            overlay
          />
        </template>
      </PosterCard>
    </div>
    <BookorbitSuggestionTable
      v-else-if="view === 'table'"
      :suggestions="suggestions"
      :states="states"
      :rating="ratingText"
      :reason="firstReason"
      @open="show"
    />
    <ul v-else class="suggestions" :class="{ 'suggestions--single': view === 'extended' }">
      <li v-for="suggestion in suggestions" :key="suggestion.key" class="suggestions__item">
        <MediaListItem
          :title="suggestion.title"
          :image="discoverCoverUrl(suggestion.cover)"
          :square="suggestion.square"
          data-test="bookorbit-suggestion"
          @open="show(suggestion)"
        >
          <template v-if="suggestion.cover === null" #thumb>
            <span class="suggestions__no-cover"
              ><v-icon :icon="icon(suggestion)" size="22" color="muted"
            /></span>
          </template>
          <template #meta>
            <span v-if="suggestion.authors.length > 0">{{ suggestion.authors.join(', ') }}</span>
            <span v-for="fact in facts(suggestion)" :key="fact">{{ fact }}</span>
            <span
              v-if="suggestion.ratings[0]"
              class="num"
              :aria-label="
                t('books.bookorbit.discover.rating', {
                  rating: oneDecimal.format(suggestion.ratings[0].rating),
                })
              "
              ><v-icon :icon="msStarFill" size="12" color="warning" aria-hidden="true" />{{
                oneDecimal.format(suggestion.ratings[0].rating)
              }}</span
            >
          </template>
          <template
            v-if="view === 'extended' || suggestion.saved || states?.has(suggestion.key)"
            #chips
          >
            <template v-if="view === 'extended'">
              <MediaTypeChip
                v-for="kind in suggestionKinds(suggestion)"
                :key="kind"
                :media-type="kind"
              />
            </template>
            <BookorbitSuggestionMarks
              :suggestion="suggestion"
              :state="states?.get(suggestion.key)"
            />
          </template>
          <div
            v-if="!hideReason && suggestion.reasons[0]"
            class="text-body-small text-truncate"
            data-test="bookorbit-suggestion-reason"
          >
            {{ reasonText(suggestion.reasons[0]) }}
          </div>
        </MediaListItem>
      </li>
    </ul>

    <ResponsiveDialog
      v-model="open"
      :title="opened?.title ?? ''"
      :max-width="620"
      data-test="bookorbit-suggestion-detail"
    >
      <template v-if="opened">
        <div class="d-flex ga-4">
          <v-img
            v-if="opened.cover"
            :src="discoverCoverUrl(opened.cover) ?? ''"
            :width="opened.square ? 112 : 84"
            :aspect-ratio="opened.square ? 1 : 2 / 3"
            cover
            alt=""
            class="flex-grow-0 flex-shrink-0 align-self-start rounded bg-surface-alt"
          />
          <div class="suggestion-detail__body">
            <div v-if="opened.authors.length > 0" class="text-body-large font-weight-medium">
              {{ opened.authors.join(', ') }}
            </div>
            <MetaLine v-if="facts(opened).length > 0">
              <span v-for="fact in facts(opened)" :key="fact">{{ fact }}</span>
            </MetaLine>
            <div
              v-for="rating in opened.ratings"
              :key="rating.source"
              class="text-body-small num mt-1"
            >
              <v-icon :icon="msStarFill" size="14" color="warning" aria-hidden="true" />
              {{
                rating.count === null
                  ? t('books.bookorbit.discover.site_rating', {
                      site: DISCOVER_SITE_NAMES[rating.source],
                      rating: oneDecimal.format(rating.rating),
                    })
                  : t('books.bookorbit.discover.site_rating_count', {
                      site: DISCOVER_SITE_NAMES[rating.source],
                      rating: oneDecimal.format(rating.rating),
                      count: integer.format(rating.count),
                    })
              }}
            </div>
          </div>
        </div>
        <BookorbitSuggestionActions
          :suggestion="opened"
          :state="states?.get(opened.key)"
          @done="open = false"
        />
        <p v-if="opened.description" class="text-body-medium suggestion-detail__text">
          {{ opened.description }}
        </p>
        <ul v-if="opened.reasons.length > 0" class="suggestion-detail__reasons text-body-medium">
          <li v-for="reason in opened.reasons" :key="reason.bookId">
            <router-link
              :to="bookorbitBookRoute(reason.bookId)"
              class="text-link"
              data-test="bookorbit-suggestion-source"
              @click="open = false"
              >{{ reasonText(reason) }}</router-link
            >
          </li>
        </ul>
      </template>
      <template #actions>
        <v-btn
          v-for="link in opened?.links ?? []"
          :key="link.source"
          :href="link.url"
          target="_blank"
          rel="noopener noreferrer"
          variant="tonal"
          :append-icon="msOpenInNew"
          :data-test="`bookorbit-suggestion-${link.source}`"
          >{{
            t('books.bookorbit.discover.open_on', { site: DISCOVER_SITE_NAMES[link.source] })
          }}</v-btn
        >
        <v-btn variant="text" @click="open = false">{{ t('common.action.close') }}</v-btn>
      </template>
    </ResponsiveDialog>
  </div>
</template>

<style scoped>
/* Les badges couvrent une bonne part d'une couverture carrée : le clic les traverse. */
:deep(.poster-card__badges) {
  pointer-events: none;
}
.suggestions {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 380px), 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.suggestions__item {
  display: flex;
  min-width: 0;
  padding: 6px 0;
  overflow: hidden;
  border-radius: var(--hb-radius-card);
  background: rgb(var(--v-theme-surface));
}
/* Affichage étendu : une seule carte, comme l'onglet Livres. */
.suggestions--single {
  grid-template-columns: minmax(0, 1fr);
  gap: 0;
  overflow: hidden;
  border-radius: var(--hb-radius-card);
}
.suggestions--single .suggestions__item {
  border-radius: 0;
}
/* Couvertures carrées et portraits mêlés : légendes alignées. */
.suggestions-grid {
  align-items: end;
}
.suggestions__no-cover {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
}
.suggestion-detail__body {
  min-width: 0;
}
.suggestion-detail__text {
  margin: 16px 0 0;
  white-space: pre-line;
}
.suggestion-detail__reasons {
  display: grid;
  gap: 6px;
  margin: 16px 0 0;
  padding: 0;
  list-style: none;
}
</style>
