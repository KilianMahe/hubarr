<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Page Audible (#459, `/audible`) : trois onglets gardés dans l'URL
// (`?onglet=`). Suivis : séries et livres suivis par le compte, en grille
// d'affiches comme la bibliothèque des Séries (couverture carrée, puce tomes
// sortis / connus ou état du livre, barre des tomes sortis, prochain tome et
// sa date sous l'affiche). À venir (#482) : les 15 prochains tomes annoncés des
// suivis, les plus proches d'abord et ceux à date inconnue à la fin. Sorties :
// les 15 derniers tomes sortis. Ces deux listes en carte Cinéma
// (design/cinema/DESIGN.md §4 bis). Une affiche ou une sortie ouvre le détail
// du suivi. En tête : « Suivre » (recherche) et « Tout
// vérifier » ; rappel vers le Profil tant qu'aucun appareil ne reçoit les
// notifications. `?suivi=<id>` ouvre le détail d'un suivi (lien du Calendrier,
// #460), retiré de l'URL à la fermeture.
import type { AudibleFollow } from '@hubarr/shared';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { notifyError } from '../../app/api/error-toast';
import { useFormat } from '../../app/format';
import { useDetailTab } from '../../app/detail-tab';
import { useNotifyStore } from '../../app/stores/notify';
import EmptyState from '../../components/EmptyState.vue';
import ServiceDownBanner from '../../components/ServiceDownBanner.vue';
import DetailTabs from '../../components/ds/DetailTabs.vue';
import PageHeader from '../../components/ds/PageHeader.vue';
import PosterCard from '../../components/ds/PosterCard.vue';
import SubPageHead from '../../components/ds/SubPageHead.vue';
import {
  msAdd,
  msEventUpcoming,
  msHeadphones,
  msHistory,
  msOpenInNew,
  msSync,
  msWarning,
} from '../../components/symbols';
import AudibleFollowDialog from './AudibleFollowDialog.vue';
import AudibleSearchDialog from './AudibleSearchDialog.vue';
import {
  audibleImageUrl,
  followColor,
  latestReleases,
  nextBook,
  releasedCount,
  upcomingReleases,
  type AudibleRelease,
  useAudibleActions,
  useAudibleFollows,
} from './audible-api';

const { t } = useI18n();
const format = useFormat();
const notify = useNotifyStore();
const { smAndDown } = useDisplay();
const follows = useAudibleFollows();
const { check } = useAudibleActions();

const data = computed(() => follows.data.value);
const list = computed(() => data.value?.follows ?? []);
const searchOpen = ref(false);
const route = useRoute();
const router = useRouter();
const linked = Number(route.query.suivi);
const openedId = ref<number | null>(Number.isInteger(linked) && linked > 0 ? linked : null);
const opened = computed(() => list.value.find((follow) => follow.id === openedId.value) ?? null);
const detailOpen = computed({
  get: () => opened.value !== null,
  set: (value) => {
    if (value) return;
    openedId.value = null;
    if (route.query.suivi !== undefined) {
      const query = Object.fromEntries(
        Object.entries(route.query).filter(([key]) => key !== 'suivi'),
      );
      void router.replace({ query });
    }
  },
});

function checkAll(): void {
  check.mutate(null, {
    onSuccess: () => {
      notify.success('audible.flash.checked');
    },
    onError: (error) => {
      notifyError(notify, error, t, 'audible.error.failed');
    },
  });
}

/** Puce de l'affiche : motif d'échec, sinon tomes sortis / connus (série) ou état du livre. */
function cardStatus(follow: AudibleFollow): { label: string; color: string; title: string } {
  if (follow.lastError !== null) {
    const label = t(`audible.error.${follow.lastError}`);
    return { label: t('audible.follow.error_short'), color: 'error', title: label };
  }
  const { released, total } = releasedCount(follow);
  const color = followColor(follow);
  if (follow.kind === 'book' && follow.books[0] !== undefined) {
    const label = t(`audible.book.state.${follow.books[0].state}`);
    return { label, color, title: label };
  }
  return {
    label: `${String(released)}/${String(total)}`,
    color,
    title: t('audible.follow.released', { released, total }),
  };
}

/** Barre de l'affiche : part des tomes sortis d'une série. */
function cardProgress(follow: AudibleFollow): number | null {
  const { released, total } = releasedCount(follow);
  return follow.kind === 'series' && total > 0 ? (released / total) * 100 : null;
}

/** Sous l'affiche : prochain tome annoncé et sa date, sinon l'auteur. */
function cardSubtitle(follow: AudibleFollow): string {
  const book = nextBook(follow);
  if (book?.releaseDate == null) return follow.authors;
  return t('audible.follow.next_short', {
    sequence: book.sequence ?? 'none',
    date: format.date(book.releaseDate),
  });
}

const TABS = ['follows', 'upcoming', 'releases'] as const;
const tab = useDetailTab(TABS);
const tabs = computed(() => TABS.map((value) => ({ value, label: t(`audible.tabs.${value}`) })));
/** Liste des onglets « À venir » et « Sorties ». */
const releaseSection = computed(() =>
  tab.value === 'upcoming'
    ? {
        key: 'upcoming',
        title: t('audible.releases.upcoming'),
        empty: t('audible.releases.upcoming_empty'),
        icon: msEventUpcoming,
        items: upcomingReleases(list.value),
      }
    : {
        key: 'recent',
        title: t('audible.releases.title'),
        empty: t('audible.releases.empty'),
        icon: msHistory,
        items: latestReleases(list.value),
      },
);

/** Ligne d'une sortie : « Tome 3 · titre », ou le titre seul. */
function releaseTitle(release: AudibleRelease): string {
  const { book } = release;
  return book.sequence === null
    ? book.title
    : `${t('audible.book.sequence', { sequence: book.sequence })} · ${book.title}`;
}

/** Date d'une sortie, ou « Date inconnue » pour un tome annoncé sans date. */
function releaseDate(release: AudibleRelease): string {
  const { book } = release;
  const date = book.state === 'unknown' ? null : format.date(book.releaseDate);
  return date ?? t('audible.book.state.unknown');
}
</script>

<template>
  <v-container fluid class="hb-page" data-test="audible-page">
    <ServiceDownBanner service="audible" />
    <PageHeader
      service="audible"
      :title="t('audible.title')"
      :subtitle="smAndDown ? null : t('audible.subtitle')"
      :count="list.length"
    >
      <!-- Mobile : icône seule, le titre garde sa place (comme Monitoring). -->
      <v-btn
        :icon="smAndDown"
        :prepend-icon="smAndDown ? undefined : msSync"
        variant="outlined"
        :loading="check.isPending.value && check.variables.value === null"
        :disabled="list.length === 0"
        :aria-label="t('audible.action.check_all')"
        data-test="audible-check-all"
        @click="checkAll"
      >
        <v-icon v-if="smAndDown" :icon="msSync" />
        <template v-else>{{ t('audible.action.check_all') }}</template>
      </v-btn>
      <v-btn
        color="primary"
        variant="flat"
        :prepend-icon="msAdd"
        data-test="audible-follow-open"
        @click="searchOpen = true"
        >{{ t('audible.action.follow') }}</v-btn
      >
    </PageHeader>

    <v-progress-linear v-if="follows.isPending.value" indeterminate color="primary" />
    <EmptyState
      v-else-if="follows.isError.value"
      :icon="msWarning"
      :title="t('error.generic.message')"
    >
      <v-btn variant="tonal" @click="follows.refetch()">{{ t('common.action.retry') }}</v-btn>
    </EmptyState>
    <template v-else-if="data">
      <!-- Aucun appareil ne reçoit les notifications : rappel vers le Profil. -->
      <v-alert
        v-if="data.devices === 0 && list.length > 0"
        type="info"
        variant="tonal"
        density="compact"
        class="mb-4"
        data-test="audible-push-hint"
      >
        {{ t('audible.push_hint') }}
        <RouterLink :to="{ name: 'profile' }" class="hb-list-card__link">{{
          t('audible.push_link')
        }}</RouterLink>
      </v-alert>

      <DetailTabs v-model="tab" :tabs="tabs" class="mb-4" />

      <!-- Grille d'affiches comme la bibliothèque des Séries (couvertures carrées). -->
      <section v-if="tab === 'follows'" class="mb-6" data-test="audible-follows">
        <EmptyState
          v-if="list.length === 0"
          :icon="msHeadphones"
          :title="t('audible.empty.title')"
          :text="t('audible.empty.text')"
        >
          <v-btn color="primary" variant="tonal" :prepend-icon="msAdd" @click="searchOpen = true">{{
            t('audible.action.follow')
          }}</v-btn>
        </EmptyState>
        <div v-else class="audible-grid">
          <PosterCard
            v-for="follow in list"
            :key="follow.id"
            square
            :title="follow.title"
            :subtitle="cardSubtitle(follow)"
            :image="audibleImageUrl(follow.image)"
            :status="cardStatus(follow)"
            :progress="cardProgress(follow)"
            data-test="audible-follow"
            :data-error="follow.lastError === null ? undefined : follow.lastError"
            @open="openedId = follow.id"
          />
        </div>
      </section>

      <!-- À venir : prochains tomes annoncés ; Sorties : derniers tomes sortis (15 chacun). -->
      <section
        v-else
        :key="releaseSection.key"
        class="mb-6"
        data-test="audible-releases"
        :data-section="releaseSection.key"
      >
        <SubPageHead :title="releaseSection.title" :count="releaseSection.items.length" />
        <EmptyState
          v-if="releaseSection.items.length === 0"
          inline
          :icon="releaseSection.icon"
          :title="releaseSection.empty"
        />
        <ul v-else class="hb-list-card">
          <li
            v-for="release in releaseSection.items"
            :key="`${release.follow.market}:${release.book.asin}`"
            class="hb-list-card__row hb-list-card__row--clickable"
            :data-test="releaseSection.key === 'upcoming' ? 'audible-upcoming' : 'audible-release'"
            @click="openedId = release.follow.id"
          >
            <span class="hb-list-card__thumb hb-list-card__thumb--cover" aria-hidden="true">
              <v-img
                v-if="release.book.image"
                :src="audibleImageUrl(release.book.image) ?? ''"
                cover
              />
              <v-icon v-else :icon="msHeadphones" size="22" />
            </span>
            <div class="hb-list-card__main">
              <div class="hb-list-card__line">
                <span class="hb-list-card__title">
                  <button
                    type="button"
                    class="hb-list-card__link audible-release__open"
                    @click.stop="openedId = release.follow.id"
                  >
                    {{ releaseTitle(release) }}
                  </button>
                </span>
                <a
                  :href="release.book.url"
                  target="_blank"
                  rel="noopener"
                  class="hb-list-card__link audible-release__link"
                  :aria-label="t('audible.action.open')"
                  :title="t('audible.action.open')"
                  @click.stop
                >
                  <v-icon :icon="msOpenInNew" size="16" />
                </a>
              </div>
              <div class="hb-list-card__line hb-list-card__line--wrap mt-1 audible-muted">
                <span v-if="release.follow.kind === 'series'">{{ release.follow.title }}</span>
                <span v-if="release.follow.authors">{{ release.follow.authors }}</span>
                <span class="num" data-test="audible-release-date">{{ releaseDate(release) }}</span>
              </div>
            </div>
          </li>
        </ul>
      </section>
    </template>

    <AudibleSearchDialog
      v-model="searchOpen"
      :market="data?.market ?? 'us'"
      @followed="searchOpen = false"
    />
    <AudibleFollowDialog
      v-if="opened"
      v-model="detailOpen"
      :follow="opened"
      :chaptarr="data?.chaptarr ?? false"
    />
  </v-container>
</template>

<style scoped>
.audible-release__open {
  background: none;
  border: 0;
  padding: 0;
  font: inherit;
  color: inherit;
  text-align: start;
  cursor: pointer;
}
.audible-release__link {
  margin-inline-start: auto;
  display: inline-flex;
}
/* Mêmes colonnes que la grille de la bibliothèque des Séries. */
.audible-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 22px 18px;
}
@media (max-width: 599px) {
  .audible-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px 12px;
  }
}
.audible-muted {
  color: rgb(var(--v-theme-muted));
  font-size: 12px;
}
</style>
