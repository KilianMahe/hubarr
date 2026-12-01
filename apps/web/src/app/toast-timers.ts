// SPDX-License-Identifier: AGPL-3.0-or-later
// Délais d'expiration des toasts visibles (lot 10) : un minuteur par toast,
// relancé quand le toast change d'état (promesse réglée), suspendu tant que la
// pile est survolée, a le focus clavier ou que l'onglet est caché, puis repris
// avec le temps restant. Un toast « en cours » n'expire jamais.

import type { Notification } from './stores/notify';

/** Durée d'affichage (ms) ; `null` : pas d'expiration. */
export function toastDuration(toast: Pick<Notification, 'kind' | 'action'>): number | null {
  if (toast.kind === 'loading') return null;
  if (toast.kind === 'error' || toast.action !== undefined) return 6000;
  return 4000;
}

interface Timer {
  revision: number;
  remaining: number;
  startedAt: number;
  handle: ReturnType<typeof setTimeout> | undefined;
}

export class ToastTimers {
  private readonly timers = new Map<number, Timer>();
  private paused = false;

  constructor(
    private readonly onExpire: (id: number) => void,
    private readonly now: () => number = () => Date.now(),
  ) {}

  /** Aligne les minuteurs sur les toasts visibles. */
  sync(toasts: readonly Pick<Notification, 'id' | 'kind' | 'action' | 'revision'>[]): void {
    const ids = new Set(toasts.map((toast) => toast.id));
    for (const [id, timer] of this.timers) {
      if (!ids.has(id)) {
        clearTimeout(timer.handle);
        this.timers.delete(id);
      }
    }
    for (const toast of toasts) {
      const existing = this.timers.get(toast.id);
      if (existing?.revision === toast.revision) continue;
      clearTimeout(existing?.handle);
      const duration = toastDuration(toast);
      if (duration === null) {
        this.timers.set(toast.id, {
          revision: toast.revision,
          remaining: Infinity,
          startedAt: 0,
          handle: undefined,
        });
        continue;
      }
      const timer: Timer = {
        revision: toast.revision,
        remaining: duration,
        startedAt: this.now(),
        handle: undefined,
      };
      this.timers.set(toast.id, timer);
      if (!this.paused) this.start(toast.id, timer);
    }
  }

  pause(): void {
    if (this.paused) return;
    this.paused = true;
    const now = this.now();
    for (const timer of this.timers.values()) {
      if (timer.handle === undefined) continue;
      clearTimeout(timer.handle);
      timer.handle = undefined;
      timer.remaining = Math.max(0, timer.remaining - (now - timer.startedAt));
    }
  }

  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    for (const [id, timer] of this.timers) this.start(id, timer);
  }

  dispose(): void {
    for (const timer of this.timers.values()) clearTimeout(timer.handle);
    this.timers.clear();
  }

  private start(id: number, timer: Timer): void {
    if (!Number.isFinite(timer.remaining)) return;
    timer.startedAt = this.now();
    timer.handle = setTimeout(() => {
      this.timers.delete(id);
      this.onExpire(id);
    }, timer.remaining);
  }
}
