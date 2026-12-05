<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Entrées de navigation (design/refonte/DESIGN.md §3) : sections, groupes
// repliables (Films, Séries, Téléchargements, Activité) et compteurs (demandes
// en attente, téléchargements actifs, lectures en cours, services qui
// répondent sur l'entrée Services des admins). Partagées par la
// barre latérale et la page Plus du mobile.
// En rail (barre repliée), icônes seules : libellé en infobulle, compteurs et
// incidents en pastille sur l'icône, groupes ouverts en menu à droite.
import { libraryCountsSchema, seerrPendingCountSchema, type LibraryCounts } from '@hubarr/shared';
import { useQuery } from '@tanstack/vue-query';
import { computed, mergeProps, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { healthColor, type DrawerServiceItem, type DrawerServiceSection } from '../app/drawer';
import { downloadBadges } from '../app/download-watch';
import { compactSpeed, useLiveDownloadSpeed } from '../app/download-speed';
import { healthRows, useServicesHealth } from '../app/health';
import { useLiveQuery } from '../app/live';
import { isConfigured } from '../app/services';
import { useStreamCount } from '../app/streams';
import { useSessionStore } from '../app/stores/session';
import { useHubarrTheme } from '../app/theme/controller';
import { seerrApi } from '../features/seerr/seerr-api';
import ServiceDot from './ds/ServiceDot.vue';

const props = defineProps<{ sections: DrawerServiceSection[]; rail?: boolean }>();
const { t, n, locale } = useI18n();
const session = useSessionStore();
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

const health = useServicesHealth();
const label = (item: DrawerServiceItem) => item.label ?? t(item.labelKey ?? '');
// Seul un service injoignable est signalé dans la liste (l'entrée Services résume le reste).
const down = (item: DrawerServiceItem) => healthColor(health.data.value, item) === 'error';
// Entrée Services (admins) : services qui répondent sur services configurés.
const healthSummary = computed(() => {
  const rows = health.data.value ? healthRows(health.data.value) : [];
  return { ok: rows.filter((row) => row.state).length, total: rows.length };
});
const healthIncident = computed(() => healthSummary.value.ok < healthSummary.value.total);
const healthCount = (item: DrawerServiceItem): string | null =>
  item.badge === 'health' && healthSummary.value.total > 0
    ? `${healthSummary.value.ok}/${healthSummary.value.total}`
    : null;
const healthLabel = () =>
  t('sidebar.health.count', { ok: healthSummary.value.ok, total: healthSummary.value.total });
const markerColor = (item: DrawerServiceItem) =>
  item.color ? item.color[theme.dark.value ? 'dark' : 'light'] : undefined;
// Entrée active sur plusieurs routes (Découvrir et ses onglets).
const activeProps = (item: DrawerServiceItem) =>
  item.activeRoutes ? { active: item.activeRoutes.has(String(route.name)) } : {};

// Lectures en cours (entrée Activité), source d'activité choisie.
const { streamCount } = useStreamCount();
// Demandes Seerr en attente (badge de l'entrée Demandes).
const seerrEnabled = computed(() => isConfigured(session.services, 'seerr'));
const seerrPending = useQuery({
  queryKey: ['drawer', 'seerr-pending'],
  queryFn: ({ signal }) => seerrApi.pendingCount(signal),
  enabled: seerrEnabled,
  refetchInterval: useLiveQuery({
    topic: () => (seerrEnabled.value ? 'seerr.pending' : null),
    queryKey: ['drawer', 'seerr-pending'],
    mode: 'set',
    map: (data) => seerrPendingCountSchema.parse(data),
    fallbackMs: 60_000,
  }),
  retry: false,
});

// Nombre de films/séries par instance (plan des écarts A4) : flux temps réel
// seulement (`library.counts`, 5 min), aucune relecture HTTP périodique.
const hasLibrary = computed(
  () => isConfigured(session.services, 'radarr') || isConfigured(session.services, 'sonarr'),
);
const libraryCounts = useQuery<LibraryCounts | null>({
  queryKey: ['drawer', 'library-counts'],
  queryFn: () => null,
  enabled: false,
});
useLiveQuery({
  topic: () => (hasLibrary.value ? 'library.counts' : null),
  queryKey: ['drawer', 'library-counts'],
  mode: 'set',
  map: (data) => libraryCountsSchema.parse(data),
  // Requête désactivée : seul le flux la remplit.
  fallbackMs: 0,
});
/** Nombre d'éléments de l'instance d'une entrée de bibliothèque, `null` s'il est inconnu. */
function libraryCount(item: DrawerServiceItem): number | null {
  const counts = libraryCounts.data.value;
  if (item.badge !== 'library' || !counts || !item.instance) return null;
  const service = item.service === 'sonarr' ? 'sonarr' : 'radarr';
  return counts[service][item.instance] ?? null;
}

// Débit en direct de tous les clients (plan des écarts B2), sur l'entrée Téléchargements.
const liveSpeed = useLiveDownloadSpeed();
const speedOf = (item: DrawerServiceItem): string | null =>
  item.key === 'downloads' && liveSpeed.value > 0
    ? compactSpeed(liveSpeed.value, locale.value)
    : null;

function badgeOf(item: DrawerServiceItem): number {
  if (item.badge === 'seerr') return seerrPending.data.value?.pending ?? 0;
  if (item.badge === 'streams') return streamCount.value;
  if (item.badge === 'download')
    return item.key === 'downloads'
      ? Object.values(downloadBadges).reduce((sum, count) => sum + count, 0)
      : (downloadBadges[item.key] ?? 0);
  return 0;
}
const capped = (count: number) => (count > 99 ? '99+' : String(count));
function badgeLabel(item: DrawerServiceItem): string | undefined {
  const count = badgeOf(item);
  if (count === 0) return undefined;
  if (item.badge === 'seerr') return t('sidebar.pending', { count });
  if (item.badge === 'streams') return t('sidebar.streams', { count });
  return undefined;
}

// Rail : pastille de l'icône (incident d'abord, puis débit et compteurs) et
// libellé complet de l'infobulle.
function railBadge(item: DrawerServiceItem): string | null {
  if (down(item) || (item.children ?? []).some(down)) return 'error';
  if (item.badge === 'health') return healthIncident.value ? 'error' : null;
  if (speedOf(item) !== null) return 'success';
  if (badgeOf(item) === 0) return null;
  return item.badge === 'streams' ? 'success' : 'primary';
}
function railLabel(item: DrawerServiceItem): string {
  const detail =
    down(item) || (item.children ?? []).some(down)
      ? t('topbar.health.status.down')
      : speedOf(item) !== null
        ? t('sidebar.download_speed', { speed: speedOf(item) })
        : healthCount(item) !== null
          ? healthLabel()
          : (badgeLabel(item) ?? (badgeOf(item) > 0 ? capped(badgeOf(item)) : null));
  return detail === null ? label(item) : `${label(item)} · ${detail}`;
}
// Groupe actif en rail : la page courante est celle d'une de ses entrées.
const groupActive = (item: DrawerServiceItem) =>
  (item.children ?? []).some(
    (child) => child.to !== undefined && route.path.startsWith(router.resolve(child.to).path),
  );
</script>

<template>
  <v-list v-if="rail" nav density="compact" class="sidebar__list sidebar__list--rail">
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
          <v-list
            nav
            density="compact"
            class="sidebar__list sidebar__menu"
            :data-drawer-group="item.key"
          >
            <v-list-subheader class="sidebar__section">{{ label(item) }}</v-list-subheader>
            <v-list-item
              v-for="child in item.children"
              :key="child.key"
              :to="child.to"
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
              <template #append>
                <span
                  v-if="down(child)"
                  class="sidebar__down"
                  role="img"
                  :aria-label="t('topbar.health.status.down')"
                />
                <span v-else-if="badgeOf(child) > 0" class="sidebar__count mono">{{
                  capped(badgeOf(child))
                }}</span>
                <span v-else-if="libraryCount(child) !== null" class="sidebar__total mono">{{
                  n(libraryCount(child) ?? 0)
                }}</span>
              </template>
            </v-list-item>
          </v-list>
        </v-menu>
        <v-tooltip v-else location="end" :text="railLabel(item)">
          <template #activator="{ props: tip }">
            <v-list-item
              v-bind="{ ...tip, ...activeProps(item) }"
              :to="item.to"
              :exact="item.key === 'sidebar.nav.home'"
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
  <v-list v-else v-model:opened="opened" nav density="compact" class="sidebar__list">
    <template v-for="section in sections" :key="section.titleKey ?? 'head'">
      <v-list-subheader v-if="section.titleKey" class="sidebar__section">{{
        t(section.titleKey)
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
              <template v-if="badgeOf(item) > 0" #append>
                <span
                  class="sidebar__count mono"
                  :class="{ 'sidebar__count--live': item.badge === 'streams' }"
                  :aria-label="badgeLabel(item)"
                  :data-test="`drawer-badge-${item.key}`"
                  >{{ capped(badgeOf(item)) }}</span
                >
              </template>
            </v-list-item>
          </template>
          <v-list-item
            v-for="child in item.children"
            :key="child.key"
            :to="child.to"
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
            <template #append>
              <span
                v-if="down(child)"
                class="sidebar__down"
                role="img"
                :aria-label="t('topbar.health.status.down')"
                :title="t('topbar.health.status.down')"
              />
              <span
                v-else-if="badgeOf(child) > 0"
                class="sidebar__count mono"
                :data-test="`drawer-badge-${child.key}`"
                >{{ capped(badgeOf(child)) }}</span
              >
              <span
                v-else-if="libraryCount(child) !== null"
                class="sidebar__total mono"
                :aria-label="t('sidebar.library_count', { count: libraryCount(child) ?? 0 })"
                :data-test="`drawer-count-${child.key}`"
                >{{ n(libraryCount(child) ?? 0) }}</span
              >
            </template>
          </v-list-item>
        </v-list-group>
        <v-list-item
          v-else
          :to="item.to"
          :prepend-icon="item.icon"
          :title="label(item)"
          v-bind="activeProps(item)"
          :exact="item.key === 'sidebar.nav.home'"
          class="sidebar__item"
          :data-drawer-item="item.key"
        >
          <template #append>
            <span
              v-if="down(item)"
              class="sidebar__down"
              role="img"
              :aria-label="t('topbar.health.status.down')"
              :title="t('topbar.health.status.down')"
            />
            <span
              v-else-if="healthCount(item) !== null"
              class="sidebar__total mono"
              :class="{ 'sidebar__health--down': healthIncident }"
              :aria-label="healthLabel()"
              data-test="drawer-health-count"
              >{{ healthCount(item) }}</span
            >
            <span
              v-else-if="speedOf(item)"
              class="sidebar__speed mono"
              :aria-label="t('sidebar.download_speed', { speed: speedOf(item) })"
              data-test="drawer-speed"
              >{{ speedOf(item) }}</span
            >
            <span
              v-else-if="badgeOf(item) > 0"
              class="sidebar__count mono"
              :class="{
                'sidebar__count--accent': item.badge === 'seerr',
                'sidebar__count--live': item.badge === 'streams',
              }"
              :aria-label="badgeLabel(item)"
              :data-test="`drawer-badge-${item.key}`"
              >{{ capped(badgeOf(item)) }}</span
            >
            <span
              v-else-if="libraryCount(item) !== null"
              class="sidebar__total mono"
              :aria-label="t('sidebar.library_count', { count: libraryCount(item) ?? 0 })"
              :data-test="`drawer-count-${item.key}`"
              >{{ n(libraryCount(item) ?? 0) }}</span
            >
          </template>
        </v-list-item>
      </template>
    </template>
  </v-list>
</template>

<style scoped>
.sidebar__speed {
  color: rgb(var(--v-theme-success));
  font-size: 0.75rem;
}
.sidebar__total {
  color: rgb(var(--v-theme-faint));
  font-size: 0.75rem;
}
.sidebar__total.sidebar__health--down {
  color: rgb(var(--v-theme-error));
}
.sidebar__list {
  padding: 4px 10px;
  background: transparent;
}
.sidebar__section {
  min-height: 32px;
  padding-inline-start: 10px;
  margin-top: 12px;
  color: rgb(var(--v-theme-faint));
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 1;
}
/* Entrées : 38 px (34 pour une instance), rayon 9 ; active sur `surface-active`. */
.sidebar__list :deep(.sidebar__item) {
  --v-list-prepend-gap: 12px;
  min-height: 38px;
  margin-bottom: 2px;
  padding-inline: 10px;
  border-radius: 9px;
  color: rgb(var(--v-theme-subtle));
  font-size: 0.875rem;
}
.sidebar__list :deep(.sidebar__item .v-list-item-title) {
  font-size: 0.875rem;
  font-weight: 500;
}
.sidebar__list :deep(.sidebar__item .v-list-item__prepend > .v-icon) {
  opacity: 1;
  font-size: 18px;
}
.sidebar__list :deep(.sidebar__item--child) {
  min-height: 34px;
  padding-inline-start: 40px;
}
.sidebar__list :deep(.sidebar__item:hover > .v-list-item__overlay) {
  opacity: 0.04;
}
.sidebar__list :deep(.sidebar__item.v-list-item--active) {
  background: rgb(var(--v-theme-surface-active));
  color: rgb(var(--v-theme-on-surface));
}
.sidebar__list :deep(.sidebar__item.v-list-item--active > .v-list-item__overlay) {
  opacity: 0;
}
.sidebar__dot {
  margin-inline-end: 12px;
}
.sidebar__count {
  font-size: 0.75rem;
  color: rgb(var(--v-theme-muted));
}
.sidebar__count--accent {
  padding: 1px 7px;
  border-radius: 6px;
  background: rgb(var(--v-theme-accent-soft));
  color: rgb(var(--v-theme-on-accent-soft));
}
.sidebar__count--live {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: rgb(var(--v-theme-success));
}
.sidebar__count--live::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
/* Rail : entrées carrées centrées, sans libellé ni compteur (pastille sur l'icône). */
.sidebar__list--rail {
  padding-inline: 10px;
}
.sidebar__list--rail :deep(.sidebar__item) {
  justify-content: center;
  padding-inline: 13px;
}
.sidebar__list--rail :deep(.sidebar__item .v-list-item__prepend) {
  margin: 0;
}
.sidebar__list--rail :deep(.sidebar__item .v-list-item__spacer) {
  display: none;
}
.sidebar__list--rail :deep(.sidebar__item .v-list-item__prepend > .v-badge .v-icon) {
  font-size: 18px;
}
.sidebar__rail-divider {
  margin: 10px 6px;
}
.sidebar__menu {
  min-width: 220px;
  padding: 6px;
  background: rgb(var(--v-theme-surface));
}
.sidebar__menu .sidebar__section {
  margin-top: 0;
}
.sidebar__down {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: rgb(var(--v-theme-error));
}
</style>
