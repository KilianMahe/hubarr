// SPDX-License-Identifier: AGPL-3.0-or-later
// Centre de notifications : historique du store (événements de fond seulement,
// jamais les actions de l'utilisateur ; persistance par utilisateur, limite), temps relatif, et cloche de la barre du haut.

import { defaultDisplayValues } from '@hubarr/shared';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { relativeTime } from '../src/app/format';
import { i18n } from '../src/app/plugins/i18n';
import {
  HISTORY_LIMIT,
  historyStorageKey,
  readHistory,
  useNotifyStore,
} from '../src/app/stores/notify';
import { useSessionStore } from '../src/app/stores/session';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, setViewportWidth, settle } from './helpers';

/** Laisse se régler les promesses en attente. */
const settleMicrotasks = () => new Promise((resolve) => setTimeout(resolve, 0));

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});
const desktopWidth = window.innerWidth;

afterEach(() => {
  setViewportWidth(desktopWidth);
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('store des notifications', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useSessionStore().hydrate(bootstrapOf({ user: ADMIN }));
  });

  it('action de l’utilisateur (succès comme échec) : toast seulement, hors du centre', () => {
    const notify = useNotifyStore();
    notify.success('users.flash.deleted');
    notify.success('server.command_started', { name: 'RSS Sync' });
    notify.error('flash.profile.avatar_upload_failed');
    notify.info('admin.flash.saved');
    expect(notify.queue).toHaveLength(4);
    expect(notify.history).toEqual([]);
    expect(notify.unread).toBe(0);
  });

  it('événement de fond : centre seulement, le plus récent en tête, persisté', () => {
    const notify = useNotifyStore();
    notify.success('downloads.toast.completed', { name: 'a', size: '1 Go' }, { toast: false });
    notify.error('downloads.toast.errored', { name: 'b' }, { toast: false });
    expect(notify.queue).toEqual([]);
    expect(notify.history.map((entry) => entry.key)).toEqual([
      'downloads.toast.errored',
      'downloads.toast.completed',
    ]);
    expect(notify.history[1]?.values).toEqual({ name: 'a', size: '1 Go' });
    expect(notify.unread).toBe(2);
    expect(readHistory(localStorage.getItem(historyStorageKey(ADMIN.id)))).toHaveLength(2);
  });

  it('`history` force ou interdit l’entrée au centre', () => {
    const notify = useNotifyStore();
    notify.success('admin.flash.saved', undefined, { history: true });
    notify.success('downloads.toast.completed', undefined, { toast: false, history: false });
    expect(notify.history.map((entry) => entry.key)).toEqual(['admin.flash.saved']);
  });

  it('toasts désactivés : un message d’action non affiché va au centre, l’erreur reste un toast', () => {
    useSessionStore().setPreferences({ ...defaultDisplayValues(), display_toasts: '0' });
    const notify = useNotifyStore();
    notify.success('users.flash.deleted');
    notify.error('error.generic.message');
    expect(notify.queue.map((item) => item.key)).toEqual(['error.generic.message']);
    expect(notify.history.map((entry) => entry.key)).toEqual(['users.flash.deleted']);
  });

  it('promesse : l’issue est un toast, hors du centre', async () => {
    const notify = useNotifyStore();
    await notify.promise(Promise.resolve(1), {
      loading: 'server.command_started',
      success: 'users.flash.deleted',
      error: 'error.generic.message',
    });
    await settleMicrotasks();
    expect(notify.queue.map((item) => item.key)).toEqual(['users.flash.deleted']);
    expect(notify.history).toEqual([]);
  });

  it('limite, lecture, suppression et effacement', () => {
    const notify = useNotifyStore();
    for (let i = 0; i < HISTORY_LIMIT + 5; i += 1) {
      notify.info('admin.flash.saved', undefined, { toast: false });
    }
    expect(notify.history).toHaveLength(HISTORY_LIMIT);
    notify.markAllRead();
    expect(notify.unread).toBe(0);
    const first = notify.history[0];
    if (!first) throw new Error('historique vide');
    notify.remove(first.id);
    expect(notify.history).toHaveLength(HISTORY_LIMIT - 1);
    notify.clear();
    expect(notify.history).toEqual([]);
    expect(readHistory(localStorage.getItem(historyStorageKey(ADMIN.id)))).toEqual([]);
  });

  it('historique propre à chaque utilisateur, relu au rechargement', () => {
    useNotifyStore().success('users.flash.deleted', undefined, { toast: false });
    setActivePinia(createPinia());
    useSessionStore().hydrate(bootstrapOf({ user: { ...ADMIN, id: 2 } }));
    expect(useNotifyStore().history).toEqual([]);
    setActivePinia(createPinia());
    useSessionStore().hydrate(bootstrapOf({ user: ADMIN }));
    expect(useNotifyStore().history).toHaveLength(1);
  });

  it('ignore un stockage altéré', () => {
    expect(readHistory('pas du json')).toEqual([]);
    expect(readHistory('{"a":1}')).toEqual([]);
    expect(readHistory('[{"id":"x","key":"k","kind":"autre","at":1,"read":false}]')).toEqual([]);
  });
});

describe('temps relatif', () => {
  const now = Date.UTC(2026, 10, 25, 12);
  it('maintenant, minutes, heures, jours, semaines', () => {
    expect(relativeTime(now - 10_000, now, 'en')).toBe('now');
    expect(relativeTime(now - 5 * 60_000, now, 'en')).toBe('5 minutes ago');
    expect(relativeTime(now - 3 * 3_600_000, now, 'en')).toBe('3 hours ago');
    expect(relativeTime(now - 24 * 3_600_000, now, 'en')).toBe('yesterday');
    expect(relativeTime(now - 15 * 86_400_000, now, 'en')).toBe('2 weeks ago');
    expect(relativeTime(now - 5 * 60_000, now, 'fr')).toBe('il y a 5 minutes');
  });
});

describe('centre de notifications (barre du haut)', () => {
  it('point des non lues (nombre dans le nom), liste, puis tout passe à « lu » à la fermeture', async () => {
    fakeFetch({});
    const { wrapper } = await mountApp('/profil', bootstrapOf({ user: ADMIN }));
    await settle();
    const notify = useNotifyStore();
    notify.success('downloads.toast.completed', { name: 'a', size: '1 Go' }, { toast: false });
    notify.error('downloads.toast.errored', { name: 'Film.mkv' }, { toast: false });
    // Action de l'utilisateur : pas dans le centre.
    notify.success('users.flash.deleted');
    await settle();
    const bell = wrapper.get('[data-test="notification-center"]');
    expect(bell.find('[data-test="notification-dot"]').exists()).toBe(true);
    expect(bell.text()).not.toContain('2');
    expect(bell.attributes('aria-label')).toBe(t('topbar.notifications.label', { count: 2 }));

    await bell.trigger('click');
    await settle();
    // PC : panneau sous la cloche, pas de fenêtre modale.
    const panel = document.body.querySelector('[data-test="notification-panel"]');
    expect(panel?.getAttribute('role')).toBe('dialog');
    expect(panel?.closest('.v-menu')).not.toBeNull();
    const items = document.body.querySelectorAll('[data-notification]');
    expect(items).toHaveLength(2);
    expect(items[0]?.textContent).toContain(t('downloads.toast.errored', { name: 'Film.mkv' }));
    expect(items[0]?.hasAttribute('data-unread')).toBe(true);
    expect(items[0]?.querySelector('[data-test="notification-unread"]')).not.toBeNull();

    await bell.trigger('click');
    await settle();
    expect(notify.unread).toBe(0);
    expect(bell.find('[data-test="notification-dot"]').exists()).toBe(false);
  });

  it('sous-ligne unique « détail · temps relatif », retrait d’une entrée', async () => {
    fakeFetch({});
    const { wrapper } = await mountApp('/profil', bootstrapOf({ user: ADMIN }));
    await settle();
    const notify = useNotifyStore();
    notify.error(
      'downloads.toast.errored',
      { name: 'Film.mkv' },
      {
        toast: false,
        description: { key: 'admin.flash.saved' },
      },
    );
    notify.info('admin.flash.saved', undefined, { toast: false });
    await wrapper.get('[data-test="notification-center"]').trigger('click');
    await settle();
    const metas = document.body.querySelectorAll('[data-test="notification-meta"]');
    expect(metas).toHaveLength(2);
    // La plus récente (sans détail) : le temps seul.
    expect(metas[0]?.textContent.trim()).toBe(
      relativeTime(Date.now(), Date.now(), i18n.global.locale.value),
    );
    expect(metas[1]?.textContent).toContain(`${t('admin.flash.saved')} · `);
    expect(metas[1]?.querySelector('time')?.getAttribute('datetime')).toBeTruthy();

    document.body.querySelector<HTMLElement>('[data-test="notification-remove"]')?.click();
    await settle();
    expect(notify.history).toHaveLength(1);
  });

  it('mobile : fenêtre modale nommée « Notifications »', async () => {
    setViewportWidth(390);
    fakeFetch({});
    const { wrapper } = await mountApp('/plus', bootstrapOf({ user: ADMIN }));
    await settle();
    useNotifyStore().info('admin.flash.saved', undefined, { toast: false });
    await wrapper.get('[data-test="notification-center"]').trigger('click');
    await settle();
    const dialog = document.body.querySelector('.v-dialog[role="dialog"]');
    expect(dialog?.getAttribute('aria-label')).toBe(t('topbar.notifications.title'));
    expect(
      dialog?.querySelector('.notification-dialog [data-test="notification-panel"]'),
    ).not.toBeNull();
    expect(document.body.querySelectorAll('[data-notification]')).toHaveLength(1);
  });

  it('état vide et effacement', async () => {
    fakeFetch({});
    const { wrapper } = await mountApp('/profil', bootstrapOf({ user: ADMIN }));
    await settle();
    useNotifyStore().info('admin.flash.saved', undefined, { toast: false });
    await wrapper.get('[data-test="notification-center"]').trigger('click');
    await settle();
    document.body.querySelector<HTMLElement>('[data-test="notification-clear"]')?.click();
    await settle();
    expect(document.body.querySelector('[data-test="notification-empty"]')?.textContent).toContain(
      t('topbar.notifications.empty'),
    );
  });
});
