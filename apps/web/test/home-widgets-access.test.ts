// SPDX-License-Identifier: AGPL-3.0-or-later
// Accès aux widgets de l'accueil (ticket #396) : table explicite du rôle et des
// services requis par chaque widget. Un widget ajouté sans y figurer fait
// échouer le test : sa règle d'accès doit être décidée, pas héritée.

import {
  HOME_ADMIN_WIDGETS,
  HOME_WIDGETS,
  type DashboardPage,
  type HomeWidgetId,
} from '@hubarr/shared';
import { describe, expect, it } from 'vitest';
import {
  ATTENTION_ACTION_SERVICES,
  canActOnAttention,
  widgetAvailable,
} from '../src/features/dashboard/home-widgets';

type Configured = DashboardPage['configured'];

const none: Configured = {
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
  bookorbit: false,
  myBookorbit: false,
  audiobookshelf: false,
  myAudiobookshelf: false,
  gluetun: false,
  downloads: false,
};
const all = Object.fromEntries(Object.keys(none).map((key) => [key, true])) as Configured;

interface Rule {
  /** Réservé aux admins. */
  admin: boolean;
  /** Services suffisants pour l'afficher (vide : toujours proposé). */
  needs: (keyof Configured)[];
}

const RULES: Record<HomeWidgetId, Rule> = {
  stats: { admin: false, needs: [] },
  attention: { admin: false, needs: [] },
  search: { admin: false, needs: ['radarr'] },
  shortcuts: { admin: false, needs: [] },
  queue: { admin: false, needs: ['sonarr'] },
  upcoming: { admin: false, needs: ['radarr'] },
  recent: { admin: false, needs: ['radarr'] },
  today: { admin: false, needs: ['sonarr'] },
  disks: { admin: false, needs: ['radarr'] },
  weekly_digest: { admin: false, needs: ['tautulli'] },
  subtitles: { admin: false, needs: ['bazarr'] },
  downloads: { admin: false, needs: ['downloads'] },
  transmission: { admin: false, needs: ['transmission'] },
  throughput: { admin: false, needs: ['gluetun'] },
  plex: { admin: false, needs: ['tautulli'] },
  resume: { admin: false, needs: ['resume'] },
  watch_stats: { admin: false, needs: ['tracearr'] },
  requests: { admin: false, needs: ['seerr'] },
  my_requests: { admin: false, needs: ['seerr'] },
  request_tracking: { admin: false, needs: ['seerr', 'radarr'] },
  trending: { admin: false, needs: ['tmdb'] },
  recommended: { admin: false, needs: ['tmdb', 'resume'] },
  watchlist: { admin: false, needs: ['tmdb'] },
  health: { admin: false, needs: [] },
  status: { admin: false, needs: [] },
  truenas: { admin: false, needs: ['truenas'] },
  truenas_network: { admin: false, needs: ['truenas'] },
  truenas_disk_io: { admin: false, needs: ['truenas'] },
  updates: { admin: true, needs: [] },
  notifications: { admin: true, needs: [] },
  storage_forecast: { admin: true, needs: [] },
  reclaimable: { admin: true, needs: ['radarr'] },
  indexer_stats: { admin: true, needs: ['prowlarr'] },
  server_load: { admin: true, needs: ['truenas', 'downloads'] },
  gpu: { admin: true, needs: ['gpu'] },
  bookorbit_recent: { admin: false, needs: ['bookorbit'] },
  bookorbit_reading: { admin: false, needs: ['bookorbit'] },
  bookorbit_stats: { admin: false, needs: ['myBookorbit'] },
  audiobookshelf_recent: { admin: false, needs: ['audiobookshelf'] },
  audiobookshelf_listening: { admin: false, needs: ['audiobookshelf'] },
  audiobookshelf_stats: { admin: false, needs: ['myAudiobookshelf'] },
};

// Comptes qui peuvent traiter quelque chose dans « À faire » (#413) ; voir plus bas.
const user = { admin: false, act: true };
const admin = { admin: true, act: true };
const only = (services: (keyof Configured)[]): Configured => ({
  ...none,
  ...Object.fromEntries(services.map((key) => [key, true])),
});

describe('accès aux widgets de l’accueil', () => {
  it('chaque widget a une règle explicite', () => {
    expect(Object.keys(RULES).sort()).toEqual([...HOME_WIDGETS].sort());
  });

  it('les widgets d’admin de la table sont ceux de HOME_ADMIN_WIDGETS (règle du serveur)', () => {
    const adminOnly = HOME_WIDGETS.filter((id) => RULES[id].admin);
    expect([...HOME_ADMIN_WIDGETS].sort()).toEqual(adminOnly.sort());
  });

  it.each(HOME_WIDGETS.map((id) => [id, RULES[id]] as const))(
    '%s : rôle et services requis',
    (id, rule) => {
      // Tous les services lisibles : seul le rôle décide.
      expect(widgetAvailable(id, all, admin)).toBe(true);
      expect(widgetAvailable(id, all, user)).toBe(!rule.admin);
      // Services minimaux : proposé au rôle permis, jamais à un `user` pour un widget d'admin.
      expect(widgetAvailable(id, only(rule.needs), admin)).toBe(true);
      expect(widgetAvailable(id, only(rule.needs), user)).toBe(!rule.admin);
      // Aucun service : seuls les widgets sans service restent.
      expect(widgetAvailable(id, none, admin)).toBe(rule.needs.length === 0);
    },
  );
});

describe('« Activité média en cours » (#603)', () => {
  it('proposé dès qu’une source de lectures en cours est lisible', () => {
    for (const service of ['tracearr', 'tautulli', 'plex', 'emby', 'jellyfin'] as const) {
      expect(widgetAvailable('plex', only([service]), user), service).toBe(true);
    }
    expect(widgetAvailable('plex', only(['radarr', 'resume']), user)).toBe(false);
  });
});

describe('« À faire » réservé aux comptes qui peuvent agir (#413)', () => {
  it('masqué sans droit d’écriture utile, même avec tous les services lisibles', () => {
    expect(widgetAvailable('attention', all, { admin: false, act: false })).toBe(false);
    expect(widgetAvailable('attention', none, { admin: false, act: true })).toBe(true);
  });

  it('droit utile : admin, ou écriture sur un service dont le widget propose une action', () => {
    expect(canActOnAttention(true, () => false)).toBe(true);
    expect(canActOnAttention(false, () => false)).toBe(false);
    // Lecture seule partout : aucun droit utile.
    expect(canActOnAttention(false, (_s, _slug, level) => level === 'read')).toBe(false);
    for (const service of ATTENTION_ACTION_SERVICES) {
      expect(
        canActOnAttention(false, (s, _slug, level) => s === service && level === 'write'),
      ).toBe(true);
    }
    // Écriture sur un service sans élément « À faire » : pas de droit utile.
    expect(canActOnAttention(false, (s, _slug, level) => s === 'bazarr' && level === 'write')).toBe(
      false,
    );
  });
});
