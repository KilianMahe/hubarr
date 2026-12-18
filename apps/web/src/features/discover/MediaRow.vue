<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Rangée horizontale de cartes (sections de la découverte, du dashboard) :
// titre, lien facultatif, commandes propres à la rangée (emplacement
// `actions`), défilement par les flèches de `ScrollRow` (sans barre).
// `posters` (pages Découvrir, design/cinema/DESIGN.md §4, `PC-Decouvrir`,
// `B2-Decouvrir`) : titre Sora 17 (15 sur mobile) et sous-titre 13 px
// dessous, « Tout voir → » en `link` ; sur PC, affiches de la largeur d'une
// colonne de la grille (`.hb-poster-cols`, 8 à 1920 px, 6 à 1440 px) ; sur
// mobile, affiches de 124 px, gap 12, défilement de bord à bord.
import type { RouteLocationRaw } from 'vue-router';
import { computed } from 'vue';
import { useDisplay } from 'vuetify';
import ScrollRow from '../../components/ScrollRow.vue';

const props = defineProps<{
  title: string;
  subtitle?: string;
  to?: RouteLocationRaw;
  linkLabel?: string;
  loading?: boolean;
  posters?: boolean;
}>();
const { smAndDown } = useDisplay();
/** Largeur d'une affiche : une colonne de la grille sur PC, 124 px sur mobile. */
const itemWidth = computed(() => {
  if (!props.posters) return undefined;
  return smAndDown.value
    ? '124px'
    : 'calc((100% - (var(--hb-poster-cols) - 1) * var(--hb-poster-gap)) / var(--hb-poster-cols))';
});
const gap = computed(() => (props.posters && !smAndDown.value ? 16 : 12));
</script>

<template>
  <section class="media-row" :class="{ 'media-row--posters hb-poster-cols': posters }">
    <div v-if="posters" class="media-row__head">
      <div class="media-row__heading">
        <h2 class="hb-section-title">{{ title }}</h2>
        <div v-if="subtitle" class="media-row__subtitle text-muted">{{ subtitle }}</div>
      </div>
      <slot name="actions" />
      <v-btn
        v-if="to && linkLabel"
        :to="to"
        variant="text"
        size="small"
        class="detail-link-action media-row__link"
        >{{ linkLabel }}</v-btn
      >
    </div>
    <div v-else class="media-row__bar d-flex flex-wrap align-center mb-2 ga-2">
      <h2 class="media-row__title">{{ title }}</h2>
      <span v-if="subtitle" class="media-row__subtitle text-muted">{{ subtitle }}</span>
      <v-spacer />
      <slot name="actions" />
      <v-btn v-if="to && linkLabel" :to="to" variant="text" size="small">{{ linkLabel }}</v-btn>
    </div>
    <ScrollRow
      :item-width="itemWidth"
      :gap="gap"
      :class="{ 'media-row__bleed': posters && smAndDown }"
    >
      <template v-if="loading">
        <v-skeleton-loader
          v-for="i in 8"
          :key="i"
          type="image"
          :width="posters ? undefined : 150"
          :height="posters ? undefined : 225"
          class="media-row__skeleton"
        />
      </template>
      <slot v-else />
    </ScrollRow>
  </section>
</template>

<style scoped>
.media-row {
  margin-bottom: 28px;
}
.media-row__title {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 600;
}
.media-row__subtitle {
  font-size: 0.8125rem;
}
.media-row--posters {
  margin-bottom: 32px;
}
.media-row__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 8px 12px;
  margin-bottom: 12px;
}
.media-row__heading {
  flex: 1 1 auto;
  min-width: 0;
}
.media-row__subtitle {
  margin-top: 2px;
}
.v-btn.media-row__link {
  font-size: 0.8125rem;
  font-weight: 700;
}
.media-row--posters .media-row__skeleton {
  aspect-ratio: 2 / 3;
  border-radius: 16px;
}
/* Mobile : la rangée défile jusqu'aux bords de l'écran. */
.media-row__bleed {
  margin-inline: calc(-1 * var(--hb-page-margin));
}
.media-row__bleed :deep(.scroll-row__track) {
  padding-inline: var(--hb-page-margin);
  scroll-padding-inline: var(--hb-page-margin);
}
@media (max-width: 959px) {
  .media-row {
    margin-bottom: 20px;
  }
  .media-row--posters {
    margin-bottom: 24px;
  }
}
</style>
