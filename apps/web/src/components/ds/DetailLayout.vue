<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Mise en page d'une fiche (film, série ; design/refonte/DESIGN.md §4) :
// bandeau légèrement teinté (`tone` : film ou série, image de fond très
// estompée) avec retour et fil d'Ariane « Films / ● Instance / Titre » (grand
// écran), affiche, puis `status` (pastilles d'état), le titre (h1, seul titre
// de l'écran), `meta` (année, durée, genres, notes) et `actions` (rangée de
// boutons, grand écran : sur mobile, la barre d'actions fixe les porte).
// Avec `posterLarge`, l'affiche s'agrandit au clic (`PosterZoom`).
// `tabs` (onglets de la fiche, plan des écarts C1) suit le bandeau, sur toute
// la largeur ; le contenu vient ensuite.
import { instanceColor, isInstanceType, type InstanceType } from '@hubarr/shared';
import type { RouteLocationRaw } from 'vue-router';
import { instancesOf } from '../../app/services';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { useSessionStore } from '../../app/stores/session';
import { useHubarrTheme } from '../../app/theme/controller';
import { msArrowBack } from '../symbols';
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
  /** Instance de la fiche (fil d'Ariane) ; Chaptarr, à instance unique : sans instance. */
  service?: InstanceType | 'chaptarr';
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
  // Service à instance unique (Livres, lot 36) : la famille seule, sans instance.
  if (props.service === 'chaptarr')
    return { family: t('sidebar.nav.books'), name: null, color: null, to: { name: 'chaptarr' } };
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
    class="detail-layout"
    :class="[
      `detail-layout--${tone ?? 'movie'}`,
      { 'detail-layout--art': fanart, 'detail-layout--square': square },
    ]"
  >
    <section class="detail-layout__hero">
      <img v-if="fanart" :src="fanart" alt="" class="detail-layout__fanart" />
      <div class="detail-layout__inner">
        <div class="detail-layout__top">
          <v-btn
            :icon="msArrowBack"
            variant="text"
            size="small"
            class="detail-layout__back"
            :aria-label="t('common.action.back')"
            :title="t('common.action.back')"
            :data-test="backTest ?? 'detail-back'"
            @click="emit('back')"
          />
          <nav
            v-if="crumb && !smAndDown"
            class="detail-layout__crumb text-muted"
            :aria-label="t('media.detail.breadcrumb')"
          >
            <router-link :to="crumb.to" class="detail-layout__crumb-link">{{
              crumb.family
            }}</router-link>
            <template v-if="crumb.name !== null">
              <span aria-hidden="true">/</span>
              <router-link :to="crumb.to" class="detail-layout__crumb-link text-link">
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
    <div v-if="$slots.tabs" class="detail-layout__tabs">
      <div class="detail-layout__tabs-inner"><slot name="tabs" /></div>
    </div>
    <div class="detail-layout__content">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.detail-layout {
  --hero-tint: rgb(var(--v-theme-error));
  padding-bottom: 32px;
}
.detail-layout--series {
  --hero-tint: rgb(var(--v-theme-primary));
}
.detail-layout--book {
  --hero-tint: rgb(var(--v-theme-secondary));
}
.detail-layout--music {
  --hero-tint: rgb(var(--v-theme-success));
}
.detail-layout--square .detail-layout__poster {
  aspect-ratio: 1;
}
/* Bandeau : fond de page légèrement teinté, image de fond très estompée. */
.detail-layout__hero {
  position: relative;
  overflow: hidden;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  background: color-mix(in srgb, var(--hero-tint) 7%, rgb(var(--v-theme-background)));
}
.detail-layout__fanart {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 25%;
  opacity: 0.14;
}
.detail-layout__inner {
  position: relative;
  max-width: 1240px;
  margin: 0 auto;
  padding: 12px 36px 32px;
}
.detail-layout__top {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  margin-left: -8px;
}
.detail-layout__crumb {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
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
  color: rgb(var(--v-theme-on-surface));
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
  width: 100%;
  aspect-ratio: 2 / 3;
  overflow: hidden;
  border-radius: 14px;
  background: rgb(var(--v-theme-surface-alt));
}
.detail-layout__poster img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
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
  font-size: 2.5rem;
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.02em;
}
.detail-layout__meta {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.detail-layout__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
}
.detail-layout__tabs {
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.detail-layout__tabs-inner {
  max-width: 1240px;
  margin: 0 auto;
  padding: 0 36px;
}
.detail-layout__content {
  max-width: 1240px;
  margin: 0 auto;
  padding: 24px 36px 0;
}
/* Mobile : affiche réduite et titre côte à côte, actions dans la barre fixe. */
@media (max-width: 959px) {
  .detail-layout__inner {
    padding: 4px 16px 20px;
  }
  .detail-layout__head {
    grid-template-columns: 112px minmax(0, 1fr);
    gap: 16px;
    margin-top: 4px;
  }
  .detail-layout__poster {
    border-radius: 10px;
  }
  .detail-layout__heading {
    gap: 8px;
  }
  .detail-layout__title {
    font-size: 1.5rem;
  }
  .detail-layout__content {
    padding: 16px 16px 0;
  }
  .detail-layout__tabs-inner {
    padding: 0 8px;
  }
}
</style>
