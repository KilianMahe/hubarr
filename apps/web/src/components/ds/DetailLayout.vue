<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Mise en page d'une fiche (film, série, artiste, album, auteur, livre ;
// design/cinema/DESIGN.md §4, `PC-Fiche-Film`, `B2-Fiche-Film`) : bandeau
// sombre à texte blanc dans les deux thèmes (thème sombre forcé, comme la zone
// de salutation), dégradé et lueur selon `tone` (`--hb-detail-hero-*`), image
// de fond (`fanart`) sous un voile qui garde le texte lisible. Grand écran :
// carte au rayon 32 dans la marge de page, retour et fil d'Ariane « Films /
// Instance / Titre », affiche 200 × 300 ; mobile : bandeau pleine largeur
// arrondi en bas, retour rond, affiche 118 × 177, sans fil d'Ariane. Puis
// `status` (badge d'état), le titre (h1, seul titre de l'écran), `meta` et
// `actions` (grand écran ; sur mobile, la barre d'actions flottante les
// porte). Avec `posterLarge`, l'affiche s'agrandit au clic (`PosterZoom`).
// `tabs` (onglets de la fiche) suit le bandeau ; le contenu vient ensuite.
import { instanceColor, isInstanceType, type InstanceType } from '@hubarr/shared';
import type { RouteLocationRaw } from 'vue-router';
import { instancesOf, isBookService, type BookService } from '../../app/services';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { useSessionStore } from '../../app/stores/session';
import { useHubarrTheme } from '../../app/theme/controller';
import { THEME_NAMES } from '../../app/theme/vuetify-theme';
import { msArrowBack, msChevronLeft } from '../symbols';
import PosterZoom from './PosterZoom.vue';
import ServiceDot from './ServiceDot.vue';

const props = defineProps<{
  title: string;
  fanart?: string | null;
  poster?: string | null;
  /** Affiche en grande taille : la vignette s'agrandit au clic (ticket #204). */
  posterLarge?: string | null;
  titleTest?: string;
  backTest?: string;
  /** Teinte du bandeau : film, série, musique ou livre. */
  tone?: 'movie' | 'series' | 'music' | 'book';
  /**
   * Instance de la fiche (fil d'Ariane) ; Chaptarr, BookOrbit (onglet
   * Lecture, #508), Audiobookshelf (#618) et Audible (fiche d'un suivi, #532),
   * à instance unique : « Livres » sans instance.
   */
  service?: InstanceType | BookService;
  slug?: string;
  /** Affiche carrée (artiste, pochette d'album). */
  square?: boolean;
  /** Fil d'Ariane : étape intermédiaire (artiste d'un album). */
  parent?: { label: string; to: RouteLocationRaw } | null;
}>();
const emit = defineEmits<{ back: [] }>();
const { t } = useI18n();
const { smAndDown } = useDisplay();
const session = useSessionStore();
const theme = useHubarrTheme();

const FAMILY_LABELS: Record<InstanceType, string> = {
  radarr: 'sidebar.nav.films',
  sonarr: 'sidebar.nav.series',
  lidarr: 'sidebar.nav.music',
};
const crumb = computed(() => {
  // Service à instance unique (Livres : Chaptarr, lot 36 ; BookOrbit, #508 ;
  // Audiobookshelf, #618 ; Audible, #532) : la famille seule, sans instance,
  // qui ramène à la page du service.
  if (props.service !== undefined && isBookService(props.service))
    return {
      family: t('sidebar.nav.books'),
      name: null,
      color: null,
      to: { name: props.service },
    };
  if (!props.service || !isInstanceType(props.service) || !props.slug) return null;
  const rows = instancesOf(session.services, props.service).filter((row) => row.enabled);
  const index = rows.findIndex((row) => row.slug === props.slug);
  return {
    family: t(FAMILY_LABELS[props.service]),
    name: rows[index]?.name ?? props.slug,
    color: instanceColor(props.service, Math.max(index, 0), theme.dark.value, rows[index]?.color),
    to: { name: props.service, params: { slug: props.slug } },
  };
});
</script>

<template>
  <div
    class="detail-layout hb-page"
    :class="[
      `detail-layout--${tone ?? 'movie'}`,
      { 'detail-layout--art': fanart, 'detail-layout--square': square },
    ]"
  >
    <v-theme-provider :theme="THEME_NAMES.dark">
      <!-- Classe du thème sombre : variables `--v-theme-*` des éléments simples (badge). -->
      <section class="detail-layout__hero" :class="`v-theme--${THEME_NAMES.dark}`">
        <img v-if="fanart" :src="fanart" alt="" class="detail-layout__fanart" />
        <div class="detail-layout__inner">
          <div class="detail-layout__top">
            <v-btn
              :icon="smAndDown ? msArrowBack : msChevronLeft"
              :variant="smAndDown ? 'flat' : 'text'"
              :size="smAndDown ? 'default' : 'small'"
              class="detail-layout__back"
              :aria-label="t('common.action.back')"
              :title="t('common.action.back')"
              :data-test="backTest ?? 'detail-back'"
              @click="emit('back')"
            />
            <nav
              v-if="crumb && !smAndDown"
              class="detail-layout__crumb"
              :aria-label="t('media.detail.breadcrumb')"
            >
              <router-link :to="crumb.to" class="detail-layout__crumb-link">{{
                crumb.family
              }}</router-link>
              <template v-if="crumb.name !== null">
                <span aria-hidden="true">/</span>
                <router-link :to="crumb.to" class="detail-layout__crumb-link">
                  <ServiceDot :color="crumb.color ?? ''" />{{ crumb.name }}
                </router-link>
              </template>
              <template v-if="parent">
                <span aria-hidden="true">/</span>
                <router-link :to="parent.to" class="detail-layout__crumb-link">{{
                  parent.label
                }}</router-link>
              </template>
              <span aria-hidden="true">/</span>
              <span class="detail-layout__crumb-current" aria-current="page">{{ title }}</span>
            </nav>
          </div>
          <div class="detail-layout__head">
            <div class="detail-layout__poster">
              <PosterZoom
                v-if="poster && posterLarge"
                :src="poster"
                :large="posterLarge"
                :title="title"
              />
              <img v-else-if="poster" :src="poster" :alt="title" />
              <span v-else class="detail-layout__no-poster">{{ title }}</span>
            </div>
            <div class="detail-layout__heading">
              <div v-if="$slots.status" class="detail-layout__status"><slot name="status" /></div>
              <h1 class="detail-layout__title" :data-test="titleTest">
                <slot name="title">{{ title }}</slot>
              </h1>
              <div class="detail-layout__meta"><slot name="meta" /></div>
              <div v-if="$slots.actions && !smAndDown" class="detail-layout__actions">
                <slot name="actions" />
              </div>
            </div>
          </div>
        </div>
      </section>
    </v-theme-provider>
    <div v-if="$slots.tabs" class="detail-layout__tabs"><slot name="tabs" /></div>
    <div class="detail-layout__content">
      <slot />
    </div>
  </div>
</template>

<style scoped>
/* Bandeau : couleurs fixes par teinte (`design-system.css`, `--hb-detail-hero-*`). */
.detail-layout {
  --hero-background: var(--hb-detail-hero-movie);
}
.detail-layout--series {
  --hero-background: var(--hb-detail-hero-series);
}
.detail-layout--music {
  --hero-background: var(--hb-detail-hero-music);
}
.detail-layout--book {
  --hero-background: var(--hb-detail-hero-book);
}
.detail-layout__hero {
  position: relative;
  overflow: hidden;
  border-radius: var(--hb-radius-hero);
  background: var(--hero-background);
  color: var(--hb-hero-text);
}
/* Image de fond sous un voile aux couleurs du bandeau : texte blanc ≥ 4,5:1. */
.detail-layout__fanart {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 25%;
}
.detail-layout--art .detail-layout__hero::before {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: var(--hb-detail-hero-veil), var(--hero-background);
  opacity: 0.88;
  content: '';
}
.detail-layout__inner {
  position: relative;
  z-index: 2;
  padding: 24px 32px 28px;
}
.detail-layout__top {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 34px;
  margin-left: -10px;
}
.detail-layout__back.v-btn {
  color: var(--hb-hero-text-soft);
}
.detail-layout__crumb {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  color: var(--hb-hero-text-soft);
  font-size: 0.8125rem;
}
.detail-layout__crumb-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: inherit;
  text-decoration: none;
}
.detail-layout__crumb-link:hover,
.detail-layout__crumb-link:focus-visible {
  text-decoration: underline;
}
.detail-layout__crumb-current {
  overflow: hidden;
  color: var(--hb-hero-text);
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.detail-layout__head {
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr);
  gap: 32px;
  align-items: end;
  margin-top: 12px;
}
.detail-layout__poster {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  aspect-ratio: 2 / 3;
  overflow: hidden;
  border-radius: 22px;
  background: var(--hb-hero-card);
}
.detail-layout--square .detail-layout__poster {
  aspect-ratio: 1;
}
.detail-layout__poster img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.detail-layout__no-poster {
  padding: 8px;
  font-family: var(--hb-font-heading);
  font-size: 0.75rem;
  font-weight: 700;
  text-align: center;
  text-transform: uppercase;
}
.detail-layout__heading {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.detail-layout__status {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.detail-layout__title {
  margin: 0;
  font-family: var(--hb-font-heading);
  font-size: 40px;
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -1px;
}
.detail-layout__meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  color: var(--hb-hero-text-soft);
  font-size: 0.875rem;
}
.detail-layout__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 4px;
}
/* Boutons du bandeau : 48 px ; secondaires en contour blanc à .4, transparents. */
.detail-layout__actions :deep(.v-btn:not(.v-btn--icon)) {
  --v-btn-height: 48px;
  padding-inline: 22px;
}
.detail-layout__actions :deep(.v-btn.v-btn--icon) {
  width: 48px;
  height: 48px;
}
.detail-layout__actions :deep(.v-btn--variant-outlined) {
  border-color: rgba(255, 255, 255, 0.4);
  background: transparent;
  color: var(--hb-hero-text);
}
.detail-layout__hero :deep(:focus-visible) {
  outline-color: var(--hb-hero-text);
}
.detail-layout__tabs {
  margin-top: 16px;
}
.detail-layout__content {
  padding-top: 16px;
}
/* Mobile : bandeau pleine largeur arrondi en bas, retour rond, affiche réduite
   et titre côte à côte ; actions dans la barre flottante. */
@media (max-width: 959px) {
  .detail-layout.hb-page {
    padding-top: 0;
  }
  .detail-layout__hero {
    margin-inline: calc(-1 * var(--hb-page-margin));
    border-radius: 0 0 28px 28px;
  }
  .detail-layout__inner {
    padding: 16px 20px 20px;
  }
  .detail-layout__top {
    margin-left: 0;
  }
  .detail-layout__back.v-btn {
    background: var(--hb-hero-veil);
    color: var(--hb-hero-text);
  }
  .detail-layout__head {
    grid-template-columns: 118px minmax(0, 1fr);
    gap: 18px;
    align-items: center;
    margin-top: 12px;
  }
  .detail-layout__poster {
    border-radius: 16px;
  }
  .detail-layout__heading {
    gap: 8px;
  }
  .detail-layout__title {
    font-size: 22px;
    letter-spacing: -0.5px;
  }
  .detail-layout__meta {
    font-size: 0.8125rem;
  }
  .detail-layout__tabs {
    margin-top: 12px;
  }
  .detail-layout__content {
    padding-top: 12px;
  }
}
</style>
