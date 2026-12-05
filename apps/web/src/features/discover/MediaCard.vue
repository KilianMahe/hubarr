<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte d'un titre TMDB (refonte « Salle de contrôle », DESIGN.md §4
// Découvrir) : affiche 2:3 avec l'état en bibliothèque en pastille (point +
// libellé, « Absent » hors bibliothèque) et le compte à rebours avant la
// sortie ; sous l'affiche, le titre puis l'année et la note en mono.
// L'étoile de la watchlist et l'ajout (titre absent, droit d'écriture) sont
// en haut à droite, au survol sur ordinateur ; sur écran tactile, ils restent
// dans la fiche (l'affiche n'en porte qu'une étoile pleine si le titre est suivi).
// Sans droit d'ajout, « Demander » (Seerr, niveau `request`) prend sa place.
// Recommandation personnelle (lot 31) : « Parce que tu as regardé… » en
// info-bulle de l'affiche. Un clic ouvre la fiche.
import type { TmdbCard } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import StatusDot from '../../components/ds/StatusDot.vue';
import { msAdd, msMovie, msSend, msStar, msStarFill, msTv } from '../../components/symbols';
import { openQuickAdd } from '../../app/overlays';
import { isConfigured } from '../../app/services';
import { useSessionStore } from '../../app/stores/session';
import { cardStatus, countdownDays } from './discover-api';
import { BECAUSE_SHOWN } from './recommendations';
import SeerrRequestDialog from './SeerrRequestDialog.vue';
import { posterPathOf, useWatchlist } from './useWatchlist';

const props = defineProps<{
  card: TmdbCard;
  width?: number | string | undefined;
  /** Titres regardés qui recommandent celui-ci (recommandations personnelles). */
  because?: readonly string[] | undefined;
}>();
const emit = defineEmits<{ open: [card: TmdbCard] }>();
const { t, n, locale } = useI18n();
const session = useSessionStore();
const watchlist = useWatchlist();

const inWatchlist = computed(() => watchlist.has(props.card.type, props.card.id));
const countdown = computed(() => countdownDays(props.card.release));
const status = computed(() => cardStatus(props.card));
const reason = computed(() =>
  props.because?.length
    ? t('decouverte.card.because', {
        titles: new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(
          props.because.slice(0, BECAUSE_SHOWN),
        ),
      })
    : null,
);
const canAdd = computed(
  () =>
    !props.card.inLibrary &&
    session.can(props.card.type === 'tv' ? 'sonarr' : 'radarr', null, 'write'),
);
/** Demande Seerr (lot 7) : sans droit d'ajout, titre absent et pas encore demandé. */
const canRequest = computed(
  () =>
    !canAdd.value &&
    !props.card.inLibrary &&
    props.card.requested !== true &&
    isConfigured(session.services, 'seerr') &&
    session.can('seerr', null, 'request'),
);
const requestOpen = ref(false);
const meta = computed(() =>
  [
    props.card.year ? String(props.card.year) : null,
    props.card.vote && props.card.vote > 0
      ? n(props.card.vote, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
      : null,
  ]
    .filter((part) => part !== null)
    .join(' · '),
);

function star(): void {
  watchlist.toggle({
    id: props.card.id,
    type: props.card.type,
    title: props.card.title,
    posterPath: posterPathOf(props.card.poster),
    vote: props.card.vote,
    year: props.card.year,
  });
}
</script>

<template>
  <div
    class="media-card"
    :style="width ? { width: `${width}px`, flex: 'none' } : undefined"
    :data-test="`media-card-${card.type}-${card.id}`"
  >
    <div class="media-card__poster">
      <button
        type="button"
        class="media-card__open"
        :aria-label="card.title"
        :aria-description="reason ?? undefined"
        data-test="media-card-open"
        @click="emit('open', card)"
      >
        <v-tooltip v-if="reason" activator="parent" location="bottom" :text="reason" />
        <v-img :src="card.poster ?? ''" :aspect-ratio="2 / 3" cover class="bg-surface-alt">
          <template #placeholder>
            <div class="d-flex align-center justify-center fill-height">
              <v-icon :icon="card.type === 'tv' ? msTv : msMovie" size="32" />
            </div>
          </template>
          <template #error>
            <div class="d-flex align-center justify-center fill-height">
              <v-icon :icon="card.type === 'tv' ? msTv : msMovie" size="32" />
            </div>
          </template>
        </v-img>
      </button>
      <span v-if="countdown !== null" class="media-card__chip media-card__countdown mono">{{
        t('decouverte.card.countdown', { days: countdown })
      }}</span>
      <span class="media-card__chip media-card__status" data-test="lib-status">
        <StatusDot :status="status.kind" :label="t(status.key)" />
      </span>
      <div
        v-if="watchlist.editable.value || canAdd || canRequest"
        class="media-card__actions"
        :class="{ 'media-card__actions--pinned': inWatchlist }"
      >
        <v-btn
          v-if="watchlist.editable.value"
          :icon="inWatchlist ? msStarFill : msStar"
          size="x-small"
          variant="flat"
          :color="inWatchlist ? 'warning' : 'surface'"
          :aria-label="
            t(inWatchlist ? 'decouverte.modal.in_watchlist' : 'decouverte.modal.watchlist')
          "
          :aria-pressed="inWatchlist"
          data-test="watchlist-star"
          @click.stop="star"
        />
        <v-btn
          v-if="canAdd"
          :icon="msAdd"
          size="x-small"
          variant="flat"
          color="primary"
          :aria-label="t('decouverte.action.add')"
          data-test="quick-add"
          @click.stop="openQuickAdd({ tmdb: { type: card.type, id: card.id } })"
        />
        <v-btn
          v-if="canRequest"
          :icon="msSend"
          size="x-small"
          variant="flat"
          color="primary"
          :aria-label="t('decouverte.request.action')"
          data-test="quick-request"
          @click.stop="requestOpen = true"
        />
      </div>
    </div>
    <div class="media-card__title text-truncate" :title="card.title">{{ card.title }}</div>
    <div v-if="meta" class="media-card__meta mono">{{ meta }}</div>
    <SeerrRequestDialog
      v-if="canRequest && requestOpen"
      :id="card.id"
      v-model="requestOpen"
      :type="card.type"
      :title="card.title"
    />
  </div>
</template>

<style scoped>
.media-card {
  min-width: 0;
}
.media-card__poster {
  position: relative;
  overflow: hidden;
  border-radius: 12px;
}
.media-card__open {
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}
.media-card__open:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: -2px;
  border-radius: 12px;
}
.media-card__chip {
  position: absolute;
  max-width: calc(100% - 16px);
  padding: 2px 8px;
  border-radius: 6px;
  background: rgba(11, 12, 14, 0.82);
  color: #ecedef;
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;
  pointer-events: none;
}
.media-card__status {
  bottom: 8px;
  left: 8px;
}
.media-card__countdown {
  top: 8px;
  left: 8px;
  color: #f5b544;
}
.media-card__actions {
  position: absolute;
  top: 6px;
  right: 6px;
  display: flex;
  gap: 4px;
}
/* Écran tactile : pas d'actions sur l'affiche (elles sont dans la fiche). */
@media (hover: none) {
  .media-card__actions {
    display: none;
  }
}
/* Ordinateur : actions au survol ou au focus ; l'étoile pleine reste visible. */
@media (hover: hover) {
  .media-card__actions:not(.media-card__actions--pinned) {
    opacity: 0;
    transition: opacity 0.15s;
  }
  .media-card__poster:hover .media-card__actions,
  .media-card__actions:focus-within {
    opacity: 1;
  }
}
.media-card__title {
  margin-top: 8px;
  font-size: 0.875rem;
  font-weight: 500;
}
.media-card__meta {
  margin-top: 2px;
  color: rgb(var(--v-theme-muted));
  font-size: 0.75rem;
}
</style>
