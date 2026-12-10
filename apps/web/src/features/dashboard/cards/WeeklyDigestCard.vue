<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Bilan de la semaine (ticket #378) : la lecture de la page Résumé de la
// semaine (lot 39, même clé de requête, aucun appel de plus), résumée.
// Case compacte (une rangée sur PC, S sur mobile, `useWidgetSize`) : ajouts de
// la semaine et heures regardées en grand, flèche vers la page. M sur mobile :
// tuiles des chiffres (films, épisodes, albums, livres, visionnage). Case plus
// grande : tuiles, puis la rangée d'affiches des ajouts, toutes sections
// confondues (`PosterRow`, ticket #375). Les sections suivent les droits du
// compte, comme la page ; sans source de visionnage, pas de chiffre de temps.
import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { openQuickLook } from '../../../app/overlays';
import StatTile from '../../../components/ds/StatTile.vue';
import { msAlbum, msMenuBook } from '../../../components/symbols';
import {
  WEEKLY_DIGEST_KEY,
  digestSummary,
  digestTarget,
  weeklyDigestApi,
  type DigestAddition,
} from '../../weekly-digest/weekly-digest-api';
import { isCompact, isOneRow, useWidgetSize } from '../widget-size';
import DashCard from './DashCard.vue';
import PosterRow from './PosterRow.vue';
import PosterTile from './PosterTile.vue';

const { t, locale } = useI18n();
const router = useRouter();
const query = useQuery({
  queryKey: WEEKLY_DIGEST_KEY,
  queryFn: ({ signal }) => weeklyDigestApi(signal),
  staleTime: 5 * 60_000,
  retry: false,
});
const summary = computed(() => (query.data.value ? digestSummary(query.data.value) : null));
/** Ni section lisible ni source de visionnage. */
const empty = computed(
  () =>
    summary.value !== null &&
    summary.value.sections.length === 0 &&
    query.data.value?.watched === null,
);

const size = useWidgetSize();
const compact = computed(() => isCompact(size.value));
/** M sur mobile : tuiles seules. */
const oneRow = computed(() => isOneRow(size.value) && !compact.value);

/** Heures regardées : une décimale sous 10 h. */
const hours = computed(() => {
  const seconds = summary.value?.watchSeconds;
  if (seconds === null || seconds === undefined) return null;
  const value = seconds / 3600;
  return new Intl.NumberFormat(locale.value, {
    maximumFractionDigits: value < 10 ? 1 : 0,
  }).format(value);
});
const count = (value: number) => new Intl.NumberFormat(locale.value).format(value);

function subtitle({ section, item }: DigestAddition): string {
  if (section === 'episodes') return t('weekly_digest.episode_count', { count: item.count });
  return item.subtitle ?? '';
}
function icon({ section }: DigestAddition): string | undefined {
  if (section === 'albums') return msAlbum;
  if (section === 'books') return msMenuBook;
  return undefined;
}
function open({ section, item }: DigestAddition): void {
  const target = digestTarget(section, item);
  if (target.kind === 'quick-look') openQuickLook(target.ref);
  else void router.push(target.to);
}
</script>

<template>
  <DashCard
    :title="t('dashboard.weekly_digest.title')"
    :to="{ name: 'weekly-digest' }"
    :link-label="t('dashboard.weekly_digest.cta')"
    :loading="query.isPending.value"
    data-test="card-weekly-digest"
  >
    <p v-if="query.isError.value" class="dash-card__empty text-body-medium text-muted">
      {{ t('dashboard.weekly_digest.unavailable') }}
    </p>
    <p
      v-else-if="empty"
      class="dash-card__empty text-body-medium text-muted"
      data-test="weekly-digest-card-empty"
    >
      {{ t('dashboard.weekly_digest.empty') }}
    </p>
    <div v-else-if="summary && compact" class="digest__figures" data-test="weekly-digest-figures">
      <p v-if="summary.sections.length > 0" class="ma-0" data-test="weekly-digest-additions">
        <span class="d-block hb-figure digest__figure">{{ count(summary.additions) }}</span>
        <span class="digest__caption">{{
          t('dashboard.weekly_digest.added', { count: summary.additions })
        }}</span>
      </p>
      <p v-if="hours !== null" class="ma-0" data-test="weekly-digest-hours">
        <span class="d-block hb-figure digest__figure"
          >{{ hours
          }}<span class="digest__unit">{{ t('dashboard.weekly_digest.hours_unit') }}</span></span
        >
        <span class="digest__caption">{{ t('dashboard.weekly_digest.watched') }}</span>
      </p>
    </div>
    <template v-else-if="summary">
      <!-- Une rangée de tuiles : sur une case étroite, ajouts et visionnage ;
           sinon le détail par section, puis le visionnage. -->
      <div class="digest__band" :class="{ 'digest__band--bottom': oneRow }">
        <div class="digest__tiles" data-test="weekly-digest-tiles">
          <StatTile
            v-if="summary.sections.length > 0"
            class="digest__tile--narrow"
            :label="t('dashboard.weekly_digest.tiles.additions')"
            :value="count(summary.additions)"
            data-tile="additions"
            dense
          />
          <StatTile
            v-for="section in summary.sections"
            :key="section"
            class="digest__tile--wide"
            :label="t(`dashboard.weekly_digest.tiles.${section}`)"
            :value="count(query.data.value?.additions[section].total ?? 0)"
            :data-tile="section"
            dense
          />
          <StatTile
            v-if="hours !== null"
            :label="t('dashboard.weekly_digest.tiles.watch')"
            :value="hours"
            :unit="t('dashboard.weekly_digest.hours_unit')"
            data-tile="watch"
            dense
          />
        </div>
      </div>
      <PosterRow
        v-if="!oneRow && summary.recent.length > 0"
        class="digest__row"
        :title="t('dashboard.weekly_digest.recent')"
      >
        <PosterTile
          v-for="addition in summary.recent"
          :key="`${addition.section}-${addition.item.slug ?? ''}-${addition.item.id}`"
          :title="addition.item.title"
          :subtitle="subtitle(addition)"
          :poster="addition.item.poster"
          :tv="addition.section === 'episodes'"
          :icon="icon(addition)"
          data-test="weekly-digest-card-item"
          @open="open(addition)"
        />
      </PosterRow>
    </template>
  </DashCard>
</template>

<style scoped>
.digest__figures {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 4px 20px;
  margin-top: auto;
}
.digest__figure {
  font-size: 32px;
}
.digest__unit {
  margin-left: 0.15em;
  font-size: 0.5em;
  font-weight: 600;
}
.digest__caption {
  color: rgb(var(--v-theme-muted));
  font-size: 13px;
}
/* Tuiles sur une seule rangée, à parts égales. Case étroite (moins de
   440 px) : la tuile des ajouts remplace le détail par section. */
.digest__band {
  flex: none;
  container-type: inline-size;
}
/* M sur mobile : tuiles posées en bas de la case. */
.digest__band--bottom {
  margin-top: auto;
}
.digest__tiles {
  display: grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  gap: 8px;
}
@container (max-width: 439px) {
  .digest__tile--wide {
    display: none;
  }
}
@container (min-width: 440px) {
  .digest__tile--narrow {
    display: none;
  }
}
.digest__row {
  flex: 1 1 auto;
  min-height: 0;
  margin-top: 12px;
}
</style>
