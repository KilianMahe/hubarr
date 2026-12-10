<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Gabarit d'une carte de widget de l'accueil (design/cinema/DESIGN.md §4 et
// §5) : rayon 24, padding 16 ; titre petit (13 px 600 `muted`) sur une case
// compacte (une rangée sur PC, S sur mobile, `useWidgetSize`), sinon titre de
// section en Sora 16 ; contenu à droite du titre (`append`), lien d'action en
// `link` suivi d'une flèche, état de chargement, contenu. Variante `accent`
// (widgets d'action, Demandes) : fond `primary`, texte `on-primary`.
// `icon` reste accepté par les cartes mais n'est plus affiché ; la flèche
// finale des libellés (« Calendrier → ») est remplacée par l'icône. Sur une
// case compacte, le lien n'est plus que la flèche (libellé en nom accessible).
// Le corps ne défile jamais (`v-fit`) : ce qui ne tient pas est masqué.
import { computed } from 'vue';
import type { RouteLocationRaw } from 'vue-router';
import { msArrowForward } from '../../../components/symbols';
import { vFit } from '../../../app/fit';
import { isCompact, useWidgetSize } from '../widget-size';

defineProps<{
  title: string;
  icon?: string | undefined;
  to?: RouteLocationRaw | undefined;
  linkLabel?: string | undefined;
  loading?: boolean;
  /** Variante accent : fond `primary`, texte `on-primary`. */
  accent?: boolean;
}>();
const size = useWidgetSize();
const compact = computed(() => isCompact(size.value));
/** Libellé sans la flèche finale (« Calendrier → »), remplacée par l'icône. */
const label = (text: string) => text.replace(/\s*→\s*$/, '');
</script>

<template>
  <v-card
    class="dash-card h-100"
    :class="{ 'dash-card--compact': compact, 'dash-card--accent': accent }"
    v-bind="accent ? { color: 'primary', variant: 'flat' as const } : {}"
  >
    <div class="dash-card__head">
      <h2 class="dash-card__title">{{ title }}</h2>
      <v-spacer />
      <slot name="append" />
      <v-btn
        v-if="to && linkLabel && compact"
        :to="to"
        :icon="msArrowForward"
        variant="text"
        :color="accent ? undefined : 'link'"
        size="small"
        :aria-label="label(linkLabel)"
        :title="label(linkLabel)"
        class="dash-card__link"
      />
      <v-btn
        v-else-if="to && linkLabel"
        :to="to"
        :append-icon="msArrowForward"
        variant="text"
        :color="accent ? undefined : 'link'"
        size="small"
        class="dash-card__link"
        >{{ label(linkLabel) }}</v-btn
      >
    </div>
    <v-progress-linear v-if="loading" indeterminate color="primary" />
    <div v-fit class="dash-card__body">
      <slot />
    </div>
  </v-card>
</template>

<style scoped>
.dash-card__head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 12px 12px 4px 16px;
}
.dash-card__title {
  margin: 0;
  font-family: var(--hb-font-heading);
  font-size: 16px;
  font-weight: 600;
}
/* Case compacte : titre 13 px 600 `muted`, en DM Sans. */
.dash-card--compact .dash-card__title {
  color: rgb(var(--v-theme-muted));
  font-family: var(--hb-font-ui);
  font-size: 13px;
}
.dash-card--accent .dash-card__title {
  color: inherit;
}
.dash-card__link {
  font-size: 13px;
  font-weight: 700;
}
/* La carte remplit sa case : le contenu prend la hauteur sous le titre, sans
   jamais défiler (`v-fit`) ; un message vide (`.dash-card__empty`) s'y centre. */
.dash-card {
  display: flex;
  flex-direction: column;
}
.dash-card__body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  padding: 0 16px 16px;
}
.dash-card__body > :slotted(.dash-card__empty) {
  margin-block: auto;
  text-align: center;
}
</style>
