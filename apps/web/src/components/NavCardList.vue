<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Entrées de navigation en cartes de la page Plus (design/cinema/DESIGN.md §3,
// `captures/B2-Menu-Complet-*.png`) : un titre de section en capitales, puis
// une carte de lignes de 52 px (cercle d'icône `accentSoft`, libellé,
// compteur, chevron). Un groupe (plusieurs instances Radarr, sources
// d'activité…) devient une ligne d'en-tête suivie d'une ligne par entrée,
// avec son repère de couleur. Compteurs partagés avec la barre latérale
// (`app/nav-badges.ts`).
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DrawerServiceItem, DrawerServiceSection } from '../app/drawer';
import { useNavBadges, type NavBadge } from '../app/nav-badges';
import { useHubarrTheme } from '../app/theme/controller';
import ServiceDot from './ds/ServiceDot.vue';
import { msChevronRight, msError } from './symbols';

const props = defineProps<{ sections: DrawerServiceSection[] }>();
const { t } = useI18n();
const theme = useHubarrTheme();
const { badgeFor } = useNavBadges();

/** Ligne d'une carte : en-tête de groupe, entrée de groupe ou entrée simple. */
interface Row {
  kind: 'group' | 'child' | 'link';
  item: DrawerServiceItem;
  label: string;
  badge: NavBadge | null;
  /** Nom accessible : libellé, puis ce que dit la pastille. */
  name: string | undefined;
}

const label = (item: DrawerServiceItem) => item.label ?? t(item.labelKey ?? '');
function row(kind: Row['kind'], item: DrawerServiceItem): Row {
  const badge = badgeFor(item, kind === 'group');
  const text = label(item);
  return {
    kind,
    item,
    label: text,
    badge,
    name: badge?.label ? `${text} · ${badge.label}` : undefined,
  };
}
const cards = computed(() =>
  props.sections.map((section) => ({
    key: section.titleKey ?? 'head',
    title: t(section.titleKey ?? '', { count: section.items.length }),
    rows: section.items.flatMap((item) =>
      item.children
        ? [row('group', item), ...item.children.map((child) => row('child', child))]
        : [row('link', item)],
    ),
  })),
);
const markerColor = (item: DrawerServiceItem) =>
  item.color ? item.color[theme.dark.value ? 'dark' : 'light'] : undefined;
</script>

<template>
  <div class="hb-nav-cards">
    <section
      v-for="card in cards"
      :key="card.key"
      class="hb-nav-card__section"
      :data-more-section="card.key"
    >
      <h2 class="hb-nav-card__title">{{ card.title }}</h2>
      <ul class="hb-nav-card__card">
        <li v-for="line in card.rows" :key="`${line.kind}:${line.item.key}`">
          <!-- En-tête d'un groupe : non interactif, ses entrées suivent. -->
          <div
            v-if="line.kind === 'group'"
            class="hb-nav-card__row hb-nav-card__row--group"
            :data-drawer-item="line.item.key"
          >
            <span class="hb-nav-card__icon"><v-icon :icon="line.item.icon" size="18" /></span>
            <span class="hb-nav-card__label">{{ line.label }}</span>
            <span
              v-if="line.badge"
              class="hb-nav-card__badge"
              :class="{ 'hb-nav-card__badge--live': line.badge.live }"
              :aria-label="line.badge.label"
              :data-test="line.badge.test"
              >{{ line.badge.text }}</span
            >
          </div>
          <router-link
            v-else
            :to="line.item.to ?? ''"
            class="hb-nav-card__row"
            :class="{ 'hb-nav-card__row--child': line.kind === 'child' }"
            :aria-label="line.name"
            :data-drawer-item="line.item.key"
          >
            <ServiceDot
              v-if="line.kind === 'child'"
              :service="line.item.service"
              :color="markerColor(line.item)"
            />
            <span v-else class="hb-nav-card__icon"
              ><v-icon :icon="line.item.icon" size="18"
            /></span>
            <span class="hb-nav-card__label">{{ line.label }}</span>
            <span
              v-if="line.badge"
              class="hb-nav-card__badge"
              :class="{
                'hb-nav-card__badge--error': line.badge.error,
                'hb-nav-card__badge--live': line.badge.live,
              }"
              :data-test="line.badge.test"
              ><v-icon v-if="line.badge.down" :icon="msError" size="14" />{{
                line.badge.text
              }}</span
            >
            <v-icon :icon="msChevronRight" size="18" class="hb-nav-card__chevron" />
          </router-link>
        </li>
      </ul>
    </section>
  </div>
</template>
