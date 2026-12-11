// SPDX-License-Identifier: AGPL-3.0-or-later
// Santé et gardes des services côté client : port de `ServiceRouteGuardSubscriberTest`
// (désactivé, non configuré, injoignable), `ConfigureServicesRouteTest`, tiroir et
// menu santé (`TopbarHealthServicesTest`), bannière.

import type {
  AccessLevel,
  BootstrapServices,
  ServiceId,
  ServicesHealthResponse,
} from '@hubarr/shared';
import { INSTANCE_PALETTE, instanceColor } from '@hubarr/shared';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildDrawerSections, healthColor } from '../src/app/drawer';
import { compactSpeed, downloadSpeeds, speedParts } from '../src/app/download-speed';
import { i18n, setLocale } from '../src/app/plugins/i18n';
import { resolveServiceAccess } from '../src/app/router/guards';
import { routes } from '../src/app/router';
import { useNotifyStore } from '../src/app/stores/notify';
import { createRouter, createMemoryHistory } from 'vue-router';
import {
  ADMIN,
  bootstrapOf,
  fakeFetch,
  mountApp,
  setViewportWidth,
  settle,
  WIDE_DESKTOP_WIDTH,
} from './helpers';

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

function servicesOf(overrides: Partial<BootstrapServices> = {}): BootstrapServices {
  return {
    states: {
      tmdb: { configured: true, disabled: false },
      prowlarr: { configured: false, disabled: false },
      seerr: { configured: false, disabled: true },
      qbittorrent: { configured: true, disabled: false },
      tautulli: { configured: true, disabled: false },
      radarr: { configured: true, disabled: false },
      sonarr: { configured: false, disabled: false },
    },
    instances: {
      radarr: [
        { slug: 'radarr', name: 'Radarr', enabled: true, isDefault: true },
        { slug: 'radarr-4k', name: 'Radarr 4K', enabled: true, isDefault: false },
        { slug: 'old', name: 'Old', enabled: false, isDefault: false },
      ],
      sonarr: [],
    },
    sidebar: { calendar: true },
    ...overrides,
  };
}

const HEALTH: ServicesHealthResponse = {
  services: { tmdb: true, qbittorrent: false, tautulli: null, radarr: false },
  instances: {
    radarr: [
      { slug: 'radarr', name: 'Radarr', state: true },
      { slug: 'radarr-4k', name: 'Radarr 4K', state: false },
    ],
    sonarr: [],
  },
  ok: 2,
  total: 4,
  timestamp: '2026-11-18T12:00:00Z',
};

const router = createRouter({ history: createMemoryHistory(), routes });
const resolve = (path: string) => router.resolve(path);

beforeAll(async () => {
  await setLocale('en');
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('resolveServiceAccess', () => {
  const admin = { isAdmin: true, services: servicesOf() };
  const user = { isAdmin: false, services: servicesOf() };

  it('service configuré : accès', () => {
    expect(resolveServiceAccess(resolve('/qbittorrent'), admin)).toBe(true);
    expect(resolveServiceAccess(resolve('/medias/radarr-4k/films'), admin)).toBe(true);
    expect(resolveServiceAccess(resolve('/profil'), admin)).toBe(true);
  });

  it('non configuré : services des paramètres pour un admin, accueil sinon, avec message', () => {
    expect(resolveServiceAccess(resolve('/prowlarr'), admin)).toEqual({
      to: { name: 'settings-services' },
      flash: {
        key: 'error.service_not_configured.service_unavailable_flash',
        values: { service: 'Prowlarr' },
      },
    });
    expect(resolveServiceAccess(resolve('/usenet/sabnzbd'), user)).toMatchObject({
      to: { name: 'home' },
    });
  });

  it('désactivé : accueil avec le message dédié', () => {
    expect(resolveServiceAccess(resolve('/jellyseerr'), admin)).toEqual({
      to: { name: 'home' },
      flash: {
        key: 'error.service_not_configured.service_disabled_flash',
        values: { service: 'Seerr' },
      },
    });
  });

  it('instance inconnue → introuvable ; instance désactivée → accueil, à son nom', () => {
    expect(resolveServiceAccess(resolve('/medias/nope/films'), admin)).toMatchObject({
      to: { name: 'not-found' },
    });
    expect(resolveServiceAccess(resolve('/medias/old/films'), admin)).toMatchObject({
      to: { name: 'home' },
      flash: { values: { service: 'Old' } },
    });
  });

  it('calendrier : Radarr ou Sonarr requis', () => {
    expect(resolveServiceAccess(resolve('/calendrier'), admin)).toBe(true);
    const none = servicesOf();
    none.states.radarr = { configured: false, disabled: false };
    expect(
      resolveServiceAccess(resolve('/calendrier'), { isAdmin: true, services: none }),
    ).toMatchObject({
      to: { name: 'settings-services' },
    });
  });

  it('recherche Prowlarr réservée à l’écriture (#417) : sinon, liste des indexeurs', () => {
    const services = servicesOf();
    services.states.prowlarr = { configured: true, disabled: false };
    const level = (granted: 'read' | 'write') => ({
      isAdmin: false,
      services,
      can: (_service: ServiceId, _slug: string | null, wanted: AccessLevel) =>
        wanted === 'read' || granted === 'write',
    });
    expect(resolveServiceAccess(resolve('/prowlarr/recherche'), level('read'))).toEqual({
      to: { name: 'prowlarr' },
    });
    expect(resolveServiceAccess(resolve('/prowlarr/historique'), level('read'))).toBe(true);
    expect(resolveServiceAccess(resolve('/prowlarr/recherche'), level('write'))).toBe(true);
  });

  it('injoignable : une page d’index reste accessible (elle affiche la bannière)', () => {
    expect(resolveServiceAccess(resolve('/qbittorrent'), admin, HEALTH)).toBe(true);
    expect(resolveServiceAccess(resolve('/medias/radarr-4k/films'), admin, HEALTH)).toBe(true);
  });
});

describe('tiroir', () => {
  it('par usage : tête, bibliothèque, pipeline ; instances multiples en sous-entrées colorées', () => {
    const sections = buildDrawerSections(servicesOf());
    expect(sections.map((section) => section.titleKey)).toEqual([
      null,
      'sidebar.section.library',
      'sidebar.section.pipeline',
    ]);
    expect(sections[0]?.items.map((item) => item.key)).toEqual([
      'sidebar.nav.home',
      'tmdb',
      'calendar',
      'weekly-digest',
    ]);
    const films = sections[1]?.items[0];
    expect(films?.labelKey).toBe('sidebar.nav.films');
    expect(films?.children?.map((child) => child.label)).toEqual(['Radarr', 'Radarr 4K']);
    expect(films?.children?.map((child) => child.color?.dark)).toEqual(['#f5c518', '#f59e0b']);
    // Téléchargements : la page unifiée ; groupe d'une seule ligne : lien direct.
    expect(sections[2]?.items.map((item) => [item.key, item.labelKey])).toEqual([
      ['downloads', 'sidebar.nav.downloads'],
      ['activity', 'sidebar.nav.activity'],
    ]);
    expect(sections[2]?.items[0]?.to).toEqual({ name: 'downloads' });
  });

  it('Activité : une seule entrée pour toutes les sources, active sur toute la page', () => {
    const services = servicesOf();
    services.states.emby = { configured: true, disabled: false };
    services.states.plex = { configured: true, disabled: false };
    const activity = buildDrawerSections(services)[2]?.items.find(
      (item) => item.key === 'activity',
    );
    expect(activity).toMatchObject({ to: { name: 'activity' }, badge: 'streams' });
    expect(activity?.children).toBeUndefined();
    expect(activity?.activeRoutes?.has('activity-mine-plex')).toBe(true);
    expect(activity?.activeRoutes?.has('activity-tracearr-user')).toBe(true);
    // Source masquée du menu : l'entrée reste tant qu'une autre est affichée.
    services.sidebar = { tautulli: false, emby: false };
    expect(buildDrawerSections(services)[2]?.items.some((item) => item.key === 'activity')).toBe(
      true,
    );
    services.sidebar = { tautulli: false, emby: false, plex: false };
    expect(buildDrawerSections(services)[2]?.items.some((item) => item.key === 'activity')).toBe(
      false,
    );
  });

  it('une seule instance : lien direct « Films » ; Seerr : entrée Demandes avec compteur', () => {
    const services = servicesOf({
      instances: {
        radarr: [{ slug: 'films', name: 'Films', enabled: true, isDefault: true }],
        sonarr: [],
      },
    });
    services.states.seerr = { configured: true, disabled: false };
    const sections = buildDrawerSections(services);
    expect(sections[0]?.items.at(-1)).toMatchObject({ key: 'seerr', badge: 'seerr' });
    expect(sections[1]?.items[0]).toMatchObject({
      key: 'radarr',
      labelKey: 'sidebar.nav.films',
      instance: 'films',
      to: { name: 'radarr', params: { slug: 'films' } },
    });
    expect(sections[1]?.items[0]?.children).toBeUndefined();
  });

  it('instance hors du menu masquée ; couleur choisie, rang des autres conservé', () => {
    const services = servicesOf({
      instances: {
        radarr: [
          { slug: 'films', name: 'Films', enabled: true, isDefault: true, inMenu: false },
          { slug: 'uhd', name: 'UHD', enabled: true, isDefault: false },
          { slug: 'kids', name: 'Kids', enabled: true, isDefault: false, color: 'sky' },
        ],
        sonarr: [],
      },
    });
    const films = buildDrawerSections(services)[1]?.items[0];
    expect(films?.children?.map((child) => child.instance)).toEqual(['uhd', 'kids']);
    // « UHD » garde la couleur de la 2e instance active, « Kids » la teinte choisie.
    expect(films?.children?.[0]?.color?.dark).toBe(instanceColor('radarr', 1, true));
    expect(films?.children?.[1]?.color?.dark).toBe(INSTANCE_PALETTE.sky.dark);
  });

  it('masqués du menu ou non configurés (services illisibles pour le compte)', () => {
    const services = servicesOf({ sidebar: { calendar: false, tmdb: false } });
    for (const id of ['radarr', 'sonarr', 'qbittorrent', 'prowlarr', 'bazarr'])
      services.states[id] = { configured: false, disabled: false };
    const keys = buildDrawerSections(services).flatMap((section) =>
      section.items.map((item) => item.key),
    );
    // Résumé de la semaine : Tautulli en est une source.
    expect(keys).toEqual(['sidebar.nav.home', 'weekly-digest', 'activity']);
  });

  it('pastille de santé par service et par instance', () => {
    expect(healthColor(HEALTH, { service: 'tmdb' })).toBe('success');
    expect(healthColor(HEALTH, { service: 'qbittorrent' })).toBe('error');
    expect(healthColor(HEALTH, { service: 'tautulli' })).toBeNull();
    expect(healthColor(HEALTH, { service: 'radarr', instance: 'radarr' })).toBe('success');
    expect(healthColor(HEALTH, { service: 'radarr', instance: 'radarr-4k' })).toBe('error');
    expect(healthColor(undefined, { service: 'tmdb' })).toBeNull();
  });
});

describe('shell : santé et gardes', () => {
  const defaultWidth = window.innerWidth;
  beforeEach(() => {
    setViewportWidth(WIDE_DESKTOP_WIDTH);
  });
  afterEach(() => {
    setViewportWidth(defaultWidth);
  });

  it('entrée Services (admins) : compteur des services qui répondent, lien vers Monitoring (V2)', async () => {
    fakeFetch({ 'GET /api/health/services': () => ({ body: HEALTH }) });
    const { wrapper } = await mountApp(
      '/profil',
      bootstrapOf({ user: ADMIN, services: servicesOf() }),
    );
    await settle();
    const entry = wrapper.get('[data-drawer-item="monitoring"]');
    expect(entry.attributes('href')).toBe('/monitoring');
    expect(entry.text()).toContain(t('sidebar.nav.services'));
    // Une ligne par instance, services configurés seuls, sans TMDB (même périmètre que le
    // Monitoring, #309) ; couleur d'alerte au premier incident.
    const count = entry.get('[data-test="drawer-health-count"]');
    expect(count.text()).toBe('1/3');
    expect(count.classes()).toContain('hb-nav-badge--error');
    expect(count.attributes('aria-label')).toBe(t('sidebar.health.count', { ok: 1, total: 3 }));
    expect(wrapper.find('.health-card').exists()).toBe(false);
  });

  it("entrée Services absente pour un compte qui n'est pas admin", () => {
    const keys = (admin: boolean) =>
      buildDrawerSections(servicesOf(), { admin }).flatMap((section) =>
        section.items.map((item) => item.key),
      );
    expect(keys(true)).toContain('monitoring');
    expect(keys(false)).not.toContain('monitoring');
  });

  it('le tiroir liste les services configurés', async () => {
    fakeFetch({ 'GET /api/health/services': () => ({ body: HEALTH }) });
    const { wrapper } = await mountApp(
      '/profil',
      bootstrapOf({ user: ADMIN, services: servicesOf() }),
    );
    await settle();
    const drawer = wrapper.get('[data-test="nav-drawer"]');
    expect(drawer.find('[data-drawer-item="downloads"]').exists()).toBe(true);
    expect(drawer.find('[data-drawer-item="prowlarr"]').exists()).toBe(false);
    expect(drawer.text()).toContain(t('sidebar.section.pipeline'));
  });

  it('débit en direct : somme des clients poussée par le flux, pastille « ↓ 4.0 MB/s »', async () => {
    expect(compactSpeed(4 * 1024 ** 2, 'en')).toBe('4.0M');
    expect(speedParts(22 * 1024 ** 2)).toEqual({ value: 22, digits: 0, unit: 'M' });
    expect(speedParts(900)).toEqual({ value: 900, digits: 0, unit: '' });
    expect(compactSpeed(512 * 1024, 'fr')).toBe('512K');
    expect(compactSpeed(12.4 * 1024 ** 2, 'en')).toBe('12M');
    expect(compactSpeed(900, 'en')).toBe('900');
    fakeFetch({ 'GET /api/health/services': () => ({ body: HEALTH }) });
    const { wrapper } = await mountApp(
      '/profil',
      bootstrapOf({ user: ADMIN, services: servicesOf() }),
    );
    await settle();
    const drawer = wrapper.get('[data-test="nav-drawer"]');
    expect(drawer.find('[data-test="drawer-speed"]').exists()).toBe(false);
    downloadSpeeds.qbittorrent = 4 * 1024 ** 2;
    await settle();
    const speed = drawer.get('[data-test="drawer-speed"]');
    expect(speed.text()).toBe('↓ 4.0 MB/s');
    expect(speed.classes()).toContain('hb-nav-badge');
    expect(speed.attributes('aria-label')).toBe('Download speed: 4.0 MB/s');
    downloadSpeeds.qbittorrent = 0;
  });

  it('le tiroir affiche le nombre de films par instance poussé par le flux', async () => {
    fakeFetch({ 'GET /api/health/services': () => ({ body: HEALTH }) });
    const { wrapper, queryClient } = await mountApp(
      '/profil',
      bootstrapOf({
        user: ADMIN,
        services: servicesOf({
          instances: {
            radarr: [
              { slug: 'radarr', name: 'Radarr', enabled: true, isDefault: true },
              { slug: 'uhd', name: 'UHD', enabled: true, isDefault: false },
            ],
            sonarr: [],
          },
        }),
      }),
    );
    await settle();
    queryClient.setQueryData(['drawer', 'library-counts'], {
      radarr: { radarr: 1234, uhd: null },
      sonarr: {},
    });
    await settle();
    const drawer = wrapper.get('[data-test="nav-drawer"]');
    expect(drawer.get('[data-test="drawer-count-radarr:radarr"]').text()).toBe('1,234');
    expect(drawer.find('[data-test="drawer-count-radarr:uhd"]').exists()).toBe(false);
  });

  it('page d’un service non configuré : paramètres pour l’admin, avec message', async () => {
    fakeFetch({});
    const { router: app } = await mountApp(
      '/prowlarr',
      bootstrapOf({ user: ADMIN, services: servicesOf() }),
    );
    await settle();
    expect(app.currentRoute.value.name).toBe('settings-services');
    expect(useNotifyStore().queue.at(-1)).toMatchObject({
      key: 'error.service_not_configured.service_unavailable_flash',
      values: { service: 'Prowlarr' },
    });
  });

  it('route n° 70 : admin → services des paramètres, sinon accueil', async () => {
    fakeFetch({});
    const admin = await mountApp('/services/configurer', bootstrapOf({ user: ADMIN }));
    expect(admin.router.currentRoute.value.fullPath).toBe('/admin/settings/services');
    admin.wrapper.unmount();
    const user = await mountApp(
      '/services/configurer',
      bootstrapOf({ user: { ...ADMIN, role: 'user' } }),
    );
    expect(user.router.currentRoute.value.name).toBe('dashboard');
  });

  it('index d’un service injoignable : bannière avec la catégorie du diagnostic', async () => {
    const { calls } = fakeFetch({
      'GET /api/health/services': () => ({ body: HEALTH }),
      'GET /api/health/diagnose/qbittorrent': () => ({
        body: { ok: false, category: 'network', http: null, url: 'http://<qbit>:8080' },
      }),
      'POST /api/admin/settings/health/invalidate/qbittorrent': () => ({ body: { ok: true } }),
    });
    const { wrapper } = await mountApp(
      '/qbittorrent',
      bootstrapOf({ user: ADMIN, services: servicesOf() }),
    );
    await settle();
    const banner = wrapper.get('[data-test="service-down-banner"]');
    expect(banner.text()).toContain(
      t('error.service_banner.title_unreachable', { service: 'qBittorrent' }),
    );
    // L'URL est échappée avant d'entrer dans le message HTML.
    expect(banner.html()).toContain('&lt;qbit&gt;');
    await banner.get('[data-test="service-retry"]').trigger('click');
    await settle();
    expect(
      calls.some((call) => call.url === '/api/admin/settings/health/invalidate/qbittorrent'),
    ).toBe(true);
  });

  it('jeton Plex refusé : invitation à se reconnecter à Plex (lot 7.4)', async () => {
    fakeFetch({
      'GET /api/health/services': () => ({ body: { ...HEALTH, services: { plex: false } } }),
      'GET /api/health/diagnose/plex': () => ({
        body: { ok: false, category: 'auth', http: 401, url: 'http://plex:32400' },
      }),
    });
    const services = servicesOf();
    services.states.plex = { configured: true, disabled: false };
    const { wrapper } = await mountApp(
      '/activite/mon-plex',
      bootstrapOf({ user: ADMIN, services }),
    );
    await settle();
    const banner = wrapper.get('[data-test="service-down-banner"]');
    expect(banner.text()).toContain(t('error.service_banner.cta_plex_reconnect'));
    expect(banner.html()).toContain(t('error.service_banner.body_plex_auth'));
  });
});
