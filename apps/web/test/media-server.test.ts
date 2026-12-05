// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages des serveurs média (lot 26.2) : onglets selon les capacités et les
// droits (« Mon Plex », lot 26.3), routes (entrée = résumé, ou lectures en cours sans historique),
// libellés des graphiques des statistiques.

import { describe, expect, it } from 'vitest';
import { visibleBottomNav } from '../src/app/home-tabs';
import {
  mediaServerRoutes,
  mediaServerSectionLabelKey,
  mediaServerSectionOf,
  mediaServerSections,
  mediaServerTabs,
} from '../src/features/activity/media-server-nav';
import { categoryLabel, localizeChart } from '../src/features/activity/media-server-stats';

describe('onglets', () => {
  const admin = { isAdmin: true, canRead: true };
  const reader = { isAdmin: false, canRead: true };
  const personal = { isAdmin: false, canRead: false };

  it('Plex : tous les onglets ; Utilisateurs pour les admins seulement', () => {
    expect(mediaServerSections('plex', admin)).toEqual([
      'summary',
      'now',
      'mine',
      'stats',
      'history',
      'users',
    ]);
    expect(mediaServerSections('plex', reader)).toEqual([
      'summary',
      'now',
      'mine',
      'stats',
      'history',
    ]);
  });

  it('niveau personnel : « Mon Plex » / « Mon Emby » seul', () => {
    expect(mediaServerSections('plex', personal)).toEqual(['mine']);
    expect(mediaServerSections('emby', personal)).toEqual(['mine']);
    expect(mediaServerSectionLabelKey('plex', 'mine')).toBe('media_server.nav.mine_plex');
    expect(mediaServerSectionLabelKey('emby', 'now')).toBe('media_server.nav.now');
  });

  it('barre basse : onglets selon les droits du compte', () => {
    const shown = (isAdmin: boolean, level: 'personal' | 'read') =>
      visibleBottomNav(mediaServerTabs('plex'), {
        services: { states: {}, instances: { radarr: [], sonarr: [] }, sidebar: {} },
        isAdmin,
        can: (_service, _slug, wanted) => wanted === 'personal' || level === 'read',
      }).map((item) => item.to.name);
    // Un seul onglet : pas de barre.
    expect(shown(false, 'personal')).toEqual([]);
    expect(shown(false, 'read')).toEqual([
      'plex',
      'plex-now',
      'plex-mine',
      'plex-stats',
      'plex-history',
    ]);
  });

  it('Emby (sans historique) : lectures en cours, et Utilisateurs pour un admin', () => {
    expect(mediaServerSections('emby', admin)).toEqual(['now', 'mine', 'users']);
    expect(mediaServerSections('emby', reader)).toEqual(['now', 'mine']);
  });

  it('Jellyfin (sans historique, lot 28) : comme Emby, « Mon Jellyfin » à son nom', () => {
    expect(mediaServerSections('jellyfin', admin)).toEqual(['now', 'mine', 'users']);
    expect(mediaServerSections('jellyfin', personal)).toEqual(['mine']);
    expect(mediaServerSectionLabelKey('jellyfin', 'mine')).toBe('media_server.nav.mine_jellyfin');
    expect(mediaServerRoutes('jellyfin').now).toEqual({ name: 'jellyfin', path: 'jellyfin' });
    expect(mediaServerRoutes('jellyfin').mine).toEqual({
      name: 'jellyfin-mine',
      path: 'jellyfin/moi',
    });
  });

  it('routes : entrée du service, adresses propres, page d’un utilisateur sous Utilisateurs', () => {
    const plex = mediaServerRoutes('plex');
    expect(plex.summary).toEqual({ name: 'plex', path: 'plex' });
    expect(plex.now).toEqual({ name: 'plex-now', path: 'plex/en-cours' });
    expect(plex.mine).toEqual({ name: 'plex-mine', path: 'plex/moi' });
    expect(plex.history.path).toBe('plex/historique');
    expect(plex.user.path).toBe('plex/utilisateurs/:user');
    expect(mediaServerRoutes('emby').now).toEqual({ name: 'emby', path: 'emby' });
    expect(mediaServerSectionOf('plex', 'plex-user')).toBe('users');
    expect(mediaServerSectionOf('plex', 'plex')).toBe('summary');
    expect(mediaServerSectionOf('emby', 'emby')).toBe('now');
  });
});

describe('libellés des statistiques', () => {
  const labels = {
    locale: 'en',
    weekday: (index: number) => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][index] ?? '',
    series: (name: string) => (name === 'movies' ? 'Movies' : name),
  };

  it('jour, jour de la semaine (1 = lundi), heure ; clé inconnue gardée', () => {
    expect(categoryLabel('daily', '2026-11-21', labels)).toBe('Nov 21');
    expect(categoryLabel('weekdays', '1', labels)).toBe('Mon');
    expect(categoryLabel('weekdays', '7', labels)).toBe('Sun');
    expect(categoryLabel('weekdays', '9', labels)).toBe('9');
    expect(categoryLabel('hours', '7', labels)).toBe('07');
    expect(categoryLabel('byUser', 'carol', labels)).toBe('carol');
  });

  it('séries traduites, données gardées', () => {
    expect(
      localizeChart(
        { categories: ['1'], series: [{ name: 'movies', data: [3] }] },
        'weekdays',
        labels,
      ),
    ).toEqual({ categories: ['Mon'], series: [{ name: 'Movies', data: [3] }] });
  });
});
