// SPDX-License-Identifier: AGPL-3.0-or-later
// Toasts enrichis (lot 10) : action, seconde ligne, toast lié à une promesse,
// délais suspendus, erreurs d'API (service, « Réessayer ») et pile affichée.

import { defaultDisplayValues } from '@hubarr/shared';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../src/app/api/client';
import { errorToast, isRetryable } from '../src/app/api/error-toast';
import { i18n } from '../src/app/plugins/i18n';
import { useNotifyStore } from '../src/app/stores/notify';
import { useSessionStore } from '../src/app/stores/session';
import { ToastTimers, toastDuration } from '../src/app/toast-timers';
import { ADMIN, bootstrapOf, fakeFetch, mountApp, settle } from './helpers';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('store : toasts enrichis', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useSessionStore().hydrate(bootstrapOf({ user: ADMIN }));
  });

  it('action intégrée : la déclencher appelle le gestionnaire et ferme le toast', () => {
    const notify = useNotifyStore();
    const handler = vi.fn();
    notify.success('users.flash.deleted', undefined, {
      action: { key: 'common.action.view', handler },
      description: { key: 'common.toast.service', values: { service: 'Radarr' } },
      history: true,
    });
    const toast = notify.queue[0];
    expect(toast?.action?.key).toBe('common.action.view');
    expect(toast?.description?.values).toEqual({ service: 'Radarr' });
    // Entrée forcée au centre : il garde la seconde ligne, jamais l'action.
    expect(notify.history[0]?.description?.key).toBe('common.toast.service');
    expect(notify.history[0]).not.toHaveProperty('action');
    notify.act(toast?.id ?? 0);
    expect(handler).toHaveBeenCalledOnce();
    expect(notify.queue).toHaveLength(0);
  });

  it('promesse tenue : un seul toast, « en cours » puis succès, hors du centre', async () => {
    const notify = useNotifyStore();
    let resolve: (value: string) => void = () => undefined;
    const task = new Promise<string>((done) => (resolve = done));
    void notify.promise(task, {
      loading: 'server.command_starting',
      success: (value) => ({ key: 'users.flash.deleted', values: { name: value } }),
      error: 'server.command_error',
    });
    expect(notify.queue.map((toast) => toast.kind)).toEqual(['loading']);
    expect(notify.history).toHaveLength(0);
    const id = notify.queue[0]?.id;
    resolve('Film');
    await task;
    await Promise.resolve();
    expect(notify.queue).toHaveLength(1);
    expect(notify.queue[0]).toMatchObject({ id, kind: 'success', key: 'users.flash.deleted' });
    expect(notify.queue[0]?.revision).toBe(1);
    // Issue d'une action : toast seulement.
    expect(notify.history).toEqual([]);
  });

  it('promesse rompue : erreur à la place, et renvoyée à l’appelant', async () => {
    const notify = useNotifyStore();
    const retry = vi.fn();
    const task = Promise.reject(new ApiError(0, 'NETWORK'));
    await expect(
      notify.promise(task, {
        loading: 'server.command_starting',
        success: 'server.command_started',
        error: (error) => errorToast(error, (key) => key, 'error.generic.message', retry),
      }),
    ).rejects.toBeInstanceOf(ApiError);
    await Promise.resolve();
    expect(notify.queue).toHaveLength(1);
    expect(notify.queue[0]?.kind).toBe('error');
    expect(notify.queue[0]?.action?.key).toBe('common.action.retry');
    expect(notify.history).toEqual([]);
  });

  it('toast fermé avant la fin : l’erreur réapparaît, le succès reste discret', async () => {
    const notify = useNotifyStore();
    const ok = notify.promise(Promise.resolve(1), {
      loading: 'server.command_starting',
      success: 'users.flash.deleted',
      error: 'server.command_error',
    });
    notify.dismiss(notify.queue[0]?.id ?? 0);
    await ok;
    await Promise.resolve();
    expect(notify.queue).toHaveLength(0);
    const ko = notify.promise(Promise.reject(new Error('x')), {
      loading: 'server.command_starting',
      success: 'users.flash.deleted',
      error: 'server.command_error',
    });
    notify.dismiss(notify.queue[0]?.id ?? 0);
    await ko.catch(() => undefined);
    await Promise.resolve();
    expect(notify.queue.map((toast) => toast.key)).toEqual(['server.command_error']);
  });

  it('toasts désactivés : ni « en cours » ni succès, l’erreur s’affiche', async () => {
    useSessionStore().setPreferences({ ...defaultDisplayValues(), display_toasts: '0' });
    const notify = useNotifyStore();
    const ok = notify.promise(Promise.resolve(1), {
      loading: 'server.command_starting',
      success: 'users.flash.deleted',
      error: 'server.command_error',
    });
    expect(notify.queue).toHaveLength(0);
    await ok;
    await Promise.resolve();
    expect(notify.queue).toHaveLength(0);
    expect(notify.history).toHaveLength(1);
    const ko = notify.promise(Promise.reject(new Error('x')), {
      loading: 'server.command_starting',
      success: 'users.flash.deleted',
      error: 'server.command_error',
    });
    await ko.catch(() => undefined);
    await Promise.resolve();
    expect(notify.queue.map((toast) => toast.kind)).toEqual(['error']);
  });
});

describe('délais des toasts', () => {
  it('durées : 4 s, 6 s pour une erreur ou une action, aucune « en cours »', () => {
    expect(toastDuration({ kind: 'success' })).toBe(4000);
    expect(toastDuration({ kind: 'error' })).toBe(6000);
    expect(toastDuration({ kind: 'info', action: { key: 'a', handler: () => undefined } })).toBe(
      6000,
    );
    expect(toastDuration({ kind: 'loading' })).toBeNull();
  });

  it('pause puis reprise avec le temps restant ; relance au changement d’état', () => {
    vi.useFakeTimers();
    const expired: number[] = [];
    const timers = new ToastTimers((id) => expired.push(id));
    timers.sync([
      { id: 1, kind: 'success', revision: 0 },
      { id: 2, kind: 'loading', revision: 0 },
    ]);
    vi.advanceTimersByTime(3000);
    timers.pause();
    vi.advanceTimersByTime(10_000);
    expect(expired).toEqual([]);
    timers.resume();
    vi.advanceTimersByTime(999);
    expect(expired).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(expired).toEqual([1]);
    // La promesse se règle : le délai démarre.
    timers.sync([{ id: 2, kind: 'success', revision: 1 }]);
    vi.advanceTimersByTime(4000);
    expect(expired).toEqual([1, 2]);
    timers.dispose();
  });

  it('toast retiré : son minuteur est abandonné', () => {
    vi.useFakeTimers();
    const expired: number[] = [];
    const timers = new ToastTimers((id) => expired.push(id));
    timers.sync([{ id: 1, kind: 'success', revision: 0 }]);
    timers.sync([]);
    vi.advanceTimersByTime(10_000);
    expect(expired).toEqual([]);
  });
});

describe('erreurs d’API en toast', () => {
  it('service en seconde ligne, « Réessayer » seulement si l’échec est passager', () => {
    const retry = vi.fn();
    const down = new ApiError(
      503,
      'SERVICE_UNREACHABLE',
      undefined,
      undefined,
      undefined,
      'radarr',
    );
    const outcome = errorToast(down, t, 'error.generic.message', retry);
    expect(outcome.key).toBe('common.labels.text');
    expect(outcome.description).toEqual({
      key: 'common.toast.service',
      values: { service: 'Radarr' },
    });
    expect(outcome.action?.key).toBe('common.action.retry');
    outcome.action?.handler();
    expect(retry).toHaveBeenCalledOnce();

    const refused = new ApiError(502, 'UPSTREAM_ERROR', undefined, undefined, 'boom', 'sonarr');
    expect(errorToast(refused, t, 'error.generic.message', retry).action).toBeUndefined();
    expect(errorToast(new Error('x'), t, 'error.generic.message').description).toBeUndefined();
    expect(isRetryable(new ApiError(0, 'NETWORK'))).toBe(true);
    expect(isRetryable(new ApiError(404, 'NOT_FOUND'))).toBe(false);
  });
});

describe('pile de toasts', () => {
  it('3 visibles au plus, rôles, action et fermeture, F8 amène le focus', async () => {
    fakeFetch({});
    const { wrapper } = await mountApp('/profil', bootstrapOf({ user: ADMIN }));
    await settle();
    const notify = useNotifyStore();
    const handler = vi.fn();
    notify.success('users.flash.deleted');
    notify.info('admin.flash.saved');
    notify.error(
      'server.command_error',
      { name: 'RSS' },
      {
        description: { key: 'common.toast.service', values: { service: 'Radarr' } },
        action: { key: 'common.action.retry', handler },
      },
    );
    notify.success('users.flash.created', { name: 'x' });
    await settle();
    const toasts = wrapper.findAll('[data-test="toast"]');
    expect(toasts).toHaveLength(3);
    expect(toasts.map((toast) => toast.attributes('role'))).toEqual(['status', 'status', 'alert']);
    const front = toasts[2];
    expect(front?.text()).toContain(t('server.command_error', { name: 'RSS' }));
    expect(front?.get('[data-test="toast-description"]').text()).toBe(
      t('common.toast.service', { service: 'Radarr' }),
    );
    await front?.get('[data-test="toast-action"]').trigger('click');
    await settle();
    expect(handler).toHaveBeenCalledOnce();
    // Le quatrième attendait dans la file.
    expect(wrapper.findAll('[data-test="toast"]')).toHaveLength(3);
    expect(wrapper.text()).toContain(t('users.flash.created', { name: 'x' }));

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F8' }));
    expect(document.activeElement?.getAttribute('data-test')).toBe('toast-region');
    await wrapper.get('[data-test="toast-close"]').trigger('click');
    await settle();
    expect(wrapper.findAll('[data-test="toast"]')).toHaveLength(2);
  });
});
