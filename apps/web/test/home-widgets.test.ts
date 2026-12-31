// SPDX-License-Identifier: AGPL-3.0-or-later
// Widgets du lot 9.2 : conditions d'affichage du catalogue et logique pure
// (« Reprendre », mises à jour signalées).

import type {
  DashboardPage,
  DashboardReclaimable,
  HomeWidgetId,
  MonitoredService,
  ProgressItem,
  UpcomingItem,
} from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import { i18n, setLocale } from '../src/app/plugins/i18n';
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
  reclaimableState,
} from '../src/features/dashboard/dashboard-api';
import {
  HOME_WIDGET_DEFS,
  groupServices,
  groupedCatalog,
  type HomeWidgetGroup,
  widgetAvailable,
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
  lidarr: false,
  chaptarr: false,
  bazarr: false,
  prowlarr: false,
  resume: false,
  truenas: false,
  gpu: false,
  gluetun: false,
  downloads: false,
};
const user = { admin: false, act: true };
const admin = { admin: true, act: true };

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
    const available = (id: HomeWidgetId, c = none, viewer = user) => widgetAvailable(id, c, viewer);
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
    // Carte graphique (Vikunja #308) : admins, gpu-dashboard configuré.
    expect(available('gpu', none, admin)).toBe(false);
    expect(available('gpu', { ...none, gpu: true })).toBe(false);
    expect(available('gpu', { ...none, gpu: true }, admin)).toBe(true);
    expect(available('truenas_network')).toBe(false);
    expect(available('truenas_network', { ...none, truenas: true })).toBe(true);
    expect(available('truenas_disk_io')).toBe(false);
    expect(available('truenas_disk_io', { ...none, truenas: true })).toBe(true);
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
    // Place récupérable (#377) : admins, avec Radarr ou Sonarr.
    expect(available('reclaimable', { ...none, radarr: true })).toBe(false);
    expect(available('reclaimable', none, admin)).toBe(false);
    expect(available('reclaimable', { ...none, sonarr: true }, admin)).toBe(true);
    // Sous-titres manquants (#379) : il faut Bazarr lisible.
    expect(available('subtitles')).toBe(false);
    expect(available('subtitles', { ...none, bazarr: true })).toBe(true);
    // Suivi des demandes (#380) : Seerr et Radarr ou Sonarr, quel que soit le rôle.
    expect(available('request_tracking', { ...none, seerr: true })).toBe(false);
    expect(available('request_tracking', { ...none, seerr: true, sonarr: true })).toBe(true);
    expect(available('request_tracking', { ...none, radarr: true })).toBe(false);
    // Statistiques des indexeurs (#383) : admins, Prowlarr lisible.
    expect(available('indexer_stats', { ...none, prowlarr: true })).toBe(false);
    expect(available('indexer_stats', { ...none, prowlarr: true }, admin)).toBe(true);
    expect(available('indexer_stats', none, admin)).toBe(false);
    // Charge du serveur (#382) : admins, deux sources parmi la machine (TrueNAS, à
    // défaut l'hôte de Hubarr, #397), lectures, téléchargements.
    const twoSources = { ...none, truenas: true, downloads: true };
    expect(available('server_load', twoSources)).toBe(false);
    expect(available('server_load', twoSources, admin)).toBe(true);
    expect(available('server_load', { ...none, truenas: true }, admin)).toBe(false);
    expect(available('server_load', none, admin)).toBe(false);
    expect(available('server_load', { ...none, emby: true, jellyfin: true }, admin)).toBe(true);
    expect(available('server_load', { ...none, tautulli: true, downloads: true }, admin)).toBe(
      true,
    );
    // Bilan de la semaine (#378) : un des services du résumé, quel que soit le rôle.
    expect(available('weekly_digest')).toBe(false);
    for (const id of ['radarr', 'lidarr', 'chaptarr', 'tautulli', 'plex'] as const) {
      expect(available('weekly_digest', { ...none, [id]: true }), id).toBe(true);
    }
    expect(available('weekly_digest', { ...none, seerr: true })).toBe(false);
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
    tmdbId: null,
    tvdbId: null,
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
    downloadStatus: 'upcoming',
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
    const available = (id: HomeWidgetId, c = none, viewer = user) => widgetAvailable(id, c, viewer);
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

describe('place récupérable (#377)', () => {
  const part = (patch: Partial<DashboardReclaimable['cleanup']> = {}) => ({
    computedAt: '2026-12-01T08:00:00.000Z',
    running: false,
    error: null,
    count: 0,
    bytes: 0,
    ...patch,
  });
  const state = (cleanup = part(), orphans = part()) =>
    reclaimableState({ cleanup, orphans, top: [] });

  it('total des deux calculs ; rien à récupérer seulement si les deux ont réussi', () => {
    expect(state(part({ bytes: 5, count: 1 }), part({ bytes: 2, count: 1 }))).toEqual({
      bytes: 7,
      never: false,
      running: false,
      empty: false,
    });
    expect(state().empty).toBe(true);
    expect(state(part(), part({ computedAt: null })).empty).toBe(false);
    expect(state(part(), part({ error: 'no_instance' })).empty).toBe(false);
    expect(state(part({ running: true })).running).toBe(true);
  });

  it('jamais calculé : ni résultat ni échec des deux côtés', () => {
    const never = part({ computedAt: null });
    expect(state(never, never).never).toBe(true);
    expect(state(never, part({ computedAt: null, error: 'no_instance' })).never).toBe(false);
    expect(state(never, part()).never).toBe(false);
  });
});

// Ticket #436 : chaque widget du catalogue a son nom et sa description dans
// les deux langues, sans quoi la boîte d'ajout affiche la clé brute.
describe('textes du catalogue des widgets', () => {
  it.each(['fr', 'en'] as const)('nom et description de chaque widget (%s)', async (locale) => {
    await setLocale(locale);
    const missing = Object.entries(HOME_WIDGET_DEFS).flatMap(([id, def]) =>
      [def.labelKey, `dashboard.layout.catalog.describe.${id}`].filter(
        (key) => !i18n.global.te(key, locale),
      ),
    );
    expect(missing).toEqual([]);
  });
});
