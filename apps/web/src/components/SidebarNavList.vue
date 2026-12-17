<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Entrées de la barre latérale (design/cinema/DESIGN.md §3) : sections en
// micro-libellés, groupes repliables (Films, Séries, Téléchargements,
// Activité) et compteurs en pilule (`.hb-nav-badge`, logique partagée avec
// la page Plus du mobile dans `app/nav-badges.ts`).
// Entrées de 44 px au rayon 14 ; l'entrée de la page courante porte
// `aria-current="page"` sur `surfaceActive`.
// En rail (barre repliée), icônes seules : libellé en infobulle, compteurs et
// incidents en pastille sur l'icône, groupes ouverts en menu à droite.
import { computed, mergeProps, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import type { DrawerServiceItem, DrawerServiceSection } from '../app/drawer';
import { cappedCount, useNavBadges } from '../app/nav-badges';
import { useHubarrTheme } from '../app/theme/controller';
import ServiceDot from './ds/ServiceDot.vue';
import { msError } from './symbols';

const props = defineProps<{ sections: DrawerServiceSection[]; rail?: boolean }>();
const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const theme = useHubarrTheme();
// Groupes (Films, Séries, Téléchargements, Activité) ouverts par défaut.
const opened = ref<string[]>([]);
watch(
  () => props.sections,
  (list) => {
    opened.value = list.flatMap((section) =>
      section.items.filter((item) => item.children).map((item) => item.key),
    );
  },
  { immediate: true },
);

const badges = useNavBadges();
const label = (item: DrawerServiceItem) => item.label ?? t(item.labelKey ?? '');
const sectionTitle = (section: DrawerServiceSection) =>
  t(section.titleKey ?? '', { count: section.items.length });
const markerColor = (item: DrawerServiceItem) =>
  item.color ? item.color[theme.dark.value ? 'dark' : 'light'] : undefined;

// Entrée active : routes déclarées (Découvrir et ses onglets…), sinon la page
// de l'entrée et ses sous-pages (fiche d'un film), Accueil à l'identique. Une
// entrée de service ne l'est pas sur la page d'un autre service rangée sous son
// chemin (Livres : `/livres/bookorbit` de BookOrbit sous `/livres` de Chaptarr, #508).
const currentPath = computed(() => route.path.replace(/\/+$/, ''));
const currentService = computed(
  () => [...route.matched].reverse().find((record) => record.meta.service)?.meta.service,
);
function isActive(item: DrawerServiceItem): boolean {
  if (item.activeRoutes) return item.activeRoutes.has(String(route.name));
  if (item.to === undefined) return false;
  const target = router.resolve(item.to).path.replace(/\/+$/, '');
  if (item.key === 'sidebar.nav.home') return currentPath.value === target;
  if (currentPath.value === target) return true;
  if (!currentPath.value.startsWith(`${target}/`)) return false;
  return (
    item.service === undefined ||
    currentService.value === undefined ||
    currentService.value === item.service
  );
}
// Groupe actif en rail : la page courante est celle d'une de ses entrées.
const groupActive = (item: DrawerServiceItem) => (item.children ?? []).some(isActive);
const activeAttrs = (item: DrawerServiceItem) => ({
  active: isActive(item),
  'aria-current': isActive(item) ? ('page' as const) : undefined,
});

const { badgeFor, countLabel, speedText, healthLabel } = badges;

// Rail : pastille de l'icône (incident d'abord, puis débit et compteurs) et
// libellé complet de l'infobulle.
function railBadge(item: DrawerServiceItem): string | null {
  if (badges.groupDown(item)) return 'error';
  if (item.badge === 'health') return badges.healthIncident.value ? 'error' : null;
  if (badges.speedOf(item) !== null) return 'success';
  if (badges.badgeOf(item) === 0) return null;
  return item.badge === 'streams' ? 'success' : 'primary';
}
function railLabel(item: DrawerServiceItem): string {
  const speed = badges.speedOf(item);
  const count = badges.badgeOf(item);
  const detail = badges.groupDown(item)
    ? t('topbar.health.status.down')
    : speed !== null
      ? speedText(speed, 'sidebar.download_speed')
      : badges.healthCount(item) !== null
        ? healthLabel()
        : (countLabel(item) ?? (count > 0 ? cappedCount(count) : null));
  return detail === null ? label(item) : `${label(item)} · ${detail}`;
}
</script>

<template>
  <v-list v-if="rail" nav class="sidebar__list sidebar__list--rail">
    <template v-for="section in sections" :key="section.titleKey ?? 'head'">
      <v-divider v-if="section.titleKey" class="sidebar__rail-divider" />
      <template v-for="item in section.items" :key="item.key">
        <v-menu v-if="item.children" location="end" :offset="8">
          <template #activator="{ props: menu }">
            <v-tooltip location="end" :text="railLabel(item)">
              <template #activator="{ props: tip }">
                <v-list-item
                  v-bind="mergeProps(menu, tip)"
                  :active="groupActive(item)"
                  :aria-label="railLabel(item)"
                  class="sidebar__item"
                  :data-drawer-item="item.key"
                >
                  <template #prepend>
                    <v-badge
                      :model-value="railBadge(item) !== null"
                      :color="railBadge(item) ?? undefined"
                      dot
                    >
                      <v-icon :icon="item.icon" />
                    </v-badge>
                  </template>
                </v-list-item>
              </template>
            </v-tooltip>
          </template>
          <v-list nav class="sidebar__list sidebar__menu" :data-drawer-group="item.key">
            <v-list-subheader class="sidebar__section">{{ label(item) }}</v-list-subheader>
            <v-list-item
              v-for="child in item.children"
              :key="child.key"
              :to="child.to"
              v-bind="activeAttrs(child)"
              class="sidebar__item"
              :data-drawer-item="child.key"
            >
              <template #prepend>
                <ServiceDot
                  :service="child.service"
                  :color="markerColor(child)"
                  class="sidebar__dot"
                />
              </template>
              <v-list-item-title>{{ label(child) }}</v-list-item-title>
              <template v-if="badgeFor(child)" #append>
                <span
                  class="hb-nav-badge"
                  :class="{
                    'hb-nav-badge--error': badgeFor(child)?.error,
                    'hb-nav-badge--live': badgeFor(child)?.live,
                  }"
                  :role="badgeFor(child)?.down ? 'img' : undefined"
                  :aria-label="badgeFor(child)?.label"
                  :title="badgeFor(child)?.down ? badgeFor(child)?.label : undefined"
                  :data-test="badgeFor(child)?.test"
                  ><v-icon v-if="badgeFor(child)?.down" :icon="msError" size="14" />{{
                    badgeFor(child)?.text
                  }}</span
                >
              </template>
            </v-list-item>
          </v-list>
        </v-menu>
        <v-tooltip v-else location="end" :text="railLabel(item)">
          <template #activator="{ props: tip }">
            <v-list-item
              v-bind="{ ...tip, ...activeAttrs(item) }"
              :to="item.to"
              :aria-label="railLabel(item)"
              class="sidebar__item"
              :data-drawer-item="item.key"
            >
              <template #prepend>
                <v-badge
                  :model-value="railBadge(item) !== null"
                  :color="railBadge(item) ?? undefined"
                  dot
                >
                  <v-icon :icon="item.icon" />
                </v-badge>
              </template>
            </v-list-item>
          </template>
        </v-tooltip>
      </template>
    </template>
  </v-list>
  <v-list v-else v-model:opened="opened" nav class="sidebar__list">
    <template v-for="section in sections" :key="section.titleKey ?? 'head'">
      <v-list-subheader v-if="section.titleKey" class="sidebar__section">{{
        sectionTitle(section)
      }}</v-list-subheader>
      <template v-for="item in section.items" :key="item.key">
        <v-list-group v-if="item.children" :value="item.key">
          <template #activator="{ props: group }">
            <v-list-item
              v-bind="group"
              :prepend-icon="item.icon"
              :title="label(item)"
              class="sidebar__item"
              :data-drawer-item="item.key"
            >
              <template v-if="badgeFor(item, true)" #append>
                <span
                  class="hb-nav-badge"
                  :class="{ 'hb-nav-badge--live': badgeFor(item, true)?.live }"
                  :aria-label="badgeFor(item, true)?.label"
                  :data-test="badgeFor(item, true)?.test"
                  >{{ badgeFor(item, true)?.text }}</span
                >
              </template>
            </v-list-item>
          </template>
          <v-list-item
            v-for="child in item.children"
            :key="child.key"
            :to="child.to"
            v-bind="activeAttrs(child)"
            class="sidebar__item sidebar__item--child"
            :data-drawer-item="child.key"
          >
            <template #prepend>
              <ServiceDot
                :service="child.service"
                :color="markerColor(child)"
                class="sidebar__dot"
              />
            </template>
            <v-list-item-title>{{ label(child) }}</v-list-item-title>
            <template v-if="badgeFor(child)" #append>
              <span
                class="hb-nav-badge"
                :class="{
                  'hb-nav-badge--error': badgeFor(child)?.error,
                  'hb-nav-badge--live': badgeFor(child)?.live,
                }"
                :role="badgeFor(child)?.down ? 'img' : undefined"
                :aria-label="badgeFor(child)?.label"
                :title="badgeFor(child)?.down ? badgeFor(child)?.label : undefined"
                :data-test="badgeFor(child)?.test"
                ><v-icon v-if="badgeFor(child)?.down" :icon="msError" size="14" />{{
                  badgeFor(child)?.text
                }}</span
              >
            </template>
          </v-list-item>
        </v-list-group>
        <v-list-item
          v-else
          :to="item.to"
          :prepend-icon="item.icon"
          :title="label(item)"
          v-bind="activeAttrs(item)"
          class="sidebar__item"
          :data-drawer-item="item.key"
        >
          <template v-if="badgeFor(item)" #append>
            <span
              class="hb-nav-badge"
              :class="{
                'hb-nav-badge--error': badgeFor(item)?.error,
                'hb-nav-badge--live': badgeFor(item)?.live,
              }"
              :role="badgeFor(item)?.down ? 'img' : undefined"
              :aria-label="badgeFor(item)?.label"
              :title="badgeFor(item)?.down ? badgeFor(item)?.label : undefined"
              :data-test="badgeFor(item)?.test"
              ><v-icon v-if="badgeFor(item)?.down" :icon="msError" size="14" />{{
                badgeFor(item)?.text
              }}</span
            >
          </template>
        </v-list-item>
      </template>
    </template>
  </v-list>
</template>

<style scoped>
.sidebar__list {
  padding: 0;
  background: transparent;
}
/* Titres de section : micro-libellés 11 px 700 en capitales, `muted`. */
.sidebar__section {
  min-height: 0;
  padding: 16px 12px 6px;
  color: rgb(var(--v-theme-muted));
  font-size: var(--hb-text-micro);
  font-weight: 700;
  letter-spacing: var(--hb-tracking-micro);
  line-height: 1.2;
  text-transform: uppercase;
  opacity: 1;
}
/* Entrées : 44 px, rayon 14, icône de 20 px, 15 px 500 ; active sur
   `surface-active`, texte `on-accent-soft` en 700. */
.sidebar__list :deep(.sidebar__item) {
  --v-list-prepend-gap: 12px;
  min-height: var(--hb-nav-item-height);
  margin-bottom: 2px;
  padding: 0 10px 0 12px;
  border-radius: var(--hb-radius-nav-item);
  color: rgb(var(--v-theme-on-surface));
}
.sidebar__list :deep(.sidebar__item .v-list-item-title) {
  font-size: var(--hb-text-body);
  font-weight: 500;
  white-space: nowrap;
}
.sidebar__list :deep(.sidebar__item .v-list-item__prepend > .v-icon),
.sidebar__list :deep(.sidebar__item .v-list-item__prepend > .v-badge .v-icon) {
  opacity: 1;
  font-size: 20px;
}
.sidebar__list :deep(.sidebar__item .v-list-item__append) {
  padding-inline-start: 6px;
}
/* Pas d'écart Vuetify avant le compteur : « Téléchargements » et
   « ↓ 22 Mo/s » tiennent ensemble dans les 264 px utiles. */
.sidebar__list :deep(.sidebar__item .v-list-item__append > .v-list-item__spacer) {
  display: none;
}
.sidebar__list :deep(.sidebar__item--child) {
  padding-inline-start: 44px;
}
.sidebar__list :deep(.sidebar__item:hover > .v-list-item__overlay) {
  opacity: 0.04;
}
.sidebar__list :deep(.sidebar__item.v-list-item--active) {
  background: rgb(var(--v-theme-surface-active));
  color: rgb(var(--v-theme-on-accent-soft));
}
.sidebar__list :deep(.sidebar__item.v-list-item--active .v-list-item-title) {
  font-weight: 700;
}
.sidebar__list :deep(.sidebar__item.v-list-item--active > .v-list-item__overlay) {
  opacity: 0;
}
.sidebar__dot {
  margin-inline-end: 12px;
}
/* Rail : entrées carrées centrées, sans libellé ni compteur (pastille sur l'icône). */
.sidebar__list--rail :deep(.sidebar__item) {
  justify-content: center;
  padding-inline: 12px;
}
.sidebar__list--rail :deep(.sidebar__item .v-list-item__prepend) {
  margin: 0;
}
.sidebar__list--rail :deep(.sidebar__item .v-list-item__spacer) {
  display: none;
}
.sidebar__rail-divider {
  margin: 10px 6px;
}
/* Menu d'un groupe en rail : carte flottante, mêmes entrées. */
.sidebar__menu {
  min-width: 240px;
  padding: 6px;
  border-radius: var(--hb-radius-menu);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--hb-shadow-floating);
}
.sidebar__menu .sidebar__section {
  padding-top: 8px;
}
</style>
