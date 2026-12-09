<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Centre de notifications (design/cinema/DESIGN.md §4, `B2-Accueil-Notifs`) :
// cloche avec un point de 9 px pour les non lues (le nombre n'est que dans le
// nom accessible) et historique de `useNotifyStore().history`, la plus récente
// en tête. Un seul contenu, deux présentations : fenêtre sur fond assombri
// sous 960 px (72 px du haut, 20 px des bords), panneau de 380 px sous la
// cloche sur PC. Les entrées non lues sont marquées tant que le centre est
// ouvert, puis passent à « lues » à sa fermeture.
//
// `variant="hero"` : cloche de la zone de salutation de l'accueil
// (design/cinema/DESIGN.md §4), bouton rond translucide avec un point de 9 px
// sans nombre (le nombre reste dans le nom accessible).
import {
  msCheckCircle,
  msClose,
  msDelete,
  msDoneAll,
  msError,
  msInfo,
  msNotifications,
} from './symbols';
import { computed, onBeforeUnmount, ref, watch, type Component } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { VDialog, VMenu } from 'vuetify/components';
import { relativeTime, useFormat } from '../app/format';
import { useNotifyStore, type NotifyKind } from '../app/stores/notify';

const props = withDefaults(defineProps<{ variant?: 'default' | 'hero' }>(), {
  variant: 'default',
});
const { t, locale } = useI18n();
const notify = useNotifyStore();
const format = useFormat();
const { smAndDown } = useDisplay();
const open = ref(false);

// Heure courante, rafraîchie chaque minute menu ouvert (temps relatif).
const now = ref(Date.now());
let timer: ReturnType<typeof setInterval> | undefined;
watch(open, (value) => {
  clearInterval(timer);
  if (value) {
    now.value = Date.now();
    timer = setInterval(() => (now.value = Date.now()), 60_000);
  } else {
    notify.markAllRead();
  }
});
onBeforeUnmount(() => {
  clearInterval(timer);
});

const ICONS: Record<NotifyKind, string> = {
  success: msCheckCircle,
  error: msError,
  info: msInfo,
};

/** Fenêtre (mobile) ou panneau sous la cloche (PC). */
const overlay = computed<{ is: Component; props: Record<string, unknown> }>(() =>
  smAndDown.value
    ? {
        is: VDialog,
        props: {
          'aria-label': t('topbar.notifications.title'),
          'content-class': 'notification-dialog',
        },
      }
    : {
        is: VMenu,
        props: { location: 'bottom end', offset: 8, closeOnContentClick: false },
      },
);

/** Sous-ligne unique : détail éventuel, puis temps relatif. */
function detail(entry: (typeof notify.history)[number]): string | undefined {
  return entry.description ? t(entry.description.key, entry.description.values ?? {}) : undefined;
}
</script>

<template>
  <component :is="overlay.is" v-model="open" v-bind="overlay.props">
    <template #activator="{ props: activator }">
      <v-btn
        v-bind="activator"
        icon
        :class="['notification-bell', { 'hb-on-image': props.variant === 'hero' }]"
        :aria-label="t('topbar.notifications.label', { count: notify.unread })"
        :title="t('topbar.notifications.title')"
        data-test="notification-center"
      >
        <v-icon :icon="msNotifications" />
        <span
          v-if="notify.unread > 0"
          :class="[
            'notification-bell__dot',
            { 'notification-bell__dot--hero': props.variant === 'hero' },
          ]"
          aria-hidden="true"
          data-test="notification-dot"
        />
      </v-btn>
    </template>
    <v-card
      class="notification-card"
      :role="smAndDown ? undefined : 'dialog'"
      :aria-label="smAndDown ? undefined : t('topbar.notifications.title')"
      data-test="notification-panel"
    >
      <div class="notification-card__header">
        <h2 class="notification-card__title">{{ t('topbar.notifications.title') }}</h2>
        <v-btn
          :icon="msDoneAll"
          variant="text"
          :disabled="notify.unread === 0"
          :aria-label="t('topbar.notifications.mark_all_read')"
          :title="t('topbar.notifications.mark_all_read')"
          data-test="notification-mark-read"
          @click="notify.markAllRead()"
        />
        <v-btn
          :icon="msDelete"
          variant="text"
          :disabled="notify.history.length === 0"
          :aria-label="t('topbar.notifications.clear')"
          :title="t('topbar.notifications.clear')"
          data-test="notification-clear"
          @click="notify.clear()"
        />
      </div>
      <p
        v-if="notify.history.length === 0"
        class="notification-card__empty text-muted"
        data-test="notification-empty"
      >
        {{ t('topbar.notifications.empty') }}
      </p>
      <ul v-else class="notification-list" aria-live="polite">
        <li
          v-for="entry in notify.history"
          :key="entry.id"
          class="notification-row"
          :data-notification="entry.kind"
          :data-unread="!entry.read || undefined"
        >
          <span class="notification-row__unread">
            <span
              v-if="!entry.read"
              class="notification-row__dot"
              data-test="notification-unread"
            />
            <span v-if="!entry.read" class="d-sr-only">{{ t('topbar.notifications.unread') }}</span>
          </span>
          <span :class="['notification-row__icon', `notification-row__icon--${entry.kind}`]">
            <v-icon :icon="ICONS[entry.kind]" size="18" />
          </span>
          <div class="notification-row__body">
            <div class="notification-row__title" :title="t(entry.key, entry.values ?? {})">
              {{ t(entry.key, entry.values ?? {}) }}
            </div>
            <div class="notification-row__meta text-muted" data-test="notification-meta">
              <template v-if="detail(entry)">{{ detail(entry) }} · </template
              ><time
                :datetime="new Date(entry.at).toISOString()"
                :title="format.dateTime(entry.at) ?? undefined"
                >{{ relativeTime(entry.at, now, locale) }}</time
              >
            </div>
          </div>
          <v-btn
            :icon="msClose"
            variant="text"
            size="small"
            class="notification-row__remove"
            :aria-label="t('topbar.notifications.remove')"
            :title="t('topbar.notifications.remove')"
            data-test="notification-remove"
            @click="notify.remove(entry.id)"
          />
        </li>
      </ul>
    </v-card>
  </component>
</template>

<style scoped>
.notification-bell {
  position: relative;
}
/* Point des non lues : 9 px, cerclé du fond du bouton. Variante `hero` : la
   teinte et le cercle du dégradé de la salutation. */
.notification-bell__dot {
  position: absolute;
  top: 10px;
  right: 11px;
  width: 9px;
  height: 9px;
  border: 2px solid rgb(var(--v-theme-surface));
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
}
.notification-bell__dot--hero {
  border-color: var(--hb-hero-dot-ring);
  background: var(--hb-hero-dot);
}

/* Carte : padding 6 8 4 14, surface bordée, ombre flottante. */
.notification-card {
  padding: 6px 8px 4px 14px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--hb-shadow-floating);
}
.notification-card__header {
  display: flex;
  align-items: center;
  gap: 2px;
  min-height: 48px;
}
.notification-card__title {
  flex: 1 1 auto;
  margin: 0;
  font-family: var(--hb-font-heading);
  font-size: 17px;
  font-weight: 700;
}
.notification-card__empty {
  margin: 0;
  padding: 24px 6px 28px 0;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  text-align: center;
}

.notification-list {
  max-height: min(420px, 60vh);
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}
/* Ligne : 64 px minimum, filet en haut, écart 10. */
.notification-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 64px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.notification-row__unread {
  display: inline-flex;
  flex: 0 0 8px;
}
.notification-row__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
}
/* Pastille de 36 px teintée selon le type. */
.notification-row__icon {
  display: inline-flex;
  flex: 0 0 36px;
  align-items: center;
  justify-content: center;
  height: 36px;
  border-radius: 50%;
}
.notification-row__icon--success {
  background: rgb(var(--v-theme-success-soft));
  color: rgb(var(--v-theme-success));
}
.notification-row__icon--error {
  background: rgb(var(--v-theme-error-soft));
  color: rgb(var(--v-theme-error));
}
.notification-row__icon--info {
  background: rgb(var(--v-theme-info-soft));
  color: rgb(var(--v-theme-info));
}
.notification-row__body {
  flex: 1 1 auto;
  min-width: 0;
}
.notification-row__title,
.notification-row__meta {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.notification-row__title {
  font-size: 14px;
  font-weight: 700;
}
.notification-row__meta {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
/* Retrait : 44 px, toujours visible au toucher ; au survol ou au focus sur PC. */
.notification-row__remove {
  flex: none;
  width: 44px;
  height: 44px;
}
@media (hover: hover) and (pointer: fine) {
  .notification-row__remove {
    opacity: 0;
  }
  .notification-row:hover .notification-row__remove,
  .notification-row:focus-within .notification-row__remove {
    opacity: 1;
  }
}
</style>

<style>
/* Fenêtre mobile (contenu téléporté, hors de la portée des styles scoped) :
   72 px du haut, 20 px des bords, rayon 24. */
.v-dialog > .v-overlay__content.notification-dialog {
  align-self: flex-start;
  width: calc(100% - 40px);
  max-width: 440px;
  margin: 72px 20px 0;
}
.v-dialog > .v-overlay__content.notification-dialog > .v-card {
  border-radius: 24px;
  box-shadow: var(--hb-shadow-floating);
}
</style>
