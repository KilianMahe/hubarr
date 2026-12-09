<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Bloc « À la une » de la découverte (conservé par décision du 06/12/2026,
// restylé Cinéma : carte `surface` au rayon 24, titre Sora, badge d'état,
// design/cinema/DESIGN.md §4 Découvrir) : compact, pas plein écran. Affiche, rang, titre,
// méta (type, année, note en chiffres tabulaires), synopsis ; bouton scindé « Ajouter à
// <instance> ▾ » dont le menu liste les instances accessibles en écriture
// (« par défaut » marqué), puis la watchlist. Titre déjà présent : son état
// en bibliothèque à la place de l'ajout. L'affiche et le titre ouvrent la fiche.
import type { TmdbCard } from '@hubarr/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import ServiceDot from '../../components/ds/ServiceDot.vue';
import StatusChip from '../../components/ds/StatusChip.vue';
import { STATUS_COLORS } from '../../components/ds/status';
import { msAdd, msKeyboardArrowDown, msStar, msStarFill } from '../../components/symbols';
import { openQuickAdd } from '../../app/overlays';
import { useSessionStore } from '../../app/stores/session';
import { useHubarrTheme } from '../../app/theme/controller';
import { instanceColor } from '@hubarr/shared';
import { cardStatus } from './discover-api';
import { posterPathOf, useWatchlist } from './useWatchlist';

const props = defineProps<{ card: TmdbCard }>();
const emit = defineEmits<{ open: [card: TmdbCard] }>();
const { t, n } = useI18n();
const { smAndDown } = useDisplay();
const session = useSessionStore();
const theme = useHubarrTheme();
const watchlist = useWatchlist();

const service = computed(() => (props.card.type === 'tv' ? 'sonarr' : 'radarr'));
/** Instances de la famille, ouvertes en écriture, avec leur couleur de repère. */
const targets = computed(() =>
  session.services.instances[service.value]
    .filter((row) => row.enabled)
    .map((row, index) => ({
      ...row,
      color: instanceColor(service.value, index, theme.dark.value, row.color),
    }))
    .filter((row) => session.can(service.value, row.slug, 'write')),
);
const primary = computed(
  () => targets.value.find((row) => row.isDefault) ?? targets.value[0] ?? null,
);
const status = computed(() => cardStatus(props.card));
const inWatchlist = computed(() => watchlist.has(props.card.type, props.card.id));
const meta = computed(() =>
  [
    t(props.card.type === 'tv' ? 'dashboard.type.series' : 'dashboard.type.film'),
    props.card.year ? String(props.card.year) : null,
    props.card.vote && props.card.vote > 0
      ? `${n(props.card.vote, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}/10`
      : null,
  ].filter((part) => part !== null),
);

function add(slug: string): void {
  openQuickAdd({ tmdb: { type: props.card.type, id: props.card.id }, slug });
}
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
  <section class="spotlight" data-test="discover-spotlight">
    <button
      type="button"
      class="spotlight__poster"
      :aria-label="card.title"
      @click="emit('open', card)"
    >
      <v-img :src="card.posterHi ?? card.poster ?? ''" :aspect-ratio="2 / 3" cover />
    </button>
    <div class="spotlight__body">
      <div class="spotlight__kicker">
        {{ t(smAndDown ? 'decouverte.spotlight.kicker_short' : 'decouverte.spotlight.kicker') }}
      </div>
      <h2 class="spotlight__title">
        <a href="#" @click.prevent="emit('open', card)">{{ card.title }}</a>
      </h2>
      <div class="spotlight__meta">
        <template v-for="(part, i) in meta" :key="i"
          ><span v-if="i > 0" aria-hidden="true"> · </span
          ><span :class="{ num: i > 0 }">{{ part }}</span></template
        >
      </div>
      <p v-if="card.overview && !smAndDown" class="spotlight__overview">{{ card.overview }}</p>
      <div class="spotlight__actions">
        <StatusChip
          v-if="card.inLibrary || card.requested === true"
          :color="STATUS_COLORS[status.kind]"
          :label="t(status.key)"
          class="spotlight__owned"
          data-test="spotlight-status"
        />
        <div v-else-if="primary" class="spotlight__split">
          <v-btn
            color="primary"
            :prepend-icon="msAdd"
            class="spotlight__add"
            data-test="spotlight-add"
            @click="add(primary.slug)"
            >{{
              smAndDown
                ? t('decouverte.action.add')
                : t('decouverte.spotlight.add_to', { name: primary.name })
            }}</v-btn
          >
          <v-menu v-if="targets.length > 1" location="bottom end">
            <template #activator="{ props: menu }">
              <v-btn
                v-bind="menu"
                color="primary"
                :icon="msKeyboardArrowDown"
                class="spotlight__more"
                :aria-label="t('decouverte.spotlight.add_in')"
                data-test="spotlight-add-menu"
              />
            </template>
            <v-list density="compact" min-width="240">
              <v-list-subheader>{{ t('decouverte.spotlight.add_in') }}</v-list-subheader>
              <v-list-item
                v-for="row in targets"
                :key="row.slug"
                :data-test="`spotlight-add-${row.slug}`"
                @click="add(row.slug)"
              >
                <template #prepend><ServiceDot :color="row.color" class="me-3" /></template>
                <v-list-item-title>{{ row.name }}</v-list-item-title>
                <template v-if="row.isDefault" #append>
                  <span class="text-faint text-caption ms-3">{{
                    t('decouverte.spotlight.default')
                  }}</span>
                </template>
              </v-list-item>
            </v-list>
          </v-menu>
        </div>
        <v-btn
          v-if="watchlist.editable.value && !smAndDown"
          variant="outlined"
          :prepend-icon="inWatchlist ? msStarFill : msStar"
          :aria-pressed="inWatchlist"
          data-test="spotlight-watchlist"
          @click="star"
          >{{
            t(inWatchlist ? 'decouverte.modal.in_watchlist' : 'decouverte.spotlight.watchlist_add')
          }}</v-btn
        >
      </div>
    </div>
  </section>
</template>

<style scoped>
.spotlight {
  display: flex;
  gap: 28px;
  margin-bottom: 28px;
  padding: 24px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-card);
  background: rgb(var(--v-theme-surface));
}
.spotlight__poster {
  flex: none;
  width: 150px;
  overflow: hidden;
  padding: 0;
  border: 0;
  border-radius: 16px;
  background: rgb(var(--v-theme-surface-alt));
  cursor: pointer;
}
.spotlight__poster:focus-visible {
  outline: var(--hb-focus-ring);
  outline-offset: 2px;
}
.spotlight__body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  justify-content: center;
  gap: 10px;
  min-width: 0;
}
.spotlight__kicker {
  color: rgb(var(--v-theme-link));
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.spotlight__title {
  margin: 0;
  font-family: var(--hb-font-heading);
  font-size: 2rem;
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.02em;
}
.spotlight__title a {
  color: inherit;
  text-decoration: none;
}
.spotlight__title a:hover {
  text-decoration: underline;
}
.spotlight__meta {
  color: rgb(var(--v-theme-muted));
  font-size: 0.875rem;
}
.spotlight__overview {
  display: -webkit-box;
  max-width: 72ch;
  margin: 0;
  overflow: hidden;
  color: rgb(var(--v-theme-subtle));
  font-size: 0.875rem;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  line-clamp: 3;
}
.spotlight__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 6px;
}
.spotlight__split {
  display: inline-flex;
}
.spotlight__split .spotlight__add:not(:last-child) {
  border-start-end-radius: 0;
  border-end-end-radius: 0;
}
.spotlight__more {
  width: 40px;
  border-start-start-radius: 0;
  border-end-start-radius: 0;
  border-inline-start: 1px solid rgba(11, 12, 14, 0.25);
}
/* Mobile (§4 bis) : carte « N° 1 » compacte, sans synopsis ni watchlist. */
@media (max-width: 959px) {
  .spotlight {
    gap: 16px;
    margin-bottom: 20px;
    padding: 14px;
  }
  .spotlight__poster {
    width: 88px;
  }
  .spotlight__body {
    gap: 6px;
  }
  .spotlight__title {
    font-size: 1.25rem;
  }
  .spotlight__meta {
    font-size: 0.8125rem;
  }
  .spotlight__more {
    width: 44px;
  }
}
</style>
