<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Dock mobile (design/cinema/DESIGN.md §3, `captures/B2-Home-*.png`) : pilule
// flottante en bas de l'écran, les entrées épinglées par le compte (quatre au
// plus, lot 4B) puis Plus. L'entrée active est une pilule `primary` avec son
// libellé, les autres une icône seule nommée par `aria-label`. Les entrées
// viennent de `app/mobile-nav.ts` ; styles `.hb-dock` dans `design-system.css`.
import { useI18n } from 'vue-i18n';
import { useMobileNav, type MobileNavItem } from '../app/mobile-nav';
import { useNotifyStore } from '../app/stores/notify';

const { t } = useI18n();
const notify = useNotifyStore();
const { items, active } = useMobileNav();

/** Point de non-lus sur Plus (notifications). */
const unread = (item: MobileNavItem) => item.key === 'more' && notify.unread > 0;
/** Nom accessible : libellé, suivi du nombre de non-lus sur Plus. */
function accessibleName(item: MobileNavItem): string {
  const label = t(item.labelKey);
  return unread(item)
    ? `${label} · ${t('topbar.notifications.label', { count: notify.unread })}`
    : label;
}
</script>

<template>
  <nav class="hb-dock" :aria-label="t('sidebar.aria_label')" data-test="mobile-nav">
    <router-link
      v-for="item in items"
      :key="item.key"
      :to="item.to"
      class="hb-dock__item"
      :class="{ 'hb-dock__item--active': item.key === active }"
      :aria-current="item.key === active ? 'page' : undefined"
      :aria-label="accessibleName(item)"
      :data-test="`mobile-nav-${item.key}`"
    >
      <span class="hb-dock__icon">
        <v-icon :icon="item.icon" :size="item.key === active ? 22 : 24" />
        <span v-if="unread(item)" class="hb-dock__dot" data-test="mobile-nav-unread" />
      </span>
      <span v-if="item.key === active" class="hb-dock__label">{{ t(item.labelKey) }}</span>
    </router-link>
  </nav>
</template>
