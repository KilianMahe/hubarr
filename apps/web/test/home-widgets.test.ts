// SPDX-License-Identifier: AGPL-3.0-or-later
// Widgets du lot 9.2 : conditions d'affichage du catalogue et logique pure
// (« Reprendre », mises à jour signalées).

import type { DashboardPage, MonitoredService, ProgressItem, UpcomingItem } from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import {
  pendingUpdates,
  primaryInterface,
  pushSample,
  shortcutHint,
  shortcutPages,
  throughputTotals,
  vpnConnected,
  todayReleases,
  upcomingRef,
  resumeItems,
} from '../src/features/dashboard/dashboard-api';
import {
  HOME_WIDGET_DEFS,
  groupServices,
  groupedCatalog,
  type HomeWidgetGroup,
} from '../src/features/dashboard/home-widgets';

const none: DashboardPage['configured'] = {
  radarr: false,
  sonarr: false,
  seerr: false,
  tmdb: false,
  tautulli: false,
  transmission: false,
  tracearr: false,
  emby: false,
  jellyfin: false,
  plex: false,
  resume: false,
  truenas: false,
  gluetun: false,
  downloads: false,
};
const user = { admin: false };
const admin = { admin: true };

const progressItem = (id: string, title = id): ProgressItem => ({
  id,
  mediaType: 'movie',
  title,
  seriesName: null,
  seriesId: null,
  episodeCode: null,
  year: null,
  poster: null,
  progressPercent: null,
  lastViewedAt: null,
});

const monitored = (name: string, update: MonitoredService['update']): MonitoredService => ({
  key: name,
  service: 'radarr',
  instance: null,
  name,
  status: 'up',
  latencyMs: 10,
  checkedAt: null,
  downSince: null,
  version: '1.0',
  update,
  uptime: { day: 1, week: 1, month: 1 },
});

describe('widgets du lot 9.2', () => {
  it('chaque widget suit son service ; « Mises à jour » réservé aux admins', () => {
    const available = (id: keyof typeof HOME_WIDGET_DEFS, c = none, viewer = user) =>
      HOME_WIDGET_DEFS[id].available(c, viewer);
    expect(available('status')).toBe(true);
    expect(available('updates')).toBe(false);
    expect(available('updates', none, admin)).toBe(true);
    // Prévision du stockage (lot 38) : admins seulement.
    expect(available('storage_forecast')).toBe(false);
    expect(available('storage_forecast', none, admin)).toBe(true);
    expect(available('resume')).toBe(false);
    expect(available('resume', { ...none, emby: true })).toBe(false);
    expect(available('resume', { ...none, resume: true })).toBe(true);
    expect(available('truenas', { ...none, truenas: true })).toBe(true);
    expect(available('truenas_network')).toBe(false);
    expect(available('truenas_network', { ...none, truenas: true })).toBe(true);
    expect(available('watch_stats', { ...none, tautulli: true })).toBe(true);
    // Recommandations (lot 31) : TMDB et une source de lectures.
    expect(available('recommended', { ...none, tmdb: true })).toBe(false);
    expect(available('recommended', { ...none, tmdb: true, resume: true })).toBe(true);
    expect(available('recommended', { ...none, tmdb: true, tracearr: true })).toBe(true);
    expect(available('recommended', { ...none, resume: true })).toBe(false);
    expect(available('my_requests', { ...none, seerr: true })).toBe(true);
    expect(available('search')).toBe(false);
    expect(available('today')).toBe(false);
    expect(available('today', { ...none, radarr: true })).toBe(true);
    expect(available('search', { ...none, sonarr: true })).toBe(true);
  });

  it('catalogue rangé par groupe de service, dans l’ordre des groupes', () => {
    expect(groupedCatalog(['truenas', 'resume', 'stats', 'plex', 'status'])).toEqual([
      { group: 'general', ids: ['stats'] },
      { group: 'playback', ids: ['resume', 'plex'] },
      { group: 'monitoring', ids: ['truenas', 'status'] },
    ]);
  });

  it('intertitres du catalogue : services configurés du groupe, dans l’ordre', () => {
    const configured = new Set(['sonarr', 'qbittorrent', 'gluetun', 'tautulli']);
    const services = (group: HomeWidgetGroup) => groupServices(group, (id) => configured.has(id));
    expect(services('general')).toEqual([]);
    expect(services('libraries')).toEqual(['sonarr']);
    expect(services('downloads')).toEqual(['qbittorrent', 'gluetun']);
    expect(services('playback')).toEqual(['tautulli']);
    expect(services('requests')).toEqual([]);
  });

  it('« Reprendre » : commencés puis à suivre, sans doublon, rien sans compte relié', () => {
    const progress = {
      available: true,
      linked: true,
      resume: [progressItem('a'), progressItem('b')],
      nextUp: [progressItem('b', 'B bis'), progressItem('c')],
      paused: [],
    };
    expect(resumeItems(progress).map((i) => i.id)).toEqual(['a', 'b', 'c']);
    expect(resumeItems({ ...progress, linked: false })).toEqual([]);
    expect(resumeItems(undefined)).toEqual([]);
  });

  it('mises à jour : services signalés seulement, par nom', () => {
    const update = { version: '2.0', source: 'github' as const, url: null };
    const list = [
      monitored('Sonarr', update),
      monitored('Bazarr', null),
      monitored('Radarr', update),
    ];
    expect(pendingUpdates(list).map((s) => s.name)).toEqual(['Radarr', 'Sonarr']);
  });
});

describe('réseau TrueNAS', () => {
  const iface = (name: string, linkUp: boolean | null, hidden = false) => ({
    name,
    linkUp,
    hidden,
  });
  it('interface principale : première non masquée au lien actif, sinon première non masquée', () => {
    expect(
      primaryInterface([iface('lo', true, true), iface('eno1', false), iface('eno2', true)])?.name,
    ).toBe('eno2');
    expect(primaryInterface([iface('eno1', null), iface('eno2', false)])?.name).toBe('eno1');
    expect(primaryInterface([iface('eno1', true, true)])).toBeNull();
  });
});

describe('sorties du jour', () => {
  const release = (over: Partial<UpcomingItem>): UpcomingItem => ({
    type: 'episode',
    id: 1,
    title: 'Série',
    year: null,
    episodeCode: 'S01E01',
    episodeTitle: null,
    releaseKind: null,
    network: null,
    poster: null,
    day: '2026-12-01',
    at: null,
    slug: 'series',
    ...over,
  });
  it('seulement le jour même : films d’abord, puis épisodes par heure', () => {
    const items = [
      release({ title: 'B', at: '2026-12-01T21:00:00Z' }),
      release({ title: 'Demain', day: '2026-12-02' }),
      release({ type: 'movie', title: 'Film', episodeCode: null, slug: 'films' }),
      release({ title: 'A', at: '2026-12-01T08:00:00Z' }),
    ];
    expect(todayReleases({ today: '2026-12-01', items }).map((i) => i.title)).toEqual([
      'Film',
      'A',
      'B',
    ]);
    expect(todayReleases(undefined)).toEqual([]);
  });
  it('clic : fiche de la bibliothèque, rien sans id', () => {
    expect(upcomingRef(release({ type: 'movie', id: 7, slug: 'films' }))).toEqual({
      kind: 'library',
      type: 'movie',
      slug: 'films',
      id: 7,
    });
    expect(upcomingRef(release({ id: null }))).toBeNull();
  });
});

describe('widgets du lot 9.3', () => {
  it('débit avec un client ou Gluetun ; notifications aux admins ; raccourcis pour tous', () => {
    const available = (id: keyof typeof HOME_WIDGET_DEFS, c = none, viewer = user) =>
      HOME_WIDGET_DEFS[id].available(c, viewer);
    expect(available('throughput')).toBe(false);
    expect(available('throughput', { ...none, downloads: true })).toBe(true);
    expect(available('throughput', { ...none, gluetun: true })).toBe(true);
    expect(available('notifications')).toBe(false);
    expect(available('notifications', none, admin)).toBe(true);
    expect(available('shortcuts')).toBe(true);
  });

  it('débit : clients joignables seulement ; historique coupé aux derniers relevés', () => {
    expect(
      throughputTotals([
        { id: 'qbittorrent', ok: true, down: 10, up: 2, active: 1 },
        { id: 'sabnzbd', ok: true, down: 5, up: 0, active: 2 },
        { id: 'deluge', ok: false, down: 99, up: 99, active: 9 },
      ]),
    ).toEqual({ down: 15, up: 2, active: 3 });
    let history = [{ at: 1, down: 0, up: 0 }];
    for (let at = 2; at <= 5; at++) history = pushSample(history, { at, down: at, up: 0 }, 3);
    expect(history.map((p) => p.at)).toEqual([3, 4, 5]);
  });

  it('VPN connecté : joignable et en marche (état inconnu toléré)', () => {
    const vpn = {
      ok: true,
      status: 'running' as string | null,
      publicIp: null,
      country: null,
      city: null,
      forwardedPort: null,
    };
    expect(vpnConnected(vpn)).toBe(true);
    expect(vpnConnected({ ...vpn, status: null })).toBe(true);
    expect(vpnConnected({ ...vpn, status: 'stopped' })).toBe(false);
    expect(vpnConnected({ ...vpn, ok: false })).toBe(false);
  });

  it('pages proposées : entrées de la barre latérale et leurs filles, sans doublon', () => {
    const pages = shortcutPages(
      [
        { items: [{ labelKey: 'nav.home', icon: 'home', to: { name: 'dashboard' } }] },
        {
          items: [
            {
              labelKey: 'nav.movies',
              icon: 'movie',
              children: [
                { label: 'Films', to: { name: 'radarr', params: { slug: 'films' } } },
                { label: 'Films (bis)', to: { name: 'radarr', params: { slug: 'films' } } },
              ],
            },
          ],
        },
      ],
      (key) => `t:${key}`,
      (to) =>
        typeof to === 'object' && 'name' in to
          ? `/${String(to.name)}${to.params ? `/${(to.params as { slug: string }).slug}` : ''}`
          : '/',
    );
    expect(pages).toEqual([
      { label: 't:nav.home', path: '/dashboard', icon: 'home' },
      { label: 'Films', path: '/radarr/films', icon: 'movie' },
    ]);
  });

  it('indication sous un raccourci : chemin d’une page, hôte d’une adresse', () => {
    expect(shortcutHint('/films')).toBe('/films');
    expect(shortcutHint('https://nas.example.com:8443/ui')).toBe('nas.example.com:8443');
  });
});
