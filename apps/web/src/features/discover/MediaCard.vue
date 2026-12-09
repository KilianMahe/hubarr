<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Carte d'un titre TMDB (design/cinema/DESIGN.md §4 Découvrir, `PC-Decouvrir`,
// `B2-Decouvrir`) : affiche 2:3 au rayon 16 avec l'état en bibliothèque en
// badge en bas à gauche (`StatusChip overlay tinted`, 24 px sur PC, 22 px sur
// mobile) : teinté du ton de l'état (vert « En bibliothèque »), blanc
// « Absent » hors bibliothèque et le compte à rebours avant la
// sortie en haut à gauche ; sous l'affiche, le titre (14 px 700) puis l'année
// et la note (12 px, chiffres tabulaires).
// L'étoile de la watchlist et l'ajout (titre absent, droit d'écriture) sont
// en haut à droite, au survol sur ordinateur ; sur écran tactile, ils restent
// dans la fiche (l'affiche n'en porte qu'une étoile pleine si le titre est suivi).
// Sans droit d'ajout, « Demander » (Seerr, niveau `request`) prend sa place.
// Recommandation personnelle (lot 31) : « Parce que tu as regardé… » en
// info-bulle de l'affiche. Un clic ouvre la fiche. Affiche, titre et méta :
// `DiscoverPoster`, commun aux collections et à la watchlist.
import type { TmdbCard } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import StatusChip from '../../components/ds/StatusChip.vue';
import { STATUS_COLORS } from '../../components/ds/status';
import { msAdd, msMovie, msSend, msStar, msStarFill, msTv } from '../../components/symbols';
import { openQuickAdd } from '../../app/overlays';
import { isConfigured } from '../../app/services';
import { useSessionStore } from '../../app/stores/session';
import { cardStatus, countdownDays } from './discover-api';
import { BECAUSE_SHOWN } from './recommendations';
import DiscoverPoster from './DiscoverPoster.vue';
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
const { smAndDown } = useDisplay();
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
  <DiscoverPoster
    :title="card.title"
    :image="card.poster"
    :icon="card.type === 'tv' ? msTv : msMovie"
    :meta="meta"
    :reason="reason"
    :width="width"
    :data-test="`media-card-${card.type}-${card.id}`"
    @open="emit('open', card)"
  >
    <template #overlay>
      <StatusChip
        v-if="countdown !== null"
        overlay
        color="info"
        :size="smAndDown ? 'small' : undefined"
        :label="t('decouverte.card.countdown', { days: countdown })"
        class="discover-poster__badge discover-poster__badge--top num"
      />
      <StatusChip
        overlay
        tinted
        :color="STATUS_COLORS[status.kind]"
        :size="smAndDown ? 'small' : undefined"
        :label="t(status.key)"
        class="discover-poster__badge"
        data-test="lib-status"
      />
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
    </template>
    <SeerrRequestDialog
      v-if="canRequest && requestOpen"
      :id="card.id"
      v-model="requestOpen"
      :type="card.type"
      :title="card.title"
    />
  </DiscoverPoster>
</template>

<style scoped>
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
  .discover-poster__poster:hover .media-card__actions,
  .media-card__actions:focus-within {
    opacity: 1;
  }
}
</style>
