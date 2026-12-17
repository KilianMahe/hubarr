// SPDX-License-Identifier: AGPL-3.0-or-later
// Famille Demandes (#509) : Seerr et BookOrbit comme les instances d'un
// Radarr. Page des demandes de BookOrbit sous `/demandes/bookorbit`, groupe
// « Demandes » du menu (une ligne par service, lien direct s'il n'y en a
// qu'un), entrée active du menu et du dock (la page des demandes de BookOrbit
// relève de Demandes, ses autres pages de Livres), sélecteur de l'en-tête ;
// demandes de BookOrbit désactivées (#576) : hors du menu, page introuvable.
import type { BootstrapServices } from '@hubarr/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter, type RouteLocationNormalizedLoaded } from 'vue-router';
import { buildDrawerSections } from '../src/app/drawer';
import { dockCandidates, mobileNavActive, type MobileNavItem } from '../src/app/mobile-nav';
import { routes } from '../src/app/router';
import { resolveServiceAccess } from '../src/app/router/guards';
import { shownRequestServices } from '../src/app/services';
import {
  ADMIN,
  bootstrapOf,
  fakeFetch,
  mountApp,
  setViewportWidth,
  settle,
  WIDE_DESKTOP_WIDTH,
} from './helpers';

function servicesOf(seerr: boolean, bookorbit: boolean, chaptarr = false): BootstrapServices {
  return {
    states: {
      seerr: { configured: seerr, disabled: false },
      bookorbit: { configured: bookorbit, disabled: false },
      chaptarr: { configured: chaptarr, disabled: false },
    },
    instances: { radarr: [], sonarr: [], lidarr: [] },
    sidebar: {},
  };
}

const requests = (services: BootstrapServices) =>
  buildDrawerSections(services)
    .flatMap((section) => section.items)
    .find((item) => item.labelKey === 'sidebar.nav.requests');

describe('famille Demandes', () => {
  const router = createRouter({ history: createMemoryHistory(), routes });

  it('route : page des demandes de BookOrbit, sans les onglets de Livres', () => {
    const page = router.resolve('/demandes/bookorbit');
    expect(page.name).toBe('bookorbit-requests');
    expect(page.meta.service).toBe('bookorbit');
    expect(page.meta.tabs).toBeUndefined();
    expect(router.resolve('/livres/bookorbit/demandes').name).not.toBe('bookorbit-requests');
  });

  it('services de demandes affichés, dans l’ordre du menu', () => {
    expect(shownRequestServices(servicesOf(true, true))).toEqual(['seerr', 'bookorbit']);
    expect(shownRequestServices(servicesOf(false, true))).toEqual(['bookorbit']);
    const hidden = servicesOf(true, true);
    hidden.sidebar = { bookorbit: false };
    expect(shownRequestServices(hidden)).toEqual(['seerr']);
  });

  it('demandes de BookOrbit désactivées (#576) : hors du menu, page introuvable', () => {
    const disabled = { ...servicesOf(true, true), bookorbitRequests: false };
    expect(shownRequestServices(disabled)).toEqual(['seerr']);
    expect(requests(disabled)).toMatchObject({ key: 'seerr', to: { name: 'seerr' } });
    const page = router.resolve('/demandes/bookorbit');
    expect(resolveServiceAccess(page, { isAdmin: true, services: disabled })).toMatchObject({
      to: { name: 'not-found' },
    });
    // Indicateur absent (serveur plus ancien) ou vrai : page ouverte.
    expect(resolveServiceAccess(page, { isAdmin: true, services: servicesOf(true, true) })).toBe(
      true,
    );
    expect(
      resolveServiceAccess(page, {
        isAdmin: true,
        services: { ...servicesOf(true, true), bookorbitRequests: true },
      }),
    ).toBe(true);
  });

  it('menu : groupe « Demandes » d’une ligne par service, lien direct s’il n’y en a qu’un', () => {
    const both = requests(servicesOf(true, true));
    expect(both).toMatchObject({ key: 'requests', badge: 'seerr' });
    expect(both?.children?.map((row) => [row.key, row.label, row.to, row.badge])).toEqual([
      ['seerr', 'Seerr', { name: 'seerr' }, 'seerr'],
      ['bookorbit-requests', 'BookOrbit', { name: 'bookorbit-requests' }, undefined],
    ]);
    // Seerr seul : l'entrée d'avant, avec son compteur.
    expect(requests(servicesOf(true, false))).toMatchObject({
      key: 'seerr',
      to: { name: 'seerr' },
      badge: 'seerr',
    });
    expect(requests(servicesOf(false, true))).toMatchObject({
      key: 'bookorbit-requests',
      to: { name: 'bookorbit-requests' },
    });
    expect(requests(servicesOf(false, true))?.badge).toBeUndefined();
    expect(requests(servicesOf(false, false))).toBeUndefined();
  });

  it('dock : « Demandes » ouvre Seerr, la page BookOrbit des demandes relève de Demandes', () => {
    const candidates = dockCandidates(servicesOf(true, true, true), {}, localStorage);
    const entry = candidates.get('requests');
    expect(entry?.to).toEqual({ name: 'seerr' });
    expect([...(entry?.services ?? [])]).toEqual(['seerr']);
    expect(entry?.routes.has('bookorbit-requests')).toBe(true);
    const only = dockCandidates(servicesOf(false, true), {}, localStorage).get('requests');
    expect(only?.to).toEqual({ name: 'bookorbit-requests' });

    const books = candidates.get('books');
    const active = (path: string, items: (MobileNavItem | undefined)[]) =>
      mobileNavActive(
        router.resolve(path) as RouteLocationNormalizedLoaded,
        items.filter((item): item is MobileNavItem => item !== undefined),
      );
    // Quel que soit l'ordre des entrées épinglées.
    for (const items of [
      [books, entry],
      [entry, books],
    ]) {
      expect(active('/demandes/bookorbit', items)).toBe('requests');
      expect(active('/livres/bookorbit/lecture', items)).toBe('books');
      expect(active('/jellyseerr', items)).toBe('requests');
    }
  });
});

describe('menu : entrée active de la famille Demandes', () => {
  const desktopWidth = window.innerWidth;
  afterEach(() => {
    setViewportWidth(desktopWidth);
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('page des demandes de BookOrbit : ligne BookOrbit de Demandes, pas celle de Livres', async () => {
    setViewportWidth(WIDE_DESKTOP_WIDTH);
    fakeFetch({});
    const { wrapper, router } = await mountApp(
      '/demandes/bookorbit',
      bootstrapOf({ user: ADMIN, services: servicesOf(true, true, true) }),
    );
    await settle();
    const active = (key: string) =>
      wrapper.get(`[data-drawer-item="${key}"]`).classes().includes('v-list-item--active');
    expect(active('bookorbit-requests')).toBe(true);
    expect(active('bookorbit')).toBe(false);
    expect(active('seerr')).toBe(false);
    // Sélecteur Seerr / BookOrbit dans le sous-titre de l'en-tête.
    expect(wrapper.find('[data-test="requests-switcher"]').exists()).toBe(true);

    await router.push('/livres/bookorbit/lecture');
    await settle();
    expect(active('bookorbit')).toBe(true);
    expect(active('bookorbit-requests')).toBe(false);
    wrapper.unmount();
  });
});
