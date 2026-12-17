// SPDX-License-Identifier: AGPL-3.0-or-later
// Déconnexion (#248) : l'abonnement web push de ce navigateur est envoyé au
// serveur, qui le retire du compte, puis désabonné du service de push.

import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { useSessionStore as UseSessionStore } from '../src/app/stores/session';
import { ADMIN, bootstrapOf, fakeFetch } from './helpers';

const push = vi.hoisted(() => ({
  currentEndpoint: vi.fn<() => Promise<string | null>>(),
  unsubscribeBrowser: vi.fn<() => Promise<void>>(),
}));
vi.mock('../src/features/profile/web-push', () => push);

// Processus de test réutilisés (`isolate: false`, #515) : le store de session a
// pu être chargé par un fichier précédent avec le vrai module de push. Il est
// rechargé ici, après la simulation.
let useSessionStore: typeof UseSessionStore;
beforeAll(async () => {
  vi.resetModules();
  ({ useSessionStore } = await import('../src/app/stores/session'));
});

const ROUTES = {
  'POST /api/auth/logout': () => ({ status: 204 }),
  'GET /api/auth/csrf': () => ({ body: { token: 'csrf-3' } }),
};

beforeEach(() => {
  setActivePinia(createPinia());
  useSessionStore().hydrate(bootstrapOf({ user: ADMIN }));
  push.unsubscribeBrowser.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('déconnexion et web push', () => {
  it('navigateur abonné : adresse envoyée, puis désabonnement', async () => {
    push.currentEndpoint.mockResolvedValue('https://push.example.test/abc');
    const { calls } = fakeFetch(ROUTES);
    const session = useSessionStore();
    await session.logout();
    const logout = calls.find((call) => call.url === '/api/auth/logout');
    expect(logout?.body).toEqual({ pushEndpoint: 'https://push.example.test/abc' });
    expect(push.unsubscribeBrowser).toHaveBeenCalledOnce();
    expect(session.user).toBeNull();
  });

  it('navigateur non abonné ou push indisponible : déconnexion simple', async () => {
    push.currentEndpoint.mockRejectedValue(new Error('no service worker'));
    const { calls } = fakeFetch(ROUTES);
    const session = useSessionStore();
    await session.logout();
    expect(calls.find((call) => call.url === '/api/auth/logout')?.body).toEqual({});
    expect(push.unsubscribeBrowser).not.toHaveBeenCalled();
    expect(session.user).toBeNull();
  });
});
