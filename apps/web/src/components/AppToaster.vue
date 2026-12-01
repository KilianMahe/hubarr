<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<script setup lang="ts">
// Toasts de l'application (lot 10, comportements repris de Sonner, sans
// dépendance) : jusqu'à 3 toasts visibles empilés, les plus anciens en
// retrait derrière le plus récent ; la pile se déplie au survol ou au focus
// clavier, ce qui suspend aussi les délais. Les suivants attendent dans la
// file (`useNotifyStore().queue`). F8 amène le focus sur la pile, Échap ferme
// le toast de devant. En bas sur desktop ; en haut sur mobile (P5b.4 : en bas,
// ils recouvraient la barre basse et les actions des feuilles), où on les
// ferme aussi en les glissant vers le haut.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { ToastTimers } from '../app/toast-timers';
import { useNotifyStore, type Notification, type ToastKind } from '../app/stores/notify';
import { msCheckCircle, msClose, msError, msInfo } from './symbols';

/** Toasts visibles en même temps. */
const MAX_VISIBLE = 3;
/** Glissement (px) au-delà duquel un toast est fermé. */
const SWIPE_DISMISS = 40;

const { t } = useI18n();
const notify = useNotifyStore();
const { smAndDown } = useDisplay();

const visible = computed(() => notify.queue.slice(0, MAX_VISIBLE));
const ICONS: Record<Exclude<ToastKind, 'loading'>, string> = {
  success: msCheckCircle,
  error: msError,
  info: msInfo,
};

// ── Délais, suspendus au survol, au focus et onglet caché ────────────────────
const timers = new ToastTimers((id) => {
  notify.dismiss(id);
});
const hovered = ref(false);
const focused = ref(false);
const hidden = ref(typeof document !== 'undefined' && document.visibilityState === 'hidden');
const expanded = computed(() => hovered.value || focused.value);
watch(
  visible,
  (toasts) => {
    timers.sync(toasts);
  },
  { immediate: true },
);
watch(
  () => expanded.value || hidden.value,
  (paused) => {
    if (paused) timers.pause();
    else timers.resume();
  },
  { immediate: true },
);

const region = ref<HTMLElement | null>(null);
function onFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget;
  if (!(next instanceof Node) || !region.value?.contains(next)) focused.value = false;
}
function onVisibility(): void {
  hidden.value = document.visibilityState === 'hidden';
}
function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'F8' || event.altKey || event.ctrlKey || event.metaKey) return;
  if (visible.value.length === 0) return;
  event.preventDefault();
  region.value?.focus();
}
function dismissFront(): void {
  const front = visible.value.at(-1);
  if (front !== undefined) notify.dismiss(front.id);
}
onMounted(() => {
  window.addEventListener('keydown', onKeydown);
  document.addEventListener('visibilitychange', onVisibility);
});
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  document.removeEventListener('visibilitychange', onVisibility);
  timers.dispose();
});
// Pile vidée : rien à survoler ni à garder suspendu.
watch(
  () => visible.value.length,
  (count) => {
    if (count === 0) hovered.value = false;
  },
);

// ── Glisser pour fermer (mobile, vers le haut) ──────────────────────────────
const drag = ref<{ id: number; pointer: number; startY: number; offset: number } | null>(null);
function onPointerDown(event: PointerEvent, toast: Notification): void {
  if (!smAndDown.value || event.pointerType === 'mouse') return;
  if (event.target instanceof Element && event.target.closest('button')) return;
  drag.value = { id: toast.id, pointer: event.pointerId, startY: event.clientY, offset: 0 };
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}
function onPointerMove(event: PointerEvent): void {
  if (drag.value?.pointer !== event.pointerId) return;
  // Vers le haut seulement : un glissement vers le bas reste sur place.
  drag.value.offset = Math.min(0, event.clientY - drag.value.startY);
}
function onPointerUp(event: PointerEvent): void {
  const current = drag.value;
  if (current?.pointer !== event.pointerId) return;
  drag.value = null;
  if (current.offset <= -SWIPE_DISMISS) notify.dismiss(current.id);
}
const dragOffset = (toast: Notification) => (drag.value?.id === toast.id ? drag.value.offset : 0);
</script>

<template>
  <section
    ref="region"
    class="app-toaster"
    :class="{ 'app-toaster--top': smAndDown, 'app-toaster--expanded': expanded }"
    :aria-label="t('common.toast.region', { hotkey: 'F8' })"
    tabindex="-1"
    data-test="toast-region"
    @mouseenter="hovered = true"
    @mouseleave="hovered = false"
    @focusin="focused = true"
    @focusout="onFocusOut"
    @keydown.esc="dismissFront"
  >
    <ol class="app-toaster__stack">
      <li
        v-for="(toast, index) in visible"
        :key="toast.id"
        class="app-toast"
        :class="{ 'app-toast--back': index < visible.length - 1 }"
        :style="{
          '--toast-depth': visible.length - 1 - index,
          '--toast-drag': `${dragOffset(toast)}px`,
        }"
        :role="toast.kind === 'error' ? 'alert' : 'status'"
        aria-atomic="true"
        :data-kind="toast.kind"
        data-test="toast"
        @pointerdown="onPointerDown($event, toast)"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp"
      >
        <v-progress-circular
          v-if="toast.kind === 'loading'"
          class="app-toast__icon"
          indeterminate
          size="20"
          width="2"
          color="primary"
        />
        <v-icon
          v-else
          class="app-toast__icon"
          :icon="ICONS[toast.kind]"
          :color="toast.kind"
          size="20"
        />
        <div class="app-toast__body">
          <p class="app-toast__title">{{ t(toast.key, toast.values ?? {}) }}</p>
          <p v-if="toast.description" class="app-toast__description" data-test="toast-description">
            {{ t(toast.description.key, toast.description.values ?? {}) }}
          </p>
        </div>
        <v-btn
          v-if="toast.action"
          class="app-toast__action"
          variant="text"
          color="primary"
          size="small"
          data-test="toast-action"
          @click="notify.act(toast.id)"
          >{{ t(toast.action.key) }}</v-btn
        >
        <v-btn
          :icon="msClose"
          variant="text"
          :size="smAndDown ? 'default' : 'small'"
          :aria-label="t('common.action.close')"
          data-test="toast-close"
          @click="notify.dismiss(toast.id)"
        />
      </li>
    </ol>
  </section>
</template>

<style scoped>
.app-toaster {
  position: fixed;
  inset-inline: 0;
  bottom: 16px;
  /* Au-dessus des dialogues et feuilles du bas, comme l'ancienne v-snackbar. */
  z-index: 10000;
  display: flex;
  justify-content: center;
  padding-inline: 16px;
  pointer-events: none;
  outline: none;
}
.app-toaster--top {
  top: calc(env(safe-area-inset-top, 0px) + 8px);
  bottom: auto;
}
.app-toaster__stack {
  display: grid;
  width: min(420px, 100%);
  margin: 0;
  padding: 0;
  list-style: none;
}
.app-toast {
  grid-area: 1 / 1;
  align-self: end;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 52px;
  padding: 8px 8px 8px 14px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--hb-radius-menu);
  background: rgb(var(--v-theme-surface-alt));
  color: rgb(var(--v-theme-on-surface));
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.28);
  pointer-events: auto;
  touch-action: pan-x;
  z-index: calc(10 - var(--toast-depth));
  /* Plus ancien = plus en retrait : décalé vers le haut et réduit. */
  transform: translateY(calc(var(--toast-depth) * -10px + var(--toast-drag)))
    scale(calc(1 - var(--toast-depth) * 0.05));
  transform-origin: top center;
}
.app-toaster--top .app-toast {
  align-self: start;
  transform: translateY(calc(var(--toast-depth) * 10px + var(--toast-drag)))
    scale(calc(1 - var(--toast-depth) * 0.05));
  transform-origin: bottom center;
}
/* Repliée, seul le toast de devant se lit ; les autres ne montrent que leur bord. */
.app-toast--back > * {
  visibility: hidden;
}
/* Dépliée (survol, focus) : tous les toasts en colonne, le plus récent près du bord. */
.app-toaster--expanded .app-toaster__stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.app-toaster--top.app-toaster--expanded .app-toaster__stack {
  flex-direction: column-reverse;
}
.app-toaster--expanded .app-toast {
  transform: translateY(var(--toast-drag));
}
.app-toaster--expanded .app-toast--back > * {
  visibility: visible;
}
.app-toaster:focus-visible .app-toast:last-child {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
.app-toast__icon {
  flex: none;
}
.app-toast__body {
  flex: 1;
  min-width: 0;
}
.app-toast__title,
.app-toast__description {
  margin: 0;
  overflow-wrap: anywhere;
}
.app-toast__title {
  font-size: 14px;
  font-weight: 500;
}
.app-toast__description {
  font-size: 13px;
  color: rgb(var(--v-theme-muted));
}
.app-toast__action {
  flex: none;
}
@media (prefers-reduced-motion: no-preference) {
  .app-toast {
    transition:
      transform 0.2s ease,
      opacity 0.2s ease;
  }
  /* Apparition en fondu ; la fermeture est immédiate (rien ne s'attarde sous le pointeur). */
  .app-toast {
    animation: app-toast-in 0.2s ease;
  }
}
@keyframes app-toast-in {
  from {
    opacity: 0;
  }
}
</style>
